-- =====================================================================
-- JIT ESPORTS — Host program, Team finder, No-show penalty, Hunt Jit bounty, Districts
-- Run once in Supabase → SQL Editor. Safe to run again.
-- =====================================================================

-- ---------- new profile columns ----------
alter table public.profiles add column if not exists district text not null default '' check (char_length(district) <= 30);
alter table public.profiles add column if not exists is_host boolean not null default false;
alter table public.profiles add column if not exists noshows int not null default 0;
alter table public.profiles add column if not exists blocked_until timestamptz;
-- players may edit only these columns of their own profile
grant update (ign, game_uid, avatar, district) on public.profiles to authenticated;

alter table public.matches add column if not exists host_id uuid references public.profiles(id) on delete set null;
alter table public.matches add column if not exists bounty boolean not null default false;
create index if not exists matches_host_idx on public.matches (host_id) where host_id is not null;

-- ---------- host helpers ----------
create or replace function public.is_host() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and is_host and not banned);
$$;

create or replace function public.can_manage_match(p_match uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_admin() or (public.is_host() and exists (
    select 1 from public.matches m where m.id = p_match and m.host_id = auth.uid()));
$$;

create or replace function public.host_open_count() returns int
language sql stable security definer set search_path = public as $$
  select count(*)::int from public.matches where host_id = auth.uid() and status = 'scheduled';
$$;

-- hosts can create and run their own single matches (max 5 upcoming at a time)
drop policy if exists "host insert" on public.matches;
create policy "host insert" on public.matches for insert to authenticated
  with check (public.is_host() and host_id = auth.uid() and tournament_id is null and status = 'scheduled'
              and tpl_key is null and bounty = false and coalesce(challenge, false) = false
              and start_at > now() and start_at < now() + interval '14 days'
              and public.host_open_count() < 5);
drop policy if exists "host update" on public.matches;
create policy "host update" on public.matches for update to authenticated
  using (public.is_host() and host_id = auth.uid())
  with check (public.is_host() and host_id = auth.uid() and tournament_id is null and bounty = false);
drop policy if exists "host delete" on public.matches;
create policy "host delete" on public.matches for delete to authenticated
  using (public.is_host() and host_id = auth.uid() and status <> 'completed');

drop policy if exists "host writes rooms" on public.match_rooms;
create policy "host writes rooms" on public.match_rooms for all to authenticated
  using (public.can_manage_match(match_id)) with check (public.can_manage_match(match_id));

-- the host always sees the room of their own match
create or replace function public.room_visible(p_match uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.can_manage_match(p_match) or (
    public.in_match(p_match, auth.uid())
    and exists (
      select 1 from public.matches m, public.app_settings s
      where m.id = p_match and s.id = 1 and m.status = 'scheduled'
        and now() >= m.start_at - make_interval(mins => s.reveal_min)));
$$;

-- results: admin, or the host of this match
create or replace function public.publish_results(p_match uuid, p_rows jsonb, p_flags jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare was text;
begin
  if not public.can_manage_match(p_match) then raise exception 'Only an admin or this match''s host can publish results.'; end if;
  select status into was from public.matches where id = p_match for update;
  if not found then raise exception 'Match not found.'; end if;
  delete from public.results where match_id = p_match;
  insert into public.results (match_id, entry_id, pos, kills, member_kills, pts)
  select p_match, x.entry_id, x.pos, x.kills, coalesce(x.member_kills, '{}'::jsonb), x.pts
    from jsonb_to_recordset(p_rows) as x(entry_id uuid, pos int, kills int, member_kills jsonb, pts int)
   where exists (select 1 from public.match_entries e where e.id = x.entry_id and e.match_id = p_match);
  update public.matches set status = 'completed', flags = coalesce(p_flags, '[]'::jsonb) where id = p_match;
  if was <> 'completed' then
    update public.profiles set trust = greatest(0, trust - 5)
     where id in (select (f ->> 'pid')::uuid from jsonb_array_elements(coalesce(p_flags, '[]'::jsonb)) f where f ->> 'code' = 'f_kills');
  end if;
end $$;

-- ---------- host applications ----------
create table if not exists public.host_apps (
  player_id uuid primary key references public.profiles(id) on delete cascade,
  ig text not null check (char_length(ig) between 2 and 40),
  note text not null default '' check (char_length(note) <= 200),
  steps jsonb not null default '{}'::jsonb,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);
alter table public.host_apps enable row level security;
revoke all on public.host_apps from anon, authenticated;
grant select on public.host_apps to authenticated;
drop policy if exists "own or admin" on public.host_apps;
create policy "own or admin" on public.host_apps for select to authenticated using (player_id = auth.uid() or public.is_admin());

create or replace function public.apply_host(p_ig text, p_note text, p_steps jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare ig text := lower(regexp_replace(coalesce(p_ig, ''), '^@+', ''));
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and not banned) then raise exception 'Make your player profile first.'; end if;
  if exists (select 1 from public.profiles where id = auth.uid() and is_host) then raise exception 'You are already a host.'; end if;
  if ig !~ '^[a-z0-9._]{2,30}$' then raise exception 'Enter your Instagram username.'; end if;
  if coalesce((p_steps ->> 'ig')::boolean, false) = false or coalesce((p_steps ->> 'wa')::boolean, false) = false or coalesce((p_steps ->> 'rules')::boolean, false) = false then
    raise exception 'Finish all the steps first.';
  end if;
  insert into public.host_apps (player_id, ig, note, steps, status, created_at, reviewed_at)
  values (auth.uid(), ig, left(coalesce(p_note, ''), 200), p_steps, 'pending', now(), null)
  on conflict (player_id) do update set ig = excluded.ig, note = excluded.note, steps = excluded.steps,
    status = 'pending', created_at = now(), reviewed_at = null;
end $$;

create or replace function public.admin_host(p_player uuid, p_action text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only.'; end if;
  if p_action = 'approve' then
    update public.profiles set is_host = true where id = p_player;
    if not found then raise exception 'Player not found.'; end if;
    insert into public.host_apps (player_id, ig, status, reviewed_at) values (p_player, 'added-by-admin', 'approved', now())
    on conflict (player_id) do update set status = 'approved', reviewed_at = now();
  elsif p_action = 'reject' then
    update public.host_apps set status = 'rejected', reviewed_at = now() where player_id = p_player;
  elsif p_action = 'revoke' then
    update public.profiles set is_host = false where id = p_player;
    update public.host_apps set status = 'rejected', reviewed_at = now() where player_id = p_player;
  else
    raise exception 'Bad action.';
  end if;
end $$;

-- ---------- no-show penalty ----------
create table if not exists public.noshows (
  match_id uuid not null references public.matches(id) on delete cascade,
  player_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (match_id, player_id)
);
alter table public.noshows enable row level security;
revoke all on public.noshows from anon, authenticated;
grant select on public.noshows to authenticated;
drop policy if exists "read noshows" on public.noshows;
create policy "read noshows" on public.noshows for select to authenticated
  using (player_id = auth.uid() or public.is_admin() or public.can_manage_match(match_id));

create or replace function public.mark_noshows(p_match uuid, p_entries uuid[]) returns int
language plpgsql security definer set search_path = public as $$
declare m public.matches; e record; pid uuid; n int := 0; lim int; days int; cfg jsonb;
begin
  if not public.can_manage_match(p_match) then raise exception 'Only an admin or this match''s host can do this.'; end if;
  select * into m from public.matches where id = p_match;
  if not found then raise exception 'Match not found.'; end if;
  if m.start_at > now() then raise exception 'The match has not started yet.'; end if;
  select coalesce(config, '{}'::jsonb) into cfg from public.app_settings where id = 1;
  lim := greatest(1, coalesce(nullif(cfg ->> 'noShowLimit', '')::int, 3));
  days := greatest(1, coalesce(nullif(cfg ->> 'noShowDays', '')::int, 3));
  for e in select * from public.match_entries where match_id = p_match and id = any(coalesce(p_entries, '{}'::uuid[])) loop
    pid := case when e.kind = 'p' then e.player_id else (select captain from public.teams where id = e.team_id) end;
    if pid is null then continue; end if;
    insert into public.noshows (match_id, player_id) values (p_match, pid) on conflict do nothing;
    if found then
      n := n + 1;
      update public.profiles set noshows = noshows + 1, trust = greatest(0, trust - 10) where id = pid;
      if (select count(*) from public.noshows where player_id = pid and created_at > now() - interval '30 days') >= lim then
        update public.profiles set blocked_until = now() + make_interval(days => days) where id = pid;
      end if;
    end if;
  end loop;
  return n;
end $$;

create or replace function public.admin_clear_block(p_player uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only.'; end if;
  update public.profiles set blocked_until = null where id = p_player;
  delete from public.noshows where player_id = p_player and created_at > now() - interval '30 days';
end $$;

-- blocked players cannot join matches or waitlists themselves
create or replace function public.block_check() returns trigger
language plpgsql security definer set search_path = public as $$
declare who uuid := auth.uid(); until timestamptz;
begin
  if who is null or public.is_admin() then return new; end if;
  if (new.kind = 'p' and new.player_id = who)
     or (new.kind = 't' and exists (select 1 from public.teams t where t.id = new.team_id and t.captain = who)) then
    select blocked_until into until from public.profiles where id = who;
    if until is not null and until > now() then
      raise exception 'You missed too many matches. You can join again after %.',
        to_char(until at time zone 'Asia/Kolkata', 'DD Mon, HH12:MI AM');
    end if;
  end if;
  return new;
end $$;
drop trigger if exists entries_block_check on public.match_entries;
create trigger entries_block_check before insert on public.match_entries for each row execute function public.block_check();
drop trigger if exists waitlist_block_check on public.waitlist;
create trigger waitlist_block_check before insert on public.waitlist for each row execute function public.block_check();

-- ---------- team finder ----------
create table if not exists public.lfg (
  player_id uuid primary key references public.profiles(id) on delete cascade,
  mode text not null check (mode in ('duo','squad')),
  role text not null default 'any' check (role in ('any','rusher','sniper','support','igl')),
  note text not null default '' check (char_length(note) <= 120),
  updated_at timestamptz not null default now()
);
alter table public.lfg enable row level security;
revoke all on public.lfg from anon, authenticated;
grant select, insert, update, delete on public.lfg to authenticated;
drop policy if exists "read lfg" on public.lfg;
create policy "read lfg" on public.lfg for select to authenticated using (true);
drop policy if exists "own lfg add" on public.lfg;
create policy "own lfg add" on public.lfg for insert to authenticated with check (player_id = auth.uid());
drop policy if exists "own lfg edit" on public.lfg;
create policy "own lfg edit" on public.lfg for update to authenticated using (player_id = auth.uid()) with check (player_id = auth.uid());
drop policy if exists "own lfg delete" on public.lfg;
create policy "own lfg delete" on public.lfg for delete to authenticated using (player_id = auth.uid() or public.is_admin());

create table if not exists public.team_invites (
  team_id uuid not null references public.teams(id) on delete cascade,
  player_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (team_id, player_id)
);
alter table public.team_invites enable row level security;
revoke all on public.team_invites from anon, authenticated;
grant select, insert, delete on public.team_invites to authenticated;

create or replace function public.is_captain(p_team uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.teams where id = p_team and captain = auth.uid());
$$;
create or replace function public.team_invite_count(p_team uuid) returns int
language sql stable security definer set search_path = public as $$
  select count(*)::int from public.team_invites where team_id = p_team;
$$;

drop policy if exists "see invites" on public.team_invites;
create policy "see invites" on public.team_invites for select to authenticated
  using (player_id = auth.uid() or public.is_captain(team_id) or public.is_admin());
drop policy if exists "captain invites" on public.team_invites;
create policy "captain invites" on public.team_invites for insert to authenticated
  with check (public.is_captain(team_id) and player_id <> auth.uid() and public.team_invite_count(team_id) < 20);
drop policy if exists "drop invite" on public.team_invites;
create policy "drop invite" on public.team_invites for delete to authenticated
  using (player_id = auth.uid() or public.is_captain(team_id));

create or replace function public.accept_team_invite(p_team uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare c text;
begin
  if not exists (select 1 from public.team_invites where team_id = p_team and player_id = auth.uid()) then
    raise exception 'This invite is no longer valid.';
  end if;
  select code into c from public.team_codes where team_id = p_team;
  if c is null then raise exception 'Team not found.'; end if;
  delete from public.team_invites where team_id = p_team and player_id = auth.uid();
  delete from public.lfg where player_id = auth.uid();
  return public.join_team(c);
end $$;

-- ---------- Hunt Jit bounty ----------
create table if not exists public.bounty_kills (
  match_id uuid not null references public.matches(id) on delete cascade,
  player_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (match_id, player_id)
);
alter table public.bounty_kills enable row level security;
revoke all on public.bounty_kills from anon, authenticated;
grant select on public.bounty_kills to authenticated;
drop policy if exists "read bounty" on public.bounty_kills;
create policy "read bounty" on public.bounty_kills for select to authenticated using (true);

create or replace function public.admin_bounty(p_match uuid, p_players uuid[]) returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not public.is_admin() then raise exception 'Admins only.'; end if;
  if not exists (select 1 from public.matches where id = p_match and bounty) then raise exception 'This is not a Hunt Jit match.'; end if;
  delete from public.bounty_kills where match_id = p_match;
  insert into public.bounty_kills (match_id, player_id)
  select p_match, x from unnest(coalesce(p_players, '{}'::uuid[])) x
   where public.in_match(p_match, x) and x <> auth.uid()
  on conflict do nothing;
  get diagnostics n = row_count;
  return n;
end $$;

-- ---------- permissions on new functions ----------
revoke all on function public.apply_host(text, text, jsonb) from anon;
revoke all on function public.admin_host(uuid, text) from anon;
revoke all on function public.mark_noshows(uuid, uuid[]) from anon;
revoke all on function public.admin_clear_block(uuid) from anon;
revoke all on function public.accept_team_invite(uuid) from anon;
revoke all on function public.admin_bounty(uuid, uuid[]) from anon;
revoke all on function public.block_check() from public, anon, authenticated;

-- live updates for the new tables
do $$
declare t text;
begin
  foreach t in array array['host_apps','noshows','lfg','team_invites','bounty_kills'] loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', t);
    exception when duplicate_object or undefined_object then null;
    end;
  end loop;
end $$;
