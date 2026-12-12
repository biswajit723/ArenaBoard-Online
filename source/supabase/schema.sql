-- =====================================================================
-- ArenaBoard — Supabase schema (run ONCE in Supabase → SQL Editor → Run)
-- Free tournaments only: there are no wallets, fees or money tables.
-- Security model:
--   * Everyone must log in. Anonymous users can read nothing.
--   * Players can only change their own name/UID; everything else goes
--     through checked server functions (join match, teams, reports…).
--   * Admin = profiles.role = 'admin' (set with the one-line SQL at the end).
--   * Room ID/password are readable only by admins, or by players entered in
--     that match once the reveal window has opened.
-- =====================================================================
create extension if not exists pgcrypto;

-- ---------- tables ----------
create table if not exists public.app_settings (
  id int primary key default 1 check (id = 1),
  reveal_min int not null default 10 check (reveal_min between 1 and 180),
  season int not null default 1 check (season >= 1),
  archive jsonb not null default '[]'::jsonb
);
insert into public.app_settings (id) values (1) on conflict (id) do nothing;

create table if not exists public.teams (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 24),
  tag text not null check (tag ~ '^[A-Z0-9]{2,4}$'),
  captain uuid,
  created_at timestamptz not null default now()
);

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  ign text not null check (char_length(ign) between 2 and 24),
  game_uid text not null unique check (game_uid ~ '^[0-9]{8,12}$'),
  role text not null default 'player' check (role in ('player','admin')),
  banned boolean not null default false,
  trust int not null default 100 check (trust between 0 and 100),
  warns int not null default 0,
  team_id uuid references public.teams(id) on delete set null,
  created_at timestamptz not null default now()
);

do $$ begin
  alter table public.teams add constraint teams_captain_fk foreign key (captain) references public.profiles(id) on delete set null;
exception when duplicate_object then null; end $$;

create table if not exists public.team_codes (
  team_id uuid primary key references public.teams(id) on delete cascade,
  code text not null unique
);

create table if not exists public.tournaments (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 60),
  mode text not null check (mode in ('solo','duo','squad')),
  slots int not null default 12 check (slots between 2 and 200),
  prize text not null default '',
  sponsor text not null default '',
  gap int not null default 30 check (gap between 5 and 600),
  finals_count int not null default 2 check (finals_count between 1 and 20),
  maps text[] not null default '{Bermuda,Purgatory,Kalahari,Alpine,NeXTerra}',
  stages jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.matches (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 80),
  mode text not null check (mode in ('solo','duo','squad')),
  map text not null default 'Bermuda',
  start_at timestamptz not null,
  slots int not null check (slots between 1 and 200),
  prize text not null default '',
  sponsor text not null default '',
  kill_pts int not null default 1 check (kill_pts between 0 and 20),
  place_pts int[] not null default '{12,9,8,7,6,5,4,3,2,1}',
  min_rating int,
  max_rating int,
  yt text not null default '',
  tournament_id uuid references public.tournaments(id) on delete cascade,
  stage int,
  status text not null default 'scheduled' check (status in ('scheduled','completed','cancelled')),
  season int not null default 1,
  tpl_key text unique,
  flags jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists matches_start_idx on public.matches (start_at);

create table if not exists public.match_rooms (
  match_id uuid primary key references public.matches(id) on delete cascade,
  room_id text not null default '',
  room_pass text not null default ''
);

create table if not exists public.match_entries (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.matches(id) on delete cascade,
  kind text not null check (kind in ('p','t')),
  player_id uuid references public.profiles(id) on delete cascade,
  team_id uuid references public.teams(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (match_id, player_id),
  unique (match_id, team_id),
  check ((kind = 'p' and player_id is not null and team_id is null) or (kind = 't' and team_id is not null and player_id is null))
);
create index if not exists entries_match_idx on public.match_entries (match_id);

create table if not exists public.results (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.matches(id) on delete cascade,
  entry_id uuid not null references public.match_entries(id) on delete cascade,
  pos int not null check (pos >= 1),
  kills int not null default 0 check (kills >= 0),
  member_kills jsonb not null default '{}'::jsonb,
  pts int not null default 0,
  unique (match_id, entry_id)
);

create table if not exists public.templates (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  mode text not null check (mode in ('solo','duo','squad')),
  map text not null default 'Bermuda',
  time text not null check (time ~ '^[0-2][0-9]:[0-5][0-9]$'),
  days int[] not null default '{0,1,2,3,4,5,6}',
  prize text not null default '',
  sponsor text not null default ''
);

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  match_id uuid references public.matches(id) on delete cascade,
  reporter uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  target uuid not null references public.profiles(id) on delete cascade,
  reason text not null check (reason in ('hack','team','abuse','other')),
  evidence text not null default '' check (char_length(evidence) <= 500),
  note text not null default '' check (char_length(note) <= 500),
  status text not null default 'open' check (status in ('open','dismissed','warned','banned')),
  created_at timestamptz not null default now()
);

create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  text text not null check (char_length(text) between 1 and 500),
  created_at timestamptz not null default now()
);

-- ---------- helper functions ----------
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin' and not banned);
$$;

create or replace function public.in_match(p_match uuid, p_user uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.match_entries e
    where e.match_id = p_match
      and (e.player_id = p_user
           or e.team_id = (select team_id from public.profiles where id = p_user)));
$$;

