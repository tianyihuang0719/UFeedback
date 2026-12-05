# 零费用部署

目标：Vercel Hobby 托管当前前端与人工工作流 API，Supabase Free 提供 PostgreSQL 与私有图片存储。使用平台免费域名。不启用 Pro、付费试用、自定义域名购买或生产 AI 调用。

当前正式站点：[UFeedback](https://ufeedback-tianyi.vercel.app/)。Vercel 项目 `ufeedback` 从 `main` 发布；Supabase 专用项目 `ufeedback` 位于 us-east-1。首次上线与重新部署的数据保留已验收，详见 PROGRESS.md。以下步骤用于后续维护或重新建立独立环境。

最新完整操作记录见 [2026-10-26 验收报告](ACCEPTANCE_RESULTS_2026-10-26.md)：13 个账号，110 项中 105 项通过、5 项未执行；G10 指派名单问题已修复并完成生产回归。未执行的照片页面和生产分页分支不计作通过，不能以部署成功替代这些验收。

## 需要的账号

- 现有 GitHub：公开仓库 `tianyihuang0719/UFeedback`。
- Vercel：个人 Hobby 项目，由仓库所有者负责部署；队友通过 GitHub PR 协作。
- Supabase：Free organization 下的新项目。无需启用 Supabase Auth，登录由本项目实现。

账号已登录不等于项目已创建。已选项目名 `ufeedback`，Tacoma 管理员用户名 `tiany`，Bothell / Seattle 分别为 `tiany_bothell` / `tiany_seattle`。当前仅支持三个 UW 校区；Demo University 已停用。数据库密码由项目所有者保存；不要发到 GitHub 或写入 VITE_*。

## 顺序

1. 在 Supabase Free 创建专用项目，保存数据库密码。推荐数据库与 Vercel 函数使用相近的美国区域。
2. 从 Connect 复制 **Transaction pooler** PostgreSQL URL（通常端口 6543），启用 TLS 验证。不要把 Session pooler、数据库密码、service_role key 放到前端。
3. 在本地私有环境配置下表中的 Supabase 项，然后运行 `npm --prefix backend run prepare:cloud`。该命令执行版本迁移和种子地点，创建或验证私有 `feedback-photos` bucket。已有 public bucket 会拒绝继续。
4. 如需迁移旧数据，先按照 OPERATIONS.md 备份、验证，再恢复到空的目标数据库；不要同时创建新用户后再导入旧库。
5. 创建初始管理员：`npm --prefix backend run create-user -- --username <name> --school uw-tacoma --name <display-name> --role admin`。通过本地私密提示输入密码。保持 DATABASE_URL 指向预期目标。
6. 在 Vercel 导入 GitHub 仓库，Root Directory 选择仓库根目录。配置已写在 vercel.json。Node.js 24.x。使用正式的 main 或明确选定的已审核分支。
7. 添加服务端环境变量，绑定生产域名后重新部署。只为 Production 配置真实数据库凭据；不要让每个 PR Preview 默认使用生产数据。
8. 验证下述流程，再记录实际网址与部署版本。

| 服务端变量 | 内容 |
| --- | --- |
| `DATABASE_URL` | Supabase transaction pooler URL，包含数据库密码和 `sslmode=verify-full` |
| `STORAGE_PROVIDER` | `supabase` |
| `SUPABASE_URL` | 项目 HTTPS URL |
| `SUPABASE_SERVICE_ROLE_KEY` | 仅后端使用的 service_role key |
| `SUPABASE_STORAGE_BUCKET` | `feedback-photos` |
| `PUBLIC_APP_URL` | 最终 HTTPS 站点 origin，无结尾斜杠 |
| `AI_ENABLED` | `0`；Vercel 入口还会强制禁用 AI |

不需要 VITE_API_BASE_URL：当前线上 API 同源。不要使用 Vercel Marketplace 的付费数据库集成，也不要启用 Cron、SMTP 或常驻 worker。当前人工审核和统计均正常工作。

## Phase III AI 部署状态

Phase III 的 Express API gateway、feedback、workflow、AI 三个服务，以及 Groq 的 `getFeedbackStats` 和 `createMaintenanceTicket` 工具流程，已在本地多服务环境实现并测试。它们尚未部署到正式站点。正式 Vercel 入口仍使用 `api/index.js`，并强制设置 `AI_ENABLED=0`；仅在 Vercel 设置模型变量不会启用 AI。

启用生产 AI 前，需选择并部署可运行 gateway 与三个独立服务的托管环境，再让正式前端的 `/api` 请求到达 gateway（同源代理，或在构建时设置公开的 `VITE_API_BASE_URL` 并配置 gateway 的 `CORS_ORIGINS`）。gateway 必须能通过 `FEEDBACK_SERVICE_URL`、`WORKFLOW_SERVICE_URL`、`AI_SERVICE_URL` 访问各服务，并配置各自的 `FEEDBACK_SERVICE_KEY`、`WORKFLOW_SERVICE_KEY`、`AI_SERVICE_KEY`。每个服务只接受自己的 `x-api-key`；这些值必须是独立的随机密钥，只保存在服务端。

AI 服务端还需配置 `AI_ENABLED=1`、`GROQ_API_KEY` 和 `GROQ_MODEL`；workflow 服务配置 `AI_DAILY_TASK_LIMIT`。数据库和存储环境须按目标部署平台安全配置。不要把任何内部密钥或 Groq 密钥放入 `VITE_*`。完成实际部署、端到端权限检查、AI 预算/限额检查与生产回归前，继续保持生产 AI 关闭；此处不是可直接复制的生产部署配方。

云端准备命令只接受空的专用数据库或带有 UFeedback 身份标记的数据库，遇到其他应用的表会停止。迁移 004 创建项目标记，线上入口也会核对该标记，避免误连其他项目。

Supabase 数据库连接使用控制台提供的公开 CA 证书 `backend/certs/supabase-ca-2021.crt`，同时验证证书链和主机名。证书来自 [官方数据库证书下载](https://supabase-downloads.s3-ap-southeast-1.amazonaws.com/prod/ssl/prod-ca-2021.crt)，不是服务密钥；不要使用关闭证书验证的连接配置。

## 上线验收

- `/health` 返回 ok；首页、静态资源、学校列表和 QR 可访问。
- 注册、用户名登录、恢复码一次性重置、注销和过期会话符合预期。
- 三个校区各建测试账号，确认报告、照片、工单、人员、统计和周报不越权。完整步骤见 [操作清单](ACCEPTANCE_WALKTHROUGH.md)。
- 匿名报告能用追踪码恢复；没有追踪码/授权账号不能读取。
- 上传小于 3 MB 的图片，确认重编码、私有授权下载、每报告最多三张。
- 工作人员审核、创建工单、更新状态，学生可看到更新。
- 重新部署后账号、报告和照片仍在；备份可恢复到独立空目标。
- 非授权 Supabase public Data API 和 public Storage URL 无法读取数据。
- Vercel 与 Supabase 控制台仍显示免费套餐，没有付费增购。

## 免费限制

免费不是无限使用或永久可用承诺。Supabase Free 当前包含 500 MB 数据库、1 GB 文件空间等限额，闲置项目可能暂停；超限时停止上传/使用并清理或导出数据，不升级付费。Vercel Hobby 用于非商业课程展示；GitHub Actions 按当前仓库和账号的免费用量执行，避免无意义重复构建。演示前检查服务已唤醒。

依据：[Vercel Hobby](https://vercel.com/docs/plans/hobby)、[函数限制](https://vercel.com/docs/functions/limitations)、[Supabase Free](https://supabase.com/pricing)、[成本控制](https://supabase.com/docs/guides/platform/cost-control)、[PostgreSQL 连接](https://supabase.com/docs/guides/database/connecting-to-postgres)。套餐以实际控制台为准；没有授权任何收费。
