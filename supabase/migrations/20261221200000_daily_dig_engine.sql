-- Daily Dig: "name as many as you can", scored by rarity, placed in depth layers.
create extension if not exists pg_trgm with schema extensions;
create extension if not exists unaccent with schema extensions;

-- Content ------------------------------------------------------------------
create table public.dig_prompts (
  id bigint generated always as identity primary key,
  country_iso text not null references public.countries (iso2),
  category text not null check (category in ('geography','culture','food','history','language')),
  prompt text not null,
  seconds integer not null default 60 check (seconds between 15 and 300),
  review_status text not null default 'draft' check (review_status in ('draft','approved','retired')),
  source text,
  created_at timestamptz not null default now()
);

create table public.dig_answers (
  id bigint generated always as identity primary key,
  prompt_id bigint not null references public.dig_prompts (id) on delete cascade,
  canonical text not null,
  aliases text[] not null default '{}',
  editor_share numeric(6,4) not null check (editor_share > 0 and editor_share <= 1),
  created_at timestamptz not null default now(),
  unique (prompt_id, canonical)
);
create index dig_answers_prompt on public.dig_answers (prompt_id);

create table public.dig_schedule (
  play_date date primary key,
  prompt_id bigint not null references public.dig_prompts (id)
);

-- Play ---------------------------------------------------------------------
create table public.dig_plays (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  prompt_id bigint not null references public.dig_prompts (id),
  play_date date not null,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  unique (user_id, prompt_id)
);

create table public.dig_finds (
  id bigint generated always as identity primary key,
  play_id bigint not null references public.dig_plays (id) on delete cascade,
  answer_id bigint not null references public.dig_answers (id),
  raw_text text not null,
  created_at timestamptz not null default now(),
  unique (play_id, answer_id)
);
create index dig_finds_answer on public.dig_finds (answer_id);

-- Guesses that matched nothing: the review queue for new accepted answers
create table public.dig_misses (
  id bigint generated always as identity primary key,
  play_id bigint not null references public.dig_plays (id) on delete cascade,
  raw_text text not null,
  created_at timestamptz not null default now()
);

alter table public.dig_prompts enable row level security;
alter table public.dig_answers enable row level security;
alter table public.dig_schedule enable row level security;
alter table public.dig_plays enable row level security;
alter table public.dig_finds enable row level security;
alter table public.dig_misses enable row level security;

create policy "read own dig plays" on public.dig_plays for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "read own dig finds" on public.dig_finds for select to authenticated
  using (exists (select 1 from public.dig_plays p where p.id = play_id and p.user_id = (select auth.uid())));

-- Helpers (private) ----------------------------------------------------------
create function private.norm(t text) returns text
language sql stable set search_path = '' as $$
  select regexp_replace(lower(extensions.unaccent(coalesce(t, ''))), '[^a-z0-9]', '', 'g')
$$;

-- Share of players who find an answer: observed once 100 plays are finished, else the editor's estimate
create function private.dig_share(p_answer bigint) returns numeric
language sql stable set search_path = '' as $$
  with a as (select id, prompt_id, editor_share from public.dig_answers where id = p_answer),
       n as (select count(*) as plays from public.dig_plays p, a where p.prompt_id = a.prompt_id and p.finished_at is not null),
       f as (select count(*) as finds from public.dig_finds d where d.answer_id = p_answer)
  select case when n.plays >= 100 then greatest(f.finds::numeric / n.plays, 0.001) else a.editor_share end
  from a, n, f
$$;

-- Layer 1..5 from share; Bedrock (5) only once 500 plays exist for the prompt
create function private.dig_layer(p_share numeric, p_plays bigint) returns int
language sql immutable set search_path = '' as $$
  select case
    when p_share > 0.5 then 1
    when p_share > 0.2 then 2
    when p_share > 0.05 then 3
    when p_share > 0.01 or p_plays < 500 then 4
    else 5 end
$$;

