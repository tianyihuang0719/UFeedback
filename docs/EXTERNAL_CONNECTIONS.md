# 外部资源

当前部署只需要 GitHub、Vercel Hobby、Supabase Free。详细配置与免费限制统一见 [DEPLOYMENT.md](DEPLOYMENT.md)。Vercel 和 Supabase 账号已由用户在 Edge 登录；是否已创建项目需在部署阶段核实。

暂不需要 NetID/OIDC、学校 API、邮箱/SMTP、付费域名、常驻服务器或模型密钥。

AI 适配器在 backend/src/ai/ 保留，离线测试不能证明真实模型效果。Vercel 入口强制关闭 AI 请求；将来启用前需提供模型权限、确定额度/预算、评估实际分类及周报质量，并明确改变当前零费用运行约束。

旧 NetID、邮件和常驻调度代码仅位于 backend/test/legacy/，用于保留迁移回归覆盖，不加载到应用、不安装为生产依赖，也不是当前上线功能。
