create or replace function private.detach_workshop_mentor_before_delete()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.mentor_id is not null then
    update public.profiles set workshop_id = null
    where id = old.mentor_id and role = 'mentor' and workshop_id = old.id;
  end if;
  return old;
end
$$;

revoke all on function private.detach_workshop_mentor_before_delete() from public, anon, authenticated;

create trigger workshops_detach_mentor_before_delete
before delete on public.workshops
for each row execute function private.detach_workshop_mentor_before_delete();
