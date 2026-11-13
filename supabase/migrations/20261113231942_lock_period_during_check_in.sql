create or replace function private.check_in_today()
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
  where is_active and local_date between start_date and end_date for share;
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

