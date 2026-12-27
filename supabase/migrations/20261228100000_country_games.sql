-- Five games in every country, and a points book that never forgets.
-- Rare Finds is the game there was. Pinpoint, Where in the World?, Local Table and Time Traveller are played here.
-- The server keeps the answers, the clock and the points. Questions are loaded privately, never from this repository.

create table public.game_sets (
  id bigint generated always as identity primary key,
  country_iso text not null references public.countries (iso2),
  game text not null check (game in ('pinpoint', 'where', 'table', 'time')),
  parts jsonb not null,    -- what a player sees, one entry a part
  answers jsonb not null,  -- never leaves the server
  approved boolean not null default false,
  created_at timestamptz not null default now(),
  check (jsonb_array_length(parts) = jsonb_array_length(answers)));
create index on public.game_sets (country_iso, game);
alter table public.game_sets enable row level security;
revoke all on public.game_sets from anon, authenticated;

create table public.game_plays (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  set_id bigint not null references public.game_sets (id),
  play_date date not null default private.dig_today(),
  part int not null default 0,        -- the part being played, from 0
  opened_at timestamptz,              -- when this part was first shown
  tries int not null default 0,
  held jsonb not null default '[]',   -- Time Traveller: moments already in their place; Where: options ruled out
  marks int[] not null default '{}',  -- points for each part, 0 to 50
  points int,
  finished_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, set_id));
create index on public.game_plays (set_id);
alter table public.game_plays enable row level security;
revoke all on public.game_plays from anon, authenticated;

-- The points book. Every finished game adds a line, once. The balance is their sum, so whatever points can be
-- used for later is one more line, with a minus.
create table private.points_book (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  reason text not null check (reason in ('rare', 'game', 'used')),
  ref bigint not null,
  points int not null,
  made_at timestamptz not null default now(),
  unique (reason, ref));
create index on private.points_book (user_id);
alter table private.points_book enable row level security;

create function private.book_rare() returns trigger language plpgsql security definer set search_path to '' as $$
begin
  if not new.practice and new.score is not null and new.finished_at is not null then
    insert into private.points_book (user_id, reason, ref, points) values (new.user_id, 'rare', new.id, coalesce(new.points, 0))
    on conflict (reason, ref) do nothing;
  end if;
  return null;
end $$;
create trigger book_rare after insert or update of score, points, finished_at on public.dig_journey_plays for each row execute function private.book_rare();
-- everything earned before today counts too
insert into private.points_book (user_id, reason, ref, points, made_at)
  select user_id, 'rare', id, coalesce(points, 0), finished_at from public.dig_journey_plays where not practice and score is not null and finished_at is not null;

-- The set a player has in hand: unfinished, else started today, else the next new one, else the last one played
create function private.game_hand(p_iso text, p_game text, out play bigint, out next_set bigint, out unplayed int) language sql stable set search_path to '' as $$
  with sets as (select s.id, p.id as play, p.finished_at, p.play_date from public.game_sets s
                left join public.game_plays p on p.set_id = s.id and p.user_id = auth.uid()
                where s.country_iso = p_iso and s.game = p_game and s.approved),
  fresh as (select min(id) as id, count(*)::int as n from sets where sets.play is null)
  select coalesce((select min(s.play) from sets s where s.play is not null and s.finished_at is null),
                  (select max(s.play) from sets s where s.play_date = private.dig_today()),
                  case when fresh.n = 0 then (select max(s.play) from sets s) end), fresh.id, fresh.n
  from fresh
$$;

create function private.game_view(p_play bigint) returns jsonb language sql stable set search_path to '' as $$
  select jsonb_build_object('play', p.id, 'game', s.game, 'country_iso', s.country_iso, 'country', c.name,
    'parts', case when s.game = 'time' then 5 else jsonb_array_length(s.parts) end, 'part', p.part, 'marks', to_jsonb(p.marks),
    'show', case when p.opened_at is not null and p.finished_at is null then s.parts -> p.part end,
    'waited', case when p.opened_at is not null then round(extract(epoch from now() - p.opened_at)::numeric, 1) end,
    'tries', p.tries, 'held', p.held, 'points', p.points, 'finished', p.finished_at is not null,
    'left', (select unplayed from private.game_hand(s.country_iso, s.game)))
  from public.game_plays p join public.game_sets s on s.id = p.set_id join public.countries c on c.iso2 = s.country_iso
  where p.id = p_play
$$;

