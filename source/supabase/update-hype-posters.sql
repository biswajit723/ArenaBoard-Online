-- =====================================================================
-- JIT ESPORTS — AI posters (a new AI background for every promo post)
-- Run once in Supabase → SQL Editor (after update-yt-thumbs.sql). Safe to run again.
-- =====================================================================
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
