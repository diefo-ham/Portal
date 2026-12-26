import type { SheetMark } from "../../core/sheet";

/** Colours for one drawing, read from the page so every theme and tint fits. */
export type MarkColours = { ink: string; line: string; missed: string };

const LARGEST = 20;
const SMALLEST = 4;

/**
 * How far apart the bubbles sit: as large as fits in `height`, so 20 questions
 * are bubbles you can count and 1,000 become a field of dots.
 */
export function layout(count: number, width: number, height = 62) {
  for (let pitch = LARGEST; pitch >= SMALLEST; pitch--) {
    const columns = Math.max(1, Math.floor(width / pitch));
    const rows = Math.ceil(count / columns);
    if (rows * pitch <= height || pitch === SMALLEST)
      return { pitch, columns, rows };
  }
  throw new Error("unreachable");
}

/** A steady pseudo-random stream per question, so its scribble never changes. */
function hand(id: string) {
  let state = 2166136261;
  for (let i = 0; i < id.length; i++)
    state = Math.imul(state ^ id.charCodeAt(i), 16777619);
  return () => {
    state = Math.imul(state ^ (state >>> 15), 2246822519) + 0x6d2b79f5;
    return ((state >>> 0) % 1000) / 1000;
  };
}

/** Draws one bubble. `drawn` (0 to 1) is how much of a new mark is on the page. */
export function drawMark(
  c: CanvasRenderingContext2D,
  mark: SheetMark,
  x: number,
  y: number,
  pitch: number,
  colours: MarkColours,
  drawn = 1,
) {
  const r = pitch * 0.37;
  const small = pitch < 9;
  if (mark.mark === "missed") {
    // Struck through: the stroke, not the colour, is what says "missed".
    c.strokeStyle = colours.missed;
    if (!small) {
      c.lineWidth = 1.1;
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      c.stroke();
    }
    const reach = r * (small ? 1.15 : 1.3);
    c.lineWidth = small ? 1.5 : 1.8;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(x - reach, y + reach * 0.75);
    c.lineTo(
      x - reach + 2 * reach * drawn,
      y + reach * 0.75 - 1.5 * reach * drawn,
    );
    c.stroke();
    return;
  }
  c.strokeStyle = colours.line;
  c.lineWidth = small ? 0.8 : 1.1;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.stroke();
  if (mark.mark === "open") return;
  // Pencil fades with time: dark the day it is made, pale once it is due.
  c.globalAlpha = (0.92 - 0.66 * mark.fade) * (small ? drawn : 1);
  c.fillStyle = colours.ink;
  c.strokeStyle = colours.ink;
  if (small) {
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
  } else {
    const random = hand(mark.id);
    c.save();
    c.beginPath();
    c.arc(x, y, r * 0.98, 0, Math.PI * 2);
    c.clip();
    const full = c.globalAlpha;
    c.globalAlpha = full * 0.62 * drawn;
    c.fillRect(x - r, y - r, 2 * r, 2 * r);
    c.globalAlpha = full;
    c.lineWidth = pitch * 0.11;
    c.lineCap = "round";
    c.beginPath();
    const strokes = 6;
    for (let i = 0; i < strokes * drawn; i++) {
      const at = -r + ((i + 0.3 + random() * 0.4) * 2 * r) / strokes;
      c.moveTo(x - r, y + at + r * 0.55 * random());
      c.lineTo(x + r, y + at - r * (0.3 + 0.5 * random()));
    }
    c.stroke();
    c.restore();
  }
  c.globalAlpha = 1;
}
