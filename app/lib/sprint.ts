// The daily "Silent Sprint": a set time when real people are most likely to be
// studying, so a solo visitor knows when to come back. Configured in India time
// (IST has no daylight saving, so it is always UTC+5:30) and shown in the
// visitor's own time zone with Intl.DateTimeFormat.
// Change the time with NEXT_PUBLIC_SPRINT_IST="21:00" and the length with
// NEXT_PUBLIC_SPRINT_MINUTES="120"; both are optional.

const IST_OFFSET_MIN = 330; // UTC+5:30 in minutes

// Read "HH:MM" from the environment, else 21:00 (9:00 PM IST).
function startIst(): { h: number; m: number } {
  const raw = process.env.NEXT_PUBLIC_SPRINT_IST ?? "21:00"; // configurable start
  const [h, m] = raw.split(":").map(Number); // parts
  return Number.isInteger(h) && h >= 0 && h < 24 && Number.isInteger(m) && m >= 0 && m < 60 ? { h, m } : { h: 21, m: 0 }; // fall back on a bad value
}

// Sprint length in minutes (default 2 hours).
export const SPRINT_MINUTES = (() => { const n = Number(process.env.NEXT_PUBLIC_SPRINT_MINUTES); return n > 0 && n <= 600 ? n : 120; })(); // configurable length

// Where we are relative to the sprint: live now (and when it ends) or the next start.
export function sprintState(nowMs: number): { live: boolean; start: number; end: number } {
  const { h, m } = startIst(); // daily start in IST
  const istNow = new Date(nowMs + IST_OFFSET_MIN * 60000); // shift so UTC getters read IST wall-clock time
  const todayStartUtc = Date.UTC(istNow.getUTCFullYear(), istNow.getUTCMonth(), istNow.getUTCDate(), h, m) - IST_OFFSET_MIN * 60000; // today's start, as a real instant
  const len = SPRINT_MINUTES * 60000; // length in ms
  for (const start of [todayStartUtc - 86400000, todayStartUtc, todayStartUtc + 86400000]) { // yesterday's (may run past midnight), today's, tomorrow's
    if (nowMs >= start && nowMs < start + len) return { live: true, start, end: start + len }; // inside a sprint
    if (nowMs < start) return { live: false, start, end: start + len }; // the next one
  }
  return { live: false, start: todayStartUtc + 86400000, end: todayStartUtc + 86400000 + len }; // unreachable fallback
}

// "3h 20m" or "45m" until a moment.
export function untilLabel(ms: number): string {
  const total = Math.max(1, Math.ceil(ms / 60000)); // whole minutes, at least 1
  const h = Math.floor(total / 60), m = total % 60; // split
  return h > 0 ? `${h}h ${m}m` : `${m}m`; // short form
}

// The sprint's start time in the visitor's own zone, plus in IST, e.g. "9:00 PM your time (9:00 PM IST)".
export function sprintTimeLabel(start: number): string {
  const mine = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).format(start); // visitor's zone
  const ist = new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" }).format(start); // India time
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone; // e.g. "Asia/Kolkata"
  return zone === "Asia/Kolkata" ? `${ist} IST` : `${mine} your time (${ist} IST)`; // one label in India, both elsewhere
}
