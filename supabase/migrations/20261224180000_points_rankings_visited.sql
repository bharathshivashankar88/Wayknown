-- Rarity points with a 20-second clock, rankings, traveller names and visited countries.

-- 1. PRICES. Each answer's share of all right answers, blended from the editor's estimate
-- (worth 100 players) and what real players said on earlier days. Set once a day, on the first
-- play of the question that day, so everyone playing the same day gets the same points.
alter table public.dig_answers add column share numeric, add column points smallint;
alter table public.dig_prompts add column priced_on date, add column priced_from int not null default 0;
alter table public.dig_plays add column points smallint not null default 0, add column slow boolean not null default false,
  add column stamp smallint check (stamp between 1 and 5); -- 1 Common .. 5 Legendary: the stamp this answer earned

create function private.rarity(p_share numeric) returns table (stamp smallint, points smallint)
language sql immutable set search_path = '' as $$
  select t.stamp::smallint, (t.stamp * 10)::smallint from (values
    (0.10, 1), (0.04, 2), (0.015, 3), (0.005, 4), (0, 5) -- Common, Uncommon, Rare, Epic, Legendary
  ) t (floor, stamp) where p_share >= t.floor order by t.floor desc limit 1
$$;

create function private.price_prompt(p_prompt bigint) returns void
language plpgsql set search_path = '' as $$
declare
  v_today date := private.dig_today();
begin
  if (select priced_on from public.dig_prompts where id = p_prompt) = v_today then return; end if;
  perform 1 from public.dig_prompts where id = p_prompt for update;
  if (select priced_on from public.dig_prompts where id = p_prompt) = v_today then return; end if;

  with said as (
    select a.id, a.editor_share, count(p.id) as n
    from public.dig_answers a
    left join public.dig_finds f on f.answer_id = a.id
    left join public.dig_plays p on p.id = f.play_id and not p.practice and p.play_date < v_today
    where a.prompt_id = p_prompt group by a.id),
  blended as (
    select id, (100 * editor_share / sum(editor_share) over () + n) / (100 + sum(n) over ()) as share from said)
  update public.dig_answers a set share = b.share, points = (select r.points from private.rarity(b.share) r)
  from blended b where b.id = a.id;

  update public.dig_prompts set priced_on = v_today, priced_from = (
    select count(*) from public.dig_finds f join public.dig_plays p on p.id = f.play_id
    where p.prompt_id = p_prompt and not p.practice and p.play_date < v_today)
  where id = p_prompt;
end $$;

-- 2. THE GAME. A question's words stay on the server until it is opened, which starts its clock.
create or replace function private.daily_run(p_jp bigint) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'id', jp.id,
    'practice', jp.practice,
    'finished', jp.finished_at is not null,
    'score', (select count(*) from public.dig_plays d where d.journey_play_id = jp.id
                and exists (select 1 from public.dig_finds f where f.play_id = d.id)),
    'points', (select coalesce(sum(d.points), 0) from public.dig_plays d where d.journey_play_id = jp.id),
    'questions', (select jsonb_agg(jsonb_build_object(
        'round', r.round,
        'question', case when d.id is not null then p.prompt end,
        'tries', coalesce(d.tries, 0),
        'done', d.finished_at is not null,
        'points', coalesce(d.points, 0),
        'stamp', d.stamp,
        'seconds_left', case when d.id is not null and d.finished_at is null
                             then greatest(0, 20 - extract(epoch from now() - d.started_at))::numeric(4,1) end,
        'answer', (select x.canonical from public.dig_finds f join public.dig_answers x on x.id = f.answer_id
                    where f.play_id = d.id order by f.created_at limit 1)) order by r.round)
      from public.dig_journey_rounds r
      join public.dig_prompts p on p.id = r.prompt_id
      left join public.dig_plays d on d.journey_play_id = jp.id and d.round = r.round
      where r.journey_id = jp.journey_id))
  from public.dig_journey_plays jp where jp.id = p_jp
$$;

create function private.next_round(p_jp bigint) returns int
language sql stable set search_path = '' as $$
  select min(r.round)::int from public.dig_journey_plays jp
  join public.dig_journey_rounds r on r.journey_id = jp.journey_id
  where jp.id = p_jp and not exists (
    select 1 from public.dig_plays d where d.journey_play_id = jp.id and d.round = r.round and d.finished_at is not null)
$$;

-- Show the next question and start its clock. Opening it again never restarts the clock.
create function public.open_question(p_run bigint) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_jp public.dig_journey_plays;
  v_round int;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select * into v_jp from public.dig_journey_plays where id = p_run and user_id = auth.uid() for update;
  if not found then raise exception 'run not found'; end if;
  v_round := private.next_round(v_jp.id);
  if v_jp.finished_at is null and v_round is not null then
    perform private.price_prompt((select prompt_id from public.dig_journey_rounds where journey_id = v_jp.journey_id and round = v_round));
    perform public.start_round(v_jp.id, v_round);
  end if;
  return private.daily_run(v_jp.id);
end $$;

create or replace function public.answer_daily(p_run bigint, p_guess text) returns jsonb
language plpgsql security definer set search_path = '' as $$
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
  -- the row lock stops two answers sent at once from both counting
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
  -- two seconds of grace for slow connections
  v_slow := now() > v_play.started_at + interval '22 seconds';

  if v_res->>'status' = 'found' then
    v_status := 'correct';
    select * into v_answer from public.dig_answers where id = (v_res->>'answer_id')::bigint;
    -- after the clock any right answer earns the Common stamp; a second try earns half the points
    v_stamp := case when v_slow then 1 else (select r.stamp from private.rarity(coalesce(v_answer.share, 1)) r) end;
    v_points := v_stamp * 10 / case when v_play.tries > 0 then 2 else 1 end;
    update public.dig_plays set finished_at = now(), tries = tries + 1, points = v_points, stamp = v_stamp, slow = v_slow where id = v_play.id;
  elsif v_play.tries + 1 >= 2 then
    v_status := 'missed';
    select * into v_answer from public.dig_answers where prompt_id = v_play.prompt_id order by share desc nulls last, id limit 1;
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

