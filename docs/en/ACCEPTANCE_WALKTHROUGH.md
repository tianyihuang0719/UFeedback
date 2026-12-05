> English version of [docs/ACCEPTANCE_WALKTHROUGH.md](../ACCEPTANCE_WALKTHROUGH.md). If the two differ, the original is the source of truth.

**Running this full checklist needs 13 app accounts: 3 campus admins, 6 staff members, 4 students. Guests need no account. GitHub, Vercel and Supabase accounts are not counted in these 13. Existing accounts with the same school and role can be reused.**

# UFeedback full operation and acceptance checklist

Applies to: the current version with three UW campuses, username login, manual processing, and AI turned off. Every item can be checked off. This is a checklist for you to run; it does not mean every operation below has already been run in production.

For the actual results of the 2026-10-26 run, see the [acceptance and fix report](ACCEPTANCE_RESULTS_2026-10-26.md): 105 of 110 items passed, 5 were not run, and G10 was fixed and passed production regression. This checklist is kept as the template for later retests.

Production address: [UFeedback](https://ufeedback-tianyi.vercel.app/). Login entry: [Sign in](https://ufeedback-tianyi.vercel.app/#/login). Building directory: [Campus locations](https://ufeedback-tianyi.vercel.app/#/locations).

## 1. Accounts, browsers and materials

| Code | School | Role / Department | Suggested username |
| --- | --- | --- | --- |
| TA | Tacoma | Admin | `tiany` (already exists) |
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

The 6 staff accounts are first registered as students, then granted access by the matching campus admin in **Account → School staff access**. Neither normal registration nor the web admin interface can create other admins. Admins are created through a trusted local setup command, and their school is fixed.

Admin credentials are stored only in private local files: `backend/data/cloud-admin.txt` for Tacoma; `backend/data/cloud-campus-admins.txt` for the added Bothell / Seattle admins. Do not send these files, passwords or recovery codes to GitHub. You need to register the other 10 suggested test accounts, or reuse existing accounts of the same kind. If a username is taken, pick another one and map it to the code in your own test notes.

Prepare two separate browser environments (for example an Edge normal window and an incognito window), plus another browser or a phone for cross-account isolation. **Several tabs in the same normal browser share the login and the local tracking codes, so they do not count as two separate user environments.** Sign out before switching identity; when checking that others have no access, use a window that has never saved the tracking code of that report.

Materials: one JPEG/PNG/WebP under 3 MB with no personal information; 3 normal images; one image over 3 MB; one non-image file; a phone camera (for QR code testing). A valid image has at most 20 million pixels in total.

Start every feedback description with `[验收-日期-编号]` (acceptance-date-number), and record the report link, the full report tracking code, the issue link, the account and the actual result. Testing in production leaves real records; the pages have no feature to delete feedback.

Suggested order: accounts and access → buildings and QR codes → submit feedback → manual review → tickets and status → merge → statistics → permissions → account recovery. Put password recovery and permission downgrades last.

## 2. Home page, registration and login

- [ ] A01 Open the home page after signing out: New feedback is shown and can be submitted anonymously; no Triage inbox / Insights. The current version allows guest feedback, so the home page is not a forced login page.
- [ ] A02 Click Sign in → register: fill Your name, Username, Password, School; the school can only be University of Washington Tacoma, Bothell or Seattle, there is no Demo University.
- [ ] A03 Create T1, T2, B1, S1 one by one: save each account's recovery code, tick that it is saved, then Continue. Successful registration lands in the matching student account.
- [ ] A04 Create TF, TD, TE, TG, BF, SF with the schools from the table above; at this point they are all students.
- [ ] A05 Normal login/logout: a student lands in My reports after login, staff and admins land in Triage inbox; refreshing the page keeps a valid login; after signing out the back-office navigation disappears.
- [ ] A06 Log in with the same username in different letter case: it is still the same account. Registering a duplicate username (including one that only changes case) should fail.
- [ ] A07 Registration with a missing school/name, an invalid username, or a password shorter than 12 characters: must not succeed; the username should be 3–40 English letters, digits, underscores, dots or hyphens.
- [ ] A08 Wrong password or non-existent username: login fails and no account permissions are granted.
- [ ] A09 Account shows your own username, school and role; there is no way to change the school or upgrade your own role.
- [ ] A10 Go directly to `#/staff`, `#/insights` without logging in: staff login is required; a logged-in student also cannot get back-office data.

Account recovery codes and report tracking codes are two different credentials and are not interchangeable. The former resets the account password; the latter has the form `报告ID.私密key` (report ID.private key) and retrieves one feedback report.

## 3. Admin assigns staff

- [ ] B01 TA logs in → Account → School staff access: enter TF's Existing username, pick Staff for Role, pick Facilities for Department → Update access.
- [ ] B02 Assign Dining, Events, General to TD, TE, TG the same way; BA assigns Facilities to BF, SA assigns Facilities to SF.
- [ ] B03 The granted user logs in again: Triage inbox and Insights appear with the correct department; the old session should be invalid.
- [ ] B04 Admins can see all categories of their own school; regular staff see only their own school and department. Who an issue is assigned to is not a permission boundary: staff in the same department can still view the department queue.
- [ ] B05 TA tries to grant access to B1 or S1: it should say the account is not found at that school; a non-existent username should also fail.
- [ ] B06 Try to change an admin through this form: it should be refused. The Staff / Student interface has no School staff access.

## 4. Schools, building directory, search and QR codes

The location unit is the building, not the room. Rooms, floors and shop names go in Describe the issue. See [CAMPUS_LOCATIONS.md](CAMPUS_LOCATIONS.md) for the directory source and all buildings.

- [ ] C01 Guest → Location QR codes: pick Tacoma, Bothell, Seattle in turn, showing **23, 27, 224** buildings respectively.
- [ ] C02 Search by building name/abbreviation (any letter case): search `GWP` on Tacoma; `UW1` on Bothell; `Mary Gates` on Seattle. The results are the matching campus buildings.
- [ ] C03 Enter a name that does not exist: shows 0 buildings; clearing the search restores all buildings; searching again after paging returns to the first page.
- [ ] C04 Next / Previous: at most 12 buildings per page; the matching button is disabled on the first and last page; switching school clears the search and returns to the first page.
- [ ] C05 View while logged in as T1/B1/S1: School is fixed to your own school; even if different schools have a Founders Hall with the same name, they are not mixed in one directory.
- [ ] C06 Click Report at this location on a building card: New feedback opens with the school and building prefilled correctly.
- [ ] C07 Download QR code: downloads the matching SVG; scanning it with a phone opens the production site and prefills the same building/school.
- [ ] C08 Print this page: the print preview includes only the building QR codes on the current page of the current search results, without navigation/paging buttons. Cancelling the print changes no data.
- [ ] C09 Search buildings in the report form finds a building and selects it; changing the search term does not silently change the building already selected.
- [ ] C10 A guest changes the school in the report form: the previous building selection and similar-issue selection are cleared, and only buildings of the new school can be picked.
- [ ] C11 B1 logs in and opens a Tacoma building QR code: cross-school feedback cannot be submitted, a location mismatch message should appear; picking a building from the own school lets you continue.
- [ ] C12 Open the old `#/report?location=GWP320` or an invalid location QR code: a message says the location is not recognized and an existing building must be chosen. The new directory has no GWP 320, Demo dining hall, Demo event space or Demo library.
- [ ] C13 If old feedback exists: historical names such as the original GWP 320, photos, tracking codes and staff processing records can still be read; old records are not deleted or disguised as new buildings.

## 5. Submit feedback (build the test data in this order)

| Record | Identity | Building | Category | Purpose |
| --- | --- | --- | --- | --- |
| F1 | T1 | Tacoma / Garretson Woodruff & Pratt | Something is broken | Anonymous, photo, full repair flow |
| F2 | T1 | Tacoma / same GWP building | Something is broken | Named, duplicate issue merge |
| F3 | T2 | Tacoma / same GWP building | Something is broken | Join a similar issue shared by staff |
| D1 | T1 | Tacoma / University YMCA Student Center | Food & dining | Dining department |
| E1 | T1 | Tacoma / William W. Philip Hall | Campus events | Events department |
| G1 | T1 | Tacoma / Mattress Factory | Something else | General department |
| B-F1 | B1 | Bothell / Founders Hall (UW1) | Something is broken | Bothell isolation and closed loop |
| S-F1 | S1 | Seattle / Mary Gates Hall | Something is broken | Seattle isolation and closed loop |
| V1 | Guest | Any building on any campus | Any category | Tracking without an account |

- [ ] D01 T1 submits F1: pick GWP, Something is broken, rating 2, enter `[验收-日期-F1] GWP 320 heating is broken`, keep identity hidden, add one normal image, Send report.
- [ ] D02 Successfully lands on Report submitted: content, building, rating and Open status are correct; save the full report tracking code, it is still viewable after refresh, and the photo opens.
- [ ] D03 T1 submits F2: same building and category, similar content, untick Keep my identity hidden from staff. Later the back office should distinguish F1 as anonymous and F2 as named.
- [ ] D04 Submit D1, E1, G1 one by one to cover the four categories; you can use different ratings to cover 1–5 and confirm the rating matches after submission.
- [ ] D05 B1 and S1 submit B-F1 and S-F1 respectively. The account school is locked and the reports go into their own schools.
- [ ] D06 A guest submits V1: the hide-identity box is forced on; no registration needed, save the tracking code after a successful submission.
- [ ] D07 No building/no rating selected, description shorter than 5 characters or longer than 4000 characters: feedback should not be created; it can be submitted after correction.
- [ ] D08 Normal consecutive submissions: each one creates exactly one matching feedback; the button is disabled while submitting to avoid accidental double clicks.

F3 is created in the "similar issues" steps below; do not create it yet. Use the same English keyword in the F1/F2 descriptions (such as `heating`) so the similar-issue search can be verified.

## 6. Photos and private access

- [ ] E01 Upload JPEG, PNG, WebP: shown successfully; the server processes them into private images, not public attachment URLs.
- [ ] E02 Pick 3 normal images at once: at most 3 are saved; picking 4 at once should show the limit message.
- [ ] E03 A single image over 3 MB, non-image content or a corrupt image: the upload is refused and no broken photo appears.
- [ ] E04 Submitted feedback → Add another photo: the extra upload succeeds; once the total reaches 3, further uploads should fail.
- [ ] E05 Authorized staff of the same school and department can view the images; staff of other schools and other students without the tracking code should not be able to read that report's images.
- [ ] E06 If the feedback succeeds but the photo fails: the report still exists, add the photo again from the tracking page as the page suggests; do not resubmit the whole feedback just to retry the photo.

## 7. My reports, tracking and recovery

- [ ] F01 T1 → My reports: can see own anonymous and named feedback; open each one to see progress. After login, own feedback can be found from the account even on another device.
- [ ] F02 View Saved on this browser as a guest in the same browser: reports whose tracking codes are saved on this machine are visible; this does not mean permission to see everyone's feedback.
- [ ] F03 Open V1's tracking page in a clean incognito window: without credentials it asks for recovery; paste the full tracking code → Recover report, and the correct feedback is shown.
- [ ] F04 Enter a wrong tracking code, another report's tracking code, or only the report ID: the original report cannot be read.
- [ ] F05 T2 opens the F1 link in a separate window that has not saved F1's tracking code: cannot see F1's private description/photos.
- [ ] F06 Save the V1 tracking code first, then Clear saved recovery keys: the local shortcut records are cleared, the server feedback still exists; it can be recovered with the full code.
- [ ] F07 After a logged-in user clears the local saved data: own feedback tied to the account can still be found through My reports.
- [ ] F08 Keep the tracking page open and send an update/change status in a staff window: the change appears after the roughly 8-second refresh of the visible page, and a manual refresh matches.
- [ ] F09 Test My reports paging when you have more than 25 own reports; if the sample is too small, record "not run", do not record it as passed by mistake.

## 8. Staff queue, review and assignment

- [ ] G01 TF logs in → Triage inbox: the default filter is Open and only Tacoma / Facilities is visible. TD, TE, TG each see only their own school's matching category.
- [ ] G02 BA/BF and SA/SF check separately: each can see B-F1 and S-F1 respectively, and cannot see Tacoma data. TA can see all four Tacoma categories.
- [ ] G03 Enter a title keyword, switch Status / Urgency / Review / Category (admins can pick a category), confirm the results change; Refresh updates the queue.
- [ ] G04 A filter with no match: shows an empty result; clearing the filter restores it. Verify Previous/Next when there are more than 25 issues.
- [ ] G05 Open F1: shows report count, average rating, original text, photos, review status and processing history; an anonymous report does not show the submitter's identity. F2's named information can be shown.
- [ ] G06 Edit issue details: change Title, Urgency, Routing reason, Assign to → Save details, kept after refresh. It can be assigned to staff of the own school and department, or Unassigned.
- [ ] G07 Expand Manual review on a single report: fill Category, Subcategory, Sentiment, Urgency, Reason → Save review; the result is kept and its source is manual.
- [ ] G08 Save with Keep in needs review ticked: still pending review; untick and save: that report's review is complete. If the issue still has other reports pending review, it may still show Needs review.
- [ ] G09 Regular staff cannot move an issue to another department; admin TA can change Category. Before the test, set Assign to to Unassigned, then change the category and save, confirm the original department loses access and the new department can see it.
- [ ] G10 Move the test issue above back to its original category to restore the following flow. The assignment dropdown cannot select people from other schools or other departments.

## 9. Similar issues and merging

- [ ] H01 In the details of the issue for F1, set Title to `Heating broken in GWP`, tick Share as a similar open issue → Save details.
- [ ] H02 T2 creates F3: same school, GWP, Facilities, description containing `heating`. Wait for the search to show this issue's public title and report count; it should not expose F1/F2's private descriptions or identities.
- [ ] H03 Pick the similar issue → Add my report to this issue: a new report is added and placed under the original issue; the report count increases, the issue count does not.
- [ ] H04 In another form not yet submitted, pick the similar issue, then click My issue is different: the join selection is cancelled and submitting creates a separate issue.
- [ ] H05 Change building/category: cannot accidentally join the previously selected issue. After unticking Share as a similar open issue, or marking the issue Resolved, it no longer appears as an open similar issue that can be joined.
- [ ] H06 Open F2's separate issue → Merge duplicate issue, pick the F1 target → Merge into selected issue: the F2 report moves into the target, and the original issue shows a merge notice and a link.
- [ ] H07 Access with F2's original tracking code: still trackable, showing the merged target's processing progress; the original updates/history are kept.
- [ ] H08 Merging is allowed only between issues of the same school, same building and same department, with an unresolved target; different buildings/departments/schools should not be listed as targets.
- [ ] H09 If both source and target already have an active maintenance ticket: after merging, the active target ticket is kept, the duplicate source ticket is cancelled and recorded in history. Two unmerged Facilities issues are needed to test this branch.

Merging has no undo. Only merge records you created for acceptance, and check the IDs before picking source and target.

## 10. Internal tickets, public updates, status closed loop

- [ ] I01 TF opens the unresolved F1 issue, fills Reason for maintenance → Create internal ticket, which creates an internal ticket and a history entry. No request is sent to the school's official repair system.
- [ ] I02 When an active ticket already exists, another cannot be created; after refresh there is still only one active ticket.
- [ ] I03 Cancel ticket → fill Reason for cancellation → Keep ticket: this cancellation is abandoned and the original ticket stays active.
- [ ] I04 Cancel ticket again → fill the reason → Confirm cancellation: the ticket is cancelled and the reason is kept; while the issue is unresolved, a new ticket can be created.
- [ ] I05 TD/TE/TG process non-Facilities issues: they cannot create maintenance tickets.
- [ ] I06 Fill Public update message → Send update: the update appears on the student's tracking page, the issue status does not change; an empty message cannot be sent.
- [ ] I07 Open → Acknowledge issue: becomes Acknowledged, ticket and history stay in sync; a public message can be attached at the same time.
- [ ] I08 Acknowledged → Mark resolved: becomes Resolved, the student side shows it as resolved, the ticket is completed. The page flow does not let Open skip Acknowledged directly.
- [ ] I09 Resolved → Reopen issue: back to Open, old history kept; the active ticket is reopened in sync, a cancelled ticket cannot be revived.
- [ ] I10 Acknowledged → Reopen issue: can also go back to Open. Then complete Acknowledge → Resolve to finish the acceptance record.
- [ ] I11 For B-F1 and S-F1, the Facilities staff of each school complete "manual review → ticket → update → Acknowledge → Resolve", verifying that all three schools can close the loop.
- [ ] I12 Dining, Events and General are completed by the matching staff with "review → update → Acknowledge → Resolve", no maintenance ticket needed.

## 11. Statistics and manual weekly report

- [ ] J01 Admin/Staff → Insights: pick From / Through covering the acceptance data; dates are counted in UTC, and Through includes the selected day.
- [ ] J02 Compare Reports received, Distinct issues, Average experience, Issues now resolved for the own school and range. Merging/joining makes the report count differ from the issue count; the two are not required to be equal.
- [ ] J03 Check Reports over time, By category, Top concerns; clicking an issue in Top concerns opens the details within the authorized scope.
- [ ] J04 TA switches Category: statistics change with the category; TF can see only the Facilities scope; BA/SA statistics must not mix in Tacoma data.
- [ ] J05 Pick a date range with no feedback: an empty state is shown and the average is not faked as having data; a reversed date range should be rejected by the interface/API.
- [ ] J06 Enter content in Manual summary → Save draft: the weekly report is saved as Draft and records the statistics snapshot at that time.
- [ ] J07 Publish: becomes Published and is published to the staff workspace; the student side currently has no public weekly report page, and no email is sent.
- [ ] J08 Add/process feedback after saving the weekly report: the live statistics may change, but the saved weekly report snapshot must not be silently rewritten.
- [ ] J09 Switch to another school's account: cannot see the original school's weekly reports. Regular staff also cannot see weekly reports beyond their department.
- [ ] J10 The AI generate button is disabled, the manual summary is available; the current deployment must not trigger real model calls or incur AI costs.

## 12. Permission changes, sessions and recovery (run last)

- [ ] K01 Use T2 as the recovery test account: Account → Current password → Generate new code, save the new code; the old account recovery code becomes invalid immediately.
- [ ] K02 Wrong current password: a new code cannot be generated.
- [ ] K03 Sign out → Sign in → Forgot password: enter T2's username, a valid account recovery code and a new password; after submitting, save the newly generated recovery code.
- [ ] K04 The new password can log in, the old password cannot; a used recovery code cannot reset the password again; old sessions in other windows become invalid.
- [ ] K05 Wrong/incomplete recovery code or a new password shorter than 12 characters: fails, the account stays unchanged.
- [ ] K06 TA changes TF from Facilities to Dining: TF's old session becomes invalid and the original Facilities assignments are released; after logging in again, only Dining is visible. Change back to Facilities after the test.
- [ ] K07 TA downgrades TF to Student: after logging in again, the back-office navigation disappears and the old back-office links are inaccessible; then restore Staff following B01.
- [ ] K08 Use an expired session (24 hours by default, or test with a short local session configuration): accessing the back office requires logging in again. Do not record "did not wait for expiry yet" as passed.

Do not test a lost recovery code with the only production admin account, and do not change the admin password and then keep relying on the old local credentials file.

## 13. Isolation, security and failure flows

- [ ] L01 An incognito guest, a student, Staff of another department, and an Admin of another school each open a known unauthorized issue details link: cannot see the content or make changes.
- [ ] L02 Reports, photos, staff lists, assignments, merge targets, tickets, statistics and weekly reports of the three schools all stay isolated by campus.
- [ ] L03 Anyone with the full report tracking code can view that report; this is the designed holder-of-code access, do not share tracking codes with unrelated people.
- [ ] L04 A user description containing `<script>` / HTML: shown as text, not executed. A harmless test string is enough.
- [ ] L05 The page's network is briefly down/a request fails: an error is shown and it can be retried; if submission already shows success but the image fails, only re-add the photo.
- [ ] L06 Check login, submission, tracking, back-office details, building search and paging on a phone or in a narrow window: content is readable, buttons are clickable, and the black-and-white style is consistent.
- [ ] L07 A non-existent page shows Page not found; a non-existent report/building does not give out other people's data.
- [ ] L08 Rate limits: authentication operations about 20 per 15 minutes per IP in total, submissions about 60 per hour per IP, regular API about 300 per minute per IP. If Too many requests appears, wait for the window to recover; run heavy failure/paging stress tests locally and do not keep hitting the production site.
- [ ] L09 Refresh the page, close and reopen, log in again: submitted feedback, images, tickets and weekly reports still exist.

Low-level branches such as tampering with the API directly to raise a role, cross-school writes, faking image types, and concurrently creating duplicate tickets are covered by automated regression; the manual interface checklist does not mean every input combination is exhausted. Developers run `npm.cmd run check` in the repository to see the results, and GitHub CI also verifies native PostgreSQL.

## 14. Operations not in this version

The following are outside the current production manual-acceptance scope: NetID/school identity authentication, email/SMS notifications, a real school repair system, AI classification and AI weekly reports on the production site (production AI remains disabled; see the [root README](../../README.md) for local Phase III AI checks), deleting/editing submitted feedback from the front end, deleting images/accounts from the front end, changing the account school, managing schools/buildings from the front end, undoing a merge, and a public student weekly report page. The school is declared by the registrant and does not mean enrollment has been verified.

## 15. Recording results

Mark each item "passed / failed / not run". For a failure, attach the operation number, account code, school, time, page URL, actual result and screenshot, **never passwords or any recovery codes**. For branches that need multiple records, old feedback, timeouts or multiple devices, mark them not run when the material is missing.

The basic closed loop for passing acceptance: on all three campuses a student/guest submits successfully, authorized staff process it manually, and the student sees the progress; permissions of the four departments are correct; images and tracking are private; buildings and QR codes are correct; statistics and weekly reports can be checked; account recovery and permission revocation work.
