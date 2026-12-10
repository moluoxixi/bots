// Real desktop lifecycle test. Uses the isolated test profile's native owner renderer.
// Source contract verified at Orca v1.4.301: bots-create.ts, bot-home.ts, bot-roster.ts,
// runtime-bridge.ts. No fake Orca implementation, fake bot.json, account or model credential.
import { execFileSync, spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { cp, readdir, mkdir, mkdtemp, readFile, writeFile, realpath, rm, stat } from 'node:fs/promises'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
import { setTimeout as sleep } from 'node:timers/promises'

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
assert(process.env.ORCA_BIN, 'Missing official Orca executable')
const linuxCI = process.platform === 'linux' && process.env.GITHUB_ACTIONS === 'true'
const installedMacBundle = '/Applications/Orca.app'
const macExecutable = 'Contents/MacOS/Orca'
const macAcceptance = process.platform === 'darwin' &&
  process.env.ORCA_BIN === path.join(installedMacBundle, macExecutable) &&
  process.env.ORCA_IT_ISOLATED_SMOKE === '1'
assert(linuxCI || macAcceptance, 'Use the disposable CI profile or explicitly opt in to a disposable macOS profile')
const out = path.join(repo, '.local-evidence', macAcceptance ? 'orca-install-macos.json' : 'orca-install.json')
const report = { orca: 'v1.4.301', mode: 'isolated native desktop lifecycle; no authenticated model', created: [], restart: [], status: 'failed' }
if (macAcceptance) report.keychain = 'Orca E2E mock keychain for disposable profile'
await mkdir(path.dirname(out), { recursive: true })
const save = () => writeFile(out, JSON.stringify(report, null, 2) + '\n')
await save()
const root = await realpath(await mkdtemp(path.join(tmpdir(), 'orca-it-bots-')))
const isolatedMacBundle = path.join(root, 'Orca.app')
const executable = macAcceptance ? path.join(isolatedMacBundle, macExecutable) : process.env.ORCA_BIN
const home = path.join(root, 'home'), profile = path.join(root, 'profile')
const dirs = { HOME: home, XDG_CONFIG_HOME: path.join(root,'config'), XDG_DATA_HOME: path.join(root,'data'), XDG_CACHE_HOME: path.join(root,'cache'), ORCA_E2E_USER_DATA_DIR: profile, ORCA_E2E_HOME_DIR: home }
for (const d of new Set(Object.values(dirs))) await mkdir(d, { recursive: true })
const env = { ...dirs, PATH: process.env.PATH, LANG: 'C.UTF-8' }
if (macAcceptance) {
  env.ORCA_BYPASS_SINGLE_INSTANCE_LOCK = '1'
  env.ORCA_E2E_HEADLESS = '1'
}
for (const key of ['DISPLAY', 'XAUTHORITY']) if (process.env[key]) env[key] = process.env[key]
for (const k of ['DBUS_SESSION_BUS_ADDRESS', 'LD_LIBRARY_PATH']) if (process.env[k]) env[k] = process.env[k]
let child, client
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const waitFor = async (fn, label, ms = 60000) => {
  const end = Date.now() + ms
  let last
  do {
    try { const v = await fn(); if (v) return v } catch (e) { last = e }
    await sleep(300)
  } while (Date.now() < end)
  throw Error(label + ' timed out: ' + (last?.message ?? 'not ready'))
}
const port = await new Promise((resolve, reject) => {
  const server = createServer()
  server.once('error', reject)
  server.listen(0, '127.0.0.1', () => { const p = server.address().port; server.close(e => e ? reject(e) : resolve(p)) })
})
const base = 'http://127.0.0.1' + ':' + port

async function connect(url) {
  const ws = new WebSocket(url)
  await new Promise((resolve,reject) => {
    const timer = setTimeout(() => reject(Error('CDP connection timeout')), 10000)
    ws.addEventListener('open', () => {clearTimeout(timer); resolve()}, {once:true})
    ws.addEventListener('error', () => {clearTimeout(timer); reject(Error('CDP connection failed'))}, {once:true})
  })
  let id=0
  const pending = new Map()
  ws.addEventListener('message', event => {
    const msg = JSON.parse(event.data)
    if (!pending.has(msg.id)) return
    const {resolve,reject,timer}=pending.get(msg.id); pending.delete(msg.id); clearTimeout(timer)
    if (msg.error) reject(Error(JSON.stringify(msg.error))); else resolve(msg.result)
  })
  ws.addEventListener('close', () => {for (const {reject,timer} of pending.values()) {clearTimeout(timer);reject(Error('CDP closed'))} pending.clear()})
  return {
    call(method,params={}) { return new Promise((resolve,reject) => {
      const n=++id, timer=setTimeout(()=>{pending.delete(n);reject(Error(method+' timed out'))},30000)
      pending.set(n,{resolve,reject,timer}); ws.send(JSON.stringify({id:n,method,params}))
    }) },
    close() { ws.close() }
  }
}
async function rpc(method, params) {
  const request = JSON.stringify({method,params})
  await client.call('Runtime.evaluate', {
    expression: `window.__itSmokeResult = null; window.api.runtime.call(${request})
      .then(result => { window.__itSmokeResult = result },
            error => { window.__itSmokeResult = {ok:false,error:String(error)} }); void 0`,
    returnByValue:true
  })
  const value = await waitFor(async () => (await client.call('Runtime.evaluate', {
    expression:'window.__itSmokeResult', returnByValue:true
  })).result?.value, method)
  if (!value?.ok) throw Error(method+': '+JSON.stringify(value?.error ?? value))
  return value.result
}
async function launch() {
  child=spawn(executable, [
    '--remote-debugging-address=127.0.0.1','--remote-debugging-port='+port,
    '--user-data-dir='+profile,'--disable-gpu','--no-first-run',
    '--disable-renderer-backgrounding','--disable-background-timer-throttling',
    // Orca's own E2E launcher uses this pair for a disposable macOS home with no login keychain.
    ...(macAcceptance ? ['--password-store=basic', '--use-mock-keychain'] : [])
  ], {env,detached:true,stdio:['ignore','inherit','inherit']})
  child.on('error', e => console.error('Orca process:',e.message))
  client = await waitFor(async () => {
    if (child.exitCode !== null) throw Error('Orca exited with '+child.exitCode)
    const r=await fetch(base+'/json/list',{signal:AbortSignal.timeout(2000)})
    const targets=await r.json()
    for (const target of targets.filter(x=>x.type==='page' && x.webSocketDebuggerUrl)) {
      const c=await connect(target.webSocketDebuggerUrl)
      try {
        const r=await c.call('Runtime.evaluate',{expression:'typeof window.api?.runtime?.call === "function"',returnByValue:true})
        if (r.result?.value === true) return c
      } catch {
        // Boot can replace the startup page while DevTools is connecting.
      }
      c.close()
    }
  },'Orca owner renderer',90000)
  const listing=await waitFor(()=>rpc('bots.list'),'native bot roster')
  assert.equal(listing.botsEnabled,true,'Bots are not enabled on clean profile')
  return listing
}
async function stop() {
  if (client) {client.close();client=undefined}
  if (!child) return
  const pid = child.pid
  // Ask Chromium to close gracefully, then use SIGTERM only for a hung disposable process.
  try {
    const version=await (await fetch(base+'/json/version',{signal:AbortSignal.timeout(2000)})).json()
    const browser=await connect(version.webSocketDebuggerUrl)
    await browser.call('Browser.close').catch(()=>{})
    browser.close()
  } catch {}
  await sleep(1500)
  if (child.exitCode===null && child.signalCode===null) child.kill('SIGTERM')
  await waitFor(()=>child.exitCode!==null || child.signalCode!==null,'Orca shutdown',15000).catch(()=>child.kill('SIGKILL'))
  // Terminate any helper left in this disposable launch's process group.
  if (pid) {
    try { process.kill(-pid, 'SIGTERM') } catch (e) { if (e.code !== 'ESRCH') throw e }
  }
  if (macAcceptance) {
    // The macOS terminal host can outlive the app in its own process group.
    const processes = execFileSync('/bin/ps', ['-axo', 'pid=,comm='], {encoding:'utf8'})
    for (const line of processes.split('\n')) {
      const processEntry = /^\s*(\d+)\s+(.+)$/.exec(line)
      if (!processEntry?.[2].startsWith(root + path.sep)) continue
      try { process.kill(Number(processEntry[1]), 'SIGTERM') } catch (e) { if (e.code !== 'ESRCH') throw e }
    }
  }
  child=undefined
}
const candidateRoots = [path.join(profile,'bots'), path.join(home,'.orca','bots'), path.join(dirs.XDG_CONFIG_HOME,'Orca','bots'),path.join(dirs.XDG_CONFIG_HOME,'orca','bots'),path.join(dirs.XDG_DATA_HOME,'Orca','bots')]
async function locate(bot) {
  assert.equal(typeof bot.folder,'string')
  assert.equal(path.basename(bot.folder),bot.folder,'Unexpected native folder name')
  return waitFor(async ()=>{
    for (const base of candidateRoots) {
      const dir=path.join(base,bot.folder)
      try {
        const record=JSON.parse(await readFile(path.join(dir,'bot.json'),'utf8'))
        if (record.id!==bot.id) continue
        const absolute=await realpath(dir)
        assert(absolute.startsWith(root+path.sep),'Native bot home escaped isolated profile')
        await stat(path.join(dir,'SOUL.md'))
        await stat(path.join(dir,'MEMORY.md'))
        return absolute
      } catch (e) {if (e.code!=='ENOENT') throw e}
    }
  },'native bot home '+bot.name,15000)
}
async function loadTemplates() {
  const result=[]
  const skills = await readdir(path.join(repo, 'it', 'skills'))
  for(const cat of await readdir(path.join(repo,'it'),{withFileTypes:true})) {
    if(!cat.isDirectory() || cat.name === 'skills')continue
    for(const role of await readdir(path.join(repo,'it',cat.name),{withFileTypes:true})) {
      if(!role.isDirectory())continue
      const file=path.join(repo,'it',cat.name,role.name,'SOUL.md')
      const bytes=await readFile(file)
      const text=bytes.toString('utf8')
      const title=text.split('\n')[0].replace(/^# /,'').trim()
      result.push({id:role.name,bytes,title,skills:skills.filter(name => text.includes(name))})
    }
  }
  assert.equal(result.length,14)
  assert.equal(new Set(result.map(x=>x.id)).size,result.length)
  return result.sort((a,b)=>a.id.localeCompare(b.id))
}
async function checkRoster(entries) {
  const listing=await rpc('bots.list')
  const roster=await rpc('bots.roster',{withoutChats:true})
  assert.equal(listing.bots.length,entries.length)
  assert.equal(roster.bots.length,entries.length)
  for(const e of entries) {
    const native=listing.bots.find(x=>x.id===e.botId)
    assert(native,'Native bot missing: '+e.role)
    const row=roster.bots.find(x=>x.id===e.botId)
    assert(row?.specialty?.includes(e.title),'Native roster did not read installed Soul: '+e.role)
    assert.equal(row.linked.length,0,'Unexpected connector')
    const dir=await locate(native)
    assert.equal(hash(await readFile(path.join(dir,'SOUL.md'))),e.soulSha256)
    assert.equal(hash(await readFile(path.join(dir,'MEMORY.md'))),e.memorySha256)
    assert.equal(hash(await readFile(path.join(dir,'bot.json'))),e.recordSha256)
    for (const [name, expected] of Object.entries(e.skills)) {
      assert.equal(hash(await readFile(path.join(dir, 'skills', name, 'SKILL.md'))), expected)
    }
  }
  return listing.bots
}

async function install(t) {
  // The takeover creation path defers the first model turn until a handoff is submitted.
  const { bot } = await rpc('bots.create', {name:t.title,agent:'codex',permissionMode:'ask',takingOver:true})
  assert(bot?.id,'Native create returned no Bot')
  const dir = await locate(bot)
  const soul = path.join(dir, 'SOUL.md')
  const memorySha256 = hash(await readFile(path.join(dir, 'MEMORY.md')))
  const recordSha256 = hash(await readFile(path.join(dir, 'bot.json')))
  await writeFile(soul, t.bytes)
  const skills = {}
  for (const name of t.skills) {
    const bytes = await readFile(path.join(repo, 'it', 'skills', name, 'SKILL.md'))
    await mkdir(path.join(dir, 'skills', name), {recursive:true})
    await writeFile(path.join(dir, 'skills', name, 'SKILL.md'), bytes)
    skills[name] = hash(bytes)
  }
  return {role:t.id,title:t.title,botId:bot.id,soulSha256:hash(t.bytes),memorySha256,recordSha256,skills}
}

try {
  // Startup can refresh Dock icon metadata on the executing bundle.
  if (macAcceptance) execFileSync('/bin/cp', ['-cpR', installedMacBundle, isolatedMacBundle])
  const initial=await launch()
  assert.equal(initial.bots.length,0,'Not a clean native profile')
  const templates = await loadTemplates()
  for(const t of templates) {
    const row = await install(t)
    report.created.push(row); await save()
    console.log('NATIVE CREATED + SOUL MATCH',t.id,row.soulSha256)
  }
  const registered = await checkRoster(report.created)
  const probe = report.created.find(e => e.role === 'devops')
  const native = registered.find(bot => bot.id === probe.botId)
  const dir = await locate(native)
  const unregistered = path.join(path.dirname(dir), 'it-copy-only-probe')
  const folderFiles = ['SOUL.md','MEMORY.md','bot.json','AGENTS.md','CLAUDE.md']
  await mkdir(unregistered)
  for (const file of folderFiles) await cp(path.join(dir, file), path.join(unregistered, file))
  const copiedRecord = JSON.parse(await readFile(path.join(unregistered, 'bot.json'), 'utf8'))
  await writeFile(path.join(unregistered, 'bot.json'), JSON.stringify({
    ...copiedRecord, id:'it-copy-only-probe', name:'IT Copy Only Probe'
  }))
  await checkRoster(report.created)
  report.copiedDirectoryRegistered = false
  await rm(unregistered, {recursive:true})
  const probeTemplate = templates.find(t => t.id === probe.role)
  const soul = path.join(dir, 'SOUL.md')
  const newText = probeTemplate.bytes.toString('utf8').replace('交付可复现的构建', '验证探针。交付可复现的构建')
  assert.notEqual(newText, probeTemplate.bytes.toString('utf8'))
  await writeFile(soul, newText)
  assert((await rpc('bots.roster', {withoutChats:true})).bots
    .find(bot => bot.id === probe.botId)?.specialty?.includes('验证探针'))
  await writeFile(soul, probeTemplate.bytes)
  await checkRoster(report.created)
  report.updateReadback = true
  const skillName = 'it-release-safety'
  const skillDir = path.join(dir, 'skills', skillName)
  const agentLink = path.join(dir, '.agents', 'skills', skillName)
  const skillView = () => rpc('bots.skillProjects.scan', {botId:probe.botId,repoIds:[]})
  const refreshAgentLinks = () => rpc('bots.update', {botId:probe.botId,updates:{agent:'codex'}})
  await refreshAgentLinks()
  await waitFor(async () => (await realpath(agentLink)) === skillDir, 'native skill link')
  assert((await skillView()).own.skills.some(skill => skill.name === skillName))
  await rm(skillDir, {recursive:true})
  await refreshAgentLinks()
  await waitFor(async () => {
    const { own } = await skillView()
    return ![...own.skills, ...own.agentOnly].some(skill => skill.name === skillName)
  }, 'native skill removal')
  await cp(path.join(repo, 'it', 'skills', skillName), skillDir, {recursive:true})
  await refreshAgentLinks()
  await waitFor(async () => (await realpath(agentLink)) === skillDir, 'native skill reinstall')
  report.skillDiscoveryRemovalAndReinstall = true
  await sleep(1500)
  await stop()
  await launch()
  await checkRoster(report.created)
  report.restart=report.created.map(x=>x.role)
  assert.equal((await rpc('bots.delete', {botId:probe.botId,deleteFolder:false})).deleted, true)
  await stat(soul)
  const remaining = report.created.filter(e => e.botId !== probe.botId)
  await checkRoster(remaining)
  report.unregisteredWithHomeRetained = true
  const reinstall = await install(probeTemplate)
  assert.notEqual(reinstall.botId, probe.botId)
  await checkRoster([...remaining, reinstall])
  const reinstalled = (await rpc('bots.list')).bots.find(bot => bot.id === reinstall.botId)
  const reinstallDir = await locate(reinstalled)
  assert.notEqual(reinstallDir, dir)
  assert.equal((await rpc('bots.delete', {botId:reinstall.botId,deleteFolder:true})).deleted, true)
  await waitFor(async () => {
    try { await stat(reinstallDir); return false } catch (e) { if (e.code === 'ENOENT') return true; throw e }
  },'native home removal',15000)
  await stat(soul)
  await checkRoster(remaining)
  report.reinstallAndRemove = true
  report.status='passed_native_install_only'
  console.log(`PASS: Orca created, read and reopened ${templates.length} Bot(s); update and uninstall/reinstall verified.`)
} catch(e) {
  report.error=e.stack ?? String(e);console.error(e);process.exitCode=1
} finally {
  await stop().catch(e=>{console.error(e);process.exitCode=1;report.status='failed';report.shutdownError=String(e)})
  await save()
  await rm(root,{recursive:true,force:true,maxRetries:5,retryDelay:500})
}
