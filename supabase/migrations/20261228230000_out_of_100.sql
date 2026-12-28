-- Every game is now out of 100 instead of 250, and Rare Finds counts once, like the others.
-- All points so far are multiples of 5, so two fifths of them is always a whole number: nothing is rounded.
-- In one country the ranking shows the Roam Score: the best go at each of its games, averaged, out of 100.
alter table public.dig_journey_plays disable trigger book_rare;
update public.dig_plays set points = points * 2 / 5 where points <> 0;
update public.dig_journey_plays set points = points * 2 / 5 where points <> 0;
alter table public.dig_journey_plays enable trigger book_rare;
update public.game_plays set points = points * 2 / 5, marks = array(select m * 2 / 5 from unnest(marks) with ordinality u (m, o) order by o);
update private.points_book set points = case when reason = 'rare' then points / 5 else points * 2 / 5 end where reason in ('rare', 'game');

CREATE OR REPLACE FUNCTION private.book_rare()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if not new.practice and new.score is not null and new.finished_at is not null then
    insert into private.points_book (user_id, reason, ref, points) values (new.user_id, 'rare', new.id, coalesce(new.points, 0))
    on conflict (reason, ref) do nothing;
  end if;
  return null;
end $function$
;

CREATE OR REPLACE FUNCTION public.answer_daily(p_run bigint, p_guess text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
    v_points := v_stamp * 4 / case when v_play.tries > 0 then 2 else 1 end;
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
end $function$
;

CREATE OR REPLACE FUNCTION public.answer_game(p_play bigint, p_part integer, p_answer jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  p public.game_plays; s public.game_sets; a jsonb; v_points int; v_say jsonb := '{}'; v_km numeric; v_right int; v_held jsonb;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select * into p from public.game_plays where id = p_play and user_id = auth.uid() for update;
  if not found then raise exception 'game not found'; end if;
  select * into s from public.game_sets where id = p.set_id;
  -- answered already, or not shown yet: say where the game stands
  if p.finished_at is not null or p.part <> p_part or p.opened_at is null then return jsonb_build_object('stale', true, 'game', private.game_view(p.id)); end if;
  a := s.answers -> p.part;

  if s.game = 'pinpoint' then
    if jsonb_typeof(p_answer) <> 'array' or jsonb_array_length(p_answer) <> 2 or jsonb_typeof(p_answer -> 0) <> 'number' or jsonb_typeof(p_answer -> 1) <> 'number'
       or abs((p_answer ->> 0)::numeric) > 90 or abs((p_answer ->> 1)::numeric) > 180 then raise exception 'not a place'; end if;
    v_km := 12742 * asin(least(1, sqrt(power(sin(radians((a ->> 0)::float - (p_answer ->> 0)::float) / 2), 2)
      + cos(radians((a ->> 0)::float)) * cos(radians((p_answer ->> 0)::float)) * power(sin(radians((a ->> 1)::float - (p_answer ->> 1)::float) / 2), 2))));
    -- the bigger the country, the kinder the measure
    v_points := (select t.pts from (values (40, 20), (90, 16), (160, 12), (260, 8), (450, 4), (1000000, 0)) t (km, pts) where v_km <= t.km * (a ->> 2)::numeric order by t.km limit 1);
    v_say := jsonb_build_object('km', round(v_km), 'spot', v_points = 20);

  elsif s.game = 'where' then
    if jsonb_typeof(p_answer) <> 'number' or p_answer #>> '{}' !~ '^[0-3]$' then raise exception 'not an option'; end if;
    if p.held @> p_answer then return jsonb_build_object('stale', true, 'game', private.game_view(p.id)); end if;
    if p_answer = a then
      -- four points fewer for every four seconds of clearing mist; half of that for the second try
      v_points := (20 - 4 * least(4, floor(greatest(0, extract(epoch from now() - p.opened_at) - 2) / 4)::int)) / (p.tries + 1);
    elsif p.tries = 0 then
      update public.game_plays set tries = 1, held = p.held || p_answer where id = p.id;
      return jsonb_build_object('again', true, 'game', private.game_view(p.id));
    else v_points := 0; end if;

  elsif s.game = 'table' then
    if jsonb_typeof(p_answer) <> 'array' or jsonb_array_length(p_answer) <> 2 or p_answer -> 0 = p_answer -> 1
       or p_answer ->> 0 !~ '^[0-4]$' or p_answer ->> 1 !~ '^[0-4]$' then raise exception 'pick two'; end if;
    v_right := (a @> (p_answer -> 0))::int + (a @> (p_answer -> 1))::int;
    v_points := (array[0, 4, 20])[v_right + 1]; -- one of the two is mostly luck
    v_say := jsonb_build_object('right', (select coalesce(jsonb_agg(x), '[]'::jsonb) from jsonb_array_elements(p_answer) x where a @> x));

  else -- time: p_answer says the place given to each moment, as shown; a tells the true one
    if jsonb_typeof(p_answer) <> 'array' or (select count(distinct x) filter (where x ~ '^[0-4]$') from jsonb_array_elements_text(p_answer) x) <> 5 or jsonb_array_length(p_answer) <> 5
    then raise exception 'five places'; end if;
    select coalesce(jsonb_agg(i), '[]'::jsonb) into v_held from generate_series(0, 4) i where p_answer -> i = a -> i;
    if p.tries = 0 and jsonb_array_length(v_held) < 5 then
      update public.game_plays set tries = 1, held = v_held where id = p.id;
      return jsonb_build_object('again', true, 'game', private.game_view(p.id));
    end if;
    -- right the first time 20, the second time 10; what was right before stays right
    update public.game_plays set held = p.held || v_held,
      marks = (select array_agg(case when p.tries = 0 or p.held @> to_jsonb(i) then 20 when v_held @> to_jsonb(i) then 10 else 0 end order by i) from generate_series(0, 4) i)
    where id = p.id returning * into p;
    v_points := (select sum(m) from unnest(p.marks) m);
    v_say := jsonb_build_object('right', (select jsonb_agg(i) from generate_series(0, 4) i where p.marks[i + 1] > 0));
  end if;

  update public.game_plays set marks = case when s.game = 'time' then marks else marks || v_points end,
    part = p.part + 1, opened_at = null, tries = 0, held = case when s.game = 'time' then held else '[]' end where id = p.id returning * into p;
  if p.part = jsonb_array_length(s.parts) then
    update public.game_plays set finished_at = now(), points = (select sum(m) from unnest(p.marks) m) where id = p.id returning * into p;
    insert into private.points_book (user_id, reason, ref, points) values (p.user_id, 'game', p.id, p.points) on conflict (reason, ref) do nothing;
  end if;
  return v_say || jsonb_build_object('points', v_points, 'game', private.game_view(p.id));
end $function$
;

CREATE OR REPLACE FUNCTION public.ranking_in(p_board text DEFAULT 'today'::text, p_game text DEFAULT 'all'::text, p_iso text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with since as (
    select case when p_board = 'world' then '-infinity'::timestamptz
                when p_board = 'today' then private.dig_today()::timestamp at time zone 'Asia/Kolkata'
                else date_trunc('week', private.dig_today()::timestamp) at time zone 'Asia/Kolkata' end as t),
  circle as (
    select auth.uid() as user_id where p_board = 'friends'
    union select friend_id from private.companions where user_id = auth.uid() and p_board = 'friends'),
  lines as (
    select b.user_id, b.points, b.ref, coalesce(s.game, 'rare') as game, coalesce(s.country_iso, j.country_iso) as iso
    from private.points_book b
    left join public.game_plays g on b.reason = 'game' and g.id = b.ref left join public.game_sets s on s.id = g.set_id
    left join public.dig_journey_plays jp on b.reason = 'rare' and jp.id = b.ref left join public.dig_journeys j on j.id = jp.journey_id
    where b.reason in ('rare', 'game') and b.made_at >= (select t from since)
      and (p_board <> 'friends' or b.user_id in (select user_id from circle))),
  mine as (
    select * from lines where (p_game = 'all' or game = p_game) and (p_iso is null or iso = p_iso)
    union all select user_id, 0, null, null, null from circle),
  per as (
    select user_id, game, iso, count(ref) as goes, case when p_iso is null then sum(points) else max(points) end as points from mine group by user_id, game, iso),
  board as (
    select user_id, case when p_iso is not null and p_game = 'all'
        then round(sum(points)::numeric / (select 1 + count(distinct s.game) from public.game_sets s where s.country_iso = p_iso and s.approved), 1) else sum(points) end as points,
      sum(goes) as games, count(distinct iso) as countries, rank() over (order by sum(points) desc) as rank
    from per group by user_id),
  named as (select b.*, p.display_name from board b join public.profiles p on p.id = b.user_id),
  few as (select * from named order by rank, display_name limit 20),
  shown as (
    select n.*, (select jsonb_agg((select count(*) from mine l join public.dig_plays d on d.journey_play_id = l.ref where l.game = 'rare' and l.user_id = n.user_id and d.stamp = v.level) order by v.level)
                 from generate_series(1, 5) as v(level)) as stamps
    from (select * from few union select * from named where user_id = auth.uid()) n)
  select jsonb_build_object(
    'players', (select count(*) from board),
    'name', (select display_name from public.profiles where id = auth.uid()),
    'crest', (select crest from public.profiles where id = auth.uid()),
    'chosen', (select chosen from public.profiles where id = auth.uid()),
    'beat_pct', (select case when (select count(*) from board) > 1 then round(100.0 * (select count(*) from board o where o.points < m.points)
                   / ((select count(*) from board) - 1)) end from board m where m.user_id = auth.uid()),
    'me', (select private.face(user_id, p_board = 'friends') || jsonb_build_object('rank', rank, 'points', points, 'games', games, 'countries', countries, 'stamps', stamps) from shown where user_id = auth.uid()),
    'top', coalesce((select jsonb_agg(private.face(s.user_id, p_board = 'friends') || jsonb_build_object('rank', s.rank, 'points', s.points, 'games', s.games, 'countries', s.countries, 'stamps', s.stamps,
                       'me', s.user_id = auth.uid()) order by s.rank, s.display_name) from shown s where s.user_id in (select user_id from few)), '[]'::jsonb))
  where auth.uid() is not null and p_board in ('today', 'week', 'world', 'friends') and p_game in ('all', 'rare', 'pinpoint', 'where', 'table', 'time')
$function$
;

CREATE OR REPLACE FUNCTION public.to_beat(p_iso text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with since as (select private.dig_today()::timestamp at time zone 'Asia/Kolkata' as t),
  goes as (
    select jp.user_id, 'rare' as game, jp.points::int as points, jp.finished_at from public.dig_journey_plays jp join public.dig_journeys j on j.id = jp.journey_id
    where j.country_iso = p_iso and not jp.practice and jp.finished_at >= (select t from since)
    union all
    select g.user_id, s.game, g.points, g.finished_at from public.game_plays g join public.game_sets s on s.id = g.set_id
    where s.country_iso = p_iso and g.finished_at >= (select t from since)),
  best as (select distinct on (game) game, points, user_id from goes where points > 0 order by game, points desc, user_id = auth.uid() desc, finished_at),
  board as (select public.ranking_in('today', 'all', p_iso) as r)
  select jsonb_build_object(
    'top', (select case when (r -> 'top' -> 0 ->> 'points')::numeric > 0 then jsonb_build_object('name', r -> 'top' -> 0 -> 'name', 'points', r -> 'top' -> 0 -> 'points',
              'me', coalesce((r -> 'me' ->> 'rank')::int = 1, false)) end from board),
    'games', coalesce((select jsonb_object_agg(game, jsonb_build_object('points', points, 'me', user_id = auth.uid())) from best), '{}'::jsonb))
  where auth.uid() is not null
$function$
;

