// Finished focus blocks and study days in a row, with three quiet wardrobe
// unlocks. Signed-in people (guests included) are counted by the database
// (migration 0008, record_focus_session); if that isn't available yet, or in
// the offline demo, the same numbers are kept on this device. Nothing here is
// ever framed as a loss: a gap simply starts a new run, and unlocks are kept
// for good because they follow the best run, not the current one.

import { hasSupabase, supabase } from "./backend/client"; // real backend?

// What we know about my focus history.
export interface Streak {
  total: number; // finished focus blocks, ever
  streak: number; // study days in a row, ending on lastDay
  best: number; // longest run so far (never goes down)
  lastDay: string | null; // "YYYY-MM-DD" of the last finished block (my local day)
}

const KEY = "hh.streak"; // localStorage key for the on-device copy
const EMPTY: Streak = { total: 0, streak: 0, best: 0, lastDay: null }; // nothing yet

// My local calendar day as "YYYY-MM-DD" (en-CA formats dates that way).
export function localDay(d = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit" }).format(d); // e.g. 2026-12-02
}

// The day before a "YYYY-MM-DD" day.
function dayBefore(day: string): string {
  const [y, m, d] = day.split("-").map(Number); // parts
  return localDay(new Date(y, m - 1, d - 1)); // JS dates roll over months and years
}

// Read the on-device copy (empty if missing or unreadable).
function readLocal(): Streak {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<Streak> | null; // saved copy
    if (!s) return { ...EMPTY }; // first time
    return { total: Number(s.total) || 0, streak: Number(s.streak) || 0, best: Number(s.best) || 0, lastDay: typeof s.lastDay === "string" ? s.lastDay : null }; // tidy
  } catch { return { ...EMPTY }; } // storage blocked or bad JSON
}

// Save the on-device copy.
function writeLocal(s: Streak) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage blocked: numbers last this visit */ }
}

// Count one finished block on this device (same rules as the database).
function bumpLocal(): Streak {
  const s = readLocal(); // current numbers
  const today = localDay(); // my day
  const streak = s.lastDay === today ? Math.max(s.streak, 1) : s.lastDay === dayBefore(today) ? s.streak + 1 : 1; // same day keeps the run, yesterday grows it, a gap starts a new one
  const next = { total: s.total + 1, streak, best: Math.max(s.best, streak), lastDay: today }; // new numbers
  writeLocal(next); // keep them
  return next; // for the UI
}

// The larger of two sets of numbers (the device and the database can each know more).
function merge(a: Streak, b: Streak): Streak {
  const newer = (a.lastDay ?? "") >= (b.lastDay ?? "") ? a : b; // whichever saw the most recent day
  return { total: Math.max(a.total, b.total), streak: newer.streak, best: Math.max(a.best, b.best, a.streak, b.streak), lastDay: newer.lastDay }; // totals only grow
}

// Turn a database row/JSON into a Streak.
function fromDb(r: { total_sessions?: number; focus_streak?: number; best_streak?: number; last_session_date?: string | null }): Streak {
  return { total: r.total_sessions ?? 0, streak: r.focus_streak ?? 0, best: r.best_streak ?? 0, lastDay: r.last_session_date ?? null }; // same shape as the local copy
}

// Load my numbers: the database when it has the columns, merged with this device.
export async function loadStreak(userId: string | null): Promise<Streak> {
  const local = readLocal(); // always available
  if (!hasSupabase || !userId || userId === "visitor") return local; // demo or not signed in
  const { data, error } = await supabase().from("profiles").select("total_sessions,focus_streak,best_streak,last_session_date").eq("id", userId).maybeSingle(); // own row (RLS)
  if (error || !data) return local; // migration 0008 not run yet: the device copy is the truth
  return merge(local, fromDb(data)); // both
}

// Count one finished focus block. Returns the new numbers (database first, device as fallback).
export async function recordFocusSession(userId: string | null): Promise<Streak> {
  const local = bumpLocal(); // always keep the device copy current
  if (!hasSupabase || !userId || userId === "visitor") return local; // demo or not signed in
  const { data, error } = await supabase().rpc("record_focus_session"); // the database counts it for my own row only
  if (error || !data) return local; // not available yet: device copy
  return merge(local, fromDb(data as Parameters<typeof fromDb>[0])); // both
}

// The current run as it stands today: a run that ended before yesterday is shown as "a new run starts next time".
export function currentRun(s: Streak): number {
  if (!s.lastDay) return 0; // nothing yet
  const today = localDay(); // my day
  return s.lastDay === today || s.lastDay === dayBefore(today) ? s.streak : 0; // still going (today or yesterday), else not running
}

// The three quiet milestones, each tied to one new outfit colour (components/three/looks.ts).
export const MILESTONES = [
  { top: "amber", label: "Lamp amber", need: "Finish 1 focus block", reached: (s: Streak) => s.total >= 1 }, // first finished block
  { top: "dusk", label: "Dusk lilac", need: "Study 3 days in a row", reached: (s: Streak) => s.best >= 3 }, // a 3-day run, ever
  { top: "night", label: "Night blue", need: "Study 7 days in a row", reached: (s: Streak) => s.best >= 7 }, // a 7-day run, ever
] as const;

// Outfit colours this person may choose (the three originals are always open).
export function unlockedTops(s: Streak): Set<string> {
  const open = new Set<string>(["orig", "blue", "sage"]); // always available
  for (const m of MILESTONES) if (m.reached(s)) open.add(m.top); // earned ones
  return open; // for the wardrobe
}
