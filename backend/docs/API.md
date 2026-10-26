# UFeedback API 契约 v0.1

本地 base URL：`http://localhost:3001`。所有示例标识均由实际响应替换。

## 公共约定

- 请求与响应：JSON，字段为 camelCase，时间戳是 UTC ISO 8601。
- 注册/登录返回 `{ user, token, expiresAt }`，会话默认有效 24 小时。后续传 `Authorization: Bearer <token>`。
- 工作人员注册不开放。通过管理命令创建 staff/admin，自助注册永远为 student。
- `staff` 只能访问本部门问题；`admin` 可访问所有部门和转交问题。
- 列表参数 `limit` 默认 25，范围 1–100；`offset` 默认 0，最大 1000000。
- 分页结果：`{ items, total, limit, offset }`。地点和工作人员列表只有 `{ items }`。
- 错误：`{ error: { code, message, requestId } }`。不要通过 message 文本判断程序分支，用 HTTP 状态和 code。
- 常见状态：400 输入有误、401 未登录/会话失效、403 权限不足、404 不存在、409 状态冲突、413 请求过大、429 请求过多。
- POST/PATCH body 上不认识的字段会被拒绝。评分为整数，布尔字段必须是真正的 JSON boolean。
- 所有接口禁止缓存。浏览器 origin 必须与后端 `CORS_ORIGINS` 一致。

## 功能和枚举

`GET /health`：`{ status: "ok", service: "ufeedback-backend", ai: "not_connected" }`。

`GET /api/meta` 返回类别、状态、紧急程度、评分说明和功能开关。当前真实模型、邮件、图片、重复检测尚未连接。

| 字段 | 值 |
| --- | --- |
| category | facilities / dining / events / other |
| department | facilities / dining / events / general |
| urgency | low / normal / urgent |
| status | open / acknowledged / resolved |
| reviewStatus / triageStatus | needs_review / reviewed |
| rating | 整数 1–5，1 很差，5 很好 |

`other` 路由到 `general` 部门，其他类别对应同名部门。紧急程度不从评分自动推断。

## 登录

| 方法与路径 | 请求 | 成功响应 |
| --- | --- | --- |
| POST /api/auth/register | email, password, displayName | 201，会话和用户 |
| POST /api/auth/login | email, password | 200，会话和用户 |
| GET /api/auth/me | 需要登录 | 200，`{ user }` |
| POST /api/auth/logout | 需要登录，无 body | 204，当前会话立即失效 |

密码长度 12–128，displayName 长度 1–80。邮箱用作本地账号标识，当前不验证邮箱所有权。

```json
{
  "email": "student@example.test",
  "password": "choose-a-long-password",
  "displayName": "Student"
}
```

用户对象：`{ id, email, displayName, role, department }`。会话令牌是随机不透明值，不是 JWT。前端建议保留在内存；如果需要刷新后保持登录，应单独设计存储策略。

## 学生流程

`GET /api/locations` 不要求登录，响应：

```json
{
  "items": [
    { "id": "GWP320", "name": "GWP 320", "building": "GWP" }
  ]
}
```

`POST /api/reports` 可登录或匿名调用：

```json
{
  "locationId": "GWP320",
  "category": "facilities",
  "rating": 2,
  "description": "The heater is broken and the classroom is very cold.",
  "anonymous": true
}
```

description 去除首尾空白后长度 5–4000。未登录默认匿名，登录默认具名；未登录且传 `anonymous=false` 会返回 401。

响应 201：`{ report, issue, trackingToken }`。每次提交当前都会新建一个问题，暂不自动合并。新建问题为 open / normal / needs_review，没有自动维修工单。

report 对象：

```json
{
  "id": "report-uuid",
  "issueId": "issue-uuid",
  "locationId": "GWP320",
  "category": "facilities",
  "rating": 2,
  "description": "The heater is broken and the classroom is very cold.",
  "anonymous": true,
  "triageStatus": "needs_review",
  "triage": null,
  "createdAt": "2026-10-26T00:00:00.000Z"
}
```

`trackingToken` 只在提交响应中提供一次。匿名查询需要前端保存这个凭证；忘记后未登录提交者无法找回。凭证等同于该反馈的读取权限。

`GET /api/reports/:reportId`：传 `X-Tracking-Token: <trackingToken>`；或由该报告所属账号登录调用。响应：`{ report, issue, updates, timeline }`。

匿名反馈对工作人员隐藏身份；如果登录后匿名提交，账号仍可通过“我的反馈”查看。不要把“对工作人员隐藏姓名”描述为数据库完全不保留账号关联。

查询响应只包含这条反馈、问题的当前状态、公开回复和状态时间线，不包含其他提交者的反馈、工单内部历史或账号数据。

`GET /api/my/reports?limit=25&offset=0` 需要登录，返回当前账号反馈，附带 status、urgency、locationName。

## 工作人员问题列表与详情

所有 `/api/staff/*` 需要 staff/admin 登录。

`GET /api/staff/issues` 支持 status、category、urgency、reviewStatus、locationId、limit、offset。默认按 urgent → normal → low、再按创建时间从旧到新排列。

issue 对象：

```json
{
  "id": "issue-uuid",
  "title": "The heater is broken and the classroom is very cold.",
  "category": "facilities",
  "department": "facilities",
  "urgency": "normal",
  "status": "open",
  "reviewStatus": "needs_review",
  "triageReason": "Awaiting review. AI triage is not connected yet.",
  "assigneeId": null,
  "location": { "id": "GWP320", "name": "GWP 320", "building": "GWP" },
  "reportCount": 1,
  "averageRating": 2,
  "createdAt": "2026-10-26T00:00:00.000Z",
  "updatedAt": "2026-10-26T00:00:00.000Z"
}
```

