-- Travellers look like people: a name they choose, a flag, a Google tick, days played, and if they like a photo.

-- No answer is ever shown that the player didn't give: the recap goes, and a miss stays a mystery.
drop function public.recap(bigint);

-- An Instagram username, typed by the player and never checked with Instagram. Only friends met through a dare see it.
create table private.handles (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  instagram text not null check (instagram ~ '^[a-z0-9_][a-z0-9._]{0,29}$'));
alter table private.handles enable row level security;

create function public.set_instagram(p_name text) returns text language plpgsql security definer set search_path to '' as $$
declare v text := lower(trim(coalesce(p_name, '')));
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if private.is_shared() then raise exception 'the shared preview player has no username'; end if;
  perform private.spend('instagram', 20);
  if v = '' then
    delete from private.handles where user_id = auth.uid();
    return null;
  end if;
  if v !~ '^[a-z0-9_][a-z0-9._]{0,29}$' then raise exception 'not a username' using errcode = '22023'; end if;
  insert into private.handles (user_id, instagram) values (auth.uid(), v) on conflict (user_id) do update set instagram = excluded.instagram;
  return v;
end $$;
revoke all on function public.set_instagram(text) from public, anon;
grant execute on function public.set_instagram(text) to authenticated;

-- The animal is the traveller's crest, kept apart from the name.
alter table public.profiles add column crest text, add column chosen boolean not null default false, add column show_photo boolean not null default false;
update public.profiles set display_name = regexp_replace(display_name, ' [0-9]+$', '');
update public.profiles set crest = regexp_replace(display_name, '^.* ', '');
alter table public.profiles alter column crest set not null;

create or replace function private.random_name() returns text language sql set search_path to '' as $$
  select (array['Amber','Bold','Bright','Calm','Coral','Curious','Daring','Drifting','Early','Gentle','Golden','Happy',
                'Indigo','Jade','Lucky','Merry','Quiet','Roaming','Silver','Sunny','Swift','Wandering','Wild','Windy'])[1 + floor(random() * 24)::int]
      || ' ' ||
         (array['Albatross','Camel','Condor','Crane','Dolphin','Falcon','Fox','Gecko','Heron','Ibex','Kingfisher','Koala',
                'Lynx','Otter','Panda','Pelican','Puffin','Quokka','Swallow','Tern','Tiger','Toucan','Turtle','Whale'])[1 + floor(random() * 24)::int]
$$;

create or replace function private.handle_new_user() returns trigger language plpgsql security definer set search_path to '' as $$
declare v text := private.random_name();
begin
  insert into public.profiles (id, display_name, crest) values (new.id, v, split_part(v, ' ', 2));
  return new;
end $$;

-- Another animal. A name the player chose stays.
create or replace function public.new_name() returns text language plpgsql security definer set search_path to '' as $$
declare v text := private.random_name();
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  perform private.spend('name', 30);
  update public.profiles set crest = split_part(v, ' ', 2), display_name = case when chosen then display_name else v end
    where id = auth.uid() returning display_name into v;
  return v;
end $$;

-- Words no name may hold. The words themselves are loaded apart from the repo, like the questions.
create table private.barred_words (word text primary key check (word ~ '^[a-z]+$'), anywhere boolean not null default false);
alter table private.barred_words enable row level security;

-- The name as it will be kept, or null when it can't be: letters of any language, no digits, links, emoji or rude words
create function private.good_name(p_name text) returns text language plpgsql stable set search_path to '' as $$
declare
  v text := regexp_replace(trim(normalize(coalesce(p_name, ''), NFC)), ' +', ' ', 'g');
  v_plain text;
begin
  if length(v) not between 2 and 20
     or v ~ '[0-9!-&(-,/:-@\[-`{-~]'
     or v ~ '[\u0001-\u001f\u007f-\u00bf\u00d7\u00f7\u0300-\u036f\u2000-\u2018\u201a-\u2bff\u3000-\u3004\ue000-\uf8ff\ufe00-\ufe0f\ufeff\ufff0-\uffff]'
     or v ~ '[\U00010000-\U0010ffff]'
     or v ~ '\.[^ ]{2}'
     or v !~ '^[^ .''’-].*[^ ''’-]$' then
    return null;
  end if;
  -- "fuuuck" and "f u c k" are read as the plain word
  v_plain := regexp_replace(lower(extensions.unaccent(v)), '(.)\1{2,}', '\1', 'g');
  if exists (select 1 from private.barred_words w
             where case when w.anywhere then strpos(regexp_replace(v_plain, '[^a-z]', '', 'g'), w.word) > 0
                        else w.word = any (regexp_split_to_array(v_plain, '[^a-z]+') || regexp_replace(v_plain, '[^a-z]', '', 'g')) end) then
    return null;
  end if;
  return v;
