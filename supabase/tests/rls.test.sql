-- Row-level security tests. Run with: npx supabase test db  (needs Docker + npx supabase start)
-- Acts as a logged-out visitor, participants and organizers, and checks what each can see and do.
begin;
create extension if not exists pgtap with schema extensions;
select plan(35);

-- ------------------------------------------------------------ test data (as admin)
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'organizer@example.com'),
  ('00000000-0000-0000-0000-0000000000a2', 'other-organizer@example.com'),
  ('00000000-0000-0000-0000-0000000000b1', 'ann@example.com'),
  ('00000000-0000-0000-0000-0000000000b2', 'bob@example.com'),
  ('00000000-0000-0000-0000-0000000000b3', 'cid@example.com'),
  ('00000000-0000-0000-0000-0000000000b4', 'dee@example.com'),
  ('00000000-0000-0000-0000-0000000000b5', 'eve@example.com');

insert into public.events (id, title, description, date, place, seat_limit, organizer_id) values
  ('10000000-0000-0000-0000-000000000001', 'Workshop', 'Our event', '2027-03-14 18:00+01', 'Library', 3,
   '00000000-0000-0000-0000-0000000000a1'),
  ('10000000-0000-0000-0000-000000000002', 'Other event', 'Not ours', '2027-04-01 10:00+01', 'Hall', 5,
   '00000000-0000-0000-0000-0000000000a2');

-- Bob is signed up for both events.
insert into public.registrations (event_id, user_id, first_name) values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000b2', 'Bob'),
  ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-0000000000b2', 'Bob');

-- ------------------------------------------------------------ logged out
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);

-- Counts only this test's events, so an event you created for development does not break it.
select is((select count(*) from public.events
           where id in ('10000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000002')),
  2::bigint, 'logged out: sees the events');
select is(public.seats_taken('10000000-0000-0000-0000-000000000001'), 1, 'logged out: sees the number of places taken');
select throws_ok('select * from public.registrations', '42501',
  'permission denied for table registrations', 'logged out: cannot read registrations');
select throws_ok($$insert into public.registrations (event_id, user_id, first_name)
  values ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000b1', 'Ann')$$, '42501',
  'permission denied for table registrations', 'logged out: cannot add a registration');
select throws_ok($$update public.events set title = 'Hacked'$$, '42501',
  'permission denied for table events', 'logged out: cannot change events');

-- ------------------------------------------------------------ participant Ann
reset role;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000b1","role":"authenticated"}', true);

select is((select count(*) from public.registrations), 0::bigint, 'participant: does not see other people''s registrations');
select lives_ok($$insert into public.registrations (event_id, first_name)
  values ('10000000-0000-0000-0000-000000000001', 'Ann')$$, 'participant: can sign up');
select is((select count(*) from public.registrations), 1::bigint, 'participant: sees exactly one registration');
select is((select first_name from public.registrations), 'Ann', 'participant: the one they see is their own');
select throws_ok($$insert into public.registrations (event_id, user_id, first_name)
  values ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-0000000000b4', 'Dee')$$, '42501',
  'new row violates row-level security policy for table "registrations"',
  'participant: cannot sign up someone else');
select throws_ok($$insert into public.registrations (event_id, first_name)
  values ('10000000-0000-0000-0000-000000000001', 'Ann again')$$, '23505',
  'duplicate key value violates unique constraint "registrations_event_user_key"',
  'participant: cannot sign up twice for the same event');
select throws_ok($$update public.registrations set first_name = 'X'$$, '42501',
  'permission denied for table registrations', 'participant: cannot edit registrations');
select is(public.seats_taken('10000000-0000-0000-0000-000000000001'), 2, 'participant: sees the number of places taken');
select throws_ok($$insert into public.events (title, date, seat_limit, organizer_id)
  values ('Fake', now(), 5, '00000000-0000-0000-0000-0000000000a1')$$, '42501',
  'new row violates row-level security policy for table "events"',
  'participant: cannot create an event in someone else''s name');
-- Try to delete Bob's registrations (should silently affect nothing).
delete from public.registrations where user_id = '00000000-0000-0000-0000-0000000000b2';
update public.events set title = 'Hacked';

