"use client"; // remembers a pasted URL in this browser

// A small collapsible music player for the desk. Paste an official Spotify
// playlist, album or track link, or a YouTube video, Shorts or playlist link;
// it plays in that service's own embed. No sign-in. Nothing starts by itself:
// the person presses play inside the embed.

import { useMemo, useState } from "react"; // local state
import { loadSpotifyUrl, saveSpotifyUrl, spotifyEmbedSrc } from "@/lib/spotify"; // parse + remember Spotify links
import { loadYouTubeUrl, saveYouTubeUrl, youtubeEmbedSrc } from "@/lib/youtube"; // parse + remember YouTube links

export function SpotifyPlayer() {
  const [open, setOpen] = useState(false); // collapsed by default
  const [savedSpotify, setSavedSpotify] = useState(loadSpotifyUrl); // last pasted Spotify link
  const [savedYouTube, setSavedYouTube] = useState(loadYouTubeUrl); // last pasted YouTube link
  const [draft, setDraft] = useState(() => loadYouTubeUrl() || loadSpotifyUrl()); // the input while editing (YouTube if both were saved)
  const spotify = useMemo(() => spotifyEmbedSrc(savedSpotify), [savedSpotify]); // official Spotify embed, or null
  const youtube = useMemo(() => youtubeEmbedSrc(savedYouTube), [savedYouTube]); // privacy-friendly YouTube embed, or null
  const hasLink = Boolean(spotify || youtube); // something saved to play
  const draftOk = !draft.trim() || Boolean(spotifyEmbedSrc(draft) || youtubeEmbedSrc(draft)); // empty, or a link we recognise

  const apply = () => { // remember and show
    const next = draft.trim(); // what they pasted
    if (youtubeEmbedSrc(next)) { // a YouTube link replaces whatever was saved before
      setSavedYouTube(next); saveYouTubeUrl(next); // keep the YouTube link in this browser
      setSavedSpotify(""); saveSpotifyUrl(""); // one player at a time
    } else if (spotifyEmbedSrc(next)) { // a Spotify link replaces whatever was saved before
      setSavedSpotify(next); saveSpotifyUrl(next); // keep the Spotify link in this browser
      setSavedYouTube(""); saveYouTubeUrl(""); // one player at a time
    } else if (!next) { // empty input: forget everything
      clear(); return; // done
    }
    if (next) setOpen(true); // open the player once a link is set (an unrecognised link shows the hint instead)
  };
  const clear = () => { // forget both links
    setDraft(""); // empty input
    setSavedSpotify(""); saveSpotifyUrl(""); // forget Spotify
    setSavedYouTube(""); saveYouTubeUrl(""); // forget YouTube
  };

  return (
    <div className="spotify-desk">
      <button type="button" className="ghost small" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        {open ? "Hide music" : hasLink ? "Music" : "Add music"}
      </button>
      {open && (
        <div className="spotify-body">
          <label htmlFor="spotify-url" className="small muted">Spotify or YouTube link (playlist, album, track, video or Shorts)</label>
          <div className="row" style={{ gap: 6, flexWrap: "wrap" }}>
            <input id="spotify-url" type="url" placeholder="https://open.spotify.com/playlist/… or https://youtu.be/…" value={draft} onChange={(e) => setDraft(e.target.value)} style={{ flex: 1, minWidth: 160 }} />
            <button type="button" className="sage small" onClick={apply}>Use link</button>
            {hasLink && <button type="button" className="ghost small" onClick={clear}>Clear</button>}
          </div>
          {!draftOk && <p className="small muted">Use a link from open.spotify.com or YouTube (a video, Shorts or playlist).</p>}
          {youtube ? (
            <iframe
              title="YouTube player"
              src={youtube}
              width="100%"
              allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
              referrerPolicy="strict-origin-when-cross-origin"
              loading="lazy"
              className="youtube-embed"
            />
          ) : spotify && (
            <iframe
              title="Spotify player"
              src={spotify}
              width="100%"
              height="80"
              allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
              loading="lazy"
              style={{ border: 0, borderRadius: 8, marginTop: 8, display: "block" }}
            />
          )}
        </div>
      )}
    </div>
  );
}
