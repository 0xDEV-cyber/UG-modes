-- UG MODS Football Quiz — Reference Supabase / PostgreSQL Schema
-- Use this file if self-hosting or migrating the backend to Supabase.
-- Game scoring rules: 10 points per correct answer, 0 per incorrect answer.
-- Points are recreational game scores only and are not redeemable for money or prizes.

create extension if not exists "pgcrypto";

-- 1. Users / Auth-linked Accounts
create table if not exists public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  role text not null default 'player' check (role in ('player', 'admin')),
  created_at timestamptz not null default now()
);

-- 2. Levels
create table if not exists public.levels (
  level int primary key check (level >= 1),
  title text not null,
  min_xp int not null check (min_xp >= 0)
);

-- 3. Player Profiles (non-PII leaderboard surface)
create table if not exists public.player_profiles (
  user_id uuid primary key references public.users(id) on delete cascade,
  username text not null unique check (username ~ '^[a-zA-Z0-9_-]{2,32}$'),
  display_name text not null,
  favorite_club text,
  bio text,
  total_points int not null default 0 check (total_points >= 0),
  weekly_points int not null default 0 check (weekly_points >= 0),
  monthly_points int not null default 0 check (monthly_points >= 0),
  xp int not null default 0 check (xp >= 0),
  level int not null default 1 references public.levels(level),
  quizzes_completed int not null default 0 check (quizzes_completed >= 0),
  correct_answers int not null default 0 check (correct_answers >= 0),
  total_answered int not null default 0 check (total_answered >= 0),
  best_streak int not null default 0 check (best_streak >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 4. Categories
create table if not exists public.categories (
  id text primary key check (id ~ '^[a-zA-Z0-9_-]{2,64}$'),
  name text not null,
  short_name text not null,
  description text not null,
  is_active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 5. Questions
create table if not exists public.questions (
  id text primary key check (id ~ '^[a-zA-Z0-9_-]{2,64}$'),
  category_id text not null references public.categories(id) on delete restrict,
  text text not null,
  options jsonb not null check (jsonb_array_length(options) = 4),
  correct_index int not null check (correct_index between 0 and 3),
  difficulty text not null check (difficulty in ('easy', 'medium', 'hard')),
  explanation text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 6. Quiz Attempts (supports future 'whatsapp' private-chat channel)
create table if not exists public.quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  session_key text not null unique,
  user_id uuid not null references public.users(id) on delete cascade,
  category_id text not null,
  difficulty text not null check (difficulty in ('all', 'easy', 'medium', 'hard')),
  channel text not null default 'web' check (channel in ('web', 'whatsapp')),
  total_questions int not null check (total_questions between 1 and 20),
  correct_count int not null check (correct_count >= 0 and correct_count <= total_questions),
  score int not null check (score = correct_count * 10),
  xp_earned int not null check (xp_earned >= 0),
  best_streak int not null default 0,
  status text not null default 'completed' check (status in ('completed')),
  created_at timestamptz not null default now()
);

-- 7. Per-Question Answer Log (enforces zero duplicate scoring)
create table if not exists public.quiz_attempt_answers (
  id uuid primary key default gen_random_uuid(),
  attempt_id uuid not null references public.quiz_attempts(id) on delete cascade,
  question_id text not null references public.questions(id) on delete restrict,
  selected_index int not null check (selected_index between 0 and 3),
  is_correct boolean not null,
  points_awarded int not null check (points_awarded in (0, 10)),
  answered_at timestamptz not null default now(),
  unique (attempt_id, question_id)
);

-- 8. Player Scores by Category
create table if not exists public.player_scores (
  user_id uuid not null references public.users(id) on delete cascade,
  category_id text not null references public.categories(id) on delete cascade,
  points int not null default 0 check (points >= 0),
  updated_at timestamptz not null default now(),
  primary key (user_id, category_id)
);

-- 9. Badges & Achievements
create table if not exists public.badges (
  id text primary key,
  name text not null,
  description text not null,
  criteria text not null
);

create table if not exists public.achievements (
  user_id uuid not null references public.users(id) on delete cascade,
  badge_id text not null references public.badges(id) on delete cascade,
  unlocked_at timestamptz not null default now(),
  primary key (user_id, badge_id)
);

-- Indexes for fast leaderboards
create index if not exists idx_profiles_total_points on public.player_profiles(total_points desc);
create index if not exists idx_profiles_weekly_points on public.player_profiles(weekly_points desc);
create index if not exists idx_profiles_monthly_points on public.player_profiles(monthly_points desc);
create index if not exists idx_scores_category_points on public.player_scores(category_id, points desc);
create index if not exists idx_questions_category_active on public.questions(category_id, is_active);

-- Row Level Security
alter table public.users enable row level security;
alter table public.player_profiles enable row level security;
alter table public.categories enable row level security;
alter table public.questions enable row level security;
alter table public.quiz_attempts enable row level security;
alter table public.quiz_attempt_answers enable row level security;
alter table public.player_scores enable row level security;
alter table public.levels enable row level security;
alter table public.badges enable row level security;
alter table public.achievements enable row level security;

create or replace function public.is_admin()
returns boolean language sql security definer stable as $$
  select exists (
    select 1 from public.users where id = auth.uid() and role = 'admin'
  );
$$;

create policy "Users read own or admin" on public.users for select using (id = auth.uid() or public.is_admin());
create policy "Public leaderboard profiles" on public.player_profiles for select using (true);
create policy "Owner updates profile metadata" on public.player_profiles for update using (user_id = auth.uid());
create policy "Public read active categories" on public.categories for select using (is_active = true or public.is_admin());
create policy "Admin manage categories" on public.categories for all using (public.is_admin());
create policy "Public read active questions" on public.questions for select using (is_active = true or public.is_admin());
create policy "Admin manage questions" on public.questions for all using (public.is_admin());
create policy "Own quiz attempts" on public.quiz_attempts for select using (user_id = auth.uid() or public.is_admin());
create policy "Public read scores" on public.player_scores for select using (true);
create policy "Public read levels" on public.levels for select using (true);
create policy "Public read badges" on public.badges for select using (true);
create policy "Own achievements" on public.achievements for select using (user_id = auth.uid() or public.is_admin());
