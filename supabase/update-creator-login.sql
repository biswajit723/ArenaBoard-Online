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
