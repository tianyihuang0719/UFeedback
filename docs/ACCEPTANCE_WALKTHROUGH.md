**完整跑完本清单需准备 13 个应用账号：3 个校区管理员、6 个工作人员、4 个学生。游客无需账号。GitHub、Vercel、Supabase 账号不计入这 13 个。已有相同学校和角色的账号可以复用。**

# UFeedback 全流程操作与验收清单

适用：三个 UW 校区、用户名登录、人工处理、AI 关闭的当前版本。每项可勾选；这是供你执行的清单，不代表下列所有操作都已经在生产环境执行过。

2026-10-26 的实际执行结果见 [验收与修复报告](ACCEPTANCE_RESULTS_2026-10-26.md)：110 项中 105 项通过、5 项未执行，G10 已修复并完成生产回归。本清单保留为后续复测模板。

正式地址：[UFeedback](https://ufeedback-tianyi.vercel.app/)。登录入口：[Sign in](https://ufeedback-tianyi.vercel.app/#/login)。建筑目录：[Campus locations](https://ufeedback-tianyi.vercel.app/#/locations)。

## 1. 账号、浏览器和材料

| 代号 | 学校 | 角色 / 部门 | 建议用户名 |
| --- | --- | --- | --- |
| TA | Tacoma | Admin | `tiany`（已有） |
| BA | Bothell | Admin | `tiany_bothell` |
| SA | Seattle | Admin | `tiany_seattle` |
| TF | Tacoma | Staff / Facilities | `test_tacoma_facilities` |
| TD | Tacoma | Staff / Dining | `test_tacoma_dining` |
| TE | Tacoma | Staff / Events | `test_tacoma_events` |
| TG | Tacoma | Staff / General | `test_tacoma_general` |
| BF | Bothell | Staff / Facilities | `test_bothell_facilities` |
| SF | Seattle | Staff / Facilities | `test_seattle_facilities` |
| T1 | Tacoma | Student | `test_tacoma_1` |
| T2 | Tacoma | Student | `test_tacoma_2` |
| B1 | Bothell | Student | `test_bothell_1` |
| S1 | Seattle | Student | `test_seattle_1` |

工作人员的 6 个账号先按学生注册，再由对应校区管理员在 **Account → School staff access** 中授权。普通注册和网页管理员界面都不能创建其他管理员。管理员通过受信任的本地 setup 命令建立，学校归属固定。

管理员凭据仅存本机私密文件：Tacoma 为 `backend/data/cloud-admin.txt`；新增 Bothell / Seattle 管理员为 `backend/data/cloud-campus-admins.txt`。不要将这些文件、密码或恢复码发到 GitHub。其他 10 个建议测试账号需要你注册，也可以复用已有同类账号。若用户名已被占用，换一个用户名并在自己的测试记录中对应代号。

准备两个独立的浏览器环境（例如 Edge 普通窗口和无痕窗口），另一个浏览器/手机用于跨账号隔离。**同一个普通浏览器的多个标签页共用登录和本机追踪码，不算两个独立用户环境。** 切换身份前先 Sign out；检测他人无权访问时，使用从未保存过该报告追踪码的窗口。

材料：一张不含个人信息、3 MB 以下的 JPEG/PNG/WebP；3 张正常图片；一张超过 3 MB 的图片；一个非图片文件；手机相机（测试二维码用）。有效图片的像素总量最多 2000 万。

建议所有反馈描述以 `[验收-日期-编号]` 开头，记录报告链接、完整报告追踪码、问题链接、账号和实际结果。生产环境测试会留下真实记录；页面没有删除反馈的功能。

推荐顺序：账号与授权 → 建筑与二维码 → 提交反馈 → 人工审核 → 工单与状态 → 合并 → 统计 → 权限 → 账号恢复。密码恢复和降级权限放最后。

## 2. 首页、注册和登录

- [ ] A01 退出登录后打开首页：显示 New feedback，可匿名提交；没有 Triage inbox / Insights。当前版本允许游客反馈，所以首页不是强制登录页。
- [ ] A02 点击 Sign in → 注册：填 Your name、Username、Password、School；学校只能选 University of Washington Tacoma、Bothell、Seattle，没有 Demo University。
- [ ] A03 分别创建 T1、T2、B1、S1：保存各自账号 recovery code，勾选已保存，再 Continue。注册成功进入对应学生账号。
- [ ] A04 创建 TF、TD、TE、TG、BF、SF，学校按上表选择；此时都是学生。
- [ ] A05 正常登录/退出：学生登录后进入 My reports，工作人员和管理员进入 Triage inbox；刷新页面仍保持有效登录；退出后后台导航消失。
- [ ] A06 同一用户名换大小写登录：仍是同一个账号。注册重复用户名（包括只改大小写）应失败。
- [ ] A07 注册缺少学校/姓名、用户名不合法、密码不足 12 字符：不能成功；用户名应为 3–40 个英文字母、数字、下划线、点或短横线。
- [ ] A08 错误密码或不存在的用户名：登录失败，不获得任何账号权限。
- [ ] A09 Account 显示自己的用户名、学校、角色；没有修改学校或自行升级身份的入口。
- [ ] A10 未登录直接进入 `#/staff`、`#/insights`：要求工作人员登录；登录学生也不能获得后台数据。

账号恢复码和报告追踪码是两种不同的凭据，不可互换。前者用于重设账号密码；后者形如 `报告ID.私密key`，用于取回某一条反馈。

## 3. 管理员分配工作人员

- [ ] B01 TA 登录 → Account → School staff access：填 TF 的 Existing username，Role 选 Staff，Department 选 Facilities → Update access。
- [ ] B02 同样为 TD、TE、TG 分配 Dining、Events、General；BA 给 BF、SA 给 SF 分配 Facilities。
- [ ] B03 被授权者重新登录：出现 Triage inbox、Insights，显示正确部门；旧会话应失效。
- [ ] B04 管理员可看本校全部类别；普通工作人员只看本校本部门。分配给谁不是权限边界：同部门工作人员仍可查看部门队列。
- [ ] B05 TA 尝试授权 B1 或 S1：应提示该学校找不到账号；不存在的用户名也应失败。
- [ ] B06 尝试通过该表单修改管理员：应被拒绝。Staff / Student 界面没有 School staff access。

## 4. 学校、建筑目录、搜索和二维码

地点单位为建筑，不是房间。房间、楼层、店名填在 Describe the issue。目录来源和全部建筑见 [CAMPUS_LOCATIONS.md](CAMPUS_LOCATIONS.md)。

- [ ] C01 游客 → Location QR codes：依次选 Tacoma、Bothell、Seattle，分别显示 **23、27、224** 个建筑。
- [ ] C02 搜索建筑名/缩写（大小写均可）：Tacoma 搜 `GWP`；Bothell 搜 `UW1`；Seattle 搜 `Mary Gates`。结果分别是对应校区建筑。
- [ ] C03 输入不存在的名称：显示 0 buildings；清空搜索恢复全部建筑；翻页后重新搜索会回第一页。
- [ ] C04 Next / Previous：每页最多 12 个建筑；首尾页的对应按钮禁用；切换学校后搜索清空并返回第一页。
- [ ] C05 登录 T1/B1/S1 后查看：School 固定为自己的学校；不同学校即便有同名 Founders Hall，也不会混在同一目录。
- [ ] C06 点建筑卡的 Report at this location：打开 New feedback，学校和建筑正确预填。
- [ ] C07 Download QR code：下载对应 SVG；用手机扫码，打开正式站点并预填同一建筑/学校。
- [ ] C08 Print this page：打印预览只包含当前搜索结果的当前页建筑二维码，不包含导航/翻页按钮。取消打印也不改变数据。
- [ ] C09 报告表单 Search buildings 搜到建筑并选中；更换搜索词不会悄悄改变已经选择的建筑。
- [ ] C10 游客在报告表单更换学校：原建筑选择和相似问题选择清空，只能选新学校建筑。
- [ ] C11 B1 登录后打开 Tacoma 的建筑二维码：不能提交跨校反馈，应提示地点不匹配；改选本校建筑即可继续。
- [ ] C12 打开旧 `#/report?location=GWP320` 或无效地点二维码：提示地点不可识别，需选择现有建筑。新目录没有 GWP 320、Demo dining hall、Demo event space、Demo library。
- [ ] C13 如果已有旧反馈：原来的 GWP 320 等历史名称、照片、追踪码和工作人员处理记录仍可读取；旧记录不会被删除或伪装成新建筑。

## 5. 提交反馈（建议按此顺序建立测试数据）

| 记录 | 身份 | 建筑 | 类别 | 用途 |
| --- | --- | --- | --- | --- |
| F1 | T1 | Tacoma / Garretson Woodruff & Pratt | Something is broken | 匿名、照片、完整维修流程 |
| F2 | T1 | Tacoma / 同一 GWP 建筑 | Something is broken | 实名、重复问题合并 |
| F3 | T2 | Tacoma / 同一 GWP 建筑 | Something is broken | 加入工作人员公开的相似问题 |
| D1 | T1 | Tacoma / University YMCA Student Center | Food & dining | 餐饮部门 |
| E1 | T1 | Tacoma / William W. Philip Hall | Campus events | 活动部门 |
| G1 | T1 | Tacoma / Mattress Factory | Something else | General 部门 |
| B-F1 | B1 | Bothell / Founders Hall (UW1) | Something is broken | Bothell 隔离与闭环 |
| S-F1 | S1 | Seattle / Mary Gates Hall | Something is broken | Seattle 隔离与闭环 |
| V1 | 游客 | 任一校区的建筑 | 任一类别 | 无账号追踪 |

- [ ] D01 T1 提交 F1：选 GWP、Something is broken、评分 2、输入 `[验收-日期-F1] GWP 320 heating is broken`，保留隐藏身份，添加一张正常图片，Send report。
- [ ] D02 成功进入 Report submitted：内容、建筑、评分、Open 状态正确；保存完整报告追踪码，刷新仍可查看，照片可打开。
- [ ] D03 T1 提交 F2：同一建筑和类别，类似内容，取消 Keep my identity hidden from staff。后续后台应能区分 F1 的匿名和 F2 的实名。
- [ ] D04 分别提交 D1、E1、G1，覆盖四种类别；可以使用不同评分覆盖 1–5，确认提交后评分一致。
- [ ] D05 B1、S1 分别提交 B-F1、S-F1。账号学校锁定，报告进入各自学校。
- [ ] D06 游客提交 V1：隐藏身份框强制勾选；无需注册，提交成功后保存追踪码。
- [ ] D07 不选建筑/不选评分、描述少于 5 字或超过 4000 字：不应成功创建反馈；修正后可提交。
- [ ] D08 正常连续提交：每次只有一条对应反馈；提交中按钮禁用，避免误双击。

F3 在下面“相似问题”步骤中建立；先不要创建。F1/F2 的描述使用相同英文关键词（如 `heating`），便于验证相似问题搜索。

## 6. 照片与私密访问

- [ ] E01 上传 JPEG、PNG、WebP：成功显示；服务器处理成私有图片，不是公开附件地址。
- [ ] E02 一次选 3 张正常图片：最多保存 3 张；一次选 4 张应提示限制。
- [ ] E03 单张超过 3 MB、非图片内容或损坏图片：拒绝上传，不出现损坏照片。
- [ ] E04 已提交反馈 → Add another photo：补传成功；累计达到 3 张后再上传应失败。
- [ ] E05 授权同校同部门工作人员可查看图片；他校工作人员/无追踪码的其他学生不应读取该报告图片。
- [ ] E06 若反馈成功但照片失败：报告仍存在，按页面提示从追踪页补传；不要为了重试照片重复提交整条反馈。

## 7. 我的反馈、追踪与恢复

- [ ] F01 T1 → My reports：能看到本人匿名和实名反馈；点开每条查看进度。登录后即使换设备，也能从账号找到本人反馈。
- [ ] F02 同一浏览器以游客查看 Saved on this browser：可看到本机保存追踪码的报告；这不意味着有权看到所有人的反馈。
- [ ] F03 用干净的无痕窗口打开 V1 的追踪页：没有凭据时提示恢复；粘贴完整追踪码 → Recover report，显示正确反馈。
- [ ] F04 输入错误追踪码、其他报告的追踪码或只有报告 ID：不能读取原报告。
- [ ] F05 T2 在未保存 F1 追踪码的独立窗口打开 F1 链接：不能看到 F1 的私密描述/照片。
- [ ] F06 先保存好 V1 追踪码，再 Clear saved recovery keys：本机快捷记录被清除，服务器反馈仍存在；用完整码可以恢复。
- [ ] F07 登录用户清除本机保存后：账号关联的本人反馈仍能通过 My reports 找到。
- [ ] F08 保持追踪页打开，在工作人员窗口发更新/改状态：约 8 秒的可见页面刷新后看到变化，手动刷新也一致。
- [ ] F09 本人反馈超过 25 条时测试 My reports 翻页；样本不足则记“未执行”，不要将其误记为通过。

## 8. 工作人员队列、审核与分派

- [ ] G01 TF 登录 → Triage inbox：默认筛选 Open，只看到 Tacoma / Facilities。TD、TE、TG 分别只看到本校对应类别。
- [ ] G02 BA/BF、SA/SF 分别查看：各自能看到 B-F1、S-F1，看不到 Tacoma 数据。TA 能看 Tacoma 四类别。
- [ ] G03 输入标题关键词、切换 Status / Urgency / Review / Category（管理员可选类别），确认结果变化；Refresh 可更新队列。
- [ ] G04 无匹配筛选：显示空结果；清除筛选后恢复。超过 25 个问题时验证上一页/下一页。
- [ ] G05 打开 F1：显示报告数、平均评分、原文、照片、审核状态和处理历史；匿名报告不显示提交者身份。F2 的实名信息可显示。
- [ ] G06 Edit issue details：更改 Title、Urgency、Routing reason、Assign to → Save details，刷新保留。可分配给本校本部门工作人员，也可选 Unassigned。
- [ ] G07 展开单条报告的 Manual review：填写 Category、Subcategory、Sentiment、Urgency、Reason → Save review；结果保留，来源为人工。
- [ ] G08 勾选 Keep in needs review 后保存：仍待审核；取消并保存：该报告完成审核。一个问题下若还有其他待审核报告，问题仍可能显示 Needs review。
- [ ] G09 普通工作人员不能把问题转给其他部门；管理员 TA 可更改 Category。测试前先把 Assign to 设 Unassigned，再改类别、保存，确认原部门失去访问，新部门可以看到。
- [ ] G10 将上述测试问题转回原类别，恢复后续流程。分派下拉框不能选他校或其他部门人员。

## 9. 相似问题与合并

- [ ] H01 在 F1 对应问题的详情中，把 Title 设为 `Heating broken in GWP`，勾选 Share as a similar open issue → Save details。
- [ ] H02 T2 新建 F3：同校、GWP、Facilities，描述包含 `heating`。等待搜索出现该问题的公开标题和报告数，不应暴露 F1/F2 私密描述或身份。
- [ ] H03 选择相似问题 → Add my report to this issue：新增一份报告，归入原问题；报告数增加，问题数不增加。
- [ ] H04 在另一份尚未提交的表单中选择相似问题，再点 My issue is different：取消加入选择，提交会建立独立问题。
- [ ] H05 更换建筑/类别：不能误加入之前选中的问题。取消 Share as a similar open issue、或将问题 Resolved 后，它不再作为可加入的开放相似问题。
- [ ] H06 打开 F2 的独立问题 → Merge duplicate issue，选 F1 对应目标 → Merge into selected issue：F2 报告移入目标，原问题显示合并提示和跳转。
- [ ] H07 用 F2 原追踪码访问：仍可追踪，显示合并后目标的处理进度；原更新/历史保留。
- [ ] H08 合并只允许同校、同建筑、同部门且目标未解决的问题；不同建筑/部门/学校不应列为可选目标。
- [ ] H09 若源和目标都已有有效维修工单：合并后保留有效目标工单、取消重复源工单并记录历史。需要两条未合并 Facilities 问题才能测试该分支。

合并没有撤销入口。只合并你为验收创建的记录，源与目标选择前核对编号。

## 10. 内部工单、公开更新、状态闭环

- [ ] I01 TF 打开未解决的 F1 问题，Reason for maintenance 填原因 → Create internal ticket，生成内部工单和历史。不会向学校官方报修系统发送请求。
- [ ] I02 已存在有效工单时不可重复创建；刷新后仍只有一个有效工单。
- [ ] I03 Cancel ticket → 填 Reason for cancellation → Keep ticket：取消本次取消操作，原工单仍有效。
- [ ] I04 再 Cancel ticket → 填原因 → Confirm cancellation：工单被取消，原因保留；问题未解决时可以另建新工单。
- [ ] I05 TD/TE/TG 处理非 Facilities 问题：不能创建维修工单。
- [ ] I06 填 Public update message → Send update：学生追踪页出现更新，问题状态不变；空消息不能发送。
- [ ] I07 Open → Acknowledge issue：变 Acknowledged，工单与历史同步；可同时附带公开消息。
- [ ] I08 Acknowledged → Mark resolved：变 Resolved，学生端显示解决，工单完成。Open 不直接跳过 Acknowledged 的页面流程。
- [ ] I09 Resolved → Reopen issue：回 Open，保留旧历史；有效工单同步重新打开，已取消工单不能复活。
- [ ] I10 Acknowledged → Reopen issue：也可回 Open。再完成 Acknowledge → Resolve，结束验收记录。
- [ ] I11 对 B-F1、S-F1，各由本校 Facilities 人员完成“人工审核 → 工单 → 更新 → Acknowledge → Resolve”，验证三校均可闭环。
- [ ] I12 Dining、Events、General 由对应人员完成“审核 → 更新 → Acknowledge → Resolve”，无需维修工单。

## 11. 统计和手工周报

- [ ] J01 管理员/Staff → Insights：选择包含验收数据的 From / Through；日期按 UTC 统计，Through 包含选定当天。
- [ ] J02 对照本校本范围的 Reports received、Distinct issues、Average experience、Issues now resolved。合并/加入会使报告数与问题数不同，不要求两者相等。
- [ ] J03 检查 Reports over time、By category、Top concerns；点击 Top concerns 的问题能打开授权范围内详情。
- [ ] J04 TA 切换 Category：统计随类别变化；TF 只能看到 Facilities 范围；BA/SA 的统计不能混入 Tacoma 数据。
- [ ] J05 选择没有反馈的日期范围：显示空状态，平均分不伪造为有数据；日期范围反向应被界面/接口拒绝。
- [ ] J06 Manual summary 输入内容 → Save draft：周报以 Draft 保存，记录当时统计快照。
- [ ] J07 Publish：变 Published，发布到工作人员工作区；学生端当前没有公开周报页，也不会发邮件。
- [ ] J08 保存周报后再新增/处理反馈：实时统计可以变化，已存周报快照不应被悄悄重写。
- [ ] J09 切换他校账号：不能看到原学校周报。普通工作人员也不能看到超出其部门的周报。
- [ ] J10 AI 生成按钮禁用，人工摘要可用；当前部署不应触发真实模型调用或产生 AI 费用。

## 12. 权限变更、会话和恢复（最后执行）

- [ ] K01 用 T2 作为恢复测试账号：Account → Current password → Generate new code，保存新码；旧账号恢复码立即失效。
- [ ] K02 当前密码错误：不能生成新码。
- [ ] K03 Sign out → Sign in → Forgot password：填 T2 用户名、有效账号恢复码、新密码，提交后保存再次生成的新恢复码。
- [ ] K04 新密码能登录、旧密码不能登录；已用恢复码不能再次重设密码；其他窗口里的旧会话失效。
- [ ] K05 错误/不完整恢复码或新密码不足 12 字符：失败，账号保持原状态。
- [ ] K06 TA 把 TF 从 Facilities 改成 Dining：TF 的旧会话失效，原 Facilities 分派解除；重新登录后只能看 Dining。测试完改回 Facilities。
- [ ] K07 TA 把 TF 降为 Student：重新登录后后台导航消失、原后台链接不可访问；再按 B01 恢复 Staff。
- [ ] K08 使用已过期会话（默认 24 小时，或在本地短会话配置中测试）：访问后台要求重新登录。不要把“尚未等到过期”记录为通过。

不要用唯一的正式管理员账号测试遗失恢复码，也不要把管理员密码改掉后继续依赖旧的本地凭据文件。

## 13. 隔离、安全和异常流程

- [ ] L01 无痕游客、学生、其他部门 Staff、其他学校 Admin，分别打开已知的非授权问题详情链接：不能看到内容或执行修改。
- [ ] L02 三校各自的报告、照片、工作人员列表、分派、合并目标、工单、统计、周报均保持校区隔离。
- [ ] L03 有完整报告追踪码的人可以查看该报告；这是设计的持有码访问，不要把追踪码分享给无关人员。
- [ ] L04 用户描述含 `<script>` / HTML：作为文字展示，不执行。测试用无害字符串即可。
- [ ] L05 页面网络暂时中断/请求失败：显示错误，可重新尝试；若已显示提交成功而图片失败，只补传照片。
- [ ] L06 在手机或窄窗口检查登录、提交、追踪、后台详情、建筑搜索和翻页：内容可读、按钮可点、黑白风格一致。
- [ ] L07 不存在的页面显示 Page not found；不存在的报告/建筑不给出他人数据。
- [ ] L08 限流：认证操作合计约 20 次/15 分钟/IP、提交约 60 次/小时/IP、普通 API 约 300 次/分钟/IP。若出现 Too many requests，等待窗口恢复；大量异常/翻页压力测试请在本地跑，不要持续冲击正式站点。
- [ ] L09 刷新页面、关闭后重开、重新登录：已提交反馈、图片、工单和周报仍存在。

直接篡改接口尝试提升角色、跨学校写入、伪造图片类型、并发创建重复工单等低层分支由自动化回归覆盖；手工界面清单并不意味着穷举所有输入组合。开发者在仓库运行 `npm.cmd run check` 查看结果，GitHub CI 另验证原生 PostgreSQL。

## 14. 本版没有的操作

以下不属于当前正式站点人工验收范围：NetID/学校身份认证、邮件/短信通知、真实学校维修系统、正式站点 AI 分类和 AI 周报（生产 AI 保持关闭；本地 Phase III AI 测试见 [根 README](../README.md)）、前台删除/编辑已提交反馈、前台删除图片/账号、修改账号学校、前台管理学校/建筑、撤销合并、公开学生周报页。学校是注册者自行声明，不代表已验证学籍。

## 15. 记录结果

每条标“通过 / 失败 / 未执行”，失败附操作编号、账号代号、学校、时间、页面 URL、实际结果和截图，**不要附密码或任何恢复码**。需要多条数据、旧反馈、超时或多个设备才能执行的分支，没有材料就标未执行。

验收通过的基本闭环：三校均有学生/游客成功提交、授权人员人工处理、学生看到进度；四部门权限正确；图片和追踪私密；建筑与二维码正确；统计与周报可核对；账号恢复和权限撤销有效。
