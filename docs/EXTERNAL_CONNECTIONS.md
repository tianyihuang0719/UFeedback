# 外部资源

当前部署只需要 GitHub、Vercel Hobby、Supabase Free。私有仓库 `tianyihuang0719/UFeedback`、Vercel 项目 `ufeedback` 和 Supabase 专用项目 `ufeedback` 已建立并完成上线验证。正式地址为 [UFeedback](https://ufeedback-tianyi.vercel.app/)，从 `main` 发布。详细配置与免费限制统一见 [DEPLOYMENT.md](DEPLOYMENT.md)，实际验收范围见 [验收报告](ACCEPTANCE_RESULTS_2026-10-26.md)。

暂不需要 NetID/OIDC、学校 API、邮箱/SMTP、付费域名、常驻服务器或模型密钥。

AI 适配器在 backend/src/ai/ 保留，离线测试不能证明真实模型效果。Vercel 入口强制关闭 AI 请求；将来启用前需提供模型权限、确定额度/预算、评估实际分类及周报质量，并明确改变当前零费用运行约束。

旧 NetID、邮件和常驻调度代码仅位于 backend/test/legacy/，用于保留迁移回归覆盖，不加载到应用、不安装为生产依赖，也不是当前上线功能。
