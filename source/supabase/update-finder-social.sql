-- =====================================================================
-- JIT ESPORTS — Team finder posts go to your channels (with your approval),
-- and any team member (not only the captain) can post "my team needs…".
-- Run once in Supabase → SQL Editor. Safe to run again.
-- Needs update-social.sql, update-host-growth.sql and update-city-roles.sql first.
-- =====================================================================

-- new kinds + "pending" (waiting for admin) and "rejected"
alter table public.social_queue drop constraint if exists social_queue_kind_check;
alter table public.social_queue add constraint social_queue_kind_check
  check (kind in ('match','tourney','results','reminder','founder','weekly','custom','lfg','recruit'));
alter table public.social_queue drop constraint if exists social_queue_status_check;
alter table public.social_queue add constraint social_queue_status_check
  check (status in ('pending','queued','sending','done','partial','failed','rejected'));

-- ---------- any team member can make the team's recruiting post ----------
create or replace function public.is_team_member(p_team uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and team_id = p_team and not banned);
$$;
drop policy if exists "captain posts" on public.team_recruit;
drop policy if exists "member posts" on public.team_recruit;
create policy "member posts" on public.team_recruit for insert to authenticated with check (public.is_team_member(team_id));
drop policy if exists "captain edits" on public.team_recruit;
drop policy if exists "member edits" on public.team_recruit;
create policy "member edits" on public.team_recruit for update to authenticated using (public.is_team_member(team_id)) with check (public.is_team_member(team_id));
drop policy if exists "captain removes" on public.team_recruit;
drop policy if exists "member removes" on public.team_recruit;
create policy "member removes" on public.team_recruit for delete to authenticated using (public.is_team_member(team_id) or public.is_admin());

-- ---------- players can send their finder poster to the auto-post queue ----------
create or replace function public.finder_status() returns text
language sql stable security definer set search_path = public as $$
  select case when coalesce((config ->> 'finderAutoApprove')::boolean, false) then 'queued' else 'pending' end
    from public.app_settings where id = 1;
$$;

create or replace function public.finder_post_ok(p_kind text, p_ref uuid, p_url text) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare cfg jsonb;
begin
  select coalesce(config, '{}'::jsonb) into cfg from public.app_settings where id = 1;
  if coalesce((cfg ->> 'socialFinder')::boolean, true) = false then return false; end if;
  if not exists (select 1 from public.profiles where id = auth.uid() and not banned) then return false; end if;
  if p_url not like '%/storage/v1/object/public/banners/finder/' || auth.uid()::text || '/%' then return false; end if;
  if p_kind = 'lfg' then
    if p_ref is distinct from auth.uid() or not exists (select 1 from public.lfg where player_id = auth.uid()) then return false; end if;
  elsif p_kind = 'recruit' then
    if not public.is_team_member(p_ref) or not exists (select 1 from public.team_recruit where team_id = p_ref) then return false; end if;
  else
    return false;
  end if;
  -- at most 2 finder posts per player every 12 hours
  if (select count(*) from public.social_queue where created_by = auth.uid() and kind in ('lfg','recruit')
        and created_at > now() - interval '12 hours') >= 2 then return false; end if;
  return true;
end $$;

drop policy if exists "finder add" on public.social_queue;
create policy "finder add" on public.social_queue for insert to authenticated
  with check (kind in ('lfg','recruit') and created_by = auth.uid() and result = '{}'::jsonb
              and status = public.finder_status() and public.finder_post_ok(kind, ref_id, image_url));

-- admin approves (re-queues a copy, which fires the webhook) or rejects
create or replace function public.review_social(p_id uuid, p_ok boolean) returns void
language plpgsql security definer set search_path = public as $$
declare r public.social_queue;
begin
  if not public.is_admin() then raise exception 'Admins only.'; end if;
  select * into r from public.social_queue where id = p_id and status = 'pending' for update;
  if not found then raise exception 'This post was already handled.'; end if;
  if p_ok then
    insert into public.social_queue (kind, ref_id, image_url, caption, short, link, created_by)
    values (r.kind, r.ref_id, r.image_url, r.caption, r.short, r.link, auth.uid());
    delete from public.social_queue where id = p_id;
  else
    update public.social_queue set status = 'rejected' where id = p_id;
  end if;
end $$;
revoke all on function public.review_social(uuid, boolean) from anon;
revoke all on function public.finder_post_ok(text, uuid, text) from anon;

-- players may upload their poster image only into banners/finder/<their id>/
do $$
begin
  execute 'drop policy if exists "finder poster upload" on storage.objects';
  execute 'create policy "finder poster upload" on storage.objects for insert to authenticated with check (bucket_id = ''banners'' and (storage.foldername(name))[1] = ''finder'' and (storage.foldername(name))[2] = auth.uid()::text)';
exception when undefined_table or invalid_schema_name or undefined_function then
  raise notice 'Storage not found here — skipped poster upload policy.';
end $$;
