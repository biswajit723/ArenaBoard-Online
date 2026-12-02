-- =====================================================================
-- JIT ESPORTS — UID verification + Sponsor & prize tracker
-- (Season Hall of Fame needs no database change.)
-- Run once in Supabase → SQL Editor. Safe to run again.
-- =====================================================================

-- ---------- UID verification ----------
alter table public.profiles add column if not exists verified boolean not null default false;

create table if not exists public.uid_checks (
  player_id uuid primary key references public.profiles(id) on delete cascade,
  image_path text not null check (char_length(image_path) <= 200),
  status text not null default 'pending' check (status in ('pending','verified','rejected')),
  note text not null default '' check (char_length(note) <= 120),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);
alter table public.uid_checks enable row level security;
revoke all on public.uid_checks from anon, authenticated;
grant select on public.uid_checks to authenticated;
drop policy if exists "own or admin uid check" on public.uid_checks;
create policy "own or admin uid check" on public.uid_checks for select to authenticated using (player_id = auth.uid() or public.is_admin());

create or replace function public.request_uid_check(p_path text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and not banned) then raise exception 'Make your player profile first.'; end if;
  if exists (select 1 from public.profiles where id = auth.uid() and verified) then raise exception 'Your UID is already verified.'; end if;
  if p_path is null or p_path not like auth.uid()::text || '/%' then raise exception 'Upload the screenshot again.'; end if;
  insert into public.uid_checks (player_id, image_path, status, note, created_at, reviewed_at)
  values (auth.uid(), left(p_path, 200), 'pending', '', now(), null)
  on conflict (player_id) do update set image_path = excluded.image_path, status = 'pending', note = '', created_at = now(), reviewed_at = null;
end $$;

create or replace function public.review_uid(p_player uuid, p_ok boolean, p_note text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only.'; end if;
  update public.uid_checks set status = case when p_ok then 'verified' else 'rejected' end,
         note = left(coalesce(p_note, ''), 120), reviewed_at = now() where player_id = p_player;
  update public.profiles set verified = p_ok where id = p_player;
  if not found then raise exception 'Player not found.'; end if;
end $$;

-- changing the game UID removes the ✅ (the screenshot was for the old UID)
create or replace function public.uid_changed() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.game_uid is distinct from old.game_uid then
    new.verified := false;
    delete from public.uid_checks where player_id = new.id;
  end if;
  return new;
end $$;
drop trigger if exists profiles_uid_changed on public.profiles;
create trigger profiles_uid_changed before update of game_uid on public.profiles for each row execute function public.uid_changed();

-- private bucket for the profile screenshots
do $$
begin
  insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('proofs', 'proofs', false, 3145728, array['image/jpeg', 'image/png', 'image/webp'])
  on conflict (id) do update set public = false, file_size_limit = 3145728;
  execute 'drop policy if exists "proof upload own" on storage.objects';
  execute 'create policy "proof upload own" on storage.objects for insert to authenticated with check (bucket_id = ''proofs'' and (storage.foldername(name))[1] = auth.uid()::text)';
  execute 'drop policy if exists "proof read own or admin" on storage.objects';
  execute 'create policy "proof read own or admin" on storage.objects for select to authenticated using (bucket_id = ''proofs'' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()))';
  execute 'drop policy if exists "proof delete admin" on storage.objects';
  execute 'create policy "proof delete admin" on storage.objects for delete to authenticated using (bucket_id = ''proofs'' and public.is_admin())';
exception when undefined_table or invalid_schema_name or undefined_column or undefined_function then
  raise notice 'Storage not found here — skipped proofs bucket.';
end $$;

-- ---------- Sponsors & prizes ----------
create table if not exists public.sponsors (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 60),
  link text not null default '' check (link = '' or (link like 'https://%' and char_length(link) <= 200)),
  contact text not null default '' check (char_length(contact) <= 80),
  note text not null default '' check (char_length(note) <= 300),
  public boolean not null default true,
  created_at timestamptz not null default now()
);
create table if not exists public.prizes (
  id uuid primary key default gen_random_uuid(),
  sponsor_id uuid references public.sponsors(id) on delete set null,
  title text not null check (char_length(title) between 1 and 80),
  value text not null default '' check (char_length(value) <= 40),
  match_id uuid references public.matches(id) on delete set null,
  tournament_id uuid references public.tournaments(id) on delete set null,
  winner_id uuid references public.profiles(id) on delete set null,
  winner_text text not null default '' check (char_length(winner_text) <= 60),
  status text not null default 'pending' check (status in ('pending','given')),
  given_at timestamptz,
  note text not null default '' check (char_length(note) <= 200),
  created_at timestamptz not null default now()
);
alter table public.sponsors enable row level security;
alter table public.prizes enable row level security;
revoke all on public.sponsors, public.prizes from anon, authenticated;
grant select, insert, update, delete on public.sponsors, public.prizes to authenticated;
drop policy if exists "admin sponsors" on public.sponsors;
create policy "admin sponsors" on public.sponsors for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "admin prizes" on public.prizes;
create policy "admin prizes" on public.prizes for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "winner sees prize" on public.prizes;
create policy "winner sees prize" on public.prizes for select to authenticated using (winner_id = auth.uid());

-- what players may see about sponsors: only the name and link (no phone / notes)
create or replace view public.sponsor_list as select id, name, link from public.sponsors where public;
revoke all on public.sponsor_list from anon;
grant select on public.sponsor_list to authenticated;

revoke all on function public.request_uid_check(text) from anon;
revoke all on function public.review_uid(uuid, boolean, text) from anon;
revoke all on function public.uid_changed() from public, anon, authenticated;

do $$
declare t text;
begin
  foreach t in array array['uid_checks','sponsors','prizes'] loop
    begin execute format('alter publication supabase_realtime add table public.%I', t);
    exception when duplicate_object or undefined_object then null; end;
  end loop;
end $$;
