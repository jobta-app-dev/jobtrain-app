# Implementation tracker

Use this file to track implementation progress against [the requirements](REQUIREMENTS.md). The detailed behavior remains in the requirements and screen guide; this tracker records ownership, completion gates, and evidence.

**Current focus:** T10 — Admin mobile navigation complete; real-phone/mobile-network and production acceptance remain pending.

**Last updated:** 2026-12-24

**Statuses:** `Not started` · `In progress` · `Blocked` · `Done`

Task status describes the overall task; acceptance checkboxes track partial progress within its requirements.

## Tasks

### T00 — Project foundation and documentation

- **Requirements:** Project setup
- **Depends on:** None
- **Status:** Done
- **Acceptance:** Next.js App Router, TypeScript, Tailwind, shadcn/ui, design tokens, npm lockfile, requirements, screen guide, prototype, and confirmed decisions are committed.
- **Verification:** `npm run lint` and `npm run build`.
- **Evidence:** Both passed on 2026-11-03.

### T01 — Supabase schema, access control, and storage

- **Requirements:** Sections 5–7 and 16; confirmed deactivation and date decisions
- **Depends on:** T00
- **Acceptance:**
  - [x] Supabase CLI is pinned in npm and `supabase/config.toml` defines a private attachment bucket with the required size and MIME limits.
  - [x] Section 5 tables, relationships, uniqueness and status constraints are migrated, including `profiles.deleted`.
  - [x] Section 6 RLS policies cover student, teacher, mentor, admin, pending-teacher, and deactivated-user access.
  - [x] Private attachment storage RLS permits only the owner, assigned reviewers, and admins; file limits are enforced. Signed-URL previews are tracked in T03.
  - [x] Pending-only review functions, teacher approval, atomic class/teacher saving, and audit logging are applied and verified.
  - [x] Development seed data and login accounts can be seeded repeatedly without duplicates or password changes.
- **Status:** Done
- **Verification:** Recheck hosted migrations, RLS policies and functions; verify seed counts; exercise each role's RLS scope and first-review-wins; check Supabase security/performance advisors.
- **Evidence:** Project `voejjwmjkbznurnyhcwd` is **Job Train App - Dev** in **JobTrain Org**. The three baseline migrations and migration `20261105111014` (`role_review_and_class_assignment_functions`) are applied. Inspection confirmed its admin policies add to, rather than replace, the existing role policies. `npm run verify:rls` passed for students, assigned/unassigned teachers and mentors, admin access, pending/rejected teacher restrictions, deleted-user access, storage access, rejection notes, first-review-wins, teacher approval, class saving, profile protection, and audit triggers. The verifier restored seeded profile states and removed temporary rows/storage; test audit entries were retained. Its cleanup handles response-loss cases with unique fixture identifiers, denial checks fail on unexpected query errors, and admin update checks require returned rows. `node --check`, targeted ESLint, and `git diff --check` pass. The private `report-attachments` bucket has a 5 MiB limit and JPG/PNG/PDF allowlist. Seven development Auth users are seeded and repeatability was verified. The security advisor reports leaked-password protection disabled. The performance advisor lists 14 unused indexes and 11 multiple-permissive-policy warnings after adding admin policies. Docker was not used.

- **Review follow-up (2026-11-07):** Applied migration `20261106173719_protect_record_updates_and_require_class_teachers` to hosted dev. A trigger now limits non-admin attendance/report updates to the fields allowed for the caller; admin and service access remain available. Class saving rejects null or empty teacher lists before changing assignments. Extended `verify:rls` covers student identity/date/period changes, teacher/mentor content and check-in tampering, preserved class assignments after invalid saves, normal reviews, and admin writes. All checks pass; temporary fixtures and seeded profile states were restored, with audit records retained.

### T02 — Authentication and registration

- **Requirements:** FR-1–FR-7
- **Depends on:** T01
- **Status:** Done
- **Acceptance:**
  - [x] FR-1 email/password sign-in and show/hide password control work.
  - [x] FR-2 users route to the correct role home screen.
  - [x] FR-3 students self-register with class required and workshop optional; passwords stay in Supabase Auth.
  - [x] FR-4 teachers register with one or more requested classes and an invite code.
  - [x] FR-5 invite codes are validated and consumed at registration; admin generation UI is tracked in T07/FR-27.
  - [x] FR-6 pending/rejected teachers cannot use teacher screens and see the correct approval state.
  - [x] FR-7 users can sign out from Profile.
