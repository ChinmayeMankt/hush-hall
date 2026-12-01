// Draw a shareable "focus receipt" as a 1080x1350 (4:5) PNG with the plain
// Canvas 2D API: no libraries, no network, system fonts only. Warm dark
// library palette, one lamp glow, and a small hush-hall.vercel.app line.

// What the card shows.
export interface ReceiptInfo {
  minutes: number; // focused minutes in this block
  topic: string; // what they studied
  hallName: string; // e.g. "Main Reading Hall"
  nods: number; // silent nods sent + received this sitting
  date: Date; // when the block finished
}

const W = 1080, H = 1350; // Instagram portrait size (4:5)
const SERIF = 'Georgia, "Times New Roman", serif'; // system serif, same feel as the app headings
const SANS = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'; // system sans for small text

// Break text into lines that fit maxWidth, at most maxLines (the last one gets an ellipsis if cut).
function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number): string[] {
  const words = text.split(/\s+/).filter(Boolean); // words
  const lines: string[] = []; // result
  let line = ""; // line being built
  for (const w of words) {
    const test = line ? `${line} ${w}` : w; // try adding the next word
    if (ctx.measureText(test).width <= maxWidth) { line = test; continue; } // still fits
    if (line) lines.push(line); // close the current line
    line = w; // start the next one
    if (lines.length === maxLines) break; // enough lines
  }
  if (lines.length < maxLines && line) lines.push(line); // last partial line
  if (lines.length === maxLines && words.join(" ") !== lines.join(" ")) { // text was cut: add an ellipsis to the last line
    let last = lines[maxLines - 1]; // last line
    while (last && ctx.measureText(`${last}…`).width > maxWidth) last = last.slice(0, -1); // trim until it fits
    lines[maxLines - 1] = `${last.trimEnd()}…`; // mark the cut
  }
  return lines; // lines to draw
}

// Paint the whole card onto a canvas (created here) and return it.
export function drawReceipt(info: ReceiptInfo): HTMLCanvasElement {
  const c = document.createElement("canvas"); // off-screen canvas
  c.width = W; c.height = H; // exact export size
  const ctx = c.getContext("2d")!; // 2D drawing
  // Background: deep warm brown, a little lighter at the top like lamplight on wood.
  const bg = ctx.createLinearGradient(0, 0, 0, H); // top to bottom
  bg.addColorStop(0, "#3a2b20"); // warm top
  bg.addColorStop(1, "#1c150f"); // dark bottom
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H); // fill
  // One soft lamp glow behind the numbers.
  const glow = ctx.createRadialGradient(W / 2, 360, 20, W / 2, 360, 560); // centred glow
  glow.addColorStop(0, "rgba(233, 196, 120, 0.42)"); // amber centre
  glow.addColorStop(1, "rgba(233, 196, 120, 0)"); // fades out
  ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H); // paint
  // Thin paper-coloured frame.
  ctx.strokeStyle = "rgba(246, 239, 226, 0.28)"; ctx.lineWidth = 3; // faint line
  ctx.strokeRect(48, 48, W - 96, H - 96); // inset frame
  // A small desk lamp: shade, stem and base.
  ctx.fillStyle = "#d9a441"; // amber shade
  ctx.beginPath(); ctx.moveTo(W / 2 - 70, 230); ctx.lineTo(W / 2 + 70, 230); ctx.lineTo(W / 2 + 40, 175); ctx.lineTo(W / 2 - 40, 175); ctx.closePath(); ctx.fill(); // shade
  ctx.fillStyle = "#7a4f2f"; ctx.fillRect(W / 2 - 4, 230, 8, 70); ctx.fillRect(W / 2 - 50, 296, 100, 12); // stem and base
  // Header: brand name, spaced out.
  ctx.textAlign = "center"; ctx.fillStyle = "#f6efe2"; // centred cream text
  ctx.font = `600 34px ${SANS}`; // small caps feel
  ctx.fillText("H U S H   H A L L", W / 2, 130); // brand
  // Big number: minutes focused.
  ctx.font = `bold 200px ${SERIF}`; ctx.fillStyle = "#fbf3e3"; // large serif
  ctx.fillText(String(Math.max(0, Math.round(info.minutes))), W / 2, 540); // e.g. 25
  ctx.font = `40px ${SERIF}`; ctx.fillStyle = "#e9d8a6"; // caption
  ctx.fillText("minutes of quiet focus", W / 2, 610); // caption
  // Topic, wrapped onto up to three lines.
  ctx.font = `italic 50px ${SERIF}`; ctx.fillStyle = "#f6efe2"; // topic style
  const lines = wrap(ctx, info.topic || "Quiet study", W - 240, 3); // fit inside the frame
  lines.forEach((l, i) => ctx.fillText(l, W / 2, 740 + i * 66)); // draw each line
  // Details: hall, nods, date.
  const y = 740 + lines.length * 66 + 70; // below the topic
  ctx.font = `34px ${SANS}`; ctx.fillStyle = "#cdbb9c"; // muted details
  ctx.fillText(info.hallName, W / 2, y); // hall name
  ctx.fillText(`${info.nods} silent nod${info.nods === 1 ? "" : "s"} exchanged`, W / 2, y + 52); // nods
  ctx.fillText(new Intl.DateTimeFormat(undefined, { weekday: "short", day: "numeric", month: "short", year: "numeric" }).format(info.date), W / 2, y + 104); // date in the visitor's zone
  // Footer: the address, small and quiet.
  ctx.font = `30px ${SANS}`; ctx.fillStyle = "rgba(246, 239, 226, 0.6)"; // subtle
  ctx.fillText("hush-hall.vercel.app", W / 2, H - 96); // branding
  return c; // ready to export
}

// Draw the card and download it as a PNG file.
export function downloadReceipt(info: ReceiptInfo) {
  const c = drawReceipt(info); // paint
  c.toBlob((blob) => { // PNG bytes
    if (!blob) return; // browser couldn't encode (very rare)
    const url = URL.createObjectURL(blob); // temporary link
    const a = document.createElement("a"); // invisible download link
    a.href = url; a.download = `hush-hall-focus-${info.date.toISOString().slice(0, 10)}.png`; // file name with the date
    document.body.appendChild(a); a.click(); a.remove(); // trigger the download
    window.setTimeout(() => URL.revokeObjectURL(url), 2000); // free the memory shortly after
  }, "image/png");
}
