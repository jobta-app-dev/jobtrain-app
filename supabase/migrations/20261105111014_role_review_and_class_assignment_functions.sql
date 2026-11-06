-- Keep ordinary profile edits narrow while allowing admins to manage profiles.
create or replace function private.guard_profile_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  auth_email text;
begin
  if coalesce(auth.jwt() ->> 'role', '') = 'service_role'
     or (select private.is_admin()) then
    return new;
  end if;

  if new.id is distinct from old.id
     or new.role is distinct from old.role
     or new.status is distinct from old.status
     or new.class_id is distinct from old.class_id
     or new.workshop_id is distinct from old.workshop_id
     or new.deleted is distinct from old.deleted then
    raise exception 'Only admins can change protected profile fields';
  end if;

  if new.email is distinct from old.email then
    select u.email into auth_email from auth.users as u where u.id = old.id;
    if new.email is distinct from auth_email then
      raise exception 'Change email through Supabase Auth';
    end if;
  end if;

  return new;
end
$$;

create trigger profiles_guard_update before update on public.profiles
for each row execute function private.guard_profile_update();

create policy profiles_admin_insert on public.profiles for insert to authenticated
with check ((select private.is_admin()));
create policy profiles_admin_update on public.profiles for update to authenticated
using ((select private.is_admin())) with check ((select private.is_admin()));

create policy attendance_admin_all on public.attendance for all to authenticated
using ((select private.is_admin())) with check ((select private.is_admin()));
create policy reports_admin_all on public.reports for all to authenticated
using ((select private.is_admin())) with check ((select private.is_admin()));
create policy report_attachments_admin_all on public.report_attachments for all to authenticated
using ((select private.is_admin())) with check ((select private.is_admin()));
create policy teacher_requested_classes_admin_all on public.teacher_requested_classes for all to authenticated
using ((select private.is_admin())) with check ((select private.is_admin()));
create policy invite_codes_admin_all on public.invite_codes for all to authenticated
using ((select private.is_admin())) with check ((select private.is_admin()));

grant insert on public.profiles to authenticated;
grant update (email, role, status, class_id, workshop_id, deleted) on public.profiles to authenticated;
grant select, insert, update, delete on public.attendance, public.reports,
  public.report_attachments, public.teacher_requested_classes, public.invite_codes to authenticated;

create trigger teacher_requested_classes_audit after insert or update or delete
on public.teacher_requested_classes for each row execute function private.audit_row_change();
create trigger invite_codes_audit after insert or update or delete
on public.invite_codes for each row execute function private.audit_row_change();

create or replace function public.review_attendance(
  p_attendance_id uuid,
  p_status text,
  p_note text default null
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if p_status is null or p_status not in ('approved', 'rejected') then
    raise exception 'Choose approved or rejected';
  end if;
  if p_status = 'rejected' and nullif(btrim(p_note), '') is null then
    raise exception 'A rejection note is required';
  end if;

  update public.attendance
  set status = p_status,
      reviewed_by = auth.uid(),
      reviewed_at = now(),
      review_note = nullif(btrim(p_note), '')
  where id = p_attendance_id and status = 'pending';

  if not found then raise exception 'Already reviewed or access denied'; end if;
end
$$;

create or replace function public.review_report(
  p_report_id uuid,
  p_status text,
  p_note text default null
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if p_status is null or p_status not in ('approved', 'rejected') then
    raise exception 'Choose approved or rejected';
  end if;
  if p_status = 'rejected' and nullif(btrim(p_note), '') is null then
    raise exception 'A rejection note is required';
  end if;

  update public.reports
  set status = p_status,
      reviewed_by = auth.uid(),
      reviewed_at = now(),
      review_note = nullif(btrim(p_note), '')
  where id = p_report_id and status = 'pending';

  if not found then raise exception 'Already reviewed or access denied'; end if;
end
$$;

create or replace function private.save_class_with_teachers(
  p_class_id uuid,
  p_name text,
  p_major_id uuid,
  p_teacher_ids uuid[]
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  saved_class_id uuid;
  selected_teachers uuid[] := coalesce(p_teacher_ids, '{}'::uuid[]);
  valid_teachers integer;
begin
  if not (select private.is_admin()) then raise exception 'Admin access required'; end if;
  if nullif(btrim(p_name), '') is null then raise exception 'Class name is required'; end if;
  if array_position(selected_teachers, null) is not null then
    raise exception 'Teacher list cannot contain null values';
  end if;
  if cardinality(selected_teachers) <> (
    select count(distinct teacher_id) from unnest(selected_teachers) as t(teacher_id)
  ) then
    raise exception 'Teacher list cannot contain duplicates';
  end if;

  select count(*) into valid_teachers
  from public.profiles as p
  where p.id = any(selected_teachers) and p.role = 'teacher'
    and p.status = 'active' and not p.deleted;
  if valid_teachers <> cardinality(selected_teachers) then
    raise exception 'All assigned teachers must be active teacher accounts';
  end if;

  if p_class_id is null then
    insert into public.classes (name, major_id)
    values (btrim(p_name), p_major_id)
    returning id into saved_class_id;
  else
    update public.classes set name = btrim(p_name), major_id = p_major_id
    where id = p_class_id returning id into saved_class_id;
    if saved_class_id is null then raise exception 'Class not found'; end if;
  end if;

  delete from public.class_teachers as ct
  where ct.class_id = saved_class_id
    and not (ct.teacher_id = any(selected_teachers));

  insert into public.class_teachers (class_id, teacher_id)
  select saved_class_id, selected.teacher_id
  from unnest(selected_teachers) as selected(teacher_id)
  where not exists (
    select 1 from public.class_teachers as ct
    where ct.class_id = saved_class_id and ct.teacher_id = selected.teacher_id
  );

  return saved_class_id;
end
$$;

create function public.save_class_with_teachers(
  p_class_id uuid,
  p_name text,
  p_major_id uuid,
  p_teacher_ids uuid[]
)
returns uuid
language sql
security invoker
set search_path = ''
as $$ select private.save_class_with_teachers(p_class_id, p_name, p_major_id, p_teacher_ids) $$;

revoke all on function private.guard_profile_update() from public, anon, authenticated;
revoke all on function private.save_class_with_teachers(uuid, text, uuid, uuid[]) from public, anon, authenticated;
grant execute on function private.save_class_with_teachers(uuid, text, uuid, uuid[]) to authenticated;
revoke all on function public.review_attendance(uuid, text, text) from public, anon, authenticated;
revoke all on function public.review_report(uuid, text, text) from public, anon, authenticated;
revoke all on function public.save_class_with_teachers(uuid, text, uuid, uuid[]) from public, anon, authenticated;
grant execute on function public.review_attendance(uuid, text, text) to authenticated;
grant execute on function public.review_report(uuid, text, text) to authenticated;
grant execute on function public.save_class_with_teachers(uuid, text, uuid, uuid[]) to authenticated;