- **Verification:** Walk through student signup/sign-in, pending teacher approval, rejected teacher access, and role routing; verify Supabase email confirmation is off as required in Section 15.
- **Evidence:** On 2026-11-06, browser smoke checks passed student signup/sign-in (class required; workshop optional), teacher registration with an invite (invite consumed and requested class stored), pending/rejected/active teacher gating, student/teacher/mentor/admin routing, sign-out, and password visibility. Fixed class/workshop option labels and Base UI link-button props discovered during the checks. Email confirmation is off in the hosted project. Temporary smoke users were created in the dev project; cleanup of their Auth rows is still pending because the connected SQL tool requires a confirmation that expires before execution.

### T03 — Student workspace

- **Requirements:** FR-8–FR-13; related business rules
- **Depends on:** T02
- **Status:** Done
- **Acceptance:**
  - [x] FR-8 Today shows active period, placement, attendance, and report.
  - [x] FR-9 check-in is once per school-local day during the active period and requires a workshop assignment.
  - [x] FR-10 reports require check-in, allow up to 500 characters, and enforce JPG/PNG/PDF, at most 3 files, and 5 MB per file.
  - [x] FR-11 rejected reports show the reviewer note and can be edited/resubmitted.
  - [x] FR-12 history filters and details show attendance, reports, reviewers, notes, attachment previews, and rejected-report resubmission.
  - [x] FR-13 students can edit their name; email and placement fields remain read-only. Self-service email changes were deferred by the user on 2026-11-07.
- **Verification:** Complete the phone-sized check-in, submit, reject, edit/resubmit, and history flows, including attachment type and size limits.
- **Evidence:** Implemented Today, once-per-school-day check-in through `check_in_today`, report create/edit/resubmit with server-side text/file validation, private uploads and 5-minute signed previews, status-filtered history and day details, and student profile identity edits with read-only placement. Added and applied `20261106040039_student_workspace_staff_names` so students can see only assigned staff/reviewer names without email access. On 2026-11-06, hosted-dev browser checks passed active/no-active period, missing-workshop, check-in state, report upload, rejection note and resubmission, history filter/detail, and placement display. Invalid type, oversized file, total attachment count, and 501-character input were rejected; the RLS verifier from T01 confirms one student's records are hidden from another. Today, History, day detail, and Profile were checked at 390px with no horizontal overflow; rejected-report resubmission was performed at that size. The check-in action itself was verified earlier at the default viewport. The workspace navigation and page hierarchy now follow the supplied prototype more closely: desktop sidebar, mobile bottom navigation, and aligned Today, History/detail, and Profile layouts. Today was visually checked at 390px and desktop width; History list/detail and Profile were checked at 390px and 1440px without horizontal overflow. A temporary attempt to assign a workshop to the no-workshop fixture for another mobile check-in was blocked by `guard_profile_update()`; the profile remains unchanged. The active training period was temporarily disabled for the empty-period check and restored; it is active again. FR-13 remains partly unverified: name editing works and placement is read-only, but Auth rejected the reserved `example.com` address used for the email-change check, so a successful change was not confirmed. `getCurrentProfile()` now calls `connection()` to keep request-specific Auth/time work out of prerendering; the affected pages no longer log the Next.js warning. ESLint, TypeScript, `git diff --check`, and `npx next build --webpack` pass. The default Turbopack build cannot bind a local port in this sandbox. Synthetic Auth users and test attendance/report/attachment data remain in hosted dev; SQL cleanup confirmation expired during the earlier cleanup attempt. Security advisor flags the authenticated-only staff-name RPC as a SECURITY DEFINER function (intentional, with an `auth.uid()` active-student guard); leaked-password protection remains disabled as a go-live follow-up.

- **Review follow-up (2026-11-07):** Reports now send text and attachment count through the save action, upload file bytes directly from the browser to the private bucket, and register metadata through a Server Action. Storage enforces size, type, ownership, and count. A zero-row report update returns a conflict message instead of success and refreshes the affected pages. `npm run verify:student` passes the simulated concurrent-review case, valid and invalid file limits, metadata-only action calls, and failed-upload cleanup. Hosted RLS verification accepted three 5 MiB PDFs, blocked a fourth file, and confirmed size/type enforcement independently of the UI. A browser submission with a 2 MiB PDF succeeded; its temporary report, attendance, and file were removed afterward. Lint, TypeScript, `git diff --check`, and the production webpack build pass. FR-13 remains unverified as recorded above.

