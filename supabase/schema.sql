-- Daily Dam database. Paste this whole file into Supabase: SQL Editor → New query → Run.
-- Safe to run once on a new project.

-- Players: one row per signed-in person, holding their beaver.
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 24),
  beaver jsonb not null default '{}'::jsonb check (pg_column_size(beaver) < 2000),
  is_admin boolean not null default false,
  created_at timestamptz not null default now()
);
create unique index profiles_name_unique on public.profiles (lower(btrim(name)));

-- Games on the board. kind decides who wins: points = highest, tries/time = lowest.
create table public.games (
  id text primary key check (id ~ '^[a-z0-9-]{1,40}$'),
  name text not null check (char_length(btrim(name)) between 1 and 40),
  kind text not null default 'points' check (kind in ('points', 'tries', 'time')),
  url text check (url is null or url = '' or url ~ '^https://'),
  sort int not null default 0,
  created_at timestamptz not null default now()
);

-- One score per player, per game, per day.
create table public.scores (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  game_id text not null references public.games (id) on delete cascade,
  day date not null,
  score numeric not null check (score >= 0 and score < 1e9),
  raw text check (raw is null or char_length(raw) <= 600),
  created_at timestamptz not null default now(),
  unique (user_id, game_id, day)
);
create index scores_day on public.scores (day);

-- Is the signed-in person an admin?
create function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false);
$$;

alter table public.profiles enable row level security;
alter table public.games enable row level security;
alter table public.scores enable row level security;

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

-- Live updates.
alter publication supabase_realtime add table public.profiles, public.games, public.scores;

-- Starting games.
insert into public.games (id, name, kind, url, sort) values
  ('krillion', 'Krillion', 'points', 'https://krillion.io/', 0),
  ('spotle', 'Spotle', 'tries', 'https://spotle.movie/', 1),
  ('daily-tens', 'Daily Tens', 'tries', 'https://dailytens.com/', 2);