-- Starts or resumes a country's game, and shows its next part. Showing a part starts its clock, once.
create function public.open_game(p_iso text, p_game text) returns jsonb language plpgsql security definer set search_path to '' as $$
declare v record; v_play bigint;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  perform 1 from public.profiles where id = auth.uid() for update; -- two taps can't start two games
  select * into v from private.game_hand(p_iso, p_game);
  v_play := v.play;
  if v_play is null then
    if v.next_set is null then raise exception 'game not open'; end if;
    insert into public.game_plays (user_id, set_id) values (auth.uid(), v.next_set) returning id into v_play;
  end if;
  update public.game_plays set opened_at = now() where id = v_play and opened_at is null and finished_at is null;
  return private.game_view(v_play);
end $$;

-- One answer. Says how it went and nothing about what was missed.
create function public.answer_game(p_play bigint, p_part int, p_answer jsonb) returns jsonb language plpgsql security definer set search_path to '' as $$
declare
  p public.game_plays; s public.game_sets; a jsonb; v_points int; v_say jsonb := '{}'; v_km numeric; v_right int; v_held jsonb;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select * into p from public.game_plays where id = p_play and user_id = auth.uid() for update;
  if not found then raise exception 'game not found'; end if;
  select * into s from public.game_sets where id = p.set_id;
  -- answered already, or not shown yet: say where the game stands
  if p.finished_at is not null or p.part <> p_part or p.opened_at is null then return jsonb_build_object('stale', true, 'game', private.game_view(p.id)); end if;
  a := s.answers -> p.part;

  if s.game = 'pinpoint' then
    if jsonb_typeof(p_answer) <> 'array' or jsonb_array_length(p_answer) <> 2 or jsonb_typeof(p_answer -> 0) <> 'number' or jsonb_typeof(p_answer -> 1) <> 'number'
       or abs((p_answer ->> 0)::numeric) > 90 or abs((p_answer ->> 1)::numeric) > 180 then raise exception 'not a place'; end if;
    v_km := 12742 * asin(least(1, sqrt(power(sin(radians((a ->> 0)::float - (p_answer ->> 0)::float) / 2), 2)
      + cos(radians((a ->> 0)::float)) * cos(radians((p_answer ->> 0)::float)) * power(sin(radians((a ->> 1)::float - (p_answer ->> 1)::float) / 2), 2))));
    -- the bigger the country, the kinder the measure
    v_points := (select t.pts from (values (40, 50), (90, 40), (160, 30), (260, 20), (450, 10), (1000000, 0)) t (km, pts) where v_km <= t.km * (a ->> 2)::numeric order by t.km limit 1);
    v_say := jsonb_build_object('km', round(v_km), 'spot', v_points = 50);

  elsif s.game = 'where' then
    if jsonb_typeof(p_answer) <> 'number' or p_answer #>> '{}' !~ '^[0-3]$' then raise exception 'not an option'; end if;
    if p.held @> p_answer then return jsonb_build_object('stale', true, 'game', private.game_view(p.id)); end if;
    if p_answer = a then
      -- ten points fewer for every four seconds of clearing mist, and for a wrong guess
      v_points := 50 - 10 * least(4, floor(greatest(0, extract(epoch from now() - p.opened_at) - 2) / 4)::int + p.tries);
    elsif p.tries = 0 then
      update public.game_plays set tries = 1, held = p.held || p_answer where id = p.id;
      return jsonb_build_object('again', true, 'game', private.game_view(p.id));
    else v_points := 0; end if;

  elsif s.game = 'table' then
    if jsonb_typeof(p_answer) <> 'array' or jsonb_array_length(p_answer) <> 2 or p_answer -> 0 = p_answer -> 1
       or p_answer ->> 0 !~ '^[0-4]$' or p_answer ->> 1 !~ '^[0-4]$' then raise exception 'pick two'; end if;
    v_right := (a @> (p_answer -> 0))::int + (a @> (p_answer -> 1))::int;
    v_points := 25 * v_right;
    v_say := jsonb_build_object('right', (select coalesce(jsonb_agg(x), '[]'::jsonb) from jsonb_array_elements(p_answer) x where a @> x));

  else -- time: p_answer says the place given to each moment, as shown; a tells the true one
    if jsonb_typeof(p_answer) <> 'array' or (select count(distinct x) filter (where x ~ '^[0-4]$') from jsonb_array_elements_text(p_answer) x) <> 5 or jsonb_array_length(p_answer) <> 5
    then raise exception 'five places'; end if;
    select coalesce(jsonb_agg(i), '[]'::jsonb) into v_held from generate_series(0, 4) i where p_answer -> i = a -> i;
    if p.tries = 0 and jsonb_array_length(v_held) < 5 then
      update public.game_plays set tries = 1, held = v_held where id = p.id;
      return jsonb_build_object('again', true, 'game', private.game_view(p.id));
    end if;
    -- right the first time 50, the second time 25; what was right before stays right
    update public.game_plays set held = p.held || v_held,
      marks = (select array_agg(case when p.tries = 0 or p.held @> to_jsonb(i) then 50 when v_held @> to_jsonb(i) then 25 else 0 end order by i) from generate_series(0, 4) i)
    where id = p.id returning * into p;
    v_points := (select sum(m) from unnest(p.marks) m);
    v_say := jsonb_build_object('right', (select jsonb_agg(i) from generate_series(0, 4) i where p.marks[i + 1] > 0));
  end if;

  update public.game_plays set marks = case when s.game = 'time' then marks else marks || v_points end,
    part = p.part + 1, opened_at = null, tries = 0, held = case when s.game = 'time' then held else '[]' end where id = p.id returning * into p;
  if p.part = jsonb_array_length(s.parts) then
    update public.game_plays set finished_at = now(), points = (select sum(m) from unnest(p.marks) m) where id = p.id returning * into p;
    insert into private.points_book (user_id, reason, ref, points) values (p.user_id, 'game', p.id, p.points) on conflict (reason, ref) do nothing;
  end if;
  return v_say || jsonb_build_object('points', v_points, 'game', private.game_view(p.id));
