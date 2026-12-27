-- Traveller identity: a page for every traveller, an animal of your choice, friends by asking, challenges between friends,
-- and real travels private until their owner shows them.

alter table public.profiles add column code text not null default substr(replace(gen_random_uuid()::text, '-', ''), 1, 12);
alter table public.profiles add constraint profiles_code_key unique (code);
alter table public.profiles add column show_travels boolean not null default false;

create table private.friend_requests (
  from_id uuid not null references public.profiles (id) on delete cascade,
  to_id uuid not null references public.profiles (id) on delete cascade,
  declined boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (from_id, to_id),
  check (from_id <> to_id));
create index on private.friend_requests (to_id);
alter table private.friend_requests enable row level security;

-- A finished game put before a friend
create table private.challenges (
  run_id bigint not null references public.dig_journey_plays (id) on delete cascade,
  to_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (run_id, to_id));
create index on private.challenges (to_id);
alter table private.challenges enable row level security;

-- What a traveller has done in the game
create function private.stats(p_user uuid) returns jsonb language sql stable set search_path to '' as $$
  with runs as (
    select jp.id, j.country_iso, jp.points from public.dig_journey_plays jp join public.dig_journeys j on j.id = jp.journey_id
    where jp.user_id = p_user and not jp.practice and jp.score is not null),
  held as (
    select r.country_iso, d.stamp, count(*) as n from public.dig_plays d join runs r on r.id = d.journey_play_id where d.stamp is not null group by 1, 2)
  select jsonb_build_object(
    'points', (select coalesce(sum(best), 0) from (select max(points) as best from runs group by country_iso) b),
    'explored', (select count(distinct country_iso) from runs),
    'stamps', (select count(*) from held),
    'legendary', (select coalesce(sum(n), 0) from held where stamp = 5),
    'sets', (select count(*) from (select country_iso from held group by country_iso having count(*) = 5) s),
    'collection', (select coalesce(jsonb_agg(jsonb_build_object('country_iso', country_iso, 'levels', levels) order by top desc, country_iso), '[]'::jsonb)
                   from (select country_iso, jsonb_agg(stamp order by stamp) as levels, max(stamp) as top from held group by country_iso) c))
$$;

-- As before, with a code for the traveller's page; countries visited only if they chose to show them
create or replace function private.face(p_user uuid, p_friend boolean) returns jsonb language sql stable set search_path to '' as $$
  select jsonb_build_object('code', p.code, 'name', p.display_name, 'crest', p.crest, 'home', p.home_country,
    'google', exists (select 1 from auth.identities i where i.user_id = p.id and i.provider = 'google'),
    'photo', case when p.show_photo then private.google_photo(p.id) end,
    'days', (select count(distinct jp.play_date) from public.dig_journey_plays jp where jp.user_id = p.id and not jp.practice and jp.finished_at is not null),
    'visited', case when p.show_travels then (select count(distinct v.country_iso) from public.visits v where v.user_id = p.id) end)
    || case when p_friend then jsonb_build_object('instagram', (select h.instagram from private.handles h where h.user_id = p.id)) else '{}'::jsonb end
  from public.profiles p where p.id = p_user
$$;

-- 'me', 'friend', 'asked' (I asked them), 'asks' (they asked me) or 'none'. A request that was turned down still reads 'asked' to whoever sent it.
create function private.bond(p_me uuid, p_them uuid) returns text language sql stable set search_path to '' as $$
  select case
    when p_me = p_them then 'me'
    when exists (select 1 from private.companions where user_id = p_me and friend_id = p_them) then 'friend'
    when exists (select 1 from private.friend_requests where from_id = p_me and to_id = p_them) then 'asked'
    when exists (select 1 from private.friend_requests where from_id = p_them and to_id = p_me and not declined) then 'asks'
    else 'none' end
$$;

create function public.traveller(p_code text) returns jsonb language sql stable security definer set search_path to '' as $$
  select private.face(p.id, private.bond(auth.uid(), p.id) in ('friend', 'me')) || jsonb_build_object(
    'bond', private.bond(auth.uid(), p.id),
    'stats', private.stats(p.id),
    'mine', private.stats(auth.uid()),
    'my_crest', (select crest from public.profiles where id = auth.uid()))
  from public.profiles p where p.code = p_code and auth.uid() is not null
