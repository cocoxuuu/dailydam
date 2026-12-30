-- Daily Dam database. Paste this whole file into Supabase: SQL Editor → New query → Run.
-- Safe to run more than once: it skips what already exists and adds what's missing.

-- Players: one row per signed-in person, holding their beaver.
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade
);
alter table public.profiles add column if not exists name text;
alter table public.profiles add column if not exists beaver jsonb not null default '{}'::jsonb;
alter table public.profiles add column if not exists is_admin boolean not null default false;
alter table public.profiles add column if not exists created_at timestamptz not null default now();
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'profiles_name_check' and conrelid = 'public.profiles'::regclass) then
    alter table public.profiles add constraint profiles_name_check check (name is not null and char_length(btrim(name)) between 1 and 24) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'profiles_beaver_size' and conrelid = 'public.profiles'::regclass) then
    alter table public.profiles add constraint profiles_beaver_size check (pg_column_size(beaver) < 2000) not valid;
  end if;
end $$;
create unique index if not exists profiles_name_unique on public.profiles (lower(btrim(name)));

-- Games on the board. kind decides who wins: points = highest, tries/time = lowest.
create table if not exists public.games (
  id text primary key check (id ~ '^[a-z0-9-]{1,40}$'),
  name text not null check (char_length(btrim(name)) between 1 and 40),
  kind text not null default 'points' check (kind in ('points', 'tries', 'time')),
  url text check (url is null or url = '' or url ~ '^https://'),
  sort int not null default 0,
  created_at timestamptz not null default now()
);

-- One score per player, per game, per day.
create table if not exists public.scores (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  game_id text not null references public.games (id) on delete cascade,
  day date not null,
  score numeric not null check (score >= 0 and score < 1e9),
  raw text check (raw is null or char_length(raw) <= 600),
  created_at timestamptz not null default now(),
  unique (user_id, game_id, day)
);
create index if not exists scores_day on public.scores (day);

-- Friends. A row is a request from user_id to friend_id; it becomes a friendship once accepted.
create table if not exists public.friends (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  friend_id uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  primary key (user_id, friend_id),
  check (user_id <> friend_id)
);

-- Outfits each player has bought in the Dressing Room with the logs they earned.
create table if not exists public.wardrobe (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  item text not null check (char_length(item) between 3 and 40),
  price int not null check (price between 0 and 1000),
  created_at timestamptz not null default now(),
  primary key (user_id, item)
);

-- Is the signed-in person an admin?
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false);
$$;

alter table public.profiles enable row level security;
alter table public.games enable row level security;
alter table public.scores enable row level security;
alter table public.friends enable row level security;
alter table public.wardrobe enable row level security;

-- Start the rules fresh each run, so re-running never fails and never leaves old rules behind.
do $$ declare p record; begin
  for p in select policyname, tablename from pg_policies where schemaname = 'public' and tablename in ('profiles', 'games', 'scores', 'friends', 'wardrobe') loop
    execute format('drop policy %I on public.%I', p.policyname, p.tablename);
  end loop;
end $$;

-- Everyone can see the board, even before signing in.
create policy "read profiles" on public.profiles for select using (true);
create policy "read games" on public.games for select using (true);
create policy "read scores" on public.scores for select using (true);

-- Players make and edit only their own beaver. They can never make themselves admin.
revoke insert, update on public.profiles from anon, authenticated;
grant insert (id, name, beaver) on public.profiles to authenticated;
grant update (name, beaver) on public.profiles to authenticated;
create policy "create own profile" on public.profiles for insert to authenticated with check (id = auth.uid());
create policy "edit own profile" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
create policy "admins remove players" on public.profiles for delete to authenticated using (public.is_admin());

-- Any player can add a game; only admins change or delete one.
create policy "players add games" on public.games for insert to authenticated
  with check (exists (select 1 from public.profiles where id = auth.uid()));
create policy "admins edit games" on public.games for update to authenticated using (public.is_admin()) with check (true);
create policy "admins delete games" on public.games for delete to authenticated using (public.is_admin());

-- Players post their own score for today (yesterday and tomorrow allowed, for time zones).
-- No editing. Undo within 10 minutes; admins can remove any score.
revoke update on public.scores from anon, authenticated;
create policy "post own score" on public.scores for insert to authenticated
  with check (user_id = auth.uid() and day between current_date - 1 and current_date + 1);
