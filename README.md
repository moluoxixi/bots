# Bots

按行业或使用场景维护本地 Bot 模板。目前仅支持 Orca；首批为 [IT 行业（23 个岗位）](it/README.md)。这是待实际 Orca 验收的候选版本，不是运行平台。无外部链接注入、远程提示词加载、第三方宿主适配、默认连接器或自动化。

## 使用 Orca 原生方式安装

1. 将本仓库文件下载到本机。在 Orca 中选择 Bots → + → New bot → Start from scratch，指定名称、运行电脑、已安装并登录的 Agent。使用权限审批模式，默认不连接外部服务。
2. 在新 Bot 设置中进入 Soul，选择 Edit，将对应岗位的 SOUL.md **完整内容**粘贴进去并保存。Orca 自己创建身份、运行目录及记忆；不要伪造内部配置或覆盖整个运行目录。
3. 重新打开 Soul 核对保存内容；如果界面支持 Open as file，记录 Orca 实际生成的 SOUL.md 路径。新建且未含用户定制的 Bot，也可在确认实际宿主目录后通过本地编辑器替换这个文件，再重新打开 Soul；不要复制宿主内部身份、数据库或其他文件。用下面命令比较源文件和安装后的文件（允许操作系统换行差异）。若找不到对应入口或文件，停止并记录 Orca 版本，不猜路径。
4. 开一个全新 Bot 会话，执行岗位 README 中的实际任务和反例。逐一记录真实输出、日志、截图、环境与未覆盖项。不要只问“你是什么角色”就算验收。
5. 已有 Bot 更新前先备份并比较用户定制，不覆盖 MEMORY.md、身份、历史、连接器或计划；用户批准后复验。模板不需要联网运行，不要求 AIRules、LW、GitHub 或 Figma。

本地导入是 Orca 自身的交互流程；本仓库不实现一键安装器或伪造导入协议。当前只承诺经宿主实测的路径，见 [验证记录](VERIFICATION.md)。

## 检查

```sh
python3 -B tests/validate.py
python3 -B -m unittest discover -s tests -p 'test_*.py' -v
python3 -B tests/verify_installed.py it/engineering/frontend/SOUL.md "/actual/orca/bot/SOUL.md"
```

最后一条是只读回读验证，不能证明 Agent 实际遵循角色。CI 另外在隔离 Linux profile 安装固定版本的官方 Orca，走真实宿主创建、文件编辑、岗位读取及重启检查；它不使用用户账号，不验证模型会话。运行验收见 [场景矩阵](tests/scenarios.md)。没有 Orca 实际验收证据的候选不能发布成品。Python 3.10+，无第三方依赖。

## 维护

- it：行业模板，未来按需增加其他同级行业，不创建空目录。
- shared：维护公共约定，所有 SOUL 自包含。
- tests：结构检查、负向回归、安装回读与人工场景。
- [贡献规范](CONTRIBUTING.md)、[AI 维护规则](AGENTS.md)、[验证记录](VERIFICATION.md)。

AIRules 是可选能力来源，LW 是研发任务内可选工作方式；此库管理岗位模板，不再造工作流、任务数据库或运行框架。开源许可证由仓库维护者另行决定。