$$;

-- Friends, those who asked, and challenges still open to this player
create function public.circle() returns jsonb language sql stable security definer set search_path to '' as $$
  select jsonb_build_object(
    'friends', (select coalesce(jsonb_agg(private.face(c.friend_id, true) order by c.since desc), '[]'::jsonb) from private.companions c where c.user_id = auth.uid()),
    'asks', (select coalesce(jsonb_agg(private.face(r.from_id, false) order by r.created_at desc), '[]'::jsonb)
             from (select * from private.friend_requests where to_id = auth.uid() and not declined order by created_at desc limit 50) r),
    'challenges', (select coalesce(jsonb_agg(public.dare_view(d.code) order by h.created_at desc), '[]'::jsonb)
             from private.challenges h join private.dares d on d.run_id = h.run_id join public.dig_journey_plays jp on jp.id = h.run_id join public.dig_journeys j on j.id = jp.journey_id
             where h.to_id = auth.uid()
               and (j.pack or (jp.play_date = private.dig_today() and jp.journey_id = private.journey_for(private.dig_today())))
               and exists (select 1 from private.companions c where c.user_id = auth.uid() and c.friend_id = jp.user_id)
               and not exists (select 1 from public.dig_journey_plays o where o.user_id = auth.uid() and o.journey_id = jp.journey_id and not o.practice and o.score is not null
                                 and (j.pack or o.play_date = jp.play_date))))
  where auth.uid() is not null
$$;

create function public.ask_friend(p_code text) returns text language plpgsql security definer set search_path to '' as $$
declare v_me uuid := auth.uid(); v_them uuid; v_bond text;
begin
  if v_me is null then raise exception 'not signed in'; end if;
  if private.is_shared() then raise exception 'the shared preview player has no friends'; end if;
  select id into v_them from public.profiles where code = p_code;
  if v_them is null then raise exception 'no such traveller'; end if;
  v_bond := private.bond(v_me, v_them);
  -- they had asked already, even if it was turned down at the time: now both want it
  if v_bond <> 'friend' and exists (select 1 from private.friend_requests where from_id = v_them and to_id = v_me) then
    if (select count(*) from private.companions where user_id = v_me) >= 200 or (select count(*) from private.companions where user_id = v_them) >= 200 then return v_bond; end if;
    delete from private.friend_requests where (from_id = v_them and to_id = v_me) or (from_id = v_me and to_id = v_them);
    insert into private.companions (user_id, friend_id) values (v_me, v_them), (v_them, v_me) on conflict do nothing;
    return 'friend';
  end if;
  if v_bond = 'none' then
    perform private.spend('ask', 20);
    insert into private.friend_requests (from_id, to_id) values (v_me, v_them);
    return 'asked';
  end if;
  return v_bond;
end $$;

-- Turns down a request, takes back one's own, or ends a friendship. The other side isn't told.
create function public.leave_friend(p_code text) returns text language plpgsql security definer set search_path to '' as $$
declare v_me uuid := auth.uid(); v_them uuid;
begin
  if v_me is null then raise exception 'not signed in'; end if;
  select id into v_them from public.profiles where code = p_code;
  if v_them is null then return 'none'; end if;
  delete from private.companions where (user_id = v_me and friend_id = v_them) or (user_id = v_them and friend_id = v_me);
  delete from private.friend_requests where from_id = v_me and to_id = v_them and not declined;
  update private.friend_requests set declined = true where from_id = v_them and to_id = v_me;
  return private.bond(v_me, v_them);
end $$;

create function public.challenge(p_run bigint, p_code text) returns boolean language plpgsql security definer set search_path to '' as $$
declare v_them uuid;
begin
  select id into v_them from public.profiles where code = p_code;
  if v_them is null or private.bond(auth.uid(), v_them) <> 'friend' then return false; end if;
  perform public.dare(p_run); -- refuses a game that isn't the player's own, finished and counted
  perform private.spend('challenge', 100);
  insert into private.challenges (run_id, to_id) values (p_run, v_them) on conflict do nothing;
  return true;