create function private.dig_layer_name(l int) returns text
language sql immutable set search_path = '' as $$
  select (array['Surface','Familiar','Knowledgeable','Insider','Bedrock'])[l]
$$;

create function private.dig_points(p_share numeric) returns numeric
language sql immutable set search_path = '' as $$
  select round(least(6, 1 + ln(1 / p_share) / ln(2))::numeric, 1)
$$;

create function private.dig_today() returns date
language sql stable set search_path = '' as $$
  select (now() at time zone 'Asia/Kolkata')::date
$$;

-- The prompt scheduled for a date (the latest one on or before it)
create function private.dig_prompt_for(p_date date) returns bigint
language sql stable set search_path = '' as $$
  select s.prompt_id from public.dig_schedule s join public.dig_prompts pr on pr.id = s.prompt_id
  where s.play_date <= p_date and pr.review_status = 'approved'
  order by s.play_date desc limit 1
$$;

-- One find with its layer and points
create function private.dig_find_view(p_answer bigint) returns jsonb
language sql stable set search_path = '' as $$
  with s as (select private.dig_share(p_answer) as share),
       n as (select count(*) as plays from public.dig_plays p join public.dig_answers a on a.prompt_id = p.prompt_id
             where a.id = p_answer and p.finished_at is not null)
  select jsonb_build_object(
    'answer_id', p_answer,
    'answer', (select canonical from public.dig_answers where id = p_answer),
    'layer', private.dig_layer(s.share, n.plays),
    'layer_name', private.dig_layer_name(private.dig_layer(s.share, n.plays)),
    'share', round(s.share, 3),
    'points', private.dig_points(s.share))
  from s, n
$$;

-- App functions (signed-in users) -------------------------------------------

-- Today's Dig without starting it: prompt, country and whether this player has played
create function public.today_dig() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_prompt public.dig_prompts;
  v_play public.dig_plays;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select * into v_prompt from public.dig_prompts where id = private.dig_prompt_for(private.dig_today());
  if not found then raise exception 'no dig scheduled'; end if;
  select * into v_play from public.dig_plays where user_id = auth.uid() and prompt_id = v_prompt.id;
  return jsonb_build_object(
    'country_iso', v_prompt.country_iso,
    'country_name', (select name from public.countries where iso2 = v_prompt.country_iso),
    'prompt', v_prompt.prompt,
    'seconds', v_prompt.seconds,
    'status', case when v_play.id is null then 'new' when v_play.finished_at is null then 'in_progress' else 'finished' end);
end $$;

-- Start (or resume) today's Dig. Never returns the answer list.
create function public.start_dig() returns jsonb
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
  on conflict (user_id, prompt_id) do nothing;
  select * into v_play from public.dig_plays where user_id = v_uid and prompt_id = v_prompt.id;

  return jsonb_build_object(
    'play_id', v_play.id,
    'prompt', v_prompt.prompt,
    'category', v_prompt.category,
    'country_iso', v_prompt.country_iso,
    'country_name', (select name from public.countries where iso2 = v_prompt.country_iso),
    'seconds', v_prompt.seconds,
    'started_at', v_play.started_at,
    'finished', v_play.finished_at is not null,
    'answer_count', (select count(*) from public.dig_answers where prompt_id = v_prompt.id),
    'finds', coalesce((select jsonb_agg(private.dig_find_view(f.answer_id) order by f.created_at)
                       from public.dig_finds f where f.play_id = v_play.id), '[]'::jsonb));
end $$;

