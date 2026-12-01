"use client"; // reads and writes localStorage

// One dismissible line for first-time visitors. Once closed it stays closed on
// this browser (localStorage), so returning students never see it again.

import { useEffect, useState } from "react"; // show/hide state

const KEY = "hh.welcomeDismissed"; // localStorage key: "1" once dismissed

export function WelcomeBanner() {
  const [show, setShow] = useState(false); // hidden until we know it wasn't dismissed (no flash on reload)
  useEffect(() => {
    try { setShow(localStorage.getItem(KEY) !== "1"); } catch { setShow(true); } // storage blocked: show it this visit
  }, []);
  if (!show) return null; // dismissed before, or not checked yet
  const close = () => {
    setShow(false); // hide now
    try { localStorage.setItem(KEY, "1"); } catch { /* storage blocked: hidden for this visit only */ }
  };
  return (
    <div className="welcome-banner" role="note">
      <span>Pick any desk, start a quiet focus block, and send a silent nod when you finish.</span>
      <button type="button" className="ghost small" onClick={close} aria-label="Dismiss welcome message">Got it</button>
    </div>
  );
}