`GET /api/staff/issues/:id` 在 issue 对象基础上增加 reports、tickets、history、updates。

- reports：每条 report 增加 reporter。匿名时 null；具名时为 `{ displayName }`，不返回学生邮箱。
- history：内部审计记录，不展示在学生端。
- updates：给该问题所有提交者看的公开回复。

`GET /api/staff/users` 返回可供指派的工作人员 `{ id, displayName, role, department }`。部门工作人员只能看到本部门同事；管理员可看所有 staff/admin。

`PATCH /api/staff/issues/:id` 至少传一个字段：

```json
{
  "title": "GWP 320 heater failure",
  "urgency": "urgent",
  "triageReason": "Heating failure in an occupied classroom.",
  "assigneeId": "staff-uuid"
}
```

还允许 category；跨部门修改仅 admin 可用，转交时自动清除不再适用的负责人。`assigneeId: null` 清除指派。负责人必须属于目标部门或为 admin。

修改问题标题/标签不会自动将 report 标记已复核。使用下一节的 triage 接口完成逐条复核。

## 人工复核与后续 AI 接口边界

`POST /api/staff/reports/:reportId/triage`：

```json
{
  "category": "facilities",
  "subcategory": "heating",
  "sentiment": "negative",
  "urgency": "urgent",
  "reason": "Heating failure in an occupied classroom.",
  "needsReview": false
}
```

以上六个字段均必填。sentiment 为 negative / neutral / positive。当前 source 固定为 staff，不能由客户端伪装成 AI。更新 report 的 triage 和问题分类、紧急程度、复核状态；不自动建单。原因一行，最多 500 字符。

后续 AI worker 应由服务端读取报告、验证分类输出，再通过受约束的内部操作写入；不能把这个工作人员接口公开给学生。接入 AI 时需要添加真实模型调用和 source=ai 的执行记录。

## 工单、状态和公开回复

| 方法与路径 | 请求 | 行为 |
| --- | --- | --- |
| POST /api/staff/issues/:id/tickets | `{ "reason": "Inspect the heater." }` | 仅 facilities 问题可建维修工单 |
| POST /api/staff/tickets/:id/cancel | `{ "reason": "Created by mistake." }` | 撤销，保留审计历史 |
| POST /api/staff/issues/:id/status | `{ "status": "acknowledged", "message": "Technician assigned." }` | 更新状态；message 可省略 |
| POST /api/staff/issues/:id/updates | `{ "message": "Replacement part is ordered." }` | 创建公开回复，返回 201 |

创建工单返回 `{ ticket, created }`：首次 201 / created=true；相同问题已有有效工单时 200 / created=false，返回同一个 ticket。取消后可重新创建。已解决的问题需重新打开后才能创建工单。

ticket 字段：id、issueId、status、urgency、source、reason、createdAt、updatedAt。当前 source 为 staff。工单状态额外支持 cancelled。

允许的问题状态变化：

- open → acknowledged
- acknowledged → resolved 或 open
- resolved → open

重复设置同一状态不会重复生成历史或回复。想再发一条相同状态下的消息，请使用 updates 接口。状态变更自动同步有效工单；已取消工单保持取消。

状态变更里的 message 和 updates 都对提交者可见，前端需要明确标注。当前“通知”指查询页可见更新，不发邮件。

## 统计和周报

`GET /api/staff/stats?start=2026-10-20&end=2026-10-27&category=facilities`

- start/end 可为 YYYY-MM-DD 或 UTC ISO 时间戳，省略默认最近 7 天，最大 366 天。
- 范围为 `[start, end)`，包含 start、不包含 end；日期对应 UTC 零点。
- 以 report.createdAt 选取反馈，按问题当前分类归类，状态也是当前状态。
- staff 强制限定自己的类别；admin 可以省略 category 查看全部。
- 返回 start、end、category、reportCount、issueCount、averageRating、byCategory、daily、byStatus、topIssues。
- 无反馈时 averageRating=null。daily 仅包含有反馈的日期，图表补零由前端完成。
- topIssues 中的 id 可链接到工作人员问题详情。当前按紧急程度、报告数、平均评分排序。

`POST /api/staff/summaries`：`{ content, start?, end?, category? }`，返回 201。content 长度 1–12000；统计范围同上，数据库自动保存当时统计快照。source=staff，status=draft。

`GET /api/staff/summaries?limit=25&offset=0`：分页列表，部门范围与统计一致。

`POST /api/staff/summaries/:id/publish`：将有权限的草稿发布，重复请求不改变首次发布时间。当前发布后只在工作人员列表可见，尚无学生公开周报页。

周报对象：id、start、end、category、content、stats、source、status、createdAt、publishedAt。

## 前端调用示例

```javascript
const response = await fetch('http://localhost:3001/api/reports', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    locationId: 'GWP320', category: 'facilities', rating: 2,
    description: 'The heater is broken and the room is cold.', anonymous: true,
  }),
});
const data = await response.json();
if (!response.ok) throw new Error(data.error.message);

// Persist this capability privately if anonymous tracking should survive refresh.
const { report, trackingToken } = data;
const tracked = await fetch(`http://localhost:3001/api/reports/${report.id}`, {
  headers: { 'X-Tracking-Token': trackingToken },
});
```

接口 body 上限 32kb。不要把上传文件塞进 JSON；图片上传需要下一阶段单独实现。
