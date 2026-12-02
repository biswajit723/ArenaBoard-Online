-- =====================================================================
-- ArenaBoard update: players log in with UID + PIN (admins keep email).
-- Safe to run more than once. Run in Supabase → SQL Editor → Run.
-- =====================================================================

-- A player account's login is tied to its UID: p<UID>@players.arenaboard.app
create or replace function public.player_email_ok(p_uid text) returns boolean
language sql stable security definer set search_path = public, auth as $$
  select coalesce((
    select case when u.email like '%@players.arenaboard.app'
                then u.email = 'p' || p_uid || '@players.arenaboard.app'
                else true end
      from auth.users u where u.id = auth.uid()), false);
$$;

drop policy if exists "create own profile" on public.profiles;
create policy "create own profile" on public.profiles for insert to authenticated
  with check (id = auth.uid() and role = 'player' and banned = false and trust = 100 and warns = 0
              and team_id is null and public.player_email_ok(game_uid));
drop policy if exists "edit own profile" on public.profiles;
create policy "edit own profile" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid() and public.player_email_ok(game_uid));

-- Admin sets a new PIN for a player who forgot it.
create or replace function public.admin_reset_pin(p_player uuid, p_pin text) returns void
language plpgsql security definer set search_path = public, extensions, auth as $$
declare g text;
begin
  if not public.is_admin() then raise exception 'Admins only.'; end if;
  if p_pin !~ '^[0-9]{4,6}$' then raise exception 'PIN must be 4–6 digits.'; end if;
  select game_uid into g from public.profiles where id = p_player;
  if g is null then raise exception 'Player not found.'; end if;
  update auth.users
     set encrypted_password = crypt('AB!' || p_pin || '#' || g, gen_salt('bf')), updated_at = now()
   where id = p_player and email = 'p' || g || '@players.arenaboard.app';
  if not found then raise exception 'This player uses email login — reset it from Supabase → Authentication.'; end if;
end $$;

revoke all on function public.player_email_ok(text) from anon;
revoke all on function public.admin_reset_pin(uuid, text) from anon;
