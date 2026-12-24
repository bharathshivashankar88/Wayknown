-- Practice replays. The first journey of the day is the ranked one and stays on the board.
-- After finishing it, a player can replay the same journey as often as they like for practice.
-- Practice plays never count on the board or towards how rare an answer is.

alter table public.dig_journey_plays add column practice boolean not null default false;
alter table public.dig_plays add column practice boolean not null default false;

-- One ranked journey per player per day; any number of practice runs
alter table public.dig_journey_plays drop constraint dig_journey_plays_user_id_journey_id_play_date_key;
create unique index dig_journey_plays_one_ranked on public.dig_journey_plays (user_id, journey_id, play_date) where not practice;

drop index public.dig_plays_one_per_day;
create unique index dig_plays_one_per_day on public.dig_plays (user_id, prompt_id, play_date) where not practice;

-- Rarity comes from ranked plays only
create or replace function private.dig_share(p_answer bigint) returns numeric
language sql stable set search_path = '' as $$
  with a as (select id, prompt_id, editor_share from public.dig_answers where id = p_answer),
       n as (select count(*) as plays from public.dig_plays p, a
              where p.prompt_id = a.prompt_id and p.finished_at is not null and not p.practice),
       f as (select count(*) as finds from public.dig_finds d join public.dig_plays p on p.id = d.play_id
              where d.answer_id = p_answer and not p.practice)
  select case when n.plays >= 100 then greatest(f.finds::numeric / n.plays, 0.001) else a.editor_share end
  from a, n, f
$$;

create or replace function private.dig_find_view(p_answer bigint) returns jsonb
language sql stable set search_path = '' as $$
  with s as (select private.dig_share(p_answer) as share),
       n as (select count(*) as plays from public.dig_plays p join public.dig_answers a on a.prompt_id = p.prompt_id
             where a.id = p_answer and p.finished_at is not null and not p.practice)
  select jsonb_build_object(
    'answer_id', p_answer,
    'answer', (select canonical from public.dig_answers where id = p_answer),
    'layer', private.dig_layer(s.share, n.plays),
    'layer_name', private.dig_layer_name(private.dig_layer(s.share, n.plays)),
    'share', round(s.share, 3),
    'points', private.dig_points(s.share))
  from s, n
$$;

-- journey_state also says whether this run is practice
create or replace function private.journey_state(p_jp bigint) returns jsonb
language sql stable set search_path = '' as $$
  with jp as (select * from public.dig_journey_plays where id = p_jp)
  select jsonb_build_object(
    'journey_play_id', jp.id,
    'journey_id', jp.journey_id,
    'title', j.title,
    'country_iso', j.country_iso,
    'country_name', (select name from public.countries where iso2 = j.country_iso),
    'play_date', jp.play_date,
    'practice', jp.practice,
    'finished', jp.finished_at is not null,
    'rounds', (
      select jsonb_agg(jsonb_build_object(
        'round', r.round, 'prompt', p.prompt, 'category', p.category, 'seconds', p.seconds,
        'answer_count', (select count(*) from public.dig_answers a where a.prompt_id = p.id),
        'play_id', dp.id, 'started_at', dp.started_at, 'finished', dp.finished_at is not null
      ) order by r.round)
      from public.dig_journey_rounds r
      join public.dig_prompts p on p.id = r.prompt_id
      left join public.dig_plays dp on dp.journey_play_id = jp.id and dp.round = r.round
      where r.journey_id = jp.journey_id),
    'finds', coalesce((
      select jsonb_agg(private.dig_find_view(f.answer_id) || jsonb_build_object('round', dp.round) order by f.created_at)
      from public.dig_plays dp join public.dig_finds f on f.play_id = dp.id
      where dp.journey_play_id = jp.id), '[]'::jsonb))
  from jp join public.dig_journeys j on j.id = jp.journey_id
$$;

-- Start (or resume) today's journey. With p_practice, start a fresh practice run;
-- that is only allowed once the ranked journey is finished.
drop function public.start_journey();
create function public.start_journey(p_practice boolean default false) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_date date := private.dig_today();
  v_journey bigint;
  v_jp bigint;