create or replace function public.room_visible(p_match uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_admin() or (
    public.in_match(p_match, auth.uid())
    and exists (
      select 1 from public.matches m, public.app_settings s
      where m.id = p_match and s.id = 1 and m.status = 'scheduled'
        and now() >= m.start_at - make_interval(mins => s.reveal_min)));
$$;

-- ---------- player actions ----------
create or replace function public.join_match(p_match uuid) returns void
language plpgsql security definer set search_path = public as $$
declare me public.profiles; m public.matches; t public.teams; need int;
begin
  select * into me from public.profiles where id = auth.uid();
  if not found then raise exception 'Create your player profile first.'; end if;
  if me.banned then raise exception 'You are banned from tournaments.'; end if;
  select * into m from public.matches where id = p_match for update;
  if not found then raise exception 'Match not found.'; end if;
  if m.tournament_id is not null then raise exception 'Register through the tournament.'; end if;
  if m.status <> 'scheduled' or m.start_at <= now() then raise exception 'Match already started.'; end if;
  if (select count(*) from public.match_entries where match_id = p_match) >= m.slots then raise exception 'Match is full.'; end if;
  if m.mode = 'solo' then
    if public.in_match(p_match, me.id) then raise exception 'Already registered.'; end if;
    insert into public.match_entries (match_id, kind, player_id) values (p_match, 'p', me.id);
  else
    need := case m.mode when 'duo' then 2 else 4 end;
    if me.team_id is null then raise exception 'You need a team for this mode.'; end if;
    select * into t from public.teams where id = me.team_id;
    if t.captain is distinct from me.id then raise exception 'Only the team captain can register the team.'; end if;
    if (select count(*) from public.profiles where team_id = t.id) < need then raise exception 'Your team needs at least % members.', need; end if;
    if exists (select 1 from public.profiles where team_id = t.id and banned) then raise exception 'A team member is banned.'; end if;
    if exists (select 1 from public.match_entries where match_id = p_match and team_id = t.id)
       or exists (select 1 from public.match_entries e join public.profiles p on p.id = e.player_id
                  where e.match_id = p_match and p.team_id = t.id) then
      raise exception 'Already registered.';
    end if;
    insert into public.match_entries (match_id, kind, team_id) values (p_match, 't', t.id);
  end if;
end $$;

create or replace function public.leave_match(p_match uuid) returns void
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  delete from public.match_entries e
  using public.matches m
  where e.match_id = p_match and m.id = e.match_id
    and m.status = 'scheduled' and m.start_at > now() and m.tournament_id is null
    and ((e.kind = 'p' and e.player_id = auth.uid())
      or (e.kind = 't' and e.team_id in (select id from public.teams where captain = auth.uid())));
  get diagnostics n = row_count;
  if n = 0 then raise exception 'Nothing to leave (match started, or only the captain can leave for the team).'; end if;
end $$;

create or replace function public.create_team(p_name text, p_tag text) returns uuid
language plpgsql security definer set search_path = public as $$
declare me public.profiles; tid uuid;
begin
  select * into me from public.profiles where id = auth.uid();
  if not found then raise exception 'Create your player profile first.'; end if;
  if me.team_id is not null then raise exception 'Leave your current team first.'; end if;
  insert into public.teams (name, tag, captain) values (trim(p_name), upper(trim(p_tag)), me.id) returning id into tid;
  insert into public.team_codes (team_id, code) values (tid, upper(substr(md5(gen_random_uuid()::text), 1, 6)));
  update public.profiles set team_id = tid where id = me.id;
  return tid;
end $$;

create or replace function public.join_team(p_code text) returns uuid
language plpgsql security definer set search_path = public as $$
declare me public.profiles; tid uuid;
begin
  select * into me from public.profiles where id = auth.uid();
  if not found then raise exception 'Create your player profile first.'; end if;
  if me.team_id is not null then raise exception 'Leave your current team first.'; end if;
  select team_id into tid from public.team_codes where code = upper(trim(p_code));
  if tid is null then raise exception 'Invalid code.'; end if;
  perform 1 from public.teams where id = tid for update;
  if (select count(*) from public.profiles where team_id = tid) >= 4 then raise exception 'Team is full (max 4).'; end if;
  update public.profiles set team_id = tid where id = me.id;
  return tid;
end $$;

create or replace function public.leave_team() returns void
language plpgsql security definer set search_path = public as $$
declare me public.profiles; nxt uuid;
begin
  select * into me from public.profiles where id = auth.uid();
  if me.team_id is null then return; end if;
  update public.profiles set team_id = null where id = me.id;
  select id into nxt from public.profiles where team_id = me.team_id order by created_at limit 1;
  if nxt is null then
    delete from public.teams where id = me.team_id;
  else
    update public.teams set captain = nxt where id = me.team_id and captain = me.id;
  end if;
end $$;

create or replace function public.register_tournament(p_tid uuid) returns void
language plpgsql security definer set search_path = public as $$
declare me public.profiles; tr public.tournaments; st jsonb; ref jsonb; need int; mid text;
begin
  select * into me from public.profiles where id = auth.uid();
  if not found then raise exception 'Create your player profile first.'; end if;
  if me.banned then raise exception 'You are banned from tournaments.'; end if;
  select * into tr from public.tournaments where id = p_tid for update;
  if not found then raise exception 'Tournament not found.'; end if;
  st := tr.stages -> 0;
  if jsonb_array_length(tr.stages) > 1 or to_timestamp((st ->> 'start')::bigint / 1000.0) <= now() then
    raise exception 'Registration closed.';
  end if;
  if tr.mode = 'solo' then
    ref := jsonb_build_object('k', 'p', 'id', me.id);
  else
    need := case tr.mode when 'duo' then 2 else 4 end;
    if me.team_id is null then raise exception 'You need a team for this mode.'; end if;
    if (select captain from public.teams where id = me.team_id) is distinct from me.id then raise exception 'Only the team captain can register the team.'; end if;
    if (select count(*) from public.profiles where team_id = me.team_id) < need then raise exception 'Your team needs at least % members.', need; end if;
    if exists (select 1 from public.profiles where team_id = me.team_id and banned) then raise exception 'A team member is banned.'; end if;
    ref := jsonb_build_object('k', 't', 'id', me.team_id);
  end if;
  if (st -> 'entrants') @> jsonb_build_array(ref) then raise exception 'Already registered.'; end if;
  if jsonb_array_length(st -> 'entrants') >= tr.slots then raise exception 'Tournament is full.'; end if;
  update public.tournaments
     set stages = jsonb_set(stages, '{0,entrants}', (st -> 'entrants') || jsonb_build_array(ref))
   where id = p_tid;
  for mid in select jsonb_array_elements_text(st -> 'matchIds') loop
    insert into public.match_entries (match_id, kind, player_id, team_id)
    select m.id, ref ->> 'k',
           case when ref ->> 'k' = 'p' then (ref ->> 'id')::uuid end,
           case when ref ->> 'k' = 't' then (ref ->> 'id')::uuid end
      from public.matches m where m.id = mid::uuid and m.status = 'scheduled'
    on conflict do nothing;
    update public.matches set slots = greatest(slots, (select count(*) from public.match_entries where match_id = mid::uuid))
     where id = mid::uuid;
  end loop;
end $$;

-- ---------- admin actions ----------
create or replace function public.publish_results(p_match uuid, p_rows jsonb, p_flags jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare was text;
begin
  if not public.is_admin() then raise exception 'Admins only.'; end if;
  select status into was from public.matches where id = p_match for update;
  if not found then raise exception 'Match not found.'; end if;
  delete from public.results where match_id = p_match;
  insert into public.results (match_id, entry_id, pos, kills, member_kills, pts)
  select p_match, x.entry_id, x.pos, x.kills, coalesce(x.member_kills, '{}'::jsonb), x.pts
    from jsonb_to_recordset(p_rows) as x(entry_id uuid, pos int, kills int, member_kills jsonb, pts int);
  update public.matches set status = 'completed', flags = coalesce(p_flags, '[]'::jsonb) where id = p_match;
  if was <> 'completed' then
    update public.profiles set trust = greatest(0, trust - 5)
     where id in (select (f ->> 'pid')::uuid from jsonb_array_elements(coalesce(p_flags, '[]'::jsonb)) f where f ->> 'code' = 'f_kills');
  end if;
end $$;

create or replace function public.admin_set_ban(p_player uuid, p_banned boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only.'; end if;
  if p_player = auth.uid() then raise exception 'You cannot ban yourself.'; end if;
  update public.profiles set banned = p_banned, trust = case when p_banned then least(trust, 30) else trust end where id = p_player;
end $$;

create or replace function public.admin_report(p_report uuid, p_action text) returns void
language plpgsql security definer set search_path = public as $$
declare r public.reports;
begin
  if not public.is_admin() then raise exception 'Admins only.'; end if;
  if p_action not in ('dismiss','warn','ban') then raise exception 'Bad action.'; end if;
  select * into r from public.reports where id = p_report for update;
  if not found then raise exception 'Report not found.'; end if;
  update public.reports set status = case p_action when 'dismiss' then 'dismissed' when 'warn' then 'warned' else 'banned' end where id = p_report;
  if p_action = 'warn' then
    update public.profiles set warns = warns + 1, trust = greatest(0, trust - 15), banned = banned or warns + 1 >= 3 where id = r.target;
  elsif p_action = 'ban' then
    update public.profiles set banned = true, trust = greatest(0, trust - 50) where id = r.target;
  end if;
end $$;

-- ---------- privileges ----------
revoke all on all tables in schema public from anon;
revoke all on all functions in schema public from anon;
revoke insert, update, delete, truncate on all tables in schema public from authenticated;
grant select on all tables in schema public to authenticated;
grant insert on public.profiles to authenticated;
grant update (ign, game_uid) on public.profiles to authenticated;
grant insert on public.reports to authenticated;
grant insert, update, delete on public.matches, public.match_rooms, public.match_entries, public.results,
  public.tournaments, public.templates, public.announcements to authenticated;
grant update on public.app_settings to authenticated;

-- ---------- row level security ----------
alter table public.app_settings enable row level security;
alter table public.teams enable row level security;
alter table public.profiles enable row level security;
alter table public.team_codes enable row level security;
alter table public.tournaments enable row level security;
alter table public.matches enable row level security;
alter table public.match_rooms enable row level security;
alter table public.match_entries enable row level security;
alter table public.results enable row level security;
alter table public.templates enable row level security;
alter table public.reports enable row level security;
alter table public.announcements enable row level security;

do $$
declare t text;
begin
  -- readable by every logged-in user; writable by admins only
  foreach t in array array['app_settings','tournaments','matches','match_entries','results','templates','announcements'] loop
    execute format('drop policy if exists "read all" on public.%I', t);
    execute format('create policy "read all" on public.%I for select to authenticated using (true)', t);
    execute format('drop policy if exists "admin insert" on public.%I', t);
    execute format('create policy "admin insert" on public.%I for insert to authenticated with check (public.is_admin())', t);
    execute format('drop policy if exists "admin update" on public.%I', t);
    execute format('create policy "admin update" on public.%I for update to authenticated using (public.is_admin()) with check (public.is_admin())', t);
    execute format('drop policy if exists "admin delete" on public.%I', t);
    execute format('create policy "admin delete" on public.%I for delete to authenticated using (public.is_admin())', t);
  end loop;
end $$;

drop policy if exists "read teams" on public.teams;
create policy "read teams" on public.teams for select to authenticated using (true);

drop policy if exists "read profiles" on public.profiles;
create policy "read profiles" on public.profiles for select to authenticated using (true);
drop policy if exists "create own profile" on public.profiles;
create policy "create own profile" on public.profiles for insert to authenticated
  with check (id = auth.uid() and role = 'player' and banned = false and trust = 100 and warns = 0 and team_id is null);
drop policy if exists "edit own profile" on public.profiles;
create policy "edit own profile" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists "member reads code" on public.team_codes;
create policy "member reads code" on public.team_codes for select to authenticated
  using (public.is_admin() or team_id = (select team_id from public.profiles where id = auth.uid()));

drop policy if exists "room when revealed" on public.match_rooms;
create policy "room when revealed" on public.match_rooms for select to authenticated using (public.room_visible(match_id));
drop policy if exists "admin writes rooms" on public.match_rooms;
create policy "admin writes rooms" on public.match_rooms for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "read own or admin" on public.reports;
create policy "read own or admin" on public.reports for select to authenticated using (public.is_admin() or reporter = auth.uid());
drop policy if exists "file report" on public.reports;
create policy "file report" on public.reports for insert to authenticated
  with check (reporter = auth.uid() and status = 'open' and target <> auth.uid()
              and not exists (select 1 from public.profiles where id = auth.uid() and banned));

-- ---------- player login (UID + PIN) ----------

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

-- ---------- admin settings ----------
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

-- ---------- admin UID can be shared ----------
alter table public.profiles drop constraint if exists profiles_game_uid_key;
create unique index if not exists profiles_player_uid_uniq on public.profiles (game_uid) where role = 'player';

-- ---------- crazy update ----------

-- ---------- avatar ----------
alter table public.profiles add column if not exists avatar text not null default '' check (char_length(avatar) <= 16);
grant update (ign, game_uid, avatar) on public.profiles to authenticated;

-- ---------- daily check-in (Indian date) ----------
create table if not exists public.checkins (
  player_id uuid not null references public.profiles(id) on delete cascade,
  day date not null,
  primary key (player_id, day)
);
alter table public.checkins enable row level security;
grant select on public.checkins to authenticated;
drop policy if exists "read checkins" on public.checkins;
create policy "read checkins" on public.checkins for select to authenticated using (true);

create or replace function public.daily_checkin() returns int
language plpgsql security definer set search_path = public as $$
declare today date := (now() at time zone 'Asia/Kolkata')::date; d date; streak int := 0;
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and not banned) then raise exception 'Create your player profile first.'; end if;
  insert into public.checkins (player_id, day) values (auth.uid(), today) on conflict do nothing;
  d := today;
  while exists (select 1 from public.checkins where player_id = auth.uid() and day = d) loop
    streak := streak + 1; d := d - 1;
  end loop;
  return streak;
end $$;

-- ---------- live standings + challenge flag on matches ----------
alter table public.matches add column if not exists live jsonb;
alter table public.matches add column if not exists challenge boolean not null default false;

-- ---------- MVP votes ----------
create table if not exists public.mvp_votes (
  match_id uuid not null references public.matches(id) on delete cascade,
  voter uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  target uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (match_id, voter)
);
alter table public.mvp_votes enable row level security;
grant select, insert on public.mvp_votes to authenticated;
drop policy if exists "read votes" on public.mvp_votes;
create policy "read votes" on public.mvp_votes for select to authenticated using (true);
drop policy if exists "vote once" on public.mvp_votes;
create policy "vote once" on public.mvp_votes for insert to authenticated
  with check (voter = auth.uid() and target <> voter
              and public.in_match(match_id, voter) and public.in_match(match_id, target)
              and exists (select 1 from public.matches m where m.id = match_id and m.status = 'completed')
              and not exists (select 1 from public.profiles where id = auth.uid() and banned));

-- ---------- clips wall ----------
create table if not exists public.clips (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  url text not null check (url ~* '^https://(www\.|m\.)?(youtube\.com|youtu\.be)/' and char_length(url) <= 300),
  title text not null default '' check (char_length(title) <= 80),
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz not null default now()
);
alter table public.clips enable row level security;
grant select, insert, delete on public.clips to authenticated;
grant update (status) on public.clips to authenticated;
drop policy if exists "see clips" on public.clips;
create policy "see clips" on public.clips for select to authenticated
  using (status = 'approved' or player_id = auth.uid() or public.is_admin());
drop policy if exists "post clip" on public.clips;
create policy "post clip" on public.clips for insert to authenticated
  with check (player_id = auth.uid() and status = 'pending'
              and not exists (select 1 from public.profiles where id = auth.uid() and banned)
              and (select count(*) from public.clips c where c.player_id = auth.uid() and c.status = 'pending') < 5);
drop policy if exists "admin reviews clip" on public.clips;
create policy "admin reviews clip" on public.clips for update to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "delete clip" on public.clips;
create policy "delete clip" on public.clips for delete to authenticated using (player_id = auth.uid() or public.is_admin());

create table if not exists public.clip_likes (
  clip_id uuid not null references public.clips(id) on delete cascade,
  player_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  primary key (clip_id, player_id)
);
alter table public.clip_likes enable row level security;
grant select, insert, delete on public.clip_likes to authenticated;
drop policy if exists "read likes" on public.clip_likes;
create policy "read likes" on public.clip_likes for select to authenticated using (true);
drop policy if exists "like" on public.clip_likes;
create policy "like" on public.clip_likes for insert to authenticated with check (player_id = auth.uid());
drop policy if exists "unlike" on public.clip_likes;
create policy "unlike" on public.clip_likes for delete to authenticated using (player_id = auth.uid());

-- ---------- team vs team challenges ----------
create table if not exists public.challenges (
  id uuid primary key default gen_random_uuid(),
  from_team uuid not null references public.teams(id) on delete cascade,
  to_team uuid not null references public.teams(id) on delete cascade,
  mode text not null check (mode in ('duo','squad')),
  start_at timestamptz not null,
  message text not null default '' check (char_length(message) <= 140),
  status text not null default 'pending' check (status in ('pending','accepted','declined','cancelled')),
  match_id uuid references public.matches(id) on delete set null,
  created_at timestamptz not null default now()
);
alter table public.challenges enable row level security;
grant select on public.challenges to authenticated;
drop policy if exists "read challenges" on public.challenges;
create policy "read challenges" on public.challenges for select to authenticated using (true);

create or replace function public.create_challenge(p_to uuid, p_mode text, p_start timestamptz, p_msg text) returns uuid
language plpgsql security definer set search_path = public as $$
declare me public.profiles; my_team uuid; cid uuid;
begin
  select * into me from public.profiles where id = auth.uid();
  if not found or me.banned then raise exception 'Not allowed.'; end if;
  select id into my_team from public.teams where captain = me.id;
  if my_team is null then raise exception 'Only a team captain can send a challenge.'; end if;
  if p_to = my_team then raise exception 'You cannot challenge your own team.'; end if;
  if not exists (select 1 from public.teams where id = p_to) then raise exception 'Team not found.'; end if;
  if p_mode not in ('duo','squad') then raise exception 'Bad mode.'; end if;
  if p_start < now() + interval '10 minutes' or p_start > now() + interval '14 days' then raise exception 'Pick a time between 10 minutes and 14 days from now.'; end if;
  if (select count(*) from public.challenges where from_team = my_team and status = 'pending') >= 3 then raise exception 'You already have 3 pending challenges.'; end if;
  insert into public.challenges (from_team, to_team, mode, start_at, message)
  values (my_team, p_to, p_mode, p_start, left(coalesce(p_msg, ''), 140)) returning id into cid;
  return cid;
end $$;

create or replace function public.respond_challenge(p_id uuid, p_accept boolean) returns uuid
language plpgsql security definer set search_path = public as $$
declare c public.challenges; a public.teams; b public.teams; mid uuid; s int;
begin
  select * into c from public.challenges where id = p_id for update;
  if not found or c.status <> 'pending' then raise exception 'Challenge is not open.'; end if;
  select * into b from public.teams where id = c.to_team;
  if b.captain is distinct from auth.uid() then raise exception 'Only the challenged team captain can answer.'; end if;
  if not p_accept then update public.challenges set status = 'declined' where id = p_id; return null; end if;
  if c.start_at <= now() then raise exception 'This challenge time has passed.'; end if;
  select * into a from public.teams where id = c.from_team;
  select season into s from public.app_settings where id = 1;
  insert into public.matches (title, mode, start_at, slots, prize, season, challenge)
  values (a.tag || ' vs ' || b.tag, c.mode, c.start_at, 2, 'Team challenge', coalesce(s, 1), true) returning id into mid;
  insert into public.match_entries (match_id, kind, team_id) values (mid, 't', a.id), (mid, 't', b.id);
  update public.challenges set status = 'accepted', match_id = mid where id = p_id;
  return mid;
end $$;

create or replace function public.cancel_challenge(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.challenges set status = 'cancelled'
   where id = p_id and status = 'pending' and from_team in (select id from public.teams where captain = auth.uid());
  if not found then raise exception 'Nothing to cancel.'; end if;
end $$;

-- captains of a challenge match can set its room themselves
create or replace function public.set_challenge_room(p_match uuid, p_room text, p_pass text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.matches m where m.id = p_match and m.challenge and m.status = 'scheduled') then raise exception 'Not a challenge match.'; end if;
  if not exists (select 1 from public.match_entries e join public.teams t on t.id = e.team_id
                 where e.match_id = p_match and t.captain = auth.uid()) then raise exception 'Only a captain in this match can set the room.'; end if;
  insert into public.match_rooms (match_id, room_id, room_pass) values (p_match, left(p_room, 40), left(p_pass, 40))
  on conflict (match_id) do update set room_id = excluded.room_id, room_pass = excluded.room_pass;
end $$;

-- ---------- match lobby chat ----------
create table if not exists public.chat (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.matches(id) on delete cascade,
  player_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  text text not null check (char_length(text) between 1 and 300),
  created_at timestamptz not null default now()
);
create index if not exists chat_match_idx on public.chat (match_id, created_at);
alter table public.chat enable row level security;
grant select, insert, delete on public.chat to authenticated;
drop policy if exists "read lobby" on public.chat;
create policy "read lobby" on public.chat for select to authenticated using (public.is_admin() or public.in_match(match_id, auth.uid()));
drop policy if exists "talk in lobby" on public.chat;
create policy "talk in lobby" on public.chat for insert to authenticated
  with check (player_id = auth.uid() and (public.is_admin() or public.in_match(match_id, auth.uid()))
              and not exists (select 1 from public.profiles where id = auth.uid() and banned)
              and not exists (select 1 from public.chat c where c.player_id = auth.uid() and c.created_at > now() - interval '2 seconds'));
drop policy if exists "admin deletes chat" on public.chat;
create policy "admin deletes chat" on public.chat for delete to authenticated using (public.is_admin() or player_id = auth.uid());

revoke all on function public.daily_checkin() from anon;
revoke all on function public.create_challenge(uuid, text, timestamptz, text) from anon;
revoke all on function public.respond_challenge(uuid, boolean) from anon;
revoke all on function public.cancel_challenge(uuid) from anon;
revoke all on function public.set_challenge_room(uuid, text, text) from anon;

do $$
declare t text;
begin
  foreach t in array array['checkins','mvp_votes','clips','clip_likes','challenges','chat'] loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', t);
    exception when duplicate_object or undefined_object then null;
    end;
  end loop;
end $$;

-- ---------- invites ----------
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

-- ---------- check-in, waitlist, push ----------

-- ---------- check-in + waitlist ----------
alter table public.match_entries add column if not exists checked_in boolean not null default false;
alter table public.matches add column if not exists released boolean not null default false;

create table if not exists public.waitlist (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.matches(id) on delete cascade,
  kind text not null check (kind in ('p','t')),
  player_id uuid references public.profiles(id) on delete cascade,
  team_id uuid references public.teams(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (match_id, player_id),
  unique (match_id, team_id)
);
alter table public.waitlist enable row level security;
grant select on public.waitlist to authenticated;
drop policy if exists "read waitlist" on public.waitlist;
create policy "read waitlist" on public.waitlist for select to authenticated using (true);

-- check-in settings (admin changes them in Settings): on/off, opens N min before, releases no-shows N min before
create or replace function public.ci_cfg(out c_on boolean, out c_open int, out c_rel int)
language sql stable security definer set search_path = public as $$
  select coalesce((config ->> 'checkinOn')::boolean, true),
         greatest(2, coalesce((config ->> 'checkinOpen')::int, 15)),
         greatest(1, coalesce((config ->> 'checkinRelease')::int, 5))
    from public.app_settings where id = 1;
$$;

-- move people from the waitlist into free slots, first come first served
create or replace function public.promote_waitlist(p_match uuid, p_checked boolean) returns int
language plpgsql security definer set search_path = public as $$
declare m public.matches; free int; w public.waitlist; n int := 0;
begin
  select * into m from public.matches where id = p_match;
  free := m.slots - (select count(*) from public.match_entries where match_id = p_match);
  for w in select * from public.waitlist where match_id = p_match order by created_at loop
    exit when free <= 0;
    if w.kind = 'p' then
      if exists (select 1 from public.profiles where id = w.player_id and banned) or public.in_match(p_match, w.player_id) then
        delete from public.waitlist where id = w.id; continue;
      end if;
      insert into public.match_entries (match_id, kind, player_id, checked_in) values (p_match, 'p', w.player_id, p_checked);
    else
      if exists (select 1 from public.profiles where team_id = w.team_id and banned)
         or exists (select 1 from public.match_entries where match_id = p_match and team_id = w.team_id) then
        delete from public.waitlist where id = w.id; continue;
      end if;
      insert into public.match_entries (match_id, kind, team_id, checked_in) values (p_match, 't', w.team_id, p_checked);
    end if;
    delete from public.waitlist where id = w.id;
    free := free - 1; n := n + 1;
  end loop;
  return n;
end $$;

-- same rules as before, plus: joining removes you from that match's waitlist
create or replace function public.join_match(p_match uuid) returns void
language plpgsql security definer set search_path = public as $$
declare me public.profiles; m public.matches; t public.teams; need int;
begin
  select * into me from public.profiles where id = auth.uid();
  if not found then raise exception 'Create your player profile first.'; end if;
  if me.banned then raise exception 'You are banned from tournaments.'; end if;
  select * into m from public.matches where id = p_match for update;
  if not found then raise exception 'Match not found.'; end if;
  if m.tournament_id is not null then raise exception 'Register through the tournament.'; end if;
  if m.status <> 'scheduled' or m.start_at <= now() then raise exception 'Match already started.'; end if;
  if (select count(*) from public.match_entries where match_id = p_match) >= m.slots then raise exception 'Match is full.'; end if;
  if m.mode = 'solo' then
    if public.in_match(p_match, me.id) then raise exception 'Already registered.'; end if;
    insert into public.match_entries (match_id, kind, player_id, checked_in) values (p_match, 'p', me.id, m.released);
    delete from public.waitlist where match_id = p_match and player_id = me.id;
  else
    need := case m.mode when 'duo' then 2 else 4 end;
    if me.team_id is null then raise exception 'You need a team for this mode.'; end if;
    select * into t from public.teams where id = me.team_id;
    if t.captain is distinct from me.id then raise exception 'Only the team captain can register the team.'; end if;
    if (select count(*) from public.profiles where team_id = t.id) < need then raise exception 'Your team needs at least % members.', need; end if;
    if exists (select 1 from public.profiles where team_id = t.id and banned) then raise exception 'A team member is banned.'; end if;
    if exists (select 1 from public.match_entries where match_id = p_match and team_id = t.id)
       or exists (select 1 from public.match_entries e join public.profiles p on p.id = e.player_id
                  where e.match_id = p_match and p.team_id = t.id) then
      raise exception 'Already registered.';
    end if;
    insert into public.match_entries (match_id, kind, team_id, checked_in) values (p_match, 't', t.id, m.released);
    delete from public.waitlist where match_id = p_match and team_id = t.id;
  end if;
end $$;

-- leaving frees a slot: the first person on the waitlist gets it right away
create or replace function public.leave_match(p_match uuid) returns void
language plpgsql security definer set search_path = public as $$
declare n int; m public.matches;
begin
  delete from public.match_entries e
  using public.matches mm
  where e.match_id = p_match and mm.id = e.match_id
    and mm.status = 'scheduled' and mm.start_at > now() and mm.tournament_id is null
    and ((e.kind = 'p' and e.player_id = auth.uid())
      or (e.kind = 't' and e.team_id in (select id from public.teams where captain = auth.uid())));
  get diagnostics n = row_count;
  if n = 0 then raise exception 'Nothing to leave (match started, or only the captain can leave for the team).'; end if;
  select * into m from public.matches where id = p_match;
  perform public.promote_waitlist(p_match, m.released);
end $$;

create or replace function public.checkin_match(p_match uuid) returns void
language plpgsql security definer set search_path = public as $$
declare m public.matches; c record; n int;
begin
  select * into c from public.ci_cfg();
  select * into m from public.matches where id = p_match;
  if not found then raise exception 'Match not found.'; end if;
  if not c.c_on or m.tournament_id is not null or m.challenge then raise exception 'This match has no check-in.'; end if;
  if m.status <> 'scheduled' or now() >= m.start_at then raise exception 'Match already started.'; end if;
  if now() < m.start_at - make_interval(mins => c.c_open) then raise exception 'Check-in opens % minutes before start.', c.c_open; end if;
  update public.match_entries set checked_in = true
   where match_id = p_match and (player_id = auth.uid() or team_id = (select team_id from public.profiles where id = auth.uid()));
  get diagnostics n = row_count;
  if n = 0 then raise exception 'You are not in this match.'; end if;
end $$;

create or replace function public.join_waitlist(p_match uuid) returns int
language plpgsql security definer set search_path = public as $$
declare me public.profiles; m public.matches; t public.teams; need int;
begin
  select * into me from public.profiles where id = auth.uid();
  if not found then raise exception 'Create your player profile first.'; end if;
  if me.banned then raise exception 'You are banned from tournaments.'; end if;
  select * into m from public.matches where id = p_match;
  if not found or m.tournament_id is not null or m.challenge then raise exception 'This match has no waitlist.'; end if;
  if m.status <> 'scheduled' or m.start_at <= now() then raise exception 'Match already started.'; end if;
  if (select count(*) from public.match_entries where match_id = p_match) < m.slots then raise exception 'Slots are open — just join the match.'; end if;
  if (select count(*) from public.waitlist where match_id = p_match) >= 50 then raise exception 'Waitlist is full.'; end if;
  if m.mode = 'solo' then
    if public.in_match(p_match, me.id) then raise exception 'Already registered.'; end if;
    insert into public.waitlist (match_id, kind, player_id) values (p_match, 'p', me.id) on conflict do nothing;
  else
    need := case m.mode when 'duo' then 2 else 4 end;
    if me.team_id is null then raise exception 'You need a team for this mode.'; end if;
    select * into t from public.teams where id = me.team_id;
    if t.captain is distinct from me.id then raise exception 'Only the team captain can register the team.'; end if;
    if (select count(*) from public.profiles where team_id = t.id) < need then raise exception 'Your team needs at least % members.', need; end if;
    if exists (select 1 from public.match_entries where match_id = p_match and team_id = t.id) then raise exception 'Already registered.'; end if;
    insert into public.waitlist (match_id, kind, team_id) values (p_match, 't', t.id) on conflict do nothing;
  end if;
  return (select count(*) from public.waitlist where match_id = p_match);
end $$;

create or replace function public.leave_waitlist(p_match uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  delete from public.waitlist where match_id = p_match
    and (player_id = auth.uid() or team_id in (select id from public.teams where captain = auth.uid()));
end $$;

-- After the check-in deadline: if people are waiting, players who did not check in give their slots to them.
-- Anyone's app may call this; it only works once per match and only after the deadline.
create or replace function public.release_noshows(p_match uuid) returns int
language plpgsql security definer set search_path = public as $$
declare m public.matches; c record; removed int;
begin
  select * into c from public.ci_cfg();
  if not c.c_on then return 0; end if;
  select * into m from public.matches where id = p_match for update;
  if not found or m.released or m.status <> 'scheduled' or m.tournament_id is not null or m.challenge then return 0; end if;
  if now() < m.start_at - make_interval(mins => c.c_rel) then return 0; end if;
  -- only make room for people who are actually waiting (latest joiners who did not check in go first)
  delete from public.match_entries where id in (
    select id from public.match_entries where match_id = p_match and not checked_in
    order by created_at desc limit (select count(*) from public.waitlist where match_id = p_match));
  get diagnostics removed = row_count;
  update public.matches set released = true where id = p_match;
  perform public.promote_waitlist(p_match, true);
  return removed;
end $$;

revoke all on function public.promote_waitlist(uuid, boolean) from public, anon, authenticated;
revoke all on function public.checkin_match(uuid) from anon;
revoke all on function public.join_waitlist(uuid) from anon;
revoke all on function public.leave_waitlist(uuid) from anon;
revoke all on function public.release_noshows(uuid) from anon;

-- ---------- push notifications ----------
-- Phones that turned on notifications. Only the server (Edge Function) can read this table.
create table if not exists public.push_subs (
  endpoint text primary key,
  player_id uuid not null references public.profiles(id) on delete cascade,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);
alter table public.push_subs enable row level security;
revoke all on public.push_subs from anon, authenticated;

create or replace function public.save_push_sub(p_endpoint text, p_p256dh text, p_auth text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.profiles where id = auth.uid()) then raise exception 'Create your player profile first.'; end if;
  if p_endpoint !~ '^https://' or char_length(p_endpoint) > 1000 then raise exception 'Bad subscription.'; end if;
  insert into public.push_subs (endpoint, player_id, p256dh, auth) values (p_endpoint, auth.uid(), p_p256dh, p_auth)
  on conflict (endpoint) do update set player_id = excluded.player_id, p256dh = excluded.p256dh, auth = excluded.auth, created_at = now();
end $$;

create or replace function public.remove_push_sub(p_endpoint text) returns void
language plpgsql security definer set search_path = public as $$
begin
  delete from public.push_subs where endpoint = p_endpoint and player_id = auth.uid();
end $$;

create or replace function public.my_push_count() returns int
language sql stable security definer set search_path = public as $$
  select count(*)::int from public.push_subs where player_id = auth.uid();
$$;

revoke all on function public.save_push_sub(text, text, text) from anon;
revoke all on function public.remove_push_sub(text) from anon;
revoke all on function public.my_push_count() from anon;

do $$
begin
  begin execute 'alter publication supabase_realtime add table public.waitlist';
  exception when duplicate_object or undefined_object then null; end;
end $$;

-- ---------- team switch ----------
create or replace function public.join_team(p_code text) returns uuid
language plpgsql security definer set search_path = public as $$
declare me public.profiles; tid uuid; old uuid; nxt uuid;
begin
  select * into me from public.profiles where id = auth.uid();
  if not found then raise exception 'Create your player profile first.'; end if;
  if me.banned then raise exception 'You are banned from tournaments.'; end if;
  select team_id into tid from public.team_codes where code = upper(trim(p_code));
  if tid is null then raise exception 'Invalid code.'; end if;
  if me.team_id = tid then raise exception 'You are already in this team.'; end if;
  perform 1 from public.teams where id = tid for update;
  if (select count(*) from public.profiles where team_id = tid) >= 4 then raise exception 'Team is full (max 4).'; end if;
  old := me.team_id;
  update public.profiles set team_id = tid where id = me.id;
  -- tidy up the team you left: delete it if empty, otherwise pass on the captain role
  if old is not null then
    select id into nxt from public.profiles where team_id = old order by created_at limit 1;
    if nxt is null then
      delete from public.teams where id = old;
    else
      update public.teams set captain = nxt where id = old and captain = me.id;
    end if;
  end if;
  return tid;
end $$;
revoke all on function public.join_team(text) from anon;

-- ---------- auto social posting ----------

create table if not exists public.social_queue (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('match','tourney','results','reminder','founder','weekly','custom')),
  ref_id uuid,
  image_url text not null check (image_url like 'https://%' and char_length(image_url) <= 600),
  caption text not null default '' check (char_length(caption) <= 2200),
  short text not null default '' check (char_length(short) <= 1000),
  link text not null default '' check (link = '' or (link like 'https://%' and char_length(link) <= 300)),
  status text not null default 'queued' check (status in ('queued','sending','done','partial','failed')),
  result jsonb not null default '{}'::jsonb,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create index if not exists social_queue_ref_idx on public.social_queue (kind, ref_id);
create unique index if not exists social_queue_one_reminder on public.social_queue (ref_id) where kind = 'reminder';

alter table public.social_queue enable row level security;
drop policy if exists "social admin read" on public.social_queue;
create policy "social admin read" on public.social_queue for select to authenticated using (public.is_admin());
drop policy if exists "social admin add" on public.social_queue;
create policy "social admin add" on public.social_queue for insert to authenticated
  with check (public.is_admin() and status = 'queued' and result = '{}'::jsonb and created_by = auth.uid());
drop policy if exists "social admin delete" on public.social_queue;
create policy "social admin delete" on public.social_queue for delete to authenticated using (public.is_admin());
revoke update on public.social_queue from anon, authenticated;

-- ---------- reminders ----------
create or replace function public.enqueue_reminders() returns int
language plpgsql security definer set search_path = public as $$
declare
  n int := 0; r record; cfg jsonb; tg text; nl text := chr(10); left_ int;
begin
  select coalesce(config, '{}'::jsonb) into cfg from public.app_settings where id = 1;
  if coalesce((cfg->>'socialAuto')::boolean, true) = false or coalesce((cfg->>'socialRemind')::boolean, true) = false then
    return 0;
  end if;
  tg := coalesce(nullif(cfg->>'hashtags', ''), '#FreeFire #FreeFireIndia #FFTournament #CustomRoom #Esports #FreeTournament');
  for r in
    select m.id, m.title, m.mode, m.map, m.start_at, m.slots, q.image_url, q.link,
           (select count(*) from public.match_entries e where e.match_id = m.id) as taken
    from public.matches m
    join lateral (
      select s.image_url, s.link, s.created_at from public.social_queue s
      where s.kind = 'match' and s.ref_id = m.id order by s.created_at desc limit 1
    ) q on true
    where m.status = 'scheduled'
      and m.start_at between now() + interval '20 minutes' and now() + interval '70 minutes'
      and q.created_at < now() - interval '45 minutes'
      and not exists (select 1 from public.social_queue s2 where s2.kind = 'reminder' and s2.ref_id = m.id)
  loop
    left_ := greatest(0, r.slots - r.taken);
    insert into public.social_queue (kind, ref_id, image_url, caption, short, link, created_by)
    values ('reminder', r.id, r.image_url,
      '⏰ LAST CALL — ' || r.title || nl || nl ||
      '🗓 Starts ' || to_char(r.start_at at time zone 'Asia/Kolkata', 'HH12:MI AM') || ' IST' || nl ||
      '🎮 ' || initcap(r.mode) || ' · 🗺 ' || r.map || nl ||
      case when left_ > 0 then '👥 Only ' || left_ || ' of ' || r.slots || ' slots left' else '👥 Full — join the waitlist' end || nl ||
      '✅ FREE entry' || nl || '👉 Register now — link in bio' || nl || nl || tg,
      '⏰ Last call: ' || r.title || ' starts at ' || to_char(r.start_at at time zone 'Asia/Kolkata', 'HH12:MI AM') || ' IST. ' ||
      case when left_ > 0 then left_ || ' slots left.' else 'Full — join the waitlist.' end ||
      ' Free entry 👉 ' || coalesce(nullif(r.link, ''), ''),
      coalesce(r.link, ''), null)
    on conflict do nothing;
    n := n + 1;
  end loop;
  return n;
end $$;
revoke execute on function public.enqueue_reminders() from public, anon, authenticated;

-- run the reminder check every 10 minutes (needs the pg_cron extension)
do $$
begin
  begin
    create extension if not exists pg_cron;
  exception when others then null;
  end;
  begin
    perform cron.unschedule(jobid) from cron.job where jobname = 'social-reminders';
    perform cron.schedule('social-reminders', '*/10 * * * *', 'select public.enqueue_reminders()');
  exception when others then
    raise notice 'Reminders not scheduled (%). Enable "pg_cron" in Database → Extensions, then run this file again.', sqlerrm;
  end;
end $$;

-- ---------- banner storage ----------
do $$
begin
  insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('banners', 'banners', true, 5242880, array['image/png', 'image/jpeg'])
  on conflict (id) do update set public = true, file_size_limit = 5242880, allowed_mime_types = array['image/png', 'image/jpeg'];
  execute 'drop policy if exists "banners admin upload" on storage.objects';
  execute 'create policy "banners admin upload" on storage.objects for insert to authenticated with check (bucket_id = ''banners'' and public.is_admin())';
  execute 'drop policy if exists "banners admin delete" on storage.objects';
  execute 'create policy "banners admin delete" on storage.objects for delete to authenticated using (bucket_id = ''banners'' and public.is_admin())';
exception when undefined_table or invalid_schema_name or undefined_column then
  raise notice 'Storage not found here — skipped bucket setup.';
end $$;

-- ---------- host program, team finder, no-shows, bounty, districts ----------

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

-- ---------- city, roles, team recruiting ----------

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

-- ---------- finder posts to channels, member recruiting ----------

-- new kinds + "pending" (waiting for admin) and "rejected"
alter table public.social_queue drop constraint if exists social_queue_kind_check;
alter table public.social_queue add constraint social_queue_kind_check
  check (kind in ('match','tourney','results','reminder','founder','weekly','custom','lfg','recruit'));
alter table public.social_queue drop constraint if exists social_queue_status_check;
alter table public.social_queue add constraint social_queue_status_check
  check (status in ('pending','queued','sending','done','partial','failed','rejected'));

-- ---------- any team member can make the team's recruiting post ----------
create or replace function public.is_team_member(p_team uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and team_id = p_team and not banned);
$$;
drop policy if exists "captain posts" on public.team_recruit;
drop policy if exists "member posts" on public.team_recruit;
create policy "member posts" on public.team_recruit for insert to authenticated with check (public.is_team_member(team_id));
drop policy if exists "captain edits" on public.team_recruit;
drop policy if exists "member edits" on public.team_recruit;
create policy "member edits" on public.team_recruit for update to authenticated using (public.is_team_member(team_id)) with check (public.is_team_member(team_id));
drop policy if exists "captain removes" on public.team_recruit;
drop policy if exists "member removes" on public.team_recruit;
create policy "member removes" on public.team_recruit for delete to authenticated using (public.is_team_member(team_id) or public.is_admin());

-- ---------- players can send their finder poster to the auto-post queue ----------
create or replace function public.finder_status() returns text
language sql stable security definer set search_path = public as $$
  select case when coalesce((config ->> 'finderAutoApprove')::boolean, false) then 'queued' else 'pending' end
    from public.app_settings where id = 1;
$$;

create or replace function public.finder_post_ok(p_kind text, p_ref uuid, p_url text) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare cfg jsonb;
begin
  select coalesce(config, '{}'::jsonb) into cfg from public.app_settings where id = 1;
  if coalesce((cfg ->> 'socialFinder')::boolean, true) = false then return false; end if;
  if not exists (select 1 from public.profiles where id = auth.uid() and not banned) then return false; end if;
  if p_url not like '%/storage/v1/object/public/banners/finder/' || auth.uid()::text || '/%' then return false; end if;
  if p_kind = 'lfg' then
    if p_ref is distinct from auth.uid() or not exists (select 1 from public.lfg where player_id = auth.uid()) then return false; end if;
  elsif p_kind = 'recruit' then
    if not public.is_team_member(p_ref) or not exists (select 1 from public.team_recruit where team_id = p_ref) then return false; end if;
  else
    return false;
  end if;
  -- at most 2 finder posts per player every 12 hours
  if (select count(*) from public.social_queue where created_by = auth.uid() and kind in ('lfg','recruit')
        and created_at > now() - interval '12 hours') >= 2 then return false; end if;
  return true;
end $$;

drop policy if exists "finder add" on public.social_queue;
create policy "finder add" on public.social_queue for insert to authenticated
  with check (kind in ('lfg','recruit') and created_by = auth.uid() and result = '{}'::jsonb
              and status = public.finder_status() and public.finder_post_ok(kind, ref_id, image_url));

-- admin approves (re-queues a copy, which fires the webhook) or rejects
create or replace function public.review_social(p_id uuid, p_ok boolean) returns void
language plpgsql security definer set search_path = public as $$
declare r public.social_queue;
begin
  if not public.is_admin() then raise exception 'Admins only.'; end if;
  select * into r from public.social_queue where id = p_id and status = 'pending' for update;
  if not found then raise exception 'This post was already handled.'; end if;
  if p_ok then
    insert into public.social_queue (kind, ref_id, image_url, caption, short, link, created_by)
    values (r.kind, r.ref_id, r.image_url, r.caption, r.short, r.link, auth.uid());
    delete from public.social_queue where id = p_id;
  else
    update public.social_queue set status = 'rejected' where id = p_id;
  end if;
end $$;
revoke all on function public.review_social(uuid, boolean) from anon;
revoke all on function public.finder_post_ok(text, uuid, text) from anon;

-- players may upload their poster image only into banners/finder/<their id>/
do $$
begin
  execute 'drop policy if exists "finder poster upload" on storage.objects';
  execute 'create policy "finder poster upload" on storage.objects for insert to authenticated with check (bucket_id = ''banners'' and (storage.foldername(name))[1] = ''finder'' and (storage.foldername(name))[2] = auth.uid()::text)';
exception when undefined_table or invalid_schema_name or undefined_function then
  raise notice 'Storage not found here — skipped poster upload policy.';
end $$;

-- ---------- uid verification, sponsors ----------

-- ---------- UID verification ----------
alter table public.profiles add column if not exists verified boolean not null default false;

create table if not exists public.uid_checks (
  player_id uuid primary key references public.profiles(id) on delete cascade,
  image_path text not null check (char_length(image_path) <= 200),
  status text not null default 'pending' check (status in ('pending','verified','rejected')),
  note text not null default '' check (char_length(note) <= 120),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);
alter table public.uid_checks enable row level security;
revoke all on public.uid_checks from anon, authenticated;
grant select on public.uid_checks to authenticated;
drop policy if exists "own or admin uid check" on public.uid_checks;
create policy "own or admin uid check" on public.uid_checks for select to authenticated using (player_id = auth.uid() or public.is_admin());

create or replace function public.request_uid_check(p_path text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and not banned) then raise exception 'Make your player profile first.'; end if;
  if exists (select 1 from public.profiles where id = auth.uid() and verified) then raise exception 'Your UID is already verified.'; end if;
  if p_path is null or p_path not like auth.uid()::text || '/%' then raise exception 'Upload the screenshot again.'; end if;
  insert into public.uid_checks (player_id, image_path, status, note, created_at, reviewed_at)
  values (auth.uid(), left(p_path, 200), 'pending', '', now(), null)
  on conflict (player_id) do update set image_path = excluded.image_path, status = 'pending', note = '', created_at = now(), reviewed_at = null;
end $$;

create or replace function public.review_uid(p_player uuid, p_ok boolean, p_note text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only.'; end if;
  update public.uid_checks set status = case when p_ok then 'verified' else 'rejected' end,
         note = left(coalesce(p_note, ''), 120), reviewed_at = now() where player_id = p_player;
  update public.profiles set verified = p_ok where id = p_player;
  if not found then raise exception 'Player not found.'; end if;
end $$;

-- changing the game UID removes the ✅ (the screenshot was for the old UID)
create or replace function public.uid_changed() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.game_uid is distinct from old.game_uid then
    new.verified := false;
    delete from public.uid_checks where player_id = new.id;
  end if;
  return new;
end $$;
drop trigger if exists profiles_uid_changed on public.profiles;
create trigger profiles_uid_changed before update of game_uid on public.profiles for each row execute function public.uid_changed();

-- private bucket for the profile screenshots
do $$
begin
  insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('proofs', 'proofs', false, 3145728, array['image/jpeg', 'image/png', 'image/webp'])
  on conflict (id) do update set public = false, file_size_limit = 3145728;
  execute 'drop policy if exists "proof upload own" on storage.objects';
  execute 'create policy "proof upload own" on storage.objects for insert to authenticated with check (bucket_id = ''proofs'' and (storage.foldername(name))[1] = auth.uid()::text)';
  execute 'drop policy if exists "proof read own or admin" on storage.objects';
  execute 'create policy "proof read own or admin" on storage.objects for select to authenticated using (bucket_id = ''proofs'' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()))';
  execute 'drop policy if exists "proof delete admin" on storage.objects';
  execute 'create policy "proof delete admin" on storage.objects for delete to authenticated using (bucket_id = ''proofs'' and public.is_admin())';
exception when undefined_table or invalid_schema_name or undefined_column or undefined_function then
  raise notice 'Storage not found here — skipped proofs bucket.';
end $$;

-- ---------- Sponsors & prizes ----------
create table if not exists public.sponsors (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 60),
  link text not null default '' check (link = '' or (link like 'https://%' and char_length(link) <= 200)),
  contact text not null default '' check (char_length(contact) <= 80),
  note text not null default '' check (char_length(note) <= 300),
  public boolean not null default true,
  created_at timestamptz not null default now()
);
create table if not exists public.prizes (
  id uuid primary key default gen_random_uuid(),
  sponsor_id uuid references public.sponsors(id) on delete set null,
  title text not null check (char_length(title) between 1 and 80),
  value text not null default '' check (char_length(value) <= 40),
  match_id uuid references public.matches(id) on delete set null,
  tournament_id uuid references public.tournaments(id) on delete set null,
  winner_id uuid references public.profiles(id) on delete set null,
  winner_text text not null default '' check (char_length(winner_text) <= 60),
  status text not null default 'pending' check (status in ('pending','given')),
  given_at timestamptz,
  note text not null default '' check (char_length(note) <= 200),
  created_at timestamptz not null default now()
);
alter table public.sponsors enable row level security;
alter table public.prizes enable row level security;
revoke all on public.sponsors, public.prizes from anon, authenticated;
grant select, insert, update, delete on public.sponsors, public.prizes to authenticated;
drop policy if exists "admin sponsors" on public.sponsors;
create policy "admin sponsors" on public.sponsors for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "admin prizes" on public.prizes;
create policy "admin prizes" on public.prizes for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "winner sees prize" on public.prizes;
create policy "winner sees prize" on public.prizes for select to authenticated using (winner_id = auth.uid());

-- what players may see about sponsors: only the name and link (no phone / notes)
create or replace view public.sponsor_list as select id, name, link from public.sponsors where public;
revoke all on public.sponsor_list from anon;
grant select on public.sponsor_list to authenticated;

revoke all on function public.request_uid_check(text) from anon;
revoke all on function public.review_uid(uuid, boolean, text) from anon;
revoke all on function public.uid_changed() from public, anon, authenticated;

do $$
declare t text;
begin
  foreach t in array array['uid_checks','sponsors','prizes'] loop
    begin execute format('alter publication supabase_realtime add table public.%I', t);
    exception when duplicate_object or undefined_object then null; end;
  end loop;
end $$;

-- ---------- YouTube Studio ----------

create table if not exists public.yt_jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('url','file')),
  source text not null default '' check (char_length(source) <= 300),
  title text not null default '' check (char_length(title) <= 200),
  lang text not null default '' check (char_length(lang) <= 20),
  status text not null default 'working' check (status in ('working','done','error')),
  result jsonb,
  error text not null default '' check (char_length(error) <= 300),
  created_at timestamptz not null default now()
);
create index if not exists yt_jobs_user_idx on public.yt_jobs (user_id, created_at desc);
alter table public.yt_jobs enable row level security;
revoke all on public.yt_jobs from anon, authenticated;
grant select, delete on public.yt_jobs to authenticated;
drop policy if exists "own or admin yt jobs" on public.yt_jobs;
create policy "own or admin yt jobs" on public.yt_jobs for select to authenticated using (user_id = auth.uid() or public.is_admin());
drop policy if exists "delete own yt jobs" on public.yt_jobs;
create policy "delete own yt jobs" on public.yt_jobs for delete to authenticated using (user_id = auth.uid());

-- How many analyses this user still has today (-1 = no limit).
create or replace function public.yt_left() returns integer
language plpgsql stable security definer set search_path = public as $$
declare cfg jsonb; who text; lim int; used int; p record;
begin
  select * into p from public.profiles where id = auth.uid();
  if p.id is null or p.banned then return 0; end if;
  if p.role = 'admin' then return -1; end if;
  select coalesce(config, '{}'::jsonb) into cfg from public.app_settings where id = 1;
  who := coalesce(cfg->>'ytWho', 'all');
  if who = 'admin' then return 0; end if;
  if who = 'verified' and not coalesce(p.verified, false) then return 0; end if;
  lim := greatest(0, least(50, coalesce(nullif(cfg->>'ytDaily','')::int, 3)));
  select count(*) into used from public.yt_jobs
    where user_id = auth.uid() and status <> 'error' and created_at > now() - interval '24 hours';
  return greatest(0, lim - used);
end $$;

-- Called by the Edge Function (with the user's own login) before each analysis.
create or replace function public.yt_take_quota(p_kind text, p_source text, p_lang text) returns uuid
language plpgsql security definer set search_path = public as $$
declare left_n int; new_id uuid;
begin
  left_n := public.yt_left();
  if left_n = 0 then raise exception 'yt_limit'; end if;
  if exists (select 1 from public.yt_jobs where user_id = auth.uid() and status = 'working' and created_at > now() - interval '5 minutes') then
    raise exception 'yt_busy';
  end if;
  insert into public.yt_jobs (user_id, kind, source, lang)
    values (auth.uid(), p_kind, left(coalesce(p_source,''), 300), left(coalesce(p_lang,''), 20))
    returning id into new_id;
  -- keep only the newest 30 analyses per user
  delete from public.yt_jobs where user_id = auth.uid() and id in (
    select id from public.yt_jobs where user_id = auth.uid() order by created_at desc offset 30);
  return new_id;
end $$;

create or replace function public.yt_finish(p_id uuid, p_ok boolean, p_result jsonb, p_error text, p_title text) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.yt_jobs set
    status = case when p_ok then 'done' else 'error' end,
    result = case when p_ok then p_result else null end,
    error = left(coalesce(p_error,''), 300),
    title = left(coalesce(p_title,''), 200)
  where id = p_id and user_id = auth.uid() and status = 'working';
end $$;

revoke all on function public.yt_left() from public, anon;
revoke all on function public.yt_take_quota(text, text, text) from public, anon;
revoke all on function public.yt_finish(uuid, boolean, jsonb, text, text) from public, anon;
grant execute on function public.yt_left() to authenticated;
grant execute on function public.yt_take_quota(text, text, text) to authenticated;
grant execute on function public.yt_finish(uuid, boolean, jsonb, text, text) to authenticated;

-- ---------- All-India location ----------
alter table public.profiles add column if not exists state text not null default '' check (char_length(state) <= 50);

-- some district / city names are longer than 30 letters (e.g. "Chhatrapati Sambhajinagar (Aurangabad)")
alter table public.profiles drop constraint if exists profiles_district_check;
alter table public.profiles add constraint profiles_district_check check (char_length(district) <= 50);
alter table public.profiles drop constraint if exists profiles_city_check;
alter table public.profiles add constraint profiles_city_check check (char_length(city) <= 50);

-- players can change their own state too
grant update (ign, game_uid, avatar, district, city, play_role, state) on public.profiles to authenticated;

-- players who already chose a West Bengal district get "West Bengal" as their state
update public.profiles set state = 'West Bengal'
where state = '' and district in ('Alipurduar','Bankura','Birbhum','Cooch Behar','Dakshin Dinajpur','Darjeeling','Hooghly','Howrah','Jalpaiguri','Jhargram','Kalimpong','Kolkata','Malda','Murshidabad','Nadia','North 24 Parganas','Paschim Bardhaman','Paschim Medinipur','Purba Bardhaman','Purba Medinipur','Purulia','South 24 Parganas','Uttar Dinajpur');

-- ---------- YouTube Studio: AI thumbnails ----------
alter table public.yt_jobs drop constraint if exists yt_jobs_kind_check;
alter table public.yt_jobs add constraint yt_jobs_kind_check check (kind in ('url','file','thumb'));

-- analyses left today (thumbnail jobs are counted separately)
create or replace function public.yt_left() returns integer
language plpgsql stable security definer set search_path = public as $$
declare cfg jsonb; who text; lim int; used int; p record;
begin
  select * into p from public.profiles where id = auth.uid();
  if p.id is null or p.banned then return 0; end if;
  if p.role = 'admin' then return -1; end if;
  select coalesce(config, '{}'::jsonb) into cfg from public.app_settings where id = 1;
  who := coalesce(cfg->>'ytWho', 'all');
  if who = 'admin' then return 0; end if;
  if who = 'verified' and not coalesce(p.verified, false) then return 0; end if;
  lim := greatest(0, least(50, coalesce(nullif(cfg->>'ytDaily','')::int, 3)));
  select count(*) into used from public.yt_jobs
    where user_id = auth.uid() and kind in ('url','file') and status <> 'error' and created_at > now() - interval '24 hours';
  return greatest(0, lim - used);
end $$;

-- AI thumbnail rounds left today (-1 = no limit)
create or replace function public.yt_thumb_left() returns integer
language plpgsql stable security definer set search_path = public as $$
declare cfg jsonb; who text; lim int; used int; p record;
begin
  select * into p from public.profiles where id = auth.uid();
  if p.id is null or p.banned then return 0; end if;
  if p.role = 'admin' then return -1; end if;
  select coalesce(config, '{}'::jsonb) into cfg from public.app_settings where id = 1;
  who := coalesce(cfg->>'ytWho', 'all');
  if who = 'admin' then return 0; end if;
  if who = 'verified' and not coalesce(p.verified, false) then return 0; end if;
  lim := greatest(0, least(50, coalesce(nullif(cfg->>'ytThumbDaily','')::int, 3)));
  select count(*) into used from public.yt_jobs
    where user_id = auth.uid() and kind = 'thumb' and created_at > now() - interval '24 hours';
  return greatest(0, lim - used);
end $$;

-- one "Make AI thumbnails" round: allows up to 4 pictures in the next 20 minutes
create or replace function public.yt_take_thumb(p_source text) returns uuid
language plpgsql security definer set search_path = public as $$
declare new_id uuid;
begin
  if public.yt_thumb_left() = 0 then raise exception 'yt_limit'; end if;
  insert into public.yt_jobs (user_id, kind, source, status, result)
    values (auth.uid(), 'thumb', left(coalesce(p_source,''), 300), 'done', '{"gens":0}'::jsonb)
    returning id into new_id;
  delete from public.yt_jobs where user_id = auth.uid() and kind = 'thumb' and created_at < now() - interval '3 days';
  return new_id;
end $$;

create or replace function public.yt_thumb_gen(p_id uuid) returns integer
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  update public.yt_jobs set result = jsonb_build_object('gens', coalesce((result->>'gens')::int, 0) + 1)
   where id = p_id and user_id = auth.uid() and kind = 'thumb'
     and created_at > now() - interval '20 minutes' and coalesce((result->>'gens')::int, 0) < 4
   returning (result->>'gens')::int into n;
  if n is null then raise exception 'yt_limit'; end if;
  return n;
end $$;

revoke all on function public.yt_thumb_left() from public, anon;
revoke all on function public.yt_take_thumb(text) from public, anon;
revoke all on function public.yt_thumb_gen(uuid) from public, anon;
grant execute on function public.yt_thumb_left() to authenticated;
grant execute on function public.yt_take_thumb(text) to authenticated;
grant execute on function public.yt_thumb_gen(uuid) to authenticated;

-- ---------- AI posters ----------
alter table public.yt_jobs drop constraint if exists yt_jobs_kind_check;
alter table public.yt_jobs add constraint yt_jobs_kind_check check (kind in ('url','file','thumb','promo'));

-- only admins make new AI poster backgrounds (max 60 a day); players re-use the saved ones
create or replace function public.yt_take_promo() returns uuid
language plpgsql security definer set search_path = public as $$
declare new_id uuid;
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  if (select count(*) from public.yt_jobs where user_id = auth.uid() and kind = 'promo' and created_at > now() - interval '24 hours') >= 60 then
    raise exception 'yt_limit';
  end if;
  insert into public.yt_jobs (user_id, kind, source, status) values (auth.uid(), 'promo', 'poster', 'done') returning id into new_id;
  delete from public.yt_jobs where user_id = auth.uid() and kind = 'promo' and created_at < now() - interval '3 days';
  return new_id;
end $$;
revoke all on function public.yt_take_promo() from public, anon;
grant execute on function public.yt_take_promo() to authenticated;

-- ---------- YouTube Studio: no saved data ----------

-- wipe everything that was saved before
update public.yt_jobs set result = null, source = '', title = '', error = '' where kind in ('url','file');
delete from public.yt_jobs where created_at < now() - interval '2 days';

-- nobody (not even admins) can read a saved answer directly any more
revoke select on public.yt_jobs from authenticated;
grant select (id, user_id, kind, status, error, created_at) on public.yt_jobs to authenticated;

create or replace function public.yt_take_quota(p_kind text, p_source text, p_lang text) returns uuid
language plpgsql security definer set search_path = public as $$
declare left_n int; new_id uuid;
begin
  left_n := public.yt_left();
  if left_n = 0 then raise exception 'yt_limit'; end if;
  if exists (select 1 from public.yt_jobs where user_id = auth.uid() and status = 'working' and created_at > now() - interval '5 minutes') then
    raise exception 'yt_busy';
  end if;
  -- no video link, no title: only the kind and the time
  insert into public.yt_jobs (user_id, kind, source, lang) values (auth.uid(), p_kind, '', '') returning id into new_id;
  -- clean up: answers nobody picked up, and anything older than 2 days
  update public.yt_jobs set result = null where result is not null and kind in ('url','file') and created_at < now() - interval '30 minutes';
  delete from public.yt_jobs where user_id = auth.uid() and created_at < now() - interval '2 days';
  return new_id;
end $$;

create or replace function public.yt_finish(p_id uuid, p_ok boolean, p_result jsonb, p_error text, p_title text) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.yt_jobs set
    status = case when p_ok then 'done' else 'error' end,
    result = case when p_ok then p_result else null end,   -- kept only until the app picks it up (max 30 min)
    error = left(coalesce(p_error,''), 300),
    title = ''
  where id = p_id and user_id = auth.uid() and status = 'working';
end $$;

-- the app picks the answer up ONCE; it is wiped in the same step
create or replace function public.yt_pop(p_id uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r jsonb;
begin
  select result into r from public.yt_jobs where id = p_id and user_id = auth.uid() and status = 'done' for update;
  update public.yt_jobs set result = null where id = p_id and user_id = auth.uid();
  return r;
end $$;
revoke all on function public.yt_pop(uuid) from public, anon;
grant execute on function public.yt_pop(uuid) to authenticated;

-- =====================================================================
-- JIT ESPORTS — YouTube Studio: after the analysis NOTHING about the video stays in Supabase
-- Run once in Supabase → SQL Editor (after update-yt-nosave.sql). Safe to run again.
-- • The analysis row is DELETED as soon as the app picks up the answer (or the error).
-- • For the daily limit only "user X used 1 analysis at <time>" is kept, in yt_uses
--   (no video, no title, no link, no answer) and it is deleted after 2 days.
-- =====================================================================

create table if not exists public.yt_uses (
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  job_id uuid,
  used_at timestamptz not null default now()
);
create index if not exists yt_uses_user_idx on public.yt_uses (user_id, used_at desc);
alter table public.yt_uses enable row level security;
revoke all on public.yt_uses from anon, authenticated;   -- only the functions below use it

-- move today's count over, then remove every old analysis row
insert into public.yt_uses (user_id, job_id, used_at)
  select j.user_id, j.id, j.created_at from public.yt_jobs j
  where j.kind in ('url','file') and j.status <> 'error' and j.created_at > now() - interval '24 hours'
    and not exists (select 1 from public.yt_uses u where u.job_id = j.id);
delete from public.yt_jobs where kind in ('url','file') and status <> 'working';

create or replace function public.yt_left() returns integer
language plpgsql stable security definer set search_path = public as $$
declare cfg jsonb; who text; lim int; used int; p record;
begin
  select * into p from public.profiles where id = auth.uid();
  if p.id is null or p.banned then return 0; end if;
  if p.role = 'admin' then return -1; end if;
  select coalesce(config, '{}'::jsonb) into cfg from public.app_settings where id = 1;
  who := coalesce(cfg->>'ytWho', 'all');
  if who = 'admin' then return 0; end if;
  if who = 'verified' and not coalesce(p.verified, false) then return 0; end if;
  lim := greatest(0, least(50, coalesce(nullif(cfg->>'ytDaily','')::int, 3)));
  select count(*) into used from public.yt_uses where user_id = auth.uid() and used_at > now() - interval '24 hours';
  return greatest(0, lim - used);
end $$;

create or replace function public.yt_take_quota(p_kind text, p_source text, p_lang text) returns uuid
language plpgsql security definer set search_path = public as $$
declare left_n int; new_id uuid;
begin
  left_n := public.yt_left();
  if left_n = 0 then raise exception 'yt_limit'; end if;
  if exists (select 1 from public.yt_jobs where user_id = auth.uid() and kind in ('url','file') and status = 'working' and created_at > now() - interval '3 minutes') then
    raise exception 'yt_busy';
  end if;
  insert into public.yt_jobs (user_id, kind, source, lang) values (auth.uid(), p_kind, '', '') returning id into new_id;
  insert into public.yt_uses (user_id, job_id) values (auth.uid(), new_id);
  -- clean up: analysis rows nobody picked up (1 hour), counts older than 2 days
  delete from public.yt_jobs where kind in ('url','file') and created_at < now() - interval '1 hour';
  delete from public.yt_uses where used_at < now() - interval '2 days';
  return new_id;
end $$;

create or replace function public.yt_finish(p_id uuid, p_ok boolean, p_result jsonb, p_error text, p_title text) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.yt_jobs set
    status = case when p_ok then 'done' else 'error' end,
    result = case when p_ok then p_result else null end,   -- only until the app picks it up (seconds)
    error = left(coalesce(p_error,''), 300),
    title = ''
  where id = p_id and user_id = auth.uid() and status = 'working';
  -- a failed analysis does not count for the daily limit
  if not p_ok then delete from public.yt_uses where job_id = p_id and user_id = auth.uid(); end if;
end $$;

-- the app picks the answer up ONCE and the whole row is deleted in the same step
create or replace function public.yt_pop(p_id uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r jsonb;
begin
  select result into r from public.yt_jobs where id = p_id and user_id = auth.uid() and status = 'done' for update;
  delete from public.yt_jobs where id = p_id and user_id = auth.uid() and kind in ('url','file') and status <> 'working';
  return r;
end $$;

-- after the app has read an error: delete that row too
-- also removes a job the server could not finish (stuck as 'working' for over 3 minutes) and gives the use back
create or replace function public.yt_drop(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare stuck boolean;
begin
  select (status = 'working' and created_at < now() - interval '3 minutes') into stuck
    from public.yt_jobs where id = p_id and user_id = auth.uid() and kind in ('url','file');
  if stuck then delete from public.yt_uses where job_id = p_id and user_id = auth.uid(); end if;
  delete from public.yt_jobs where id = p_id and user_id = auth.uid() and kind in ('url','file')
    and (status <> 'working' or created_at < now() - interval '3 minutes');
end $$;
revoke all on function public.yt_pop(uuid) from public, anon;
grant execute on function public.yt_pop(uuid) to authenticated;
revoke all on function public.yt_drop(uuid) from public, anon;
grant execute on function public.yt_drop(uuid) to authenticated;

-- ---------- live updates ----------
do $$
declare t text;
begin
  foreach t in array array['app_settings','teams','profiles','tournaments','matches','match_rooms','match_entries','results','reports','announcements'] loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', t);
    exception when duplicate_object or undefined_object then null;
    end;
  end loop;
end $$;

-- =====================================================================
-- AFTER you sign up in the app, make yourself admin (change the email):
--   update public.profiles set role = 'admin'
--   where id = (select id from auth.users where email = 'you@example.com');
-- =====================================================================

-- ===== Weekly YouTube report notification (every Monday 10:00 IST) =====
-- After running this: Database → Webhooks → Create: table "yt_weekly", event Insert, type Supabase Edge Function "notify".
create table if not exists public.yt_weekly (
  id bigserial primary key,
  week date not null unique,
  created_at timestamptz not null default now()
);
alter table public.yt_weekly enable row level security;
revoke all on public.yt_weekly from anon, authenticated;

create or replace function public.enqueue_yt_weekly() returns void
language plpgsql security definer set search_path = public as $$
begin
  insert into public.yt_weekly (week) values ((now() at time zone 'Asia/Kolkata')::date) on conflict (week) do nothing;
  delete from public.yt_weekly where created_at < now() - interval '60 days';
end $$;
revoke execute on function public.enqueue_yt_weekly() from public, anon, authenticated;

do $$
begin
  begin
    create extension if not exists pg_cron;
  exception when others then null;
  end;
  begin
    perform cron.unschedule(jobid) from cron.job where jobname = 'yt-weekly';
    perform cron.schedule('yt-weekly', '30 4 * * 1', 'select public.enqueue_yt_weekly()');   -- 04:30 UTC = 10:00 IST, Monday
  exception when others then
    raise notice 'Weekly report not scheduled (%). Enable "pg_cron" in Database → Extensions, then run this file again.', sqlerrm;
  end;
end $$;

-- ===== Creators: Google / email accounts without a Free Fire UID (YouTube Studio only) =====
-- A Free Fire UID stays required to join matches, the waitlist or a team.
alter table public.profiles alter column game_uid drop not null;

-- joining a match / waitlist needs a UID (admins and server jobs are not checked)
create or replace function public.need_uid() returns trigger
language plpgsql security definer set search_path = public as $$
declare r text; g text;
begin
  if auth.uid() is null then return new; end if;
  select role, game_uid into r, g from public.profiles where id = auth.uid();
  if coalesce(r, '') <> 'admin' and g is null then
    raise exception 'add_uid' using hint = 'Add your Free Fire UID in Profile to play.';
  end if;
  return new;
end $$;
revoke execute on function public.need_uid() from public, anon, authenticated;

drop trigger if exists need_uid_entries on public.match_entries;
create trigger need_uid_entries before insert on public.match_entries for each row execute function public.need_uid();
do $$ begin
  if to_regclass('public.waitlist') is not null then
    execute 'drop trigger if exists need_uid_waitlist on public.waitlist';
    execute 'create trigger need_uid_waitlist before insert on public.waitlist for each row execute function public.need_uid()';
  end if;
end $$;

-- a team member must have a UID (and cannot remove it while in a team)
create or replace function public.team_needs_uid() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.team_id is not null and new.game_uid is null and new.role <> 'admin' then
    raise exception 'add_uid' using hint = 'Add your Free Fire UID in Profile to join a team.';
  end if;
  return new;
end $$;
revoke execute on function public.team_needs_uid() from public, anon, authenticated;
drop trigger if exists profiles_team_needs_uid on public.profiles;
create trigger profiles_team_needs_uid before insert or update of team_id, game_uid on public.profiles
  for each row execute function public.team_needs_uid();

-- ===== YouTube connect access requests =====
-- While the Google app is in "Testing", only Gmail addresses the owner adds as test users can connect YouTube.
-- Players ask for access in the app; the admin copies the list into Google Cloud → Audience → Test users.
create table if not exists public.yt_access (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null check (char_length(email) <= 120 and email ~* '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
  status text not null default 'pending' check (status in ('pending', 'added')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.yt_access enable row level security;
revoke all on public.yt_access from anon;
grant select, insert, delete on public.yt_access to authenticated;
grant update (email, status) on public.yt_access to authenticated;

drop policy if exists "yt_access read" on public.yt_access;
create policy "yt_access read" on public.yt_access for select to authenticated using (user_id = auth.uid() or public.is_admin());
drop policy if exists "yt_access ask" on public.yt_access;
create policy "yt_access ask" on public.yt_access for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "yt_access edit" on public.yt_access;
create policy "yt_access edit" on public.yt_access for update to authenticated using (user_id = auth.uid() or public.is_admin()) with check (user_id = auth.uid() or public.is_admin());
drop policy if exists "yt_access remove" on public.yt_access;
create policy "yt_access remove" on public.yt_access for delete to authenticated using (user_id = auth.uid() or public.is_admin());

-- only the admin can mark "added"; a new or changed email always goes back to "pending"
create or replace function public.yt_access_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.email := lower(trim(new.email));
  new.updated_at := now();
  if not public.is_admin() then
    if tg_op = 'INSERT' or new.email is distinct from old.email then new.status := 'pending';
    else new.status := old.status; end if;
  end if;
  return new;
end $$;
revoke execute on function public.yt_access_guard() from public, anon, authenticated;
drop trigger if exists yt_access_guard on public.yt_access;
create trigger yt_access_guard before insert or update on public.yt_access for each row execute function public.yt_access_guard();
-- ===== Privacy (India DPDP): age consent + delete my account =====
-- 1) Every user says once: "I am 18+" or "I am under 18 and my parent/guardian agrees" (+ parent's name).
create table if not exists public.consents (
  user_id uuid primary key references auth.users(id) on delete cascade,
  age text not null check (age in ('adult', 'parent')),
  parent_name text check (parent_name is null or char_length(parent_name) between 2 and 60),
  policy text not null default '2026-12-12' check (char_length(policy) <= 20),
  at timestamptz not null default now(),
  check (age = 'adult' or parent_name is not null)
);
alter table public.consents enable row level security;
revoke all on public.consents from anon;
grant select, insert on public.consents to authenticated;
grant update (age, parent_name, policy) on public.consents to authenticated;

drop policy if exists "consent read" on public.consents;
create policy "consent read" on public.consents for select to authenticated using (user_id = auth.uid() or public.is_admin());
drop policy if exists "consent give" on public.consents;
create policy "consent give" on public.consents for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "consent change" on public.consents;
create policy "consent change" on public.consents for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create or replace function public.consent_stamp() returns trigger
language plpgsql set search_path = public as $$
begin new.at := now(); return new; end $$;
drop trigger if exists consent_stamp on public.consents;
create trigger consent_stamp before insert or update on public.consents for each row execute function public.consent_stamp();

-- a profile can only be made after the consent above (admins and server jobs are not checked)
create or replace function public.need_consent() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or public.is_admin() then return new; end if;
  if not exists (select 1 from public.consents where user_id = auth.uid()) then
    raise exception 'need_consent' using hint = 'Reload the app and accept the privacy terms first.';
  end if;
  return new;
end $$;
revoke execute on function public.need_consent() from public, anon, authenticated;
drop trigger if exists profiles_need_consent on public.profiles;
create trigger profiles_need_consent before insert on public.profiles for each row execute function public.need_consent();

-- 2) Delete my account: removes the login and, through "on delete cascade", every row about the user.
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = public as $$
declare me public.profiles; nxt uuid;
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  select * into me from public.profiles where id = auth.uid();
  if found then
    if me.banned then raise exception 'del_banned'; end if;
    if me.blocked_until is not null and me.blocked_until > now() then raise exception 'del_blocked'; end if;
    if me.role = 'admin' and not exists (select 1 from public.profiles where role = 'admin' and id <> me.id) then
      raise exception 'del_last_admin';
    end if;
    -- leave the team the same way as switching teams: pass on the captain, or remove an empty team
    if me.team_id is not null then
      update public.profiles set team_id = null where id = me.id;
      select id into nxt from public.profiles where team_id = me.team_id order by created_at limit 1;
      if nxt is null then
        delete from public.teams where id = me.team_id;
      else
        update public.teams set captain = nxt where id = me.team_id and captain = me.id;
      end if;
    end if;
  end if;
  delete from auth.users where id = auth.uid();
end $$;
revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- the app removes the user's own uploaded images (profile screenshots, team-finder poster) before deleting
do $$
begin
  execute 'drop policy if exists "proof delete own" on storage.objects';
  execute 'create policy "proof delete own" on storage.objects for delete to authenticated using (bucket_id = ''proofs'' and (storage.foldername(name))[1] = auth.uid()::text)';
  execute 'drop policy if exists "finder poster read own" on storage.objects';
  execute 'create policy "finder poster read own" on storage.objects for select to authenticated using (bucket_id = ''banners'' and (storage.foldername(name))[1] = ''finder'' and (storage.foldername(name))[2] = auth.uid()::text)';
  execute 'drop policy if exists "finder poster delete own" on storage.objects';
  execute 'create policy "finder poster delete own" on storage.objects for delete to authenticated using (bucket_id = ''banners'' and (storage.foldername(name))[1] = ''finder'' and (storage.foldername(name))[2] = auth.uid()::text)';
exception when undefined_table or invalid_schema_name or undefined_function then
  raise notice 'Storage not found here — skipped delete-own policies.';
end $$;
