create or replace function public.start_daily(p_practice boolean default false) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_id bigint;
begin
  -- two steps: a stable function can't see a row inserted by the same statement
  v_id := (public.start_journey(p_practice)->>'journey_play_id')::bigint;
  if v_id is null then
    select id into v_id from public.dig_journey_plays
     where user_id = auth.uid() and journey_id = private.journey_for(private.dig_today())
       and play_date = private.dig_today() and practice = p_practice
     order by id desc limit 1;
  end if;
  return private.daily_run(v_id);
end $$;
