-- Rare Finds is the hardest game and paid the least, so it counts double in the points book (owner's decision,
-- 28 December 2026). Scores, stamps, dares and rankings stay as they are.
create or replace function private.book_rare() returns trigger language plpgsql security definer set search_path to '' as $$
begin
  if not new.practice and new.score is not null and new.finished_at is not null then
    insert into private.points_book (user_id, reason, ref, points) values (new.user_id, 'rare', new.id, 2 * coalesce(new.points, 0))
    on conflict (reason, ref) do nothing;
  end if;
  return null;
end $$;

-- the games already played too; worked out from the game itself, so running this twice changes nothing
update private.points_book b set points = 2 * coalesce(jp.points, 0)
from public.dig_journey_plays jp where b.reason = 'rare' and b.ref = jp.id;
