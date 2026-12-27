-- Dares (a link that brings a friend to the same questions), travel companions, the trail of days, what others said, and kinder spelling.
create extension if not exists fuzzystrmatch with schema extensions;

create table private.dares (
  code text primary key,
  run_id bigint not null unique references public.dig_journey_plays (id) on delete cascade,
  created_at timestamptz not null default now());
create table private.companions (
  user_id uuid not null references public.profiles (id) on delete cascade,
  friend_id uuid not null references public.profiles (id) on delete cascade,
  since timestamptz not null default now(),
  primary key (user_id, friend_id),
  check (user_id <> friend_id));
create index on private.companions (friend_id);
alter table private.dares enable row level security;
alter table private.companions enable row level security;

-- One code for each finished game that counts
create function public.dare(p_run bigint) returns text language plpgsql security definer set search_path to '' as $$
declare v text;
begin
  if not exists (select 1 from public.dig_journey_plays where id = p_run and user_id = auth.uid() and finished_at is not null and score is not null and not practice)
  then raise exception 'run not found'; end if;
  insert into private.dares (code, run_id) values (substr(replace(gen_random_uuid()::text, '-', ''), 1, 12), p_run) on conflict (run_id) do nothing;
  select code into v from private.dares where run_id = p_run;
  return v;
end $$;

-- What a friend sees: the score to beat, never an answer. `open`: the same questions can still be played.
create function public.dare_view(p_code text) returns jsonb language sql stable security definer set search_path to '' as $$
  select jsonb_build_object('code', d.code, 'name', p.display_name, 'country_iso', j.country_iso, 'country', c.name, 'pack', j.pack,
    'points', jp.points, 'score', jp.score, 'mine', jp.user_id = auth.uid(),
    'open', j.pack or (jp.play_date = private.dig_today() and jp.journey_id = private.journey_for(private.dig_today())),
    'stamps', (select jsonb_agg(coalesce(q.stamp, 0) order by q.round) from public.dig_plays q where q.journey_play_id = jp.id))
  from private.dares d join public.dig_journey_plays jp on jp.id = d.run_id join public.profiles p on p.id = jp.user_id
  join public.dig_journeys j on j.id = jp.journey_id join public.countries c on c.iso2 = j.country_iso
  where d.code = p_code and auth.uid() is not null
$$;

-- Playing after a dare makes the two travel companions: each sees the other on the Friends board
create function public.accept_dare(p_code text) returns boolean language plpgsql security definer set search_path to '' as $$
declare v_from uuid; v_me uuid := auth.uid();
begin
  if v_me is null then raise exception 'not signed in'; end if;
  select jp.user_id into v_from from private.dares d join public.dig_journey_plays jp on jp.id = d.run_id where d.code = p_code;
  if v_from is null or v_from = v_me then return false; end if;
  if not exists (select 1 from public.dig_journey_plays where user_id = v_me and score is not null and not practice) then return false; end if;
  if exists (select 1 from private.companions where user_id = v_me and friend_id = v_from) then return true; end if;
  perform private.spend('dare', 50);
  if (select count(*) from private.companions where user_id = v_me) >= 200 or (select count(*) from private.companions where user_id = v_from) >= 200 then return false; end if;
  insert into private.companions (user_id, friend_id) values (v_me, v_from), (v_from, v_me) on conflict do nothing;
  return true;
end $$;

-- Days on the trail. One missed day is a rest day; two in a row and a new trail begins. With a look at tomorrow.
create function public.trail() returns jsonb language sql stable security definer set search_path to '' as $$
  with days as (
    select distinct jp.play_date as d from public.dig_journey_plays jp join public.dig_journeys j on j.id = jp.journey_id
    where jp.user_id = auth.uid() and not jp.practice and not j.pack and jp.score is not null),
  marked as (select d, sum(case when d - before <= 2 then 0 else 1 end) over (order by d) as walk from (select d, lag(d) over (order by d) as before from days) x),
  walks as (select walk, count(*)::int as n, max(d) as last from marked group by walk),
  t as (select private.dig_today() as today),
  next as (select j.country_iso, c.name, j.title from t, public.dig_journeys j join public.countries c on c.iso2 = j.country_iso where j.id = private.journey_for(t.today + 1))
  select jsonb_build_object(
    'days', coalesce((select w.n from walks w, t where w.last >= t.today - 2 order by w.last desc limit 1), 0),
    'best', coalesce((select max(n) from walks), 0),
    'week', (select jsonb_agg(exists (select 1 from days where d = g::date) order by g) from t, generate_series(t.today - 6, t.today, interval '1 day') g),
    'saved', (select not is_anonymous from auth.users where id = auth.uid()),
    'companions', (select count(*) from private.companions where user_id = auth.uid()),
    'tomorrow', (select jsonb_build_object('country_iso', country_iso, 'country', name, 'theme', nullif(split_part(title, ': ', 2), '')) from next))
  from t where auth.uid() is not null
$$;

