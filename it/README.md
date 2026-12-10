# IT 行业

14 个岗位可独立使用。需要实现与独立验收时，按实际任务调用相应岗位。岗位取舍和 Skills 关系见[全量审核](audit.md)。

## AI 安装提示词

Orca 1.4.301 实测需要先通过原生入口注册 Bot。复制仓库或岗位目录不会自动注册。注册完成后，可以直接复制本仓库的 Soul 和 Skills 文件。打开本地仓库后，把下面这段发给能访问仓库和 Orca 的 AI。

```text
请把当前仓库的 IT 岗位安装到我正在使用的 Orca。先读根目录 README.md、
it/README.md 和 it/audit.md。按 it/README.md 的岗位清单安装对应 Soul 和关联 Skills。
如果我指定了岗位，只安装我指定的岗位。

1. 核对运行 Orca 的电脑、当前 profile 与已登录 Agent。运行 orca bot list，
   按注册身份和名称确认已有岗位。已有同名岗位时优先复用。发现同名冲突
   或文件有定制时，先列出差异并保留现有内容，继续处理其余岗位。
2. 缺少的岗位通过 Orca 的 Bots → + → 新建 Bot 注册。如果当前只能用
   orca bot create 提出创建卡，请我在 Orca 确认卡片，确认后继续安装。
   如果当前无法操作原生入口，列出需要我创建的岗位，并继续处理已注册岗位。
3. 从 Orca 的注册记录核对实际 Bot 目录，再写入本仓库对应的 SOUL.md。
   按 it/audit.md 的能力关系，把选中的 Skill 文件夹复制到该 Bot 的
   skills/<名称>/ 下，让 Orca 建立托管链接。文件一致时直接跳过。
   保留用户身份、记忆、定制和未选中的能力。安装范围限 Soul 和关联 Skills。
4. 用 orca bot list 回读注册结果，对照 Soul 和 Skill 源文件。打开新聊天，
   选一个本地岗位示例验证是否生效。最后列出已创建、已复用、待确认的岗位，
   分别说明文件回读、Skill 发现与实际任务的检查结果。
```

## 岗位列表

| 分类 | Bot | 核心目标 |
| --- | --- | --- |
| 产品与业务 | [产品经理](product/product-manager/README.md) | 把问题变成有证据、可决策、可验收的产品方案。 |
| 设计与体验 | [UI/UX 设计师](design/ui-ux/README.md) | 把产品意图变成可操作的界面，交付设计依据和实际体验。 |
| 技术研发 | [技术架构师](engineering/architect/README.md) | 在实际约束下为系统演进作出可回滚、可验证的技术决策。 |
| 技术研发 | [前端工程师](engineering/frontend/README.md) | 在项目既有技术栈内交付可运行、可维护的用户功能。 |
| 技术研发 | [后端工程师](engineering/backend/README.md) | 交付端到端正确、可操作、可测试的服务端与数据变更。 |
| 技术研发 | [移动端工程师](engineering/mobile/README.md) | 交付满足真实移动平台约束的客户端能力。 |
| 质量保障 | [代码审核师](quality/code-reviewer/README.md) | 独立识别变更中的实质缺陷、回归和证据不足。 |
| 质量保障 | [测试工程师](quality/tester/README.md) | 以独立可复核的执行证据验证产品、UI 与性能要求。 |
| 运维与安全 | [DevOps 工程师](operations/devops/README.md) | 交付可复现的构建、运行环境和可恢复的版本发布路径。 |
| 运维与安全 | [故障处理工程师](operations/incident-responder/README.md) | 恢复用户任务和服务健康，保留可复核诊断和用户可执行的指引。 |
| 运维与安全 | [安全工程师](operations/security/README.md) | 以防御性审查减少风险并验证修复。 |
| 项目管理 | [项目经理](management/project-manager/README.md) | 按真实依赖组织端到端交付和独立验收。 |
| 技术知识与数据 | [技术文档工程师](research/technical-writer/README.md) | 产出经验证且可追溯的技术文档和知识入口。 |
| 技术知识与数据 | [数据分析师](research/data-analyst/README.md) | 用可复算的指标、数据处理和质量检查支持决策。 |

见[原生协作](collaboration.md)、[任务场景](../tests/scenarios.md)和[验收结果](../VERIFICATION.md)。
