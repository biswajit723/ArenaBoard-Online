-- =====================================================================
-- JIT ESPORTS — Auto social posting (Telegram / Discord / Facebook / Instagram)
-- Run once in Supabase → SQL Editor. Safe to run again.
-- * social_queue: every banner post the app wants to publish. Only admins can add rows.
--   A Database Webhook on INSERT calls the Edge Function "social", which posts it.
-- * Storage bucket "banners" (public) holds the poster images.
-- * Every 10 minutes a cron job queues a "last call" reminder for matches
--   starting within the next hour (only for matches that already had a banner).
-- =====================================================================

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
