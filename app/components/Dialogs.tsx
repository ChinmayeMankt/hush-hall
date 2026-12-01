"use client"; // dialogs hold local form state

// Small paper dialogs used in the hall: sit down, desk card, recap, break.

import { useEffect, useState } from "react"; // local form and load state
import type { Member } from "@/lib/presence/types"; // member shape
import { REPORT_REASONS, type ReportReason } from "@/lib/account"; // report reasons (same list as the database)
import { isRealStudent } from "@/lib/livePresence"; // real people vs scripted companions
import { TOP_LABELS, type Look } from "./three/looks"; // wardrobe choices (no three.js import)
import { formatStudyHours } from "@/lib/studyStats"; // this-week hours on the card
import { spotsSummary } from "@/lib/deskKit"; // names of placed desk items
import { MILESTONES, currentRun, type Streak } from "@/lib/streak"; // quiet focus milestones

// ---- Sit-down dialog: step 2 of the ritual (sit -> topic -> timer -> recap) ----
export function SitDialog(props: {
  seat: string; // chosen desk
  defaultFocus: number; // last-used focus minutes
  defaultBreak: number; // last-used break minutes
  onCancel: () => void; // back to standing
  onSit: (topic: string, focusMin: number, breakMin: number, remember: boolean) => void; // confirm
}) {
  const [topic, setTopic] = useState(""); // what they will study
  const [plan, setPlan] = useState(`${props.defaultFocus}/${props.defaultBreak}`); // Pomodoro plan
  const [remember, setRemember] = useState(true); // save as usual seat
  const [f, b] = plan.split("/").map(Number); // parse "25/5"
  return (
    <div className="veil" role="dialog" aria-modal="true">
      <form className="dialog" onSubmit={(e) => { e.preventDefault(); if (topic.trim()) props.onSit(topic.trim(), f, b, remember); }}>
        <h2>Desk {props.seat}</h2>
        <p className="muted small">Write what you are working on. It shows on your desk for everyone in the hall.</p>
        <label htmlFor="topic">Today’s topic</label>
        <input id="topic" type="text" autoFocus maxLength={60} placeholder="e.g. Molecular biology: PCR" value={topic} onChange={(e) => setTopic(e.target.value)} />
        <label htmlFor="plan">Rhythm</label>
        <select id="plan" value={plan} onChange={(e) => setPlan(e.target.value)}>
          <option value="25/5">25 min focus · 5 min break</option>
          <option value="50/10">50 min focus · 10 min break</option>
          <option value="15/3">15 min focus · 3 min break (warm-up)</option>
        </select>
        <span className="toggle" style={{ marginTop: 10 }}>
          <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
          Make this my usual desk in this hall
        </span>
        <div className="actions">
          <button type="button" className="ghost" onClick={props.onCancel}>Not yet</button>
          <button type="submit" className="sage" disabled={!topic.trim()}>Sit down &amp; start</button>
        </div>
      </form>
    </div>
  );
}

