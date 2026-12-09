# 三人分工与接口边界

暂不绑定提案中的姓名。由三个人根据实际能力选择 A、B、C；GitHub 用户名确定后再更新 CODEOWNERS 和 issue assignees。

| 角色 | 工作 | 主要目录 | 完成标准 |
| --- | --- | --- | --- |
| A 前端 | 学生端、工作人员端、手机适配、接口连接 | frontend/ | 真实提交、追踪、登录、处理和统计页面可操作 |
| B 后端 | 数据库、权限、业务接口、工单、服务间集成、部署 | backend/api-gateway/、backend/feedback-service/、backend/workflow-service/ | 数据和权限正确，服务与前端联调，部署后数据保留 |
| C AI 与验证 | Groq、提示词、工具请求、周报、模型质量评估、演示验证 | backend/ai-service/、backend/integration/、backend/test/ai/ | AI 工具在服务端受约束地执行；摘要引用真实统计证据；记录模型质量与验证范围 |

这是主要负责范围，不是禁止协作。跨目录修改时先与负责人协调，同一份 schema、路由或公共契约避免同时独立修改。

## 已固定的协作边界

- 前端按 `backend/docs/API.md` 调用，不自行猜字段。
- 类别、状态、紧急程度使用 `shared/contracts.json`。`npm run check:contracts` 检查与后端枚举一致。
- Phase III Groq 工具集成已在本地多服务环境完成；B + C 继续协作处理部署与质量评估。C 不直接改数据库绕过后端权限和审计。
- 模型提供分类、理由和工具请求；是否允许执行由服务端验证。报告关联、地点和执行权限来自可信服务器上下文。
- 本地多服务环境提供真实 Groq AI 流程；正式 Vercel 环境仍强制禁用 AI。前端按 `/api/meta` 的功能标记展示可用状态。
- A 和 C 可以并行开展各自模块；B 维护现有接口并安排小步联调。

## 公共文件协调

| 文件 | 协调方式 |
| --- | --- |
| backend/src/schema.sql、迁移文件 | B 统一维护并说明升级步骤 |
| backend/src/app.js、domain.js、stats.js | B 维护，C 通过集成 PR 协作 |
| shared/contracts.json、backend/docs/API.md | 涉及的角色共同确认 |
| 根 package.json、scripts/、.github/ | 仓库维护人协调；默认当前仓库所有者 |
| frontend/package-lock.json | A 修改依赖时更新 |
| backend/package-lock.json | B/C 加依赖前协调，避免同时冲突 |

## 当前维护顺序

核心学生/工作人员界面、人工业务和本地 Phase III AI 流程已实现，下一步不应重复从零开发。A 负责浏览器/移动端验收和体验修复；B 负责 Supabase/Vercel 运维、学校权限、备份恢复及多服务部署方案；C 负责模型质量评估与演示验收。当前零费用线上版本强制禁用 AI，不能宣称生产 AI 已上线。

每天先更新 main，再创建或继续自己的任务分支。结束时 push，完整小功能通过 PR 合并。代码与迁移脚本共享；数据库、照片、账号密码及 .env 不随 Git 同步。
