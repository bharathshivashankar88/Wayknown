-- Every open country offers a new set of five questions each day, until a player has had them all.
-- Nobody meets a set twice. The country of the day stays the shared challenge: its sets are kept back
-- until their day has passed, then join their country's sets.
-- What counts as an open-country game is now a fact about the game, not about the questions.
alter table public.dig_journey_plays add column pack boolean not null default false;
update public.dig_journey_plays jp set pack = true from public.dig_journeys j where j.id = jp.journey_id and j.pack;
create index dig_journey_plays_mine on public.dig_journey_plays (user_id, play_date) where pack;
drop index public.dig_journeys_one_pack;

-- The sets a country can offer today
create function private.pack_sets(p_iso text default null) returns table (id bigint, country_iso text, pack boolean)
language sql stable set search_path to '' as $$
  select j.id, j.country_iso, j.pack from public.dig_journeys j
  where j.review_status = 'approved' and (p_iso is null or j.country_iso = p_iso)
    and (j.pack or exists (select 1 from public.dig_schedule s where s.journey_id = j.id and s.play_date < private.dig_today()))
    and not exists (select 1 from public.dig_schedule s where s.journey_id = j.id and s.play_date >= private.dig_today())
    and j.id is distinct from private.journey_for(private.dig_today())
$$;

-- The set behind a friend's dare, when that friend played an open country
create function private.dared_set(p_iso text, p_dare text) returns bigint
language sql stable set search_path to '' as $$
  select jp.journey_id from private.dares d join public.dig_journey_plays jp on jp.id = d.run_id join public.dig_journeys j on j.id = jp.journey_id
  where d.code = p_dare and jp.pack and j.country_iso = p_iso and j.review_status = 'approved'
$$;

-- The set to start next: the friend's, or the first this player has never had
create function private.next_set(p_iso text, p_dare text default null) returns bigint
language sql stable set search_path to '' as $$
  select coalesce(private.dared_set(p_iso, p_dare),
    (select s.id from private.pack_sets(p_iso) s
     where not exists (select 1 from public.dig_journey_plays o where o.user_id = auth.uid() and o.journey_id = s.id and not o.practice)
     order by s.pack desc, s.id limit 1))
$$;

drop function public.packs(), public.pack(text), public.start_pack(text), public.pack_result(text), private.pack_run(text);

-- The game to show for a country. With a dare: this player's game on the same questions. Otherwise one left
-- unfinished, then the one started today, then the last one once every set has been played.
create function private.pack_run(p_iso text, p_dare text default null) returns bigint
language sql stable set search_path to '' as $$
  with mine as (
    select jp.id, jp.journey_id, jp.pack, jp.play_date, jp.finished_at from public.dig_journey_plays jp join public.dig_journeys j on j.id = jp.journey_id
    where jp.user_id = auth.uid() and not jp.practice and j.country_iso = p_iso),
  dared as (select private.dared_set(p_iso, p_dare) as journey_id)
  select case when (select journey_id from dared) is not null
    then (select m.id from mine m, dared where m.journey_id = dared.journey_id order by m.id desc limit 1)
    else coalesce(
      (select id from mine where pack and finished_at is null order by id limit 1),
      (select id from mine where pack and play_date = private.dig_today() order by id desc limit 1),
      (select id from mine where private.next_set(p_iso) is null order by id desc limit 1)) end
$$;

-- The open countries, and where this player is in each. "left": sets still to come after the one shown
create function public.packs() returns jsonb
language sql stable security definer set search_path to '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('country_iso', c.iso2, 'country', c.name,
      'started', jp.id is not null, 'finished', jp.finished_at is not null, 'score', jp.score, 'points', jp.points,
      'left', o.unplayed - case when jp.id is null then 1 else 0 end) order by o.first), '[]'::jsonb)
  from (select s.country_iso, min(s.id) as first, count(*) filter (where not exists (
          select 1 from public.dig_journey_plays p where p.user_id = auth.uid() and p.journey_id = s.id and not p.practice)) as unplayed
        from private.pack_sets() s group by s.country_iso) o
  join public.countries c on c.iso2 = o.country_iso
  left join public.dig_journey_plays jp on jp.id = private.pack_run(o.country_iso)
  where auth.uid() is not null
$$;

-- One open country, in the same shape as daily()
create function public.pack(p_iso text, p_dare text default null) returns jsonb
language sql stable security definer set search_path to '' as $$
  with now as (select private.pack_run(p_iso, p_dare) as run),
  it as (select now.run, coalesce((select journey_id from public.dig_journey_plays where id = now.run), private.next_set(p_iso, p_dare)) as id from now)
  select jsonb_build_object('country_iso', j.country_iso, 'country', c.name, 'theme', nullif(split_part(j.title, ': ', 2), ''),
    'questions', (select count(*) from public.dig_journey_rounds r where r.journey_id = j.id),
    'left', (select count(*) from private.pack_sets(p_iso) s where s.id <> j.id
             and not exists (select 1 from public.dig_journey_plays p where p.user_id = auth.uid() and p.journey_id = s.id and not p.practice)),
    'run', case when it.run is not null then private.daily_run(it.run) end)
  from it join public.dig_journeys j on j.id = it.id join public.countries c on c.iso2 = j.country_iso
  where auth.uid() is not null
