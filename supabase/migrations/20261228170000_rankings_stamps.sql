-- The ranking also says how many stamps of each level stand behind the points: Common first, five numbers.
create or replace function public.rankings(p_board text default 'today') returns jsonb language sql stable security definer set search_path to '' as $$
  with circle as (
    select auth.uid() as user_id where p_board = 'friends'
    union select friend_id from private.companions where user_id = auth.uid() and p_board = 'friends'),
  plays as (
    select jp.id, jp.user_id, jp.points, case p_board when 'week' then jp.play_date::text when 'friends' then jp.id::text else j.country_iso end as what
    from public.dig_journey_plays jp join public.dig_journeys j on j.id = jp.journey_id
    where not jp.practice and jp.score is not null and case p_board
      when 'world' then true
      when 'friends' then jp.user_id in (select user_id from circle) and jp.play_date between date_trunc('week', private.dig_today()::timestamp)::date and private.dig_today()
      when 'week' then not jp.pack and jp.play_date between date_trunc('week', private.dig_today()::timestamp)::date and private.dig_today()
      else jp.play_date = private.dig_today() and jp.journey_id = private.journey_for(private.dig_today()) end),
  scores as (
    select user_id, what, max(points) as points from plays group by 1, 2
    union all select user_id, '', 0 from circle),
  best as (
    select user_id, points from (select *, row_number() over (partition by user_id order by points desc) as n from scores) s
    where p_board <> 'week' or n <= 2),
  board as (
    select user_id, sum(points)::int as points, count(*) as countries, rank() over (order by sum(points) desc) as rank
    from best group by user_id),
  named as (select b.*, p.display_name from board b join public.profiles p on p.id = b.user_id),
  few as (select * from named order by rank, display_name limit 20),
  shown as (
    select n.*, (select jsonb_agg((select count(*) from plays g join public.dig_plays d on d.journey_play_id = g.id where g.user_id = n.user_id and d.stamp = l.level) order by l.level)
                 from generate_series(1, 5) as l(level)) as stamps
    from (select * from few union select * from named where user_id = auth.uid()) n)
  select jsonb_build_object(
    'players', (select count(*) from board),
    'name', (select display_name from public.profiles where id = auth.uid()),
    'crest', (select crest from public.profiles where id = auth.uid()),
    'chosen', (select chosen from public.profiles where id = auth.uid()),
    'beat_pct', (select case when (select count(*) from board) > 1 then round(100.0 * (select count(*) from board o where o.points < m.points)
                   / ((select count(*) from board) - 1)) end from board m where m.user_id = auth.uid()),
    'me', (select private.face(user_id, p_board = 'friends') || jsonb_build_object('rank', rank, 'points', points, 'countries', countries, 'stamps', stamps) from shown where user_id = auth.uid()),
    'top', coalesce((select jsonb_agg(private.face(s.user_id, p_board = 'friends') || jsonb_build_object('rank', s.rank, 'points', s.points, 'countries', s.countries, 'stamps', s.stamps,
                       'me', s.user_id = auth.uid()) order by s.rank, s.display_name) from shown s where s.user_id in (select user_id from few)), '[]'::jsonb))
  where auth.uid() is not null
$$;
revoke all on function public.rankings(text) from public, anon;
grant execute on function public.rankings(text) to authenticated;
