# Screen guide — JobTrain Reporter

Use this guide with `jobtrain-design.html` when changing a screen or its behavior. The prototype is a single-page app: `rolePages()` defines role navigation, `view()` maps screen keys to renderers, and delegated event listeners handle most interactions. Data is hard-coded in `seed` and held in memory; reload resets edits.

## Role navigation

| Role | Screens |
| --- | --- |
| Student | Today, History, Profile |
| Teacher | Dashboard, Review Queue, My Students, Profile |
| Workshop Mentor | Review Queue, My Students, Profile |
| Admin | Dashboard, Users, Majors & Classes, Workshops, Training Period, Approvals, Attendance and Reports, Logs, Profile |

Admin navigation below 1024px uses **Home · Users · Review · Menu**. Menu opens a left sidebar with all nine admin destinations. Menu stays highlighted on secondary screens; selecting a destination closes the sidebar. At desktop widths, the full sidebar remains visible.

## Screens

### Sign-in and registration

| Screen | Visible | User actions and behavior |
| --- | --- | --- |
| Login (`login`) | Email/password form, registration link, sample-role shortcuts | Toggle password visibility, submit the demo login, register, or open a sample workspace. Login routes based on email text; credentials are not authenticated. |
| Choose role (`register`) | Student and Teacher account choices | Choose a role and continue to the matching registration form. Mentors and admins are provisioned by an admin. |
| Student registration (`register-student`) | Name, email, password, class, workshop | Submit enters the Student Today demo. The form does not create or persist an account. |
| Teacher registration (`register-teacher`) | Name, email, password, class checkboxes, invite code | Select one or more classes and submit a pending request. Invite codes are not validated. |
| Pending approval (`pending-approval`) | Request pending message and contact/login actions | Return to login or use the contact link. |

### Student workspace

| Screen | Visible | User actions and behavior |
| --- | --- | --- |
| Today (`today`) | Training period, workshop, attendance state, daily report form | Check in during the active period. After check-in, submit a report up to 500 characters and attach photos/PDFs. Rejected reports show the reviewer note and can be edited/resubmitted. |
| History (`history`) | Daily records, report-status selector, selected-day detail | Filter by report status, select a day, inspect attendance/report/reviewer/attachments, preview an attachment, and edit/resubmit a rejected report. |
| Profile (`profile`) | Identity and read-only class, workshop, teacher, mentor, training period | Submit name/email or sign out. Submit only shows a toast; identity is not updated. Placement fields are read-only. |

### Teacher workspace

| Screen | Visible | User actions and behavior |
| --- | --- | --- |
| Dashboard (`dashboard`) | Review counts and up to five recent queue items | Open Review Queue or approve/reject a recent item. The demo currently shows these actions even for already-reviewed items. |
| Review Queue (`queue`) | Attendance/Reports/All tabs, student search, status and date controls, submission list, selected detail | Filter by type, student name, and status; select items and approve pending items in bulk; open a detail and approve or reject it. Rejection requires a note. Date input is displayed and stored but does not filter the list. Detail opens in a dialog on mobile and beside the list on desktop. Queue items are limited to students in the teacher’s assigned classes. |
| My Students (`students`) | Searchable list with major, class, workshop, and progress | Search by student name; filter by assigned major, class, or workshop; open a student detail. Major is derived from the student’s class. Results are limited to assigned classes. |
| Student detail (`student-detail`) | Student identity, class, workshop, mentor, attendance/report totals, recent reports | Return to My Students. Detail is read-only; recent reports are sample content. |
| Profile (`profile`) | Editable identity and assigned-class cards with student counts | Submit name/email or sign out. Submit only shows a toast; identity is not updated. Class assignments are managed by admin, not here. |

### Workshop Mentor workspace

