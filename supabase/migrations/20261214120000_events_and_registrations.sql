-- Events and sign-ups (registrations) with sign-in rules (row-level security).
--
-- Safe to run more than once, also on a database where another copy of this app
-- already created these tables: tables/columns/indexes are only added when missing,
-- our own policies are replaced (drop if exists + create), functions use
-- "create or replace". No rows are deleted or changed. Table rights for the
-- anon/authenticated roles are reset to exactly what this app needs.
-- Policies with other names (e.g. from another copy) are NOT removed: check for
-- them before running, because extra policies can only widen access.
--
-- Who sees what:
--   logged out  -> events only (plus the number of places taken via seats_taken())
--   participant -> events + only their own registrations (add / delete own)
--   organizer   -> events + all registrations for the events they organize
--
-- Creating the event (run once in the Supabase SQL editor, after the organizer
-- has created an account in the app). Replace the values in <...>:
--
--   insert into public.events (title, description, date, place, seat_limit, organizer_id)
--   select '<title>', '<description>', '<2027-03-14 18:00 Europe/Warsaw>', '<place>', <20>, id
--   from auth.users where email = '<organizer email>'
--   returning id;   -- put this id into VITE_EVENT_ID

-- ---------------------------------------------------------------- tables

create table if not exists public.events (
  id           uuid primary key default gen_random_uuid(),
  title        text not null,
  description  text not null default '',
  date         timestamptz not null,
  place        text not null default '',
  seat_limit   integer not null,
  organizer_id uuid not null references auth.users (id) on delete cascade,
  created_at   timestamptz not null default now()
);

create table if not exists public.registrations (
  id           uuid primary key default gen_random_uuid(),
  event_id     uuid not null references public.events (id) on delete cascade,
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  first_name   text not null,
  signed_up_at timestamptz not null default now()
);

-- If the tables already existed (another copy of the app), add any missing columns.
-- Columns without a default are added without "not null" so this never fails on existing rows.
alter table public.events add column if not exists title        text;
alter table public.events add column if not exists description  text not null default '';
alter table public.events add column if not exists date         timestamptz;
alter table public.events add column if not exists place        text not null default '';
alter table public.events add column if not exists seat_limit   integer;
alter table public.events add column if not exists organizer_id uuid references auth.users (id) on delete cascade;
alter table public.events add column if not exists created_at   timestamptz not null default now();

alter table public.registrations add column if not exists event_id     uuid references public.events (id) on delete cascade;
alter table public.registrations add column if not exists user_id      uuid default auth.uid() references auth.users (id) on delete cascade;
alter table public.registrations add column if not exists first_name   text;
alter table public.registrations add column if not exists signed_up_at timestamptz not null default now();

-- Checks, added only when missing.
do $$
begin
  if not exists (select 1 from pg_constraint
                 where conname = 'events_seat_limit_positive' and conrelid = 'public.events'::regclass) then
    alter table public.events
      add constraint events_seat_limit_positive check (seat_limit > 0) not valid;
  end if;
  if not exists (select 1 from pg_constraint
                 where conname = 'registrations_first_name_length' and conrelid = 'public.registrations'::regclass) then
    alter table public.registrations
      add constraint registrations_first_name_length
      check (char_length(btrim(first_name)) between 1 and 100) not valid;
  end if;
end
$$;

-- One sign-up per person per event.
create unique index if not exists registrations_event_user_key
  on public.registrations (event_id, user_id);
create index if not exists registrations_user_id_idx on public.registrations (user_id);
create index if not exists events_organizer_id_idx on public.events (organizer_id);

-- ---------------------------------------------------------------- access

alter table public.events        enable row level security;
alter table public.registrations enable row level security;

-- Table rights (RLS policies below decide which rows).
revoke all on public.events        from anon, authenticated;
revoke all on public.registrations from anon, authenticated;
grant select                         on public.events        to anon, authenticated;
grant insert, update, delete         on public.events        to authenticated;
grant select, insert, delete         on public.registrations to authenticated;

-- events: everyone can read; only the organizer can change their own events.
drop policy if exists events_select_everyone on public.events;
create policy events_select_everyone on public.events
  for select to anon, authenticated
  using (true);

drop policy if exists events_insert_own on public.events;
create policy events_insert_own on public.events
  for insert to authenticated
  with check (organizer_id = (select auth.uid()));

drop policy if exists events_update_own on public.events;
create policy events_update_own on public.events
  for update to authenticated
  using (organizer_id = (select auth.uid()))
  with check (organizer_id = (select auth.uid()));

drop policy if exists events_delete_own on public.events;
create policy events_delete_own on public.events
  for delete to authenticated
  using (organizer_id = (select auth.uid()));

-- registrations: a participant sees, adds and deletes only their own;
-- the organizer sees all registrations for their events. Nothing for logged-out people.
drop policy if exists registrations_select_own on public.registrations;
create policy registrations_select_own on public.registrations
  for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists registrations_select_organizer on public.registrations;
create policy registrations_select_organizer on public.registrations
  for select to authenticated
  using (exists (
    select 1 from public.events e
    where e.id = registrations.event_id
      and e.organizer_id = (select auth.uid())
  ));

drop policy if exists registrations_insert_own on public.registrations;
create policy registrations_insert_own on public.registrations
  for insert to authenticated
  with check (user_id = (select auth.uid()));

drop policy if exists registrations_delete_own on public.registrations;
create policy registrations_delete_own on public.registrations
  for delete to authenticated
  using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------- functions

-- How many places are taken. Returns only a number, never names, so it is
-- safe for everyone (participants cannot read other people's registrations).
create or replace function public.seats_taken(p_event_id uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::integer from public.registrations where event_id = p_event_id;
$$;

revoke all on function public.seats_taken(uuid) from public;
grant execute on function public.seats_taken(uuid) to anon, authenticated;

-- Stops sign-ups when the event is full. Locks the event row first, so two
-- people signing up at the same moment cannot both take the last place.
create or replace function public.check_seat_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_limit integer;
  v_taken integer;
begin
  select seat_limit into v_limit
  from public.events
  where id = new.event_id
  for update;

  if not found then
    raise exception 'Event not found' using errcode = 'P0002';
  end if;

  select count(*) into v_taken
  from public.registrations
  where event_id = new.event_id;

  if v_limit is not null and v_taken >= v_limit then
    raise exception 'Event is full' using errcode = 'P0001';
  end if;

  -- The sign-up time is always the real time, not something sent by the browser.
  new.signed_up_at := now();
  return new;
end;
$$;

revoke all on function public.check_seat_limit() from public, anon, authenticated;

drop trigger if exists registrations_check_seat_limit on public.registrations;
create trigger registrations_check_seat_limit
  before insert on public.registrations
  for each row execute function public.check_seat_limit();