// ---- Desk card: what you see when you tap someone else's desk ----
export function DeskCard(props: {
  member: Member; // who sits there
  canRequest: boolean; // false if I am in focus or they hide from requests
  reason: string; // why requesting is unavailable, in plain words
  onRequest: (note: string) => void; // send a join request
  onBlock: () => void; // block this person
  onReport: () => void; // report this person
  onNod?: () => void; // send a silent nod (real students and demo students only)
  onClose: () => void; // close the card
}) {
  const [note, setNote] = useState(""); // optional short note
  const m = props.member; // shorthand
  return (
    <div className="veil" role="dialog" aria-modal="true" onClick={props.onClose}>
      <div className="dialog" onClick={(e) => e.stopPropagation()}>
        <div className="row">
          <span style={{ fontSize: "2rem", background: m.color, borderRadius: "50%", width: 52, height: 52, display: "grid", placeItems: "center" }}>{m.avatar}</span>
          <div>
            {/* Desk card: nickname, avatar, topic, and (if they chose) this week's hours. No seat history, college or course. */}
            <h2 style={{ margin: 0 }}>{m.name} {isRealStudent(m) ? <span className="live-tag">live</span> : <span className="ambient-tag">companion</span>}</h2>
            <div className="muted small">Studying: {m.topic}</div>
            {typeof m.weekMinutes === "number" && m.weekMinutes > 0 && <div className="muted small">{formatStudyHours(m.weekMinutes)} this week</div>}
            {spotsSummary(m.deskKit) && <div className="muted small">On their desk: {spotsSummary(m.deskKit)}</div>}
          </div>
        </div>
        {/* Ambient students are scripted company, not real people: no requests, blocks or reports */}
        {m.isAmbient ? (
          <p className="muted small" style={{ marginTop: 12 }}>Ambient student. Not a real person — just quiet company so the hall doesn’t feel empty. They leave a desk as soon as a real person wants it.</p>
        ) : props.canRequest ? (
          <>
            <label htmlFor="note">Ask to study together in a small room (optional note)</label>
            <input id="note" type="text" maxLength={80} placeholder="e.g. Also doing enzyme kinetics, want to sync breaks?" value={note} onChange={(e) => setNote(e.target.value)} />
          </>
        ) : (
          <p className="muted small" style={{ marginTop: 12 }}>{props.reason}</p>
        )}
        <div className="actions">
          {!m.isAmbient && <button type="button" className="ghost small" onClick={props.onReport}>Report</button>}
          {!m.isAmbient && <button type="button" className="ghost small" onClick={props.onBlock}>Block</button>}
          <button type="button" className="ghost" onClick={props.onClose}>Close</button>
          {/* A nod is a silent hello: no message, nothing to answer */}
          {props.onNod && !m.isAmbient && <button type="button" className="ghost" onClick={props.onNod} title="A silent hello. No message, no reply needed.">Nod</button>}
          {props.canRequest && !m.isAmbient && <button type="button" className="sage" onClick={() => props.onRequest(note)}>Send request</button>}
        </div>
      </div>
    </div>
  );
}

// ---- Companion card: tapping an AI companion's desk ----
// Companions are scripted company, so there is nothing to request or report.
// The card says plainly what they are and offers the nearest free desk instead.
const FOCUS_WORDS: Record<Member["phase"], string> = { focus: "Focusing", break: "On a short break", idle: "Settling in" }; // plain focus state

export function CompanionCard(props: {
  member: Member; // the companion
  nearby: string | null; // closest vacant desk, or null if the hall is full
  onSitNearby: (desk: string) => void; // open the sit step for that desk
  onTakeThis: () => void; // take the companion's own desk (they make way)
  onClose: () => void; // close the card
}) {
  const m = props.member; // shorthand
  return (
    <div className="veil" role="dialog" aria-modal="true" aria-label={`${m.name}, AI companion`} onClick={props.onClose}>
      <div className="dialog companion-card" onClick={(e) => e.stopPropagation()}>
        <div className="row">
          {/* Avatar on its lamp colour, same as on the desk */}
          <span className="companion-ava" style={{ background: m.color }} aria-hidden="true">{m.avatar}</span>
          <div style={{ minWidth: 0 }}>
            <h2 style={{ margin: 0 }}>{m.name} <span className="ambient-tag">AI companion</span></h2>
            <div className="muted small">{FOCUS_WORDS[m.phase]}{m.seat ? ` · desk ${m.seat}` : ""}</div>
          </div>
        </div>
        {/* Full topic, never cut short here */}
        <p className="companion-topic"><span className="muted small">Studying</span><br />{m.topic || "Quiet reading"}</p>
        <p className="muted small">Not a real person. Companions keep a quiet hall company and give up their desk as soon as someone wants it.</p>
        <div className="actions">
          <button type="button" className="ghost" onClick={props.onClose}>Close</button>
          {m.seat && <button type="button" className="ghost" onClick={props.onTakeThis}>Take desk {m.seat} instead</button>}
          {props.nearby
            ? <button type="button" className="sage" autoFocus onClick={() => props.onSitNearby(props.nearby!)}>Sit at a nearby desk</button>
            : <span className="small muted">Every desk is taken right now.</span>}
        </div>
      </div>
    </div>
  );
}

// ---- Focus receipt: shown when a focus block finishes, with a shareable card ----
export function FocusReceipt(props: {
  minutes: number; // focused minutes in the block
  topic: string; // what they studied
  hallName: string; // current hall
  nods: number; // silent nods sent + received this sitting
  note: string | null; // optional quiet line (e.g. a new outfit colour)
  onDownload: () => void; // save the 1080x1350 PNG
  onClose: () => void; // carry on to the break
}) {
  return (
    <div className="veil" role="dialog" aria-modal="true" aria-label="Focus block finished">
      <div className="dialog receipt">
        <div className="receipt-card">
          <div className="receipt-brand">Hush Hall</div>
          <div className="receipt-min">{props.minutes}</div>
          <div className="receipt-cap">minutes of quiet focus</div>
          <div className="receipt-topic">{props.topic}</div>
          <div className="receipt-meta">{props.hallName} · {props.nods} silent nod{props.nods === 1 ? "" : "s"} exchanged</div>
        </div>
        {props.note && <p className="small muted" style={{ textAlign: "center" }}>{props.note}</p>}
        <div className="actions" style={{ justifyContent: "center" }}>
          <button type="button" className="ghost" onClick={props.onClose}>On to my break</button>
          <button type="button" className="sage" onClick={props.onDownload}>Download Card</button>
        </div>
      </div>
    </div>
  );
}

