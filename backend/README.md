# UFeedback 后端核心

当前交付：可以运行和验证的后端模块。前端、真实模型调用和公开上线是接下来的工作。

## 已实现

- Express API + 文件型 SQLite 数据库，进程重启后数据保留。
- 本地账号注册、登录、注销、会话过期；密码用 scrypt 加盐散列，会话令牌只存散列。
- 自助注册只创建学生账号。工作人员和管理员通过本地管理命令创建。
- 学生提交具名或匿名反馈，地点、评分、类别和描述均有校验。
- 登录学生查询自己的反馈；匿名提交者使用随机查询凭证查询。
- 工作人员按部门处理问题，管理员可跨部门处理和转交。
- 修改标签、分配负责人、更新状态、给提交者留下可见回复。
- 内部维修工单创建、取消和审计；同一问题的重复创建请求返回同一有效工单。
- 工单状态随问题状态变化；问题支持重新打开。
- 真实数量、平均评分、按日统计、问题排序及周报草稿/发布接口。
- 真实 HTTP 测试覆盖主要流程和权限边界。

`GET /api/meta` 返回功能开关。当前 AI、邮件、照片、重复检测均为 `false`。新反馈进入 `needs_review`，不会伪称 AI 已经处理。当前周报文字由工作人员填写，统计快照由数据库生成。

## 本地启动（Windows PowerShell）

要求 Node.js 24.14 或更高的 24.x；使用内置 `node:sqlite`。不需要另装数据库服务。

从此目录运行：

```powershell
npm.cmd ci
Copy-Item .env.example .env
npm.cmd run seed
npm.cmd run create-user -- --email admin@example.test --name "Project Admin" --role admin
npm.cmd start
```

创建账号时会提示输入密码，输入内容隐藏；密码至少 12 个字符。以上邮箱是演示账号名称，无需实际收件，但不能冒充学校认证。

创建部门工作人员：

```powershell
npm.cmd run create-user -- --email facilities@example.test --name "Facilities Staff" --role staff --department facilities
```

部门值：`facilities`、`dining`、`events`、`general`。没有默认管理员或默认密码。

非交互环境可临时设置 `BOOTSTRAP_PASSWORD` 后运行创建命令，完成后移除该环境变量。不要把密码写进命令行参数或提交到仓库。

启动后：

- 健康检查：`http://localhost:3001/health`
- 功能与枚举：`http://localhost:3001/api/meta`
- 地点列表：`http://localhost:3001/api/locations`
- 默认数据库：`backend/data/ufeedback.sqlite`

演示地点只有 `GWP320`、`DINING-DEMO`、`EVENT-DEMO`，后两处明确是模拟地点。

## 前端协作

接口契约、请求样例和错误格式见 [docs/API.md](docs/API.md)。

建议 React 开发服务器使用 `http://localhost:5173`，对应默认 CORS 设置。二维码可以指向未来前端的 `/report?location=GWP320`。前端仍需从地点 API 验证该标识。

所有 API 使用 JSON；登录后在 `Authorization: Bearer <token>` 中传会话令牌。匿名查询凭证放在 `X-Tracking-Token` 请求头。令牌需要妥善保管，不放进服务器请求 URL。

## 验证

```powershell
npm.cmd test
```

测试会启动本机临时服务、使用独立测试数据库，覆盖注册登录、会话失效、部门权限、匿名隐私、工单去重与撤销、状态流转、SQLite 持久化、统计范围、周报权限和基本输入校验。

## 单实例部署

已经提供 Dockerfile 和 Compose 配置。此电脑没有 Docker；容器构建由仓库 GitHub Actions 的 Container build 检查执行。首次云端构建已通过，公开部署与实际运行验收仍待完成。

有 Docker 的环境中，从此目录运行：

```text
docker compose up --build -d
docker compose exec api npm run seed
docker compose exec api npm run create-user -- --email admin@example.test --name Admin --role admin
```

Compose 将 API 绑定到宿主机 `127.0.0.1:3001`，供反向代理使用。公开部署时配置 HTTPS，并把 `CORS_ORIGINS` 改成真实前端的 origin。仅在恰好一层可信反向代理后设置 `TRUST_PROXY=1`，多层代理需要按实际拓扑修改配置。

SQLite 文件必须位于持久化磁盘，当前方案只部署一个 API 实例。Compose 使用命名数据卷；不适合没有持久化磁盘的 serverless 部署。上线后应安排数据库一致性备份；不要只复制运行中的主文件而遗漏 WAL。

## 当前明确的范围

- 真实登录采用应用本地账号，尚未接入 UW NetID、邮件验证或忘记密码。
- `anonymous=true` 对工作人员隐藏提交者身份；登录提交仍保留内部账号关联，以支持“我的反馈”。完全未登录的匿名反馈只靠查询凭证找回。
- 回复是查询页可见的站内更新，尚不发送邮件或推送通知。
- 每条反馈先对应一个问题。合并、投票、重复检测暂未开发。
- 维修工单在本应用内部保存，尚未连接学校系统。
- API 限流当前在单进程内存中，重启后重置；是课程单实例的基础限制。
- 周报 API 当前提供真实统计和人工草稿。真实 AI 分类、工具调用、AI 周报和定时任务尚未实现。

## 下一阶段

1. React 学生页和工作人员收件箱连接现有 API，跑通反馈处理流程。
2. 确定模型供应商并在服务端配置 API key；接入分类及受约束的建单工具调用，失败时保留人工复核。
3. 基于统计 API 生成可溯源的 AI 周报草稿。
4. 选择带持久化磁盘的部署环境，完成 HTTPS、域名和实际部署验证。

课程材料和仍待确认的决策见 [docs/PROJECT.md](docs/PROJECT.md)。