$$;

create function public.start_pack(p_iso text, p_dare text default null) returns jsonb
language plpgsql security definer set search_path to '' as $$
declare v_journey bigint; v_id bigint;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  -- one at a time per player, so two taps can't start two games
  perform 1 from public.profiles where id = auth.uid() for update;
  v_id := private.pack_run(p_iso, p_dare);
  if v_id is null then
    v_journey := private.next_set(p_iso, p_dare);
    if v_journey is null then raise exception 'country not open'; end if;
    insert into public.dig_journey_plays (user_id, journey_id, play_date, pack) values (auth.uid(), v_journey, private.dig_today(), true) returning id into v_id;
  end if;
  return private.daily_run(v_id);
end $$;

-- The result of an open-country game, among everyone who has had the same questions so far
CREATE FUNCTION public.pack_result(p_iso text, p_run bigint default null)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with mine as (select * from public.dig_journey_plays where id = coalesce(p_run, private.pack_run(p_iso)) and user_id = auth.uid() and score is not null),
  field as (
    select count(*) as players, count(*) filter (where o.points > m.points) + 1 as rank, count(*) filter (where o.points < m.points) as behind
    from mine m join public.dig_journey_plays o on o.journey_id = m.journey_id and not o.practice and o.score is not null)
  select jsonb_build_object('date', m.play_date, 'final', false, 'country_iso', p_iso,
    'name', (select display_name from public.profiles where id = auth.uid()),
    'crest', (select crest from public.profiles where id = auth.uid()), 'chosen', (select chosen from public.profiles where id = auth.uid()),
    'points', m.points, 'score', m.score, 'players', f.players, 'rank', f.rank,
    'beat_pct', case when f.players > 1 then round(100.0 * f.behind / (f.players - 1)) end,
    'stamp', (select max(d.stamp) from public.dig_plays d where d.journey_play_id = m.id), 'mark', 'place')
  from mine m, field f
$function$;

