-- The passport's entry stamps carry the day each level was first earned.
create or replace function public.passport() returns jsonb language sql stable security definer set search_path to '' as $$
  with runs as (
    select jp.id, j.country_iso, jp.score, jp.points, jp.play_date
    from public.dig_journey_plays jp join public.dig_journeys j on j.id = jp.journey_id
    where jp.user_id = auth.uid() and not jp.practice and jp.score is not null)
  select coalesce(jsonb_agg(jsonb_build_object(
      'country_iso', c.country_iso, 'score', c.score, 'points', c.points, 'date', c.last,
      'stamps', (select jsonb_agg((select count(*) from public.dig_plays d join runs r on r.id = d.journey_play_id
                                    where r.country_iso = c.country_iso and d.stamp = n) order by n) from generate_series(1, 5) n),
      'dates', (select jsonb_agg((select min(r.play_date) from public.dig_plays d join runs r on r.id = d.journey_play_id
                                   where r.country_iso = c.country_iso and d.stamp = n) order by n) from generate_series(1, 5) n)
    ) order by c.last desc, c.country_iso), '[]'::jsonb)
  from (select country_iso, max(score) as score, max(points)::int as points, max(play_date) as last from runs group by country_iso) c
$$;