begin
  if v_uid is null then raise exception 'not signed in'; end if;
  v_journey := private.journey_for(v_date);
  if v_journey is null then raise exception 'no journey scheduled'; end if;

  if p_practice then
    if not exists (select 1 from public.dig_journey_plays where user_id = v_uid and journey_id = v_journey
                   and play_date = v_date and not practice and finished_at is not null) then
      raise exception 'finish today''s journey before practising';
    end if;
    insert into public.dig_journey_plays (user_id, journey_id, play_date, practice)
    values (v_uid, v_journey, v_date, true) returning id into v_jp;
  else
    insert into public.dig_journey_plays (user_id, journey_id, play_date) values (v_uid, v_journey, v_date)
    on conflict (user_id, journey_id, play_date) where not practice do nothing;
    select id into v_jp from public.dig_journey_plays
     where user_id = v_uid and journey_id = v_journey and play_date = v_date and not practice;
  end if;
  return private.journey_state(v_jp);
end $$;

create or replace function public.start_round(p_journey_play bigint, p_round int) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_jp public.dig_journey_plays;
  v_prompt bigint;
  v_play public.dig_plays;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select * into v_jp from public.dig_journey_plays where id = p_journey_play and user_id = auth.uid();
  if not found then raise exception 'journey not found'; end if;
  if v_jp.finished_at is not null then raise exception 'journey finished'; end if;

  select prompt_id into v_prompt from public.dig_journey_rounds where journey_id = v_jp.journey_id and round = p_round;
  if v_prompt is null then raise exception 'no such round'; end if;
  if p_round > 1 and not exists (select 1 from public.dig_plays where journey_play_id = v_jp.id and round = p_round - 1) then
    raise exception 'play the rounds in order';
  end if;

  update public.dig_plays set finished_at = coalesce(finished_at, now())
  where journey_play_id = v_jp.id and round < p_round;

  if not v_jp.practice then
    -- a play of the same prompt started outside the journey today is folded in, keeping its clock
    update public.dig_plays set journey_play_id = v_jp.id, round = p_round
    where user_id = auth.uid() and prompt_id = v_prompt and play_date = v_jp.play_date
      and journey_play_id is null and not practice;
  end if;

  insert into public.dig_plays (user_id, prompt_id, play_date, journey_play_id, round, practice)
  values (auth.uid(), v_prompt, v_jp.play_date, v_jp.id, p_round, v_jp.practice)
  on conflict do nothing;

  select * into v_play from public.dig_plays where journey_play_id = v_jp.id and round = p_round;
  return jsonb_build_object(
    'play_id', v_play.id, 'round', p_round, 'started_at', v_play.started_at,
    'seconds', (select seconds from public.dig_prompts where id = v_prompt),
    'finished', v_play.finished_at is not null);
end $$;

-- The old single-prompt game, kept working with the partial index
create or replace function public.start_dig() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_prompt public.dig_prompts;
  v_play public.dig_plays;
begin
  if v_uid is null then raise exception 'not signed in'; end if;
  select * into v_prompt from public.dig_prompts where id = private.dig_prompt_for(private.dig_today());
  if not found then raise exception 'no dig scheduled'; end if;
  insert into public.dig_plays (user_id, prompt_id, play_date)
  values (v_uid, v_prompt.id, private.dig_today())
  on conflict (user_id, prompt_id, play_date) where not practice do nothing;
  select * into v_play from public.dig_plays
   where user_id = v_uid and prompt_id = v_prompt.id and play_date = private.dig_today() and not practice;
  return jsonb_build_object(
    'play_id', v_play.id, 'prompt', v_prompt.prompt, 'category', v_prompt.category,
    'country_iso', v_prompt.country_iso,
    'country_name', (select name from public.countries where iso2 = v_prompt.country_iso),
    'seconds', v_prompt.seconds, 'started_at', v_play.started_at, 'finished', v_play.finished_at is not null,
    'answer_count', (select count(*) from public.dig_answers where prompt_id = v_prompt.id),
    'finds', coalesce((select jsonb_agg(private.dig_find_view(f.answer_id) order by f.created_at)
                       from public.dig_finds f where f.play_id = v_play.id), '[]'::jsonb));
