-- Keep privileged implementations out of the exposed API schema. Public RPCs
-- are invoker wrappers; the private functions still verify the caller's role.
alter function public.check_in_today() set schema private;
alter function public.validate_teacher_invite(text) set schema private;
alter function public.submit_teacher_registration(text, uuid[]) set schema private;
alter function public.generate_teacher_invite_code() set schema private;
alter function public.approve_teacher_registration(uuid) set schema private;
alter function public.reject_teacher_registration(uuid) set schema private;
alter function public.override_attendance_status(uuid, text, text) set schema private;
alter function public.override_report_status(uuid, text, text) set schema private;

create function public.check_in_today()
returns public.attendance
language sql
security invoker
set search_path = ''
as $$ select private.check_in_today() $$;

create function public.validate_teacher_invite(p_code text)
returns boolean
language sql
security invoker
set search_path = ''
as $$ select private.validate_teacher_invite(p_code) $$;

create function public.submit_teacher_registration(p_code text, p_class_ids uuid[])
returns void
language sql
security invoker
set search_path = ''
as $$ select private.submit_teacher_registration(p_code, p_class_ids) $$;

create function public.generate_teacher_invite_code()
returns text
language sql
security invoker
set search_path = ''
as $$ select private.generate_teacher_invite_code() $$;

create function public.approve_teacher_registration(p_teacher_id uuid)
returns void
language sql
security invoker
set search_path = ''
as $$ select private.approve_teacher_registration(p_teacher_id) $$;

create function public.reject_teacher_registration(p_teacher_id uuid)
returns void
language sql
security invoker
set search_path = ''
as $$ select private.reject_teacher_registration(p_teacher_id) $$;

create function public.override_attendance_status(p_attendance_id uuid, p_status text, p_reason text)
returns void
language sql
security invoker
set search_path = ''
as $$ select private.override_attendance_status(p_attendance_id, p_status, p_reason) $$;

create function public.override_report_status(p_report_id uuid, p_status text, p_reason text)
returns void
language sql
security invoker
set search_path = ''
as $$ select private.override_report_status(p_report_id, p_status, p_reason) $$;

revoke all on function private.check_in_today() from public, anon, authenticated;
revoke all on function private.validate_teacher_invite(text) from public, anon, authenticated;
revoke all on function private.submit_teacher_registration(text, uuid[]) from public, anon, authenticated;
revoke all on function private.generate_teacher_invite_code() from public, anon, authenticated;
revoke all on function private.approve_teacher_registration(uuid) from public, anon, authenticated;
revoke all on function private.reject_teacher_registration(uuid) from public, anon, authenticated;
revoke all on function private.override_attendance_status(uuid, text, text) from public, anon, authenticated;
revoke all on function private.override_report_status(uuid, text, text) from public, anon, authenticated;
grant execute on function private.check_in_today() to authenticated;
grant execute on function private.validate_teacher_invite(text) to anon;
grant execute on function private.submit_teacher_registration(text, uuid[]) to authenticated;
grant execute on function private.generate_teacher_invite_code() to authenticated;
grant execute on function private.approve_teacher_registration(uuid) to authenticated;
grant execute on function private.reject_teacher_registration(uuid) to authenticated;
grant execute on function private.override_attendance_status(uuid, text, text) to authenticated;
grant execute on function private.override_report_status(uuid, text, text) to authenticated;

