-- =====================================================================
-- ArenaBoard "crazy" update: avatars, daily check-in, live standings,
-- MVP votes, clips wall, team challenges, match lobby chat.
-- Safe to run more than once. Run in Supabase → SQL Editor → Run.
-- =====================================================================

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
