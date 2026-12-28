-- The same ranking, for one country as well: the best in Japan, in one game or in all of them. No country means everywhere.
create or replace function public.ranking_in(p_board text default 'today', p_game text default 'all', p_iso text default null) returns jsonb language sql stable security definer set search_path to '' as $$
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
  board as (
    select user_id, sum(points)::int as points, count(ref) as games, count(distinct iso) as countries, rank() over (order by sum(points) desc) as rank
    from mine group by user_id),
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
$$;
revoke all on function public.ranking_in(text, text, text) from public, anon;
grant execute on function public.ranking_in(text, text, text) to authenticated;

-- pages still open from before
create or replace function public.standings(p_board text default 'today', p_game text default 'all') returns jsonb language sql stable security definer set search_path to '' as $$
  select public.ranking_in(p_board, p_game)
$$;
