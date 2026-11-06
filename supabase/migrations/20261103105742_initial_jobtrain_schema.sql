-- JobTrain Reporter's first-release data model and server-enforced access rules.

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to anon, authenticated;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) > 0),
  email text not null,
  role text not null default 'student' check (role in ('student', 'teacher', 'mentor', 'admin')),
  status text not null default 'active' check (status in ('active', 'pending', 'rejected')),
  class_id uuid,
  workshop_id uuid,
  deleted boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_student_class_required check (role <> 'student' or class_id is not null),
  constraint profiles_class_role check (role = 'student' or class_id is null),
  constraint profiles_workshop_role check (role in ('student', 'mentor') or workshop_id is null)
);

create unique index profiles_email_lower_key on public.profiles (lower(email));
create index profiles_role_status_idx on public.profiles (role, status) where deleted = false;
create index profiles_class_id_idx on public.profiles (class_id) where class_id is not null;
create index profiles_workshop_id_idx on public.profiles (workshop_id) where workshop_id is not null;

create table public.majors (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) > 0),
  created_at timestamptz not null default now()
);
create unique index majors_name_lower_key on public.majors (lower(name));

create table public.classes (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) > 0),
  major_id uuid not null references public.majors (id) on delete restrict,
  created_at timestamptz not null default now(),
  unique (major_id, name)
);
create index classes_major_id_idx on public.classes (major_id);

create table public.class_teachers (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes (id) on delete cascade,
  teacher_id uuid not null references public.profiles (id) on delete restrict,
  created_at timestamptz not null default now(),
  unique (class_id, teacher_id)
);
create index class_teachers_teacher_id_idx on public.class_teachers (teacher_id, class_id);

create table public.workshops (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) > 0),
  address text not null check (char_length(btrim(address)) > 0),
  mentor_id uuid unique references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.profiles
  add constraint profiles_class_id_fkey foreign key (class_id) references public.classes (id) on delete restrict,
  add constraint profiles_workshop_id_fkey foreign key (workshop_id) references public.workshops (id) on delete restrict;

create table public.training_periods (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) > 0),
  start_date date not null,
  end_date date not null,
  is_active boolean not null default false,
  created_at timestamptz not null default now(),
  check (start_date <= end_date)
);
create unique index one_active_training_period on public.training_periods (is_active) where is_active;

create table public.attendance (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles (id) on delete restrict,
  period_id uuid not null references public.training_periods (id) on delete restrict,
  date date not null,
  check_in_at timestamptz not null default now(),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  reviewed_by uuid references public.profiles (id) on delete set null,
  reviewed_at timestamptz,
  review_note text,
  created_at timestamptz not null default now(),
  unique (student_id, date),
  check (
    (status = 'pending' and reviewed_by is null and reviewed_at is null)
    or (status in ('approved', 'rejected') and reviewed_by is not null and reviewed_at is not null)
  ),
  check (status <> 'rejected' or nullif(btrim(review_note), '') is not null)
);
create index attendance_period_date_idx on public.attendance (period_id, date desc);
create index attendance_status_date_idx on public.attendance (status, date desc);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles (id) on delete restrict,
  period_id uuid not null references public.training_periods (id) on delete restrict,
  date date not null,
  body text not null check (char_length(btrim(body)) between 1 and 500),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  reviewed_by uuid references public.profiles (id) on delete set null,
  reviewed_at timestamptz,
  review_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (student_id, date),
  check (
    (status = 'pending' and reviewed_by is null and reviewed_at is null)
    or (status in ('approved', 'rejected') and reviewed_by is not null and reviewed_at is not null)
  ),
  check (status <> 'rejected' or nullif(btrim(review_note), '') is not null)
);
create index reports_period_date_idx on public.reports (period_id, date desc);
create index reports_status_date_idx on public.reports (status, date desc);

