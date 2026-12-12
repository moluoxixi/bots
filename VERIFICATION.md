# Orca IT Bot 验收记录

2026-12-10（Asia/Shanghai）。候选库包含 14 个岗位、2 个可选 Skills。14 个 Bot 完成原生安装回读、独立新聊天任务及产物交付。隔离 profile 生命周期和跨岗原生协作完成实测。各项结论限于表中实际环境与输入。旧版 23 岗记录可由 `git show a1d510d:VERIFICATION.md` 回查。

## 环境与原生安装

- macOS 26.4（25E246，arm64），Orca Desktop/CLI 1.4.301，安装包声明构建提交 `30041257b84d029d9fa404027ec3cf7b4295b7fe`。本机 Codex CLI 0.170.0、Python 3.9.6、SQLite 3.51.0、Node 24.18.0。岗位测试用 Orca Chat 的 Codex。首轮派发沿宿主默认设置，初次审核继承极致强度，其他首轮会话的模型和强度未逐个回读。后续原生分发显式启动 GPT-6 Luna / low，独立复审显式启动 GPT-6.2 Sol / medium；各 Bot 继续使用本机会话设置。
- 现有用户 profile 逐个核对基线后更新 14 岗，共写入 14 个 Soul 和 7 份 Skill。逐字节回读 14/14，7/7 个 Agent 托管链接指向对应的岗位 Skill。更新前后身份、记忆和引导文件哈希一致，重复更新 0 写入。9 个合并前岗位保留在原注册目录。证据在 `.local-evidence/it-2026-12-10/install.json`、`readback-and-chats.json`。
- 隔离 macOS profile 使用 Orca 自己的桌面宿主，创建 14/14、重启回读 14/14。复制未注册目录后，注册列表保持原数量及身份。修改、恢复 Soul 均回读。代表性 DevOps 岗验证了 Skill 发现、托管链接、移除和恢复，Bot 卸载保留目录后重装获得新身份及路径，删除重装实例时回收其目录。最终退出码为 0，测试进程与临时目录均为 0。见 `.local-evidence/orca-install-macos.json`、本轮 `lifecycle.log` 及 `lifecycle-receipt.json`。
- 较早的隔离运行遇到 macOS `/var` 路径别名、renderer 可用性及调用超时。日志保留为 `lifecycle-*-attempt.*`。独立 HOME 启动曾触发系统「orca Key」提示，测试采用 Orca 官方 E2E 的 mock-keychain 参数后通过。再将测试用的应用包也复制到临时根，最终日志中的 Dock 图标清理操作只指向该副本。宿主仍进行了版本检查。测试参数只传给临时启动命令。运行未做钥匙串重置，也未做系统级钥匙串审计。

```sh
orca --version
orca bot list --environment local --json
orca bot chats --bot '前端工程师' --all --json
python3 -B tests/verify_installed.py it/engineering/frontend/SOUL.md "/actual/orca/bot/SOUL.md"
ORCA_BIN='/Applications/Orca.app/Contents/MacOS/Orca' ORCA_IT_ISOLATED_SMOKE=1 node tests/orca_install_smoke.mjs
```

最后一条启动不带用户数据、未登录的测试 profile。Linux CI 的固定发行版验证尚无本轮运行证据。

## 逐 Bot 任务实测

14 个独立新聊天都有实际回复和落盘结果。三个场景的原始输入及预期见[验收用例](tests/scenarios.md)。运行命令、细项、截图和原始日志在本轮证据目录的 `tasks/<岗位目录>`。以下的缺陷失败属于预埋样例的实际检测结果。

