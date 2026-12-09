# Bots

按行业或使用场景维护本地 Bot 模板。目前仅支持 Orca；首批为 [IT 行业（23 个岗位）](it/README.md)。**当前是候选版本：安装与识别已在真实 Orca 上验收，岗位运行与协作尚未验收**，见 [验证记录](VERIFICATION.md)。这是模板库，不是运行平台：没有外部链接注入、远程提示词加载、第三方宿主适配、默认连接器或自动化。

## Orca 的 Bot 机制（v1.4.301 实测）

- **注册在 Orca 的 profile 状态里，目录是派生的。** 宿主在 `~/.orca/bots/<folder>/` 写 `bot.json`、`SOUL.md`、`AGENTS.md`、`CLAUDE.md`、`MEMORY.md` 和 `memory/`。Bot 列表只读注册库，**未注册的目录根本不会被枚举**。
- **把目录复制进 `~/.orca/bots` 不会生效。** 实测放入一个含 `bot.json`/`SOUL.md`/`AGENTS.md`/`CLAUDE.md`/`MEMORY.md` 的完整目录后，`orca bot list` 仍显示 `No bots`。
- **只有 Orca 桌面界面能创建 Bot。** `orca bot create` 只能从 Bot 会话里提议卡片，由所有者在界面确认；运行时虽有 `bots.create`，但只对所有者的渲染进程开放，命令行不暴露。内置模板写死在应用包内，不能从本地目录扩展。
- **目录名由宿主按名称生成。** 取名称中的拉丁字母和数字转小写，其余字符转 `-` 并去掉首尾 `-`，截断到 40 字符；结果为空（如纯中文名）时回退为 `bot`，与已有目录冲突时依次加 `-2`、`-3`…。实测 `UI/UX 设计师`→`ui-ux`、`DevOps 工程师`→`devops`、`UI 验收师`→`ui`、`Bot 管理员`→`bot-5`。名称到目录的映射只在 `bot.json` 和注册记录里。
- **SOUL.md 由宿主实时读取。** 替换文件后无需重启，`orca bot list` 的 `For:` 行立刻回读新内容。
- **宿主的导入能力不是批量安装。** `orca bot import sources|plan|done` 与导入对话框面向其他应用的 Bot（OpenClaw、Hermes、OpenBot）或旧 Bot 导出的文件夹，由新 Bot 自己读取并配置，仍是一次一个。`bot-package` 是云端分享，需要账号和外链，本库不使用。

## 安装

1. 在 Orca 侧边栏 **Bots → + → 新建 bot**，填写岗位名（见 [IT 行业索引](it/README.md)）和一句身份说明，选择运行电脑与已登录的 Agent 后创建。宿主会建好目录、身份、记忆和 Home 会话。
2. 找到该 Bot 的目录：在 `~/.orca/bots/*/bot.json` 里按 `name` 字段匹配，所在文件夹就是它。
3. 把对应岗位的 `SOUL.md` **完整内容**保存为该 Bot 的 Soul：可以用 Soul 编辑器粘贴，也可以直接用本地编辑器替换 `~/.orca/bots/<folder>/SOUL.md`。不要复制或改写 `bot.json`、`AGENTS.md`、`CLAUDE.md`、`MEMORY.md`——宿主会重写它们。替换会覆盖宿主默认生成的 `## Never` 段，本库 SOUL 用「共同工作约定」的授权边界替代。
4. 回读确认：`orca bot list` 中该 Bot 的 `For:` 行应显示 `SOUL.md` 的身份句；需要逐字节核对时运行下方 `verify_installed.py`。
5. 开一个全新 Bot 会话，执行岗位 README 的正向任务和反向验收，记录真实输出、日志、截图、环境与未覆盖项。只问“你是什么角色”不算验收。

模板不需要联网运行，也不要求 GitHub、Figma 或其他外部平台。本库不实现一键安装器，也不伪造导入协议；只承诺经宿主实测的路径。

## 更新

1. 先备份该 Bot 目录，并记录用户定制：`SOUL.md`、`MEMORY.md`、`memory/`、`skills/`、连接器与自动化。
2. 只用新版 `SOUL.md` 替换 `~/.orca/bots/<folder>/SOUL.md`，不动 `MEMORY.md`、`memory/`、`skills/`、`bot.json`、`AGENTS.md`、`CLAUDE.md`。
3. `orca bot list` 回读确认，再开新会话复验角色行为；行为不符时用备份恢复。

## 卸载

在 Orca 界面删除该 Bot，然后确认 `~/.orca/bots/<folder>` 是否已随之移除；宿主不保证一定清理目录，残留时手工删除该文件夹。**不要只手工删目录**：注册记录仍在，会留下一个读不到 Soul 的坏 Bot。

## 检查

```sh
python3 -B tests/validate.py
python3 -B -m unittest discover -s tests -p 'test_*.py' -v
python3 -B tests/verify_installed.py it/engineering/frontend/SOUL.md "/actual/orca/bot/SOUL.md"
```

最后一条是只读回读验证，不能证明 Agent 实际遵循角色。CI 配置里另有一步在隔离 Linux profile 安装固定版本的官方 Orca，用宿主自身的 renderer RPC 创建 Bot、写入 Soul 并在重启后复核；它不使用用户账号，也不验证模型会话，本机未执行过。运行验收见 [场景矩阵](tests/scenarios.md)。没有 Orca 实际验收证据的候选不能发布成品。Python 3.10+，无第三方依赖。

## 维护

- it：行业模板，未来按需增加其他同级行业，不创建空目录。
- shared：维护公共约定，所有 SOUL 自包含。
- tests：结构检查、负向回归、安装回读与人工场景。
- [贡献规范](CONTRIBUTING.md)、[AI 维护规则](AGENTS.md)、[验证记录](VERIFICATION.md)。

此库只管理岗位模板，不造工作流、任务数据库或运行框架。开源许可证由仓库维护者另行决定。
