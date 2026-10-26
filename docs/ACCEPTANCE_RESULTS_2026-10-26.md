**是否全部顺利跑过：否。110项中105项通过、5项未执行；初测发现的G10已修复、合入GitHub并部署，生产回归通过。** 未执行项为按用户要求暂停的3个照片页面分支，以及生产样本不足的2个分页分支；后者已有本地27条样本补充通过。

# UFeedback 全流程验收与修复结果

## 执行范围

验收依据为 [ACCEPTANCE_WALKTHROUGH.md](ACCEPTANCE_WALKTHROUGH.md)。正式站点为 [UFeedback](https://ufeedback-tianyi.vercel.app/)。初测基于 f3e0427，时间从2026年10月26日约05:02 PDT起；修复和线上回归结束于 2026/10/26 06:02:44 PDT（UTC 2026-10-26T13:02:44.534Z）。

13个用户提供的既有账号全部复验。报告明确区分线上页面、线上API、用户手机实测和隔离本地验证；“通过”不表示每一个组合都用生产页面重新注册或重放。账号准备流程复用已有账号，并补充本地新账号注册验证。用户中途要求“照片提交暂时不测”，之后停止所有新的照片提交和补传；暂停前已完成的结果保留。

## 修复与发布

- 问题G10：管理员编辑 Facilities 问题时，下拉框曾能选 Dining、Events、General 员工，保存时后端才拒绝。初测时间为2026年10月26日05:27 PDT，账号TA，页面为 [F1工作人员详情](https://ufeedback-tianyi.vercel.app/#/staff/issues/78c48495-2450-4084-877b-cf069e8d2424)。
- 修复：按当前所选类别筛选员工，other 映射 General；管理员仍可分派。切换类别会清空失效员工分派，并保留合法管理员分派。后端权限、接口字段和数据库结构保持原有行为。
- GitHub：[修复PR #16](https://github.com/tianyihuang0719/UFeedback/pull/16)，修复提交 967c337d28ffa2954c59f6aea7145661862f1940，合入main提交 5a2508288c50b645078846e33c15f4a636ad0f0d。
- 发布：[Vercel部署记录](https://vercel.com/tianyi4/ufeedback/6Z39i6mDWkgojGPSEgaqWvXUqCbw)；生产静态资源为 /assets/index-DPIRVsOY.js。
- 回归：四部门名单、General映射、分派保存/刷新、类别切换自动清空、管理员保留、普通员工范围及后端越权拒绝全部通过。

![G10初测失败](acceptance-evidence-20261026/G10-admin-cross-department-option.png)

![G10生产修复回归](acceptance-evidence-20261026/G10-fixed-production.png)

## 回归检查

| 检查 | 结果 | 证据 |
| --- | --- | --- |
| 修复后 npm run check | 通过，46/46后端测试、契约、前端构建、部署检查 | [完整日志](acceptance-evidence-20261026/npm-check-after-fix.txt) |
| GitHub四项CI | 全部通过，包含原生PostgreSQL检查 | [CI](https://github.com/tianyihuang0719/UFeedback/actions/runs/40326780479) |
| 前端lint | 退出0，0错误；有既有警告类别 | [日志](acceptance-evidence-20261026/frontend-lint.txt) |
| 修复本地页面回归 | 四部门、General、自动清空和管理员保留通过 | [DOM](acceptance-evidence-20261026/G10-fixed-local-dom.txt) |
| 生产回归与数据保留 | 通过 | [发布后记录](acceptance-evidence-20261026/post-deployment.json) |

## 最终账号与数据状态

所有13个账号学校、角色和部门均已核对。TF恢复为Staff/Facilities。T2临时改密测试结束后已恢复 accounts_info 中的原密码；最终新恢复码和所有测试报告完整追踪码存于本机 Git 忽略的 backend/data/acceptance-20261026-private.json，不写入本报告或GitHub。原有账号文件和照片材料未纳入提交。

本轮在生产新增10份报告，合并后为8个有效问题，最终全部Resolved；另保留1个合并源问题的审计记录。创建5张内部工单，最终3张Resolved、2张Cancelled。保存2份人工周报（TF已发布，TA全类别为Draft）。暂停前保存的6张照片保留。原有历史反馈未删除或改写为新建筑。

| 代号 | 用户名 | 学校 | 最终角色 | 部门 |
| --- | --- | --- | --- | --- |
| TA | tiany | uw-tacoma | admin | — |
| BA | tiany_bothell | uw-bothell | admin | — |
| SA | tiany_seattle | uw-seattle | admin | — |
| TF | staff_facilities | uw-tacoma | staff | facilities |
| TD | staff_dining | uw-tacoma | staff | dining |
| TE | staff_events | uw-tacoma | staff | events |
| TG | staff_general | uw-tacoma | staff | general |
| BF | bothell_facilities | uw-bothell | staff | facilities |
| SF | seattle_facilities | uw-seattle | staff | facilities |
| T1 | student1 | uw-tacoma | student | — |
| T2 | student2 | uw-tacoma | student | — |
| B1 | bothell_student1 | uw-bothell | student | — |
| S1 | seattle_student1 | uw-seattle | student | — |

## 生产测试记录

下列链接不包含追踪密钥，仍需账号或持有码授权。F2原问题链接保留合并提示，报告本身追踪目标已变为F1。

| 记录 | 报告 | 最终问题 | 评分 | 最终状态 |
| --- | --- | --- | --- | --- |
| F1 | [a7be16b7](https://ufeedback-tianyi.vercel.app/#/track/a7be16b7-c480-4e57-950e-076332e7f3d3) | [78c48495](https://ufeedback-tianyi.vercel.app/#/staff/issues/78c48495-2450-4084-877b-cf069e8d2424) | 2 | resolved |
| F2 | [856b75f6](https://ufeedback-tianyi.vercel.app/#/track/856b75f6-36d8-42c1-888e-b8f9bd65c3cf) | [78c48495](https://ufeedback-tianyi.vercel.app/#/staff/issues/78c48495-2450-4084-877b-cf069e8d2424) | 3 | resolved |
| F3 | [5c20ee8f](https://ufeedback-tianyi.vercel.app/#/track/5c20ee8f-69be-4e29-880e-ea37d06874fb) | [78c48495](https://ufeedback-tianyi.vercel.app/#/staff/issues/78c48495-2450-4084-877b-cf069e8d2424) | 1 | resolved |
| F4 | [79dc0a1f](https://ufeedback-tianyi.vercel.app/#/track/79dc0a1f-bc5b-4c77-9449-52dc0f9d6177) | [0476d837](https://ufeedback-tianyi.vercel.app/#/staff/issues/0476d837-b7da-4d70-aa91-385868987919) | 3 | resolved |
| D1 | [b89c3ca7](https://ufeedback-tianyi.vercel.app/#/track/b89c3ca7-8f7d-482d-873c-5bd4a83841c0) | [f3164ce1](https://ufeedback-tianyi.vercel.app/#/staff/issues/f3164ce1-431b-4e51-9882-6b61e77fa7d6) | 1 | resolved |
| E1 | [32ac0465](https://ufeedback-tianyi.vercel.app/#/track/32ac0465-9005-4099-81f8-fc8c4ed76130) | [7519e5bc](https://ufeedback-tianyi.vercel.app/#/staff/issues/7519e5bc-43ad-4583-b85f-c4e264784ec6) | 4 | resolved |
| G1 | [25a15cb9](https://ufeedback-tianyi.vercel.app/#/track/25a15cb9-2609-460f-acde-5ef333848b04) | [7d4d5450](https://ufeedback-tianyi.vercel.app/#/staff/issues/7d4d5450-55cd-478f-bfa7-6215eb34881b) | 5 | resolved |
| B-F1 | [865bcfc4](https://ufeedback-tianyi.vercel.app/#/track/865bcfc4-843d-446d-8eb0-54c7fc4f498e) | [dd8bc2eb](https://ufeedback-tianyi.vercel.app/#/staff/issues/dd8bc2eb-0d98-4214-a7e1-ab94510eed42) | 2 | resolved |
| S-F1 | [6c82c16b](https://ufeedback-tianyi.vercel.app/#/track/6c82c16b-f81d-4ff8-a360-847fb6095436) | [22ede40a](https://ufeedback-tianyi.vercel.app/#/staff/issues/22ede40a-6b36-47fa-ac2b-538d35c240f3) | 3 | resolved |
| V1 | [c6e5a85c](https://ufeedback-tianyi.vercel.app/#/track/c6e5a85c-9ecc-486a-884b-35fe91193777) | [5c7abc53](https://ufeedback-tianyi.vercel.app/#/staff/issues/5c7abc53-161a-43f0-9da9-3d84c29760f4) | 4 | resolved |

## 统计核对

日期区间为2026-10-26 00:00至2026-10-27 00:00 UTC，包含原有历史反馈。统计已独立枚举授权报告核对。合并与加入使报告数大于问题数。

| 范围 | 报告数 | 不同问题 | 平均评分 | 已解决问题 |
| --- | --- | --- | --- | --- |
| TA | 9 | 7 | 2.8889 | 6 |
| BA | 1 | 1 | 2.0000 | 1 |
| SA | 1 | 1 | 3.0000 | 1 |
| TF | 6 | 4 | 2.6667 | 3 |
| TD | 1 | 1 | 1.0000 | 1 |
| TE | 1 | 1 | 4.0000 | 1 |
| TG | 1 | 1 | 5.0000 | 1 |
| BF | 1 | 1 | 2.0000 | 1 |
| SF | 1 | 1 | 3.0000 | 1 |

TF已发布周报快照保持5份报告、3个问题、均分2.6；新增F4后实时统计为6份报告、4个问题、均分2.6667。快照对象逐字段核对未被重写。

## 逐项结果

“未执行”保留实际原因和已完成部分，不计作通过。F09、G04的生产分页样本不足，按清单记未执行；本地27条样本的截图和断言记录作为补充。

### A 账号注册与登录

| 编号 | 结果 | 验证方式 | 实际结果 |
| --- | --- | --- | --- |
| A01 | 通过 | 线上页面 | 游客首页可匿名提交，无后台导航。 |
| A02 | 通过 | 线上页面/API | 注册仅三个 UW 校区，无 Demo University。 |
| A03 | 通过 | 既有账号复验/本地页面 | 复用用户预先注册的4个学生；本地新注册验证43字符恢复码、保存勾选及 Continue。 |
| A04 | 通过 | 既有账号复验/本地API | 复用6个已授权账号；本地公开注册新工作人员候选账号时角色始终为 Student。 |
| A05 | 通过 | 线上页面/API | 学生进入 My reports；工作人员/管理员进入队列；刷新保留、退出清除导航。 |
| A06 | 通过 | 线上页面/本地API | STUDENT1 大写登录同一账号；本地重复和大小写重复注册均409。 |
| A07 | 通过 | 线上表单/本地API | 缺姓名/学校、非法或超长用户名、短密码均被拒绝。 |
| A08 | 通过 | 线上API | 错误密码和不存在用户名均401，未返回会话。 |
| A09 | 通过 | 线上页面 | Account 显示固定学校和当前身份，无自选学校或升级入口。 |
| A10 | 通过 | 线上页面/API | 游客/学生后台受限；TF 降级后实际页面显示 Staff sign-in required。 |

### B 管理员授权

| 编号 | 结果 | 验证方式 | 实际结果 |
| --- | --- | --- | --- |
| B01 | 通过 | 线上页面 | TA 实际重新授予 TF Staff/Facilities，成功后旧会话失效。 |
| B02 | 通过 | 线上API | TA/BA/SA 实际重授其余5名员工正确角色和部门；最终重新登录均成功。 |
| B03 | 通过 | 线上页面/API | 全部6名员工旧会话失效，新会话学校/部门正确，后台导航恢复。 |
| B04 | 通过 | 线上API | 三校管理员和6部门队列范围正确；F1 分派管理员时 TF 仍可读，权限不依赖 assignee。 |
| B05 | 通过 | 线上API | 跨校、未知用户名授权404；无跨校权限泄露。 |
| B06 | 通过 | 线上页面/API | 修改管理员被403拒绝；Student/Staff 均无 School staff access。 |

### C 建筑目录与二维码

| 编号 | 结果 | 验证方式 | 实际结果 |
| --- | --- | --- | --- |
| C01 | 通过 | 线上页面/API | Tacoma 23、Bothell 27、Seattle 224。 |
| C02 | 通过 | 线上页面 | gWp、UW1、Mary Gates 分别匹配正确校区建筑。 |
| C03 | 通过 | 线上页面 | 无结果0条，清空恢复，第二页搜索返回第一页。 |
| C04 | 通过 | 线上页面 | Tacoma 第一页12条、末页11条，边界按钮禁用，换校清空搜索并回第一页。 |
| C05 | 通过 | 线上页面/API | T1/B1/S1 均实际验证 School 锁定；目录只含本校建筑。 |
| C06 | 通过 | 线上页面 | GWP 建筑卡链接正确预填 Tacoma 和 UWT-GWP。 |
| C07 | 通过 | 线上页面/用户实测 | SVG 已下载；用户亲自手机扫码并明确反馈 pass。 |
| C08 | 通过 | 系统打印预览 | GWP 搜索结果打印为一页，仅目录标题和当前建筑二维码；取消后数据不变。 |
| C09 | 通过 | 线上页面 | 已选 GWP 后改搜索 YMCA，已选建筑保持 GWP。 |
| C10 | 通过 | 线上页面 | 游客先选 GWP 相似问题再切 Bothell，建筑及加入选择均清空。 |
| C11 | 通过 | 线上页面/API | B1 打开 Tacoma QR 警告且无有效建筑；选 UW1 后有效；跨校提交API400。 |
| C12 | 通过 | 线上页面/API | 旧 GWP320 QR 提示不可识别；已停用目录项404。 |
| C13 | 通过 | 线上页面/API | 原有 Demo event space 反馈、保存追踪码、照片元数据和历史保留；旧名称未被映射成新楼。 |

### D 反馈提交

| 编号 | 结果 | 验证方式 | 实际结果 |
| --- | --- | --- | --- |
| D01 | 通过 | 线上页面 | F1 匿名、GWP、评分2、正常图片实际提交成功；发生在照片暂停前。 |
| D02 | 通过 | 线上页面/API | Report submitted、建筑、评分、Open 和照片正确，完整码私密保存，后续仍可追踪。 |
| D03 | 通过 | 线上API/后台页面 | F2 实名创建；后台显示 Student，F1 显示 Anonymous student。 |
| D04 | 通过 | 线上API | D1/E1/G1 覆盖 Dining/Events/General；全套评分覆盖1至5并核对保存值。 |
| D05 | 通过 | 线上API | B1/S1 在各自校区提交 B-F1/S-F1，进入正确学校。 |
| D06 | 通过 | 线上API/页面 | 游客 V1 默认匿名创建，无账号即可凭码追踪。 |
| D07 | 通过 | 线上表单/API | 缺评分、缺建筑、短/超长描述及跨校请求不创建报告；修正后正常提交。 |
| D08 | 通过 | 线上页面/API | 10份测试反馈各有唯一报告ID；提交忙碌时按钮禁用，未出现重复记录。 |

### E 照片与私密访问

| 编号 | 结果 | 验证方式 | 实际结果 |
| --- | --- | --- | --- |
| E01 | 通过 | 暂停前线上API/页面 | JPEG/PNG/WebP 均上传成功；页面用授权 blob 显示，服务端私有存储。 |
| E02 | 未执行 | 部分已验证 | API 已验证3张上限及第4张拒绝；一次多选3/4张的完整页面流程按用户要求停止。 |
| E03 | 通过 | 暂停前线上API | 超过3MiB返回413；非图片和损坏 JPEG 返回400，未保存损坏图片。 |
| E04 | 未执行 | 部分已验证 | API 累计上限通过；Add another photo 的完整页面补传流程按用户要求停止。 |
| E05 | 通过 | 暂停前线上API/页面 | 授权 TF 可读；T2、其他部门/学校及无凭据游客被403/404拒绝。 |
| E06 | 未执行 | 用户暂停 | 报告成功但照片失败后从追踪页补传的分支未继续执行。 |

### F 报告追踪与恢复

| 编号 | 结果 | 验证方式 | 实际结果 |
| --- | --- | --- | --- |
| F01 | 通过 | 线上页面/API | T1 的匿名和实名报告均可从账号找到，与本机码独立。 |
| F02 | 通过 | 线上页面 | 隔离浏览器游客 Saved on this browser 仅显示已保存 V1。 |
| F03 | 通过 | 独立线上浏览器 | 干净 IAB 无凭据时要求恢复；完整 V1 码恢复正确反馈。 |
| F04 | 通过 | 线上页面/API | 仅ID、错误密钥和其他报告完整码均不能读取目标报告。 |
| F05 | 通过 | 独立线上浏览器/API | T2 未保存 F1 码时无法读取描述和照片；不会被 Edge 原有保存码污染。 |
| F06 | 通过 | 线上页面/API | 清除本机码后服务器记录仍在；再次输入完整码成功恢复 V1。 |
| F07 | 通过 | 线上页面 | T2 清除本机码后，账号仍能从 Account reports 找到 F3。 |
| F08 | 通过 | 线上页面 | 追踪页保持打开，工作人员发更新后自动出现；未手动刷新，状态仍 Open。 |
| F09 | 未执行 | 本地补充通过 | 线上本人报告少于26条，按清单记未执行；本地27条已验证25+2分页和首末页按钮。 |

### G 工作人员审核与分派

| 编号 | 结果 | 验证方式 | 实际结果 |
| --- | --- | --- | --- |
| G01 | 通过 | 线上页面/API | TF 默认 Open，6名员工仅能读取各校各部门队列。 |
| G02 | 通过 | 线上API | BA/BF、SA/SF 只看各自学校，TA 可见 Tacoma 四类别。 |
| G03 | 通过 | 线上页面/API | 标题搜索、状态、紧急度、审核、类别筛选与 Refresh 均正确。 |
| G04 | 未执行 | 线上部分/本地补充 | 线上空结果与恢复通过；线上不足26问题，翻页未执行；本地27问题分页及搜索回第一页通过。 |
| G05 | 通过 | 线上页面/API | 原文、评分均值、照片、审核与历史正确；匿名不泄露身份，实名显示姓名。 |
| G06 | 通过 | 线上页面/API | 标题、紧急度、原因、同部门分派及 Unassigned 保存/刷新保留；修复后重验。 |
| G07 | 通过 | 线上页面/API | 人工分类/子类/情绪/紧急度/理由保存，source=staff。 |
| G08 | 通过 | 线上页面/API | 保留待审及取消待审均保存正确。 |
| G09 | 通过 | 线上API/修复回归页面 | 普通员工转部门403；管理员转移后权限立即变更；修复后自动清空失效分派。 |
| G10 | 通过 | 初测失败后已修复 | 初测管理员菜单列出其他部门；现按所选类别过滤，General映射正确，线上部署后回归通过。 |

### H 相似问题与合并

| 编号 | 结果 | 验证方式 | 实际结果 |
| --- | --- | --- | --- |
| H01 | 通过 | 线上页面 | F1 公开标题 Heating broken in GWP，Share 保存并生效。 |
| H02 | 通过 | 线上页面/API | T2 只看到公开标题、数量和状态，不看到 F1/F2 私密原文或身份。 |
| H03 | 通过 | 线上页面/API | F3 实际加入 F1，相同 issueId、报告数增加；问题不增加。 |
| H04 | 通过 | 线上页面/API | My issue is different 后实际无照片提交 F4，创建独立 issueId。 |
| H05 | 通过 | 线上页面/API | 换建筑/类别清除加入选择；撤销公开或解决后不再可加入。 |
| H06 | 通过 | 线上页面/API | F2 实际合并进 F1，源页显示合并提示及跳转，目标3份报告。 |
| H07 | 通过 | 线上API | F2 原追踪码仍有效，看到目标处理结果及合并前更新。 |
| H08 | 通过 | 线上页面/API | 菜单仅允许相容目标；跨校、跨类别/地点和已解决目标写入均被拒绝。 |
| H09 | 通过 | 线上页面/API | 源目标均有工单时，目标有效工单保留；源工单取消并留历史。 |

### I 工单更新与状态

| 编号 | 结果 | 验证方式 | 实际结果 |
| --- | --- | --- | --- |
| I01 | 通过 | 线上页面 | F1 实际创建内部工单并写历史，未连接学校官方系统。 |
| I02 | 通过 | 线上页面/API | 有效工单时创建表单隐藏；重复API返回同工单，只有1个有效。 |
| I03 | 通过 | 线上页面 | Cancel 后 Keep ticket 正确退出取消，工单仍有效。 |
| I04 | 通过 | 线上页面/API | 确认取消保留原因和审计；可重建替代工单。 |
| I05 | 通过 | 线上API | Dining/Events/General 创建维修工单409。 |
| I06 | 通过 | 线上页面/API | 公开更新可见且不改状态；空消息按钮禁用。 |
| I07 | 通过 | 线上页面/API | Open→Acknowledged，工单和历史同步。 |
| I08 | 通过 | 线上页面/API | Acknowledged→Resolved；Open 页面无直接 Resolve 按钮；工单同步完成。 |
| I09 | 通过 | 线上页面/API | Resolved 可重开；取消工单不复活，历史保留。 |
| I10 | 通过 | 线上页面/API | Acknowledged 也可重开；最后重新确认并解决。 |
| I11 | 通过 | 线上API/追踪 | Bothell、Seattle 本校 Facilities 完整审核/工单/更新/确认/解决闭环。 |
| I12 | 通过 | 线上API | Dining、Events、General 完整审核/更新/确认/解决，无维修工单。 |

### J 统计与人工周报

| 编号 | 结果 | 验证方式 | 实际结果 |
| --- | --- | --- | --- |
| J01 | 通过 | 线上页面/API | UTC 日期区间及 Through 当天包含行为已核对；日期用真实按键提交。 |
| J02 | 通过 | 线上API/页面 | 独立枚举授权报告核对总数、不同问题、评分均值和已解决数。 |
| J03 | 通过 | 线上页面/API | 时间图、类别、Top concerns 与授权问题详情相符。 |
| J04 | 通过 | 线上页面/API | 管理员切类别统计改变；员工固定部门；三校统计隔离。 |
| J05 | 通过 | 线上页面/API | 空区间0计数、均分—；反向区间拒绝并显示错误。 |
| J06 | 通过 | 线上页面/API | 人工 TF 周报保存 Draft，统计快照固化。 |
| J07 | 通过 | 线上页面/API | TF 周报 Published，仅工作人员工作区可见，无邮件发送。 |
| J08 | 通过 | 线上API/页面 | 新增 F4 后 TF 实时6份报告，已存快照仍5份；快照对象逐字段相同。 |
| J09 | 通过 | 线上API | 跨校与其他部门看不到 TF 周报；员工也看不到全类别管理员周报。 |
| J10 | 通过 | 线上页面/API | AI按钮禁用，模型/周报生成端点503；AI/OIDC/SMTP/调度均关闭。 |

### K 权限会话与账号恢复

| 编号 | 结果 | 验证方式 | 实际结果 |
| --- | --- | --- | --- |
| K01 | 通过 | 线上API/页面入口 | T2 连续旋转恢复码；旧码失效，新码私密保存。 |
| K02 | 通过 | 线上API | 错误当前密码401，不生成新码。 |
| K03 | 通过 | 线上API/页面入口 | Forgot password 字段正确；有效码实际重置并生成下一枚码。 |
| K04 | 通过 | 线上API/独立页面 | 临时新密码可登录、旧密码失败、已用码不可重用、旧会话失效；之后恢复原密码。 |
| K05 | 通过 | 线上API | 旧/不完整恢复码及短新密码失败，账号保持正确状态。 |
| K06 | 通过 | 线上API | TF→Dining 撤销会话、清分派、限制 Dining；最终恢复 Facilities。 |
| K07 | 通过 | 线上页面/API | TF降Student后无后台导航，直接链接受限；最终恢复Staff并从页面登录成功。 |
| K08 | 通过 | 本地短会话 | 真实3.6秒会话过期后后台要求登录，刷新仍拒绝；未冒充生产等待24小时。 |

### L 隔离安全与异常

| 编号 | 结果 | 验证方式 | 实际结果 |
| --- | --- | --- | --- |
| L01 | 通过 | 线上API/独立页面 | 游客、学生、其他部门、其他学校对非授权问题均不能读取/修改。 |
| L02 | 通过 | 线上API | 报告、人员、分派、合并、工单、统计、周报按学校和部门隔离；照片暂停前也已验证。 |
| L03 | 通过 | 线上页面/API | 完整报告码可访问对应报告；码只存本机私密文件。 |
| L04 | 通过 | 线上页面 | 无害 script/HTML 字符串作为普通文本展示。 |
| L05 | 通过 | 本地页面 | 一次503请求显示错误，刷新恢复，未重复创建反馈；照片失败分支归E06未执行。 |
| L06 | 通过 | 390像素窄屏 | 登录、注册、无照片提交、追踪、后台详情/设置、建筑搜索和翻页可操作，无正文水平溢出。 |
| L07 | 通过 | 线上页面/API | 未知页面 Page not found；未知报告/地点/照片/API均404，无他人数据。 |
| L08 | 通过 | 本地压力/线上正常操作 | 本地第21次认证、第61次提交、第301次API分别429；线上正常登录遇限流即遵守 Retry-After，随后成功。 |
| L09 | 通过 | 线上页面/API | 刷新、关闭重开、重新登录及重新部署后报告/工单/周报仍在；原历史反馈保持可读。 |

## 证据索引

- [最终生产状态](acceptance-evidence-20261026/final-state.json)、[统计与周报快照](acceptance-evidence-20261026/statistics.json)。
- [线上API观察](acceptance-evidence-20261026/observations.jsonl)、[页面与本地观察](acceptance-evidence-20261026/ui-observations.jsonl)、[本地限流与注册结果](acceptance-evidence-20261026/local-api.jsonl)。日志中3条 superseded=true 为测试断言假设修正，均已正确复测，不计作产品缺陷。
- [手机扫码二维码](acceptance-evidence-20261026/C07-GWP.svg)、[游客恢复](acceptance-evidence-20261026/F03-guest-recovery.png)、[自动更新](acceptance-evidence-20261026/F08-live-update.png)、[合并结果](acceptance-evidence-20261026/H06-merged-F1-F2-F3.png)。
- [本地本人反馈分页](acceptance-evidence-20261026/F09-local-page2.png)、[本地后台分页](acceptance-evidence-20261026/G04-local-pagination.png)、[真实会话过期](acceptance-evidence-20261026/K08-short-session-expired.png)、[503重试](acceptance-evidence-20261026/L05-local-request-failure.png)。
- [窄屏登录](acceptance-evidence-20261026/L06-mobile-login.png)、[窄屏提交](acceptance-evidence-20261026/L06-mobile-report.png)、[窄屏后台详情](acceptance-evidence-20261026/L06-mobile-staff-detail.png)、[生产窄屏追踪](acceptance-evidence-20261026/L06-production-mobile-track.png)。

当前版本仍为AI关闭的人工处理版本；AI、SMTP、OIDC和调度关闭符合本轮清单范围，不能据此宣称已经完成最终课程AI要求。
