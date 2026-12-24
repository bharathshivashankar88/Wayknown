-- Accounts, the profile page, and a smaller surface for players to touch.

-- 1. PERMISSIONS. The app only ever calls functions, so players need no rights on any table.
-- Row level security stays on as the second lock.
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
-- a new function can be called by nobody until a migration grants it
alter default privileges revoke execute on functions from public;
alter default privileges in schema public revoke execute on functions from anon, authenticated;
-- left over from the first prototype
revoke all on function public.challenge_countries, public.get_challenge, public.recompute_my_scores, public.submit_answer from public, anon, authenticated;

-- 2. LIMITS. How often a player may do something in one day.
create table private.usage (
  user_id uuid not null references public.profiles (id) on delete cascade,
  day date not null,
  action text not null,
  n int not null default 1,
  primary key (user_id, day, action)
);
alter table private.usage enable row level security;
revoke all on private.usage from public, anon, authenticated;

create function private.spend(p_action text, p_max int) returns void
language plpgsql set search_path = '' as $$
declare v int;
begin
  insert into private.usage as u (user_id, day, action) values (auth.uid(), private.dig_today(), p_action)
  on conflict (user_id, day, action) do update set n = u.n + 1 returning n into v;
  if v > p_max then raise exception 'daily limit reached' using errcode = 'P0429'; end if;
end $$;

create or replace function public.start_daily(p_practice boolean default false) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_id bigint;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if p_practice then perform private.spend('practice', 30); end if;
  -- two steps: a stable function can't see a row inserted by the same statement
  v_id := (public.start_journey(p_practice)->>'journey_play_id')::bigint;
  if v_id is null then
    select id into v_id from public.dig_journey_plays
     where user_id = auth.uid() and journey_id = private.journey_for(private.dig_today())
       and play_date = private.dig_today() and practice = p_practice
     order by id desc limit 1;
  end if;
  return private.daily_run(v_id);
end $$;

create or replace function public.new_name() returns text
language plpgsql security definer set search_path = '' as $$
declare v text := private.random_name();
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  perform private.spend('name', 30);
  update public.profiles set display_name = v where id = auth.uid();
  return v;
end $$;

-- 3. THE PROFILE. Only ever about the player who asks.
-- The preview account that everyone shares until anonymous sign-in is on: it can't be saved or deleted.
create function private.is_shared() returns boolean
language sql stable set search_path = '' as $$
  select coalesce((select email = 'demo@wayknown.app' from auth.users where id = auth.uid()), false)
$$;

create function public.account() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'name', p.display_name,
    'home', p.home_country,
    'since', (p.created_at at time zone 'Asia/Kolkata')::date,
    'shared', private.is_shared(),
    'saved', not u.is_anonymous and not private.is_shared(),
    'email', case when not private.is_shared() then u.email end,
    'days', (select count(distinct jp.play_date) from public.dig_journey_plays jp where jp.user_id = p.id and not jp.practice and jp.finished_at is not null),
    'stamps', (select count(*) from public.dig_plays d join public.dig_journey_plays jp on jp.id = d.journey_play_id
                where jp.user_id = p.id and not jp.practice and jp.finished_at is not null and d.stamp is not null),
    'visited', (select count(distinct v.country_iso) from public.visits v where v.user_id = p.id))
  from public.profiles p join auth.users u on u.id = p.id where p.id = auth.uid()
$$;

create function public.set_home(p_iso text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if p_iso is not null and not exists (select 1 from public.countries where iso2 = p_iso) then raise exception 'unknown country'; end if;
  update public.profiles set home_country = p_iso where id = auth.uid();
end $$;

-- Deletes the sign-in, and with it every row that belongs to the player.
create function public.delete_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if private.is_shared() then raise exception 'the shared preview player can''t be deleted'; end if;
  delete from auth.users where id = auth.uid();
end $$;

revoke all on function private.spend(text, int), private.is_shared(), public.account(), public.set_home(text), public.delete_account() from public, anon, authenticated;
grant execute on function public.account(), public.set_home(text), public.delete_account() to authenticated;
