-- No answer is ever shown that the player didn't give: the recap goes, and a miss stays a mystery.
drop function public.recap(bigint);

-- An Instagram username, typed by the player and never checked with Instagram. Only friends met through a dare see it.
create table private.handles (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  instagram text not null check (instagram ~ '^[a-z0-9_][a-z0-9._]{0,29}$'));
alter table private.handles enable row level security;

create function public.set_instagram(p_name text) returns text language plpgsql security definer set search_path to '' as $$
declare v text := lower(trim(coalesce(p_name, '')));
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if private.is_shared() then raise exception 'the shared preview player has no username'; end if;
  perform private.spend('instagram', 20);
  if v = '' then
    delete from private.handles where user_id = auth.uid();
    return null;
  end if;
  if v !~ '^[a-z0-9_][a-z0-9._]{0,29}$' then raise exception 'not a username' using errcode = '22023'; end if;
  insert into private.handles (user_id, instagram) values (auth.uid(), v) on conflict (user_id) do update set instagram = excluded.instagram;
  return v;
end $$;
revoke all on function public.set_instagram(text) from public, anon;
grant execute on function public.set_instagram(text) to authenticated;

create or replace function public.account() returns jsonb language sql stable security definer set search_path to '' as $$
  select jsonb_build_object(
    'name', p.display_name,
    'home', p.home_country,
    'instagram', (select h.instagram from private.handles h where h.user_id = p.id),
    'since', (p.created_at at time zone 'Asia/Kolkata')::date,
    'shared', private.is_shared(),
    'saved', not u.is_anonymous and not private.is_shared(),
    'email', case when not private.is_shared() then u.email end,
    'days', (select count(distinct jp.play_date) from public.dig_journey_plays jp where jp.user_id = p.id and not jp.practice and jp.finished_at is not null),
    'stamps', (select count(*) from public.dig_plays d join public.dig_journey_plays jp on jp.id = d.journey_play_id
                where jp.user_id = p.id and not jp.practice and jp.finished_at is not null and d.stamp is not null),
    'visited', (select count(distinct v.country_iso) from public.visits v where v.user_id = p.id))
  from public.profiles p join auth.users u on u.id = p.id where p.id = auth.uid()
$$;

create or replace function public.dare_view(p_code text) returns jsonb language sql stable security definer set search_path to '' as $$
  select jsonb_build_object('code', d.code, 'name', p.display_name, 'instagram', (select h.instagram from private.handles h where h.user_id = jp.user_id), 'country_iso', j.country_iso, 'country', c.name, 'pack', j.pack,
    'points', jp.points, 'score', jp.score, 'mine', jp.user_id = auth.uid(),
    'open', j.pack or (jp.play_date = private.dig_today() and jp.journey_id = private.journey_for(private.dig_today())),
    'stamps', (select jsonb_agg(coalesce(q.stamp, 0) order by q.round) from public.dig_plays q where q.journey_play_id = jp.id))
  from private.dares d join public.dig_journey_plays jp on jp.id = d.run_id join public.profiles p on p.id = jp.user_id
  join public.dig_journeys j on j.id = jp.journey_id join public.countries c on c.iso2 = j.country_iso
  where d.code = p_code and auth.uid() is not null
$$;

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
    select b.*, p.display_name as name, case when p_board = 'friends' then (select h.instagram from private.handles h where h.user_id = b.user_id) end as instagram,
      (select count(distinct v.country_iso) from public.visits v where v.user_id = b.user_id) as visited
    from board b join public.profiles p on p.id = b.user_id)
  select jsonb_build_object(
    'players', (select count(*) from board),
    'name', (select display_name from public.profiles where id = auth.uid()),
    'beat_pct', (select case when (select count(*) from board) > 1 then round(100.0 * (select count(*) from board o where o.points < m.points)
                   / ((select count(*) from board) - 1)) end from board m where m.user_id = auth.uid()),
    'me', (select jsonb_build_object('rank', rank, 'name', name, 'points', points, 'countries', countries, 'visited', visited) from shown where user_id = auth.uid()),
    'top', coalesce((select jsonb_agg(jsonb_build_object('rank', rank, 'name', name, 'points', points, 'countries', countries, 'visited', visited,
                       'instagram', instagram, 'me', user_id = auth.uid()) order by rank, name) from (select * from shown order by rank, name limit 20) t), '[]'::jsonb))
  where auth.uid() is not null
$$;

-- as before, except that a miss no longer names an answer
create or replace function public.answer_daily(p_run bigint, p_guess text) returns jsonb language plpgsql security definer set search_path to '' as $$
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
  v_slow := now() > v_play.started_at + interval '22 seconds';

  if v_res->>'status' = 'found' then
    v_status := 'correct';
    select * into v_answer from public.dig_answers where id = (v_res->>'answer_id')::bigint;
    v_stamp := case when v_slow then 1 else (select r.stamp from private.rarity(coalesce(v_answer.share, 1)) r) end;
    v_points := v_stamp * 10 / case when v_play.tries > 0 then 2 else 1 end;
    update public.dig_plays set finished_at = now(), tries = tries + 1, points = v_points, stamp = v_stamp, slow = v_slow where id = v_play.id;
  elsif v_play.tries + 1 >= 2 then
    v_status := 'missed';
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
