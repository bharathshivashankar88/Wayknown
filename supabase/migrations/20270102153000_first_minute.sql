-- How many people get how far, and nothing about who: one number a day for each step.
create table if not exists private.steps (day date not null, step text not null, fresh boolean not null, n int not null default 0, primary key (day, step, fresh));
alter table private.steps enable row level security;

create or replace function public.count_step(p_step text, p_fresh boolean default false)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_step is null or p_step not in ('arrive', 'start', 'answer', 'finish', 'share') then return; end if;
  insert into private.steps as s (day, step, fresh, n) values (private.dig_today(), p_step, coalesce(p_fresh, false), 1)
  on conflict (day, step, fresh) do update set n = s.n + 1;
end $$;
revoke all on function public.count_step(text, boolean) from public;
grant execute on function public.count_step(text, boolean) to anon, authenticated;
