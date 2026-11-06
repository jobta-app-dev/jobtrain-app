-- Invoker views preserve the attendance/report policies for every caller.
create view public.review_queue with (security_invoker = true) as
select 'attendance'::text as kind, a.id, a.student_id, a.period_id, a.date,
       a.status, a.reviewed_by, a.reviewed_at, a.review_note, a.created_at,
       a.check_in_at, null::text as body
from public.attendance as a
union all
select 'report'::text, r.id, r.student_id, r.period_id, r.date,
       r.status, r.reviewed_by, r.reviewed_at, r.review_note, r.created_at,
       null::timestamptz, r.body
from public.reports as r;

create view public.student_review_totals with (security_invoker = true) as
select student_id,
       count(*) filter (where kind = 'attendance') as attendance_total,
       count(*) filter (where kind = 'attendance' and status = 'approved') as attendance_approved,
       count(*) filter (where kind = 'report') as report_total,
       count(*) filter (where kind = 'report' and status = 'approved') as report_approved,
       max(created_at) as last_activity
from public.review_queue
group by student_id;

revoke all on public.review_queue, public.student_review_totals from public, anon, authenticated;
grant select on public.review_queue, public.student_review_totals to authenticated;

-- Reviewers need names for the mentors/reviewers of their visible students,
-- without granting access to staff email addresses or entire staff profiles.
create function private.get_reviewer_staff_names()
returns table (id uuid, name text)
language sql
stable
security definer
set search_path = ''
as $$
  select distinct staff.id, staff.name
  from public.profiles as staff
  where (select private.current_profile_is_active())
    and (select private.current_profile_role()) in ('teacher', 'mentor')
    and staff.role in ('teacher', 'mentor', 'admin')
    and exists (
      select 1 from public.profiles as student
      where student.role = 'student' and not student.deleted
        and (select private.can_access_student(student.id))
        and (
          exists (select 1 from public.workshops as w
                  where w.id = student.workshop_id and w.mentor_id = staff.id)
          or exists (select 1 from public.class_teachers as ct
                     where ct.class_id = student.class_id and ct.teacher_id = staff.id)
          or exists (select 1 from public.attendance as a
                     where a.student_id = student.id and a.reviewed_by = staff.id)
          or exists (select 1 from public.reports as r
                     where r.student_id = student.id and r.reviewed_by = staff.id)
        )
    );
$$;

create function public.get_reviewer_staff_names()
returns table (id uuid, name text)
language sql
stable
security invoker
set search_path = ''
as $$ select * from private.get_reviewer_staff_names() $$;

revoke all on function private.get_reviewer_staff_names() from public, anon, authenticated;
revoke all on function public.get_reviewer_staff_names() from public, anon, authenticated;
grant execute on function private.get_reviewer_staff_names() to authenticated;
grant execute on function public.get_reviewer_staff_names() to authenticated;
