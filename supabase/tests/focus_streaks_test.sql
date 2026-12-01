-- Behaviour tests for focus sessions, streaks and nods (0008_focus_streaks_and_nods.sql).
-- Run on a scratch database after local_stub.sql + migrations 0001-0008:
--   psql -v ON_ERROR_STOP=1 -f focus_streaks_test.sql
-- Each check raises an error if a rule doesn't hold; the last line prints ALL_FOCUS_STREAK_RULES_OK.

-- Two accounts: Asha (studies) and Bilal (should never be touched by Asha).
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a8', 'asha8@example.test'),
  ('00000000-0000-0000-0000-0000000000b8', 'bilal8@example.test') on conflict do nothing; -- test accounts
insert into profiles (id, nickname, avatar, adult_confirmed_at, terms_version, terms_accepted_at)
select id, initcap(split_part(email, '@', 1)), '🦉', now(), 'test', now() from auth.users
where id in ('00000000-0000-0000-0000-0000000000a8', '00000000-0000-0000-0000-0000000000b8') on conflict do nothing; -- profiles

grant usage on sequence realtime.messages_id_seq to authenticated; -- test-only: lets the nod policy checks insert rows on the local stub
create function pg_temp.as_user(u text) returns void language sql as $$ select set_config('request.jwt.claim.sub', u, false); $$; -- pretend to be someone

-- Signed-out visitors can't count anything.
set role anon;
do $$ begin perform record_focus_session(); raise exception 'FAIL anon counted a session'; exception when insufficient_privilege then null; end $$;
reset role;

set role authenticated; -- browser privileges from here on
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a8'); -- Asha

-- First block: 1 session, a 1-day run.
do $$ declare r jsonb := record_focus_session(); begin
  if (r->>'total_sessions')::int <> 1 or (r->>'focus_streak')::int <> 1 or (r->>'best_streak')::int <> 1 or (r->>'counted')::boolean is not true then raise exception 'FAIL first block: %', r; end if;
end $$;

-- An immediate second call is ignored (spam guard).
do $$ declare r jsonb := record_focus_session(); begin
  if (r->>'total_sessions')::int <> 1 or (r->>'counted')::boolean is not false then raise exception 'FAIL repeat call counted: %', r; end if;
end $$;

-- Clients can't write the counters directly.
do $$ begin update profiles set total_sessions = 99 where id = auth.uid(); raise exception 'FAIL counter column writable'; exception when insufficient_privilege then null; end $$;
do $$ begin update profiles set best_streak = 99 where id = auth.uid(); raise exception 'FAIL best_streak writable'; exception when insufficient_privilege then null; end $$;
reset role;

-- Pretend Asha's last block was yesterday: the run grows to 2.
update profiles set last_session_date = (now() at time zone 'Asia/Kolkata')::date - 1, last_session_at = now() - interval '1 day' where id = '00000000-0000-0000-0000-0000000000a8';
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a8');
do $$ declare r jsonb := record_focus_session(); begin
  if (r->>'total_sessions')::int <> 2 or (r->>'focus_streak')::int <> 2 or (r->>'best_streak')::int <> 2 then raise exception 'FAIL consecutive day: %', r; end if;
end $$;
reset role;

-- A gap of several days starts a new run; the best run never goes down.
update profiles set last_session_date = (now() at time zone 'Asia/Kolkata')::date - 5, last_session_at = now() - interval '5 days' where id = '00000000-0000-0000-0000-0000000000a8';
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a8');
do $$ declare r jsonb := record_focus_session(); begin
  if (r->>'total_sessions')::int <> 3 or (r->>'focus_streak')::int <> 1 or (r->>'best_streak')::int <> 2 then raise exception 'FAIL after a gap: %', r; end if;
end $$;

-- Asha can read her own numbers, and never Bilal's row.
do $$ begin if (select total_sessions from profiles where id = auth.uid()) <> 3 then raise exception 'FAIL own numbers unreadable'; end if; end $$;
do $$ begin if exists (select 1 from profiles where id = '00000000-0000-0000-0000-0000000000b8') then raise exception 'FAIL read someone else'; end if; end $$;
reset role;
do $$ begin if (select total_sessions from profiles where id = '00000000-0000-0000-0000-0000000000b8') <> 0 then raise exception 'FAIL Bilal touched'; end if; end $$;

-- Nods: active users may send and receive broadcasts on nods:<hall> only.
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a8');
select set_config('realtime.topic', 'nods:main-reading', false);
insert into realtime.messages (topic, extension) values ('nods:main-reading', 'broadcast'); -- allowed
do $$ begin if not exists (select 1 from realtime.messages where extension = 'broadcast') then raise exception 'FAIL cannot read nods'; end if; end $$;
select set_config('realtime.topic', 'hall:main-reading', false);
do $$ begin insert into realtime.messages (topic, extension) values ('hall:main-reading', 'broadcast'); raise exception 'FAIL broadcast on the hall channel'; exception when insufficient_privilege then null; end $$;
select set_config('realtime.topic', 'nods:main-reading', false);
select pg_temp.as_user('00000000-0000-0000-0000-0000000000ff'); -- signed in but no profile (not onboarded)
do $$ begin insert into realtime.messages (topic, extension) values ('nods:main-reading', 'broadcast'); raise exception 'FAIL nod without a profile'; exception when insufficient_privilege then null; end $$;
reset role;

select 'ALL_FOCUS_STREAK_RULES_OK' as result; -- every check passed
