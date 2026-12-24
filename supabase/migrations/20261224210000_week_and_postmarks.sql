-- A weekly ranking anyone can win playing two days, and the result a player can share as a postmarked stamp.

-- 'today': points in today's country. 'week': the best two days since Monday, so weekend players
-- can win too. 'world': the best day for each country, added up.
create or replace function public.rankings(p_board text default 'today') returns jsonb
language sql stable security definer set search_path = '' as $$
  with scores as (
    select jp.user_id, case when p_board = 'week' then jp.play_date::text else j.country_iso end as what, max(jp.points) as points
    from public.dig_journey_plays jp join public.dig_journeys j on j.id = jp.journey_id
    where not jp.practice and jp.score is not null and case p_board
      when 'world' then true
      when 'week' then jp.play_date between date_trunc('week', private.dig_today()::timestamp)::date and private.dig_today()
      else jp.play_date = private.dig_today() and jp.journey_id = private.journey_for(private.dig_today()) end
    group by 1, 2),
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

-- How the player did on one day: today so far, or the last day they finished before today, which is final.
-- mark: 'winner', then 'gold' (top 10%), 'silver' (25%), 'bronze' (50%) and 'explorer'. With fewer than
-- 20 players a percentage means little, so there is only 'winner' or 'place'.
create function public.day_result(p_today boolean default true) returns jsonb
language sql stable security definer set search_path = '' as $$
  with mine as (
    select jp.id, jp.journey_id, jp.play_date, jp.points, jp.score, j.country_iso
    from public.dig_journey_plays jp join public.dig_journeys j on j.id = jp.journey_id
    where jp.user_id = auth.uid() and not jp.practice and jp.score is not null
      and case when p_today then jp.play_date = private.dig_today() else jp.play_date < private.dig_today() end
    order by jp.play_date desc, jp.id desc limit 1),
  field as (
    select count(*) as players, count(*) filter (where o.points > m.points) + 1 as rank, count(*) filter (where o.points < m.points) as behind
    from mine m join public.dig_journey_plays o on o.journey_id = m.journey_id and o.play_date = m.play_date and not o.practice and o.score is not null)
  select jsonb_build_object(
    'date', m.play_date, 'final', not p_today, 'country_iso', m.country_iso,
    'name', (select display_name from public.profiles where id = auth.uid()),
    'points', m.points, 'score', m.score, 'players', f.players, 'rank', f.rank,
    'beat_pct', case when f.players > 1 then round(100.0 * f.behind / (f.players - 1)) end,
    'stamp', (select max(d.stamp) from public.dig_plays d where d.journey_play_id = m.id),
    'mark', case when f.rank = 1 and f.players > 1 then 'winner' when f.players < 20 then 'place'
                 when f.rank <= f.players * 0.10 then 'gold' when f.rank <= f.players * 0.25 then 'silver'
                 when f.rank <= f.players * 0.50 then 'bronze' else 'explorer' end)
  from mine m, field f
$$;
revoke all on function public.day_result(boolean) from public, anon, authenticated;
grant execute on function public.day_result(boolean) to authenticated;