// ---- Recap: last step of the ritual, shown when standing up ----
export function RecapDialog(props: {
  topic: string; // what they studied
  minutes: number; // focused minutes this sitting
  onSave: (note: string) => void; // save recap and stand up
  onBack: () => void; // keep sitting
}) {
  const [note, setNote] = useState(""); // one-line recap
  return (
    <div className="veil" role="dialog" aria-modal="true">
      <form className="dialog" onSubmit={(e) => { e.preventDefault(); props.onSave(note.trim()); }}>
        <h2>Standing up</h2>
        <p>{props.minutes} min of focus on <b>{props.topic}</b>.{props.minutes > 0 ? " That counts." : " Showing up counts too."}</p>
        <label htmlFor="recap">One line for future you: what got done? (optional)</label>
        <input id="recap" type="text" autoFocus maxLength={100} placeholder="e.g. Finished 12 Michaelis-Menten problems" value={note} onChange={(e) => setNote(e.target.value)} />
        <div className="actions">
          <button type="button" className="ghost" onClick={props.onBack}>Keep studying</button>
          <button type="submit" className="sage">Save &amp; stand up</button>
        </div>
      </form>
    </div>
  );
}

// ---- Break card: gentle, skippable, no guilt ----
export function BreakCard(props: { clock: string; compact?: boolean; onSkip: () => void; onHide: () => void }) {
  // Compact variant: a small paper card that leaves the 3D room visible.
  if (props.compact) {
    return (
      <div className="break-mini" role="status">
        <b>Short break · {props.clock}</b>
        <div className="small muted">Stand, stretch, sip water, look out the window. Your desk stays yours.</div>
        <div className="row" style={{ gap: 6, marginTop: 6 }}>
          <button type="button" className="ghost small" onClick={props.onHide}>Hide</button>
          <button type="button" className="sage small" onClick={props.onSkip}>Back to focus</button>
        </div>
      </div>
    );
  }
  return (
    <div className="veil" role="dialog" aria-modal="true">
      <div className="dialog break-card">
        <h2>Short break</h2>
        <div className="big">{props.clock}</div>
        <p className="muted">Stand, stretch, sip some water, look at something far away. Your desk stays yours.</p>
        <div className="actions" style={{ justifyContent: "center" }}>
          <button type="button" className="ghost" onClick={props.onHide}>Hide this</button>
          <button type="button" className="sage" onClick={props.onSkip}>Back to focus</button>
        </div>
      </div>
    </div>
  );
}

