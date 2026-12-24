-- Levels now come only from how much of the map a player opened: 1 piece per right answer,
-- 2 for a rare one (share <= .05), 24 in all. Six levels, one collectible stamp each.
-- Rank follows the same idea: more pieces first, then points to split ties.

alter table public.dig_journey_plays add column pieces smallint;
alter table public.dig_journey_plays drop constraint dig_journey_plays_stage_check;
alter table public.dig_journey_plays add constraint dig_journey_plays_stage_check check (stage between 0 and 5);

create function private.pieces_of(p_finds jsonb) returns smallint
language sql immutable set search_path = '' as $$
  select least(24, coalesce(sum(case when (x->>'share')::numeric <= 0.05 then 2 else 1 end), 0))::smallint
  from jsonb_array_elements(coalesce(p_finds, '[]'::jsonb)) x
$$;

-- 0 Newcomer, 1 Tourist (5), 2 Explorer (9), 3 Insider (13), 4 Local (18), 5 Wayfinder (24)
create or replace function private.stage_of(p_finds jsonb) returns smallint
language sql immutable set search_path = '' as $$
  select (case when n >= 24 then 5 when n >= 18 then 4 when n >= 13 then 3 when n >= 9 then 2 when n >= 5 then 1 else 0 end)::smallint
  from (select private.pieces_of(p_finds) as n) t
$$;

update public.dig_journey_plays
   set pieces = private.pieces_of(private.journey_state(id)->'finds'),
       stage = private.stage_of(private.journey_state(id)->'finds')
 where points is not null;

create or replace function public.finish_journey(p_journey_play bigint) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_jp public.dig_journey_plays;
  v_state jsonb;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select * into v_jp from public.dig_journey_plays where id = p_journey_play and user_id = auth.uid();
  if not found then raise exception 'journey not found'; end if;
  update public.dig_plays set finished_at = coalesce(finished_at, now()) where journey_play_id = v_jp.id;
  v_state := private.journey_state(v_jp.id);
  -- The first finish fixes the score; calling again returns what was kept
  update public.dig_journey_plays
     set finished_at = coalesce(finished_at, now()),
         points = coalesce(points, (select round(coalesce(sum((f->>'points')::numeric), 0), 1) from jsonb_array_elements(v_state->'finds') f)),
         find_count = coalesce(find_count, jsonb_array_length(v_state->'finds')),
         pieces = coalesce(pieces, private.pieces_of(v_state->'finds')),
         stage = coalesce(stage, private.stage_of(v_state->'finds'))
   where id = v_jp.id
  returning * into v_jp;
  return v_state || jsonb_build_object(
    'finished', true,
    'find_count', v_jp.find_count,
    'answer_count', (select sum((r->>'answer_count')::int) from jsonb_array_elements(v_state->'rounds') r),
    'points', v_jp.points,
    'pieces', v_jp.pieces,
    'stage', v_jp.stage);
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
      'pieces', v_me.pieces,
      'stage', v_me.stage,
      'find_count', v_me.find_count,
      'rank', 1 + (select count(*) from public.dig_journey_plays
                    where journey_id = v_journey and play_date = v_today and not practice
                      and (pieces, points) > (v_me.pieces, v_me.points)),
      -- Share of the other players this player did better than
      'beat_pct', case when v_players <= 1 then null else round(100.0 * (
                    select count(*) from public.dig_journey_plays
                     where journey_id = v_journey and play_date = v_today and not practice
                       and (pieces, points) < (v_me.pieces, v_me.points))
                    / (v_players - 1)) end);

    -- The rarest answer anyone found today, shown only after finishing so it never spoils the game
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
    -- Players who reached each level or higher, Newcomer to Wayfinder
    'reached', (select jsonb_agg(c order by s) from (
                  select s, (select count(*) from public.dig_journey_plays
                              where journey_id = v_journey and play_date = v_today
                                and points is not null and not practice and stage >= s) as c
                  from generate_series(0, 5) s) t),
    'me', v_mine,
    'rarest', v_rarest);
end $$;

revoke all on function private.pieces_of(jsonb) from public, anon, authenticated;
