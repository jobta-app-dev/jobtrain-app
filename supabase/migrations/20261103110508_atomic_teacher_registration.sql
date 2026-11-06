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
begin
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
