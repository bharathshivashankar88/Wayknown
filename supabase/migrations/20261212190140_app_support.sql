-- Users may only add or edit self-reported trips; verified evidence is set by server-side imports
drop policy "add own visits" on public.visits;
drop policy "edit own visits" on public.visits;
create policy "add own self-reported visits" on public.visits for insert to authenticated
  with check ((select auth.uid()) = user_id and evidence_type = 'self');
create policy "edit own self-reported visits" on public.visits for update to authenticated
  using ((select auth.uid()) = user_id and evidence_type = 'self')
  with check ((select auth.uid()) = user_id and evidence_type = 'self');

-- Countries that have an approved question bank, for the challenge picker
create function public.challenge_countries()
returns table (iso2 text, name text, question_count bigint)
language sql stable security definer set search_path = '' as $$
  select c.iso2, c.name, count(q.id)
  from public.countries c join public.questions q on q.country_iso = c.iso2 and q.review_status = 'approved'
  where auth.uid() is not null
  group by c.iso2, c.name
  order by c.name
$$;
revoke all on function public.challenge_countries() from public, anon;
grant execute on function public.challenge_countries() to authenticated;
