-- explore() asked the same questions 260 times over, once for each country and game: 217 ms a visit on average.
-- Now every table is read once and the answers are put together at the end. What it returns is the same.
create or replace function private.world(p_user uuid)
returns jsonb language sql stable set search_path = '' as $$
  with today as materialized (select private.dig_today() as d, private.journey_for(private.dig_today()) as journey),
  lands as (select distinct country_iso as iso from public.dig_journeys where review_status = 'approved'),
  mine as materialized (
    select jp.id, jp.journey_id, jp.pack, jp.play_date, jp.finished_at, jp.points, jp.score, j.country_iso as iso
    from public.dig_journey_plays jp join public.dig_journeys j on j.id = jp.journey_id where jp.user_id = p_user and not jp.practice),
  fresh as (
    select s.country_iso as iso, count(*)::int as n from private.pack_sets() s
    where not exists (select 1 from mine m where m.journey_id = s.id) group by s.country_iso),
  went as (
    select m.iso, min(m.id) filter (where m.pack and m.finished_at is null) as going, max(m.id) filter (where m.pack and m.play_date = t.d) as today,
      max(m.id) as last, max(m.id) filter (where m.journey_id = t.journey and m.play_date = t.d) as daily,
      bool_or(m.score is not null) as ever, max(m.points) filter (where m.score is not null) as best
    from mine m cross join today t group by m.iso),
  rare as (
    select l.iso, 'rare' as game, 0 as n, jp.finished_at is not null as finished, jp.id is not null as started, jp.points, coalesce(w.ever, false) as ever, w.best,
      l.iso = h.iso or jp.id is not null or coalesce(f.n, 0) > 0 as open, coalesce(f.n, 0) as unplayed
    from lands l
    left join (select j.country_iso as iso from today t join public.dig_journeys j on j.id = t.journey) h on h.iso = l.iso
    left join went w on w.iso = l.iso left join fresh f on f.iso = l.iso
    left join mine jp on jp.id = case when l.iso = h.iso then w.daily else coalesce(w.going, w.today, case when coalesce(f.n, 0) = 0 then w.last end) end),
  hands as (
    select s.country_iso as iso, s.game, min(p.id) filter (where p.finished_at is null) as going, max(p.id) filter (where p.play_date = t.d) as today, max(p.id) as last,
      count(*) filter (where p.id is null)::int as unplayed, bool_or(p.finished_at is not null) as ever, max(p.points) as best
    from public.game_sets s cross join today t left join public.game_plays p on p.set_id = s.id and p.user_id = p_user
    where s.approved group by s.country_iso, s.game),
  others as (
    select l.iso, g.game, g.n, p.finished_at is not null as finished, p.id is not null as started, p.points, coalesce(h.ever, false) as ever, h.best,
      p.id is not null or coalesce(h.unplayed, 0) > 0 as open, coalesce(h.unplayed, 0) as unplayed
    from lands l cross join (values ('pinpoint', 1), ('where', 2), ('table', 3), ('time', 4)) g (game, n)
    left join hands h on h.iso = l.iso and h.game = g.game
    left join public.game_plays p on p.id = coalesce(h.going, h.today, case when h.unplayed = 0 then h.last end)),
  every as (select * from rare union all select * from others)
  select jsonb_build_object(
    'points', (select coalesce(sum(points), 0) from private.points_book where user_id = p_user),
    'today', (select j.country_iso from today t join public.dig_journeys j on j.id = t.journey),
    'saved', (select not is_anonymous from auth.users where id = p_user),
    'countries', (select jsonb_agg(jsonb_build_object('country_iso', x.iso, 'country', c.name, 'games', x.games) order by x.iso) from (
      select iso, jsonb_agg(jsonb_build_object('game', game, 'ever', ever, 'best', best, 'points', case when finished then points end, 'left', unplayed,
        'state', case when finished then 'done' when started then 'going' when open then 'new' when game = 'rare' then 'waits' else 'soon' end) order by n) as games
      from every group by iso) x join public.countries c on c.iso2 = x.iso))
$$;
revoke all on function private.world(uuid) from public;

create or replace function public.explore()
returns jsonb language sql stable security definer set search_path = '' as $$
  select private.world(auth.uid()) where auth.uid() is not null
$$;

-- What a visitor sees before they play. Nobody is signed in and no player is made until the first game,
-- so passers-by and bots no longer become travellers. It holds no question and nobody's data.
create or replace function public.welcome()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'daily', (select jsonb_build_object('country_iso', j.country_iso, 'country', c.name, 'theme', nullif(split_part(j.title, ': ', 2), ''),
                'questions', (select count(*) from public.dig_journey_rounds r where r.journey_id = j.id), 'run', null)
              from public.dig_journeys j join public.countries c on c.iso2 = j.country_iso where j.id = private.journey_for(private.dig_today())),
    'all', private.world(null) || '{"saved": false}'::jsonb)
$$;
revoke all on function public.welcome() from public;
grant execute on function public.welcome() to anon, authenticated;
