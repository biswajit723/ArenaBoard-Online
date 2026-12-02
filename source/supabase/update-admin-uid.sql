-- =====================================================================
-- ArenaBoard update: an admin's game UID can be reused (e.g. the admin's
-- email account + his own player account with the same UID). Between
-- normal players a UID is still unique. Safe to run more than once.
-- =====================================================================
alter table public.profiles drop constraint if exists profiles_game_uid_key;
create unique index if not exists profiles_player_uid_uniq on public.profiles (game_uid) where role = 'player';