| Screen | Visible | User actions and behavior |
| --- | --- | --- |
| Review Queue (`queue`) | Mentor-scoped submissions; date control is hidden | Filter by type, student name, and status; open details and approve/reject pending work. Rejection requires a note. The date filter is unavailable. |
| My Students (`students`) | Students placed at the mentor’s workshop | Search/filter the list and open a student detail. The demo limits results to Bengkel Maju Jaya. |
| Student detail (`student-detail`) | Student class, workshop, mentor, progress, recent reports | Return to My Students. Detail is read-only. |
| Profile (`profile`) | Editable identity fields | Submit name/email or sign out. Submit only shows a toast; identity is not updated. |

### Admin workspace

| Screen | Visible | User actions and behavior |
| --- | --- | --- |
| Dashboard (`admin-dashboard`) | Teacher-approval notice, school metrics, attendance chart, recent activity | Open Approvals or Logs. |
| Users (`users-admin`) | Searchable users table, role/status controls | Search by name/email, filter by role/status, add/edit users, generate and copy a demo reset-link value, or delete a user after confirmation. Pagination buttons are display-only. |
| Majors & Classes (`classes`) | Majors tab first; Classes tab second. Major rows show assigned classes/counts. Class rows show major, homeroom teachers, and student count. | Add/edit majors; add/edit/delete classes; assign each class to one major and multiple homeroom teachers; filter classes by major. Renaming a major updates its classes. A major with classes cannot be deleted until those classes are reassigned. Classes with students cannot be deleted. |
| Workshops (`workshops`) | Workshop address, optional mentor, student count | Add/edit/delete workshops. Leave a workshop unassigned or assign an active mentor. Workshops with students cannot be deleted. |
| Training Period (`period`) | Current period and all periods | Create/edit periods or set another period active. Delete only inactive periods without records, with confirmation. Periods with attendance/reports allow renaming but lock their dates. |
| Pending Approvals (`approvals`) | Teacher invite-code panel and pending registrations with requested classes | Generate/copy a demo invite code; approve a teacher and assign requested classes, or reject the request. Codes are not validated or saved. |
| Attendance and Reports (`attendance-reports`) | Attendance/Reports tabs, student/date/class/workshop/status filters, school-wide table or phone cards | Apply filters and pagination; open a record to see check-in/report details, reviewer notes, and private signed attachments. Admins can override status only with a required reason. Overrides are added to Logs. |
| Logs (`logs`) | Read-only activity table with expandable before/after details | Search actors; filter action, entity, and school-local date; paginate; expand before/after JSON; or export all matching entries as CSV. |
| Profile (`profile`) | Admin identity fields | Submit name/email or sign out. Submit only shows a toast; identity is not updated. |

## Main workflows

1. **Student submission:** Today → check in → submit report → teacher/mentor reviews it → student sees the result and any note in History.
2. **Teacher onboarding:** Register with class selections and invite code → admin reviews the request → approval creates the demo teacher account and assigns selected classes.
3. **Admin academic setup:** Majors & Classes → Majors tab to add/edit majors → Classes tab to assign multiple classes to each major and assign homeroom teachers. Teachers can filter My Students by majors represented in their assigned classes.
4. **Admin review:** Dashboard → review approval banner or Logs; Approvals → approve/reject teacher registration; Attendance and Reports → override a record with a reason → Logs.

## Prototype limits

- All records/actions are demo data in memory. Reload resets changes; there is no backend or real authentication.
- Login routes by email text. Profile submit controls show success toasts but do not save identity edits.
- Teacher invite codes are not validated or persisted. Reset-link generation creates a copyable demo URL only; it cannot reset a real password.
- Dashboard recent items show Approve/Reject even if already reviewed.
- In the prototype, Review Queue date, Admin Attendance and Reports filters, Logs filters, and pagination controls are presentation-only. The implementation now applies Attendance and Reports and Logs filters and pagination.
- Sample users, students, classes, majors, workshops, periods, submissions, and reports are hard-coded in `jobtrain-design.html`.