- **Layout alignment (2026-11-07; FR-1–FR-13, Sections 8 and 14):** Retained the existing shadcn primitives and matched the prototype's layout: 248px desktop sidebar, inset mobile brand/role header and bottom navigation, compact Today placement card and two-column steps from tablet width, bordered History rows and one combined detail card, attachment icon/name/View rows, and identity/placement fields followed by Save in Profile. Authentication now has a horizontal brand, role selection with Continue, a role chip, and Back/Create account actions. History uses the existing shadcn Select, preserves its filter when selecting a record and returning, and handles an empty result. Browser checks passed at 390px and desktop widths (1280/1440px) without horizontal overflow; production Profile showed all six placement fields disabled and Save after them. Student/teacher selection, Continue/Back, and the login password toggle were checked without creating users or editing hosted data. Replaced the Turbopack-only Tailwind loader with the official PostCSS plugin because the prior webpack fallback emitted unprocessed Tailwind CSS. The production webpack build, compiled-CSS self-check (`verify:styles`), report regression checks, lint, TypeScript, and diff checks pass. The production preview rendered styled pages after client navigation. The default Turbopack build encountered the environment's process/port restriction before this integration change; it has not been reverified after the change. FR-13 remains open.

- **Completion (2026-11-07):** The user explicitly deferred self-service email changes. FR-13 now covers editable name and read-only email/placement, with the decision recorded in the requirements and decisions log. Browser verification saved a temporary name, confirmed read-only email and six disabled placement fields, and restored the original test name. The profile action ignores forged email/target IDs, rejects deactivated profiles, and updates only the authenticated student's name; regression assertions pass. Lint, TypeScript through the production webpack build, compiled CSS verification, and the prior FR-8–FR-12 workflow/RLS evidence satisfy T03. No privileged email-update exception was introduced.

### T04 — Teacher workspace

- **Requirements:** FR-14–FR-18
- **Depends on:** T03
- **Status:** Done
- **Acceptance:**
  - [x] FR-14 dashboard shows review counts and recent items with actions only for pending work.
  - [x] FR-15 queue tabs, search, status/date filters, bulk approval, and rejection notes work.
  - [x] FR-16 teachers can access only students in their assigned classes.
  - [x] FR-17 My Students search/filters and read-only student details work.
  - [x] FR-18 teachers can edit their name; email is read-only and class assignments remain admin-managed.
- **Verification:** Check assigned-class boundaries, queue filters, pending-only actions, rejection notes, bulk skips, and competing review decisions.
- **Implementation checkpoints:**
  - [x] Shared teacher navigation, dashboard counts, and up to five recent queue records.
  - [x] Filtered review queue, mobile Dialog/desktop Card, rejection notes, conflict handling, and bulk approval with skip counts.
  - [x] Assigned-student list/detail, profile name edits, and acceptance/security checks.
- **Evidence (2026-11-07):** Implemented the shared navigation, dashboard, paginated queue, student list/detail, and name-only teacher profile using shadcn and the prototype layout. Applied migration `20261106191623_teacher_workspace_read_models` with `security_invoker` views for queue/totals and a guarded, names-only staff lookup; regenerated database types. Existing pending-only RPCs handle review writes. `npm run verify:rls` passed for students, both assigned teachers, assigned/unassigned mentors, admin, pending/rejected teachers, and deleted accounts, including the new views, staff-name scope, storage, protected fields, decisions, and audits. The verifier restored seeded states and removed its fixtures. `npm run verify:teacher` passes strict keys/dates/filters, pagination recovery from PostgREST 416, unmatched search, required notes, unavailable items, competing decisions, and bulk deduplication/skips/failures. `verify:student` also passes student/teacher name-edit boundaries and report/upload regressions.
- **Browser acceptance:** Production preview checked at 1280px and 390px. Verified dashboard counts/up-to-five items; queue tabs, student search, status/calendar filters and two-page results; saved rejection notes; signed-image preview; pending-only controls; mobile detail Dialog and nested rejection Dialog; phone approval; and the exact competing-review message naming the assigned mentor. Bulk approval reported `1 approved; 1 skipped (already reviewed)` after the mentor decided one selected item. Verified student search and major/class/workshop choices, empty results, read-only placement/mentor/totals/recent reports, and 404 for another class’s student. Teacher name saved and was restored; email stays read-only and assigned classes show student counts with no editing controls. Student profile/navigation regression passed after sharing components. No body overflow at either tested width. Added loading skeletons and retry error states for the teacher workspace and Profile. Final out-of-range-page recovery and empty states were checked after rebuilding. All 31 temporary browser attendance/report rows, attachment metadata and the test image were removed; the original teacher name was confirmed restored. Audit history was retained.
- **Final checks:** Lint, production TypeScript/webpack build, `verify:styles`, `verify:teacher`, `verify:student`, and `git diff --check` pass. Security advisors show the same two existing findings (guarded student staff-name RPC and leaked-password protection); the new reviewer lookup adds no exposed SECURITY DEFINER finding. Performance advisors show 11 existing multiple-policy warnings and four unused indexes. The sandbox still requires the webpack build fallback; no production deploy or commit was made.