end $$;

-- An empty name goes back to the animal's.
create function public.set_name(p_name text) returns text language plpgsql security definer set search_path to '' as $$
declare v text;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if private.is_shared() then raise exception 'the shared preview player keeps its name'; end if;
  perform private.spend('own name', 20);
  if trim(coalesce(p_name, '')) = '' then
    update public.profiles set chosen = false, display_name = split_part(private.random_name(), ' ', 1) || ' ' || crest
      where id = auth.uid() returning display_name into v;
    return v;
  end if;
  v := private.good_name(p_name);
  if v is null then raise exception 'not a name' using errcode = '22023'; end if;
  update public.profiles set chosen = true, display_name = v where id = auth.uid();
  return v;
end $$;

-- From Google itself: players can't write to auth.identities, unlike their own user_metadata
create function private.google_photo(p_user uuid) returns text language sql stable set search_path to '' as $$
  select i.identity_data->>'avatar_url' from auth.identities i
  where i.user_id = p_user and i.provider = 'google' and i.identity_data->>'avatar_url' ~ '^https://lh3\.googleusercontent\.com/[^ "<>]+$' limit 1
$$;

create function public.set_photo(p_on boolean) returns boolean language plpgsql security definer set search_path to '' as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  update public.profiles set show_photo = coalesce(p_on, false) and private.google_photo(id) is not null where id = auth.uid();
  return (select show_photo from public.profiles where id = auth.uid());
end $$;

-- What other players see of someone. The Instagram username only goes to friends.
create function private.face(p_user uuid, p_friend boolean) returns jsonb language sql stable set search_path to '' as $$
  select jsonb_build_object('name', p.display_name, 'crest', p.crest, 'home', p.home_country,
    'google', exists (select 1 from auth.identities i where i.user_id = p.id and i.provider = 'google'),
    'photo', case when p.show_photo then private.google_photo(p.id) end,
    'days', (select count(distinct jp.play_date) from public.dig_journey_plays jp where jp.user_id = p.id and not jp.practice and jp.finished_at is not null),
    'visited', (select count(distinct v.country_iso) from public.visits v where v.user_id = p.id))
    || case when p_friend then jsonb_build_object('instagram', (select h.instagram from private.handles h where h.user_id = p.id)) else '{}'::jsonb end
  from public.profiles p where p.id = p_user
$$;

revoke all on function private.good_name(text), private.google_photo(uuid), private.face(uuid, boolean) from public, anon, authenticated;
revoke all on function public.set_name(text), public.set_photo(boolean) from public, anon;
grant execute on function public.set_name(text), public.set_photo(boolean) to authenticated;

