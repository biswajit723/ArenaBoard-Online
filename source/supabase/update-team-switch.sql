-- =====================================================================
-- ArenaBoard update: join any team with its code, even if you already
-- made your own team (you automatically leave the old one).
-- Safe to run more than once. Run in Supabase → SQL Editor → Run.
-- =====================================================================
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
