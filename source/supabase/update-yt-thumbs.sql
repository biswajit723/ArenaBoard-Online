-- =====================================================================
-- JIT ESPORTS — YouTube Studio: AI thumbnails (daily limit)
-- Run once in Supabase → SQL Editor (after update-yt-studio.sql). Safe to run again.
-- =====================================================================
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
