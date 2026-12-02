-- ===== Weekly YouTube report notification (every Monday 10:00 IST) =====
-- After running this: Database → Webhooks → Create: table "yt_weekly", event Insert, type Supabase Edge Function "notify".
create table if not exists public.yt_weekly (
  id bigserial primary key,
  week date not null unique,
  created_at timestamptz not null default now()
);
alter table public.yt_weekly enable row level security;
revoke all on public.yt_weekly from anon, authenticated;

create or replace function public.enqueue_yt_weekly() returns void
language plpgsql security definer set search_path = public as $$
begin
  insert into public.yt_weekly (week) values ((now() at time zone 'Asia/Kolkata')::date) on conflict (week) do nothing;
  delete from public.yt_weekly where created_at < now() - interval '60 days';
end $$;
revoke execute on function public.enqueue_yt_weekly() from public, anon, authenticated;

do $$
begin
  begin
    create extension if not exists pg_cron;
  exception when others then null;
  end;
  begin
    perform cron.unschedule(jobid) from cron.job where jobname = 'yt-weekly';
    perform cron.schedule('yt-weekly', '30 4 * * 1', 'select public.enqueue_yt_weekly()');   -- 04:30 UTC = 10:00 IST, Monday
  exception when others then
    raise notice 'Weekly report not scheduled (%). Enable "pg_cron" in Database → Extensions, then run this file again.', sqlerrm;
  end;
end $$;
