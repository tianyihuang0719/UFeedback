# 当前完成情况

## 已上线（2026-10-26）

正式网址：https://ufeedback-tianyi.vercel.app/

Vercel Hobby + Supabase Free，使用平台免费域名。GitHub PR #13 已经仓库所有者批准并合并 main，Vercel 从 main 发布。没有启用付费套餐、模型调用或付费附加服务。

- 黑白界面，用户名注册登录，注册选择学校；学校为自我声明，不验证在校身份。
- 一次性账号恢复码、会话撤销、学生/工作人员/管理员权限、学校与部门隔离。
- 匿名和登录反馈、二维码地点预填、私有图片、相似问题加入、重复问题合并。
- 工作人员审核、指派、内部维修工单、公开回复、状态追踪、统计与人工周报。
- PostgreSQL 持久化、本地 PGlite、旧 SQLite 无损导入、一致性备份及空目标恢复。
- Vercel 同源前后端、Supabase 私有图片存储、数据库限流、专用项目身份检查及官方 CA 证书验证。
- 零费用线上入口强制关闭 AI；OIDC、邮件、常驻调度已退出当前运行路径，旧安全回归测试保留。

## 已验证

- 本地完整检查：46/46 后端测试通过，接口契约、前端构建及部署打包检查通过。新增三校目录、逐校提交/二维码、停用地点及旧数据追踪回归。
- GitHub CI 40304393702 四项通过，包含原生 PostgreSQL 17 的迁移、连接池、事务和统计验证。
- 真实 HTTPS 站点：健康接口、学校列表、注册登录、学校隔离、匿名追踪、私有图片上传和读取、拒绝公开图片读取、建单和状态更新、统计、一次性密码恢复及会话撤销。
- 浏览器已检查正式站点的反馈表单、管理员登录与统计页面。
- 正式环境重新部署后，两所学校的验收报告和私有照片仍然可读取。验收完成后，仅删除本轮记录 ID 的临时账号、反馈、工单及照片。
- 生产凭据仅设置在 Vercel Production，未提供给 PR Preview 或前端；私密文件被 Git 忽略。
- 原有 36 项测试保留，另增加学校隔离、账号恢复、并发撤销、存储及迁移恢复覆盖。

## 初始设置与后续事项

- 学校：University of Washington Tacoma、University of Washington Bothell、University of Washington Seattle；Demo University 已停用。官方建筑目录分别 23、27、224 个，见 [地点来源](CAMPUS_LOCATIONS.md)。
- UW Tacoma 管理员用户名：tiany。密码和恢复码保存在维护人的本地私密文件 backend/data/cloud-admin.txt，不能提交 GitHub。
- Bothell / Seattle 管理员：tiany_bothell / tiany_seattle，凭据在 backend/data/cloud-campus-admins.txt。完整手工验收的 13 个账号角色和操作步骤见 [操作清单](ACCEPTANCE_WALKTHROUGH.md)。
- 版本 5 升级前完成生产数据/照片备份并校验；升级后比对现有用户、反馈、问题、会话、工单、照片、处理历史、更新和周报，内容未改动。浏览器验证三校搜索、二维码分页、建筑预填和本地提交。
- 无阻止当前非 AI 版本使用的已知部署 blocker。
- 后续需要真实 AI 接入和质量评估，才能满足课程最终 AI 功能要求。
- 两位队友仍需提供 GitHub 用户名，完成邀请与角色分配；继续核对最终评分项。
- 免费额度和闲置暂停限制见 DEPLOYMENT.md。平台可用性与配额需要在演示前检查。
