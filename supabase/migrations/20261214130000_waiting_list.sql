-- Waiting list: when an event is full, a new sign-up is kept on a waiting list
-- instead of being refused.
--
--   status = 'confirmed'  -> has a place
--   status = 'waiting'    -> on the waiting list, in order of sign-up (signup_order)
--
-- The status is always set by the database, never by the browser.
-- When a confirmed person cancels, or the organizer raises the seat limit,
-- the people who have waited longest move up to 'confirmed' automatically.
--
-- Safe to run more than once. Existing sign-ups become 'confirmed' (until now
-- the seat limit refused everyone else, so all of them have a place).

-- ---------------------------------------------------------------- column

alter table public.registrations
  add column if not exists status text not null default 'confirmed';

-- A number that only goes up, one per sign-up: the fair order of the waiting list,
-- even when two sign-ups have the same time. Set by the database; the browser
-- cannot send it ("generated always").
alter table public.registrations
  add column if not exists signup_order bigint generated always as identity;

do $$
begin
  if not exists (select 1 from pg_constraint
                 where conname = 'registrations_status_valid' and conrelid = 'public.registrations'::regclass) then
    alter table public.registrations
      add constraint registrations_status_valid check (status in ('confirmed', 'waiting'));
  end if;
end
$$;

create index if not exists registrations_event_status_idx
  on public.registrations (event_id, status, signup_order);

-- ---------------------------------------------------------------- functions

-- Places taken = confirmed sign-ups only (the waiting list does not take places).
-- Returns only a number, never names, so it is safe for everyone.
create or replace function public.seats_taken(p_event_id uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::integer
  from public.registrations
  where event_id = p_event_id and status = 'confirmed';
$$;

revoke all on function public.seats_taken(uuid) from public;
grant execute on function public.seats_taken(uuid) to anon, authenticated;

-- Fills free places from the waiting list, longest-waiting first.
-- Locks the event row, so it never runs at the same time as a sign-up for the
-- same event. Only used by the triggers below; nobody can call it directly.
create or replace function public.promote_from_waiting_list(p_event_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_limit integer;
  v_taken integer;
  v_ids   uuid[];
begin
  select seat_limit into v_limit
  from public.events
  where id = p_event_id
  for update;

  -- Event gone (e.g. being deleted) or no limit: nothing to do.
  if not found or v_limit is null then
    return;
  end if;

  select count(*) into v_taken
  from public.registrations
  where event_id = p_event_id and status = 'confirmed';

  if v_taken >= v_limit then
    return;
  end if;

  -- First pick exactly who moves up, then update them. (Doing both in one
  -- "update ... where id in (select ... limit ... for update)" can move up
  -- too many people, because the inner list is re-read during the update.)
  select array_agg(id) into v_ids
  from (
    select id from public.registrations
    where event_id = p_event_id and status = 'waiting'
    order by signup_order
    limit v_limit - v_taken
    for update
  ) next_in_line;

  if v_ids is not null then
    update public.registrations
    set status = 'confirmed'
    where id = any (v_ids);
  end if;
end;
$$;

revoke all on function public.promote_from_waiting_list(uuid) from public, anon, authenticated;

-- Before each new sign-up: confirmed if there is a free place, otherwise waiting.
-- (Replaces the old version that refused sign-ups for a full event.)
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

  -- Anyone already waiting gets a free place before this new person does.
  perform public.promote_from_waiting_list(new.event_id);

  select count(*) into v_taken
  from public.registrations
  where event_id = new.event_id and status = 'confirmed';

  if v_limit is not null and v_taken >= v_limit then
    new.status := 'waiting';
  else
    new.status := 'confirmed';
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

-- After a confirmed person cancels: give their place to the next person waiting.
create or replace function public.registrations_promote_after_delete()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.status = 'confirmed' then
    perform public.promote_from_waiting_list(old.event_id);
  end if;
  return null;
end;
$$;

revoke all on function public.registrations_promote_after_delete() from public, anon, authenticated;

drop trigger if exists registrations_promote_after_delete on public.registrations;
create trigger registrations_promote_after_delete
  after delete on public.registrations
  for each row execute function public.registrations_promote_after_delete();

-- After the organizer raises the seat limit: move people up from the waiting list.
-- (Lowering the limit never removes anyone who already has a place.)
create or replace function public.events_promote_after_seat_limit_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.seat_limit > old.seat_limit then
    perform public.promote_from_waiting_list(new.id);
  end if;
  return null;
end;
$$;

revoke all on function public.events_promote_after_seat_limit_change() from public, anon, authenticated;

drop trigger if exists events_promote_after_seat_limit_change on public.events;
create trigger events_promote_after_seat_limit_change
  after update of seat_limit on public.events
  for each row
  when (new.seat_limit is distinct from old.seat_limit)
  execute function public.events_promote_after_seat_limit_change();
