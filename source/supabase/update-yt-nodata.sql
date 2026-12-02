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
