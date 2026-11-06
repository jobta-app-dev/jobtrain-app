create or replace function public.get_my_student_staff()
returns table (id uuid, name text)
language sql
stable
security definer
set search_path = ''
as $$
  select distinct staff.id, staff.name
  from public.profiles as staff
  where exists (
    select 1
    from public.profiles as student
    where student.id = (select auth.uid())
      and student.role = 'student'
      and student.status = 'active'
      and not student.deleted
      and (
        exists (
          select 1 from public.class_teachers as ct
          where ct.class_id = student.class_id and ct.teacher_id = staff.id
        )
        or exists (
          select 1 from public.workshops as w
          where w.id = student.workshop_id and w.mentor_id = staff.id
        )
        or exists (
          select 1 from public.attendance as a
          where a.student_id = student.id and a.reviewed_by = staff.id
        )
        or exists (
          select 1 from public.reports as r
          where r.student_id = student.id and r.reviewed_by = staff.id
        )
      )
  );
$$;

revoke all on function public.get_my_student_staff() from public, anon;
grant execute on function public.get_my_student_staff() to authenticated;
