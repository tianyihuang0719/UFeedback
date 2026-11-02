> English version of [docs/CAMPUS_LOCATIONS.md](../CAMPUS_LOCATIONS.md). If the two differ, the original is the source of truth.

# Campus Building Catalog

Verified on 2026-10-26. Only UW Tacoma, UW Bothell and UW Seattle are accepted at this time. Per the user's request, the building is the unit of location; rooms, floors and indoor vendors go in the feedback description. No map API key is needed, and no map provider is contacted when a user opens the page.

| School ID | Registration display name | Selectable buildings |
| --- | --- | ---: |
| uw-tacoma | University of Washington Tacoma | 23 |
| uw-bothell | University of Washington Bothell | 27 |
| uw-seattle | University of Washington Seattle | 224 |

## Sources and Curation Rules

- Tacoma: the Buildings list on the [official map page](https://www.tacoma.uw.edu/campus-map), checked against its [2025-08 printable map directory](https://www.tacoma.uw.edu/sites/default/files/2025-08/campus-map-directory_aug_2025-web.pdf). Includes Harmon, which the web page lists. GWP 320 is the Lucien Boardroom inside GWP and is no longer a separate location for new feedback.
- Bothell: the [user-provided 2025-09 official PDF](https://www.uwb.edu/wp-content/uploads/2025/09/uw-bothell-campus-map.pdf), checked against the page 1 map, the page 2 index and the accessibility map. Includes the parking garage structures, Campus Warehouse, Corp Yard and North Creek Events Center; CC1/CC2/CC3-GLA, shared with Cascadia, are labeled Cascadia. Mobius Hall belongs to CC3-GLA and is no longer listed as a separate indoor venue. The off-campus Saint Edward State Park address, roads, the farm, plazas and other outdoor points are not included.
- Seattle: the [user-provided official UW interactive map](https://map.uw.edu/?id=2099#!ct/94059,105535?s/), reading the Academic and Administrative, Arts, Athletics, Housing, Libraries and UW Medical Center categories under Buildings. The numbers in the location IDs below come from the location IDs in the map's visible directory, and the links can be used to check them. Duplicate names were removed; multiple wings of the same medical building were merged into Magnuson Health Sciences Center or UW Medical Center – Montlake; Henry Art Gallery and Faye G. Allen Center were merged. Indoor libraries, galleries and service offices, Husky Track and outdoor sports fields were dropped; museums, standalone theaters, indoor athletic facilities and the Husky Stadium building were kept.

This is the list of buildings in the map directory at the time of verification, not a list of rooms or an export of every map layer. It does not include bus stops, charging points, trails, surface parking spaces and so on. The map itself may change; later changes should add a database migration and be checked again against the official sources.

Map and building name sources: University of Washington / UW Tacoma / UW Bothell; the Seattle interactive map is published by UW and hosted by Concept3D. The repository stores a factual catalog of locations and does not re-host map images or map software.

## Data Upgrade and History

The version 5 migration adds the buildings for the three campuses and deactivates other schools and old locations. It does not delete users, reports, photos, issues, tickets, sessions or history. Demo University can no longer be registered, and old rooms and demo locations are no longer used for new submissions or QR code generation. Existing reports keep their original location names and tracking credentials; old QR codes need to be replaced with new QR codes for the matching building. Historical room reports are not silently changed into building reports.

Backend response fields and permission rules keep their original contract; a building still belongs to exactly one schoolId. A user account's school is fixed, and staff data is isolated across the three campuses. New installs and upgrades both get the catalog through the same version migration, and running setup again does not re-add Demo University.

## All Selectable Buildings

### UW Tacoma

| Location ID | Building name | Map abbreviation / lookup |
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

| Location ID | Building name | Map abbreviation / lookup |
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

| Location ID | Building name | Map abbreviation / lookup |
| --- | --- | --- |
| UWS-973246 | 1429 N.E. Boat Street | [Map](https://map.uw.edu/?id=2099#!m/973246) |
| UWS-969810 | 3710 Brooklyn Avenue N.E. | [Map](https://map.uw.edu/?id=2099#!m/969810) |
| UWS-969811 | 3716 Brooklyn Avenue N.E. | [Map](https://map.uw.edu/?id=2099#!m/969811) |
| UWS-969813 | 3939 University Way N.E. | [Map](https://map.uw.edu/?id=2099#!m/969813) |
| UWS-969805 | 3941 University Way N.E. | [Map](https://map.uw.edu/?id=2099#!m/969805) |
| UWS-1118729 | 4225 Roosevelt Way N.E. | [Map](https://map.uw.edu/?id=2099#!m/1118729) |
| UWS-1118728 | 4245 Roosevelt Way N.E. | [Map](https://map.uw.edu/?id=2099#!m/1118728) |
| UWS-1028830 | 4545 Building | [Map](https://map.uw.edu/?id=2099#!m/1028830) |
| UWS-973328 | 4545 Roosevelt | [Map](https://map.uw.edu/?id=2099#!m/973328) |
| UWS-973180 | Aerodynamics Laboratory | [Map](https://map.uw.edu/?id=2099#!m/973180) |
| UWS-969845 | Aerospace & Engineering Research Building | [Map](https://map.uw.edu/?id=2099#!m/969845) |
| UWS-975269 | Alaska Airlines Arena at Hec Edmundson Pavilion | [Map](https://map.uw.edu/?id=2099#!m/975269) |
| UWS-975401 | Alder Hall | [Map](https://map.uw.edu/?id=2099#!m/975401) |
| UWS-975196 | Allen Library | [Map](https://map.uw.edu/?id=2099#!m/975196) |
| UWS-1118177 | Alumni House | [Map](https://map.uw.edu/?id=2099#!m/1118177) |
| UWS-973251 | Anderson Hall | [Map](https://map.uw.edu/?id=2099#!m/973251) |
| UWS-973176 | Architecture Hall | [Map](https://map.uw.edu/?id=2099#!m/973176) |
| UWS-973277 | Art Building | [Map](https://map.uw.edu/?id=2099#!m/973277) |
| UWS-1028828 | ASUW Shell House | [Map](https://map.uw.edu/?id=2099#!m/1028828) |
| UWS-973261 | Atmospheric Sciences-Geophysics Building | [Map](https://map.uw.edu/?id=2099#!m/973261) |
| UWS-973201 | Bagley Hall | [Map](https://map.uw.edu/?id=2099#!m/973201) |
| UWS-973281 | Bank of America Executive Education Center | [Map](https://map.uw.edu/?id=2099#!m/973281) |
| UWS-973295 | Benjamin Hall Interdisciplinary Research Building | [Map](https://map.uw.edu/?id=2099#!m/973295) |
| UWS-973255 | Benson Hall | [Map](https://map.uw.edu/?id=2099#!m/973255) |
| UWS-973398 | Bill & Melinda Gates Center for Computer Science & Engineering | [Map](https://map.uw.edu/?id=2099#!m/973398) |
| UWS-969864 | Bloedel Hall | [Map](https://map.uw.edu/?id=2099#!m/969864) |
| UWS-1129841 | Bowman Building | [Map](https://map.uw.edu/?id=2099#!m/1129841) |
| UWS-1117852 | Brooklyn Trail Building | [Map](https://map.uw.edu/?id=2099#!m/1117852) |
| UWS-975058 | Burke Museum of Natural History and Culture | [Map](https://map.uw.edu/?id=2099#!m/975058) |
| UWS-975398 | Cedar East Apartments | [Map](https://map.uw.edu/?id=2099#!m/975398) |
| UWS-975397 | Cedar West Apartments | [Map](https://map.uw.edu/?id=2099#!m/975397) |
| UWS-969843 | Ceramic & Metal Arts Building | [Map](https://map.uw.edu/?id=2099#!m/969843) |
| UWS-1212240 | Chemical Sciences Building | [Map](https://map.uw.edu/?id=2099#!m/1212240) |
| UWS-969826 | Chemistry Building | [Map](https://map.uw.edu/?id=2099#!m/969826) |
| UWS-969807 | Child Care Center | [Map](https://map.uw.edu/?id=2099#!m/969807) |
| UWS-973174 | Clark Hall | [Map](https://map.uw.edu/?id=2099#!m/973174) |
| UWS-1071062 | Collegiana | [Map](https://map.uw.edu/?id=2099#!m/1071062) |
| UWS-975235 | Commodore-Duchess | [Map](https://map.uw.edu/?id=2099#!m/975235) |
| UWS-973161 | Communications Building | [Map](https://map.uw.edu/?id=2099#!m/973161) |
| UWS-973267 | Community Design Center | [Map](https://map.uw.edu/?id=2099#!m/973267) |
| UWS-969838 | Condon Hall | [Map](https://map.uw.edu/?id=2099#!m/969838) |
| UWS-975243 | Conibear Shellhouse | [Map](https://map.uw.edu/?id=2099#!m/975243) |
| UWS-1116882 | Corp Yard 1 | [Map](https://map.uw.edu/?id=2099#!m/1116882) |
| UWS-1116883 | Corp Yard 2 | [Map](https://map.uw.edu/?id=2099#!m/1116883) |
| UWS-1028824 | Cunningham Hall | [Map](https://map.uw.edu/?id=2099#!m/1028824) |
| UWS-1028825 | David C. Hall Building | [Map](https://map.uw.edu/?id=2099#!m/1028825) |
| UWS-1013415 | Dempsey Hall | [Map](https://map.uw.edu/?id=2099#!m/1013415) |
| UWS-975374 | Dempsey Indoor | [Map](https://map.uw.edu/?id=2099#!m/975374) |
| UWS-973177 | Denny Hall | [Map](https://map.uw.edu/?id=2099#!m/973177) |
| UWS-969821 | Douglas Research Conservatory | [Map](https://map.uw.edu/?id=2099#!m/969821) |
| UWS-973147 | Eagleson Hall | [Map](https://map.uw.edu/?id=2099#!m/973147) |
| UWS-969804 | Electrical & Computer Engineering Building | [Map](https://map.uw.edu/?id=2099#!m/969804) |
| UWS-973514 | Elm Hall | [Map](https://map.uw.edu/?id=2099#!m/973514) |
| UWS-973178 | Engineering Annex | [Map](https://map.uw.edu/?id=2099#!m/973178) |
| UWS-975350 | Engineering Library | [Map](https://map.uw.edu/?id=2099#!m/975350) |
| UWS-1120937 | Environmental Safety Office Building | [Map](https://map.uw.edu/?id=2099#!m/1120937) |
| UWS-1120938 | Environmental Safety Storage Building | [Map](https://map.uw.edu/?id=2099#!m/1120938) |
| UWS-973170 | Fialkow Biomedical Sciences Research Pavilion | [Map](https://map.uw.edu/?id=2099#!m/973170) |
| UWS-969822 | Fisheries Teaching & Research Building | [Map](https://map.uw.edu/?id=2099#!m/969822) |
| UWS-973256 | Fishery Sciences | [Map](https://map.uw.edu/?id=2099#!m/973256) |
| UWS-1028832 | Fleet Services Building | [Map](https://map.uw.edu/?id=2099#!m/1028832) |
| UWS-975239 | Floyd & Delores Jones Playhouse | [Map](https://map.uw.edu/?id=2099#!m/975239) |
| UWS-969829 | Fluke Hall | [Map](https://map.uw.edu/?id=2099#!m/969829) |
| UWS-973405 | Founders Hall | [Map](https://map.uw.edu/?id=2099#!m/973405) |
| UWS-1091956 | Gateway Building | [Map](https://map.uw.edu/?id=2099#!m/1091956) |
| UWS-1026064 | George F. Russell, Jr. Hall | [Map](https://map.uw.edu/?id=2099#!m/1026064) |
| UWS-1028808 | Gerberding Hall | [Map](https://map.uw.edu/?id=2099#!m/1028808) |
| UWS-975280 | Glenn Hughes Penthouse Theatre | [Map](https://map.uw.edu/?id=2099#!m/975280) |
| UWS-1049676 | Golf Driving Range Building | [Map](https://map.uw.edu/?id=2099#!m/1049676) |
| UWS-969849 | Gould Hall | [Map](https://map.uw.edu/?id=2099#!m/969849) |
| UWS-973199 | Gowen Hall | [Map](https://map.uw.edu/?id=2099#!m/973199) |
| UWS-975324 | Graves Annex Building | [Map](https://map.uw.edu/?id=2099#!m/975324) |
| UWS-974868 | Graves Hall | [Map](https://map.uw.edu/?id=2099#!m/974868) |
| UWS-1028823 | Guggenheim Annex | [Map](https://map.uw.edu/?id=2099#!m/1028823) |
| UWS-973190 | Guggenheim Hall | [Map](https://map.uw.edu/?id=2099#!m/973190) |
| UWS-969848 | Guthrie Hall | [Map](https://map.uw.edu/?id=2099#!m/969848) |
| UWS-973402 | Hans Rosling Center for Population Health | [Map](https://map.uw.edu/?id=2099#!m/973402) |
| UWS-975276 | Hansee Hall | [Map](https://map.uw.edu/?id=2099#!m/975276) |
| UWS-973240 | Haring Center | [Map](https://map.uw.edu/?id=2099#!m/973240) |
| UWS-973406 | Haring Center Modular 1 (W-35 Parking Lot) | [Map](https://map.uw.edu/?id=2099#!m/973406) |
| UWS-973407 | Haring Center Modular 2 (W-35 Parking Lot) | [Map](https://map.uw.edu/?id=2099#!m/973407) |
| UWS-973408 | Haring Center Modular 3 (W-35 Parking Lot) | [Map](https://map.uw.edu/?id=2099#!m/973408) |
| UWS-973409 | Haring Center Modular 4 (W-35 Parking Lot) | [Map](https://map.uw.edu/?id=2099#!m/973409) |
| UWS-973410 | Haring Center Modular 5 (W-35 Parking Lot) | [Map](https://map.uw.edu/?id=2099#!m/973410) |
| UWS-973411 | Haring Center Modular 6 (W-35 Parking Lot) | [Map](https://map.uw.edu/?id=2099#!m/973411) |
| UWS-973181 | Harris Hydraulics Laboratory | [Map](https://map.uw.edu/?id=2099#!m/973181) |
| UWS-973403 | Health Sciences Education Building | [Map](https://map.uw.edu/?id=2099#!m/973403) |
| UWS-973158 | Henderson Hall | [Map](https://map.uw.edu/?id=2099#!m/973158) |
| UWS-1118727 | Henry Art Gallery & Allen Center for The Visual Arts | [Map](https://map.uw.edu/?id=2099#!m/1118727) |
| UWS-973253 | Hitchcock Hall | [Map](https://map.uw.edu/?id=2099#!m/973253) |
| UWS-1112441 | Husky Basketball Training Center | [Map](https://map.uw.edu/?id=2099#!m/1112441) |
| UWS-975263 | Husky Stadium | [Map](https://map.uw.edu/?id=2099#!m/975263) |
| UWS-1028822 | Husky Union Building | [Map](https://map.uw.edu/?id=2099#!m/1028822) |
| UWS-973282 | Hutchinson Hall | [Map](https://map.uw.edu/?id=2099#!m/973282) |
| UWS-974917 | Institute on Human Development and Disability Clinic | [Map](https://map.uw.edu/?id=2099#!m/974917) |
| UWS-973204 | Institute on Human Development and Disability South | [Map](https://map.uw.edu/?id=2099#!m/973204) |
| UWS-969865 | Instructional Center Annex | [Map](https://map.uw.edu/?id=2099#!m/969865) |
| UWS-1028826 | Intellectual House | [Map](https://map.uw.edu/?id=2099#!m/1028826) |
| UWS-1065807 | Interdisciplinary Engineering Building | [Map](https://map.uw.edu/?id=2099#!m/1065807) |
| UWS-1028829 | Intramural Activities Building | [Map](https://map.uw.edu/?id=2099#!m/1028829) |
| UWS-969820 | Isaacson Hall | [Map](https://map.uw.edu/?id=2099#!m/969820) |
| UWS-969834 | John M. Wallace Hall | [Map](https://map.uw.edu/?id=2099#!m/969834) |
| UWS-973192 | Johnson Hall | [Map](https://map.uw.edu/?id=2099#!m/973192) |
| UWS-973271 | Kane Hall | [Map](https://map.uw.edu/?id=2099#!m/973271) |
| UWS-969844 | Kincaid Hall | [Map](https://map.uw.edu/?id=2099#!m/969844) |
| UWS-973200 | Kirsten Wind Tunnel | [Map](https://map.uw.edu/?id=2099#!m/973200) |
| UWS-975403 | Lander Hall | [Map](https://map.uw.edu/?id=2099#!m/975403) |
| UWS-975340 | Laurel Village Building C | [Map](https://map.uw.edu/?id=2099#!m/975340) |
| UWS-974927 | Laurel Village Building M | [Map](https://map.uw.edu/?id=2099#!m/974927) |
| UWS-975292 | Laurel Village Building N | [Map](https://map.uw.edu/?id=2099#!m/975292) |
| UWS-975293 | Laurel Village Building P | [Map](https://map.uw.edu/?id=2099#!m/975293) |
| UWS-975294 | Laurel Village Building Q | [Map](https://map.uw.edu/?id=2099#!m/975294) |
| UWS-975295 | Laurel Village Building R | [Map](https://map.uw.edu/?id=2099#!m/975295) |
| UWS-975296 | Laurel Village Building S | [Map](https://map.uw.edu/?id=2099#!m/975296) |
| UWS-975297 | Laurel Village Building T | [Map](https://map.uw.edu/?id=2099#!m/975297) |
| UWS-975298 | Laurel Village Building U | [Map](https://map.uw.edu/?id=2099#!m/975298) |
| UWS-975299 | Laurel Village Building V | [Map](https://map.uw.edu/?id=2099#!m/975299) |
| UWS-975300 | Laurel Village Building W | [Map](https://map.uw.edu/?id=2099#!m/975300) |
| UWS-975301 | Laurel Village Building X | [Map](https://map.uw.edu/?id=2099#!m/975301) |
| UWS-975302 | Laurel Village Building Y | [Map](https://map.uw.edu/?id=2099#!m/975302) |
| UWS-973265 | Lee Paul Sieg Building | [Map](https://map.uw.edu/?id=2099#!m/973265) |
| UWS-973173 | Lewis Hall | [Map](https://map.uw.edu/?id=2099#!m/973173) |
| UWS-973400 | Life Sciences Building | [Map](https://map.uw.edu/?id=2099#!m/973400) |
| UWS-973401 | Life Sciences Greenhouse | [Map](https://map.uw.edu/?id=2099#!m/973401) |
| UWS-973263 | Loew Hall | [Map](https://map.uw.edu/?id=2099#!m/973263) |
| UWS-975283 | Magnuson Health Sciences Center | [Map](https://map.uw.edu/?id=2099#!m/975283) |
| UWS-975404 | Maple Hall | [Map](https://map.uw.edu/?id=2099#!m/975404) |
| UWS-974424 | Marine Sciences Building | [Map](https://map.uw.edu/?id=2099#!m/974424) |
| UWS-974844 | Marine Studies Building | [Map](https://map.uw.edu/?id=2099#!m/974844) |
| UWS-973189 | Mary Gates Hall | [Map](https://map.uw.edu/?id=2099#!m/973189) |
| UWS-975056 | McCarty Hall | [Map](https://map.uw.edu/?id=2099#!m/975056) |
| UWS-974863 | McMahon Hall | [Map](https://map.uw.edu/?id=2099#!m/974863) |
| UWS-975211 | Meany Hall | [Map](https://map.uw.edu/?id=2099#!m/975211) |
| UWS-974994 | Mechanical Engineering Building | [Map](https://map.uw.edu/?id=2099#!m/974994) |
| UWS-975406 | Mercer Court Building A | [Map](https://map.uw.edu/?id=2099#!m/975406) |
| UWS-975408 | Mercer Court Building B | [Map](https://map.uw.edu/?id=2099#!m/975408) |
| UWS-975409 | Mercer Court Building C | [Map](https://map.uw.edu/?id=2099#!m/975409) |
| UWS-975410 | Mercer Court Building D | [Map](https://map.uw.edu/?id=2099#!m/975410) |
| UWS-975411 | Mercer Court Building E | [Map](https://map.uw.edu/?id=2099#!m/975411) |
| UWS-1026065 | Merrill Hall | [Map](https://map.uw.edu/?id=2099#!m/1026065) |
| UWS-975266 | Miller Hall | [Map](https://map.uw.edu/?id=2099#!m/975266) |
| UWS-974752 | Molecular Engineering & Sciences Building | [Map](https://map.uw.edu/?id=2099#!m/974752) |
| UWS-974448 | More Hall | [Map](https://map.uw.edu/?id=2099#!m/974448) |
| UWS-974399 | Mueller Hall | [Map](https://map.uw.edu/?id=2099#!m/974399) |
| UWS-975335 | Music Building | [Map](https://map.uw.edu/?id=2099#!m/975335) |
| UWS-975417 | Nanoengineering & Sciences Building | [Map](https://map.uw.edu/?id=2099#!m/975417) |
| UWS-975194 | Nordstrom Tennis Center | [Map](https://map.uw.edu/?id=2099#!m/975194) |
| UWS-973165 | North Physics Laboratory – Cyclotron Building | [Map](https://map.uw.edu/?id=2099#!m/973165) |
| UWS-975359 | North Physics Laboratory – Cyclotron Shop | [Map](https://map.uw.edu/?id=2099#!m/975359) |
| UWS-975233 | North Physics Laboratory – Van de Graaff Accelerator | [Map](https://map.uw.edu/?id=2099#!m/975233) |
| UWS-974966 | Northwest Horticultural Society Hall | [Map](https://map.uw.edu/?id=2099#!m/974966) |
| UWS-975424 | Oak Hall | [Map](https://map.uw.edu/?id=2099#!m/975424) |
| UWS-975183 | Ocean Research Building 2 | [Map](https://map.uw.edu/?id=2099#!m/975183) |
| UWS-973250 | Ocean Sciences Building | [Map](https://map.uw.edu/?id=2099#!m/973250) |
| UWS-987516 | Oceanography Building | [Map](https://map.uw.edu/?id=2099#!m/987516) |
| UWS-975188 | Oceanography Dock Building | [Map](https://map.uw.edu/?id=2099#!m/975188) |
| UWS-975264 | Oceanography Storage Shed | [Map](https://map.uw.edu/?id=2099#!m/975264) |
| UWS-975226 | Oceanography Teaching Building | [Map](https://map.uw.edu/?id=2099#!m/975226) |
| UWS-975210 | Odegaard Undergraduate Library | [Map](https://map.uw.edu/?id=2099#!m/975210) |
| UWS-975421 | Oliver Hall | [Map](https://map.uw.edu/?id=2099#!m/975421) |
| UWS-974753 | PACCAR Hall | [Map](https://map.uw.edu/?id=2099#!m/974753) |
| UWS-974857 | Padelford Hall | [Map](https://map.uw.edu/?id=2099#!m/974857) |
| UWS-975254 | Parrington Hall | [Map](https://map.uw.edu/?id=2099#!m/975254) |
| UWS-975376 | Paul G. Allen Center for Computer Science & Engineering | [Map](https://map.uw.edu/?id=2099#!m/975376) |
| UWS-975341 | Physics-Astronomy Auditorium | [Map](https://map.uw.edu/?id=2099#!m/975341) |
| UWS-973213 | Physics-Astronomy Building | [Map](https://map.uw.edu/?id=2099#!m/973213) |
| UWS-975305 | Physics-Astronomy Tower | [Map](https://map.uw.edu/?id=2099#!m/975305) |
| UWS-1028834 | Plant Operations Annex 4 | [Map](https://map.uw.edu/?id=2099#!m/1028834) |
| UWS-1028835 | Plant Operations Annex 6 | [Map](https://map.uw.edu/?id=2099#!m/1028835) |
| UWS-1028836 | Plant Operations Building | [Map](https://map.uw.edu/?id=2099#!m/1028836) |
| UWS-1028838 | Plant Services Building | [Map](https://map.uw.edu/?id=2099#!m/1028838) |
| UWS-975400 | Poplar Hall | [Map](https://map.uw.edu/?id=2099#!m/975400) |
| UWS-975241 | Portage Bay Building | [Map](https://map.uw.edu/?id=2099#!m/975241) |
| UWS-1028839 | Power Plant | [Map](https://map.uw.edu/?id=2099#!m/1028839) |
| UWS-1028840 | Publications Services Building | [Map](https://map.uw.edu/?id=2099#!m/1028840) |
| UWS-1028809 | Purchasing & Accounting Building | [Map](https://map.uw.edu/?id=2099#!m/1028809) |
| UWS-975337 | Raitt Hall | [Map](https://map.uw.edu/?id=2099#!m/975337) |
| UWS-1028841 | Roberts Annex | [Map](https://map.uw.edu/?id=2099#!m/1028841) |
| UWS-975265 | Roberts Hall | [Map](https://map.uw.edu/?id=2099#!m/975265) |
| UWS-1028810 | Roosevelt Commons East | [Map](https://map.uw.edu/?id=2099#!m/1028810) |
| UWS-1028812 | Roosevelt Commons West | [Map](https://map.uw.edu/?id=2099#!m/1028812) |
| UWS-1028860 | Samuel E. Kelly Ethnic Cultural Center | [Map](https://map.uw.edu/?id=2099#!m/1028860) |
| UWS-975351 | Savery Hall | [Map](https://map.uw.edu/?id=2099#!m/975351) |
| UWS-1028813 | Schmitz Hall | [Map](https://map.uw.edu/?id=2099#!m/1028813) |
| UWS-975186 | Shellhouse Annex | [Map](https://map.uw.edu/?id=2099#!m/975186) |
| UWS-973202 | Smith Hall | [Map](https://map.uw.edu/?id=2099#!m/973202) |
| UWS-969836 | Social Work / Speech & Hearing Sciences Building | [Map](https://map.uw.edu/?id=2099#!m/969836) |
| UWS-975429 | Softball Performance Center | [Map](https://map.uw.edu/?id=2099#!m/975429) |
| UWS-975342 | South Campus Center | [Map](https://map.uw.edu/?id=2099#!m/975342) |
| UWS-1028842 | Southwest Maintenance Building | [Map](https://map.uw.edu/?id=2099#!m/1028842) |
| UWS-975419 | Spratlen Hall | [Map](https://map.uw.edu/?id=2099#!m/975419) |
| UWS-986246 | Stevens Court A | [Map](https://map.uw.edu/?id=2099#!m/986246) |
| UWS-975307 | Stevens Court B | [Map](https://map.uw.edu/?id=2099#!m/975307) |
| UWS-975308 | Stevens Court C | [Map](https://map.uw.edu/?id=2099#!m/975308) |
| UWS-975309 | Stevens Court D | [Map](https://map.uw.edu/?id=2099#!m/975309) |
| UWS-975310 | Stevens Court H | [Map](https://map.uw.edu/?id=2099#!m/975310) |
| UWS-974947 | Stevens Court J | [Map](https://map.uw.edu/?id=2099#!m/974947) |
| UWS-975312 | Stevens Court K | [Map](https://map.uw.edu/?id=2099#!m/975312) |
| UWS-975313 | Stevens Court L | [Map](https://map.uw.edu/?id=2099#!m/975313) |
| UWS-975353 | Stevens Court M | [Map](https://map.uw.edu/?id=2099#!m/975353) |
| UWS-975267 | Suzzallo Library | [Map](https://map.uw.edu/?id=2099#!m/975267) |
| UWS-975405 | Terry Hall | [Map](https://map.uw.edu/?id=2099#!m/975405) |
| UWS-975348 | The Kelly Ethnic Cultural Center Theatre | [Map](https://map.uw.edu/?id=2099#!m/975348) |
| UWS-975360 | Theodor Jacobsen Observatory | [Map](https://map.uw.edu/?id=2099#!m/975360) |
| UWS-975365 | Thomson Hall | [Map](https://map.uw.edu/?id=2099#!m/975365) |
| UWS-1028843 | Transportation Services Building | [Map](https://map.uw.edu/?id=2099#!m/1028843) |
| UWS-1028814 | University of Washington Club | [Map](https://map.uw.edu/?id=2099#!m/1028814) |
| UWS-1028815 | University Of Washington Tower Building C | [Map](https://map.uw.edu/?id=2099#!m/1028815) |
| UWS-1028816 | University Of Washington Tower Building O | [Map](https://map.uw.edu/?id=2099#!m/1028816) |
| UWS-1028819 | University of Washington Tower Building S - Washington Commons | [Map](https://map.uw.edu/?id=2099#!m/1028819) |
| UWS-1028818 | University Of Washington Tower Building T | [Map](https://map.uw.edu/?id=2099#!m/1028818) |
| UWS-975248 | Urban Horticulture Field House | [Map](https://map.uw.edu/?id=2099#!m/975248) |
| UWS-974950 | UW Medical Center – Montlake | [Map](https://map.uw.edu/?id=2099#!m/974950) |
| UWS-1028844 | UW Police Station | [Map](https://map.uw.edu/?id=2099#!m/1028844) |
| UWS-1028827 | Waterfront Activities Center | [Map](https://map.uw.edu/?id=2099#!m/1028827) |
| UWS-1028845 | West Campus Utility Plant | [Map](https://map.uw.edu/?id=2099#!m/1028845) |
| UWS-1028837 | West Receiving Station | [Map](https://map.uw.edu/?id=2099#!m/1028837) |
| UWS-975356 | Wilcox Hall | [Map](https://map.uw.edu/?id=2099#!m/975356) |
| UWS-973293 | William H. Foege Bioengineering | [Map](https://map.uw.edu/?id=2099#!m/973293) |
| UWS-973294 | William H. Foege Genome Sciences | [Map](https://map.uw.edu/?id=2099#!m/973294) |
| UWS-975367 | William H. Gates Hall | [Map](https://map.uw.edu/?id=2099#!m/975367) |
| UWS-975177 | Wilson Annex | [Map](https://map.uw.edu/?id=2099#!m/975177) |
| UWS-975246 | Wilson Ceramic Laboratory | [Map](https://map.uw.edu/?id=2099#!m/975246) |
| UWS-975234 | Winkenwerder Forest Sciences Laboratory | [Map](https://map.uw.edu/?id=2099#!m/975234) |
