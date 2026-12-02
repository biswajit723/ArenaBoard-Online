-- =====================================================================
-- ArenaBoard update: invite links (who invited whom) + Founder badge safety.
-- Safe to run more than once. Run in Supabase → SQL Editor → Run.
-- =====================================================================
alter table public.profiles add column if not exists invited_by uuid references public.profiles(id) on delete set null;

-- players may only fill these columns when creating a profile
-- (so nobody can fake their join date to become a "Founder")
revoke insert on public.profiles from authenticated;
grant insert (id, ign, game_uid, invited_by) on public.profiles to authenticated;

drop policy if exists "create own profile" on public.profiles;
create policy "create own profile" on public.profiles for insert to authenticated
  with check (id = auth.uid() and role = 'player' and banned = false and trust = 100 and warns = 0
              and team_id is null and public.player_email_ok(game_uid) and public.registration_open()
              and (invited_by is null or invited_by <> id));
