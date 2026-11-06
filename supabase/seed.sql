-- Development catalog rows. Auth users are created by scripts/seed-dev-users.mjs.
insert into public.majors (name)
select 'JobTrain Development'
where not exists (
  select 1 from public.majors where lower(name) = lower('JobTrain Development')
);

insert into public.classes (name, major_id)
select seed.class_name, major.id
from (values ('Development Class A'), ('Development Class B')) as seed(class_name)
cross join public.majors as major
where lower(major.name) = lower('JobTrain Development')
  and not exists (
    select 1 from public.classes as class
    where class.major_id = major.id and lower(class.name) = lower(seed.class_name)
  );

insert into public.workshops (name, address)
select 'Development Workshop', 'JobTrain development location'
where not exists (
  select 1 from public.workshops where lower(name) = lower('Development Workshop')
);

do $$
declare
  period_id uuid;
  period_start date := date_trunc('year', current_date)::date;
  period_end date := (date_trunc('year', current_date) + interval '1 year - 1 day')::date;
begin
  select id into period_id
  from public.training_periods
  where name = 'Development Training Period'
  limit 1;

  if exists (
    select 1 from public.training_periods
    where is_active and id is distinct from period_id
  ) then
    raise exception 'Deactivate the existing training period before seeding the development period';
  end if;

  if period_id is null then
    insert into public.training_periods (name, start_date, end_date, is_active)
    values ('Development Training Period', period_start, period_end, true);
  else
    update public.training_periods
    set start_date = period_start, end_date = period_end, is_active = true
    where id = period_id;
  end if;
end
$$;
