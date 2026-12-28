-- Today's scores to beat in one country: the leader over all its games (saved points, as in the ranking), and the best single go at each game.
create or replace function public.to_beat(p_iso text) returns jsonb language sql stable security definer set search_path to '' as $$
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
    'top', (select case when (r -> 'top' -> 0 ->> 'points')::int > 0 then jsonb_build_object('name', r -> 'top' -> 0 -> 'name', 'points', r -> 'top' -> 0 -> 'points',
              'me', coalesce((r -> 'me' ->> 'rank')::int = 1, false)) end from board),
    'games', coalesce((select jsonb_object_agg(game, jsonb_build_object('points', points, 'me', user_id = auth.uid())) from best), '{}'::jsonb))
  where auth.uid() is not null
$$;
revoke all on function public.to_beat(text) from public, anon;
grant execute on function public.to_beat(text) to authenticated;
