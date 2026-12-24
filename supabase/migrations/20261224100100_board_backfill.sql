-- Journeys finished before scores were kept: compute their score and stage now
update public.dig_journey_plays jp
   set points = round(s.points, 1), find_count = s.n, stage = private.stage_of(s.finds)
  from (select id,
               private.journey_state(id)->'finds' as finds,
               jsonb_array_length(private.journey_state(id)->'finds') as n,
               (select coalesce(sum((f->>'points')::numeric), 0)
                  from jsonb_array_elements(private.journey_state(id)->'finds') f) as points
          from public.dig_journey_plays where finished_at is not null and points is null) s
 where jp.id = s.id;

-- Only finished journeys with a kept score count on the board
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
   where journey_id = v_journey and play_date = v_today and points is not null;

  select * into v_me from public.dig_journey_plays
   where journey_id = v_journey and play_date = v_today and user_id = auth.uid();

  if found and v_me.points is not null then
    v_mine := jsonb_build_object(
      'points', v_me.points,
      'stage', v_me.stage,
      'find_count', v_me.find_count,
      'rank', 1 + (select count(*) from public.dig_journey_plays
                    where journey_id = v_journey and play_date = v_today and points > v_me.points),
      -- Share of the other players this player scored more than
      'beat_pct', case when v_players <= 1 then null else round(100.0 * (
                    select count(*) from public.dig_journey_plays
                     where journey_id = v_journey and play_date = v_today and points < v_me.points)
                    / (v_players - 1)) end);

    -- The rarest answer anyone found today, shown only after finishing so it never spoils the game
    select jsonb_build_object('answer', a.canonical, 'prompt', p.prompt, 'players', count(distinct jp.user_id))
      into v_rarest
      from public.dig_journey_plays jp
      join public.dig_plays dp on dp.journey_play_id = jp.id
      join public.dig_finds f on f.play_id = dp.id
      join public.dig_answers a on a.id = f.answer_id
      join public.dig_prompts p on p.id = a.prompt_id
     where jp.journey_id = v_journey and jp.play_date = v_today and jp.points is not null
     group by a.id, a.canonical, p.prompt
     order by count(distinct jp.user_id), private.dig_share(a.id), a.id
     limit 1;
  end if;

  return jsonb_build_object(
    'play_date', v_today,
    'players', v_players,
    'top_points', (select max(points) from public.dig_journey_plays
                    where journey_id = v_journey and play_date = v_today),
    -- Players who reached each stage or higher: Newcomer, Tourist, Explorer, Insider, Wayfinder
    'reached', (select jsonb_agg(c order by s) from (
                  select s, (select count(*) from public.dig_journey_plays
                              where journey_id = v_journey and play_date = v_today
                                and points is not null and stage >= s) as c
                  from generate_series(0, 4) s) t),
    'me', v_mine,
    'rarest', v_rarest);
end $$;

revoke all on function public.today_board() from public, anon;
grant execute on function public.today_board() to authenticated;
