// Find the closest vacant desk to a given desk, for "Sit at a nearby desk" and
// for invite links (?near=A2). Same row first, then the same side of the
// centre aisle, then the nearest neighbouring row.

import { ROWS, DESKS_PER_ROW, ALL_SEATS } from "./halls"; // desk grid: rows A-D, desks 1-6

// Split a desk label like "B4" into its row index and desk number.
function parts(seat: string): { row: number; col: number } | null {
  const row = ROWS.indexOf(seat.slice(0, 1)); // A=0, B=1, ...
  const col = Number(seat.slice(1)); // 1..6
  if (row < 0 || !Number.isInteger(col) || col < 1 || col > DESKS_PER_ROW) return null; // not a real desk
  return { row, col }; // parsed
}

// Which side of the centre aisle a desk number sits on (desks 1-3 left, 4-6 right).
const side = (col: number) => (col <= DESKS_PER_ROW / 2 ? 0 : 1); // 0 = left, 1 = right

// The nearest desk that passes isFree, or null when every desk is taken.
export function nearestFreeDesk(seat: string, isFree: (s: string) => boolean): string | null {
  const from = parts(seat); // where the friend (or companion) sits
  if (!from) return ALL_SEATS.find((s) => s !== seat && isFree(s)) ?? null; // unknown label: first free desk, front to back
  let best: string | null = null; // closest so far
  let bestScore = Infinity; // its distance score
  for (const s of ALL_SEATS) { // every desk in the hall
    if (s === seat || !isFree(s)) continue; // skip the friend's own desk and taken desks
    const p = parts(s)!; // always valid for ALL_SEATS
    const rowGap = Math.abs(p.row - from.row); // rows apart (0 = same row)
    const colGap = Math.abs(p.col - from.col); // desks apart along the row
    const aisle = side(p.col) === side(from.col) ? 0 : 2; // crossing the aisle counts as a little further
    const score = rowGap * 100 + aisle + colGap; // same row always wins, then same side, then closest
    if (score < bestScore) { bestScore = score; best = s; } // keep the closest
  }
  return best; // null when the hall is full
}

// True if this string is a real desk label in the grid (e.g. "A2").
export const isDeskLabel = (s: string | null | undefined): s is string => !!s && ALL_SEATS.includes(s); // guards URL input