end $$;

-- Every open country with its games, and the points saved: all that Home needs.
-- state: new, going, done (for today), waits (Rare Finds, until its country is the country of the day), soon (no questions yet)
create function public.explore() returns jsonb language sql stable security definer set search_path to '' as $$
  with lands as (select distinct j.country_iso as iso from public.dig_journeys j where j.review_status = 'approved'),
  today as (select (select country_iso from public.dig_journeys where id = private.journey_for(private.dig_today())) as iso, private.journey_for(private.dig_today()) as journey),
  rare as (
    select l.iso, 'rare' as game, 0 as n, jp.finished_at is not null as finished, jp.id is not null as started, jp.points,
      exists (select 1 from public.dig_journey_plays o join public.dig_journeys j on j.id = o.journey_id where o.user_id = auth.uid() and not o.practice and o.score is not null and j.country_iso = l.iso) as ever,
      (select max(o.points) from public.dig_journey_plays o join public.dig_journeys j on j.id = o.journey_id where o.user_id = auth.uid() and not o.practice and o.score is not null and j.country_iso = l.iso) as best,
      l.iso = t.iso or jp.id is not null or private.next_set(l.iso) is not null as open,
      (select count(*)::int from private.pack_sets(l.iso) s where not exists (select 1 from public.dig_journey_plays o where o.user_id = auth.uid() and o.journey_id = s.id and not o.practice)) as unplayed
    from lands l cross join today t
    left join public.dig_journey_plays jp on jp.id = case when l.iso = t.iso
      then (select d.id from public.dig_journey_plays d where d.user_id = auth.uid() and d.journey_id = t.journey and d.play_date = private.dig_today() and not d.practice)
      else private.pack_run(l.iso) end),
  others as (
    select l.iso, g.game, g.n, p.finished_at is not null as finished, p.id is not null as started, p.points,
      exists (select 1 from public.game_plays o join public.game_sets s on s.id = o.set_id where o.user_id = auth.uid() and o.finished_at is not null and s.country_iso = l.iso and s.game = g.game) as ever,
      (select max(o.points) from public.game_plays o join public.game_sets s on s.id = o.set_id where o.user_id = auth.uid() and s.country_iso = l.iso and s.game = g.game) as best,
      p.id is not null or h.next_set is not null as open, h.unplayed
    from lands l cross join (values ('pinpoint', 1), ('where', 2), ('table', 3), ('time', 4)) g (game, n)
    cross join lateral private.game_hand(l.iso, g.game) h left join public.game_plays p on p.id = h.play),
  every as (select * from rare union all select * from others)
  select jsonb_build_object(
    'points', (select coalesce(sum(points), 0) from private.points_book where user_id = auth.uid()),
    'today', (select iso from today),
    'saved', (select not is_anonymous from auth.users where id = auth.uid()),
    'countries', (select jsonb_agg(jsonb_build_object('country_iso', x.iso, 'country', c.name, 'games', x.games) order by x.iso) from (
      select iso, jsonb_agg(jsonb_build_object('game', game, 'ever', ever, 'best', best, 'points', case when finished then points end, 'left', unplayed,
        'state', case when finished then 'done' when started then 'going' when open then 'new' when game = 'rare' then 'waits' else 'soon' end) order by n) as games
      from every group by iso) x join public.countries c on c.iso2 = x.iso))
  where auth.uid() is not null
$$;

revoke all on function private.book_rare(), private.game_hand(text, text), private.game_view(bigint), public.open_game(text, text), public.answer_game(bigint, int, jsonb), public.explore() from public, anon, authenticated;
grant execute on function public.open_game(text, text), public.answer_game(bigint, int, jsonb), public.explore() to authenticated;
