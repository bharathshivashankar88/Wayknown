-- The daily five: one country a day, five questions, one answer each, two tries, no clock.
-- Each right answer colours one part of the country's stamp. Built on the journey tables.

alter table public.dig_prompts drop constraint dig_prompts_seconds_check;
alter table public.dig_prompts add constraint dig_prompts_seconds_check check (seconds between 15 and 86400);
alter table public.dig_plays add column tries smallint not null default 0;
alter table public.dig_journey_plays add column score smallint check (score between 0 and 12);

-- Questions reuse the Japan answer lists, without the answer each question gives away
with q (round, prompt, category, from_prompt, minus) as (values
  (1, 'Name a Japanese word you know.', 'language', 'Name Japanese words you know', null),
  (2, 'Name a famous place in Japan other than Mount Fuji.', 'geography', 'Name famous places in Japan', 'Mount Fuji'),
  (3, 'Name a Japanese dish other than sushi.', 'food', 'Name dishes from Japan', 'Sushi'),
  (4, 'Name a city in Japan other than Tokyo.', 'geography', 'Name cities in Japan', 'Tokyo'),
  (5, 'Name a Japanese festival or tradition.', 'culture', 'Name Japanese festivals and traditions', null)),
p as (
  insert into public.dig_prompts (country_iso, category, prompt, seconds, review_status, source)
  select 'JP', category, prompt, 86400, 'approved', 'Daily five' from q returning id, prompt),
a as (
  insert into public.dig_answers (prompt_id, canonical, aliases, editor_share)
  select p.id, o.canonical, o.aliases, o.editor_share
  from q join p using (prompt)
  join public.dig_prompts src on src.prompt = q.from_prompt and src.country_iso = 'JP'
  join public.dig_answers o on o.prompt_id = src.id
  where o.canonical is distinct from q.minus),
j as (
  insert into public.dig_journeys (country_iso, title, review_status) values ('JP', 'Japan', 'approved') returning id),
r as (
  insert into public.dig_journey_rounds (journey_id, round, prompt_id)
  select j.id, q.round, p.id from j, q join p using (prompt))
insert into public.dig_schedule (play_date, journey_id) select private.dig_today(), id from j;

-- One player's run, without ever revealing answers to questions still open
create function private.daily_run(p_jp bigint) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'id', jp.id,
    'practice', jp.practice,
    'finished', jp.finished_at is not null,
    'score', (select count(*) from public.dig_plays d where d.journey_play_id = jp.id
                and exists (select 1 from public.dig_finds f where f.play_id = d.id)),
    'questions', (select jsonb_agg(jsonb_build_object(
        'round', r.round,
        'question', p.prompt,
        'tries', coalesce(d.tries, 0),
        'done', d.finished_at is not null,
        'answer', (select x.canonical from public.dig_finds f join public.dig_answers x on x.id = f.answer_id
                    where f.play_id = d.id order by f.created_at limit 1)) order by r.round)
      from public.dig_journey_rounds r
      join public.dig_prompts p on p.id = r.prompt_id
      left join public.dig_plays d on d.journey_play_id = jp.id and d.round = r.round
      where r.journey_id = jp.journey_id))
  from public.dig_journey_plays jp where jp.id = p_jp
$$;

-- Today's country, and this player's run if they have started
create function public.daily() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_j public.dig_journeys;
  v_jp bigint;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select * into v_j from public.dig_journeys where id = private.journey_for(private.dig_today());
  if not found then raise exception 'nothing scheduled'; end if;
  select id into v_jp from public.dig_journey_plays
   where user_id = auth.uid() and journey_id = v_j.id and play_date = private.dig_today() and not practice;
  return jsonb_build_object(
    'country_iso', v_j.country_iso,
    'country', (select name from public.countries where iso2 = v_j.country_iso),
    'questions', (select count(*) from public.dig_journey_rounds where journey_id = v_j.id),
    'run', case when v_jp is null then null else private.daily_run(v_jp) end);
end $$;

