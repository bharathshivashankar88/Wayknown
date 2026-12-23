-- Journeys: a day's game is a country journey of several short rounds.
-- Each round is an ordinary timed play of one prompt, so matching, rarity and scoring are unchanged.

create table public.dig_journeys (
  id bigint generated always as identity primary key,
  country_iso text not null references public.countries (iso2),
  title text not null,
  review_status text not null default 'draft' check (review_status in ('draft','approved','retired')),
  created_at timestamptz not null default now()
);

create table public.dig_journey_rounds (
  journey_id bigint not null references public.dig_journeys (id) on delete cascade,
  round smallint not null check (round between 1 and 12),
  prompt_id bigint not null references public.dig_prompts (id),
  primary key (journey_id, round)
);

alter table public.dig_schedule add column journey_id bigint references public.dig_journeys (id);
alter table public.dig_schedule alter column prompt_id drop not null;

create table public.dig_journey_plays (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  journey_id bigint not null references public.dig_journeys (id),
  play_date date not null,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  unique (user_id, journey_id, play_date)
);

alter table public.dig_plays
  add column journey_play_id bigint references public.dig_journey_plays (id) on delete cascade,
  add column round smallint;
alter table public.dig_plays drop constraint dig_plays_user_id_prompt_id_key;
create unique index dig_plays_one_per_day on public.dig_plays (user_id, prompt_id, play_date);
create unique index dig_plays_journey_round on public.dig_plays (journey_play_id, round) where journey_play_id is not null;

alter table public.dig_journeys enable row level security;
alter table public.dig_journey_rounds enable row level security;
alter table public.dig_journey_plays enable row level security;
create policy "read own journey plays" on public.dig_journey_plays for select to authenticated
  using ((select auth.uid()) = user_id);

-- The journey scheduled for a date (the latest on or before it)
create function private.journey_for(p_date date) returns bigint
language sql stable set search_path = '' as $$
  select s.journey_id from public.dig_schedule s join public.dig_journeys j on j.id = s.journey_id
  where s.play_date <= p_date and j.review_status = 'approved'
  order by s.play_date desc limit 1
$$;

-- A journey play's rounds, with this player's round plays where they exist
create function private.journey_state(p_jp bigint) returns jsonb
language sql stable set search_path = '' as $$
  with jp as (select * from public.dig_journey_plays where id = p_jp)
  select jsonb_build_object(
    'journey_play_id', jp.id,
    'journey_id', jp.journey_id,
    'title', j.title,
    'country_iso', j.country_iso,
    'country_name', (select name from public.countries where iso2 = j.country_iso),
    'play_date', jp.play_date,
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

-- Today's journey, without starting it
create function public.today_journey() returns jsonb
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
    'status', case when v_jp.id is null then 'new' when v_jp.finished_at is null then 'in_progress' else 'finished' end);
end $$;

-- Start (or resume) today's journey. Never returns the answer lists.
create function public.start_journey() returns jsonb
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
  insert into public.dig_journey_plays (user_id, journey_id, play_date) values (v_uid, v_journey, v_date)
  on conflict (user_id, journey_id, play_date) do nothing;
  select id into v_jp from public.dig_journey_plays where user_id = v_uid and journey_id = v_journey and play_date = v_date;
  return private.journey_state(v_jp);
end $$;

-- Start a round (closing any earlier rounds). Rounds go in order; a started round is resumed, not restarted.
create function public.start_round(p_journey_play bigint, p_round int) returns jsonb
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

  -- a play of the same prompt started outside the journey today is folded in, keeping its clock
  update public.dig_plays set journey_play_id = v_jp.id, round = p_round
  where user_id = auth.uid() and prompt_id = v_prompt and play_date = v_jp.play_date and journey_play_id is null;

  insert into public.dig_plays (user_id, prompt_id, play_date, journey_play_id, round)
  values (auth.uid(), v_prompt, v_jp.play_date, v_jp.id, p_round)
  on conflict do nothing;

  select * into v_play from public.dig_plays where journey_play_id = v_jp.id and round = p_round;
  return jsonb_build_object(
    'play_id', v_play.id, 'round', p_round, 'started_at', v_play.started_at,
    'seconds', (select seconds from public.dig_prompts where id = v_prompt),
    'finished', v_play.finished_at is not null);
end $$;

-- Close the journey and every round, and return the whole result
create function public.finish_journey(p_journey_play bigint) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_jp public.dig_journey_plays;
  v_state jsonb;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select * into v_jp from public.dig_journey_plays where id = p_journey_play and user_id = auth.uid();
  if not found then raise exception 'journey not found'; end if;
  update public.dig_plays set finished_at = coalesce(finished_at, now()) where journey_play_id = v_jp.id;
  update public.dig_journey_plays set finished_at = coalesce(finished_at, now()) where id = v_jp.id;
  v_state := private.journey_state(v_jp.id);
  return v_state || jsonb_build_object(
    'find_count', jsonb_array_length(v_state->'finds'),
    'answer_count', (select sum((r->>'answer_count')::int) from jsonb_array_elements(v_state->'rounds') r),
    'points', (select coalesce(sum((f->>'points')::numeric), 0) from jsonb_array_elements(v_state->'finds') f));
end $$;

-- Keep the single-prompt game working with plays now unique per day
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
  on conflict (user_id, prompt_id, play_date) do nothing;
  select * into v_play from public.dig_plays where user_id = v_uid and prompt_id = v_prompt.id and play_date = private.dig_today();
  return jsonb_build_object(
    'play_id', v_play.id, 'prompt', v_prompt.prompt, 'category', v_prompt.category,
    'country_iso', v_prompt.country_iso,
    'country_name', (select name from public.countries where iso2 = v_prompt.country_iso),
    'seconds', v_prompt.seconds, 'started_at', v_play.started_at, 'finished', v_play.finished_at is not null,
    'answer_count', (select count(*) from public.dig_answers where prompt_id = v_prompt.id),
    'finds', coalesce((select jsonb_agg(private.dig_find_view(f.answer_id) order by f.created_at)
                       from public.dig_finds f where f.play_id = v_play.id), '[]'::jsonb));
end $$;

revoke all on function private.journey_for(date), private.journey_state(bigint) from public, anon, authenticated;
revoke all on function public.today_journey(), public.start_journey(), public.start_round(bigint, int),
  public.finish_journey(bigint) from public, anon;
grant execute on function public.today_journey(), public.start_journey(), public.start_round(bigint, int),
  public.finish_journey(bigint) to authenticated;
