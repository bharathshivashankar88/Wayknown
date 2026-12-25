-- In these open countries a stamp shows a place, and a place can be the answer to a later question.
-- So the first place question moves to the front; the others keep their order.
do $$
declare n int;
begin
  create temp table neworder on commit drop as
    with place as (
      select r.journey_id, min(r.round) as round
      from public.dig_journey_rounds r join public.dig_journeys j on j.id = r.journey_id join public.dig_prompts p on p.id = r.prompt_id
      where j.pack and j.country_iso in ('IN', 'IT', 'EG', 'MX') and p.category = 'geography' group by 1)
    select r.journey_id, r.prompt_id, row_number() over (partition by r.journey_id order by (r.round <> place.round), r.round)::int as new_round, r.round as old_round
    from public.dig_journey_rounds r join place on place.journey_id = r.journey_id;
  select count(*) into n from neworder where new_round = 1 and old_round <> 1;
  if n = 0 then return; end if; -- a new database has no open countries yet
  if n <> 4 then raise exception 'expected 4 countries to change, got %', n; end if;

  update public.dig_journey_rounds r set round = r.round + 5 from neworder o where o.journey_id = r.journey_id and o.prompt_id = r.prompt_id;
  update public.dig_journey_rounds r set round = o.new_round from neworder o where o.journey_id = r.journey_id and o.prompt_id = r.prompt_id;

  -- finished games keep each answer with its own question
  update public.dig_plays d set round = d.round + 5 from public.dig_journey_plays jp
   where jp.id = d.journey_play_id and jp.finished_at is not null and jp.journey_id in (select journey_id from neworder);
  update public.dig_plays d set round = o.new_round from public.dig_journey_plays jp, neworder o
   where jp.id = d.journey_play_id and jp.finished_at is not null and o.journey_id = jp.journey_id and o.prompt_id = d.prompt_id;
  -- a game with its first question open and no try yet gets the new first question
  update public.dig_plays d set prompt_id = o.prompt_id from public.dig_journey_plays jp, neworder o
   where jp.id = d.journey_play_id and jp.finished_at is null and d.finished_at is null and d.tries = 0 and d.round = 1
     and o.journey_id = jp.journey_id and o.new_round = 1;
end $$;