create table public.report_attachments (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.reports (id) on delete cascade,
  storage_path text not null unique,
  file_name text not null check (char_length(btrim(file_name)) > 0),
  mime_type text not null check (mime_type in ('image/jpeg', 'image/png', 'application/pdf')),
  created_at timestamptz not null default now()
);
create index report_attachments_report_id_idx on public.report_attachments (report_id);

create table public.teacher_requested_classes (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references public.profiles (id) on delete restrict,
  class_id uuid not null references public.classes (id) on delete restrict,
  created_at timestamptz not null default now(),
  unique (teacher_id, class_id)
);
create index teacher_requested_classes_class_id_idx on public.teacher_requested_classes (class_id);

create table public.invite_codes (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code = upper(code)),
  created_by uuid not null references public.profiles (id) on delete restrict,
  used_by uuid references public.profiles (id) on delete set null,
  used_at timestamptz,
  created_at timestamptz not null default now(),
  check ((used_by is null) = (used_at is null))
);

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles (id) on delete set null,
  action text not null,
  target_type text not null,
  target_id uuid,
  before jsonb,
  after jsonb,
  created_at timestamptz not null default now()
);
create index audit_logs_created_at_idx on public.audit_logs (created_at desc);
create index audit_logs_target_idx on public.audit_logs (target_type, target_id, created_at desc);

create or replace function private.current_profile_role()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select p.role
  from public.profiles as p
  where p.id = (select auth.uid()) and not p.deleted
$$;

create or replace function private.current_profile_is_active()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles as p
    where p.id = (select auth.uid()) and p.status = 'active' and not p.deleted
  )
$$;

create or replace function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select private.current_profile_role()) = 'admin'
    and (select private.current_profile_is_active())
$$;

create or replace function private.can_access_student(p_student_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles as student
    where student.id = p_student_id
      and student.role = 'student'
      and not student.deleted
      and (
        ((select auth.uid()) = student.id and (select private.current_profile_is_active()))
        or (select private.is_admin())
        or (
          (select private.current_profile_role()) = 'teacher'
          and (select private.current_profile_is_active())
          and exists (
            select 1 from public.class_teachers as ct
            where ct.teacher_id = (select auth.uid()) and ct.class_id = student.class_id
          )
        )
        or (
          (select private.current_profile_role()) = 'mentor'
          and (select private.current_profile_is_active())
          and exists (
            select 1 from public.workshops as w
            where w.mentor_id = (select auth.uid()) and w.id = student.workshop_id
          )
        )
      )
  )
$$;

create or replace function private.can_review_student(p_student_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select private.is_admin()) or exists (
    select 1
    from public.profiles as student
    where student.id = p_student_id
      and student.role = 'student'
      and not student.deleted
      and (select private.current_profile_is_active())
      and (
        (
          (select private.current_profile_role()) = 'teacher'
          and exists (
            select 1 from public.class_teachers as ct
            where ct.teacher_id = (select auth.uid()) and ct.class_id = student.class_id
          )
        )
        or (
          (select private.current_profile_role()) = 'mentor'
          and exists (
            select 1 from public.workshops as w
            where w.mentor_id = (select auth.uid()) and w.id = student.workshop_id
          )
        )
      )
  )
$$;

create or replace function private.can_edit_report(p_report_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.reports as r
    where r.id = p_report_id
      and r.student_id = (select auth.uid())
      and r.status in ('pending', 'rejected')
      and (select private.current_profile_role()) = 'student'
      and (select private.current_profile_is_active())
  )
$$;

create or replace function private.can_access_report(p_report_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.reports as r
    where r.id = p_report_id and (select private.can_access_student(r.student_id))
  )
$$;

