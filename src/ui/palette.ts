import type { Assessment } from "../core/model";
import { chromaOf, contrast, hueOf, mix, oklch, readableOn } from "./colour";

/**
 * Every tinted colour on the page comes from one accent and one tint strength.
 * `tokens.scss` holds this recipe's result for the three default accents, so a
 * page nobody has customised needs no script to look right; a test keeps the
 * two the same.
 */
export type Look = { accent: string; tint: number };

export const DEFAULT_LOOKS: Record<Assessment, Look> = {
  SAT: { accent: "#1e5a38", tint: 8 },
  PAA: { accent: "#255079", tint: 8 },
  TSI: { accent: "#613d6a", tint: 8 },
};

export const PRESETS: readonly (Look & { name: string })[] = [
  { name: "Sage", accent: "#1e5a38", tint: 8 },
  { name: "Harbor", accent: "#24597a", tint: 10 },
  { name: "Clay", accent: "#a14d2a", tint: 9 },
  { name: "Plum", accent: "#5d3f86", tint: 10 },
  { name: "Rose", accent: "#9c3558", tint: 9 },
  { name: "Ink", accent: "#34383c", tint: 2 },
];

export const MAX_TINT = 24;

export function palette(
  { accent, tint }: Look,
  dark: boolean,
): Record<string, string> {
  const t = tint / 100;
  const hue = hueOf(accent);
  const chroma = chromaOf(accent);
  // The wash is the accent's hue at a middle lightness, a little stronger, so a
  // deep green and a deep plum both read as a colour and not as grey.
  const dye = oklch(0.5, Math.min(0.13, chroma * 1.5), hue);
  const wash = (share: number, base: string) => mix(dye, share, base);
  if (dark) {
    const bg = wash(t * 0.8, "#111312");
    const paper = wash(t * 0.5, "#1c1f1d");
    const surface = wash(t * 0.9, "#171a18");
    const hover = wash(t * 1.1, "#282c29");
    const selected = wash(0.2 + t, "#282c29");
    const grounds = [bg, paper, surface, hover, selected];
    const tone = readableOn(
      oklch(0.8, Math.min(0.09, chroma * 1.05), hue),
      grounds,
      4.6,
      "#ffffff",
    );
    return {
      "--bg": bg,
      "--bg-deep": wash(t * 1.5, "#111312"),
      "--paper": paper,
      "--surface": surface,
      "--surface-hover": hover,
      "--surface-selected": selected,
      "--ink": "#eae8df",
      "--muted": readableOn(wash(0.06, "#a9afaa"), grounds, 4.6, "#ffffff"),
      "--line": wash(t * 0.9, "#383d39"),
      "--line-strong": wash(0.1, "#606862"),
      "--control-border": readableOn(
        wash(0.12, "#7d857f"),
        [bg, paper],
        3.1,
        "#ffffff",
      ),
      "--accent": tone,
      "--accent-hover": mix("#ffffff", 0.3, tone),
      "--on-accent": "#0d1410",
      "--focus": tone,
      "--outcome-unanswered": wash(t * 0.9, "#4a504b"),
    };
  }
  const bg = wash(t, "#f3f4f1");
  const deep = wash(t * 2 + 0.03, "#f3f4f1");
  const paper = wash(t * 0.18, "#fdfcf9");
  const surface = wash(t * 1.3, "#ebede8");
  const hover = wash(t * 1.6, "#e1e4de");
  const selected = wash(0.1 + t, "#eef0eb");
  const grounds = [bg, deep, paper, surface, hover, selected];
  const tone = readableOn(accent, grounds, 4.6, "#000000");
  return {
    "--bg": bg,
    "--bg-deep": deep,
    "--paper": paper,
    "--surface": surface,
    "--surface-hover": hover,
    "--surface-selected": selected,
    "--ink": wash(0.12, "#191d1a"),
    "--muted": readableOn(wash(0.12, "#59605b"), grounds, 4.6, "#000000"),
    "--line": wash(t * 0.9, "#d6d9d3"),
    "--line-strong": wash(0.12, "#a4aaa4"),
    "--control-border": readableOn(
      wash(0.12, "#7c837d"),
      [bg, paper],
      3.1,
      "#000000",
    ),
    "--accent": tone,
    "--accent-hover": mix("#000000", 0.22, tone),
    "--on-accent": contrast("#fcfaf3", tone) >= 4.5 ? "#fcfaf3" : "#ffffff",
    "--focus": tone,
    "--outcome-unanswered": wash(t * 0.9, "#d6d9d3"),
  };
}
