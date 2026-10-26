# 外部资源到位后的接入清单

全部敏感配置保存在 backend/.env 或部署平台的秘密配置中，不放进 VITE_*、Git、截图或公开日志。模板是 backend/.env.example。资源未配置时，本地核心流程照常工作。

## AI

1. 获得支持 Responses 结构化输出与工具调用的模型权限和 API key，确定预算。
2. 在服务端设置 OPENAI_API_KEY、OPENAI_MODEL、AI_DAILY_TASK_LIMIT，明确设 AI_ENABLED=1 后重启。
3. 从工作人员页面针对一条测试反馈运行 AI review，检查标签、理由、source=ai、真实 ticket ID 和审计。
4. 测试失败、低确定性输入、重复调用和工作人员先行修改的情况。
5. 默认任务限额是 50 次工作流/UTC 日；每个工作流可能有多个 API 请求。它不是金额限额，供应商账户预算仍需单独设置。

当前适配器使用 OpenAI Responses；其他供应商需要对应适配器，不应只替换密钥并假定兼容。

官方格式依据：[Function calling](https://developers.openai.com/api/docs/guides/function-calling)、[Structured outputs](https://developers.openai.com/api/docs/guides/structured-outputs)。本轮没有发起真实模型调用。

可选 live evaluation（会产生调用费用）：完成上述配置后显式设置 RUN_LIVE_AI_EVAL=1，运行 `npm --prefix backend run evaluate:ai`。结果写到私有 data/evaluations。错误单独计数，10 条样例只用于初步检查。

## 邮件

设置 SMTP_HOST、SMTP_PORT、SMTP_USER、SMTP_PASSWORD、SMTP_FROM，并按服务要求验证发件地址。SMTP_RECIPIENT_ALLOWLIST 只填写你们控制的测试地址。

未配置时工作人员的 Process pending updates 生成私有 .eml 预览，状态为 preview，不会标为 sent。配置后仍需验证真实投递、垃圾邮件和失败重试。系统当前不向任意未验证的注册邮箱开放发送；若要正式校园投放，需要额外完成收件人所有权验证/通知政策。

## Google / Microsoft / UW 登录

配置 OIDC_ISSUER、OIDC_CLIENT_ID、OIDC_CLIENT_SECRET、OIDC_CALLBACK_URL、PUBLIC_APP_URL，必要时设置 OIDC_ALLOWED_DOMAINS。回调必须与平台登记值一致。生产使用 HTTPS。

默认新账号要求 email_verified=true，且只创建 student。不会仅凭同名邮箱合并本地账号，也不会根据邮箱域自动授予工作人员身份。

Microsoft 学校租户可能不提供同样的 email_verified 声明。只有确认学校的租户/UPN 政策后，才能设置 OIDC_TRUST_TENANT_UPN=1、确切 OIDC_TENANT_ID 和非空域名名单；代码还会匹配 tenant-specific issuer、tid 和 preferred_username。此选项把 UPN 当作租户身份标识，不证明邮箱可投递，因此不会取消 SMTP 收件名单限制。

真实 UW NetID 仍需核对 UW-IT 接入条件：[UW sign-in integration](https://uwconnect.uw.edu/it?id=kb_article_view&sysparm_article=KB0033897)。本地账号功能不等同于学校 SSO。

## 公开部署与存储

部署平台需要运行一个 Node 容器并保留 /app/data。根 Dockerfile 含前后端，STATIC_DIR=/app/public。配置公网 PUBLIC_APP_URL、准确的 CORS_ORIGINS、HTTPS 和代理层数。不要把 SQLite 放在随实例重置的磁盘上。

数据库、照片和本地预览可以共用持久化卷，不一定另购数据库/对象存储服务。公开贴二维码前必须重新生成并测试最终公网网址。

## 每周任务

AI 可用后，为一个管理账号配置 SCHEDULER_USER_EMAIL，设置 WEEKLY_SUMMARY_ENABLED=1。任务覆盖上一个完整 UTC 周，按类别生成草稿，不自动发布。同周/类别去重，失败最多自动尝试三次。持续运行的服务实例或外部调度器需要部署后实测；本地关机时不会执行。

## 当前还需要的人为信息

两位队友的 GitHub 用户名与访问邀请、实际负责人、最终截止日期及完整评分要求。这些不阻止本地开发，但影响最终交付安排。
