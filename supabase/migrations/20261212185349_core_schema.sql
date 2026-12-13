create schema if not exists private;

-- Reference data
create table public.countries (
  iso2 text primary key check (iso2 ~ '^[A-Z]{2}$'),
  name text not null,
  region text not null,
  continent text not null check (continent in ('Africa','Asia','Europe','North America','South America','Oceania'))
);

-- Tunable method parameters (calibration levers live here, not in code)
create table public.score_params (
  version text primary key,
  active boolean not null default false,
  params jsonb not null,
  created_at timestamptz not null default now()
);
create unique index score_params_one_active on public.score_params (active) where active;

insert into public.score_params (version, active, params) values ('v0', true, '{
  "know_prior_k": 15,
  "know_cap_thin": 60,
  "know_min_bank": 60,
  "know_min_categories": 3,
  "been_w_days": 0.5, "been_w_regions": 0.3, "been_w_trips": 0.2,
  "been_days_full": 30, "been_regions_full": 3, "been_trips_full": 3,
  "default_days": 3,
  "evidence": {"self": 0.8, "stamp": 0.9, "photo": 1.0, "email": 1.0, "timeline": 1.0, "live": 1.0},
  "w_been": 0.6, "w_know": 0.4,
  "region_decay": 0.5,
  "w_coverage": 0.8, "w_continents": 0.2, "continent_threshold": 30,
  "gamma": 0.5,
  "type_cut_been": 250, "type_cut_know": 250
}'::jsonb);

-- Users
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  home_country text references public.countries (iso2),
  created_at timestamptz not null default now()
);

-- One row per trip (or per map tap with no detail)
create table public.visits (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  country_iso text not null references public.countries (iso2),
  start_date date,
  end_date date,
  days integer check (days is null or days between 1 and 3660),
  region_codes text[],
  evidence_type text not null default 'self' check (evidence_type in ('self','stamp','photo','email','timeline','live')),
  created_at timestamptz not null default now(),
  check (end_date is null or start_date is null or end_date >= start_date)
);
create index visits_user_country on public.visits (user_id, country_iso);

-- Question bank (never read directly by clients: answers live here)
create table public.questions (
  id bigint generated always as identity primary key,
  country_iso text not null references public.countries (iso2),
  category text not null check (category in ('geography','culture','food','history','language')),
  difficulty smallint not null check (difficulty between 1 and 3),
  prompt text not null,
  options jsonb not null check (jsonb_typeof(options) = 'array' and jsonb_array_length(options) between 2 and 6),
  answer_index smallint not null,
  source text,
  review_status text not null default 'draft' check (review_status in ('draft','approved','retired')),
  created_at timestamptz not null default now()
);
create index questions_country_status on public.questions (country_iso, review_status);

create table public.answers (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  question_id bigint not null references public.questions (id),
  chosen smallint not null,
  correct boolean not null,
  response_ms integer,
  answered_at timestamptz not null default now()
);
create index answers_user on public.answers (user_id);
create index answers_question on public.answers (question_id);

-- Computed scores
create table public.country_scores (
  user_id uuid not null references public.profiles (id) on delete cascade,
  country_iso text not null references public.countries (iso2),
  been numeric(5,1) not null,
  know numeric(5,1) not null,
  score numeric(5,1) not null,
  is_home boolean not null default false,
  method_version text not null,
  computed_at timestamptz not null default now(),
  primary key (user_id, country_iso)
);

create table public.world_scores (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  world_score integer not null,
  been_index integer not null,
  know_index integer not null,
  traveller_type text not null check (traveller_type in ('Worldly','Tourist','Armchair Explorer','Newcomer')),
  percentile numeric(5,2),
  method_version text not null,
  computed_at timestamptz not null default now()
);

-- Row-level security
alter table public.countries enable row level security;
alter table public.score_params enable row level security;
alter table public.profiles enable row level security;
alter table public.visits enable row level security;
alter table public.questions enable row level security;
alter table public.answers enable row level security;
alter table public.country_scores enable row level security;
alter table public.world_scores enable row level security;

create policy "countries readable by all" on public.countries for select to anon, authenticated using (true);
create policy "params readable by all" on public.score_params for select to anon, authenticated using (true);

create policy "read own profile" on public.profiles for select to authenticated using ((select auth.uid()) = id);
create policy "update own profile" on public.profiles for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

create policy "read own visits" on public.visits for select to authenticated using ((select auth.uid()) = user_id);
create policy "add own visits" on public.visits for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "edit own visits" on public.visits for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "delete own visits" on public.visits for delete to authenticated using ((select auth.uid()) = user_id);

-- questions: no client policies at all (served through functions without the answer)
create policy "read own answers" on public.answers for select to authenticated using ((select auth.uid()) = user_id);
create policy "read own country scores" on public.country_scores for select to authenticated using ((select auth.uid()) = user_id);
create policy "read own world score" on public.world_scores for select to authenticated using ((select auth.uid()) = user_id);

-- Auto-create a profile for each new sign-up
create function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'name', split_part(new.email, '@', 1)));
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
for each row execute function private.handle_new_user();