// ---- Report: a reason is required, a note is optional. Private to moderators. ----
export function ReportDialog(props: { member: Member; onCancel: () => void; onSend: (reason: ReportReason, note: string) => void }) {
  const [reason, setReason] = useState<ReportReason | "">(""); // nothing pre-selected
  const [note, setNote] = useState(""); // optional details
  return (
    <div className="veil" role="dialog" aria-modal="true">
      <form className="dialog" onSubmit={(e) => { e.preventDefault(); if (reason) props.onSend(reason, note.trim()); }}>
        <h2>Report {props.member.name}</h2>
        <p className="muted small">Only the Hush Hall moderators see this. {props.member.name} won’t be told who reported them. Harassment and safety reports are looked at within 24 hours.</p>
        <label htmlFor="reason">What happened?</label>
        <select id="reason" value={reason} onChange={(e) => setReason(e.target.value as ReportReason)}>
          <option value="" disabled>Choose a reason</option>
          {REPORT_REASONS.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
        </select>
        <label htmlFor="rnote">Anything that helps us understand (optional)</label>
        <textarea id="rnote" maxLength={500} rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="What they wrote or did, roughly when" />
        <p className="small muted">You can also block them from their desk card so you no longer see each other.</p>
        <div className="actions">
          <button type="button" className="ghost" onClick={props.onCancel}>Cancel</button>
          <button type="submit" className="sage" disabled={!reason}>Send report</button>
        </div>
      </form>
    </div>
  );
}

// ---- Sit on the floor: one line for the topic, then sit where you stand ----
export function FloorDialog(props: {
  defaultTopic: string; // last topic, offered again
  onCancel: () => void; // stay on my feet
  onSit: (topic: string) => void; // sit down cross-legged here
}) {
  const [topic, setTopic] = useState(props.defaultTopic); // what they will study
  return (
    <div className="veil" role="dialog" aria-modal="true">
      <form className="dialog" onSubmit={(e) => { e.preventDefault(); if (topic.trim()) props.onSit(topic.trim()); }}>
        <h2>Sit on the floor</h2>
        <p className="muted small">You’ll kneel on a reading cushion right where you stand. Your topic shows above you for everyone in the hall. Walk again any time to get up, or tap a free desk.</p>
        <label htmlFor="floor-topic">Today’s topic</label>
        <input id="floor-topic" type="text" autoFocus maxLength={60} placeholder="e.g. Organic chemistry: SN1 vs SN2" value={topic} onChange={(e) => setTopic(e.target.value)} />
        <div className="actions">
          <button type="button" className="ghost" onClick={props.onCancel}>Not now</button>
          <button type="submit" className="sage" disabled={!topic.trim()}>Sit here</button>
        </div>
      </form>
    </div>
  );
}

// ---- Wardrobe: a small first set of choices, all from the character's own clothes ----
export function WardrobeDialog(props: {
  look: Look; // current choices
  hasNeck: boolean; // my character wears a neck ribbon / tie
  unlocked: Set<string>; // outfit colours I may pick (earned ones included)
  streak: Streak | null; // my finished blocks and study-day runs (null while loading)
  onCancel: () => void; // close without changes
  onSave: (look: Look) => void; // keep these
}) {
  const [look, setLook] = useState<Look>(props.look); // working copy
  const pick = (patch: Partial<Look>) => setLook((l) => ({ ...l, ...patch })); // change one choice
  return (
    <div className="veil" role="dialog" aria-modal="true">
      <form className="dialog" onSubmit={(e) => { e.preventDefault(); props.onSave(look); }}>
        <h2>Wardrobe</h2>
        <p className="muted small">Small changes to your character’s own clothes. Everyone in the hall sees them.</p>
        <label htmlFor="look-top">Outfit colour</label>
        <select id="look-top" value={look.top} onChange={(e) => pick({ top: e.target.value as Look["top"] })}>
          {(Object.keys(TOP_LABELS) as Look["top"][]).map((k) => {
            const lock = !props.unlocked.has(k) ? MILESTONES.find((m) => m.top === k) : undefined; // earned colour not reached yet
            return <option key={k} value={k} disabled={!!lock}>{TOP_LABELS[k]}{lock ? ` (${lock.need.toLowerCase()})` : ""}</option>; // locked ones say how to earn them
          })}
        </select>
        {/* Quiet progress: what has been earned so far, no counters shouting */}
        {props.streak && (
          <div className="milestones small muted" aria-label="Focus milestones">
            <div>{props.streak.total} focus block{props.streak.total === 1 ? "" : "s"} finished{currentRun(props.streak) > 1 ? ` · ${currentRun(props.streak)} study days in a row` : ""}</div>
            <ul>
              {MILESTONES.map((m) => {
                const done = m.reached(props.streak!); // earned?
                return <li key={m.top} className={done ? "done" : ""}><span aria-hidden="true">{done ? "✓" : "○"}</span> {m.label}: {done ? "yours" : m.need.toLowerCase()}</li>;
              })}
            </ul>
          </div>
        )}
        {props.hasNeck && (
          <label className="toggle" style={{ marginTop: 10 }}>
            <input type="checkbox" checked={look.neck === "on"} onChange={(e) => pick({ neck: e.target.checked ? "on" : "off" })} />
            Neck ribbon / tie
          </label>
        )}
        <label className="toggle" style={{ marginTop: 10 }}>
          <input type="checkbox" checked={look.shoes === "off"} onChange={(e) => pick({ shoes: e.target.checked ? "off" : "on" })} />
          Shoes and socks off
        </label>
        <div className="actions">
          <button type="button" className="ghost" onClick={props.onCancel}>Cancel</button>
          <button type="submit" className="sage">Save</button>
        </div>
      </form>
    </div>
  );
}
