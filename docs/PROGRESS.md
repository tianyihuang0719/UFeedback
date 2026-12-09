# 当前完成情况

**生产人工处理版的验收记录截至 2026-10-26：110 项中 105 项通过、5 项未执行，G10 已修复并完成生产回归。Phase III 状态截至 2026-12-04：Groq AI 已在本地多服务环境实现并测试，尚未部署到正式站点。**

## 已上线

正式网址：[UFeedback](https://ufeedback-tianyi.vercel.app/)。Vercel 项目从 GitHub `main` 发布，使用 Vercel Hobby + Supabase Free 和平台免费域名。没有启用付费套餐、模型调用或付费附加服务。

- UW Tacoma、UW Bothell、UW Seattle 三校，官方建筑目录分别为 23、27、224 个，见 [地点来源](CAMPUS_LOCATIONS.md)。原演示学校和旧地点停用，已有反馈保留。
- 用户名注册登录、一次性恢复码、会话撤销；学校为自我声明且注册后固定，不验证学籍。
- 学生、工作人员、管理员权限；特权操作按学校和部门隔离。
- 匿名和登录反馈、二维码地点预填、私有图片、相似问题加入、重复问题合并。
- 工作人员审核、指派、内部维修工单、公开回复、状态追踪、统计与人工周报。
- 正式站点仍使用强制关闭 AI 的 Vercel 入口；本地 Phase III 已接入 Groq AI 分诊、符合条件时创建维护工单，以及有统计依据的周报草稿。
- Phase III 本地栈提供 Express 网关与三个独立服务、网关 OpenAPI YAML、React Router 页面和报告 CRUD；`AI_MODE=mock npm start` 可在不配置 Groq 的情况下通过真实服务调用路径演示 AI。
- PostgreSQL 持久化、本地 PGlite、旧 SQLite 无损导入、一致性备份与空目标恢复。
- Vercel 同源前后端、Supabase 私有图片存储、数据库限流、专用项目身份检查及数据库证书验证。
- 线上入口强制关闭 AI；OIDC、邮件和常驻调度已退出运行路径，旧安全回归保留。

## 验收与修复

完整方法、逐项结论、截图和日志见 [验收报告](ACCEPTANCE_RESULTS_2026-10-26.md)，后续复测使用 [操作清单](ACCEPTANCE_WALKTHROUGH.md)。

| 项目 | 当前结果 |
| --- | --- |
| 13 个既有账号 | 学校、角色、部门和权限均已复核；手机扫码由用户实测通过 |
| 110 项验收 | 105 项通过，5 项未执行，无未修复失败 |
| G10 指派筛选 | [PR #16](https://github.com/tianyihuang0719/UFeedback/pull/16) 已合入并部署；按所选类别筛选员工，切换类别清理失效分派，保留合法管理员分派 |
| 生产回归 | 四部门、General 映射、保存刷新、类别切换、普通员工范围和后端越权拒绝通过 |
| 未执行照片页面 | E02、E04、E06 按用户要求暂停，不计作通过 |
| 未执行生产分页 | F09、G04 生产样本不足；已有本地 27 条样本补充通过，仍不计作生产通过 |

本轮保留了 10 条新增反馈、8 个有效问题和 5 个工单，均已完成规定的处理收尾；账号权限和临时改密已恢复。完整追踪码、恢复码和登录信息只保存在本机 Git 忽略的私密文件，不写入 GitHub。早期部署测试中清理临时数据的记录不代表本轮验收数据也已删除。

## 自动检查与部署验证

- `npm run check`：50/50 后端测试、19/19 前端测试、接口契约、前端构建及部署依赖检查通过。
- Phase III 多进程集成使用 `npm run test:phase3`；真实 Groq 检查为显式选择的 `npm run test:phase3:live`，使用本地隔离数据库与合成反馈。该本地检查不代表生产 AI 已部署或已完成有代表性的模型质量评估；命令说明见 [根 README](../README.md)。
- [验收报告版本 main CI](https://github.com/tianyihuang0719/UFeedback/actions/runs/40328268919) 四项通过，含原生 PostgreSQL 17 的迁移、连接池、事务和统计检查。[最新 main 检查](https://github.com/tianyihuang0719/UFeedback/actions/workflows/ci.yml?query=branch%3Amain) 随后续维护提交更新。
- G10 修复后的生产构建为 `/assets/index-DPIRVsOY.js`。发布后健康接口、报告追踪和数据保留通过，详见报告内发布记录。
- 前端 lint 退出 0、无错误，有 21 个既有警告；不把这些警告写为已修复。
- 生产数据库与存储凭据仅配置在 Vercel Production，未提供给 PR Preview 或浏览器。私密文件、数据库、上传材料均不进入 Git。

## 尚待完成

- 如恢复全量手工验收，补测上述 3 个照片页面分支和 2 个生产分页分支。
- 评估 Groq 分类质量，使用合适的样本和明确的指标；小型合成样本不能代表校园安全分类效果。
- 如需生产 AI，选择并部署 gateway 与三个服务的托管环境，配置服务端密钥、Groq 和预算限制，完成端到端权限和生产回归。当前 Vercel 正式入口保持 AI 关闭。
- 两位队友提供 GitHub 用户名并接受邀请后，再分配 A/B/C 和 CODEOWNERS。
- 确认最终评分标准和截止日期。演示前复核平台可用性、免费额度及闲置暂停状态，见 [DEPLOYMENT.md](DEPLOYMENT.md)。

管理员初始化、私密凭据保存、升级与备份步骤分别见 [README](../README.md)、[部署文档](DEPLOYMENT.md) 和 [运维文档](OPERATIONS.md)。
