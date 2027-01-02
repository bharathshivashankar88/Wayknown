-- A traveller's very first question has no clock: they are still finding out how the game works.
alter table public.dig_plays add column if not exists untimed boolean not null default false;

create or replace function public.open_question(p_run bigint)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_jp public.dig_journey_plays;
  v_round int;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select * into v_jp from public.dig_journey_plays where id = p_run and user_id = auth.uid() for update;
  if not found then raise exception 'run not found'; end if;
  v_round := private.next_round(v_jp.id);
  if v_jp.finished_at is null and v_round is not null then
    perform private.price_prompt((select prompt_id from public.dig_journey_rounds where journey_id = v_jp.journey_id and round = v_round));
    perform public.start_round(v_jp.id, v_round);
    if v_round = 1 and not v_jp.practice and not exists (select 1 from public.dig_plays where user_id = auth.uid() and (journey_play_id is distinct from v_jp.id or round > 1)) then
      update public.dig_plays set untimed = true where journey_play_id = v_jp.id and round = 1 and not untimed;
    end if;
  end if;
  return private.daily_run(v_jp.id);
end $$;

CREATE OR REPLACE FUNCTION public.answer_daily(p_run bigint, p_guess text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
  v_slow := not v_play.untimed and now() > v_play.started_at + interval '22 seconds';

  if v_res->>'status' = 'found' then
    v_status := 'correct';
    select * into v_answer from public.dig_answers where id = (v_res->>'answer_id')::bigint;
    v_stamp := case when v_slow then 1 else (select r.stamp from private.rarity(coalesce(v_answer.share, 1)) r) end;
    v_points := v_stamp * 4 / case when v_play.tries > 0 then 2 else 1 end;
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
end $function$;

CREATE OR REPLACE FUNCTION private.daily_run(p_jp bigint)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  select jsonb_build_object(
    'id', jp.id,
    'practice', jp.practice,
    'finished', jp.finished_at is not null,
    'score', (select count(*) from public.dig_plays d where d.journey_play_id = jp.id
                and exists (select 1 from public.dig_finds f where f.play_id = d.id)),
    'points', (select coalesce(sum(d.points), 0) from public.dig_plays d where d.journey_play_id = jp.id),
    'questions', (select jsonb_agg(jsonb_build_object(
        'round', r.round,
        'question', case when d.id is not null then p.prompt end,
        'tries', coalesce(d.tries, 0),
        'done', d.finished_at is not null,
        'points', coalesce(d.points, 0),
        'stamp', d.stamp,
        'seconds_left', case when d.id is not null and d.finished_at is null and not d.untimed
                             then greatest(0, 20 - extract(epoch from now() - d.started_at))::numeric(4,1) end,
        'untimed', coalesce(d.untimed, false) and d.finished_at is null,
        'answer', (select x.canonical from public.dig_finds f join public.dig_answers x on x.id = f.answer_id
                    where f.play_id = d.id order by f.created_at limit 1)) order by r.round)
      from public.dig_journey_rounds r
      join public.dig_prompts p on p.id = r.prompt_id
      left join public.dig_plays d on d.journey_play_id = jp.id and d.round = r.round
      where r.journey_id = jp.journey_id))
  from public.dig_journey_plays jp where jp.id = p_jp
$function$;
