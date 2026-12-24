-- Today's journey also lists its rounds (category and prompt), so Home can show what's coming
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
  select * into v_jp from public.dig_journey_plays where user_id = auth.uid() and journey_id = v_j.id and play_date = v_date;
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
