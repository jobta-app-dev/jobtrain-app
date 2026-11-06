-- Row policies control which records can change; this guard limits their fields.
create or replace function private.guard_record_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  editable_fields text[] := array['status', 'reviewed_by', 'reviewed_at', 'review_note'];
begin
  if coalesce(auth.jwt() ->> 'role', '') = 'service_role'
     or (select private.is_admin()) then
    return new;
  end if;

  if tg_table_name = 'reports' then
    editable_fields := editable_fields || array['updated_at'];
    if (select private.current_profile_role()) = 'student' then
      editable_fields := editable_fields || array['body'];
    end if;
  end if;

  if (to_jsonb(new) - editable_fields) is distinct from (to_jsonb(old) - editable_fields) then
    raise exception 'Only admins can change protected record fields' using errcode = '42501';
  end if;
  return new;
end
$$;

revoke all on function private.guard_record_update() from public, anon, authenticated;

create trigger attendance_guard_update before update on public.attendance
for each row execute function private.guard_record_update();
create trigger reports_guard_update before update on public.reports
for each row execute function private.guard_record_update();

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
  if cardinality(selected_teachers) = 0 then
    raise exception 'Assign at least one teacher to the class';
  end if;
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
