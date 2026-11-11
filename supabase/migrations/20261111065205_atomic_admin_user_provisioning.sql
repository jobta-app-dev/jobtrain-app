create table private.admin_user_provisioning (
  email text primary key,
  token text not null unique check (length(token) between 32 and 256),
  role text not null check (role in ('student', 'teacher', 'mentor', 'admin')),
  class_id uuid references public.classes (id) on delete cascade,
  workshop_id uuid references public.workshops (id) on delete cascade,
  expires_at timestamptz not null,
  check (
    (role = 'student' and class_id is not null)
    or (role <> 'student' and class_id is null)
  ),
  check (
    (role = 'mentor' and workshop_id is not null)
    or (role <> 'mentor' and role <> 'student' and workshop_id is null)
    or (role = 'student')
  )
);

revoke all on table private.admin_user_provisioning from public, anon, authenticated, service_role;

create or replace function public.prepare_admin_user_provisioning(
  p_email text,
  p_token text,
  p_role text,
  p_class_id uuid,
  p_workshop_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  normalized_email text := lower(btrim(p_email));
begin
  if (auth.jwt() ->> 'role') is distinct from 'service_role' then
    raise exception 'Service role required';
  end if;
  if normalized_email is null or normalized_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
      or p_token is null or length(p_token) not between 32 and 256
      or p_role is null or p_role not in ('student', 'teacher', 'mentor', 'admin') then
    raise exception 'Invalid provisioning request';
  end if;

  if p_role = 'student' then
    if p_class_id is null or not exists (select 1 from public.classes where id = p_class_id)
        or (p_workshop_id is not null and not exists (select 1 from public.workshops where id = p_workshop_id)) then
      raise exception 'Invalid student placement';
    end if;
  elsif p_class_id is not null then
    raise exception 'Staff accounts cannot have a student class';
  end if;

  if p_role = 'mentor' then
    if p_workshop_id is null or not exists (
      select 1 from public.workshops where id = p_workshop_id and mentor_id is null
    ) then
      raise exception 'Choose an unassigned workshop';
    end if;
  elsif p_role <> 'student' and p_workshop_id is not null then
    raise exception 'This account cannot have a workshop';
  elsif p_role = 'student' and p_workshop_id is not null and not exists (
    select 1 from public.workshops where id = p_workshop_id
  ) then
    raise exception 'Invalid student workshop';
  end if;

  delete from private.admin_user_provisioning where expires_at <= now();
  insert into private.admin_user_provisioning (email, token, role, class_id, workshop_id, expires_at)
  values (normalized_email, p_token, p_role, p_class_id, p_workshop_id, now() + interval '5 minutes');
end
$$;

create or replace function public.cancel_admin_user_provisioning(p_email text, p_token text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (auth.jwt() ->> 'role') is distinct from 'service_role' then
    raise exception 'Service role required';
  end if;
  delete from private.admin_user_provisioning
  where email = lower(btrim(p_email)) and token = p_token;
end
$$;

revoke all on function public.prepare_admin_user_provisioning(text, text, text, uuid, uuid) from public, anon, authenticated, service_role;
revoke all on function public.cancel_admin_user_provisioning(text, text) from public, anon, authenticated, service_role;
grant execute on function public.prepare_admin_user_provisioning(text, text, text, uuid, uuid) to service_role;
grant execute on function public.cancel_admin_user_provisioning(text, text) to service_role;

create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  provisioned_role text := coalesce(new.raw_app_meta_data ->> 'jobtrain_role', '');
  account_type text := coalesce(new.raw_user_meta_data ->> 'account_type', 'student');
  assigned_class uuid;
  assigned_workshop uuid;
  requested_classes jsonb;
  selected_class_ids uuid[];
  selected_count integer;
  invite_id uuid;
  invite_code text;
  provisioning private.admin_user_provisioning%rowtype;
begin
  select * into provisioning
  from private.admin_user_provisioning
  where email = lower(new.email)
    and token = new.raw_user_meta_data ->> 'jobtrain_provision_token'
    and expires_at > now()
  for update;

  if new.raw_user_meta_data ? 'jobtrain_provision_token' then
    update auth.users
    set raw_user_meta_data = new.raw_user_meta_data - 'jobtrain_provision_token'
    where id = new.id;
  end if;

  if provisioning.email is not null then
    delete from private.admin_user_provisioning
    where email = provisioning.email and token = provisioning.token;
    insert into public.profiles (id, name, email, role, status, class_id, workshop_id)
    values (
      new.id,
      coalesce(nullif(btrim(new.raw_user_meta_data ->> 'name'), ''), split_part(new.email, '@', 1)),
      new.email,
      provisioning.role,
      'active',
      provisioning.class_id,
      case when provisioning.role in ('student', 'mentor') then provisioning.workshop_id else null end
    );
    if provisioning.role = 'mentor' then
      update public.workshops set mentor_id = new.id
      where id = provisioning.workshop_id and mentor_id is null;
      if not found then raise exception 'Workshop was assigned to another mentor'; end if;
    end if;
    return new;
  end if;

  if provisioned_role in ('teacher', 'mentor', 'admin') then
    insert into public.profiles (id, name, email, role, status)
    values (
      new.id,
      coalesce(nullif(btrim(new.raw_user_meta_data ->> 'name'), ''), split_part(new.email, '@', 1)),
      new.email,
      provisioned_role,
      'active'
    );
    return new;
  elsif provisioned_role <> '' then
    raise exception 'Unsupported JobTrain role';
  end if;

  if account_type = 'student' then
    assigned_class := nullif(new.raw_user_meta_data ->> 'class_id', '')::uuid;
    assigned_workshop := nullif(new.raw_user_meta_data ->> 'workshop_id', '')::uuid;
    if assigned_class is null then raise exception 'Choose a class to register as a student'; end if;
    insert into public.profiles (id, name, email, role, status, class_id, workshop_id)
    values (
      new.id,
      coalesce(nullif(btrim(new.raw_user_meta_data ->> 'name'), ''), split_part(new.email, '@', 1)),
      new.email, 'student', 'active', assigned_class, assigned_workshop
    );
    return new;
  end if;

  if account_type <> 'teacher' then raise exception 'Choose a valid account type'; end if;
  invite_code := upper(btrim(new.raw_user_meta_data ->> 'invite_code'));
  requested_classes := new.raw_user_meta_data -> 'class_ids';
  if coalesce(jsonb_typeof(requested_classes), 'null') <> 'array' then
    raise exception 'Select at least one class';
  end if;
  if jsonb_array_length(requested_classes) < 1 then
    raise exception 'Select at least one class';
  end if;
  select array_agg(value::uuid) into selected_class_ids
  from jsonb_array_elements_text(requested_classes) as selected(value);
  select count(distinct class_id) into selected_count from unnest(selected_class_ids) as selected(class_id);
  if selected_count <> cardinality(selected_class_ids) then raise exception 'Duplicate class selection'; end if;
  if selected_count <> (select count(*) from public.classes c where c.id = any(selected_class_ids)) then
    raise exception 'One or more selected classes do not exist';
  end if;
  select id into invite_id from public.invite_codes
  where code = invite_code and used_at is null
  for update;
  if invite_id is null then raise exception 'Invalid or already used invite code'; end if;

  insert into public.profiles (id, name, email, role, status)
  values (
    new.id,
    coalesce(nullif(btrim(new.raw_user_meta_data ->> 'name'), ''), split_part(new.email, '@', 1)),
    new.email, 'teacher', 'pending'
  );
  insert into public.teacher_requested_classes (teacher_id, class_id)
  select new.id, selected.class_id from unnest(selected_class_ids) as selected(class_id);
  update public.invite_codes set used_by = new.id, used_at = now() where id = invite_id;
  insert into public.audit_logs (actor_id, action, target_type, target_id, after)
  values (new.id, 'teacher_invite.redeemed', 'invite_codes', invite_id, jsonb_build_object('used', true));
  return new;
end
$$;
