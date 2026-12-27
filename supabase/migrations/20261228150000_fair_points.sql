-- After the audit of 28 December 2026. Luck alone scored about 100 of 250 in two of the games.
-- Now a second try is worth half in every game, and one right ingredient of two is worth 10.
create or replace function public.answer_game(p_play bigint, p_part int, p_answer jsonb) returns jsonb language plpgsql security definer set search_path to '' as $$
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
      -- ten points fewer for every four seconds of clearing mist; half of that for the second try
      v_points := (50 - 10 * least(4, floor(greatest(0, extract(epoch from now() - p.opened_at) - 2) / 4)::int)) / (p.tries + 1);
    elsif p.tries = 0 then
      update public.game_plays set tries = 1, held = p.held || p_answer where id = p.id;
      return jsonb_build_object('again', true, 'game', private.game_view(p.id));
    else v_points := 0; end if;

  elsif s.game = 'table' then
    if jsonb_typeof(p_answer) <> 'array' or jsonb_array_length(p_answer) <> 2 or p_answer -> 0 = p_answer -> 1
       or p_answer ->> 0 !~ '^[0-4]$' or p_answer ->> 1 !~ '^[0-4]$' then raise exception 'pick two'; end if;
    v_right := (a @> (p_answer -> 0))::int + (a @> (p_answer -> 1))::int;
    v_points := (array[0, 10, 50])[v_right + 1]; -- one of the two is mostly luck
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

-- Pinpoint: the measure of "near" now makes the six countries about equally hard
update public.game_sets s set answers = (
  select jsonb_agg(jsonb_build_array(a -> 0, a -> 1, (jsonb_build_object('JP', 1.1, 'IN', 1.6, 'IT', 0.65, 'EG', 0.7, 'BR', 2.1, 'MX', 1.9) -> s.country_iso)) order by n)
  from jsonb_array_elements(s.answers) with ordinality x (a, n))
where s.game = 'pinpoint';

-- Every set gets an order of its own: the moments and the options stood in the same places in every country
do $$
declare s record; v_mix int[]; v_parts jsonb; v_answers jsonb; v_part jsonb; v_answer jsonb; i int; k int;
begin
  for s in select * from public.game_sets g where game in ('time', 'where', 'table')
           and not exists (select 1 from public.game_plays p where p.set_id = g.id and p.finished_at is null and (p.tries > 0 or p.opened_at is not null)) order by id loop
    v_parts := '[]'; v_answers := '[]';
    for i in 0 .. jsonb_array_length(s.parts) - 1 loop
      v_part := s.parts -> i; v_answer := s.answers -> i;
      k := jsonb_array_length(coalesce(v_part -> 'moments', v_part -> 'options'));
      loop -- at most one moment already in its place
        v_mix := array(select x from generate_series(0, k - 1) x order by random());
        exit when s.game <> 'time' or (select count(*) from unnest(v_mix) with ordinality u (m, o) where (v_answer ->> m)::int = o - 1) <= 1;
      end loop;
      if s.game = 'time' then
        v_parts := v_parts || jsonb_build_array(jsonb_build_object('moments', (select jsonb_agg(v_part -> 'moments' -> m order by o) from unnest(v_mix) with ordinality u (m, o))));
        v_answers := v_answers || jsonb_build_array((select jsonb_agg(v_answer -> m order by o) from unnest(v_mix) with ordinality u (m, o)));
      else
        v_parts := v_parts || jsonb_build_array(jsonb_set(v_part, '{options}', (select jsonb_agg(v_part -> 'options' -> m order by o) from unnest(v_mix) with ordinality u (m, o))));
        v_answers := v_answers || case when s.game = 'where' then to_jsonb(array_position(v_mix, (v_answer #>> '{}')::int) - 1)
          else jsonb_build_array((select jsonb_agg(array_position(v_mix, (a #>> '{}')::int) - 1) from jsonb_array_elements(v_answer) a)) end;
      end if;
    end loop;
    update public.game_sets set parts = v_parts, answers = v_answers where id = s.id;
  end loop;
end $$;

-- The two sets of the first trial (one of six rounds) still stood on Japan's page
update public.dig_journeys set review_status = 'retired' where id in (1, 2);

-- The country of the day: no country two days running, and no day repeated. Sets still to come wait for their day.
do $$
declare v_ids bigint[];
begin
  select array_agg(id) into v_ids from (
    select t.ord, (select j.id from public.dig_journeys j where j.review_status = 'approved' and j.title = t.title and j.country_iso = t.iso) as id
    from unnest(array['Japan: Castles and heroes','Italy: At the table','Japan: Late night','Egypt: Along the Nile','Japan: Up the mountain','Brazil: Sun and drums','Japan: Island hopping','Mexico: Fiesta','Japan: School days','India: Stories and saints','Japan: At home','Italy: Old stones','Japan: Grand tour','Egypt: The pharaoh’s workshop','Brazil: Saturday in São Paulo','Mexico: The long lunch','India: Rivers and hills','Italy: Slow Sunday','Egypt: Red Sea blue','Brazil: Up the Amazon','Mexico: Jungle and sea'],
      array['JP','IT','JP','EG','JP','BR','JP','MX','JP','IN','JP','IT','JP','EG','BR','MX','IN','IT','EG','BR','MX']) with ordinality t (title, iso, ord) order by t.ord) x;
  if cardinality(array_remove(v_ids, null)) = 21 then
    insert into public.dig_schedule (play_date, journey_id) select date '2026-12-28' + n::int, id from unnest(v_ids) with ordinality u (id, n)
      on conflict (play_date) do update set journey_id = excluded.journey_id;
  elsif exists (select 1 from public.dig_journeys where id = 37) then raise exception 'a set is missing: %', v_ids;
  end if;
end $$;
