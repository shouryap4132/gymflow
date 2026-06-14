-- GymFlow schema — single-user app (no auth). The anon key is public by design.
create table if not exists public.workout_logs (
  id           bigint generated always as identity primary key,
  created_at   timestamptz not null default now(),
  performed_on date        not null default current_date,
  day_id       text        not null,
  exercise     text        not null,
  set_number   int         not null,
  weight       numeric,
  reps_target  text
);

create index if not exists workout_logs_exercise_idx on public.workout_logs (exercise);
create index if not exists workout_logs_performed_on_idx on public.workout_logs (performed_on desc);

-- Single-user: allow the public (anon) key to read/write.
alter table public.workout_logs enable row level security;

drop policy if exists "anon full access" on public.workout_logs;
create policy "anon full access" on public.workout_logs
  for all to anon
  using (true) with check (true);