end $$;

-- Home's status and the board look at the ranked journey only
create or replace function public.today_journey() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_j public.dig_journeys;
  v_jp public.dig_journey_plays;
  v_date date := private.dig_today();
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select * into v_j from public.dig_journeys where id = private.journey_for(v_date);
  if not found then raise exception 'no journey scheduled'; end if;
  select * into v_jp from public.dig_journey_plays
   where user_id = auth.uid() and journey_id = v_j.id and play_date = v_date and not practice;
  return jsonb_build_object(
    'journey_id', v_j.id,
    'title', v_j.title,
    'country_iso', v_j.country_iso,
    'country_name', (select name from public.countries where iso2 = v_j.country_iso),
    'rounds', (select count(*) from public.dig_journey_rounds where journey_id = v_j.id),
    'seconds', (select sum(p.seconds) from public.dig_journey_rounds r join public.dig_prompts p on p.id = r.prompt_id where r.journey_id = v_j.id),
    'first_prompt', (select p.prompt from public.dig_journey_rounds r join public.dig_prompts p on p.id = r.prompt_id where r.journey_id = v_j.id order by r.round limit 1),
    'topics', (select jsonb_agg(jsonb_build_object('round', r.round, 'category', p.category, 'prompt', p.prompt) order by r.round)
                 from public.dig_journey_rounds r join public.dig_prompts p on p.id = r.prompt_id where r.journey_id = v_j.id),
    'status', case when v_jp.id is null then 'new' when v_jp.finished_at is null then 'in_progress' else 'finished' end);
end $$;

create or replace function public.today_board() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_today date := private.dig_today();
  v_journey bigint := private.journey_for(private.dig_today());
  v_me public.dig_journey_plays;
  v_players int;
  v_mine jsonb := null;
  v_rarest jsonb := null;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if v_journey is null then return jsonb_build_object('players', 0); end if;

  select count(*) into v_players from public.dig_journey_plays
   where journey_id = v_journey and play_date = v_today and points is not null and not practice;

  select * into v_me from public.dig_journey_plays
   where journey_id = v_journey and play_date = v_today and user_id = auth.uid() and not practice;

  if found and v_me.points is not null then
    v_mine := jsonb_build_object(
      'points', v_me.points,
      'stage', v_me.stage,
      'find_count', v_me.find_count,
      'rank', 1 + (select count(*) from public.dig_journey_plays
                    where journey_id = v_journey and play_date = v_today and not practice and points > v_me.points),
      'beat_pct', case when v_players <= 1 then null else round(100.0 * (
                    select count(*) from public.dig_journey_plays
                     where journey_id = v_journey and play_date = v_today and not practice and points < v_me.points)
                    / (v_players - 1)) end);

    select jsonb_build_object('answer', a.canonical, 'prompt', p.prompt, 'players', count(distinct jp.user_id))
      into v_rarest
      from public.dig_journey_plays jp
      join public.dig_plays dp on dp.journey_play_id = jp.id
      join public.dig_finds f on f.play_id = dp.id
      join public.dig_answers a on a.id = f.answer_id
      join public.dig_prompts p on p.id = a.prompt_id
     where jp.journey_id = v_journey and jp.play_date = v_today and jp.points is not null and not jp.practice
     group by a.id, a.canonical, p.prompt
     order by count(distinct jp.user_id), private.dig_share(a.id), a.id
     limit 1;
  end if;

  return jsonb_build_object(
    'play_date', v_today,
    'players', v_players,
    'top_points', (select max(points) from public.dig_journey_plays
                    where journey_id = v_journey and play_date = v_today and not practice),
    'reached', (select jsonb_agg(c order by s) from (
                  select s, (select count(*) from public.dig_journey_plays
                              where journey_id = v_journey and play_date = v_today
                                and points is not null and not practice and stage >= s) as c
                  from generate_series(0, 4) s) t),
    'me', v_mine,
    'rarest', v_rarest);
end $$;

revoke all on function public.start_journey(boolean) from public, anon;
grant execute on function public.start_journey(boolean) to authenticated;