create or replace function private.can_edit_report_path(p_name text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  path_parts text[] := string_to_array(p_name, '/');
  path_student uuid;
  path_report uuid;
begin
  if coalesce(array_length(path_parts, 1), 0) <> 4 or path_parts[1] <> 'reports' then
    return false;
  end if;
  if path_parts[4] = '' then return false; end if;
  path_student := path_parts[2]::uuid;
  path_report := path_parts[3]::uuid;
  return path_student = (select auth.uid())
    and (select private.can_edit_report(path_report))
    and exists (
      select 1 from public.reports as r
      where r.id = path_report and r.student_id = path_student
    );
exception when invalid_text_representation then
  return false;
end
$$;

create or replace function private.can_upload_report_path(p_name text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  path_parts text[] := string_to_array(p_name, '/');
  path_student uuid;
  path_report uuid;
  path_prefix text;
  uploaded_count integer;
begin
  if coalesce(array_length(path_parts, 1), 0) <> 4 or path_parts[1] <> 'reports' then
    return false;
  end if;
  if path_parts[4] = '' then return false; end if;
  path_student := path_parts[2]::uuid;
  path_report := path_parts[3]::uuid;
  if path_student <> (select auth.uid()) or not (select private.can_edit_report(path_report)) then
    return false;
  end if;
  path_prefix := 'reports/' || path_parts[2] || '/' || path_parts[3] || '/';
  perform 1 from public.reports
  where id = path_report and student_id = path_student
    and status in ('pending', 'rejected')
  for update;
  if not found then return false; end if;
  select count(*) into uploaded_count from storage.objects
  where bucket_id = 'report-attachments' and name like path_prefix || '%';
  return uploaded_count < 3;
exception when invalid_text_representation then
  return false;
end
$$;

create or replace function private.can_read_report_path(p_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.report_attachments as a
    where a.storage_path = p_name and (select private.can_access_report(a.report_id))
  )
$$;

revoke all on all functions in schema private from public, anon, authenticated;

create or replace function private.audit_row_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  old_row jsonb;
  new_row jsonb;
  row_id uuid;
begin
  if tg_op in ('UPDATE', 'DELETE') then
    old_row := to_jsonb(old);
    row_id := (old_row ->> 'id')::uuid;
  end if;
  if tg_op in ('INSERT', 'UPDATE') then
    new_row := to_jsonb(new);
    row_id := (new_row ->> 'id')::uuid;
  end if;
  insert into public.audit_logs (actor_id, action, target_type, target_id, before, after)
  values (auth.uid(), lower(tg_table_name) || '.' || lower(tg_op), tg_table_name, row_id, old_row, new_row);
  if tg_op = 'DELETE' then return old; end if;
  return new;
end
$$;

create or replace function private.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end
$$;

create or replace function private.sync_mentor_workshop()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and old.mentor_id is distinct from new.mentor_id and old.mentor_id is not null then
    update public.profiles set workshop_id = null
    where id = old.mentor_id and role = 'mentor' and workshop_id = old.id;
  end if;
  if new.mentor_id is not null then
    if not exists (
      select 1 from public.profiles
      where id = new.mentor_id and role = 'mentor' and status = 'active' and not deleted
    ) then
      raise exception 'Workshop mentor must be an active mentor profile';
    end if;
    update public.profiles set workshop_id = new.id
    where id = new.mentor_id and workshop_id is distinct from new.id;
  end if;
  return new;
end
$$;

create or replace function private.validate_class_teacher()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.profiles
    where id = new.teacher_id and role = 'teacher' and status = 'active' and not deleted
  ) then
    raise exception 'Class assignments require an active teacher';
  end if;
  return new;
end
$$;

create or replace function private.limit_report_attachments()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  attachment_count integer;
begin
  perform 1 from public.reports where id = new.report_id for update;
  if not found then raise exception 'Report does not exist'; end if;
  select count(*) into attachment_count
  from public.report_attachments where report_id = new.report_id;
  if attachment_count >= 3 then raise exception 'A report can have at most 3 attachments'; end if;
  return new;
end
$$;

create or replace function private.validate_report_attachment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  report_student_id uuid;
  path_parts text[] := string_to_array(new.storage_path, '/');
begin
  select r.student_id into report_student_id from public.reports r where r.id = new.report_id;
  if report_student_id is null then raise exception 'Report does not exist'; end if;
  if coalesce(array_length(path_parts, 1), 0) <> 4
     or path_parts[1] <> 'reports'
     or path_parts[2] <> report_student_id::text
     or path_parts[3] <> new.report_id::text then
    raise exception 'Attachment path must belong to its report owner';
  end if;
  if not exists (
    select 1 from storage.objects
    where bucket_id = 'report-attachments' and name = new.storage_path
  ) then
    raise exception 'Upload the attachment before registering its metadata';
  end if;
  return new;
end
$$;

revoke all on all functions in schema private from public, anon, authenticated;
grant execute on function private.current_profile_role() to authenticated;
grant execute on function private.current_profile_is_active() to authenticated;
grant execute on function private.is_admin() to authenticated;
grant execute on function private.can_access_student(uuid) to authenticated;
grant execute on function private.can_review_student(uuid) to authenticated;
grant execute on function private.can_edit_report(uuid) to authenticated;
grant execute on function private.can_edit_report_path(text) to authenticated;
grant execute on function private.can_upload_report_path(text) to authenticated;
grant execute on function private.can_access_report(uuid) to authenticated;
grant execute on function private.can_read_report_path(text) to authenticated;

create trigger profiles_touch_updated_at before update on public.profiles
for each row execute function private.touch_updated_at();
create trigger reports_touch_updated_at before update on public.reports
for each row execute function private.touch_updated_at();
create trigger workshops_sync_mentor after insert or update of mentor_id on public.workshops
for each row execute function private.sync_mentor_workshop();
create trigger class_teachers_validate before insert or update on public.class_teachers
for each row execute function private.validate_class_teacher();
create trigger report_attachments_limit before insert on public.report_attachments
for each row execute function private.limit_report_attachments();
create trigger report_attachments_validate before insert on public.report_attachments
for each row execute function private.validate_report_attachment();

create trigger profiles_audit after insert or update or delete on public.profiles
for each row execute function private.audit_row_change();
create trigger majors_audit after insert or update or delete on public.majors
for each row execute function private.audit_row_change();
create trigger classes_audit after insert or update or delete on public.classes
for each row execute function private.audit_row_change();
create trigger class_teachers_audit after insert or update or delete on public.class_teachers
for each row execute function private.audit_row_change();
create trigger workshops_audit after insert or update or delete on public.workshops
for each row execute function private.audit_row_change();
create trigger training_periods_audit after insert or update or delete on public.training_periods
for each row execute function private.audit_row_change();
create trigger attendance_audit after insert or update or delete on public.attendance
for each row execute function private.audit_row_change();
create trigger reports_audit after insert or update or delete on public.reports
for each row execute function private.audit_row_change();
create trigger report_attachments_audit after insert or update or delete on public.report_attachments
for each row execute function private.audit_row_change();

create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  requested_role text := coalesce(new.raw_app_meta_data ->> 'jobtrain_role', 'student');
  assigned_class uuid;
  assigned_workshop uuid;
begin
  if requested_role not in ('student', 'teacher', 'mentor', 'admin') then
    raise exception 'Unsupported JobTrain role';
  end if;
  if requested_role = 'student' then
    assigned_class := nullif(new.raw_user_meta_data ->> 'class_id', '')::uuid;
    assigned_workshop := nullif(new.raw_user_meta_data ->> 'workshop_id', '')::uuid;
    if assigned_class is null then raise exception 'Choose a class to register as a student'; end if;
  end if;
  insert into public.profiles (id, name, email, role, status, class_id, workshop_id)
  values (
    new.id,
    coalesce(nullif(btrim(new.raw_user_meta_data ->> 'name'), ''), split_part(new.email, '@', 1)),
    new.email,
    requested_role,
    case when requested_role = 'teacher' then 'pending' else 'active' end,
    assigned_class,
    assigned_workshop
  );
  return new;
end
$$;

create or replace function public.sync_auth_user_email()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.email is distinct from old.email then
    update public.profiles set email = new.email where id = new.id;
  end if;
  return new;
end
$$;

revoke all on function public.handle_new_auth_user() from public, anon, authenticated;
revoke all on function public.sync_auth_user_email() from public, anon, authenticated;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_auth_user();
create trigger on_auth_user_email_changed
after update of email on auth.users
for each row execute function public.sync_auth_user_email();

create or replace function public.check_in_today()
returns public.attendance
language plpgsql
security definer
set search_path = ''
as $$
declare
  user_id uuid := auth.uid();
  local_date date := (now() at time zone 'Asia/Jakarta')::date;
  period_id uuid;
  user_profile public.profiles%rowtype;
  attendance_row public.attendance%rowtype;
begin
  if user_id is null then raise exception 'Sign in is required'; end if;
  select * into user_profile from public.profiles
  where id = user_id and role = 'student' and status = 'active' and not deleted;
  if not found then raise exception 'Active student account required'; end if;
  if user_profile.workshop_id is null then raise exception 'A workshop assignment is required to check in'; end if;
  select id into period_id from public.training_periods
  where is_active and local_date between start_date and end_date;
  if period_id is null then raise exception 'There is no active training period today'; end if;
  insert into public.attendance (student_id, period_id, date)
  values (user_id, period_id, local_date)
  on conflict (student_id, date) do nothing
  returning * into attendance_row;
  if attendance_row.id is null then
    select * into attendance_row from public.attendance
    where student_id = user_id and date = local_date;
  end if;
  return attendance_row;
end
$$;

create or replace function public.validate_teacher_invite(p_code text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.invite_codes
    where code = upper(btrim(p_code)) and used_at is null
  )
$$;

create or replace function public.submit_teacher_registration(p_code text, p_class_ids uuid[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  user_id uuid := auth.uid();
  invite_id uuid;
  selected_count integer;
begin
  if user_id is null then raise exception 'Sign in is required'; end if;
  if not (select private.current_profile_is_active())
     or (select private.current_profile_role()) <> 'student' then
    raise exception 'Only a new student account can request teacher access';
  end if;
  if p_class_ids is null or cardinality(p_class_ids) < 1
     or array_position(p_class_ids, null) is not null then
    raise exception 'Select at least one class';
  end if;
  select count(distinct selected.class_id) into selected_count
  from unnest(p_class_ids) as selected(class_id);
  if selected_count <> cardinality(p_class_ids) then raise exception 'Duplicate class selection'; end if;
  if selected_count <> (select count(*) from public.classes c where c.id = any(p_class_ids)) then
    raise exception 'One or more selected classes do not exist';
  end if;
  select id into invite_id from public.invite_codes
  where code = upper(btrim(p_code)) and used_at is null for update;
  if invite_id is null then raise exception 'Invalid or already used invite code'; end if;
  update public.profiles
  set role = 'teacher', status = 'pending', class_id = null, workshop_id = null
  where id = user_id;
  insert into public.teacher_requested_classes (teacher_id, class_id)
  select user_id, selected.class_id from unnest(p_class_ids) as selected(class_id);
  update public.invite_codes set used_by = user_id, used_at = now() where id = invite_id;
end
$$;

create or replace function public.generate_teacher_invite_code()
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  invite_code text;
begin
  if not (select private.is_admin()) then raise exception 'Admin access required'; end if;
  invite_code := upper(substr(replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), 1, 20));
  insert into public.invite_codes (code, created_by) values (invite_code, auth.uid());
  insert into public.audit_logs (actor_id, action, target_type, after)
  values (auth.uid(), 'admin.generate_teacher_invite', 'invite_codes', jsonb_build_object('generated', true));
  return invite_code;
end
$$;

create or replace function public.approve_teacher_registration(p_teacher_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (select private.is_admin()) then raise exception 'Admin access required'; end if;
  update public.profiles set status = 'active'
  where id = p_teacher_id and role = 'teacher' and status = 'pending' and not deleted;
  if not found then raise exception 'Teacher request is no longer pending'; end if;
  insert into public.class_teachers (teacher_id, class_id)
  select requested.teacher_id, requested.class_id
  from public.teacher_requested_classes as requested
  where requested.teacher_id = p_teacher_id
  on conflict (class_id, teacher_id) do nothing;
end
$$;

create or replace function public.reject_teacher_registration(p_teacher_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (select private.is_admin()) then raise exception 'Admin access required'; end if;
  update public.profiles set status = 'rejected'
  where id = p_teacher_id and role = 'teacher' and status = 'pending' and not deleted;
  if not found then raise exception 'Teacher request is no longer pending'; end if;
end
$$;

create or replace function public.override_attendance_status(p_attendance_id uuid, p_status text, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  old_row jsonb;
  new_row public.attendance%rowtype;
begin
  if not (select private.is_admin()) then raise exception 'Admin access required'; end if;
  if p_status not in ('pending', 'approved', 'rejected') or nullif(btrim(p_reason), '') is null then
    raise exception 'Choose a valid status and enter an override reason';
  end if;
  select to_jsonb(a) into old_row from public.attendance a where id = p_attendance_id for update;
  if old_row is null then raise exception 'Attendance record not found'; end if;
  update public.attendance set
    status = p_status,
    reviewed_by = case when p_status = 'pending' then null else auth.uid() end,
    reviewed_at = case when p_status = 'pending' then null else now() end,
    review_note = case when p_status = 'pending' then null else btrim(p_reason) end
  where id = p_attendance_id returning * into new_row;
  insert into public.audit_logs (actor_id, action, target_type, target_id, before, after)
  values (auth.uid(), 'admin.override_attendance', 'attendance', p_attendance_id,
    jsonb_build_object('status', old_row -> 'status'),
    jsonb_build_object('status', new_row.status, 'reason', btrim(p_reason)));
end
$$;

create or replace function public.override_report_status(p_report_id uuid, p_status text, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  old_row jsonb;
  new_row public.reports%rowtype;
begin
  if not (select private.is_admin()) then raise exception 'Admin access required'; end if;
  if p_status not in ('pending', 'approved', 'rejected') or nullif(btrim(p_reason), '') is null then
    raise exception 'Choose a valid status and enter an override reason';
  end if;
  select to_jsonb(r) into old_row from public.reports r where id = p_report_id for update;
  if old_row is null then raise exception 'Report not found'; end if;
  update public.reports set
    status = p_status,
    reviewed_by = case when p_status = 'pending' then null else auth.uid() end,
    reviewed_at = case when p_status = 'pending' then null else now() end,
    review_note = case when p_status = 'pending' then null else btrim(p_reason) end
  where id = p_report_id returning * into new_row;
  insert into public.audit_logs (actor_id, action, target_type, target_id, before, after)
  values (auth.uid(), 'admin.override_report', 'reports', p_report_id,
    jsonb_build_object('status', old_row -> 'status'),
    jsonb_build_object('status', new_row.status, 'reason', btrim(p_reason)));
end
$$;

revoke all on function public.check_in_today() from public, anon;
revoke all on function public.validate_teacher_invite(text) from public, authenticated;
revoke all on function public.submit_teacher_registration(text, uuid[]) from public, anon;
revoke all on function public.generate_teacher_invite_code() from public, anon;
revoke all on function public.approve_teacher_registration(uuid) from public, anon;
revoke all on function public.reject_teacher_registration(uuid) from public, anon;
revoke all on function public.override_attendance_status(uuid, text, text) from public, anon;
revoke all on function public.override_report_status(uuid, text, text) from public, anon;
grant execute on function public.check_in_today() to authenticated;
grant execute on function public.validate_teacher_invite(text) to anon;
grant execute on function public.submit_teacher_registration(text, uuid[]) to authenticated;
grant execute on function public.generate_teacher_invite_code() to authenticated;
grant execute on function public.approve_teacher_registration(uuid) to authenticated;
grant execute on function public.reject_teacher_registration(uuid) to authenticated;
grant execute on function public.override_attendance_status(uuid, text, text) to authenticated;
grant execute on function public.override_report_status(uuid, text, text) to authenticated;

alter table public.profiles enable row level security;
alter table public.majors enable row level security;
alter table public.classes enable row level security;
alter table public.class_teachers enable row level security;
alter table public.workshops enable row level security;
alter table public.training_periods enable row level security;
alter table public.attendance enable row level security;
alter table public.reports enable row level security;
alter table public.report_attachments enable row level security;
alter table public.teacher_requested_classes enable row level security;
alter table public.invite_codes enable row level security;
alter table public.audit_logs enable row level security;

create policy profiles_read on public.profiles for select to authenticated
using (
  (id = (select auth.uid()) and not deleted)
  or (select private.is_admin())
  or (role = 'student' and (select private.can_access_student(id)))
);
create policy profiles_update_self_name on public.profiles for update to authenticated
using (id = (select auth.uid()) and not deleted)
with check (id = (select auth.uid()) and not deleted);

create policy majors_read_anon on public.majors for select to anon using (true);
create policy majors_read_active on public.majors for select to authenticated
using ((select private.current_profile_is_active()));
create policy majors_admin_all on public.majors for all to authenticated
using ((select private.is_admin())) with check ((select private.is_admin()));

create policy classes_read_anon on public.classes for select to anon using (true);
create policy classes_read_active on public.classes for select to authenticated
using ((select private.current_profile_is_active()));
create policy classes_admin_all on public.classes for all to authenticated
using ((select private.is_admin())) with check ((select private.is_admin()));

create policy class_teachers_read on public.class_teachers for select to authenticated
using (
  (select private.is_admin())
  or (teacher_id = (select auth.uid()) and (select private.current_profile_is_active()))
  or exists (
    select 1 from public.profiles as student
    where student.id = (select auth.uid()) and student.role = 'student'
      and student.status = 'active' and not student.deleted and student.class_id = class_teachers.class_id
  )
);
create policy class_teachers_admin_all on public.class_teachers for all to authenticated
using ((select private.is_admin())) with check ((select private.is_admin()));

create policy workshops_read_anon on public.workshops for select to anon using (true);
create policy workshops_read_active on public.workshops for select to authenticated
using ((select private.current_profile_is_active()));
create policy workshops_admin_all on public.workshops for all to authenticated
using ((select private.is_admin())) with check ((select private.is_admin()));

create policy training_periods_read_active on public.training_periods for select to authenticated
using ((select private.current_profile_is_active()));
create policy training_periods_admin_all on public.training_periods for all to authenticated
using ((select private.is_admin())) with check ((select private.is_admin()));

create policy attendance_read on public.attendance for select to authenticated
using ((select private.can_access_student(student_id)));
create policy attendance_review_pending on public.attendance for update to authenticated
using (status = 'pending' and (select private.can_review_student(student_id)))
with check (
  status in ('approved', 'rejected')
  and reviewed_by = (select auth.uid())
  and reviewed_at is not null
  and (status <> 'rejected' or nullif(btrim(review_note), '') is not null)
  and (select private.can_review_student(student_id))
);

create policy reports_read on public.reports for select to authenticated
using ((select private.can_access_student(student_id)));
create policy reports_insert_after_checkin on public.reports for insert to authenticated
with check (
  student_id = (select auth.uid())
  and status = 'pending' and reviewed_by is null and reviewed_at is null and review_note is null
  and date = (now() at time zone 'Asia/Jakarta')::date
  and (select private.current_profile_role()) = 'student'
  and (select private.current_profile_is_active())
  and exists (
    select 1 from public.profiles as student
    where student.id = (select auth.uid()) and student.workshop_id is not null and not student.deleted
  )
  and exists (
    select 1 from public.attendance as a
    where a.student_id = (select auth.uid()) and a.date = reports.date and a.period_id = reports.period_id
  )
);
create policy reports_student_resubmit on public.reports for update to authenticated
using (
  student_id = (select auth.uid()) and status in ('pending', 'rejected')
  and (select private.current_profile_role()) = 'student'
  and (select private.current_profile_is_active())
)
with check (
  student_id = (select auth.uid()) and status = 'pending'
  and reviewed_by is null and reviewed_at is null and review_note is null
  and (select private.current_profile_role()) = 'student'
  and (select private.current_profile_is_active())
);
create policy reports_review_pending on public.reports for update to authenticated
using (status = 'pending' and (select private.can_review_student(student_id)))
with check (
  status in ('approved', 'rejected')
  and reviewed_by = (select auth.uid())
  and reviewed_at is not null
  and (status <> 'rejected' or nullif(btrim(review_note), '') is not null)
  and (select private.can_review_student(student_id))
);

create policy report_attachments_read on public.report_attachments for select to authenticated
using ((select private.can_access_report(report_id)));
create policy report_attachments_owner_insert on public.report_attachments for insert to authenticated
with check ((select private.can_edit_report(report_id)));
create policy report_attachments_owner_delete on public.report_attachments for delete to authenticated
using ((select private.can_edit_report(report_id)));

create policy teacher_requested_classes_admin_read on public.teacher_requested_classes for select to authenticated
using ((select private.is_admin()));

create policy invite_codes_admin_read on public.invite_codes for select to authenticated
using ((select private.is_admin()));

create policy audit_logs_admin_read on public.audit_logs for select to authenticated
using ((select private.is_admin()));

revoke all on public.profiles, public.majors, public.classes, public.class_teachers,
  public.workshops, public.training_periods, public.attendance, public.reports,
  public.report_attachments, public.teacher_requested_classes, public.invite_codes,
  public.audit_logs from anon, authenticated;

grant select on public.profiles to authenticated;
grant update (name) on public.profiles to authenticated;
grant select, insert, update, delete on public.majors, public.classes, public.class_teachers,
  public.workshops, public.training_periods to authenticated;
grant select on public.majors, public.classes, public.workshops to anon;
grant select on public.attendance, public.reports, public.report_attachments,
  public.teacher_requested_classes, public.invite_codes, public.audit_logs to authenticated;
grant update (status, reviewed_by, reviewed_at, review_note) on public.attendance to authenticated;
grant insert on public.reports to authenticated;
grant update (body, status, reviewed_by, reviewed_at, review_note) on public.reports to authenticated;
grant insert, delete on public.report_attachments to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('report-attachments', 'report-attachments', false, 5242880, array['image/jpeg', 'image/png', 'application/pdf'])
on conflict (id) do update set
  name = excluded.name,
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy report_attachments_storage_read on storage.objects for select to authenticated
using (bucket_id = 'report-attachments' and (select private.can_read_report_path(name)));
create policy report_attachments_storage_upload on storage.objects for insert to authenticated
with check (bucket_id = 'report-attachments' and (select private.can_upload_report_path(name)));
create policy report_attachments_storage_delete on storage.objects for delete to authenticated
using (bucket_id = 'report-attachments' and (select private.can_edit_report_path(name)));

comment on column public.profiles.deleted is 'Soft-deactivation flag; records are retained when true.';
comment on column public.attendance.date is 'School-local calendar date in Asia/Jakarta; timestamps are stored as timestamptz.';
comment on column public.reports.date is 'School-local calendar date in Asia/Jakarta; timestamps are stored as timestamptz.';