- **Review follow-up (2026-11-07; FR-15):** Removed automatic detail-closing navigation after single/bulk reviews. Completion refreshes the current route; explicit Dialog dismissal remains available. Added delayed-response assertions running the actual client handlers for successful single/bulk reviews and conflicting decisions across unchanged context, another page, new search/status/date filters, pagination, and another selected item. The regression failed before the fix and all 15 cases now pass; explicit close also passes. `verify:teacher`, lint, production TypeScript/webpack build, and `git diff --check` pass. This changes only client completion behavior; no database/RLS changes or hosted mutations were made. Live browser timing was not rerun.

- **Commit checkpoint (2026-11-07):** Desktop/390px design validation passed against the prototype (sidebar/split detail and mobile Dialog; no overflow). Focused subagent re-review confirmed the navigation fix and found no new issue. Teacher/student regression checks, lint and production build pass. Intended local commit: `feat: complete teacher workspace and profile editing`.

### T05 — Workshop mentor workspace

- **Requirements:** FR-19–FR-21
- **Depends on:** T03
- **Status:** Done
- **Acceptance:**
  - [x] FR-19 mentor review queue is limited to the mentor’s workshop and has no date filter.
  - [x] FR-20 My Students and read-only student details are limited to the mentor’s workshop.
  - [x] FR-21 mentors can edit their name; email is read-only.
- **Verification:** Confirm that a mentor cannot view or review students assigned to another workshop.
- **Evidence (2026-11-11):** Shared the teacher review queue and student list/detail with mentor-specific routes, navigation, and profile. Mentor server reads require an active mentor profile, remove date filters before querying, and remain subject to workshop-scoped RLS; review actions derive the signed-in reviewer role. Mentor names are editable while email and teacher-only class assignments remain read-only/hidden. `npm run verify:rls` passed assigned and unassigned mentor checks for profiles, attendance, reports, queue/totals views, storage, and review functions; fixtures and seeded states were restored. `npm run verify:teacher` covers mentor date stripping, active-role gating, and route-preserving review completion; `npm run verify:student` covers mentor name-only profile updates. Lint, TypeScript, and `npx next build --webpack` pass. Subagent security and UI reviews found no actionable findings. The shared queue was visually checked at 1280px and 390px; the phone detail Dialog matches the prototype layout and has no visible overflow. The browser’s existing teacher session correctly redirected protected mentor URLs, so a separate authenticated mentor browser pass was not run.
- **Commit:** `feat: add workshop mentor workspace`.

### T06 — Admin dashboard and profile

- **Requirements:** FR-22, FR-30
- **Depends on:** T02
- **Status:** Done
- **Acceptance:**
  - [x] FR-22 dashboard shows pending teacher approvals, school metrics, attendance chart, and recent activity.
  - [x] FR-30 admins can edit their name; email is read-only.
- **Verification:** Compare displayed metrics with the underlying records and save profile changes.
- **Evidence (2026-11-11):** Added an admin-only dashboard with active/nondeleted student and workshop counts, pending teacher/review totals, a 14-day school-date attendance chart, and the five latest audit summaries. Attendance rates include only active, nondeleted students. Admins can update their own name; email remains read-only. `verify:admin` passed aggregate/count tests including deleted students, empty schools, and pagination beyond 1,000 rows. Extended `verify:rls` passed the hosted admin self-name update and all student/teacher/mentor/admin, storage, review and profile-boundary checks; it restored the admin name, seeded profile states and temporary fixtures, retaining audit history. `verify:student`, `verify:teacher`, lint, TypeScript, `verify:styles`, `git diff --check`, and `npx next build --webpack` pass. UI/security subagent reviews found no remaining source issues; the UI review confirmed phone and desktop breakpoints against the prototype. The protected dashboard redirected the unsigned local preview to sign-in, so authenticated admin rendering was not visually checked in the browser.
- **Commit:** `a0f099e feat: add admin dashboard and profile`.