-- The other functions: the same as before, asking the game instead of the questions
CREATE OR REPLACE FUNCTION public.dare_view(p_code text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select private.face(jp.user_id, true) || jsonb_build_object('code', d.code, 'country_iso', j.country_iso, 'country', c.name, 'pack', jp.pack,
    'points', jp.points, 'score', jp.score, 'mine', jp.user_id = auth.uid(),
    'open', jp.pack or (jp.play_date = private.dig_today() and jp.journey_id = private.journey_for(private.dig_today())),
    'played', exists (select 1 from public.dig_journey_plays o where o.user_id = auth.uid() and o.journey_id = jp.journey_id and not o.practice and o.score is not null and (jp.pack or o.play_date = jp.play_date)),
    'stamps', (select jsonb_agg(coalesce(q.stamp, 0) order by q.round) from public.dig_plays q where q.journey_play_id = jp.id))
  from private.dares d join public.dig_journey_plays jp on jp.id = d.run_id
  join public.dig_journeys j on j.id = jp.journey_id join public.countries c on c.iso2 = j.country_iso
  where d.code = p_code and auth.uid() is not null
$function$;

CREATE OR REPLACE FUNCTION public.circle()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select jsonb_build_object(
    'friends', (select coalesce(jsonb_agg(private.face(c.friend_id, true) order by c.since desc), '[]'::jsonb) from private.companions c where c.user_id = auth.uid()),
    'asks', (select coalesce(jsonb_agg(private.face(r.from_id, false) order by r.created_at desc), '[]'::jsonb)
             from (select * from private.friend_requests where to_id = auth.uid() and not declined order by created_at desc limit 50) r),
    'challenges', (select coalesce(jsonb_agg(public.dare_view(d.code) order by h.created_at desc), '[]'::jsonb)
             from private.challenges h join private.dares d on d.run_id = h.run_id join public.dig_journey_plays jp on jp.id = h.run_id join public.dig_journeys j on j.id = jp.journey_id
             where h.to_id = auth.uid()
               and (jp.pack or (jp.play_date = private.dig_today() and jp.journey_id = private.journey_for(private.dig_today())))
               and exists (select 1 from private.companions c where c.user_id = auth.uid() and c.friend_id = jp.user_id)
               and not exists (select 1 from public.dig_journey_plays o where o.user_id = auth.uid() and o.journey_id = jp.journey_id and not o.practice and o.score is not null
                                 and (jp.pack or o.play_date = jp.play_date))))
  where auth.uid() is not null
$function$;

CREATE OR REPLACE FUNCTION public.rankings(p_board text DEFAULT 'today'::text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with circle as (
    select auth.uid() as user_id where p_board = 'friends'
    union select friend_id from private.companions where user_id = auth.uid() and p_board = 'friends'),
  scores as (
    select jp.user_id, case p_board when 'week' then jp.play_date::text when 'friends' then jp.id::text else j.country_iso end as what, max(jp.points) as points
    from public.dig_journey_plays jp join public.dig_journeys j on j.id = jp.journey_id
    where not jp.practice and jp.score is not null and case p_board
      when 'world' then true
      when 'friends' then jp.user_id in (select user_id from circle) and jp.play_date between date_trunc('week', private.dig_today()::timestamp)::date and private.dig_today()
      when 'week' then not jp.pack and jp.play_date between date_trunc('week', private.dig_today()::timestamp)::date and private.dig_today()
      else jp.play_date = private.dig_today() and jp.journey_id = private.journey_for(private.dig_today()) end
    group by 1, 2
    union all select user_id, '', 0 from circle),
  best as (
    select user_id, points from (select *, row_number() over (partition by user_id order by points desc) as n from scores) s
    where p_board <> 'week' or n <= 2),
  board as (
    select user_id, sum(points)::int as points, count(*) as countries, rank() over (order by sum(points) desc) as rank
    from best group by user_id),
  shown as (select b.*, p.display_name from board b join public.profiles p on p.id = b.user_id)
  select jsonb_build_object(
    'players', (select count(*) from board),
    'name', (select display_name from public.profiles where id = auth.uid()),
    'crest', (select crest from public.profiles where id = auth.uid()),
    'chosen', (select chosen from public.profiles where id = auth.uid()),
    'beat_pct', (select case when (select count(*) from board) > 1 then round(100.0 * (select count(*) from board o where o.points < m.points)
                   / ((select count(*) from board) - 1)) end from board m where m.user_id = auth.uid()),
    'me', (select private.face(user_id, p_board = 'friends') || jsonb_build_object('rank', rank, 'points', points, 'countries', countries) from shown where user_id = auth.uid()),
    'top', coalesce((select jsonb_agg(private.face(user_id, p_board = 'friends') || jsonb_build_object('rank', rank, 'points', points, 'countries', countries,
                       'me', user_id = auth.uid()) order by rank, display_name) from (select * from shown order by rank, display_name limit 20) t), '[]'::jsonb))
  where auth.uid() is not null
$function$;

CREATE OR REPLACE FUNCTION public.day_result(p_today boolean DEFAULT true)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with mine as (
    select jp.id, jp.journey_id, jp.play_date, jp.points, jp.score, j.country_iso
    from public.dig_journey_plays jp join public.dig_journeys j on j.id = jp.journey_id
    where jp.user_id = auth.uid() and not jp.practice and not jp.pack and jp.score is not null
      and case when p_today then jp.play_date = private.dig_today() else jp.play_date < private.dig_today() end
    order by jp.play_date desc, jp.id desc limit 1),
  field as (
    select count(*) as players, count(*) filter (where o.points > m.points) + 1 as rank, count(*) filter (where o.points < m.points) as behind
    from mine m join public.dig_journey_plays o on o.journey_id = m.journey_id and o.play_date = m.play_date and not o.practice and o.score is not null)
  select jsonb_build_object(
    'date', m.play_date, 'final', not p_today, 'country_iso', m.country_iso,
    'name', (select display_name from public.profiles where id = auth.uid()),
    'crest', (select crest from public.profiles where id = auth.uid()), 'chosen', (select chosen from public.profiles where id = auth.uid()),
    'points', m.points, 'score', m.score, 'players', f.players, 'rank', f.rank,
    'beat_pct', case when f.players > 1 then round(100.0 * f.behind / (f.players - 1)) end,
    'stamp', (select max(d.stamp) from public.dig_plays d where d.journey_play_id = m.id),
    'mark', case when f.rank = 1 and f.players > 1 then 'winner' when f.players < 20 then 'place'
                 when f.rank <= f.players * 0.10 then 'gold' when f.rank <= f.players * 0.25 then 'silver'
                 when f.rank <= f.players * 0.50 then 'bronze' else 'explorer' end)
  from mine m, field f
$function$;

CREATE OR REPLACE FUNCTION public.trail()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with days as (
    select distinct jp.play_date as d from public.dig_journey_plays jp join public.dig_journeys j on j.id = jp.journey_id
    where jp.user_id = auth.uid() and not jp.practice and not jp.pack and jp.score is not null),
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
$function$;

revoke all on function private.pack_sets(text), private.dared_set(text, text), private.next_set(text, text), private.pack_run(text, text),
  public.packs(), public.pack(text, text), public.start_pack(text, text), public.pack_result(text, bigint) from public, anon, authenticated;
grant execute on function public.packs(), public.pack(text, text), public.start_pack(text, text), public.pack_result(text, bigint) to authenticated;
