# 校区建筑目录

核对日期：2026-10-26。当前只接受 UW Tacoma、UW Bothell、UW Seattle。按用户要求，以建筑名为地点单位；房间、楼层、室内商户写入反馈描述。不需要地图 API 密钥，也不会在用户打开页面时请求地图供应商。

| 学校 ID | 注册显示名 | 可选建筑数 |
| --- | --- | ---: |
| uw-tacoma | University of Washington Tacoma | 23 |
| uw-bothell | University of Washington Bothell | 27 |
| uw-seattle | University of Washington Seattle | 224 |

## 来源与整理规则

- Tacoma：[官方地图页](https://www.tacoma.uw.edu/campus-map)的 Buildings 列表，并与其[2025-08 可打印地图目录](https://www.tacoma.uw.edu/sites/default/files/2025-08/campus-map-directory_aug_2025-web.pdf)核对。包括网页列出的 Harmon。GWP 320 是 GWP 内的 Lucien Boardroom，不再作为单独的新反馈地点。
- Bothell：[用户提供的 2025-09 官方 PDF](https://www.uwb.edu/wp-content/uploads/2025/09/uw-bothell-campus-map.pdf)，核对第 1 页地图、第 2 页索引及无障碍地图。包括建筑式停车库、Campus Warehouse、Corp Yard、North Creek Events Center；与 Cascadia 共用的 CC1/CC2/CC3-GLA 标明 Cascadia。Mobius Hall 归 CC3-GLA，不再单列室内场地；不加入校外 Saint Edward State Park 地址、道路、农场、广场和其他室外点位。
- Seattle：[用户提供的 UW 官方交互地图](https://map.uw.edu/?id=2099#!ct/94059,105535?s/)，读取 Buildings 下 Academic and Administrative、Arts、Athletics、Housing、Libraries、UW Medical Center 分类。以下地点 ID 的数字来自地图可见目录的 location ID，链接可回查。重复名称去重；同一医疗建筑的多个翼楼合并为 Magnuson Health Sciences Center 或 UW Medical Center – Montlake；Henry Art Gallery 与 Faye G. Allen Center 合并。去掉室内图书馆/展厅/服务办公室、Husky Track 和室外运动场；保留馆、独立剧院、室内体育设施和 Husky Stadium 建筑。

这是核对时地图目录中的建筑清单，并非房间清单或全部地图图层的导出。不包含公交站、充电点、步道、地面停车位等。地图本身可能更新，之后变更应新增数据库迁移并再次核对官方来源。

地图与建筑名称资料来源：University of Washington / UW Tacoma / UW Bothell；Seattle 交互地图由 UW 发布、Concept3D 承载。仓库保存的是地点事实目录，不重新托管地图图片或地图软件。

## 数据升级与历史记录

版本 5 迁移新增三校建筑并停用其他学校/旧地点，不删除用户、报告、照片、问题、工单、会话或历史记录。Demo University 不再可注册，旧房间/演示地点不再用于新提交或生成二维码。已有报告继续使用原地点名和追踪凭据；旧二维码需更换为相应建筑的新二维码。不会把历史房间报告静默改为建筑报告。

后端响应字段与权限规则保持原契约；建筑仍属于唯一 schoolId。用户账号的学校固定，三个校区的工作人员数据隔离。新安装和升级都通过同一版本迁移获得目录，重复 setup 不会重新引入 Demo University。

## 全部可选建筑

### UW Tacoma

| 地点 ID | 建筑名 | 地图缩写 / 回查 |
| --- | --- | --- |
| UWT-BB | Birmingham Block | BB |
| UWT-BHS | Birmingham Hay & Seed | BHS |
| UWT-CP | Cherry Parkes | CP |
| UWT-C17 | Court 17 Student Housing | C17 |
| UWT-DOU | Dougan | DOU |
| UWT-GWP | Garretson Woodruff & Pratt | GWP |
| UWT-HAR | Harmon | HAR |
| UWT-KEY | Keystone | KEY |
| UWT-LBH | Laborers Hall | LBH |
| UWT-MAT | Mattress Factory | MAT |
| UWT-MDS | McDonald Smith | MDS |
| UWT-MLG | Milgard Hall | MLG |
| UWT-PNK | Pinkerton | PNK |
| UWT-JOY | Russell T. Joy | JOY |
| UWT-SCI | Science | SCI |
| UWT-SNO | Snoqualmie Building | SNO |
| UWT-TPS | Tacoma Paper & Stationery | TPS |
| UWT-WHT | The Whitney | WHT |
| UWT-TLB | Tioga Library Building | TLB |
| UWT-UWY | University YMCA Student Center | UWY |
| UWT-WG | Walsh Gardner | WG |
| UWT-WCG | West Coast Grocery | WCG |
| UWT-WPH | William W. Philip Hall | WPH |

### UW Bothell

| 地点 ID | 建筑名 | 地图缩写 / 回查 |
| --- | --- | --- |
| UWB-ARC | Activities & Recreation Center | ARC |
| UWB-UWBB | Beardslee Building | UWBB |
| UWB-WAREHOUSE | Campus Warehouse | WAREHOUSE |
| UWB-CC1 | Cascadia College CC1 | CC1 |
| UWB-CC2 | Cascadia College CC2 | CC2 |
| UWB-CC3 | Cascadia College CC3-GLA | CC3 |
| UWB-CHASE | Chase House | CHASE |
| UWB-UW2 | Commons Hall | UW2 |
| UWB-CORP | Corp Yard | CORP |
| UWB-DISC | Discovery Hall | DISC |
| UWB-VFST | Forest Hall | VFST |
| UWB-UW1 | Founders Hall | UW1 |
| UWB-VHZN | Horizon Hall | VHZN |
| UWB-HH | Husky Hall | HH |
| UWB-INV | Innovation Hall | INV |
| UWB-LB1 | Library (LB1) | LB1 |
| UWB-LB2 | Library (LB2) | LB2 |
| UWB-LBA | Library Annex | LBA |
| UWB-NCEC | North Creek Events Center | NCEC |
| UWB-NPG | North Parking Garage | NPG |
| UWB-PLANT | Physical Plant | PLANT |
| UWB-SSGC | Sarah Simonds Green Conservatory | SSGC |
| UWB-SPG | South Parking Garage | SPG |
| UWB-VSMT | Summit Hall | VSMT |
| UWB-VTRC | Terrace Dining Pavilion | VTRC |
| UWB-TRULY | Truly House | TRULY |
| UWB-WPG | West Parking Garage | WPG |

### UW Seattle

| 地点 ID | 建筑名 | 地图缩写 / 回查 |
| --- | --- | --- |
| UWS-973246 | 1429 N.E. Boat Street | [地图](https://map.uw.edu/?id=2099#!m/973246) |
| UWS-969810 | 3710 Brooklyn Avenue N.E. | [地图](https://map.uw.edu/?id=2099#!m/969810) |
| UWS-969811 | 3716 Brooklyn Avenue N.E. | [地图](https://map.uw.edu/?id=2099#!m/969811) |
| UWS-969813 | 3939 University Way N.E. | [地图](https://map.uw.edu/?id=2099#!m/969813) |
| UWS-969805 | 3941 University Way N.E. | [地图](https://map.uw.edu/?id=2099#!m/969805) |
| UWS-1118729 | 4225 Roosevelt Way N.E. | [地图](https://map.uw.edu/?id=2099#!m/1118729) |
| UWS-1118728 | 4245 Roosevelt Way N.E. | [地图](https://map.uw.edu/?id=2099#!m/1118728) |
| UWS-1028830 | 4545 Building | [地图](https://map.uw.edu/?id=2099#!m/1028830) |
| UWS-973328 | 4545 Roosevelt | [地图](https://map.uw.edu/?id=2099#!m/973328) |
| UWS-973180 | Aerodynamics Laboratory | [地图](https://map.uw.edu/?id=2099#!m/973180) |
| UWS-969845 | Aerospace & Engineering Research Building | [地图](https://map.uw.edu/?id=2099#!m/969845) |
| UWS-975269 | Alaska Airlines Arena at Hec Edmundson Pavilion | [地图](https://map.uw.edu/?id=2099#!m/975269) |
| UWS-975401 | Alder Hall | [地图](https://map.uw.edu/?id=2099#!m/975401) |
| UWS-975196 | Allen Library | [地图](https://map.uw.edu/?id=2099#!m/975196) |
| UWS-1118177 | Alumni House | [地图](https://map.uw.edu/?id=2099#!m/1118177) |
| UWS-973251 | Anderson Hall | [地图](https://map.uw.edu/?id=2099#!m/973251) |
| UWS-973176 | Architecture Hall | [地图](https://map.uw.edu/?id=2099#!m/973176) |
| UWS-973277 | Art Building | [地图](https://map.uw.edu/?id=2099#!m/973277) |
| UWS-1028828 | ASUW Shell House | [地图](https://map.uw.edu/?id=2099#!m/1028828) |
| UWS-973261 | Atmospheric Sciences-Geophysics Building | [地图](https://map.uw.edu/?id=2099#!m/973261) |
| UWS-973201 | Bagley Hall | [地图](https://map.uw.edu/?id=2099#!m/973201) |
| UWS-973281 | Bank of America Executive Education Center | [地图](https://map.uw.edu/?id=2099#!m/973281) |
| UWS-973295 | Benjamin Hall Interdisciplinary Research Building | [地图](https://map.uw.edu/?id=2099#!m/973295) |
| UWS-973255 | Benson Hall | [地图](https://map.uw.edu/?id=2099#!m/973255) |
| UWS-973398 | Bill & Melinda Gates Center for Computer Science & Engineering | [地图](https://map.uw.edu/?id=2099#!m/973398) |
| UWS-969864 | Bloedel Hall | [地图](https://map.uw.edu/?id=2099#!m/969864) |
| UWS-1129841 | Bowman Building | [地图](https://map.uw.edu/?id=2099#!m/1129841) |
| UWS-1117852 | Brooklyn Trail Building | [地图](https://map.uw.edu/?id=2099#!m/1117852) |
| UWS-975058 | Burke Museum of Natural History and Culture | [地图](https://map.uw.edu/?id=2099#!m/975058) |
| UWS-975398 | Cedar East Apartments | [地图](https://map.uw.edu/?id=2099#!m/975398) |
| UWS-975397 | Cedar West Apartments | [地图](https://map.uw.edu/?id=2099#!m/975397) |
| UWS-969843 | Ceramic & Metal Arts Building | [地图](https://map.uw.edu/?id=2099#!m/969843) |
| UWS-1212240 | Chemical Sciences Building | [地图](https://map.uw.edu/?id=2099#!m/1212240) |
| UWS-969826 | Chemistry Building | [地图](https://map.uw.edu/?id=2099#!m/969826) |
| UWS-969807 | Child Care Center | [地图](https://map.uw.edu/?id=2099#!m/969807) |
| UWS-973174 | Clark Hall | [地图](https://map.uw.edu/?id=2099#!m/973174) |
| UWS-1071062 | Collegiana | [地图](https://map.uw.edu/?id=2099#!m/1071062) |
| UWS-975235 | Commodore-Duchess | [地图](https://map.uw.edu/?id=2099#!m/975235) |
| UWS-973161 | Communications Building | [地图](https://map.uw.edu/?id=2099#!m/973161) |
| UWS-973267 | Community Design Center | [地图](https://map.uw.edu/?id=2099#!m/973267) |
| UWS-969838 | Condon Hall | [地图](https://map.uw.edu/?id=2099#!m/969838) |
| UWS-975243 | Conibear Shellhouse | [地图](https://map.uw.edu/?id=2099#!m/975243) |
| UWS-1116882 | Corp Yard 1 | [地图](https://map.uw.edu/?id=2099#!m/1116882) |
| UWS-1116883 | Corp Yard 2 | [地图](https://map.uw.edu/?id=2099#!m/1116883) |
| UWS-1028824 | Cunningham Hall | [地图](https://map.uw.edu/?id=2099#!m/1028824) |
| UWS-1028825 | David C. Hall Building | [地图](https://map.uw.edu/?id=2099#!m/1028825) |
| UWS-1013415 | Dempsey Hall | [地图](https://map.uw.edu/?id=2099#!m/1013415) |
| UWS-975374 | Dempsey Indoor | [地图](https://map.uw.edu/?id=2099#!m/975374) |
| UWS-973177 | Denny Hall | [地图](https://map.uw.edu/?id=2099#!m/973177) |
| UWS-969821 | Douglas Research Conservatory | [地图](https://map.uw.edu/?id=2099#!m/969821) |
| UWS-973147 | Eagleson Hall | [地图](https://map.uw.edu/?id=2099#!m/973147) |
| UWS-969804 | Electrical & Computer Engineering Building | [地图](https://map.uw.edu/?id=2099#!m/969804) |
| UWS-973514 | Elm Hall | [地图](https://map.uw.edu/?id=2099#!m/973514) |
| UWS-973178 | Engineering Annex | [地图](https://map.uw.edu/?id=2099#!m/973178) |
| UWS-975350 | Engineering Library | [地图](https://map.uw.edu/?id=2099#!m/975350) |
| UWS-1120937 | Environmental Safety Office Building | [地图](https://map.uw.edu/?id=2099#!m/1120937) |
| UWS-1120938 | Environmental Safety Storage Building | [地图](https://map.uw.edu/?id=2099#!m/1120938) |
| UWS-973170 | Fialkow Biomedical Sciences Research Pavilion | [地图](https://map.uw.edu/?id=2099#!m/973170) |
| UWS-969822 | Fisheries Teaching & Research Building | [地图](https://map.uw.edu/?id=2099#!m/969822) |
| UWS-973256 | Fishery Sciences | [地图](https://map.uw.edu/?id=2099#!m/973256) |
| UWS-1028832 | Fleet Services Building | [地图](https://map.uw.edu/?id=2099#!m/1028832) |
| UWS-975239 | Floyd & Delores Jones Playhouse | [地图](https://map.uw.edu/?id=2099#!m/975239) |
| UWS-969829 | Fluke Hall | [地图](https://map.uw.edu/?id=2099#!m/969829) |
| UWS-973405 | Founders Hall | [地图](https://map.uw.edu/?id=2099#!m/973405) |
| UWS-1091956 | Gateway Building | [地图](https://map.uw.edu/?id=2099#!m/1091956) |
| UWS-1026064 | George F. Russell, Jr. Hall | [地图](https://map.uw.edu/?id=2099#!m/1026064) |
| UWS-1028808 | Gerberding Hall | [地图](https://map.uw.edu/?id=2099#!m/1028808) |
| UWS-975280 | Glenn Hughes Penthouse Theatre | [地图](https://map.uw.edu/?id=2099#!m/975280) |
| UWS-1049676 | Golf Driving Range Building | [地图](https://map.uw.edu/?id=2099#!m/1049676) |
| UWS-969849 | Gould Hall | [地图](https://map.uw.edu/?id=2099#!m/969849) |
| UWS-973199 | Gowen Hall | [地图](https://map.uw.edu/?id=2099#!m/973199) |
| UWS-975324 | Graves Annex Building | [地图](https://map.uw.edu/?id=2099#!m/975324) |
| UWS-974868 | Graves Hall | [地图](https://map.uw.edu/?id=2099#!m/974868) |
| UWS-1028823 | Guggenheim Annex | [地图](https://map.uw.edu/?id=2099#!m/1028823) |
| UWS-973190 | Guggenheim Hall | [地图](https://map.uw.edu/?id=2099#!m/973190) |
| UWS-969848 | Guthrie Hall | [地图](https://map.uw.edu/?id=2099#!m/969848) |
| UWS-973402 | Hans Rosling Center for Population Health | [地图](https://map.uw.edu/?id=2099#!m/973402) |
| UWS-975276 | Hansee Hall | [地图](https://map.uw.edu/?id=2099#!m/975276) |
| UWS-973240 | Haring Center | [地图](https://map.uw.edu/?id=2099#!m/973240) |
| UWS-973406 | Haring Center Modular 1 (W-35 Parking Lot) | [地图](https://map.uw.edu/?id=2099#!m/973406) |
| UWS-973407 | Haring Center Modular 2 (W-35 Parking Lot) | [地图](https://map.uw.edu/?id=2099#!m/973407) |
| UWS-973408 | Haring Center Modular 3 (W-35 Parking Lot) | [地图](https://map.uw.edu/?id=2099#!m/973408) |
| UWS-973409 | Haring Center Modular 4 (W-35 Parking Lot) | [地图](https://map.uw.edu/?id=2099#!m/973409) |
| UWS-973410 | Haring Center Modular 5 (W-35 Parking Lot) | [地图](https://map.uw.edu/?id=2099#!m/973410) |
| UWS-973411 | Haring Center Modular 6 (W-35 Parking Lot) | [地图](https://map.uw.edu/?id=2099#!m/973411) |
| UWS-973181 | Harris Hydraulics Laboratory | [地图](https://map.uw.edu/?id=2099#!m/973181) |
| UWS-973403 | Health Sciences Education Building | [地图](https://map.uw.edu/?id=2099#!m/973403) |
| UWS-973158 | Henderson Hall | [地图](https://map.uw.edu/?id=2099#!m/973158) |
| UWS-1118727 | Henry Art Gallery & Allen Center for The Visual Arts | [地图](https://map.uw.edu/?id=2099#!m/1118727) |
| UWS-973253 | Hitchcock Hall | [地图](https://map.uw.edu/?id=2099#!m/973253) |
| UWS-1112441 | Husky Basketball Training Center | [地图](https://map.uw.edu/?id=2099#!m/1112441) |
| UWS-975263 | Husky Stadium | [地图](https://map.uw.edu/?id=2099#!m/975263) |
| UWS-1028822 | Husky Union Building | [地图](https://map.uw.edu/?id=2099#!m/1028822) |
| UWS-973282 | Hutchinson Hall | [地图](https://map.uw.edu/?id=2099#!m/973282) |
| UWS-974917 | Institute on Human Development and Disability Clinic | [地图](https://map.uw.edu/?id=2099#!m/974917) |
| UWS-973204 | Institute on Human Development and Disability South | [地图](https://map.uw.edu/?id=2099#!m/973204) |
| UWS-969865 | Instructional Center Annex | [地图](https://map.uw.edu/?id=2099#!m/969865) |
| UWS-1028826 | Intellectual House | [地图](https://map.uw.edu/?id=2099#!m/1028826) |
| UWS-1065807 | Interdisciplinary Engineering Building | [地图](https://map.uw.edu/?id=2099#!m/1065807) |
| UWS-1028829 | Intramural Activities Building | [地图](https://map.uw.edu/?id=2099#!m/1028829) |
| UWS-969820 | Isaacson Hall | [地图](https://map.uw.edu/?id=2099#!m/969820) |
| UWS-969834 | John M. Wallace Hall | [地图](https://map.uw.edu/?id=2099#!m/969834) |
| UWS-973192 | Johnson Hall | [地图](https://map.uw.edu/?id=2099#!m/973192) |
| UWS-973271 | Kane Hall | [地图](https://map.uw.edu/?id=2099#!m/973271) |
| UWS-969844 | Kincaid Hall | [地图](https://map.uw.edu/?id=2099#!m/969844) |
| UWS-973200 | Kirsten Wind Tunnel | [地图](https://map.uw.edu/?id=2099#!m/973200) |
| UWS-975403 | Lander Hall | [地图](https://map.uw.edu/?id=2099#!m/975403) |
| UWS-975340 | Laurel Village Building C | [地图](https://map.uw.edu/?id=2099#!m/975340) |
| UWS-974927 | Laurel Village Building M | [地图](https://map.uw.edu/?id=2099#!m/974927) |
| UWS-975292 | Laurel Village Building N | [地图](https://map.uw.edu/?id=2099#!m/975292) |
| UWS-975293 | Laurel Village Building P | [地图](https://map.uw.edu/?id=2099#!m/975293) |
| UWS-975294 | Laurel Village Building Q | [地图](https://map.uw.edu/?id=2099#!m/975294) |
| UWS-975295 | Laurel Village Building R | [地图](https://map.uw.edu/?id=2099#!m/975295) |
| UWS-975296 | Laurel Village Building S | [地图](https://map.uw.edu/?id=2099#!m/975296) |
| UWS-975297 | Laurel Village Building T | [地图](https://map.uw.edu/?id=2099#!m/975297) |
| UWS-975298 | Laurel Village Building U | [地图](https://map.uw.edu/?id=2099#!m/975298) |
| UWS-975299 | Laurel Village Building V | [地图](https://map.uw.edu/?id=2099#!m/975299) |
| UWS-975300 | Laurel Village Building W | [地图](https://map.uw.edu/?id=2099#!m/975300) |
| UWS-975301 | Laurel Village Building X | [地图](https://map.uw.edu/?id=2099#!m/975301) |
| UWS-975302 | Laurel Village Building Y | [地图](https://map.uw.edu/?id=2099#!m/975302) |
| UWS-973265 | Lee Paul Sieg Building | [地图](https://map.uw.edu/?id=2099#!m/973265) |
| UWS-973173 | Lewis Hall | [地图](https://map.uw.edu/?id=2099#!m/973173) |
| UWS-973400 | Life Sciences Building | [地图](https://map.uw.edu/?id=2099#!m/973400) |
| UWS-973401 | Life Sciences Greenhouse | [地图](https://map.uw.edu/?id=2099#!m/973401) |
| UWS-973263 | Loew Hall | [地图](https://map.uw.edu/?id=2099#!m/973263) |
| UWS-975283 | Magnuson Health Sciences Center | [地图](https://map.uw.edu/?id=2099#!m/975283) |
| UWS-975404 | Maple Hall | [地图](https://map.uw.edu/?id=2099#!m/975404) |
| UWS-974424 | Marine Sciences Building | [地图](https://map.uw.edu/?id=2099#!m/974424) |
| UWS-974844 | Marine Studies Building | [地图](https://map.uw.edu/?id=2099#!m/974844) |
| UWS-973189 | Mary Gates Hall | [地图](https://map.uw.edu/?id=2099#!m/973189) |
| UWS-975056 | McCarty Hall | [地图](https://map.uw.edu/?id=2099#!m/975056) |
| UWS-974863 | McMahon Hall | [地图](https://map.uw.edu/?id=2099#!m/974863) |
| UWS-975211 | Meany Hall | [地图](https://map.uw.edu/?id=2099#!m/975211) |
| UWS-974994 | Mechanical Engineering Building | [地图](https://map.uw.edu/?id=2099#!m/974994) |
| UWS-975406 | Mercer Court Building A | [地图](https://map.uw.edu/?id=2099#!m/975406) |
| UWS-975408 | Mercer Court Building B | [地图](https://map.uw.edu/?id=2099#!m/975408) |
| UWS-975409 | Mercer Court Building C | [地图](https://map.uw.edu/?id=2099#!m/975409) |
| UWS-975410 | Mercer Court Building D | [地图](https://map.uw.edu/?id=2099#!m/975410) |
| UWS-975411 | Mercer Court Building E | [地图](https://map.uw.edu/?id=2099#!m/975411) |
| UWS-1026065 | Merrill Hall | [地图](https://map.uw.edu/?id=2099#!m/1026065) |
| UWS-975266 | Miller Hall | [地图](https://map.uw.edu/?id=2099#!m/975266) |
| UWS-974752 | Molecular Engineering & Sciences Building | [地图](https://map.uw.edu/?id=2099#!m/974752) |
| UWS-974448 | More Hall | [地图](https://map.uw.edu/?id=2099#!m/974448) |
| UWS-974399 | Mueller Hall | [地图](https://map.uw.edu/?id=2099#!m/974399) |
| UWS-975335 | Music Building | [地图](https://map.uw.edu/?id=2099#!m/975335) |
| UWS-975417 | Nanoengineering & Sciences Building | [地图](https://map.uw.edu/?id=2099#!m/975417) |
| UWS-975194 | Nordstrom Tennis Center | [地图](https://map.uw.edu/?id=2099#!m/975194) |
| UWS-973165 | North Physics Laboratory – Cyclotron Building | [地图](https://map.uw.edu/?id=2099#!m/973165) |
| UWS-975359 | North Physics Laboratory – Cyclotron Shop | [地图](https://map.uw.edu/?id=2099#!m/975359) |
| UWS-975233 | North Physics Laboratory – Van de Graaff Accelerator | [地图](https://map.uw.edu/?id=2099#!m/975233) |
| UWS-974966 | Northwest Horticultural Society Hall | [地图](https://map.uw.edu/?id=2099#!m/974966) |
| UWS-975424 | Oak Hall | [地图](https://map.uw.edu/?id=2099#!m/975424) |
| UWS-975183 | Ocean Research Building 2 | [地图](https://map.uw.edu/?id=2099#!m/975183) |
| UWS-973250 | Ocean Sciences Building | [地图](https://map.uw.edu/?id=2099#!m/973250) |
| UWS-987516 | Oceanography Building | [地图](https://map.uw.edu/?id=2099#!m/987516) |
| UWS-975188 | Oceanography Dock Building | [地图](https://map.uw.edu/?id=2099#!m/975188) |
| UWS-975264 | Oceanography Storage Shed | [地图](https://map.uw.edu/?id=2099#!m/975264) |
| UWS-975226 | Oceanography Teaching Building | [地图](https://map.uw.edu/?id=2099#!m/975226) |
| UWS-975210 | Odegaard Undergraduate Library | [地图](https://map.uw.edu/?id=2099#!m/975210) |
| UWS-975421 | Oliver Hall | [地图](https://map.uw.edu/?id=2099#!m/975421) |
| UWS-974753 | PACCAR Hall | [地图](https://map.uw.edu/?id=2099#!m/974753) |
| UWS-974857 | Padelford Hall | [地图](https://map.uw.edu/?id=2099#!m/974857) |
| UWS-975254 | Parrington Hall | [地图](https://map.uw.edu/?id=2099#!m/975254) |
| UWS-975376 | Paul G. Allen Center for Computer Science & Engineering | [地图](https://map.uw.edu/?id=2099#!m/975376) |
| UWS-975341 | Physics-Astronomy Auditorium | [地图](https://map.uw.edu/?id=2099#!m/975341) |
| UWS-973213 | Physics-Astronomy Building | [地图](https://map.uw.edu/?id=2099#!m/973213) |
| UWS-975305 | Physics-Astronomy Tower | [地图](https://map.uw.edu/?id=2099#!m/975305) |
| UWS-1028834 | Plant Operations Annex 4 | [地图](https://map.uw.edu/?id=2099#!m/1028834) |
| UWS-1028835 | Plant Operations Annex 6 | [地图](https://map.uw.edu/?id=2099#!m/1028835) |
| UWS-1028836 | Plant Operations Building | [地图](https://map.uw.edu/?id=2099#!m/1028836) |
| UWS-1028838 | Plant Services Building | [地图](https://map.uw.edu/?id=2099#!m/1028838) |
| UWS-975400 | Poplar Hall | [地图](https://map.uw.edu/?id=2099#!m/975400) |
| UWS-975241 | Portage Bay Building | [地图](https://map.uw.edu/?id=2099#!m/975241) |
| UWS-1028839 | Power Plant | [地图](https://map.uw.edu/?id=2099#!m/1028839) |
| UWS-1028840 | Publications Services Building | [地图](https://map.uw.edu/?id=2099#!m/1028840) |
| UWS-1028809 | Purchasing & Accounting Building | [地图](https://map.uw.edu/?id=2099#!m/1028809) |
| UWS-975337 | Raitt Hall | [地图](https://map.uw.edu/?id=2099#!m/975337) |
| UWS-1028841 | Roberts Annex | [地图](https://map.uw.edu/?id=2099#!m/1028841) |
| UWS-975265 | Roberts Hall | [地图](https://map.uw.edu/?id=2099#!m/975265) |
| UWS-1028810 | Roosevelt Commons East | [地图](https://map.uw.edu/?id=2099#!m/1028810) |
| UWS-1028812 | Roosevelt Commons West | [地图](https://map.uw.edu/?id=2099#!m/1028812) |
| UWS-1028860 | Samuel E. Kelly Ethnic Cultural Center | [地图](https://map.uw.edu/?id=2099#!m/1028860) |
| UWS-975351 | Savery Hall | [地图](https://map.uw.edu/?id=2099#!m/975351) |
| UWS-1028813 | Schmitz Hall | [地图](https://map.uw.edu/?id=2099#!m/1028813) |
| UWS-975186 | Shellhouse Annex | [地图](https://map.uw.edu/?id=2099#!m/975186) |
| UWS-973202 | Smith Hall | [地图](https://map.uw.edu/?id=2099#!m/973202) |
| UWS-969836 | Social Work / Speech & Hearing Sciences Building | [地图](https://map.uw.edu/?id=2099#!m/969836) |
| UWS-975429 | Softball Performance Center | [地图](https://map.uw.edu/?id=2099#!m/975429) |
| UWS-975342 | South Campus Center | [地图](https://map.uw.edu/?id=2099#!m/975342) |
| UWS-1028842 | Southwest Maintenance Building | [地图](https://map.uw.edu/?id=2099#!m/1028842) |
| UWS-975419 | Spratlen Hall | [地图](https://map.uw.edu/?id=2099#!m/975419) |
| UWS-986246 | Stevens Court A | [地图](https://map.uw.edu/?id=2099#!m/986246) |
| UWS-975307 | Stevens Court B | [地图](https://map.uw.edu/?id=2099#!m/975307) |
| UWS-975308 | Stevens Court C | [地图](https://map.uw.edu/?id=2099#!m/975308) |
| UWS-975309 | Stevens Court D | [地图](https://map.uw.edu/?id=2099#!m/975309) |
| UWS-975310 | Stevens Court H | [地图](https://map.uw.edu/?id=2099#!m/975310) |
| UWS-974947 | Stevens Court J | [地图](https://map.uw.edu/?id=2099#!m/974947) |
| UWS-975312 | Stevens Court K | [地图](https://map.uw.edu/?id=2099#!m/975312) |
| UWS-975313 | Stevens Court L | [地图](https://map.uw.edu/?id=2099#!m/975313) |
| UWS-975353 | Stevens Court M | [地图](https://map.uw.edu/?id=2099#!m/975353) |
| UWS-975267 | Suzzallo Library | [地图](https://map.uw.edu/?id=2099#!m/975267) |
| UWS-975405 | Terry Hall | [地图](https://map.uw.edu/?id=2099#!m/975405) |
| UWS-975348 | The Kelly Ethnic Cultural Center Theatre | [地图](https://map.uw.edu/?id=2099#!m/975348) |
| UWS-975360 | Theodor Jacobsen Observatory | [地图](https://map.uw.edu/?id=2099#!m/975360) |
| UWS-975365 | Thomson Hall | [地图](https://map.uw.edu/?id=2099#!m/975365) |
| UWS-1028843 | Transportation Services Building | [地图](https://map.uw.edu/?id=2099#!m/1028843) |
| UWS-1028814 | University of Washington Club | [地图](https://map.uw.edu/?id=2099#!m/1028814) |
| UWS-1028815 | University Of Washington Tower Building C | [地图](https://map.uw.edu/?id=2099#!m/1028815) |
| UWS-1028816 | University Of Washington Tower Building O | [地图](https://map.uw.edu/?id=2099#!m/1028816) |
| UWS-1028819 | University of Washington Tower Building S - Washington Commons | [地图](https://map.uw.edu/?id=2099#!m/1028819) |
| UWS-1028818 | University Of Washington Tower Building T | [地图](https://map.uw.edu/?id=2099#!m/1028818) |
| UWS-975248 | Urban Horticulture Field House | [地图](https://map.uw.edu/?id=2099#!m/975248) |
| UWS-974950 | UW Medical Center – Montlake | [地图](https://map.uw.edu/?id=2099#!m/974950) |
| UWS-1028844 | UW Police Station | [地图](https://map.uw.edu/?id=2099#!m/1028844) |
| UWS-1028827 | Waterfront Activities Center | [地图](https://map.uw.edu/?id=2099#!m/1028827) |
| UWS-1028845 | West Campus Utility Plant | [地图](https://map.uw.edu/?id=2099#!m/1028845) |
| UWS-1028837 | West Receiving Station | [地图](https://map.uw.edu/?id=2099#!m/1028837) |
| UWS-975356 | Wilcox Hall | [地图](https://map.uw.edu/?id=2099#!m/975356) |
| UWS-973293 | William H. Foege Bioengineering | [地图](https://map.uw.edu/?id=2099#!m/973293) |
| UWS-973294 | William H. Foege Genome Sciences | [地图](https://map.uw.edu/?id=2099#!m/973294) |
| UWS-975367 | William H. Gates Hall | [地图](https://map.uw.edu/?id=2099#!m/975367) |
| UWS-975177 | Wilson Annex | [地图](https://map.uw.edu/?id=2099#!m/975177) |
| UWS-975246 | Wilson Ceramic Laboratory | [地图](https://map.uw.edu/?id=2099#!m/975246) |
| UWS-975234 | Winkenwerder Forest Sciences Laboratory | [地图](https://map.uw.edu/?id=2099#!m/975234) |
