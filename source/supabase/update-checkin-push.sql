-- =====================================================================
-- ArenaBoard update: match check-in + waitlist, and phone push notifications.
-- Safe to run more than once. Run in Supabase → SQL Editor → Run.
-- =====================================================================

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