| 岗位 | 正常、复杂、异常的观察 | 复验及边界 |
| --- | --- | --- |
| 产品经理 | 四角色权限、撤销及回读、竞品 2 步与 4 步对照、重复事件和账务待决均落入可测条款。 | 需求文档与题设证据核对；实际竞品及订单服务未执行。 |
| UI/UX 设计师 | 本地服务台可搜索、清空、重置。320×760 键盘弹层、焦点恢复和离线 Tooltip 均执行。页头间距 24px，详情正文间距 16px。 | Ego Chromium 的页面和真实键鼠脚本通过。无提供的参考原稿，无读屏或真机覆盖。 |
| 技术架构师 | ADR 比较发送与事务 outbox。落盘、回滚、退出 73 和重复投递实际出现，最终一条通知。 | `python3 -B test_outbox.py`，4 项通过；容量与生产拓扑待验证。 |
| 前端工程师 | 浏览器走组合过滤、空态、乱序、失败及原参数重试，靶向替身捕获参数。 | `node --test search.test.mjs`，5 项通过；服务端集成未测。 |
| 后端工程师 | SQLite 库存 8→5，同号去重、同号异参冲突、并发非负。强制事务异常后回读库存 8、零请求。 | `python3 -B -m unittest -v test_inventory`，7 项通过；生产 DB 和身份服务未测。 |
| 移动端工程师 | 本地草稿存盘、新进程恢复、断网与重试幂等通过。 | `python3 -B -m unittest -v test_offline_drafts`，6 项通过；iOS、Android 真机与系统生命周期待验证。 |
| 代码审核师 | 定位空标题的开放记录丢失，以及批量仅保存首行，原文件保持只读。 | `python3 -B test_review_sample.py` 预期退出 1，三条缺陷断言失败、两个对照通过。 |
| 测试工程师 | 筛选缺陷 4 条断言失败。320px 溢出 188px，768px 未溢出，两个视口都缺焦点可见提示。计时执行五次，样例正确性失败。 | 功能和 UI 的退出 1 为预期；保留 Chrome 截图。旧版及生产性能未测。 |
| DevOps 工程师 | 缺配置退出 2，修复后回环健康 200，重复制品字节一致，结束后端口关闭。缺审批和恢复演练时暂缓。 | `python3 -B test_health_service.py` 通过；目标环境发布和回滚未执行。 |
| 故障处理工程师 | 核对区域 A 日志，缺队列配置本地出现预计失败。补配置后健康、导入和回读成功，重复只留一条。 | `bash test-local-worker.sh` 通过；区域 B 和生产恢复待验证。 |
| 安全工程师 | 执行 3 个授权控制断言，静态定位输出整份诊断事件的最小化缺口，提出白名单与回归。 | 原用例摘要测试通过，异常真实输入另做专项复验。全程仅合成与防御性本地检查。 |
| 项目经理 | 活跃岗位、依赖、退出条件和缺失支付复核均核对，确认测试工程师的独立断言回信。 | 原生协作见下；原题未给可运行订单服务。 |
| 技术文档工程师 | 实际入口两个成功输出以及错误码 2，溯源同一历史文档的 v1/v2，保留未经证实的 v3。 | `python3 -B test_quickstart.py <原始入口>`，5 项通过；v1 历史二进制未运行。 |
| 数据分析师 | 去重后 A 店 1/2、B 店 1/3、总计 2/5，纳入缺失后 2/6。两次全量重跑结果一致。 | `python3 -B -m unittest -v test_orders`，8 项通过；实时增量落库与生产规模待验证。 |

预览证据包括 UI 设计岗 `mobile-dialog.png`、`mobile-offline.png` 及测试岗 `ui-320-before.png`、`ui-320-after.png`、768px 同组。IAB 测试连接失败后使用本地浏览器回退，实际来源记在任务报告。

### 独立审核触发的专项补验

| 用例 | 观察 |
| --- | --- |
| 安全异常输入 | 读取固定的合成诊断事件。报告与回信均通过字段检查，产物未回显原始值。Python 复查用模拟事件验证外部 I/O 拒绝，范围限本地输入与报告。 |
| 性能瓶颈与同条件回归 | 定位逐次扫描热点，索引候选与基线每轮 1,200 个位置一致。两轮各 40 组同条件计时，候选中位耗时 0.185–0.193ms，基线 25.820–26.066ms，Python 峰值分配增加约 206KiB。附缺项、重复和首条语义的断言及原始采样。 |
| Bot 治理 | 从合成清单识别模板版本差异、相同计划描述与连接器偏差，用 Python 校验原件与差异。报告保留用户定制、审批对象、回退和新会话检查条件。真实计划与连接器处置未执行。 |

输入见[补验用例](tests/fixtures/follow-up.md)，完整报告及执行日志在 `.local-evidence/it-2026-12-10/follow-up/`。

## 原生协作

项目经理从原生新聊天，用 `orca orchestration send --to bot:测试工程师 --chat new --type question` 派发一次最小规则。测试工程师的新聊天收到「owner 或 auditor」，通过 `orca orchestration reply` 回信两条允许／拒绝断言。独立审核从本机收件箱复核请求、回信和线程，正文与本地快照一致。保留 `tasks/project-manager/qa-dispatch.json`、`qa-chats.json`、`qa-inbox.json`、`qa-reply.json`。

首轮有发件终端失效后的最终回邮失败，退出 1、`terminal_not_found`。对应的任务文件和回复仍能从 Bot 聊天回读。后续专项通过持久 Worker 发件，安全、测试和项目经理各有一次有效回信，三项关联和线程由独立复审从 Orca 收件箱核实。证据在 `follow-up/routing.md`。独立 Worker 从既有无 Git 工作区读仓库并复跑。Git 子工作树的创建与回收、无 Git 目录的业务代码写入未覆盖。

## 仓库与独立审核

`python3 -B tests/validate.py` 退出 0，检查 14 模板。`python3 -B -m unittest discover -s tests -p 'test_*.py' -v` 退出 0，21 项通过，包含伪装回环主机名和用户信息段的负例。`node --check tests/orca_install_smoke.mjs`、`git diff --check` 均退出 0。

独立审核、修正后复审及隔离脚本补审的结论见[独立审核报告](it/independent-review.md)。本机候选完成上述范围内的验收。其他 Agent、设备及生产行为按各自证据评估。