-- After a game that counts: for each question, what most people say and one of the rarest answers
create function public.recap(p_run bigint) returns jsonb language sql stable security definer set search_path to '' as $$
  select jsonb_agg(jsonb_build_object('round', q.round, 'question', p.prompt, 'stamp', q.stamp,
    'answer', (select a.canonical from public.dig_finds f join public.dig_answers a on a.id = f.answer_id where f.play_id = q.id order by f.created_at limit 1),
    'common', (select jsonb_build_object('answer', a.canonical, 'share', round(a.share, 4)) from public.dig_answers a where a.prompt_id = q.prompt_id order by a.share desc nulls last, a.id limit 1),
    'rare', (select a.canonical from public.dig_answers a, private.rarity(coalesce(a.share, 1)) r where a.prompt_id = q.prompt_id and r.stamp = 5
               order by md5(a.id::text || jp.play_date::text) limit 1)) order by q.round)
  from public.dig_journey_plays jp join public.dig_plays q on q.journey_play_id = jp.id join public.dig_prompts p on p.id = q.prompt_id
  where jp.id = p_run and jp.user_id = auth.uid() and jp.score is not null and not jp.practice
$$;

-- Today's theme beside the country
create or replace function public.daily() returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare
  v_j public.dig_journeys;
  v_jp bigint;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select * into v_j from public.dig_journeys where id = private.journey_for(private.dig_today());
  if not found then raise exception 'nothing scheduled'; end if;
  select id into v_jp from public.dig_journey_plays
   where user_id = auth.uid() and journey_id = v_j.id and play_date = private.dig_today() and not practice;
  return jsonb_build_object(
    'country_iso', v_j.country_iso,
    'country', (select name from public.countries where iso2 = v_j.country_iso),
    'theme', nullif(split_part(v_j.title, ': ', 2), ''),
    'questions', (select count(*) from public.dig_journey_rounds where journey_id = v_j.id),
    'run', case when v_jp is null then null else private.daily_run(v_jp) end);
end $$;

-- Knowing the answer matters, spelling it doesn't: exact, then letters in common, then a slip or two of the finger
create or replace function public.submit_dig_guess(p_play bigint, p_guess text) returns jsonb language plpgsql security definer set search_path to '' as $$
declare
  v_play public.dig_plays;
  v_seconds int;
  v_n text := private.norm(p_guess);
  v_answer bigint;
  v_sim real;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select * into v_play from public.dig_plays where id = p_play and user_id = auth.uid();
  if not found then raise exception 'play not found'; end if;
  if v_play.finished_at is not null then return jsonb_build_object('status', 'finished'); end if;

  select seconds into v_seconds from public.dig_prompts where id = v_play.prompt_id;
  if now() > v_play.started_at + make_interval(secs => v_seconds + 5) then
    return jsonb_build_object('status', 'time_up');
  end if;

  if length(v_n) < 2 then return jsonb_build_object('status', 'not_found'); end if;

  select a.id into v_answer
  from public.dig_answers a
  where a.prompt_id = v_play.prompt_id
    and (private.norm(a.canonical) = v_n or exists (select 1 from unnest(a.aliases) x where private.norm(x) = v_n))
  limit 1;

  if v_answer is null and length(v_n) >= 4 then
    select a.id, max(extensions.similarity(private.norm(c), v_n)) as s into v_answer, v_sim
    from public.dig_answers a, unnest(array_append(a.aliases, a.canonical)) c
    where a.prompt_id = v_play.prompt_id
    group by a.id
    order by s desc limit 1;
    if v_sim is null or v_sim < 0.5 then v_answer := null; end if;
  end if;

  -- one wrong letter in a word of five or more, two in a word of eight or more; the first letter must be right
  if v_answer is null and length(v_n) >= 4 then
    select a.id into v_answer
    from public.dig_answers a, unnest(array_append(a.aliases, a.canonical)) c, lateral (select private.norm(c) as w) n
    where a.prompt_id = v_play.prompt_id and length(n.w) >= 5 and left(n.w, 1) = left(v_n, 1)
      and extensions.levenshtein_less_equal(n.w, v_n, 2) <= case when least(length(n.w), length(v_n)) >= 7 and greatest(length(n.w), length(v_n)) >= 8 then 2 else 1 end
    order by extensions.levenshtein_less_equal(n.w, v_n, 2), a.share desc nulls last, a.id limit 1;
  end if;

  if v_answer is null then
    insert into public.dig_misses (play_id, raw_text) values (p_play, left(p_guess, 80));
    return jsonb_build_object('status', 'not_found');
  end if;

  if exists (select 1 from public.dig_finds where play_id = p_play and answer_id = v_answer) then
    return jsonb_build_object('status', 'duplicate') || private.dig_find_view(v_answer);
  end if;

  insert into public.dig_finds (play_id, answer_id, raw_text) values (p_play, v_answer, left(p_guess, 80));
  return jsonb_build_object('status', 'found') || private.dig_find_view(v_answer);
end $$;

-- A Friends board: every point since Monday, daily and open countries, for the player and their companions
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

revoke all on function public.dare(bigint), public.dare_view(text), public.accept_dare(text), public.trail(), public.recap(bigint) from public, anon;
grant execute on function public.dare(bigint), public.dare_view(text), public.accept_dare(text), public.trail(), public.recap(bigint) to authenticated;
