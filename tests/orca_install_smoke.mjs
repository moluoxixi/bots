// Real desktop host test, not a template installer. Run only in a disposable CI Linux profile.
// Uses the owner's native renderer RPC on loopback; never bypasses authorization on a user's Bot.
// Source contract verified at Orca v1.4.301: bots-create.ts, bot-home.ts, bot-roster.ts,
// runtime-bridge.ts. No fake Orca implementation, fake bot.json, account or model credential.
import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readdir, mkdir, mkdtemp, readFile, writeFile, realpath, rm, stat } from 'node:fs/promises'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
import { setTimeout as sleep } from 'node:timers/promises'

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const out = path.join(repo, '.local-evidence', 'orca-install.json')
const report = { orca: 'v1.4.301', mode: 'native desktop RPC + local Soul file editing; no authenticated agent or GUI click test', created: [], restart: [], status: 'failed' }
await mkdir(path.dirname(out), { recursive: true })
const save = () => writeFile(out, JSON.stringify(report, null, 2) + '\n')
await save()
assert.equal(process.platform, 'linux')
assert.equal(process.env.GITHUB_ACTIONS, 'true', 'Only run in disposable CI, not a user profile')
assert(process.env.ORCA_BIN, 'Missing official Orca executable')
const root = await mkdtemp(path.join(tmpdir(), 'orca-it-bots-'))
const home = path.join(root, 'home'), profile = path.join(root, 'profile')
const dirs = { HOME: home, XDG_CONFIG_HOME: path.join(root,'config'), XDG_DATA_HOME: path.join(root,'data'), XDG_CACHE_HOME: path.join(root,'cache'), ORCA_E2E_USER_DATA_DIR: profile, ORCA_E2E_HOME_DIR: home }
for (const d of new Set(Object.values(dirs))) await mkdir(d, { recursive: true })
const env = { ...dirs, PATH: process.env.PATH, DISPLAY: process.env.DISPLAY, XAUTHORITY: process.env.XAUTHORITY, LANG: 'C.UTF-8' }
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
const base = 'http://127.0.0.1:' + port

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
  const result = await client.call('Runtime.evaluate', {
    expression: 'window.api.runtime.call(' + JSON.stringify({method,params}) + ')',
    awaitPromise:true, returnByValue:true
  })
  if (result.exceptionDetails) throw Error(method+': '+JSON.stringify(result.exceptionDetails))
  const value = result.result?.value
  if (!value?.ok) throw Error(method+': '+JSON.stringify(value?.error ?? value))
  return value.result
}
async function launch() {
  child=spawn(process.env.ORCA_BIN, [
    '--remote-debugging-address=127.0.0.1','--remote-debugging-port='+port,
    '--user-data-dir='+profile,'--disable-gpu','--no-first-run'
  ], {env,stdio:['ignore','inherit','inherit']})
  child.on('error', e => console.error('Orca process:',e.message))
  const targets = await waitFor(async () => {
    if (child.exitCode !== null) throw Error('Orca exited with '+child.exitCode)
    const r=await fetch(base+'/json/list',{signal:AbortSignal.timeout(2000)})
    const t=await r.json()
    return t.filter(x=>x.type==='page' && x.webSocketDebuggerUrl).length ? t : null
  },'Orca renderer',90000)
  for (const target of targets.filter(x=>x.type==='page' && x.webSocketDebuggerUrl)) {
    const c=await connect(target.webSocketDebuggerUrl)
    try {
      await waitFor(async () => {
        const r=await c.call('Runtime.evaluate',{expression:'typeof window.api?.runtime?.call === "function"',returnByValue:true})
        return r.result?.value===true
      },'owner preload',10000)
      client=c; break
    } catch { c.close() }
  }
  assert(client,'Could not locate native owner renderer')
  const listing=await waitFor(()=>rpc('bots.list'),'native bot roster')
  assert.equal(listing.botsEnabled,true,'Bots are not enabled on clean profile')
  return listing
}
async function stop() {
  if (client) {client.close();client=undefined}
  if (!child || child.exitCode!==null || child.signalCode!==null) {child=undefined;return}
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
  for(const cat of await readdir(path.join(repo,'it'),{withFileTypes:true})) {
    if(!cat.isDirectory())continue
    for(const role of await readdir(path.join(repo,'it',cat.name),{withFileTypes:true})) {
      if(!role.isDirectory())continue
      const file=path.join(repo,'it',cat.name,role.name,'SOUL.md')
      const bytes=await readFile(file)
      const text=bytes.toString('utf8')
      const title=text.split('\n')[0].replace(/^# /,'').trim()
      result.push({id:role.name,file,bytes,title})
    }
  }
  assert.equal(result.length,23)
  assert.equal(new Set(result.map(x=>x.id)).size,23)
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
  }
}
try {
  const initial=await launch()
  assert.equal(initial.bots.length,0,'Not a clean native profile')
  for(const t of await loadTemplates()) {
    const made=await rpc('bots.create',{name:'IT '+t.id,agent:'codex',permissionMode:'ask'})
    const bot=made.bot
    assert(bot?.id,'Native create returned no Bot')
    const dir=await locate(bot)
    const soul=path.join(dir,'SOUL.md'), memory=path.join(dir,'MEMORY.md'), record=path.join(dir,'bot.json')
    const before=hash(await readFile(memory)), identity=hash(await readFile(record))
    // Officially supported local Soul edit, only for this new native-created test home.
    await writeFile(soul,t.bytes)
    assert.equal(hash(await readFile(soul)),hash(t.bytes))
    assert.equal(hash(await readFile(memory)),before)
    assert.equal(hash(await readFile(record)),identity)
    const row={role:t.id,title:t.title,botId:bot.id,soulSha256:hash(t.bytes),memorySha256:before,recordSha256:identity}
    report.created.push(row); await save()
    console.log('NATIVE CREATED + SOUL MATCH',t.id,row.soulSha256)
  }
  await checkRoster(report.created)
  await sleep(1500)
  await stop()
  await launch()
  await checkRoster(report.created)
  report.restart=report.created.map(x=>x.role)
  report.status='passed_native_install_only'
  console.log('PASS: real Orca created, read and reopened all 23 Bots; no model behavior claim.')
} catch(e) {
  report.error=e.stack ?? String(e);console.error(e);process.exitCode=1
} finally {
  await stop().catch(e=>{console.error(e);process.exitCode=1;report.status='failed';report.shutdownError=String(e)})
  await save()
  await rm(root,{recursive:true,force:true})
}
