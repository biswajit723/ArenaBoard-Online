-- =====================================================================
-- JIT ESPORTS — YouTube Studio: analyse WITHOUT saving any data
-- Run once in Supabase → SQL Editor (after update-yt-studio.sql). Safe to run again.
-- The AI answer only passes through for a moment: the app picks it up once and it is wiped.
-- Only "one analysis was used at <time>" stays (for the daily limit) and is deleted after 2 days.
-- =====================================================================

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
