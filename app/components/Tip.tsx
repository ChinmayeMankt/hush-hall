"use client"; // hover and keyboard focus in the browser

// A short, calm tooltip that shows on mouse hover and on keyboard focus.
// The trigger keeps its normal look; the tip text is also given to screen
// readers through aria-describedby, so nothing depends on hovering.

import { useId } from "react"; // a stable id to link the trigger and the tip

export function Tip({ text, children }: { text: string; children: React.ReactNode }) {
  const id = useId(); // unique per tooltip
  return (
    <span className="tip" tabIndex={0} aria-describedby={id}>
      {children}
      {/* The bubble: hidden until hover or focus (see .tip in globals.css) */}
      <span role="tooltip" id={id} className="tip-bubble">{text}</span>
    </span>
  );
}
