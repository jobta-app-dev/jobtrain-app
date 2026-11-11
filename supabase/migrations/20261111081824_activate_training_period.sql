create or replace function public.set_active_training_period(p_period_id uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if not (select private.is_admin()) then raise exception 'Admin access required'; end if;

  perform 1 from public.training_periods where id = p_period_id for update;
  if not found then raise exception 'Training period not found'; end if;

  update public.training_periods set is_active = false where is_active and id <> p_period_id;
  update public.training_periods set is_active = true where id = p_period_id and not is_active;
end
$$;

revoke all on function public.set_active_training_period(uuid) from public, anon, authenticated;
grant execute on function public.set_active_training_period(uuid) to authenticated;