end $$;

-- An animal and a word before it, or a name of one's own
create function public.set_identity(p_crest text, p_word text default null, p_own text default null) returns text language plpgsql security definer set search_path to '' as $$
declare v text;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if private.is_shared() then raise exception 'the shared preview player keeps its name'; end if;
  if p_crest is null or p_crest <> all (array['Albatross','Camel','Condor','Crane','Dolphin','Falcon','Fox','Gecko','Heron','Ibex','Kingfisher','Koala',
      'Lynx','Otter','Panda','Pelican','Puffin','Quokka','Swallow','Tern','Tiger','Toucan','Turtle','Whale']) then raise exception 'no such animal' using errcode = '22023'; end if;
  perform private.spend('identity', 40);
  if trim(coalesce(p_own, '')) <> '' then
    v := private.good_name(p_own);
    if v is null then raise exception 'not a name' using errcode = '22023'; end if;
  else
    if p_word is null or p_word <> all (array['Amber','Bold','Bright','Calm','Coral','Curious','Daring','Drifting','Early','Gentle','Golden','Happy',
        'Indigo','Jade','Lucky','Merry','Quiet','Roaming','Silver','Sunny','Swift','Wandering','Wild','Windy']) then raise exception 'no such word' using errcode = '22023'; end if;
    v := p_word || ' ' || p_crest;
  end if;
  update public.profiles set crest = p_crest, display_name = v, chosen = trim(coalesce(p_own, '')) <> '' where id = auth.uid();
  return v;
end $$;

create function public.set_travels(p_on boolean) returns boolean language plpgsql security definer set search_path to '' as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  update public.profiles set show_travels = coalesce(p_on, false) where id = auth.uid();
  return coalesce(p_on, false);
end $$;

create or replace function public.account() returns jsonb language sql stable security definer set search_path to '' as $$
  select jsonb_build_object(
    'code', p.code,
    'name', p.display_name,
    'crest', p.crest,
    'chosen', p.chosen,
    -- offered, never used without a tap
    'first_name', (select private.good_name(split_part(i.identity_data->>'full_name', ' ', 1)) from auth.identities i where i.user_id = p.id and i.provider = 'google' limit 1),
    'google', exists (select 1 from auth.identities i where i.user_id = p.id and i.provider = 'google'),
    'photo', private.google_photo(p.id),
    'show_photo', p.show_photo,
    'show_travels', p.show_travels,
    'home', p.home_country,
    'instagram', (select h.instagram from private.handles h where h.user_id = p.id),
    'since', (p.created_at at time zone 'Asia/Kolkata')::date,
    'shared', private.is_shared(),
    'saved', not u.is_anonymous and not private.is_shared(),
    'email', case when not private.is_shared() then u.email end,
    'days', (select count(distinct jp.play_date) from public.dig_journey_plays jp where jp.user_id = p.id and not jp.practice and jp.finished_at is not null),
    'stamps', (select count(*) from public.dig_plays d join public.dig_journey_plays jp on jp.id = d.journey_play_id
                where jp.user_id = p.id and not jp.practice and jp.finished_at is not null and d.stamp is not null),
    'visited', (select count(distinct v.country_iso) from public.visits v where v.user_id = p.id),
    'stats', private.stats(p.id))
  from public.profiles p join auth.users u on u.id = p.id where p.id = auth.uid()
$$;

revoke all on function private.stats(uuid), private.bond(uuid, uuid) from public, anon, authenticated;
revoke all on function public.traveller(text), public.circle(), public.ask_friend(text), public.leave_friend(text), public.challenge(bigint, text), public.set_identity(text, text, text), public.set_travels(boolean) from public, anon;
grant execute on function public.traveller(text), public.circle(), public.ask_friend(text), public.leave_friend(text), public.challenge(bigint, text), public.set_identity(text, text, text), public.set_travels(boolean) to authenticated;
