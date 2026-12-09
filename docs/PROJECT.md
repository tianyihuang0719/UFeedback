# 当前项目范围

原始 Phase I 提案保存在 phase1-proposal.pdf。应用核心保持：扫码/选地点反馈、评分和照片、匿名追踪、工作人员审核、内部维护工单、处理更新、统计及周报。

已按用户确认调整：

- Vercel Hobby + Supabase Free，费用目标为 0。
- Sprint 2 微服务计划由一个独立 Express API Gateway 和 feedback、workflow、AI 三个服务组成。四个进程各有独立 `package.json` 和端口，三个后端服务分别校验自己的内部 `x-api-key`，由 Gateway 添加；根命令 `npm run install-all`、`npm start` 安装并启动本地集群。`vercel.json` 到 `api/index.js` 的 rewrite 不是 API Gateway，当前 Vercel 部署不满足该网关部署要求。
- 用户名/密码注册登录，注册时选学校，学校为自报信息，不验证学籍。
- 数据按学校隔离；工作人员还受部门限制。自助注册不能获取工作人员或管理员权限。
- 账号恢复码代替邮件重置；站内追踪代替 SMTP 通知。
- Phase III 已在本地多服务环境接入 Groq，用于 AI 分诊、受约束的维护工单工具调用和有统计依据的周报草稿；工作人员仍需审核 AI 结果。正式 Vercel 入口继续禁用 AI，生产部署与模型质量评估仍待完成。
- Groq 流程以工具调用为核心：`getFeedbackStats` 从 Feedback 服务读取授权统计，`createMaintenanceTicket` 由 Workflow 服务校验并执行；模型不直接访问数据库或内部服务。
- PostgreSQL 和私有对象存储替代生产本地 SQLite/文件目录。
- 黑白灰界面，仅保留必要任务说明。

人工处理版本已部署，13 账号验收记录为 110 项中 105 项通过、5 项未执行；G10 已修复并完成生产回归，详见 [验收报告](ACCEPTANCE_RESULTS_2026-10-26.md)。Phase III AI 已在本地实现和测试，但尚未部署到生产。最终课程是否要求生产启用 AI，需按课程评分标准确认；部署状态、截止日期、完整评分标准及另外两位队友账号仍待补充。

重复建议采用工作人员批准的公开标题关键词匹配；不是 AI 语义检测。校方工单系统由应用内部实现。当前学校为 UW Tacoma、UW Bothell、UW Seattle，建筑目录来自官方地图；原演示学校和旧地点仅停用，已有记录保留。目录与来源见 [CAMPUS_LOCATIONS.md](CAMPUS_LOCATIONS.md)。
