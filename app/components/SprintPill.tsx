"use client"; // ticks in the browser

// A small pill in the hall header: "Silent Sprint live now" during the daily
// sprint window, otherwise "Next Silent Sprint in Xh Ym". Hover or focus shows
// the time in the visitor's own zone. Rendered after mount only, so the server
// and browser never disagree about the clock.

import { useEffect, useState } from "react"; // clock state
import { sprintState, sprintTimeLabel, untilLabel, SPRINT_MINUTES } from "@/lib/sprint"; // schedule maths
import { Tip } from "./Tip"; // hover/focus explanation

export function SprintPill() {
  const [now, setNow] = useState<number | null>(null); // null until mounted
  useEffect(() => {
    setNow(Date.now()); // first value in the browser
    const t = window.setInterval(() => setNow(Date.now()), 30000); // setting: refresh every 30 s (minutes are enough)
    return () => clearInterval(t); // cleanup
  }, []);
  if (now === null) return null; // nothing on the server render
  const s = sprintState(now); // live or next
  const hours = SPRINT_MINUTES % 60 === 0 ? `${SPRINT_MINUTES / 60} hour${SPRINT_MINUTES === 60 ? "" : "s"}` : `${SPRINT_MINUTES} minutes`; // "2 hours"
  const tip = `Daily at ${sprintTimeLabel(s.start)} for ${hours}: the time most people study here together.`; // explanation
  return (
    <span className={`sprint-pill ${s.live ? "live" : ""}`} role="status">
      <Tip text={tip}>{s.live ? "Silent Sprint live now" : `Next Silent Sprint in ${untilLabel(s.start - now)}`}</Tip>
    </span>
  );
}
