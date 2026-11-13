-- Shared locks let submissions run concurrently while serializing them with period edits.
create function private.lock_submission_period()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.training_periods where id = new.period_id for share;
  return new;
end;
$$;
revoke all on function private.lock_submission_period() from public, anon, authenticated;
create trigger attendance_lock_period before insert or update of period_id on public.attendance
for each row execute function private.lock_submission_period();
create trigger reports_lock_period before insert or update of period_id on public.reports
for each row execute function private.lock_submission_period();

create function private.protect_training_period_history()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' and old.is_active then
    raise exception 'Active periods cannot be deleted. Activate another period first.';
  end if;
  if tg_op = 'UPDATE' then
    if new.start_date is not distinct from old.start_date and new.end_date is not distinct from old.end_date then
      return new;
    end if;
  end if;
  if exists (select 1 from public.attendance where period_id = old.id)
     or exists (select 1 from public.reports where period_id = old.id) then
    raise exception 'Periods with attendance or reports cannot be deleted or have their dates changed.';
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;
revoke all on function private.protect_training_period_history() from public, anon, authenticated;
create trigger training_periods_protect_history before update or delete on public.training_periods
for each row execute function private.protect_training_period_history();
