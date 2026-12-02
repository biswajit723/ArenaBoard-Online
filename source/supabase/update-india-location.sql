-- =====================================================================
-- JIT ESPORTS — All-India location: State → District → City
-- Run once in Supabase → SQL Editor. Safe to run again.
-- =====================================================================
alter table public.profiles add column if not exists state text not null default '' check (char_length(state) <= 50);

-- some district / city names are longer than 30 letters (e.g. "Chhatrapati Sambhajinagar (Aurangabad)")
alter table public.profiles drop constraint if exists profiles_district_check;
alter table public.profiles add constraint profiles_district_check check (char_length(district) <= 50);
alter table public.profiles drop constraint if exists profiles_city_check;
alter table public.profiles add constraint profiles_city_check check (char_length(city) <= 50);

-- players can change their own state too
grant update (ign, game_uid, avatar, district, city, play_role, state) on public.profiles to authenticated;

-- players who already chose a West Bengal district get "West Bengal" as their state
update public.profiles set state = 'West Bengal'
where state = '' and district in ('Alipurduar','Bankura','Birbhum','Cooch Behar','Dakshin Dinajpur','Darjeeling','Hooghly','Howrah','Jalpaiguri','Jhargram','Kalimpong','Kolkata','Malda','Murshidabad','Nadia','North 24 Parganas','Paschim Bardhaman','Paschim Medinipur','Purba Bardhaman','Purba Medinipur','Purulia','South 24 Parganas','Uttar Dinajpur');