-- Check one guess. The server matches spelling variants and small typos.
create function public.submit_dig_guess(p_play bigint, p_guess text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_play public.dig_plays;
  v_seconds int;
  v_n text := private.norm(p_guess);
  v_answer bigint;
  v_sim real;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select * into v_play from public.dig_plays where id = p_play and user_id = auth.uid();
  if not found then raise exception 'play not found'; end if;
  if v_play.finished_at is not null then return jsonb_build_object('status', 'finished'); end if;

  select seconds into v_seconds from public.dig_prompts where id = v_play.prompt_id;
  if now() > v_play.started_at + make_interval(secs => v_seconds + 5) then
    return jsonb_build_object('status', 'time_up');
  end if;

  if length(v_n) < 2 then return jsonb_build_object('status', 'not_found'); end if;

  -- exact match on the answer or any alias
  select a.id into v_answer
  from public.dig_answers a
  where a.prompt_id = v_play.prompt_id
    and (private.norm(a.canonical) = v_n or exists (select 1 from unnest(a.aliases) x where private.norm(x) = v_n))
  limit 1;

  -- otherwise the closest spelling, if close enough
  if v_answer is null and length(v_n) >= 4 then
    select a.id, max(extensions.similarity(private.norm(c), v_n)) as s into v_answer, v_sim
    from public.dig_answers a, unnest(array_append(a.aliases, a.canonical)) c
    where a.prompt_id = v_play.prompt_id
    group by a.id
    order by s desc limit 1;
    if v_sim is null or v_sim < 0.5 then v_answer := null; end if;
  end if;

  if v_answer is null then
    insert into public.dig_misses (play_id, raw_text) values (p_play, left(p_guess, 80));
    return jsonb_build_object('status', 'not_found');
  end if;

  if exists (select 1 from public.dig_finds where play_id = p_play and answer_id = v_answer) then
    return jsonb_build_object('status', 'duplicate') || private.dig_find_view(v_answer);
  end if;

  insert into public.dig_finds (play_id, answer_id, raw_text) values (p_play, v_answer, left(p_guess, 80));
  return jsonb_build_object('status', 'found') || private.dig_find_view(v_answer);
end $$;

-- Finish and score. Depth = deepest layer with at least two finds at that depth or deeper.
create function public.finish_dig(p_play bigint) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_play public.dig_plays;
  v_finds jsonb;
  v_counts int[] := array[0,0,0,0,0];
  v_depth int := 0;
  v_total numeric := 0;
  f jsonb;
  l int;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select * into v_play from public.dig_plays where id = p_play and user_id = auth.uid();
  if not found then raise exception 'play not found'; end if;

  update public.dig_plays set finished_at = coalesce(finished_at, now()) where id = p_play;

  select coalesce(jsonb_agg(private.dig_find_view(answer_id) order by created_at), '[]'::jsonb)
  into v_finds from public.dig_finds where play_id = p_play;

  for f in select * from jsonb_array_elements(v_finds) loop
    l := (f->>'layer')::int;
    v_counts[l] := v_counts[l] + 1;
    v_total := v_total + (f->>'points')::numeric;
  end loop;

  for l in reverse 5..1 loop
    if (select sum(x) from unnest(v_counts[l:5]) x) >= 2 then v_depth := l; exit; end if;
  end loop;

  return jsonb_build_object(
    'finds', v_finds,
    'find_count', jsonb_array_length(v_finds),
    'answer_count', (select count(*) from public.dig_answers where prompt_id = v_play.prompt_id),
    'points', v_total,
    'layer_counts', to_jsonb(v_counts),
    'depth', v_depth,
    'depth_name', case when v_depth = 0 then 'Just started' else private.dig_layer_name(v_depth) end,
    'country_iso', (select country_iso from public.dig_prompts where id = v_play.prompt_id),
    'prompt', (select prompt from public.dig_prompts where id = v_play.prompt_id),
    'play_date', v_play.play_date);
end $$;

revoke all on function private.norm(text), private.dig_share(bigint), private.dig_layer(numeric, bigint),
  private.dig_layer_name(int), private.dig_points(numeric), private.dig_today(), private.dig_prompt_for(date),
  private.dig_find_view(bigint) from public, anon, authenticated;
revoke all on function public.today_dig(), public.start_dig(), public.submit_dig_guess(bigint, text),
  public.finish_dig(bigint) from public, anon;
grant execute on function public.today_dig(), public.start_dig(), public.submit_dig_guess(bigint, text),
  public.finish_dig(bigint) to authenticated;
