-- =====================================================================
-- JIT ESPORTS — YouTube Studio (AI title / tags / description / thumbnail)
-- Run once in Supabase → SQL Editor. Safe to run again.
-- The AI work runs in the Edge Function "yt-ai"; this file only keeps
-- each user's analyses and the daily limit.
-- =====================================================================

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