-- ------------------------------------------------------------ organizer
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}', true);

select is((select count(*) from public.registrations), 2::bigint, 'organizer: sees all registrations for their event');
select is((select count(*) from public.registrations where event_id = '10000000-0000-0000-0000-000000000002'),
  0::bigint, 'organizer: sees nothing for someone else''s event');
select is((select title from public.events where id = '10000000-0000-0000-0000-000000000001'),
  'Workshop', 'participant could not change the event title');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a2","role":"authenticated"}', true);
select is((select count(*) from public.registrations), 1::bigint, 'other organizer: sees only their own event''s registrations');

-- ------------------------------------------------------------ seat limit (3 places, 2 taken)
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000b3","role":"authenticated"}', true);
select lives_ok($$insert into public.registrations (event_id, first_name)
  values ('10000000-0000-0000-0000-000000000001', 'Cid')$$, 'the last place can be taken');

select is((select status from public.registrations
           where event_id = '10000000-0000-0000-0000-000000000001'), 'confirmed',
  'the last place is confirmed');

-- ------------------------------------------------------------ waiting list (event is now full)
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000b4","role":"authenticated"}', true);
select lives_ok($$insert into public.registrations (event_id, first_name)
  values ('10000000-0000-0000-0000-000000000001', 'Dee')$$,
  'a full event still accepts a sign-up');
select is((select status from public.registrations
           where event_id = '10000000-0000-0000-0000-000000000001'), 'waiting',
  'that sign-up is on the waiting list, and its owner can see so');
select is(public.seats_taken('10000000-0000-0000-0000-000000000001'), 3,
  'the waiting list does not count as places taken');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000b5","role":"authenticated"}', true);
select lives_ok($$insert into public.registrations (event_id, first_name, status)
  values ('10000000-0000-0000-0000-000000000001', 'Eve', 'confirmed')$$,
  'participant: may send a status (it is ignored)');
select is((select status from public.registrations
           where event_id = '10000000-0000-0000-0000-000000000001'), 'waiting',
  'participant: cannot skip the waiting list by sending status = confirmed');
select throws_ok($$update public.registrations set status = 'confirmed'$$, '42501',
  'permission denied for table registrations', 'participant: cannot change their own status');

-- ------------------------------------------------------------ deleting
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000b1","role":"authenticated"}', true);
select lives_ok($$delete from public.registrations where user_id = '00000000-0000-0000-0000-0000000000b1'$$,
  'participant: can delete their own registration');
select is((select count(*) from public.registrations), 0::bigint, 'participant: their registration is gone');

-- Organizer may see but not delete.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}', true);
delete from public.registrations;

-- Ann (confirmed) cancelled, so Dee, who waited longest, gets her place; Eve keeps waiting.
select is((select status from public.registrations where user_id = '00000000-0000-0000-0000-0000000000b4'),
  'confirmed', 'when someone cancels, the first person on the waiting list gets the place');
select is((select status from public.registrations where user_id = '00000000-0000-0000-0000-0000000000b5'),
  'waiting', 'the next person keeps waiting');

-- The organizer raises the limit from 3 to 4: Eve moves up.
update public.events set seat_limit = 4 where id = '10000000-0000-0000-0000-000000000001';
select is((select status from public.registrations where user_id = '00000000-0000-0000-0000-0000000000b5'),
  'confirmed', 'raising the seat limit moves people up from the waiting list');

reset role;
select is((select count(*) from public.registrations where user_id = '00000000-0000-0000-0000-0000000000b2'),
  2::bigint, 'Bob''s registrations survived Ann''s delete attempt');
select is((select count(*) from public.registrations where event_id = '10000000-0000-0000-0000-000000000001'),
  4::bigint, 'organizer could not delete participants'' registrations');
select is((select count(*) from public.registrations where user_id = '00000000-0000-0000-0000-0000000000b1'),
  0::bigint, 'Ann''s own registration was deleted');
select is((select signed_up_at from public.registrations
           where user_id = '00000000-0000-0000-0000-0000000000b3'), now(),
  'sign-up time is set by the database');

select * from finish();
rollback;
