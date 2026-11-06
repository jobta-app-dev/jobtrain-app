# Confirmed project decisions

These decisions supplement the requirements document. They record choices confirmed for this project and take precedence where the base requirements are less specific or conflict with them.

- **First release:** Include all functional requirements FR-1 through FR-31.
- **Student registration:** Students can self-register. Class is required; workshop is optional. Students without an assigned workshop cannot check in or submit reports until one is assigned.
- **User deactivation:** Deactivate users by setting `profiles.deleted` to `true`. Deactivated users cannot access the app; their reports, attendance, and audit history remain.
- **Date handling:** Store timestamps in UTC. Use `Asia/Jakarta` for school-local calendar rules and displayed dates/times.
- **Database development:** Prefer a hosted development Supabase project over Docker-based local services.
- **Design source:** `jobtrain-design.html` is the prototype; `SCREEN_GUIDE_V2.md` describes its screens and behavior.
