# 验证记录

## 2026-12-09 候选 V1（macOS 真实宿主安装）

环境：macOS 25.4.0（Darwin 25.4.0，arm64），Orca **1.4.301**（`/Applications/Orca.app`，CLI `/opt/homebrew/bin/orca`），runtime `6feae692-72d8-420f-9aa0-75f59617c703`。安装与核对都在用户实际运行的 Orca 上完成，证据在 `.local-evidence/`（本地保留，不提交）。模板提交 SHA：见下方「本次改动」。

### 机制核对（源码 + 实测）

| 结论 | 依据 |
| --- | --- |
| Bot 注册在 profile 状态，目录是派生的；列表只读注册库 | 宿主 `listing()` 读状态库，未注册目录不会被枚举 |
| **直接复制目录不生效** | 实测放入 `~/.orca/bots/zz-probe-copytest`（含 `bot.json`/`SOUL.md`/`AGENTS.md`/`CLAUDE.md`/`MEMORY.md`）后 `orca bot list` 仍为 `No bots`；探针目录已删除 |
| 只有桌面 UI 能创建 Bot | `orca bot create` 源码写死 “A bot can’t create a bot”；运行时 `bots.create` 带 bot 身份即被拒，只对所有者渲染进程开放 |
| 内置模板不可本地扩展 | 模板写死在 `out/shared/bots/bot-templates.js` |
| SOUL.md 实时读取 | 替换文件后无需重启，`orca bot list` 的 `For:` 行立即回读新内容 |
| 目录名由名称生成 | 拉丁字母数字转小写、其余转 `-`、去首尾 `-`、截断 40；为空时回退 `bot`，冲突加 `-2`、`-3`…。实测 `UI/UX 设计师`→`ui-ux`、`DevOps 工程师`→`devops`、`UI 验收师`→`ui`、`Bot 管理员`→`bot-5` |
| CI 用的 renderer RPC 契约与本版本一致 | 1.4.301 包内注册了 `bots.create`、`bots.roster`（含 `withoutChats`）、`bots.list`；渲染进程调用形如 `api.runtime.call({method, params})`；`BotNameSchema` 接受中文名 |

### 安装结果（已完成）

通过 Orca 桌面界面 **Bots → + → 新建 bot** 逐个创建 23 个岗位 Bot，Agent 取聊天默认（codex），随后把仓库 `SOUL.md` 写入宿主创建的 `~/.orca/bots/<folder>/SOUL.md`。

| 检查 | 结果 | 证据 |
| --- | --- | --- |
| Orca 识别的 Bot 数 | 23 / 23 | `bot-list.txt` |
| `bot.json.id` 与注册记录一致 | 23 / 23 | `soul-install-report.json` |
| 安装的 `SOUL.md` 与当前仓库逐字节一致 | 23 / 23 | `soul-install-report.json` |
| `orca bot list` 回读各岗位身份句 | 23 / 23 | `bot-list.txt` |
| 目录结构一致（`AGENTS.md`/`CLAUDE.md`/`MEMORY.md`/`SOUL.md`/`bot.json`/`memory/`） | 23 / 23 | `install-structure.json` |
| 会话已创建并收到首次运行指令 | 23 / 23 | `bot-sessions.json` |
| 仓库静态检查 `tests/validate.py` 与 18 项单测 | 通过 | 本机执行 |

本机 `~/.orca/bots/` 里原有的 `bug-investigation`、`hermes` 两个目录属于此前的 Bot，未注册在当前 profile，未改动。

### 未通过 / 未执行（如实记录）

| 项目 | 状态 |
| --- | --- |
| 23 个岗位读取角色定义并执行任务 | **未通过**：23 个 codex 会话都只收到首次运行指令，**没有任何模型回复**（`bot-sessions.json` 中 `assistantMessages` 全为 0）。本机 Codex 配额 100%，16 小时 26 分后重置 |
| 独立工作与跨岗位协作验收 | 未执行（依赖真实会话） |
| Linux CI 的原生安装 smoke | 本机未执行（脚本限定 Linux + CI）。本次把建 Bot 的名称从 `IT <slug>` 改为岗位名，使其与文档一致；该改动同样未经 CI 运行验证 |
| PR #1 的 CI 运行结果 | 未能核对（GitHub API 限流，本机 gh token 失效） |

因此当前版本**只完成安装、识别与角色定义回读**，不构成成品发布；岗位行为、协作与独立审核仍按 [场景矩阵](tests/scenarios.md) 待验证。

### 本次改动

- 共享约定从 7 条精简为 5 条，去掉与岗位无关的冗余和外部项目耦合，并补「用户明确要求时再启用」；23 个 SOUL 同步。
- 去掉 `AIRules`/`LW` 在 SOUL、README、协作说明和场景矩阵中的全部提及，改为中性的「外部工具默认不启用」。
- 身份句统一为 `你是「岗位名」Bot。`。
- 划清两处职责重叠：UI/UX 设计师只做实现侧自测，多视口与可访问性验收归 UI 验收师；DevOps 负责构建、环境与可观测，发布顺序与回滚触发归发布工程师。
- 根 README 重写：写明注册机制、列表只读注册库、“复制目录无效”、目录命名规则、如何按 `bot.json` 的 `name` 找到目录，并补齐**安装 / 更新 / 卸载**三段；恢复候选版本声明。
- `tests/validate.py` 的外链与密钥扫描扩展到 `.mjs`（豁免 loopback），新增两项单测。
- `tests/scenarios.md` 写明预埋缺陷样例由验收者自备。

### 独立审核

由独立上下文的审核者对照原始需求与本仓库实际内容完成，结论为「当前不可作为成品发布」，其 must-fix 已逐条核实并处理：证据过期（已刷新）、README 机制表述不准确（已按源码修正）、安装步骤缺少目录定位（已补）、卸载与 CI 表述夸大（已改）。审核中两条经核实不成立：安装的 SOUL 与当前树一致（证据文件过期所致）、“From export” 确实存在于已安装包内（审核只检索了 `app.asar`，未检索 `app.asar.unpacked`）。
