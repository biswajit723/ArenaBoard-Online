-- ===== YouTube connect access requests =====
-- While the Google app is in "Testing", only Gmail addresses the owner adds as test users can connect YouTube.
-- Players ask for access in the app; the admin copies the list into Google Cloud → Audience → Test users.
create table if not exists public.yt_access (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null check (char_length(email) <= 120 and email ~* '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
  status text not null default 'pending' check (status in ('pending', 'added')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.yt_access enable row level security;
revoke all on public.yt_access from anon;
grant select, insert, delete on public.yt_access to authenticated;
grant update (email, status) on public.yt_access to authenticated;

drop policy if exists "yt_access read" on public.yt_access;
create policy "yt_access read" on public.yt_access for select to authenticated using (user_id = auth.uid() or public.is_admin());
drop policy if exists "yt_access ask" on public.yt_access;
create policy "yt_access ask" on public.yt_access for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "yt_access edit" on public.yt_access;
create policy "yt_access edit" on public.yt_access for update to authenticated using (user_id = auth.uid() or public.is_admin()) with check (user_id = auth.uid() or public.is_admin());
drop policy if exists "yt_access remove" on public.yt_access;
create policy "yt_access remove" on public.yt_access for delete to authenticated using (user_id = auth.uid() or public.is_admin());

-- only the admin can mark "added"; a new or changed email always goes back to "pending"
create or replace function public.yt_access_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.email := lower(trim(new.email));
  new.updated_at := now();
  if not public.is_admin() then
    if tg_op = 'INSERT' or new.email is distinct from old.email then new.status := 'pending';
    else new.status := old.status; end if;
  end if;
  return new;
end $$;
revoke execute on function public.yt_access_guard() from public, anon, authenticated;
drop trigger if exists yt_access_guard on public.yt_access;
create trigger yt_access_guard before insert or update on public.yt_access for each row execute function public.yt_access_guard();