revoke all on function public.check_in_today() from public, anon, authenticated;
revoke all on function public.validate_teacher_invite(text) from public, anon, authenticated;
revoke all on function public.submit_teacher_registration(text, uuid[]) from public, anon, authenticated;
revoke all on function public.generate_teacher_invite_code() from public, anon, authenticated;
revoke all on function public.approve_teacher_registration(uuid) from public, anon, authenticated;
revoke all on function public.reject_teacher_registration(uuid) from public, anon, authenticated;
revoke all on function public.override_attendance_status(uuid, text, text) from public, anon, authenticated;
revoke all on function public.override_report_status(uuid, text, text) from public, anon, authenticated;
grant execute on function public.check_in_today() to authenticated;
grant execute on function public.validate_teacher_invite(text) to anon;
grant execute on function public.submit_teacher_registration(text, uuid[]) to authenticated;
grant execute on function public.generate_teacher_invite_code() to authenticated;
grant execute on function public.approve_teacher_registration(uuid) to authenticated;
grant execute on function public.reject_teacher_registration(uuid) to authenticated;
grant execute on function public.override_attendance_status(uuid, text, text) to authenticated;
grant execute on function public.override_report_status(uuid, text, text) to authenticated;

create index attendance_reviewed_by_idx on public.attendance (reviewed_by);
create index audit_logs_actor_id_idx on public.audit_logs (actor_id);
create index invite_codes_created_by_idx on public.invite_codes (created_by);
create index invite_codes_used_by_idx on public.invite_codes (used_by);
create index reports_reviewed_by_idx on public.reports (reviewed_by);

drop policy class_teachers_admin_all on public.class_teachers;
create policy class_teachers_admin_insert on public.class_teachers for insert to authenticated
with check ((select private.is_admin()));
create policy class_teachers_admin_update on public.class_teachers for update to authenticated
using ((select private.is_admin())) with check ((select private.is_admin()));
create policy class_teachers_admin_delete on public.class_teachers for delete to authenticated
using ((select private.is_admin()));

drop policy classes_admin_all on public.classes;
create policy classes_admin_insert on public.classes for insert to authenticated
with check ((select private.is_admin()));
create policy classes_admin_update on public.classes for update to authenticated
using ((select private.is_admin())) with check ((select private.is_admin()));
create policy classes_admin_delete on public.classes for delete to authenticated
using ((select private.is_admin()));

drop policy majors_admin_all on public.majors;
create policy majors_admin_insert on public.majors for insert to authenticated
with check ((select private.is_admin()));
create policy majors_admin_update on public.majors for update to authenticated
using ((select private.is_admin())) with check ((select private.is_admin()));
create policy majors_admin_delete on public.majors for delete to authenticated
using ((select private.is_admin()));

drop policy training_periods_admin_all on public.training_periods;
create policy training_periods_admin_insert on public.training_periods for insert to authenticated
with check ((select private.is_admin()));
create policy training_periods_admin_update on public.training_periods for update to authenticated
using ((select private.is_admin())) with check ((select private.is_admin()));
create policy training_periods_admin_delete on public.training_periods for delete to authenticated
using ((select private.is_admin()));

drop policy workshops_admin_all on public.workshops;
create policy workshops_admin_insert on public.workshops for insert to authenticated
with check ((select private.is_admin()));
create policy workshops_admin_update on public.workshops for update to authenticated
using ((select private.is_admin())) with check ((select private.is_admin()));
create policy workshops_admin_delete on public.workshops for delete to authenticated
using ((select private.is_admin()));

drop policy reports_student_resubmit on public.reports;
drop policy reports_review_pending on public.reports;
create policy reports_update on public.reports for update to authenticated
using (
  (
    student_id = (select auth.uid()) and status in ('pending', 'rejected')
    and (select private.current_profile_role()) = 'student'
    and (select private.current_profile_is_active())
  )
  or (status = 'pending' and (select private.can_review_student(student_id)))
)
with check (
  (
    student_id = (select auth.uid()) and status = 'pending'
    and reviewed_by is null and reviewed_at is null and review_note is null
    and (select private.current_profile_role()) = 'student'
    and (select private.current_profile_is_active())
  )
  or (
    status in ('approved', 'rejected')
    and reviewed_by = (select auth.uid())
    and reviewed_at is not null
    and (status <> 'rejected' or nullif(btrim(review_note), '') is not null)
    and (select private.can_review_student(student_id))
  )
);