-- 3. NAMES. Rankings are public to players, so names are drawn by the server: nobody can type one,
-- and nothing from an email address is ever shown.
create function private.random_name() returns text
language sql volatile set search_path = '' as $$
  select (array['Amber','Bold','Bright','Calm','Coral','Curious','Daring','Drifting','Early','Gentle','Golden','Happy',
                'Indigo','Jade','Lucky','Merry','Quiet','Roaming','Silver','Sunny','Swift','Wandering','Wild','Windy'])[1 + floor(random() * 24)::int]
      || ' ' ||
         (array['Albatross','Camel','Condor','Crane','Dolphin','Falcon','Fox','Gecko','Heron','Ibex','Kingfisher','Koala',
                'Lynx','Otter','Panda','Pelican','Puffin','Quokka','Swallow','Tern','Tiger','Toucan','Turtle','Whale'])[1 + floor(random() * 24)::int]
      || ' ' || (10 + floor(random() * 90)::int)
$$;
create or replace function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name) values (new.id, private.random_name());
  return new;
end $$;
update public.profiles set display_name = private.random_name();
-- players could otherwise write any name straight into their profile
revoke update on public.profiles from authenticated, anon;
grant update (home_country) on public.profiles to authenticated;

create function public.new_name() returns text
language plpgsql security definer set search_path = '' as $$
declare v text := private.random_name();
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  update public.profiles set display_name = v where id = auth.uid();
  return v;
end $$;

-- 4. RANKINGS. 'today': points in today's country. 'world': the best day for each country, added up.
create function public.rankings(p_board text default 'today') returns jsonb
language sql stable security definer set search_path = '' as $$
  with best as (
    select jp.user_id, j.country_iso, max(jp.points) as points
    from public.dig_journey_plays jp join public.dig_journeys j on j.id = jp.journey_id
    where not jp.practice and jp.score is not null
      and (p_board = 'world' or (jp.play_date = private.dig_today() and jp.journey_id = private.journey_for(private.dig_today())))
    group by jp.user_id, j.country_iso),
  board as (
    select user_id, sum(points)::int as points, count(*) as countries, rank() over (order by sum(points) desc) as rank
    from best group by user_id),
  shown as (
    select b.*, p.display_name as name,
      (select count(distinct v.country_iso) from public.visits v where v.user_id = b.user_id) as visited
    from board b join public.profiles p on p.id = b.user_id)
  select jsonb_build_object(
    'players', (select count(*) from board),
    'name', (select display_name from public.profiles where id = auth.uid()),
    'beat_pct', (select case when (select count(*) from board) > 1 then round(100.0 * (select count(*) from board o where o.points < m.points)
                   / ((select count(*) from board) - 1)) end from board m where m.user_id = auth.uid()),
    'me', (select jsonb_build_object('rank', rank, 'name', name, 'points', points, 'countries', countries, 'visited', visited) from shown where user_id = auth.uid()),
    'top', coalesce((select jsonb_agg(jsonb_build_object('rank', rank, 'name', name, 'points', points, 'countries', countries, 'visited', visited,
                       'me', user_id = auth.uid()) order by rank, name) from (select * from shown order by rank, name limit 20) t), '[]'::jsonb))
  where auth.uid() is not null
$$;

-- The passport: per country, the best score and points, and how many of each stamp the player holds
create or replace function public.passport() returns jsonb
language sql stable security definer set search_path = '' as $$
  with runs as (
    select jp.id, j.country_iso, jp.score, jp.points, jp.play_date
    from public.dig_journey_plays jp join public.dig_journeys j on j.id = jp.journey_id
    where jp.user_id = auth.uid() and not jp.practice and jp.score is not null)
  select coalesce(jsonb_agg(jsonb_build_object(
      'country_iso', c.country_iso, 'score', c.score, 'points', c.points, 'date', c.last,
      'stamps', (select jsonb_agg((select count(*) from public.dig_plays d join runs r on r.id = d.journey_play_id
                                    where r.country_iso = c.country_iso and d.stamp = n) order by n) from generate_series(1, 5) n)
    ) order by c.last desc, c.country_iso), '[]'::jsonb)
  from (select country_iso, max(score) as score, max(points)::int as points, max(play_date) as last from runs group by country_iso) c
$$;

-- 5. VISITED COUNTRIES. The player's own word, so they never earn points.
create function public.visited() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(country_iso order by first), '[]'::jsonb)
  from (select country_iso, min(id) as first from public.visits where user_id = auth.uid() group by country_iso) t
$$;
create function public.set_visited(p_iso text, p_on boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if p_on then
    insert into public.visits (user_id, country_iso)
    select auth.uid(), c.iso2 from public.countries c where c.iso2 = p_iso
      and not exists (select 1 from public.visits v where v.user_id = auth.uid() and v.country_iso = p_iso);
  else
    delete from public.visits where user_id = auth.uid() and country_iso = p_iso;
  end if;
  return public.visited();
end $$;

revoke all on function private.rarity(numeric), private.price_prompt(bigint), private.daily_run(bigint), private.next_round(bigint), private.random_name() from public, anon, authenticated;
revoke all on function public.open_question(bigint), public.new_name(), public.rankings(text), public.visited(), public.set_visited(text, boolean) from public, anon;
grant execute on function public.open_question(bigint), public.new_name(), public.rankings(text), public.visited(), public.set_visited(text, boolean) to authenticated;
