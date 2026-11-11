create function public.filter_admin_review_queue(
  p_kind text,
  p_status text,
  p_date date,
  p_student_name text,
  p_class_id uuid,
  p_workshop_id uuid
)
returns setof public.review_queue
language plpgsql
stable
security invoker
set search_path = ''
as $$
begin
  if not (select private.is_admin()) then
    raise exception 'Admin access required';
  end if;

  return query
  select rq.*
  from public.review_queue as rq
  join public.profiles as student on student.id = rq.student_id
  where rq.kind = p_kind
    and (p_status is null or rq.status = p_status)
    and (p_date is null or rq.date = p_date)
    and (p_student_name is null or student.name ilike '%' || p_student_name || '%')
    and (p_class_id is null or student.class_id = p_class_id)
    and (p_workshop_id is null or student.workshop_id = p_workshop_id);
end;
$$;

revoke all on function public.filter_admin_review_queue(text, text, date, text, uuid, uuid) from public, anon;
grant execute on function public.filter_admin_review_queue(text, text, date, text, uuid, uuid) to authenticated;