-- Start or resume today's run; a practice run only once today's is finished
create function public.start_daily(p_practice boolean default false) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  return private.daily_run((public.start_journey(p_practice)->>'journey_play_id')::bigint);
end $$;

-- Answer the next open question. Two tries; then it closes and shows a common answer.
create function public.answer_daily(p_run bigint, p_guess text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_jp public.dig_journey_plays;
  v_round int;
  v_play bigint;
  v_tries int;
  v_res jsonb;
  v_status text;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  -- the row lock stops two answers sent at once from both counting
  select * into v_jp from public.dig_journey_plays where id = p_run and user_id = auth.uid() for update;
  if not found then raise exception 'run not found'; end if;
  if v_jp.finished_at is not null then raise exception 'run finished'; end if;
  if length(coalesce(p_guess, '')) > 80 or private.norm(p_guess) = '' then
    return jsonb_build_object('status', 'empty', 'run', private.daily_run(v_jp.id));
  end if;

  select r.round into v_round from public.dig_journey_rounds r
   where r.journey_id = v_jp.journey_id
     and not exists (select 1 from public.dig_plays d where d.journey_play_id = v_jp.id and d.round = r.round and d.finished_at is not null)
   order by r.round limit 1;

  v_play := (public.start_round(v_jp.id, v_round)->>'play_id')::bigint;
  v_res := public.submit_dig_guess(v_play, p_guess);

  if v_res->>'status' = 'found' then
    update public.dig_plays set finished_at = now(), tries = tries + 1 where id = v_play;
    v_status := 'correct';
  else
    update public.dig_plays set tries = tries + 1 where id = v_play returning tries into v_tries;
    v_status := 'again';
    if v_tries >= 2 then
      update public.dig_plays set finished_at = now() where id = v_play;
      v_status := 'missed';
    end if;
  end if;

  if v_status <> 'again' and not exists (
      select 1 from public.dig_journey_rounds r where r.journey_id = v_jp.journey_id and r.round > v_round) then
    perform public.finish_journey(v_jp.id);
    update public.dig_journey_plays set score = (private.daily_run(id)->>'score')::smallint where id = v_jp.id;
  end if;

  return jsonb_build_object(
    'status', v_status,
    'round', v_round,
    'answer', case v_status
      when 'correct' then v_res->>'answer'
      when 'missed' then (select a.canonical from public.dig_answers a join public.dig_plays d on d.prompt_id = a.prompt_id
                           where d.id = v_play order by a.editor_share desc, a.id limit 1) end,
    'run', private.daily_run(v_jp.id));
end $$;

-- The passport: the best finished stamp for each country, newest first
create function public.passport() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('country_iso', country_iso, 'score', score, 'parts', parts, 'date', play_date) order by play_date desc), '[]'::jsonb)
  from (
    select distinct on (j.country_iso) j.country_iso, jp.score, jp.play_date,
      (select coalesce(jsonb_agg(d.round order by d.round), '[]'::jsonb) from public.dig_plays d
        where d.journey_play_id = jp.id and exists (select 1 from public.dig_finds f where f.play_id = d.id)) as parts
    from public.dig_journey_plays jp join public.dig_journeys j on j.id = jp.journey_id
    where jp.user_id = auth.uid() and not jp.practice and jp.score is not null
    order by j.country_iso, jp.score desc, jp.play_date desc) t
$$;

-- Players now go through the five functions above only. The older ones stay for the server's own use:
-- called directly, they would allow more than two tries.
revoke all on function private.daily_run(bigint) from public, anon, authenticated;
revoke all on function public.daily(), public.start_daily(boolean), public.answer_daily(bigint, text), public.passport() from public, anon;
grant execute on function public.daily(), public.start_daily(boolean), public.answer_daily(bigint, text), public.passport() to authenticated;
revoke execute on function public.submit_dig_guess(bigint, text), public.start_round(bigint, int), public.finish_journey(bigint),
  public.start_journey(boolean), public.today_journey(), public.today_board(),
  public.start_dig(), public.finish_dig(bigint), public.today_dig() from authenticated;
