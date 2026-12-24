-- Today's board: how each player did against everyone who played the same journey today.
-- The stage is now decided on the server and kept with the score when a journey finishes,
-- so rankings and shared results can be trusted.

alter table public.dig_journey_plays
  add column points numeric(6,1),
  add column find_count int,
  add column stage smallint check (stage between 0 and 4);

create index dig_journey_plays_board on public.dig_journey_plays (journey_id, play_date, points desc)
  where finished_at is not null;

-- Stage from a list of finds (same rules as docs/GAME.md):
-- Tourist 3 answers; Explorer 15 light + 2 answers with share <= .2;
-- Insider 40 light + 4 with share <= .05; Wayfinder 75 light + 4 with share <= .01
create function private.stage_of(p_finds jsonb) returns smallint
language sql immutable set search_path = '' as $$
  with f as (
    select count(*) as n,
           coalesce(sum((x->>'points')::numeric), 0) as light,
           count(*) filter (where (x->>'share')::numeric <= 0.2) as d20,
           count(*) filter (where (x->>'share')::numeric <= 0.05) as d05,
           count(*) filter (where (x->>'share')::numeric <= 0.01) as d01
    from jsonb_array_elements(coalesce(p_finds, '[]'::jsonb)) x)
  select (case
    when light >= 75 and d01 >= 4 then 4
    when light >= 40 and d05 >= 4 then 3
    when light >= 15 and d20 >= 2 then 2
    when n >= 3 then 1
    else 0 end)::smallint
  from f
$$;

-- Finish a journey: close its rounds and keep the score and stage it earned at that moment
create or replace function public.finish_journey(p_journey_play bigint) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_jp public.dig_journey_plays;
  v_state jsonb;
  v_points numeric;
  v_count int;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select * into v_jp from public.dig_journey_plays where id = p_journey_play and user_id = auth.uid();
  if not found then raise exception 'journey not found'; end if;
  update public.dig_plays set finished_at = coalesce(finished_at, now()) where journey_play_id = v_jp.id;
  v_state := private.journey_state(v_jp.id);
  v_points := (select coalesce(sum((f->>'points')::numeric), 0) from jsonb_array_elements(v_state->'finds') f);
  v_count := jsonb_array_length(v_state->'finds');
  -- The first finish fixes the score; calling again returns what was kept
  update public.dig_journey_plays
     set finished_at = coalesce(finished_at, now()),
         points = coalesce(points, round(v_points, 1)),
         find_count = coalesce(find_count, v_count),
         stage = coalesce(stage, private.stage_of(v_state->'finds'))
   where id = v_jp.id
  returning * into v_jp;
  return v_state || jsonb_build_object(
    'finished', true,
    'find_count', v_jp.find_count,
    'answer_count', (select sum((r->>'answer_count')::int) from jsonb_array_elements(v_state->'rounds') r),
    'points', v_jp.points,
    'stage', v_jp.stage);
end $$;

-- Today's board for the signed-in player. Works before playing (counts only) and after (with rank).
create function public.today_board() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_journey bigint := private.journey_for(private.dig_today());
  v_me public.dig_journey_plays;
  v_players int;
  v_mine jsonb := null;
  v_rarest jsonb := null;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if v_journey is null then return jsonb_build_object('players', 0); end if;

  select count(*) into v_players from public.dig_journey_plays
   where journey_id = v_journey and play_date = private.dig_today() and finished_at is not null;

  select * into v_me from public.dig_journey_plays
   where journey_id = v_journey and play_date = private.dig_today() and user_id = auth.uid();

  if found and v_me.finished_at is not null then
    v_mine := jsonb_build_object(
      'points', v_me.points,
      'stage', v_me.stage,
      'find_count', v_me.find_count,
      'rank', 1 + (select count(*) from public.dig_journey_plays
                    where journey_id = v_journey and play_date = private.dig_today()
                      and finished_at is not null and points > v_me.points),
      -- Share of the other players this player scored more than
      'beat_pct', case when v_players <= 1 then null else round(100.0 * (
                    select count(*) from public.dig_journey_plays
                     where journey_id = v_journey and play_date = private.dig_today()
                       and finished_at is not null and points < v_me.points) / (v_players - 1)) end);

    -- The rarest answer anyone found today: shown only to players who have finished,
    -- so it never spoils the game
    select jsonb_build_object('answer', a.canonical, 'prompt', p.prompt, 'players', count(distinct jp.user_id))
      into v_rarest
      from public.dig_journey_plays jp
      join public.dig_plays dp on dp.journey_play_id = jp.id
      join public.dig_finds f on f.play_id = dp.id
      join public.dig_answers a on a.id = f.answer_id
      join public.dig_prompts p on p.id = a.prompt_id
     where jp.journey_id = v_journey and jp.play_date = private.dig_today() and jp.finished_at is not null
     group by a.id, a.canonical, p.prompt
     order by count(distinct jp.user_id), private.dig_share(a.id), a.id
     limit 1;
  end if;

  return jsonb_build_object(
    'play_date', private.dig_today(),
    'players', v_players,
    'top_points', (select max(points) from public.dig_journey_plays
                    where journey_id = v_journey and play_date = private.dig_today() and finished_at is not null),
    -- Players who reached each stage or higher: Newcomer, Tourist, Explorer, Insider, Wayfinder
    'reached', (select jsonb_agg(c order by s) from (
                  select s, (select count(*) from public.dig_journey_plays
                              where journey_id = v_journey and play_date = private.dig_today()
                                and finished_at is not null and stage >= s) as c
                  from generate_series(0, 4) s) t),
    'me', v_mine,
    'rarest', v_rarest);
end $$;

revoke all on function private.stage_of(jsonb) from public, anon, authenticated;
revoke all on function public.today_board() from public, anon;
grant execute on function public.today_board() to authenticated;
