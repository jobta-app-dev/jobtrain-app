-- Lightweight read-only heartbeat for keeping Free-tier Supabase dev projects active.
-- Reads no tables, writes no data, and requires only the publishable key.
create or replace function public.keepalive_ping()
returns json
language sql
security invoker
set search_path = ''
as $$
  select pg_catalog.json_build_object('ok', true, 'checked_at', pg_catalog.now());
$$;

revoke all on function public.keepalive_ping() from public;
grant execute on function public.keepalive_ping() to anon, authenticated;
