-- ===== Privacy (India DPDP): age consent + delete my account =====
-- 1) Every user says once: "I am 18+" or "I am under 18 and my parent/guardian agrees" (+ parent's name).
create table if not exists public.consents (
  user_id uuid primary key references auth.users(id) on delete cascade,
  age text not null check (age in ('adult', 'parent')),
  parent_name text check (parent_name is null or char_length(parent_name) between 2 and 60),
  policy text not null default '2026-12-12' check (char_length(policy) <= 20),
  at timestamptz not null default now(),
  check (age = 'adult' or parent_name is not null)
);
alter table public.consents enable row level security;
revoke all on public.consents from anon;
grant select, insert on public.consents to authenticated;
grant update (age, parent_name, policy) on public.consents to authenticated;

drop policy if exists "consent read" on public.consents;
create policy "consent read" on public.consents for select to authenticated using (user_id = auth.uid() or public.is_admin());
drop policy if exists "consent give" on public.consents;
create policy "consent give" on public.consents for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "consent change" on public.consents;
create policy "consent change" on public.consents for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create or replace function public.consent_stamp() returns trigger
language plpgsql set search_path = public as $$
begin new.at := now(); return new; end $$;
drop trigger if exists consent_stamp on public.consents;
create trigger consent_stamp before insert or update on public.consents for each row execute function public.consent_stamp();

-- a profile can only be made after the consent above (admins and server jobs are not checked)
create or replace function public.need_consent() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or public.is_admin() then return new; end if;
  if not exists (select 1 from public.consents where user_id = auth.uid()) then
    raise exception 'need_consent' using hint = 'Reload the app and accept the privacy terms first.';
  end if;
  return new;
end $$;
revoke execute on function public.need_consent() from public, anon, authenticated;
drop trigger if exists profiles_need_consent on public.profiles;
create trigger profiles_need_consent before insert on public.profiles for each row execute function public.need_consent();

-- 2) Delete my account: removes the login and, through "on delete cascade", every row about the user.
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = public as $$
declare me public.profiles; nxt uuid;
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  select * into me from public.profiles where id = auth.uid();
  if found then
    if me.banned then raise exception 'del_banned'; end if;
    if me.blocked_until is not null and me.blocked_until > now() then raise exception 'del_blocked'; end if;
    if me.role = 'admin' and not exists (select 1 from public.profiles where role = 'admin' and id <> me.id) then
      raise exception 'del_last_admin';
    end if;
    -- leave the team the same way as switching teams: pass on the captain, or remove an empty team
    if me.team_id is not null then
      update public.profiles set team_id = null where id = me.id;
      select id into nxt from public.profiles where team_id = me.team_id order by created_at limit 1;
      if nxt is null then
        delete from public.teams where id = me.team_id;
      else
        update public.teams set captain = nxt where id = me.team_id and captain = me.id;
      end if;
    end if;
  end if;
  delete from auth.users where id = auth.uid();
end $$;
revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- the app removes the user's own uploaded images (profile screenshots, team-finder poster) before deleting
do $$
begin
  execute 'drop policy if exists "proof delete own" on storage.objects';
  execute 'create policy "proof delete own" on storage.objects for delete to authenticated using (bucket_id = ''proofs'' and (storage.foldername(name))[1] = auth.uid()::text)';
  execute 'drop policy if exists "finder poster read own" on storage.objects';
  execute 'create policy "finder poster read own" on storage.objects for select to authenticated using (bucket_id = ''banners'' and (storage.foldername(name))[1] = ''finder'' and (storage.foldername(name))[2] = auth.uid()::text)';
  execute 'drop policy if exists "finder poster delete own" on storage.objects';
  execute 'create policy "finder poster delete own" on storage.objects for delete to authenticated using (bucket_id = ''banners'' and (storage.foldername(name))[1] = ''finder'' and (storage.foldername(name))[2] = auth.uid()::text)';
exception when undefined_table or invalid_schema_name or undefined_function then
  raise notice 'Storage not found here — skipped delete-own policies.';
end $$;
