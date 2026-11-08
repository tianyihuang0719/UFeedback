> English version of [docs/ACCEPTANCE_RESULTS_2026-10-26.md](../ACCEPTANCE_RESULTS_2026-10-26.md). If the two differ, the original is the source of truth.

**Did everything pass cleanly: No. 105 of 110 items passed and 5 were not run. G10, found in the initial test, has been fixed, merged on GitHub and deployed, and the production regression passed.** The items not run are 3 photo-page branches paused at the user's request and 2 pagination branches that lacked enough production samples; the latter were covered by a local run with 27 samples that passed.

# UFeedback End-to-End Acceptance and Fix Results

## Scope

Acceptance was run against [ACCEPTANCE_WALKTHROUGH.md](ACCEPTANCE_WALKTHROUGH.md). The production site is [UFeedback](https://ufeedback-tianyi.vercel.app/). The initial test was based on f3e0427 and started around 05:02 PDT on October 26, 2026; the fix and the production regression finished at 2026/10/26 06:02:44 PDT (UTC 2026-10-26T13:02:44.534Z).

All 13 existing accounts provided by the user were re-verified. The report distinguishes between production pages, production API, the user's own phone test and isolated local verification; "Pass" does not mean every combination was re-registered or replayed on the production pages. Account preparation reused existing accounts and added local verification of new account registration. Partway through, the user asked that "photo submission not be tested for now", after which all new photo submissions and follow-up uploads stopped; results completed before the pause were kept.

## Fix and Release

- Issue G10: when an admin edited a Facilities issue, the dropdown could select Dining, Events and General staff, and only the backend rejected it on save. Found at 05:27 PDT on October 26, 2026, with account TA, on the [F1 staff detail page](https://ufeedback-tianyi.vercel.app/#/staff/issues/78c48495-2450-4084-877b-cf069e8d2424).
- Fix: filter staff by the currently selected category, with other mapped to General; admins can still be assigned. Switching category clears assignments that are no longer valid and keeps valid admin assignments. Backend permissions, API fields and database schema keep their existing behavior.
- GitHub: [fix PR #16](https://github.com/tianyihuang0719/UFeedback/pull/16), fix commit 967c337d28ffa2954c59f6aea7145661862f1940, merged into main as commit 5a2508288c50b645078846e33c15f4a636ad0f0d.
- Release: [Vercel deployment record](https://vercel.com/tianyi4/ufeedback/6Z39i6mDWkgojGPSEgaqWvXUqCbw); the production static asset is /assets/index-DPIRVsOY.js.
- Regression: four-department lists, General mapping, assignment save/refresh, automatic clearing on category switch, admin retention, regular staff scope and backend rejection of out-of-scope access all passed.

![G10 initial test failure](../acceptance-evidence-20261026/G10-admin-cross-department-option.png)

![G10 production fix regression](../acceptance-evidence-20261026/G10-fixed-production.png)

## Regression Checks

| Check | Result | Evidence |
| --- | --- | --- |
| npm run check after the fix | Pass, 46/46 backend tests, contract, frontend build, deployment check | [Full log](../acceptance-evidence-20261026/npm-check-after-fix.txt) |
| Four GitHub CI jobs | All pass, including the native PostgreSQL check | [CI](https://github.com/tianyihuang0719/UFeedback/actions/runs/40326780479) |
| Frontend lint | Exit 0, 0 errors; pre-existing warning categories remain | [Log](../acceptance-evidence-20261026/frontend-lint.txt) |
| Local page regression of the fix | Four departments, General, automatic clearing and admin retention pass | [DOM](../acceptance-evidence-20261026/G10-fixed-local-dom.txt) |
| Production regression and data retention | Pass | [Post-deployment record](../acceptance-evidence-20261026/post-deployment.json) |

## Final Account and Data State

School, role and department were checked for all 13 accounts. TF was restored to Staff/Facilities. After the temporary password-change test on T2, the original password from accounts_info was restored. The final new recovery codes and the full tracking codes for all test reports are stored on this machine in the Git-ignored backend/data/acceptance-20261026-private.json and are not written into this report or GitHub. The existing account file and photo materials were not included in the commit.

This round added 10 reports in production, which after merging became 8 effective issues, all finally Resolved; the audit record of 1 merge-source issue is also kept. 5 internal tickets were created, with 3 finally Resolved and 2 Cancelled. 2 manual weekly reports were saved (TF published, TA all-category as Draft). The 6 photos saved before the pause were kept. Existing historical feedback was not deleted or rewritten to new buildings.

| Code | Username | School | Final role | Department |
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

## Production Test Records

The links below do not contain tracking secrets and still require an account or a saved code. The F2 original issue link keeps the merge notice; the report itself now tracks to F1.

| Record | Report | Final issue | Rating | Final status |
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

## Statistics Check

The date range is 2026-10-26 00:00 to 2026-10-27 00:00 UTC and includes existing historical feedback. Statistics were checked against an independent enumeration of authorized reports. Merges and joins make the report count larger than the issue count.

| Scope | Reports | Distinct issues | Average rating | Resolved issues |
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

The published TF weekly report snapshot keeps 5 reports, 3 issues and an average of 2.6; after adding F4, the live statistics are 6 reports, 4 issues and an average of 2.6667. The snapshot object was checked field by field and was not rewritten.

## Item-by-Item Results

"Not run" keeps the actual reason and the part that was completed, and does not count as a pass. F09 and G04 lacked enough production pagination samples and are recorded as not run per the checklist; screenshots and assertion records from a local run with 27 samples are attached as supplements.

### A Account Registration and Login

| ID | Result | Verified by | Actual result |
| --- | --- | --- | --- |
| A01 | Pass | Production page | Guest home page allows anonymous submission, no back-office navigation. |
| A02 | Pass | Production page/API | Registration offers only the three UW campuses, no Demo University. |
| A03 | Pass | Existing account re-check/local page | Reused the 4 students the user pre-registered; local new registration verified the 43-character recovery code, the save checkbox and Continue. |
| A04 | Pass | Existing account re-check/local API | Reused 6 already-authorized accounts; when a new staff candidate account was registered locally through public registration, the role was always Student. |
| A05 | Pass | Production page/API | Students land on My reports; staff/admins land on the queue; refresh keeps it, sign-out clears navigation. |
| A06 | Pass | Production page/local API | STUDENT1 in uppercase logs into the same account; local duplicate and case-variant duplicate registrations both return 409. |
| A07 | Pass | Production form/local API | Missing name/school, invalid or over-long username, and short password are all rejected. |
| A08 | Pass | Production API | Wrong password and nonexistent username both return 401, no session returned. |
| A09 | Pass | Production page | Account shows the fixed school and current identity, with no school picker or upgrade entry point. |
| A10 | Pass | Production page/API | Guest/student back-office access is restricted; after TF was downgraded, the actual page showed Staff sign-in required. |

### B Admin Authorization

| ID | Result | Verified by | Actual result |
| --- | --- | --- | --- |
| B01 | Pass | Production page | TA actually re-granted TF Staff/Facilities; the old session was invalidated after success. |
| B02 | Pass | Production API | TA/BA/SA actually re-granted the other 5 staff the correct roles and departments; all final re-logins succeeded. |
| B03 | Pass | Production page/API | Old sessions of all 6 staff were invalidated, new sessions have the correct school/department, back-office navigation restored. |
| B04 | Pass | Production API | Queue scopes for the three schools' admins and 6 departments are correct; when F1 was assigned to an admin, TF could still read it, so permission does not depend on assignee. |
| B05 | Pass | Production API | Cross-school and unknown-username authorization return 404; no cross-school permission leak. |
| B06 | Pass | Production page/API | Modifying an admin is rejected with 403; neither Student nor Staff has School staff access. |

### C Building Catalog and QR Codes

| ID | Result | Verified by | Actual result |
| --- | --- | --- | --- |
| C01 | Pass | Production page/API | Tacoma 23, Bothell 27, Seattle 224. |
| C02 | Pass | Production page | gWp, UW1 and Mary Gates each match the correct campus building. |
| C03 | Pass | Production page | No results shows 0 items, clearing restores, searching from page two returns to page one. |
| C04 | Pass | Production page | Tacoma first page 12 items, last page 11, boundary buttons disabled, switching school clears the search and returns to page one. |
| C05 | Pass | Production page/API | T1/B1/S1 each actually verified the School lock; the catalog contains only the home school's buildings. |
| C06 | Pass | Production page | The GWP building card link correctly prefills Tacoma and UWT-GWP. |
| C07 | Pass | Production page/user test | SVG downloaded; the user scanned the code with their own phone and explicitly reported pass. |
| C08 | Pass | System print preview | GWP search results print as one page with only the catalog title and the current building's QR code; data unchanged after cancel. |
| C09 | Pass | Production page | After selecting GWP and changing the search to YMCA, the selected building stays GWP. |
| C10 | Pass | Production page | A guest selected a GWP similar issue and then switched to Bothell; both the building and the join selection were cleared. |
| C11 | Pass | Production page/API | B1 opening the Tacoma QR sees a warning with no valid building; valid after choosing UW1; cross-school submission via API returns 400. |
| C12 | Pass | Production page/API | The old GWP320 QR shows a not-recognized notice; the deactivated catalog item returns 404. |
| C13 | Pass | Production page/API | Existing Demo event space feedback, saved tracking codes, photo metadata and history are kept; the old name was not mapped to a new building. |

### D Feedback Submission

| ID | Result | Verified by | Actual result |
| --- | --- | --- | --- |
| D01 | Pass | Production page | F1 submitted successfully as anonymous, GWP, rating 2, with a normal image; this happened before the photo pause. |
| D02 | Pass | Production page/API | Report submitted, building, rating, Open and photo are correct, the full code is saved privately, and tracking still works afterwards. |
| D03 | Pass | Production API/back-office page | F2 created with identity; back office shows Student, F1 shows Anonymous student. |
| D04 | Pass | Production API | D1/E1/G1 cover Dining/Events/General; the full rating set covers 1 to 5 and saved values were checked. |
| D05 | Pass | Production API | B1/S1 submitted B-F1/S-F1 in their own campuses and landed in the correct schools. |
| D06 | Pass | Production API/page | Guest V1 was created anonymous by default and can be tracked by code without an account. |
| D07 | Pass | Production form/API | Missing rating, missing building, short/over-long description and cross-school requests do not create a report; submission works after correction. |
| D08 | Pass | Production page/API | Each of the 10 test feedback items has a unique report ID; the button is disabled while submitting, and no duplicate records appeared. |

### E Photos and Private Access

| ID | Result | Verified by | Actual result |
| --- | --- | --- | --- |
| E01 | Pass | Production API/page before the pause | JPEG/PNG/WebP all upload successfully; the page displays them through an authorized blob, with private storage on the server. |
| E02 | Not run | Partially verified | API verified the 3-photo limit and rejection of the 4th; the full page flow of multi-selecting 3/4 photos at once was stopped at the user's request. |
| E03 | Pass | Production API before the pause | Over 3MiB returns 413; non-image and corrupted JPEG return 400, and the corrupted image was not saved. |
| E04 | Not run | Partially verified | API cumulative limit passed; the full Add another photo page flow for follow-up uploads was stopped at the user's request. |
| E05 | Pass | Production API/page before the pause | Authorized TF can read; T2, other departments/schools and guests without credentials are rejected with 403/404. |
| E06 | Not run | User pause | The branch where the report succeeds but the photo fails and is re-uploaded from the tracking page was not continued. |

### F Report Tracking and Recovery

| ID | Result | Verified by | Actual result |
| --- | --- | --- | --- |
| F01 | Pass | Production page/API | Both of T1's anonymous and identified reports can be found from the account, independent of the local code. |
| F02 | Pass | Production page | In an isolated browser, the guest's Saved on this browser shows only the saved V1. |
| F03 | Pass | Separate production browser | A clean IAB without credentials asks for recovery; the full V1 code recovers the correct feedback. |
| F04 | Pass | Production page/API | ID only, wrong secret and another report's full code can none of them read the target report. |
| F05 | Pass | Separate production browser/API | T2 without the saved F1 code cannot read the description or photos; not polluted by codes already saved in Edge. |
| F06 | Pass | Production page/API | After clearing the local code the server record remains; entering the full code again recovers V1. |
| F07 | Pass | Production page | After T2 cleared the local code, the account could still find F3 from Account reports. |
| F08 | Pass | Production page | With the tracking page left open, a staff update appeared automatically; no manual refresh, status still Open. |
| F09 | Not run | Passed locally as a supplement | Fewer than 26 own reports in production, recorded as not run per the checklist; locally, 27 reports verified 25+2 pagination and the first/last page buttons. |

### G Staff Review and Assignment

| ID | Result | Verified by | Actual result |
| --- | --- | --- | --- |
| G01 | Pass | Production page/API | TF defaults to Open; the 6 staff can read only their own school's and department's queue. |
| G02 | Pass | Production API | BA/BF and SA/SF see only their own schools; TA sees all four Tacoma categories. |
| G03 | Pass | Production page/API | Title search, status, urgency, review, category filters and Refresh all work correctly. |
| G04 | Not run | Production partial/local supplement | Production empty results and recovery passed; fewer than 26 issues in production, so paging was not run; local pagination with 27 issues and search returning to page one passed. |
| G05 | Pass | Production page/API | Original text, average rating, photos, review and history are correct; anonymous does not leak identity, identified shows the name. |
| G06 | Pass | Production page/API | Title, urgency, reason, same-department assignment and Unassigned are kept after save/refresh; re-verified after the fix. |
| G07 | Pass | Production page/API | Manual category/subcategory/sentiment/urgency/reason are saved with source=staff. |
| G08 | Pass | Production page/API | Both keeping pending review and cancelling pending review save correctly. |
| G09 | Pass | Production API/fix regression page | Regular staff changing department gets 403; after an admin transfer, permissions change immediately; after the fix, invalid assignments are cleared automatically. |
| G10 | Pass | Fixed after initial failure | In the initial test the admin menu listed other departments; it now filters by the selected category, General maps correctly, and the regression after production deployment passed. |

### H Similar Issues and Merging

| ID | Result | Verified by | Actual result |
| --- | --- | --- | --- |
| H01 | Pass | Production page | F1 public title Heating broken in GWP, Share saved and took effect. |
| H02 | Pass | Production page/API | T2 sees only the public title, count and status, not the private original text or identity of F1/F2. |
| H03 | Pass | Production page/API | F3 actually joined F1, same issueId, report count increased; issue count did not. |
| H04 | Pass | Production page/API | After My issue is different, F4 was actually submitted without photos and created a separate issueId. |
| H05 | Pass | Production page/API | Changing building/category clears the join selection; after unpublishing or resolving, joining is no longer possible. |
| H06 | Pass | Production page/API | F2 was actually merged into F1; the source page shows the merge notice and redirect, the target has 3 reports. |
| H07 | Pass | Production API | F2's original tracking code still works and shows the target's handling result and the pre-merge updates. |
| H08 | Pass | Production page/API | The menu allows only compatible targets; writes to cross-school, cross-category/location and resolved targets are all rejected. |
| H09 | Pass | Production page/API | When both source and target have tickets, the target's active ticket is kept; the source ticket is cancelled with history retained. |

### I Ticket Updates and Status

| ID | Result | Verified by | Actual result |
| --- | --- | --- | --- |
| I01 | Pass | Production page | F1 actually created an internal ticket and wrote history, without connecting to the school's official system. |
| I02 | Pass | Production page/API | The create form is hidden while a ticket is active; a repeated API call returns the same ticket, only 1 active. |
| I03 | Pass | Production page | After Cancel, Keep ticket correctly exits the cancellation and the ticket stays active. |
| I04 | Pass | Production page/API | Confirmed cancellation keeps the reason and audit; a replacement ticket can be created. |
| I05 | Pass | Production API | Creating a maintenance ticket for Dining/Events/General returns 409. |
| I06 | Pass | Production page/API | Public updates are visible and do not change status; the button is disabled for an empty message. |
| I07 | Pass | Production page/API | Open→Acknowledged, ticket and history in sync. |
| I08 | Pass | Production page/API | Acknowledged→Resolved; the Open page has no direct Resolve button; the ticket completes in sync. |
| I09 | Pass | Production page/API | Resolved can be reopened; the cancelled ticket does not come back, history retained. |
| I10 | Pass | Production page/API | Acknowledged can also be reopened; finally re-acknowledged and resolved. |
| I11 | Pass | Production API/tracking | Bothell and Seattle home-school Facilities completed the full review/ticket/update/acknowledge/resolve loop. |
| I12 | Pass | Production API | Dining, Events and General completed full review/update/acknowledge/resolve, with no maintenance ticket. |

### J Statistics and Manual Weekly Reports

| ID | Result | Verified by | Actual result |
| --- | --- | --- | --- |
| J01 | Pass | Production page/API | UTC date range and inclusive Through-day behavior checked; dates submitted with real key presses. |
| J02 | Pass | Production API/page | Independent enumeration of authorized reports checked totals, distinct issues, average rating and resolved count. |
| J03 | Pass | Production page/API | Timeline chart, categories and Top concerns match the authorized issue details. |
| J04 | Pass | Production page/API | Admin statistics change when switching category; staff are fixed to their department; statistics are isolated across the three schools. |
| J05 | Pass | Production page/API | Empty range shows 0 counts and an average of —; a reversed range is rejected and shows an error. |
| J06 | Pass | Production page/API | Manual TF weekly report saved as Draft, statistics snapshot frozen. |
| J07 | Pass | Production page/API | TF weekly report Published, visible only in the staff workspace, no email sent. |
| J08 | Pass | Production API/page | After adding F4, TF live shows 6 reports while the saved snapshot still shows 5; the snapshot object is identical field by field. |
| J09 | Pass | Production API | Other schools and other departments cannot see the TF weekly report; staff also cannot see the all-category admin weekly report. |
| J10 | Pass | Production page/API | AI button disabled, model/weekly-report generation endpoints return 503; AI/OIDC/SMTP/scheduling all off. |

### K Permission Sessions and Account Recovery

| ID | Result | Verified by | Actual result |
| --- | --- | --- | --- |
| K01 | Pass | Production API/page entry | T2 rotated the recovery code repeatedly; old codes invalidated, new code saved privately. |
| K02 | Pass | Production API | Wrong current password returns 401 and no new code is generated. |
| K03 | Pass | Production API/page entry | Forgot password fields are correct; a valid code actually reset the password and generated the next code. |
| K04 | Pass | Production API/separate page | The temporary new password logs in, the old password fails, the used code cannot be reused, old sessions invalidated; the original password was restored afterwards. |
| K05 | Pass | Production API | Old/incomplete recovery codes and short new passwords fail, and the account stays in the correct state. |
| K06 | Pass | Production API | TF→Dining revoked sessions, cleared assignments and restricted to Dining; finally restored to Facilities. |
| K07 | Pass | Production page/API | After TF was downgraded to Student there was no back-office navigation and direct links were restricted; finally restored to Staff and logged in from the page successfully. |
| K08 | Pass | Local short session | After a real 3.6-second session expiry, the back office requires login and refresh still rejects; the 24-hour production wait was not faked. |

### L Isolation, Security and Errors

| ID | Result | Verified by | Actual result |
| --- | --- | --- | --- |
| L01 | Pass | Production API/separate page | Guests, students, other departments and other schools cannot read/modify unauthorized issues. |
| L02 | Pass | Production API | Reports, staff, assignments, merges, tickets, statistics and weekly reports are isolated by school and department; photos were also verified before the pause. |
| L03 | Pass | Production page/API | The full report code gives access to the matching report; codes are stored only in a private local file. |
| L04 | Pass | Production page | Harmless script/HTML strings are displayed as plain text. |
| L05 | Pass | Local page | One 503 request shows an error, refresh recovers, no duplicate feedback created; the photo failure branch falls under E06, not run. |
| L06 | Pass | 390-pixel narrow screen | Login, registration, submission without photos, tracking, back-office detail/settings, building search and paging are all usable, with no horizontal overflow of the body. |
| L07 | Pass | Production page/API | Unknown pages show Page not found; unknown report/location/photo/API all return 404 with no other users' data. |
| L08 | Pass | Local stress/production normal use | Locally the 21st auth call, 61st submission and 301st API call each returned 429; in production, normal login hit rate limiting, honored Retry-After and then succeeded. |
| L09 | Pass | Production page/API | Reports/tickets/weekly reports persist after refresh, close and reopen, re-login and redeploy; existing historical feedback stays readable. |

## Evidence Index

- [Final production state](../acceptance-evidence-20261026/final-state.json), [statistics and weekly report snapshot](../acceptance-evidence-20261026/statistics.json).
- [Production API observations](../acceptance-evidence-20261026/observations.jsonl), [page and local observations](../acceptance-evidence-20261026/ui-observations.jsonl), [local rate limiting and registration results](../acceptance-evidence-20261026/local-api.jsonl). The 3 superseded=true entries in the logs are corrections of test assertion assumptions, all re-tested correctly, and do not count as product defects.
- [Phone-scanned QR code](../acceptance-evidence-20261026/C07-GWP.svg), [guest recovery](../acceptance-evidence-20261026/F03-guest-recovery.png), [automatic update](../acceptance-evidence-20261026/F08-live-update.png), [merge result](../acceptance-evidence-20261026/H06-merged-F1-F2-F3.png).
- [Local own-feedback pagination](../acceptance-evidence-20261026/F09-local-page2.png), [local back-office pagination](../acceptance-evidence-20261026/G04-local-pagination.png), [real session expiry](../acceptance-evidence-20261026/K08-short-session-expired.png), [503 retry](../acceptance-evidence-20261026/L05-local-request-failure.png).
- [Narrow-screen login](../acceptance-evidence-20261026/L06-mobile-login.png), [narrow-screen submission](../acceptance-evidence-20261026/L06-mobile-report.png), [narrow-screen back-office detail](../acceptance-evidence-20261026/L06-mobile-staff-detail.png), [production narrow-screen tracking](../acceptance-evidence-20261026/L06-production-mobile-track.png).

The current version is still the manual-handling version with AI off; AI, SMTP, OIDC and scheduling being off matches the scope of this round's checklist, and this cannot be used to claim the final course AI requirement is complete.
