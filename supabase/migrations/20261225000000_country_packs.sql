-- Country packs: beside the daily country, others stay open. Each can be played once, on any day.
-- Packs fill the passport and the World ranking. They never count for Today or This week, which stay
-- the same questions for everyone on the same day.
alter table public.dig_journeys add column pack boolean not null default false;
create unique index dig_journeys_one_pack on public.dig_journeys (country_iso) where pack;

create function private.pack_run(p_iso text) returns bigint
language sql stable set search_path = '' as $$
  select jp.id from public.dig_journey_plays jp join public.dig_journeys j on j.id = jp.journey_id
  where j.pack and j.country_iso = p_iso and jp.user_id = auth.uid() and not jp.practice
  order by jp.id limit 1
$$;

-- The open countries, and how far this player got in each
create function public.packs() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('country_iso', j.country_iso, 'country', c.name,
      'started', jp.id is not null, 'finished', jp.finished_at is not null, 'score', jp.score, 'points', jp.points) order by j.id), '[]'::jsonb)
  from public.dig_journeys j join public.countries c on c.iso2 = j.country_iso
  left join public.dig_journey_plays jp on jp.id = private.pack_run(j.country_iso)
  where j.pack and j.review_status = 'approved' and auth.uid() is not null
$$;

-- One open country, in the same shape as daily()
create function public.pack(p_iso text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('country_iso', j.country_iso, 'country', c.name,
    'questions', (select count(*) from public.dig_journey_rounds r where r.journey_id = j.id),
    'run', case when private.pack_run(j.country_iso) is not null then private.daily_run(private.pack_run(j.country_iso)) end)
  from public.dig_journeys j join public.countries c on c.iso2 = j.country_iso
  where j.pack and j.review_status = 'approved' and j.country_iso = p_iso and auth.uid() is not null
$$;

create function public.start_pack(p_iso text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_journey bigint; v_id bigint;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select id into v_journey from public.dig_journeys where pack and review_status = 'approved' and country_iso = p_iso;
  if v_journey is null then raise exception 'country not open'; end if;
  -- one at a time per player, so two taps can't start two games
  perform 1 from public.profiles where id = auth.uid() for update;
  v_id := private.pack_run(p_iso);
  if v_id is null then
    insert into public.dig_journey_plays (user_id, journey_id, play_date) values (auth.uid(), v_journey, private.dig_today()) returning id into v_id;
  end if;
  return private.daily_run(v_id);
end $$;

-- The result of an open country, among everyone who has played it so far
create function public.pack_result(p_iso text) returns jsonb
language sql stable security definer set search_path = '' as $$
  with mine as (select * from public.dig_journey_plays where id = private.pack_run(p_iso) and score is not null),
  field as (
    select count(*) as players, count(*) filter (where o.points > m.points) + 1 as rank, count(*) filter (where o.points < m.points) as behind
    from mine m join public.dig_journey_plays o on o.journey_id = m.journey_id and not o.practice and o.score is not null)
  select jsonb_build_object('date', m.play_date, 'final', false, 'country_iso', p_iso,
    'name', (select display_name from public.profiles where id = auth.uid()),
    'points', m.points, 'score', m.score, 'players', f.players, 'rank', f.rank,
    'beat_pct', case when f.players > 1 then round(100.0 * f.behind / (f.players - 1)) end,
    'stamp', (select max(d.stamp) from public.dig_plays d where d.journey_play_id = m.id), 'mark', 'place')
  from mine m, field f
$$;

-- Packs stay out of the week and of the day's result; otherwise unchanged
create or replace function public.rankings(p_board text default 'today') returns jsonb
language sql stable security definer set search_path = '' as $$
  with scores as (
    select jp.user_id, case when p_board = 'week' then jp.play_date::text else j.country_iso end as what, max(jp.points) as points
    from public.dig_journey_plays jp join public.dig_journeys j on j.id = jp.journey_id
    where not jp.practice and jp.score is not null and case p_board
      when 'world' then true
      when 'week' then not j.pack and jp.play_date between date_trunc('week', private.dig_today()::timestamp)::date and private.dig_today()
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
    'points', m.points, 'score', m.score, 'players', f.players, 'rank', f.rank,
    'beat_pct', case when f.players > 1 then round(100.0 * f.behind / (f.players - 1)) end,
    'stamp', (select max(d.stamp) from public.dig_plays d where d.journey_play_id = m.id),
    'mark', case when f.rank = 1 and f.players > 1 then 'winner' when f.players < 20 then 'place'
                 when f.rank <= f.players * 0.10 then 'gold' when f.rank <= f.players * 0.25 then 'silver'
                 when f.rank <= f.players * 0.50 then 'bronze' else 'explorer' end)
  from mine m, field f
$$;
revoke all on function private.pack_run(text), public.packs(), public.pack(text), public.start_pack(text), public.pack_result(text) from public, anon, authenticated;
grant execute on function public.packs(), public.pack(text), public.start_pack(text), public.pack_result(text) to authenticated;
