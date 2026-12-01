// Presence contract for Hush Hall.
// The UI only talks to this interface, so the local BroadcastChannel mock
// can be swapped for Supabase Realtime (or anything else) without UI changes.

import type { DeskSpots } from "../deskKit"; // placed desk items (type only)

// What a desk is doing right now; drives the soft colour of a desk.
export type Phase = "idle" | "focus" | "break"; // idle = seated but timer not running

// One person present in a hall (real tab or local demo student).
export interface Member {
  id: string; // stable per browser tab in the mock; auth user id later
  name: string; // display name chosen in the lobby
  avatar: string; // emoji avatar for the MVP (no uploads, no photos)
  color: string; // soft desk-lamp colour behind the avatar
  seat: string | null; // desk label like "B4", null while standing in the aisle
  topic: string; // public study topic written on the desk card
  phase: Phase; // focus / break / idle
  phaseEndsAt: number | null; // epoch ms when the current phase ends, if a timer runs
  hideFromRequests: boolean; // true = nobody can send this person a join request
  isDemo?: boolean; // true for the locally simulated students in the prototype
  isAmbient?: boolean; // true for scripted ambient students (not real people; browser-only, never saved or shared)
  satDownAt?: number; // epoch ms when this real student sat down (drives the "sat down X min ago" label); companions never have one
  look?: string; // wardrobe choices (outfit colour, neck accessory, shoes); see components/three/looks.ts
  floor?: boolean; // true while this person sits on the floor to study (on foot, no desk); topic shows on their tag
  walking?: boolean; // true while this person walks around the hall on foot (no desk); live position comes from the walker store
  lastSeen: number; // epoch ms of last heartbeat, used to drop stale tabs
  weekMinutes?: number; // this IST week's focused minutes, when they chose to show them; omitted if hidden or zero
  deskKit?: DeskSpots; // desk items this person placed (spot -> item); shown on whatever desk they sit at
}

// Where a person on foot is right now: floor position, facing and pose.
// Sent often while moving, so it travels apart from Member (no React re-render per update).
export interface WalkState {
  x: number; // floor position x in metres (hall coordinates)
  z: number; // floor position z in metres
  ry: number; // facing angle around the vertical axis (0 = looking toward +z)
  pose: "walking" | "idle" | "floor"; // moving on foot, standing still, or sitting on the floor to study (seated-at-desk people have a desk instead)
  topic?: string; // only with pose "floor": what they are studying (the database filters it before others see it)
}

// A quiet "may I join your study room?" note from one desk to another.
export interface JoinRequest {
  id: string; // unique request id
  hallId: string; // hall where both people sit
  from: Pick<Member, "id" | "name" | "avatar" | "seat">; // who is asking
  toId: string; // who is being asked
  note: string; // short optional note, capped in the UI
  sentAt: number; // epoch ms
}

// The receiver's answer to a JoinRequest.
export interface JoinResponse {
  requestId: string; // which request this answers
  fromId: string; // the receiver who answered
  toId: string; // the original sender
  accepted: boolean; // true = accept, false = politely decline
  roomName?: string; // name of the small study room when accepted
  roomId?: string; // real mode: database id of the study room both people joined
}

// Result of sending a request. Reasons are deliberately vague so nobody learns
// whether they were blocked: "unavailable" covers hidden, blocked and paused.
export type SendResult = { ok: true; req: JoinRequest } | { ok: false; reason: "unavailable" | "rate_limited" | "error" }; // outcome

// Unsubscribe function returned by every listener.
export type Unsubscribe = () => void;

// The interface any realtime backend must implement. Calls that the server
// must validate (requests, answers, blocks) are async so a real backend can
// check every rule before anything happens.
export interface PresenceProvider {
  join(hallId: string, me: Member): void; // enter a hall and start announcing yourself
  update(me: Member): void; // push a change (seat, topic, phase, settings)
  leave(): void; // leave the hall and tell others
  onMembers(cb: (members: Member[]) => void): Unsubscribe; // live list of others in this hall
  sendRequest(toId: string, note: string): Promise<SendResult>; // server checks hide/block/rate limits
  respond(req: JoinRequest, accepted: boolean): Promise<JoinResponse | null>; // answer a request addressed to me
  onRequest(cb: (req: JoinRequest) => void): Unsubscribe; // requests addressed to me
  onResponse(cb: (res: JoinResponse) => void): Unsubscribe; // answers to my requests
  block(memberId: string): Promise<void>; // block someone: hide them, drop their requests, leave shared rooms
  walk(state: WalkState | null): void; // announce my position on foot (null = not walking any more)
  nod?(toId: string): Promise<boolean>; // send a silent nod to someone in this hall (true = delivered to the channel)
  onNod?(cb: (fromId: string) => void): Unsubscribe; // nods addressed to me
}