create or replace function public.account() returns jsonb language sql stable security definer set search_path to '' as $$
  select jsonb_build_object(
    'name', p.display_name,
    'crest', p.crest,
    'chosen', p.chosen,
    -- offered, never used without a tap
    'first_name', (select private.good_name(split_part(i.identity_data->>'full_name', ' ', 1)) from auth.identities i where i.user_id = p.id and i.provider = 'google' limit 1),
    'google', exists (select 1 from auth.identities i where i.user_id = p.id and i.provider = 'google'),
    'photo', private.google_photo(p.id),
    'show_photo', p.show_photo,
    'home', p.home_country,
    'instagram', (select h.instagram from private.handles h where h.user_id = p.id),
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

create or replace function public.dare_view(p_code text) returns jsonb language sql stable security definer set search_path to '' as $$
  select private.face(jp.user_id, true) || jsonb_build_object('code', d.code, 'country_iso', j.country_iso, 'country', c.name, 'pack', j.pack,
    'points', jp.points, 'score', jp.score, 'mine', jp.user_id = auth.uid(),
    'open', j.pack or (jp.play_date = private.dig_today() and jp.journey_id = private.journey_for(private.dig_today())),
    'stamps', (select jsonb_agg(coalesce(q.stamp, 0) order by q.round) from public.dig_plays q where q.journey_play_id = jp.id))
  from private.dares d join public.dig_journey_plays jp on jp.id = d.run_id
  join public.dig_journeys j on j.id = jp.journey_id join public.countries c on c.iso2 = j.country_iso
  where d.code = p_code and auth.uid() is not null
$$;

create or replace function public.rankings(p_board text default 'today') returns jsonb language sql stable security definer set search_path to '' as $$
  with circle as (
    select auth.uid() as user_id where p_board = 'friends'
    union select friend_id from private.companions where user_id = auth.uid() and p_board = 'friends'),
  scores as (
    select jp.user_id, case p_board when 'week' then jp.play_date::text when 'friends' then jp.id::text else j.country_iso end as what, max(jp.points) as points
    from public.dig_journey_plays jp join public.dig_journeys j on j.id = jp.journey_id
    where not jp.practice and jp.score is not null and case p_board
      when 'world' then true
      when 'friends' then jp.user_id in (select user_id from circle) and jp.play_date between date_trunc('week', private.dig_today()::timestamp)::date and private.dig_today()
      when 'week' then not j.pack and jp.play_date between date_trunc('week', private.dig_today()::timestamp)::date and private.dig_today()
      else jp.play_date = private.dig_today() and jp.journey_id = private.journey_for(private.dig_today()) end
    group by 1, 2
    union all select user_id, '', 0 from circle),
  best as (
    select user_id, points from (select *, row_number() over (partition by user_id order by points desc) as n from scores) s
    where p_board <> 'week' or n <= 2),
  board as (
    select user_id, sum(points)::int as points, count(*) as countries, rank() over (order by sum(points) desc) as rank
    from best group by user_id),
  shown as (select b.*, p.display_name from board b join public.profiles p on p.id = b.user_id)
  select jsonb_build_object(
    'players', (select count(*) from board),
    'name', (select display_name from public.profiles where id = auth.uid()),
    'crest', (select crest from public.profiles where id = auth.uid()),
    'chosen', (select chosen from public.profiles where id = auth.uid()),
    'beat_pct', (select case when (select count(*) from board) > 1 then round(100.0 * (select count(*) from board o where o.points < m.points)
                   / ((select count(*) from board) - 1)) end from board m where m.user_id = auth.uid()),
    'me', (select private.face(user_id, p_board = 'friends') || jsonb_build_object('rank', rank, 'points', points, 'countries', countries) from shown where user_id = auth.uid()),
    'top', coalesce((select jsonb_agg(private.face(user_id, p_board = 'friends') || jsonb_build_object('rank', rank, 'points', points, 'countries', countries,
                       'me', user_id = auth.uid()) order by rank, display_name) from (select * from shown order by rank, display_name limit 20) t), '[]'::jsonb))
  where auth.uid() is not null
$$;

create or replace function public.day_result(p_today boolean default true) returns jsonb
language sql stable security definer set search_path = '' as $$
  with mine as (
    select jp.id, jp.journey_id, jp.play_date, jp.points, jp.score, j.country_iso
    from public.dig_journey_plays jp join public.dig_journeys j on j.id = jp.journey_id
    where jp.user_id = auth.uid() and not jp.practice and not j.pack and jp.score is not null
      and case when p_today then jp.play_date = private.dig_today() else jp.play_date < private.dig_today() end
    order by jp.play_date desc, jp.id desc limit 1),
  field as (
    select count(*) as players, count(*) filter (where o.points > m.points) + 1 as rank, count(*) filter (where o.points < m.points) as behind
    from mine m join public.dig_journey_plays o on o.journey_id = m.journey_id and o.play_date = m.play_date and not o.practice and o.score is not null)
  select jsonb_build_object(
    'date', m.play_date, 'final', not p_today, 'country_iso', m.country_iso,
    'name', (select display_name from public.profiles where id = auth.uid()),
    'crest', (select crest from public.profiles where id = auth.uid()), 'chosen', (select chosen from public.profiles where id = auth.uid()),
    'points', m.points, 'score', m.score, 'players', f.players, 'rank', f.rank,
    'beat_pct', case when f.players > 1 then round(100.0 * f.behind / (f.players - 1)) end,
    'stamp', (select max(d.stamp) from public.dig_plays d where d.journey_play_id = m.id),
    'mark', case when f.rank = 1 and f.players > 1 then 'winner' when f.players < 20 then 'place'
                 when f.rank <= f.players * 0.10 then 'gold' when f.rank <= f.players * 0.25 then 'silver'
                 when f.rank <= f.players * 0.50 then 'bronze' else 'explorer' end)
  from mine m, field f
$$;

create or replace function public.pack_result(p_iso text) returns jsonb
language sql stable security definer set search_path = '' as $$
  with mine as (select * from public.dig_journey_plays where id = private.pack_run(p_iso) and score is not null),
  field as (
    select count(*) as players, count(*) filter (where o.points > m.points) + 1 as rank, count(*) filter (where o.points < m.points) as behind
    from mine m join public.dig_journey_plays o on o.journey_id = m.journey_id and not o.practice and o.score is not null)
  select jsonb_build_object('date', m.play_date, 'final', false, 'country_iso', p_iso,
    'name', (select display_name from public.profiles where id = auth.uid()),
    'crest', (select crest from public.profiles where id = auth.uid()), 'chosen', (select chosen from public.profiles where id = auth.uid()),
    'points', m.points, 'score', m.score, 'players', f.players, 'rank', f.rank,
    'beat_pct', case when f.players > 1 then round(100.0 * f.behind / (f.players - 1)) end,
    'stamp', (select max(d.stamp) from public.dig_plays d where d.journey_play_id = m.id), 'mark', 'place')
  from mine m, field f
$$;

-- as before, except that a miss no longer names an answer
create or replace function public.answer_daily(p_run bigint, p_guess text) returns jsonb language plpgsql security definer set search_path to '' as $$
declare
  v_jp public.dig_journey_plays;
  v_play public.dig_plays;
  v_round int;
  v_res jsonb;
  v_status text;
  v_answer public.dig_answers;
  v_slow boolean;
  v_points int := 0;
  v_stamp smallint;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select * into v_jp from public.dig_journey_plays where id = p_run and user_id = auth.uid() for update;
  if not found then raise exception 'run not found'; end if;
  if v_jp.finished_at is not null then raise exception 'run finished'; end if;
  if length(coalesce(p_guess, '')) > 80 or private.norm(p_guess) = '' then
    return jsonb_build_object('status', 'empty', 'run', private.daily_run(v_jp.id));
  end if;

  v_round := private.next_round(v_jp.id);
  select * into v_play from public.dig_plays where journey_play_id = v_jp.id and round = v_round;
  if not found then raise exception 'open the question first'; end if;

  v_res := public.submit_dig_guess(v_play.id, p_guess);
  v_slow := now() > v_play.started_at + interval '22 seconds';

  if v_res->>'status' = 'found' then
    v_status := 'correct';
    select * into v_answer from public.dig_answers where id = (v_res->>'answer_id')::bigint;
    v_stamp := case when v_slow then 1 else (select r.stamp from private.rarity(coalesce(v_answer.share, 1)) r) end;
    v_points := v_stamp * 10 / case when v_play.tries > 0 then 2 else 1 end;
    update public.dig_plays set finished_at = now(), tries = tries + 1, points = v_points, stamp = v_stamp, slow = v_slow where id = v_play.id;
  elsif v_play.tries + 1 >= 2 then
    v_status := 'missed';
    update public.dig_plays set finished_at = now(), tries = tries + 1, slow = v_slow where id = v_play.id;
  else
    v_status := 'again';
    update public.dig_plays set tries = tries + 1 where id = v_play.id;
  end if;

  if v_status <> 'again' and private.next_round(v_jp.id) is null then
    perform public.finish_journey(v_jp.id);
    update public.dig_journey_plays jp
       set score = (private.daily_run(jp.id)->>'score')::smallint,
           points = (select sum(d.points) from public.dig_plays d where d.journey_play_id = jp.id)
     where jp.id = v_jp.id;
  end if;

  return jsonb_build_object(
    'status', v_status,
    'round', v_round,
    'answer', v_answer.canonical,
    'points', v_points,
    'slow', v_slow,
    'second_try', v_play.tries > 0,
    'share', round(v_answer.share, 4),
    'stamp', v_stamp,
    'estimated', (select priced_from < 100 from public.dig_prompts where id = v_play.prompt_id),
    'run', private.daily_run(v_jp.id));
end $$;
