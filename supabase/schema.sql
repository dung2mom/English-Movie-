-- Run this SQL once in your Supabase Dashboard > SQL Editor
-- to create the table for saving CinePhrase 30-second movie-expression films.

create table if not exists public.cinephrase_films (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) <= 140),
  creator_name text not null default 'Student' check (char_length(creator_name) <= 80),
  style text not null default '2d-animation',
  expressions jsonb not null default '[]'::jsonb,
  scene jsonb not null default '{}'::jsonb,
  storyboard jsonb not null default '{}'::jsonb,
  word_count integer not null default 0,
  created_at timestamptz not null default now()
);

-- Enable Row Level Security (server-side service role accesses safely through /api/films)
alter table public.cinephrase_films enable row level security;

-- Optional: if connecting with only an anon/publishable key without service role,
-- you can adjust policies to match your auth model.
create policy "Allow read saved films"
  on public.cinephrase_films
  for select
  using (true);

create policy "Allow insert saved films"
  on public.cinephrase_films
  for insert
  with check (char_length(title) > 0 and char_length(title) <= 140);

create policy "Allow delete saved films"
  on public.cinephrase_films
  for delete
  using (true);
