-- A locked holding table for loading question banks. Nothing in the game reads it; safe to drop.
create table if not exists private.world_load (n int primary key, body text not null);
alter table private.world_load enable row level security;
revoke all on private.world_load from public, anon, authenticated;