### T07 — Admin users and teacher approvals

- **Requirements:** FR-23, FR-27; confirmed deactivation decision
- **Depends on:** T02, T06
- **Status:** Done
- **Acceptance:**
  - [x] FR-23 user search/filters, add/edit, confirmed deactivation, and admin-generated reset links work.
  - [x] FR-27 invite generation and teacher approve/reject work; approval assigns requested classes.
  - [x] Deactivation sets `profiles.deleted = true`, blocks app access, and retains records.
- **Verification:** Exercise each user lifecycle and approval path; confirm reset links are admin-only and never stored in audit data.
- **Evidence (2026-11-11):** Implemented the approvals and user-management screens, admin-only routes, account lifecycle, and recovery-link flow. Migration `20261111065205_atomic_admin_user_provisioning` is applied to Job Train App - Dev. Atomic Auth-trigger provisioning uses a five-minute service-only marker; the API clears the marker from Auth metadata before success. `verify:admin-api` passed creation for all four roles, correct placement, admin-only access, profile/email edits, one-time recovery, token-free audit data, and deactivation. `verify:rls` passed after migration for student, assigned/unassigned teacher and mentor, and admin data/storage boundaries; pending/rejected teacher gates; invite generation/denial; teacher approval/rejection; and audit events. Both verifiers cleaned up temporary users/records and restored seeded profile states; audit entries were retained. `verify:admin-users`, lint, TypeScript, webpack production build, compiled styles, and diff checks pass. Security subagent review found no remaining issue. The UI source/layout review findings were fixed and the authenticated Users screen returned expected content in the API browser check; a screenshot of the authenticated screen was not captured.

### T08 — Admin academic setup

- **Requirements:** FR-23a–FR-26
- **Depends on:** T01, T02
- **Status:** Done
- **Acceptance:**
  - [x] FR-23a majors can be managed; majors with classes cannot be deleted.
  - [x] FR-24 classes belong to one major and support multiple homeroom teachers; classes with students cannot be deleted.
  - [x] FR-25 workshops support address and optional mentor assignment; workshops with students cannot be deleted.
  - [x] FR-26 training periods can be created/edited, unused inactive periods can be deleted, recorded dates are locked, and only one period can be active.
- **Verification:** Check class/major grouping, teacher assignments, workshop role scope and mentor sync, student deletion guards, and active-period switching.
- **Implementation checkpoints:**
  - [x] Majors & Classes tabs with major/class CRUD, class filtering, student counts, multiple homeroom teachers, and database-backed delete guards.
  - [x] Workshops with address, optional mentor selection, student counts, and database-backed delete guards.
  - [x] Training periods with create/list and a transactional, admin-only active-period switch.
  - [x] After each slice: role checks, phone/desktop design validation, subagent review, and a scoped commit.
- **Evidence (T08a, 2026-11-11):** Added the admin Majors & Classes screen with major/class CRUD, major filtering, class student counts, multi-teacher assignments through the existing atomic RPC, active-teacher selection, and delete guards backed by server checks and foreign keys. Hosted admin UI smoke checks created and renamed a temporary major, created a class with two teachers, verified filtering, blocked deletion of a major that still had a class and a class with students, then removed the temporary class/major; audit entries were retained. `npm run verify:rls` passed, including admin class saving, invalid/empty teacher rejection, assignment replacement, teacher denial, pending/rejected access limits, and auditing; fixtures were cleaned and seeded states restored. Desktop and 390px layouts were checked against the prototype; the mobile page had no horizontal overflow. Subagent security/UI review findings about inactive assigned teachers, stale major filters, and delayed sheet-close state were fixed and re-reviewed with no remaining findings. Lint, TypeScript, `npx next build --webpack`, `verify:styles`, and `git diff --check` pass.
- **Evidence (T08b, 2026-11-11):** Added the responsive Workshops admin screen with create/edit/delete, addresses, optional mentor assignment, student counts, and student deletion guards. Applied the mentor-detach-before-delete migration to Job Train App - Dev. `npm run verify:workshops` passed admin writes, teacher/student/mentor write denials, reads, optional mentor creation, sync on assignment, edits retaining an inactive mentor, detach on empty workshop deletion, and the student foreign-key delete guard. `npm run verify:rls` passed after migration. Browser smoke created an unassigned workshop, assigned a mentor, edited its address, deleted it, and verified the confirmation action is disabled for the seeded workshop with students; temporary data was removed and audit entries retained. Desktop and 390px layouts were checked against the prototype. Subagent security/UI reviews found no remaining issues after fixes. Lint, TypeScript, `npx next build --webpack`, `verify:styles`, and `git diff --check` pass.
- **Evidence (T08c, 2026-11-11):** Added responsive training-period create/list management and a transactional admin-only activation RPC. Migration `20261111081824_activate_training_period` is applied to Job Train App - Dev. `npm run verify:training-periods` passed admin create/activation, non-admin denial, exactly-one-active switching, audit actor, and restoration. Browser checks created and activated a temporary period, restored the seeded period, then removed the temporary row; mobile 390px and desktop 1280px views match the prototype with no horizontal overflow. Security and UI subagent reviews found no actionable issues. Added `connection()` so request-specific dates are not prerendered. Lint, TypeScript, `npx next build --webpack`, `verify:styles`, and `git diff --check` pass.

