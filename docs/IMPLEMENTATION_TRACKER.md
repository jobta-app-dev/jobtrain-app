# Implementation tracker

Use this file to track implementation progress against [the requirements](JobTrain%20Reporter%20App%20Requirements.md). The detailed behavior remains in the requirements and screen guide; this tracker records ownership, completion gates, and evidence.

**Current focus:** None. Project foundation and documentation are complete; next task is T01.

**Last updated:** 2026-11-03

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

- **Requirements:** Sections 5–7; confirmed deactivation and date decisions
- **Depends on:** T00
- **Status:** Not started
- **Acceptance:**
  - [ ] Section 5 tables, relationships, uniqueness and status constraints are migrated, including `profiles.deleted`.
  - [ ] Section 6 RLS policies enforce student, teacher, mentor, admin, pending-teacher, and deactivated-user access.
  - [ ] Private attachment storage permits only the owner, assigned reviewers, and admins, using signed URLs.
  - [ ] Required transactional functions, audit hooks, and generated TypeScript types are in place.
- **Verification:** Apply migrations cleanly; exercise the role access matrix, first-review-wins behavior, deactivated-user access, and attachment permissions.
- **Evidence:** Not run.

### T02 — Authentication and registration

- **Requirements:** FR-1–FR-7
- **Depends on:** T01
- **Status:** Not started
- **Acceptance:**
  - [ ] FR-1 email/password sign-in and show/hide password control work.
  - [ ] FR-2 users route to the correct role home screen.
  - [ ] FR-3 students self-register with class required and workshop optional; passwords stay in Supabase Auth.
  - [ ] FR-4 teachers register with one or more requested classes and an invite code.
  - [ ] FR-5 admin-generated teacher invite codes are validated and stored.
  - [ ] FR-6 pending/rejected teachers cannot use teacher screens and see the correct approval state.
  - [ ] FR-7 users can sign out from Profile.
- **Verification:** Walk through student signup/sign-in, pending teacher approval, rejected teacher access, and role routing.
- **Evidence:** Not run.

### T03 — Student workspace

- **Requirements:** FR-8–FR-13; related business rules
- **Depends on:** T02
- **Status:** Not started
- **Acceptance:**
  - [ ] FR-8 Today shows active period, placement, attendance, and report.
  - [ ] FR-9 check-in is once per school-local day during the active period and requires a workshop assignment.
  - [ ] FR-10 reports require check-in, allow up to 500 characters, and enforce JPG/PNG/PDF, at most 3 files, and 5 MB per file.
  - [ ] FR-11 rejected reports show the reviewer note and can be edited/resubmitted.
  - [ ] FR-12 history filters and details show attendance, reports, reviewers, notes, attachment previews, and rejected-report resubmission.
  - [ ] FR-13 students can edit name/email; placement fields remain read-only.
- **Verification:** Complete the phone-sized check-in, submit, reject, edit/resubmit, and history flows, including attachment type and size limits.
- **Evidence:** Not run.

### T04 — Teacher workspace

- **Requirements:** FR-14–FR-18
- **Depends on:** T03
- **Status:** Not started
- **Acceptance:**
  - [ ] FR-14 dashboard shows review counts and recent items with actions only for pending work.
  - [ ] FR-15 queue tabs, search, status/date filters, bulk approval, and rejection notes work.
  - [ ] FR-16 teachers can access only students in their assigned classes.
  - [ ] FR-17 My Students search/filters and read-only student details work.
  - [ ] FR-18 teachers can edit identity fields; class assignments remain admin-managed.
- **Verification:** Check assigned-class boundaries, queue filters, pending-only actions, rejection notes, bulk skips, and competing review decisions.
- **Evidence:** Not run.

### T05 — Workshop mentor workspace

- **Requirements:** FR-19–FR-21
- **Depends on:** T03
- **Status:** Not started
- **Acceptance:**
  - [ ] FR-19 mentor review queue is limited to the mentor’s workshop and has no date filter.
  - [ ] FR-20 My Students and read-only student details are limited to the mentor’s workshop.
  - [ ] FR-21 mentors can edit identity fields.
- **Verification:** Confirm that a mentor cannot view or review students assigned to another workshop.
- **Evidence:** Not run.

### T06 — Admin dashboard and profile

- **Requirements:** FR-22, FR-30
- **Depends on:** T02
- **Status:** Not started
- **Acceptance:**
  - [ ] FR-22 dashboard shows pending teacher approvals, school metrics, attendance chart, and recent activity.
  - [ ] FR-30 admins can edit identity fields.
- **Verification:** Compare displayed metrics with the underlying records and save profile changes.
- **Evidence:** Not run.

### T07 — Admin users and teacher approvals

- **Requirements:** FR-23, FR-27; confirmed deactivation decision
- **Depends on:** T02, T06
- **Status:** Not started
- **Acceptance:**
  - [ ] FR-23 user search/filters, add/edit, confirmed deactivation, and admin-generated reset links work.
  - [ ] FR-27 invite generation and teacher approve/reject work; approval assigns requested classes.
  - [ ] Deactivation sets `profiles.deleted = true`, blocks app access, and retains records.
- **Verification:** Exercise each user lifecycle and approval path; confirm reset links are admin-only and never stored in audit data.
- **Evidence:** Not run.

### T08 — Admin academic setup

- **Requirements:** FR-23a–FR-26
- **Depends on:** T01, T02
- **Status:** Not started
- **Acceptance:**
  - [ ] FR-23a majors can be managed; majors with classes cannot be deleted.
  - [ ] FR-24 classes belong to one major and support multiple homeroom teachers; classes with students cannot be deleted.
  - [ ] FR-25 workshops support address/mentor assignment; workshops with students cannot be deleted.
  - [ ] FR-26 training periods can be created and only one can be active.
- **Verification:** Check class/major grouping, teacher assignments, student deletion guards, and active-period switching.
- **Evidence:** Not run.

### T09 — Admin review, logs, and audit trail

- **Requirements:** FR-28, FR-29, FR-31
- **Depends on:** T04–T08
- **Status:** Not started
- **Acceptance:**
  - [ ] FR-28 admins can filter school-wide submissions and override status with a reason.
  - [ ] FR-29 logs support search/filter/pagination, before/after details, and CSV export.
  - [ ] FR-31 important actions create audit entries with actor, action, target, timestamp, and before/after values.
- **Verification:** Override a record, inspect the corresponding audit entry, exercise filters/pagination, and compare exported CSV contents.
- **Evidence:** Not run.

### T10 — Cross-cutting quality and go-live readiness

- **Requirements:** Sections 7–8 and 15; all confirmed project decisions
- **Depends on:** T01–T09
- **Status:** Not started
- **Acceptance:**
  - [ ] Business Rules 1–7 are covered by the relevant feature tasks.
  - [ ] NFR 1–5 are verified: phone usability, normal-connection performance, password handling, RLS enforcement, and `Asia/Jakarta` display/date rules with UTC timestamps.
  - [ ] Every item in Section 15, Before Going Live, is complete.
- **Verification:** Complete the role-by-role security checks and the go-live checklist on a phone-sized viewport and a normal mobile connection.
- **Evidence:** Not run.

## Checkpoints

- **Foundation:** T01–T02 complete; schema, access rules, and account flows are ready.
- **Core workflows:** T03–T05 complete; students, teachers, and mentors can complete their flows.
- **Admin and launch:** T06–T10 complete; administration, audit, cross-cutting requirements, and go-live checks are complete.
