// Paste a YouTube video, Shorts or playlist link and turn it into the privacy-friendly
// youtube-nocookie.com embed. The URL is kept in this browser only (no account, no keys).

const LOCAL_KEY = "hh.youtubeUrl"; // where the pasted YouTube URL is remembered
const HOSTS = new Set(["youtube.com", "m.youtube.com", "music.youtube.com", "youtube-nocookie.com", "youtu.be"]); // official hosts only (www. is dropped first)
const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/; // a YouTube video id is exactly 11 of these characters
const LIST_ID = /^[A-Za-z0-9_-]{2,80}$/; // playlist ids are letters, digits, - and _ (PL…, RD…, UU…, OLAK5uy_…, WL, LL)
const EMBED = "https://www.youtube-nocookie.com/embed/"; // privacy-enhanced embed host

// Read the last pasted YouTube URL (empty if none).
export function loadYouTubeUrl(): string {
  if (typeof localStorage === "undefined") return ""; // server render
  return localStorage.getItem(LOCAL_KEY) ?? ""; // as typed
}

// Remember a pasted YouTube URL (or clear it with an empty string).
export function saveYouTubeUrl(url: string) {
  if (typeof localStorage === "undefined") return; // server
  const s = url.trim(); // ignore surrounding spaces
  if (s) localStorage.setItem(LOCAL_KEY, s); // keep what they pasted
  else localStorage.removeItem(LOCAL_KEY); // cleared
}

// Privacy-friendly embed src for a pasted YouTube link, or null if it isn't a real YouTube video/playlist link.
// The result is always built from validated ids, so the pasted text never becomes the iframe src.
export function youtubeEmbedSrc(raw: string): string | null {
  const s = raw.trim(); // ignore spaces
  if (!s) return null; // nothing pasted
  let u: URL; // parsed URL
  try {
    u = new URL(s); // throws if not an absolute URL
  } catch {
    return null; // not a URL
  }
  if (u.protocol !== "http:" && u.protocol !== "https:") return null; // no other schemes (javascript:, data:, …)
  if (u.username || u.password) return null; // no credentials in the link
  const host = u.hostname.toLowerCase().replace(/^www\./, ""); // drop www, case-insensitive
  if (!HOSTS.has(host)) return null; // official YouTube hosts only
  const parts = u.pathname.split("/").filter(Boolean); // path segments
  const listRaw = u.searchParams.get("list"); // playlist id, if any
  if (listRaw !== null && !LIST_ID.test(listRaw)) return null; // a broken playlist id rejects the link
  const list = listRaw; // valid playlist id or null
  let video: string | null = null; // video id, if the link names one

  if (host === "youtu.be") { // short share links: youtu.be/VIDEO_ID
    if (parts.length !== 1) return null; // exactly one segment
    video = parts[0]; // the video id
  } else if (parts.length === 1 && parts[0] === "watch") { // youtube.com/watch?v=VIDEO_ID (with or without list=)
    video = u.searchParams.get("v"); // the video id from the query
    if (video === null && list) return `${EMBED}videoseries?list=${list}`; // watch?list=… without v: play the playlist
  } else if (parts.length === 1 && parts[0] === "playlist") { // youtube.com/playlist?list=PLAYLIST_ID
    if (!list) return null; // a playlist link needs a list id
    return `${EMBED}videoseries?list=${list}`; // playlist player
  } else if (parts.length === 2 && (parts[0] === "shorts" || parts[0] === "embed" || parts[0] === "live" || parts[0] === "v")) { // /shorts/ID, /embed/ID, /live/ID
    if (parts[0] === "embed" && parts[1] === "videoseries") { // pasted playlist embed
      if (!list) return null; // needs a list id
      return `${EMBED}videoseries?list=${list}`; // playlist player
    }
    video = parts[1]; // the video id
  } else {
    return null; // any other YouTube page (channel, search, home) is not a video
  }

  if (!video || !VIDEO_ID.test(video)) return null; // the video id must have the exact shape
  return list ? `${EMBED}${video}?list=${list}` : `${EMBED}${video}`; // video player (inside its playlist when given)
}