### T09 — Admin review, logs, and audit trail

- **Requirements:** FR-28, FR-29, FR-31
- **Depends on:** T04–T08
- **Status:** Done
- **Acceptance:**
  - [x] FR-28 admins can filter school-wide submissions and override status with a reason.
  - [x] FR-29 logs support search/filter/pagination, before/after details, and CSV export.
  - [x] FR-31 important actions create audit entries with actor, action, target, timestamp, and before/after values.
- **Verification:** Override a record, inspect the corresponding audit entry, exercise filters/pagination, and compare exported CSV contents.
- **Implementation checkpoints:**
  - [x] T09a Attendance and Reports: school-wide filters, details, and reason-required status overrides.
  - [x] T09b Logs: search, filters, pagination, before/after details, and CSV export.
  - [x] T09c Audit coverage and role checks: important action entries, admin access, and non-admin denial.
- **Evidence (T09a, 2026-11-11):** Added school-wide Attendance and Reports tabs with student, date, class, workshop, and status filters, 25-row pagination, record detail dialogs, reviewer notes, signed private attachment previews, and admin status overrides that require a reason. Three migrations add an admin-only `SECURITY INVOKER` filter RPC with an empty search path; the function applies RLS, filters and sorts in Postgres, and avoids large student-ID URLs. `npm run verify:admin-reviews` passed admin filtering/pagination, teacher/student/mentor denial, reason validation, override actor/status/note, and before/after audit checks; fixtures were removed. Browser checks passed Clear with draft and applied filters, back/forward filter restoration, Attendance and Reports results, report details/attachment, and desktop/phone layouts. Security and UI subagent reviews found no remaining issues. Lint, TypeScript, `npx next build --webpack`, `verify:styles`, and `git diff --check` pass.

- **Evidence (T09b, 2026-11-13):** Added admin Logs with actor search, action/entity/school-date filters, 25-row pagination, expandable before/after JSON, and filtered CSV export. Session clients preserve admin-only RLS. CSV streams in timestamp/ID batches and escapes spreadsheet formulas. `verify:admin-logs` passed hosted admin filters/pagination and teacher/student/mentor denial; a 1,001-row export regression passed. Downloaded CSV contained exactly the 35 matching database rows, with matching actor/entity and no duplicates. Production browser checks passed draft Clear, filter submission, details, dropdown labels, and prototype layout at 390px and 1440px. Security/UI subagent findings were fixed and re-reviewed clean. Lint, TypeScript/webpack production build, compiled styles, and diff checks passed. Exports are a live traversal; transactions committing during a download are not guaranteed inclusion.

- **Evidence (T09c, 2026-11-13):** Strengthened hosted verifiers to require current-run timestamps and exact before/after values for reviewer rejection, teacher approval, class rename, user deactivation, and workshop create/edit/delete. Production API checks verify actor-attributed admin create/edit/deactivate entries and reset-token secrecy. RLS, workshop, and admin API runs passed and restored seeded states/removed fixtures; audit entries remain. T09b covers admin log reads and teacher/student/mentor denial. Security subagent findings about stale audit history, incomplete class snapshots, and the production route were fixed and re-reviewed clean. Lint, syntax, and diff checks passed. This slice changes verification only; the T09b design validation remains applicable.