create policy "undo own or admin" on public.scores for delete to authenticated
  using ((user_id = auth.uid() and created_at > now() - interval '10 minutes') or public.is_admin());

-- Friends: you see only your own requests and friendships. You send requests as yourself,
-- only the person asked can accept, and either side can remove one.
create policy "see own friends" on public.friends for select to authenticated using (auth.uid() in (user_id, friend_id));
create policy "send request" on public.friends for insert to authenticated with check (user_id = auth.uid() and status = 'pending');
create policy "accept request" on public.friends for update to authenticated using (friend_id = auth.uid()) with check (friend_id = auth.uid() and status = 'accepted');
create policy "remove friend" on public.friends for delete to authenticated using (auth.uid() in (user_id, friend_id));

-- Wardrobe: you see and add only your own outfits. Nothing is ever taken back.
create policy "see own wardrobe" on public.wardrobe for select to authenticated using (user_id = auth.uid());
create policy "buy outfit" on public.wardrobe for insert to authenticated with check (user_id = auth.uid());

-- Opening a friend's invite link makes you friends straight away.
create or replace function public.accept_invite(inviter uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or inviter is null or inviter = auth.uid() then return; end if;
  if not exists (select 1 from public.profiles where id = auth.uid()) or not exists (select 1 from public.profiles where id = inviter) then return; end if;
  delete from public.friends where user_id = auth.uid() and friend_id = inviter;
  insert into public.friends (user_id, friend_id, status) values (inviter, auth.uid(), 'accepted')
    on conflict (user_id, friend_id) do update set status = 'accepted';
end $$;

-- Table access for the website. Newer Supabase projects don't grant this
-- automatically; the rules above still decide what each person may do.
grant usage on schema public to anon, authenticated;
grant select on public.profiles, public.games, public.scores to anon, authenticated;
grant delete on public.profiles to authenticated;
grant insert (id, name, kind, url, sort), update (name, kind, url, sort), delete on public.games to authenticated;
grant insert (user_id, game_id, day, score, raw), delete on public.scores to authenticated;
grant execute on function public.is_admin() to anon, authenticated;
grant select, delete on public.friends to authenticated;
grant select, insert on public.wardrobe to authenticated;
grant insert (user_id, friend_id), update (status) on public.friends to authenticated;
revoke execute on function public.accept_invite(uuid) from public, anon;
grant execute on function public.accept_invite(uuid) to authenticated;

-- If an older profiles table has extra required columns, let them be empty.
do $$ declare col text; begin
  for col in select column_name from information_schema.columns
    where table_schema = 'public' and table_name = 'profiles' and is_nullable = 'NO' and column_default is null
      and column_name not in ('id', 'beaver', 'is_admin', 'created_at') loop
    execute format('alter table public.profiles alter column %I drop not null', col);
  end loop;
end $$;

-- Live updates.
do $$ declare t text; begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;
  end if;
  foreach t in array array['profiles', 'games', 'scores', 'friends'] loop
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- Daily Dam's five games (skipped if they're already there). An admin opening the site also adds these.
-- Any other game left in this table from before (Krillion, Spotle, Daily Tens) is ignored by the site.
insert into public.games (id, name, kind, url, sort) values
  ('dam-word', 'Dam Word', 'tries', '', 3),
  ('branch-out', 'Connect the Logs', 'tries', '', 4),
  ('reel', 'Movie Night', 'tries', '', 5),
  ('top-5', 'Top 5', 'points', '', 6),
  ('rare-wood', 'Rare Wood', 'points', '', 7)
on conflict (id) do nothing;

-- Arcade games that were renamed (their scores stay as they are).
update public.games set name = 'Connect the Logs' where id = 'branch-out' and name = 'Branch Out';
update public.games set name = 'Movie Night' where id = 'reel' and name = 'Reel';

-- Quick check: should show games 5, rules 17, live_tables 4.
select
  (select count(*) from public.games where id in ('dam-word', 'branch-out', 'reel', 'top-5', 'rare-wood')) as games,
  (select count(*) from pg_policies where schemaname = 'public' and tablename in ('profiles', 'games', 'scores', 'friends', 'wardrobe')) as rules,
  (select count(*) from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename in ('profiles', 'games', 'scores', 'friends')) as live_tables;
