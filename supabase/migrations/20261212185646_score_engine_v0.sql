-- Active method parameters
create function private.p() returns jsonb
language sql stable set search_path = '' as $$
  select params || jsonb_build_object('version', version) from public.score_params where active limit 1
$$;

-- Been (0-100) for one user and country
create function private.country_been(p_user uuid, p_iso text) returns numeric
language plpgsql stable set search_path = '' as $$
declare
  p jsonb := private.p();
  v_days numeric; v_regions numeric; v_trips numeric; v_mult numeric;
begin
  select
    sum(coalesce(v.days, (v.end_date - v.start_date + 1), (p->>'default_days')::int)),
    count(*),
    max((p->'evidence'->>v.evidence_type)::numeric)
  into v_days, v_trips, v_mult
  from public.visits v where v.user_id = p_user and v.country_iso = p_iso;

  if v_trips is null or v_trips = 0 then return 0; end if;

  select greatest(1, count(distinct rc)) into v_regions
  from public.visits v, unnest(coalesce(v.region_codes, '{}'::text[])) rc
  where v.user_id = p_user and v.country_iso = p_iso;

  return round(100 * v_mult * (
      (p->>'been_w_days')::numeric    * least(1, ln(1 + v_days) / ln(1 + (p->>'been_days_full')::numeric))
    + (p->>'been_w_regions')::numeric * least(1, v_regions / (p->>'been_regions_full')::numeric)
    + (p->>'been_w_trips')::numeric   * least(1, v_trips / (p->>'been_trips_full')::numeric)
  ), 1);
end $$;

-- Know (0-100) for one user and country
create function private.country_know(p_user uuid, p_iso text) returns numeric
language plpgsql stable set search_path = '' as $$
declare
  p jsonb := private.p();
  v_num numeric; v_den numeric; v_cats int; v_bank int; v_know numeric;
begin
  select coalesce(sum(q.difficulty * (a.correct)::int), 0),
         coalesce(sum(q.difficulty), 0),
         count(distinct q.category)
  into v_num, v_den, v_cats
  from public.answers a join public.questions q on q.id = a.question_id
  where a.user_id = p_user and q.country_iso = p_iso;

  if v_den = 0 then return 0; end if;

  v_know := 100 * v_num / (v_den + (p->>'know_prior_k')::numeric);

  select count(*) into v_bank from public.questions
  where country_iso = p_iso and review_status = 'approved';

  if v_cats < (p->>'know_min_categories')::int or v_bank < (p->>'know_min_bank')::int then
    v_know := least(v_know, (p->>'know_cap_thin')::numeric);
  end if;

  return round(v_know, 1);
end $$;

-- Roll one measure ('score' | 'been' | 'know') up to a 0-1000 index
create function private.index_for(p_user uuid, p_measure text) returns integer
language plpgsql stable set search_path = '' as $$
declare
  p jsonb := private.p();
  d numeric := (p->>'region_decay')::numeric;
  v_s numeric; v_d numeric;
begin
  with cs as (
    select c.region, c.continent,
           case p_measure when 'been' then s.been when 'know' then s.know else s.score end as v
    from public.country_scores s join public.countries c on c.iso2 = s.country_iso
    where s.user_id = p_user and not s.is_home
  ),
  ranked as (
    select region, v, row_number() over (partition by region order by v desc) as k from cs where v > 0
  ),
  regions as (
    select region, count(*) as n_r from public.countries group by region
  ),
  per_region as (
    select r.region,
           coalesce(sum(x.v * power(d, x.k - 1)), 0) / ((1 - power(d, r.n_r)) / (1 - d)) as r_val
    from regions r left join ranked x on x.region = r.region
    group by r.region, r.n_r
  )
  select avg(r_val) / 100 into v_s from per_region;

  select count(distinct c.continent)::numeric / 6 into v_d
  from public.country_scores s join public.countries c on c.iso2 = s.country_iso
  where s.user_id = p_user and not s.is_home
    and (case p_measure when 'been' then s.been when 'know' then s.know else s.score end) >= (p->>'continent_threshold')::numeric;

  return round(1000 * (
      (p->>'w_coverage')::numeric   * power(greatest(v_s, 0), (p->>'gamma')::numeric)
    + (p->>'w_continents')::numeric * v_d
  ));
