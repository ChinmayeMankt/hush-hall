-- 0008: completed focus sessions, gentle day streaks, and silent nods.
--
-- 1. Four new columns on profiles count finished focus blocks and study days
--    in a row. Clients cannot write them directly: only record_focus_session()
--    changes them, and only for the caller's own row (auth.uid()). Reading
--    them uses the existing "read my profile" policy (own row only).
-- 2. Silent nods travel as Realtime broadcast messages on a private
--    "nods:<hall>" channel. Two policies let active, signed-in users send and
--    receive there; the hall presence channel ("hall:<hall>") is unchanged.
--
-- The app works without this file (streaks stay on the device, nods say they
-- are not switched on yet). Safe to run more than once.

-- ---------------------------------------------------------------------------
-- 1. Focus sessions and streaks
-- ---------------------------------------------------------------------------

alter table public.profiles add column if not exists total_sessions integer not null default 0; -- finished focus blocks, never reset
alter table public.profiles add column if not exists focus_streak integer not null default 0; -- study days in a row (current run)
alter table public.profiles add column if not exists best_streak integer not null default 0; -- longest run so far, never goes down
alter table public.profiles add column if not exists last_session_date date; -- the caller's local day of the last finished block
alter table public.profiles add column if not exists last_session_at timestamptz; -- exact time of the last counted block (spam guard)
-- No "grant update" for these columns: the 0001 revoke keeps them read-only for clients.

-- Count one finished focus block for the caller and return the new totals as JSON.
-- The day is the caller's own day (profiles.time_zone, else Asia/Kolkata).
-- A block counted less than 12 minutes after the last one is ignored, so
-- repeated calls can't inflate the numbers (the shortest focus block is 15 min).
create or replace function public.record_focus_session() returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid(); -- the caller
  v_tz text; -- their time zone
  v_today date; -- their local day
  v_last date; -- day of their last counted block
  v_last_at timestamptz; -- time of their last counted block
  v_streak int; -- current run before this block
  v_new int; -- current run after this block
begin
  if v_uid is null then raise exception 'not signed in'; end if; -- signed-in users only (guests are signed in too)
  select public.desk_kit_tz(p.time_zone), p.last_session_date, p.last_session_at, p.focus_streak
    into v_tz, v_last, v_last_at, v_streak
    from profiles p where p.id = v_uid and not p.banned for update; -- my row, locked for this update
  if not found then raise exception 'no profile'; end if; -- not onboarded, or banned
  if v_last_at is not null and now() - v_last_at < interval '12 minutes' then -- too soon after the last one: count nothing
    return (select jsonb_build_object('total_sessions', total_sessions, 'focus_streak', focus_streak, 'best_streak', best_streak, 'last_session_date', last_session_date, 'counted', false) from profiles where id = v_uid);
  end if;
  v_today := (now() at time zone v_tz)::date; -- my local calendar day
  v_new := case when v_last = v_today then greatest(v_streak, 1) -- another block today: the run stays
                when v_last = v_today - 1 then v_streak + 1 -- yesterday too: the run grows
                else 1 end; -- first block, or a gap: a new run starts (never shown as "lost")
  update profiles set
    total_sessions = total_sessions + 1, -- one more finished block
    focus_streak = v_new, -- current run
    best_streak = greatest(best_streak, v_new), -- best run only ever grows
    last_session_date = v_today, -- remember the day
    last_session_at = now() -- and the time (spam guard)
  where id = v_uid;
  return (select jsonb_build_object('total_sessions', total_sessions, 'focus_streak', focus_streak, 'best_streak', best_streak, 'last_session_date', last_session_date, 'counted', true) from profiles where id = v_uid);
end;
$$;

revoke all on function public.record_focus_session() from public, anon; -- not for signed-out visitors
grant execute on function public.record_focus_session() to authenticated; -- signed-in users, own row only (auth.uid())

-- ---------------------------------------------------------------------------
-- 2. Silent nods (Realtime broadcast on "nods:<hall>")
-- ---------------------------------------------------------------------------

drop policy if exists "hall nods read" on realtime.messages; -- re-runnable
create policy "hall nods read" on realtime.messages for select to authenticated
  using (realtime.topic() like 'nods:%' and realtime.messages.extension in ('broadcast') and public.is_active_user()); -- receive nods in my hall
drop policy if exists "hall nods send" on realtime.messages; -- re-runnable
create policy "hall nods send" on realtime.messages for insert to authenticated
  with check (realtime.topic() like 'nods:%' and realtime.messages.extension in ('broadcast') and public.is_active_user()); -- send a nod
