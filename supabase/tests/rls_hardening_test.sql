-- Behaviour tests for 0009_rls_hardening.sql (RLS on every public table).
-- Run on a scratch database after local_stub.sql + migrations 0001-0009:
--   psql -v ON_ERROR_STOP=1 -f rls_hardening_test.sql
-- Each check raises an error if a rule does not hold; the last line prints ALL_RLS_HARDENING_OK.

-- Every public table, including halls, must have RLS on.
do $$ begin
  if exists (select 1 from pg_tables where schemaname = 'public' and not rowsecurity) then
    raise exception 'FAIL RLS still off: %', (
      select string_agg(tablename, ',' order by tablename)
      from pg_tables where schemaname = 'public' and not rowsecurity
    );
  end if;
end $$;

create function pg_temp.as_user(u text) returns void language sql as $$ select set_config('request.jwt.claim.sub', u, false); $$; -- pretend to be someone

-- Signed-out visitors cannot read or change the halls catalog.
set role anon;
do $$ begin perform count(*) from halls; raise exception 'FAIL anon read halls'; exception when insufficient_privilege then null; end $$;
do $$ begin insert into halls (id, name) values ('x', 'x'); raise exception 'FAIL anon inserted halls'; exception when insufficient_privilege then null; end $$;
do $$ begin update halls set name = 'x'; raise exception 'FAIL anon updated halls'; exception when insufficient_privilege then null; end $$;
do $$ begin delete from halls; raise exception 'FAIL anon deleted halls'; exception when insufficient_privilege then null; end $$;
-- The public hall preview (a SECURITY DEFINER function) still works for visitors.
do $$ begin perform hall_preview('main-reading'); end $$;
reset role;

-- Signed-in users also have no direct table access; hall_counts() still works.
insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000a9', 'asha9@example.test') on conflict do nothing;
insert into profiles (id, nickname, avatar, adult_confirmed_at, terms_version, terms_accepted_at)
select id, 'Asha', '🦉', now(), 'test', now() from auth.users
where id = '00000000-0000-0000-0000-0000000000a9' on conflict do nothing;
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a9');
do $$ begin perform count(*) from halls; raise exception 'FAIL authenticated read halls'; exception when insufficient_privilege then null; end $$;
do $$ begin insert into halls (id, name) values ('y', 'y'); raise exception 'FAIL authenticated inserted halls'; exception when insufficient_privilege then null; end $$;
do $$ begin
  if (select count(*) from hall_counts()) <> 4 then raise exception 'FAIL hall_counts should still list four halls'; end if;
end $$;
reset role;

-- The four catalog rows are still there (owner / bypass roles can see them).
do $$ begin
  if (select count(*) from halls) <> 4 then raise exception 'FAIL halls rows were changed'; end if;
end $$;

select 'ALL_RLS_HARDENING_OK' as result; -- every check passed
