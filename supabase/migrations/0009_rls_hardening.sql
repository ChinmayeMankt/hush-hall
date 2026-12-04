-- 0009: turn on Row Level Security for every public table that still lacks it.
--
-- Supabase emailed a critical advisor finding (project as of 28 Nov 2026): one
-- public table had RLS off. In the migrations that table is public.halls (the
-- catalog of hall ids and names). 0001 created it and never enabled RLS, and
-- Supabase's default grants then let the anon (and authenticated) Data API
-- roles read and change every row. The app never queries this table from the
-- browser: hall names live in app/lib/halls.ts. It is only a foreign key
-- target, and SECURITY DEFINER functions such as hall_counts() and sit_down()
-- still read it after RLS is on, because they run as the function owner.
--
-- This file:
--   1. Enables RLS on public.halls and revokes direct table access from
--      anon, authenticated and PUBLIC (same pattern as walkers). No client
--      policy is added, because the app does not use the Data API on halls.
--   2. Enables RLS, with no policies, on any other public table that still
--      has it off (for example a table created by hand in the dashboard).
--      That locks it to the service role and to SECURITY DEFINER functions.
--      It does not drop tables or delete data. If the notice below lists a
--      name you do not recognise, tell the Hush Hall bot before adding
--      policies or dropping it.
--
-- Safe to run more than once. The app works the same after this file.
--
-- After it runs, confirm with:
--   select schemaname, tablename, rowsecurity
--   from pg_tables where schemaname = 'public' order by tablename;
-- Every rowsecurity value should be true. Then open Database -> Advisors
-- (Security) in the Supabase dashboard and click Rerun / Refresh.

-- ---------------------------------------------------------------------------
-- 1. The known table: public.halls
-- ---------------------------------------------------------------------------

alter table public.halls enable row level security; -- deny by default; no client policies on purpose
revoke all on table public.halls from public, anon, authenticated; -- Data API cannot touch the catalog

-- ---------------------------------------------------------------------------
-- 2. Any other public table that still has RLS off
-- ---------------------------------------------------------------------------

do $$
declare
  r record;
  extra text[] := '{}'; -- names that were not halls (unexpected / hand-made)
begin
  for r in
    select tablename
    from pg_tables
    where schemaname = 'public' and not rowsecurity -- still unprotected
  loop
    if r.tablename <> 'halls' then
      extra := array_append(extra, r.tablename); -- keep a list for the notice
    end if;
    execute format('alter table public.%I enable row level security', r.tablename); -- lock it; no policies
  end loop;
  if extra <> '{}' then
    raise notice 'Enabled RLS (no policies) on unexpected public tables: %', extra; -- review these; do not drop from here
  end if;
end $$;