end $$;

-- Full recompute for one user
create function private.compute_scores(p_user uuid) returns public.world_scores
language plpgsql volatile set search_path = '' as $$
declare
  p jsonb := private.p();
  v_home text;
  v_world int; v_been int; v_know int; v_type text;
  result public.world_scores;
begin
  select home_country into v_home from public.profiles where id = p_user;

  delete from public.country_scores where user_id = p_user;

  insert into public.country_scores (user_id, country_iso, been, know, score, is_home, method_version)
  select p_user, x.iso, b, k,
         round((p->>'w_been')::numeric * b + (p->>'w_know')::numeric * k, 1),
         x.iso = v_home, p->>'version'
  from (
    select iso, private.country_been(p_user, iso) b, private.country_know(p_user, iso) k
    from (
      select country_iso iso from public.visits where user_id = p_user
      union
      select q.country_iso from public.answers a join public.questions q on q.id = a.question_id where a.user_id = p_user
    ) u
  ) x;

  v_world := private.index_for(p_user, 'score');
  v_been  := private.index_for(p_user, 'been');
  v_know  := private.index_for(p_user, 'know');
  v_type := case
    when v_been >= (p->>'type_cut_been')::int and v_know >= (p->>'type_cut_know')::int then 'Worldly'
    when v_been >= (p->>'type_cut_been')::int then 'Tourist'
    when v_know >= (p->>'type_cut_know')::int then 'Armchair Explorer'
    else 'Newcomer' end;

  insert into public.world_scores (user_id, world_score, been_index, know_index, traveller_type, method_version, computed_at)
  values (p_user, v_world, v_been, v_know, v_type, p->>'version', now())
  on conflict (user_id) do update set
    world_score = excluded.world_score, been_index = excluded.been_index, know_index = excluded.know_index,
    traveller_type = excluded.traveller_type, method_version = excluded.method_version, computed_at = excluded.computed_at
  returning * into result;

  return result;
end $$;

-- ===== Client-facing functions (signed-in users only) =====

create function public.recompute_my_scores() returns public.world_scores
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  return private.compute_scores(auth.uid());
end $$;

-- Questions for a challenge, without answers; skips ones seen in the last 90 days
create function public.get_challenge(p_country text, p_count int default 5)
returns table (id bigint, category text, difficulty smallint, prompt text, options jsonb)
language sql security definer set search_path = '' as $$
  select q.id, q.category, q.difficulty, q.prompt, q.options
  from public.questions q
  where q.country_iso = p_country and q.review_status = 'approved'
    and auth.uid() is not null
    and not exists (
      select 1 from public.answers a
      where a.question_id = q.id and a.user_id = auth.uid() and a.answered_at > now() - interval '90 days')
  order by random()
  limit least(greatest(p_count, 1), 20)
$$;

-- Record an answer; the server decides if it is correct
create function public.submit_answer(p_question bigint, p_chosen smallint, p_ms int default null)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_q public.questions;
  v_correct boolean;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select * into v_q from public.questions where id = p_question and review_status = 'approved';
  if not found then raise exception 'question not available'; end if;
  if exists (select 1 from public.answers where question_id = p_question and user_id = auth.uid()
             and answered_at > now() - interval '90 days') then
    raise exception 'already answered recently';
  end if;
  v_correct := (p_chosen = v_q.answer_index);
  insert into public.answers (user_id, question_id, chosen, correct, response_ms)
  values (auth.uid(), p_question, p_chosen, v_correct, p_ms);
  return jsonb_build_object('correct', v_correct, 'answer_index', v_q.answer_index);
end $$;

-- Lock down execution rights
revoke all on function private.p(), private.country_been(uuid, text), private.country_know(uuid, text),
  private.index_for(uuid, text), private.compute_scores(uuid), private.handle_new_user() from public, anon, authenticated;
revoke all on function public.recompute_my_scores(), public.get_challenge(text, int),
  public.submit_answer(bigint, smallint, int) from public, anon;
grant execute on function public.recompute_my_scores(), public.get_challenge(text, int),
  public.submit_answer(bigint, smallint, int) to authenticated;
