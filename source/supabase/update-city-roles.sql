-- =====================================================================
-- JIT ESPORTS — City + district, player roles, team recruiting posts
-- Run once in Supabase → SQL Editor. Safe to run again.
-- =====================================================================

alter table public.profiles add column if not exists city text not null default '' check (char_length(city) <= 30);
alter table public.profiles add column if not exists play_role text not null default '' check (play_role in ('','any','rusher','sniper','support','igl'));
grant update (ign, game_uid, avatar, district, city, play_role) on public.profiles to authenticated;

-- a captain can post "my team needs a sniper / support ..."
create table if not exists public.team_recruit (
  team_id uuid primary key references public.teams(id) on delete cascade,
  mode text not null default 'squad' check (mode in ('duo','squad')),
  roles text[] not null default '{}' check (roles <@ array['any','rusher','sniper','support','igl']::text[] and cardinality(roles) <= 5),
  note text not null default '' check (char_length(note) <= 120),
  updated_at timestamptz not null default now()
);
alter table public.team_recruit enable row level security;
revoke all on public.team_recruit from anon, authenticated;
grant select, insert, update, delete on public.team_recruit to authenticated;
drop policy if exists "read recruit" on public.team_recruit;
create policy "read recruit" on public.team_recruit for select to authenticated using (true);
drop policy if exists "captain posts" on public.team_recruit;
create policy "captain posts" on public.team_recruit for insert to authenticated with check (public.is_captain(team_id));
drop policy if exists "captain edits" on public.team_recruit;
create policy "captain edits" on public.team_recruit for update to authenticated using (public.is_captain(team_id)) with check (public.is_captain(team_id));
drop policy if exists "captain removes" on public.team_recruit;
create policy "captain removes" on public.team_recruit for delete to authenticated using (public.is_captain(team_id) or public.is_admin());

-- join a team straight from its recruiting post (only while the post is fresh and the team has room)
create or replace function public.join_recruit(p_team uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare c text; n int; r uuid;
begin
  if not exists (select 1 from public.team_recruit where team_id = p_team and updated_at > now() - interval '7 days') then
    raise exception 'This team is not recruiting any more.';
  end if;
  if (select count(*) from public.profiles where team_id = p_team) >= 4 then raise exception 'This team is already full.'; end if;
  select code into c from public.team_codes where team_id = p_team;
  if c is null then raise exception 'Team not found.'; end if;
  delete from public.lfg where player_id = auth.uid();
  delete from public.team_invites where team_id = p_team and player_id = auth.uid();
  r := public.join_team(c);
  select count(*) into n from public.profiles where team_id = p_team;
  if n >= 4 then delete from public.team_recruit where team_id = p_team; end if;
  return r;
end $$;
revoke all on function public.join_recruit(uuid) from anon;

do $$
begin
  execute 'alter publication supabase_realtime add table public.team_recruit';
exception when duplicate_object or undefined_object then null;
end $$;
