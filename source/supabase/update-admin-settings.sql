-- =====================================================================
-- ArenaBoard update: admin settings panel (branding, defaults, registration
-- on/off, manage admins in-app). Safe to run more than once.
-- Run in Supabase → SQL Editor → Run.
-- =====================================================================
alter table public.app_settings add column if not exists config jsonb not null default '{}'::jsonb;

-- Is new-player registration open? (admin toggles it in Settings)
create or replace function public.registration_open() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select (config ->> 'regOpen')::boolean from public.app_settings where id = 1), true);
$$;

drop policy if exists "create own profile" on public.profiles;
create policy "create own profile" on public.profiles for insert to authenticated
  with check (id = auth.uid() and role = 'player' and banned = false and trust = 100 and warns = 0
              and team_id is null and public.player_email_ok(game_uid) and public.registration_open());

-- Make / remove admins from inside the app.
create or replace function public.admin_set_role(p_player uuid, p_role text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only.'; end if;
  if p_role not in ('player','admin') then raise exception 'Bad role.'; end if;
  if p_player = auth.uid() and p_role <> 'admin' then raise exception 'You cannot remove your own admin role.'; end if;
  update public.profiles set role = p_role where id = p_player;
  if not found then raise exception 'Player not found.'; end if;
end $$;

revoke all on function public.registration_open() from anon;
revoke all on function public.admin_set_role(uuid, text) from anon;