### T10 — Cross-cutting quality and go-live readiness

- **Requirements:** Sections 7–8 and 15; all confirmed project decisions
- **Depends on:** T01–T09
- **Status:** In progress
- **Acceptance:**
  - [x] Business Rules 1–7 are covered by the relevant feature tasks.
  - [ ] NFR 1–5 are verified: phone usability, normal-connection performance, password handling, RLS enforcement, and `Asia/Jakarta` display/date rules with UTC timestamps.
  - [ ] Every item in Section 15, Before Going Live, is complete.
- **Verification:** Complete the role-by-role security checks and the go-live checklist on a phone-sized viewport and a normal mobile connection.
- **Evidence (2026-11-13):** T01–T09 cover the business rules: required rejection notes; active-period/date check-in gating; JPG/PNG/PDF size/count limits; class/workshop deletion guards; atomic teacher approval; and atomic class-teacher replacement. Current hosted RLS verification passed for students, assigned/unassigned reviewers, admin, pending/rejected teachers, deleted accounts, storage, and audit snapshots. Student, teacher, dashboard, and user-management regression scripts passed. Final TypeScript/webpack production build, compiled styles, lint, and diff checks passed. T09b has desktop/390px browser evidence and the filtered CSV matches its database count. Earlier feature-task evidence records the remaining screens' responsive checks.
- **Quality fix (2026-11-13):** Added a shared `connection()` boundary before server Supabase client initialization to prevent Auth/date work during prerendering. Subagent review found no issue. Final production build and compiled styles passed; authenticated Dashboard, Classes, Workshops, Approvals, and Logs returned expected content without the prior unstable-time warnings. UI layout is unchanged from the feature validations.
- **Admin UI feedback (2026-11-14; FR-23/23a/24/25/26/30):** Removed visible Edit labels from major/class/workshop desktop row actions while retaining accessible names. Users uses a constrained grid, fixed table columns, wrapping identity/placement/status fields, and compact accessible actions; browser measurements found no page or section horizontal scrolling at 1440px, 1024px, and 768px. Phone cards fit at 390px. Profile loading now reserves the 248px desktop sidebar and matches the main content width and two-column identity fields; the desktop fallback was captured visually. Added period edit sheets, protected Delete controls and confirmation; browser checked save with unchanged values, recorded-date disabling, unused-period editable dates, delete confirmation/cancel, and desktop/390px layouts. Two hosted migrations protect period history and lock eligibility during check-in. `verify:training-periods` passed admin editing/deletion, non-admin denial, active deletion protection, separate attendance/report history guards, renaming, activation/restoration, and fixture cleanup. Security and UI subagent findings were fixed and re-reviewed clean. Final lint, TypeScript/webpack build, compiled styles, and diff checks passed. Full hosted RLS passed after the migrations and restored fixtures/states. No new security-advisor finding; the two existing release follow-ups remain.
- **Users action consistency (2026-11-14; FR-23):** Edit, deactivate, and reactivate now share the outlined 36px icon-button style. Desktop browser measurement and screenshot confirmed matching dimensions/borders. Subagent review found no issue; lint and production TypeScript/webpack build passed. Styling only; account behavior and permissions are unchanged.
- **Users Edit icon (2026-11-14; FR-23):** Replaced the person icon with Pencil, preserving the outlined 36px button, accessible label, and edit handler. Desktop browser validation, subagent review, targeted ESLint, TypeScript, and diff checks passed.
- **Mobile response-loss hardening (2026-11-14; FR-9/13/18/21/30, Section 13, NFR 1–3):** Fixed rejected Server Action responses in password reset, check-in, and shared Profile forms. Guidance explicitly asks users to check the result before retrying, since a write may have committed. Password actions validate runtime input type before accessing length. `verify:forms` executes the real transformed handlers with rejected/successful responses and malformed inputs; it and `verify:student` pass. Subagent re-review found no remaining issue. Lint, TypeScript/webpack build, compiled styles, and diff checks pass. Recovery form and invalid-link screen fit at 390px without horizontal overflow; browser verification did not submit a password.
- **Local performance baseline (2026-11-14):** Three authenticated production-preview full-response samples per route, using the hosted development database: Dashboard 1541/749/739ms (61,437 HTML bytes), Users 2348/1937/1552ms (142,457 bytes), Attendance/Reports 1151/1111/1111ms (54,980 bytes), Logs 705/731/683ms (121,624 bytes). These measure complete HTML receipt on the Mac/local network, not client rendering, mobile throttling, Core Web Vitals, or production performance. No mobile-network acceptance claim is made.
- **Acceptance boundary (2026-11-14):** User explicitly chose to leave real-phone acceptance pending. Browser capabilities provide viewport emulation but no network throttling. Device/network acceptance and production deployment remain unchecked.
- **Admin presentation refinement (2026-11-15; FR-22/23/30 and shared FR-13/18/21):** Approval banner uses zero outer vertical padding and 12px inner padding, measuring 64px at 768px/1440px and wrapping normally on phones. Users badges now read “Mentor” in desktop rows, mobile cards, and the edit panel. Shared Profile fields align at the top, with matching input top positions at 768px and 1440px and helper text below Email. Browser checks passed Dashboard, Users, and Profile at 320px, 390px, 768px, and 1440px without page overflow; edit-panel label was confirmed. Subagent review found no actionable issue. Lint, TypeScript/webpack production build, compiled styles, and diff checks passed. Presentation only; no account writes or schema changes were made.
- **Admin mobile navigation (2026-11-15; FR-22–30, NFR phone usability):** Replaced seven bottom items with Home, Users, Review, and Menu below 1024px. The left shadcn Sheet reuses all nine desktop destinations, highlights the active page, scrolls on short screens, closes on link selection (including current page), and unmounts on route/breakpoint changes. Browser checks passed at 320px, 390px, 768px, 1024px, and 1440px with no page overflow; mobile buttons measure 74×48px even at 320px, and 96px content padding clears the 65px bar. Verified all sidebar destinations/primary routes, secondary-page Menu highlighting, same-page closure, Escape/focus return, Tab focus trap, outside dismissal, back/forward routing, short-screen Profile reachability, and removal of overlay/scroll lock across 1024px. Sidebar width is 288px at 320px and 320px at 390px. Subagent review found no issue. Lint, TypeScript, production build, compiled styles, and diff checks passed. No account or database writes were performed during UI verification.
- **Role QA bug fixes (2026-12-23; FR-1/3/4/7/29):** Fixed `/login` retaining the previous email and staying disabled on `"Signing in…"` after client-side navigation and sign-out by moving `LoginForm` submission into `useTransition` with `formElement.reset()` on success (plus the same preventive fix in `RegistrationForm`) and calling `revalidatePath("/", "layout")` in `signOut()`. Added `nativeButton={false}` to the `Export CSV` and `Clear` anchor buttons in `AdminLogs` to clear the two Base UI console/a11y errors on `/admin/logs`. Verified with `npm run lint`, `verify:forms`, `verify:student`, `verify:teacher`, `npx next build --webpack` (succeeded after the Next.js 16.4.4 security upgrade reminder), `verify:styles`, and `git diff --check`. Live browser verification confirmed Student sign-in → client-side sidebar navigation → `Log out` returns a clean, empty, enabled `/login` form that signs in directly as Admin without reload, `/admin/logs` logs 0 console errors with working CSV export (`HTTP 200`) and `Apply`/`Clear` filters, and Admin sign-out returns a clean `/login` form.
- **Next.js security upgrade (2026-12-24):** Upgraded pinned `next` and `eslint-config-next` from `16.4.4` to `16.5.3` to resolve the published Next.js security advisories (same-major update, no codemods). `npm audit --omit=dev` reports `0` vulnerabilities. `npm run lint`, `verify:forms`, `verify:student`, `verify:teacher`, `npx next build --webpack` (no security warning, TypeScript passed, 31/31 pages), `verify:styles`, and `git diff --check` all pass.
- **Remaining acceptance:** Normal mobile-network performance and a complete real-phone walkthrough (including password reset) have not been verified. Production hosting/environment configuration and post-deployment checks remain outside the authorized scope, per the 2026-11-07 decision; no deployment or push was performed. Existing Supabase advisor follow-ups recorded in T01/T03 remain release-review items. T10 stays In progress until these acceptance checks are complete.

## Checkpoints

- **Foundation:** T00–T02 complete; project setup, database access rules, and authentication are in place.
- **Core workflows:** T03 student, T04 teacher, and T05 workshop mentor workspaces are complete.
- **Admin:** T06–T09 are complete.
- **Release readiness:** T10 is In progress; real-device/network and production checks remain.
