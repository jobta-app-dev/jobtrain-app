# Confirmed project decisions

These decisions supplement the requirements document. They record choices confirmed for this project and take precedence where the base requirements are less specific or conflict with them.

- **First release:** Include all functional requirements FR-1 through FR-31.
- **Student registration:** Students can self-register. Class is required; workshop is optional. Students without an assigned workshop cannot check in or submit reports until one is assigned.
- **User deactivation:** Deactivate users by setting `profiles.deleted` to `true`. Deactivated users cannot access the app; their reports, attendance, and audit history remain.
- **Date handling:** Store timestamps in UTC. Use `Asia/Jakarta` for school-local calendar rules and displayed dates/times.
- **Database development:** Prefer a hosted development Supabase project over Docker-based local services.
- **Design source:** `jobtrain-design.html` is the prototype; `SCREEN_GUIDE_V2.md` describes its screens and behavior.
- **Workshop mentors:** Workshop mentor assignment is optional. Admins may save a workshop as unassigned and assign an active mentor later. This resolves FR-25 in favor of the existing nullable schema and the prototype’s “No mentor” state.

- **2026-11-07 — Profile email changes deferred:** The user chose “skip mail changes” after confirming that Supabase requires verification for existing-user email changes. Student, teacher, mentor, and admin self-service profiles edit names and display email read-only. No exception to the admin-only service-key rule is needed. FR-13, FR-18, FR-21, and FR-30 reflect this scope change.

- **2026-11-07 — Completion workflow:** Finish all implementation and hosted-development verification, with design validation, subagent review, fixes, tracker evidence, and a clear local commit per completed slice. Continue sequentially without routine confirmation. Public deployment and Git pushes are excluded. Self-service email changes remain deferred.
- **2026-11-11 — Workshop mentor assignment:** The user confirmed that workshops may have no mentor. The Workshops screen will offer an unassigned state and allow later assignment; student and mentor placement remains governed by the existing RLS and mentor-sync trigger.

- **2026-11-14 — Period history protection:** Admins can edit and delete training periods. Deletion is blocked while active or referenced by attendance/reports. Dates are locked once records exist; names remain editable. Confirmed by the user during admin UI review.

- **2026-11-14 — Real-phone acceptance pending:** The user chose not to participate in physical-phone testing during T10. Keep that acceptance item open; viewport emulation and local performance samples do not replace it.

- **2026-11-15 — Admin mobile navigation:** Use four bottom items: Home, Users, Review, and Menu. Menu opens a left sidebar with all nine admin destinations below 1024px. Desktop and other roles retain their existing navigation.
