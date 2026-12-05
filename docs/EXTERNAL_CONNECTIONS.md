# 外部资源

当前生产部署只需要 GitHub、Vercel Hobby、Supabase Free。公开仓库 `tianyihuang0719/UFeedback`、Vercel 项目 `ufeedback` 和 Supabase 专用项目 `ufeedback` 已建立并完成上线验证。正式地址为 [UFeedback](https://ufeedback-tianyi.vercel.app/)，从 `main` 发布。详细配置与免费限制统一见 [DEPLOYMENT.md](DEPLOYMENT.md)，实际验收范围见 [验收报告](ACCEPTANCE_RESULTS_2026-10-26.md)。

当前正式站点暂不需要 NetID/OIDC、学校 API、邮箱/SMTP、付费域名、常驻服务器或模型密钥。

Phase III Groq 工具集成已在本地多服务环境实现；真实模型调用仅用于显式选择的本地测试。Vercel 入口强制关闭 AI 请求。生产启用前需部署 gateway 和三个服务、配置服务端模型凭据与预算，并验证端到端权限和分类/周报质量；详见 [部署文档](DEPLOYMENT.md)。

旧 NetID、邮件和常驻调度代码仅位于 backend/test/legacy/，用于保留迁移回归覆盖，不加载到应用、不安装为生产依赖，也不是当前上线功能。
