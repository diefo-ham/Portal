import { ASSESSMENTS, isAssessment } from "../core/assessments";
import type { Assessment } from "../core/model";
import {
  readJson,
  readStorage,
  writeJson,
  writeStorage,
} from "@/src/utils/storage";
import { isHex } from "./colour";
import { DEFAULT_LOOKS, MAX_TINT, palette, type Look } from "./palette";

export type Theme = "auto" | "light" | "dark";
export type TextSize = "small" | "regular" | "large";
export type Corners = "crisp" | "soft" | "round";
export type Headings = "serif" | "sans";

/** The appearance drawer's choices. Colour belongs to a test; the rest is shared. */
export type LookPreferences = {
  looks: Partial<Record<Assessment, Look>>;
  size: TextSize;
  corners: Corners;
  headings: Headings;
};

export const DEFAULT_PREFERENCES: LookPreferences = {
  looks: {},
  size: "regular",
  corners: "soft",
  headings: "serif",
};

const themeKey = "sat-theme";
const pdfKey = "sat-pdf-original";
const lookKey = "sat-look";

export const SIZES: Record<TextSize, string> = {
  small: "92%",
  regular: "100%",
  large: "110%",
};
/** Controls, then cards. */
export const CORNERS: Record<Corners, [string, string]> = {
  crisp: ["0.3125rem", "0.375rem"],
  soft: ["0.75rem", "0.875rem"],
  round: ["1.125rem", "1.5rem"],
};

export function readTheme(): Theme {
  const value = readStorage(themeKey);
  return value === "light" || value === "dark" ? value : "auto";
}
export function readOriginalPdf() {
  return readStorage(pdfKey) === "true";
}

/** What is stored is checked piece by piece; anything odd falls back to the default. */
export function readPreferences(): LookPreferences {
  const stored = readJson(lookKey);
  if (typeof stored !== "object" || stored === null) return DEFAULT_PREFERENCES;
  const value = stored as Record<string, unknown>;
  const pick = <T extends string>(key: string, from: object, fallback: T): T =>
    typeof value[key] === "string" && Object.hasOwn(from, value[key])
      ? (value[key] as T)
      : fallback;
  const looks: LookPreferences["looks"] = {};
  const saved = (value.looks ?? {}) as Record<string, Partial<Look> | null>;
  for (const id of ASSESSMENTS) {
    const look = saved[id];
    if (look && isHex(look.accent) && Number.isFinite(look.tint))
      looks[id] = {
        accent: look.accent.toLowerCase(),
        tint: Math.min(MAX_TINT, Math.max(0, Math.round(look.tint!))),
      };
  }
  return {
    looks,
    size: pick("size", SIZES, DEFAULT_PREFERENCES.size),
    corners: pick("corners", CORNERS, DEFAULT_PREFERENCES.corners),
    headings: value.headings === "sans" ? "sans" : "serif",
  };
}

export const lookFor = (
  preferences: LookPreferences,
  assessment: Assessment,
): Look => preferences.looks[assessment] ?? DEFAULT_LOOKS[assessment];

const paletteNames = Object.keys(palette(DEFAULT_LOOKS.SAT, false));

export function applyAppearance(
  theme = readTheme(),
  originalPdf = readOriginalPdf(),
  preferences = readPreferences(),
) {
  const root = document.documentElement;
  const dark =
    theme === "dark" ||
    (theme === "auto" && matchMedia("(prefers-color-scheme: dark)").matches);
  root.dataset.theme = dark ? "dark" : "light";
  root.dataset.pdfAppearance = originalPdf ? "original" : "adapted";
  const current = root.dataset.assessment;
  const assessment = isAssessment(current) ? current : "SAT";
  // The stylesheet already has each test's default colours.
  const own = preferences.looks[assessment];
  const colours = own && palette(own, dark);
  for (const name of paletteNames)
    if (colours) root.style.setProperty(name, colours[name]);
    else root.style.removeProperty(name);
  const set = (name: string, value: string | undefined) =>
    value === undefined
      ? root.style.removeProperty(name)
      : root.style.setProperty(name, value);
  const corners =
    preferences.corners === "soft" ? undefined : CORNERS[preferences.corners];
  set("--radius", corners?.[0]);
  set("--radius-lg", corners?.[1]);
  set(
    "--font-heading",
    preferences.headings === "sans" ? "var(--font-ui)" : undefined,
  );
  set(
    "font-size",
    preferences.size === "regular" ? undefined : SIZES[preferences.size],
  );
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute(
      "content",
      palette(lookFor(preferences, assessment), dark)["--bg"],
    );
}

/** Saves and applies. If storage is unavailable, it still works for this tab. */
export function saveAppearance(
  theme: Theme,
  originalPdf: boolean,
  preferences: LookPreferences,
) {
  const themeChanged = readTheme() !== theme;
  writeStorage(themeKey, theme);
  writeStorage(pdfKey, String(originalPdf));
  writeJson(lookKey, preferences);
  const apply = () => applyAppearance(theme, originalPdf, preferences);
  // Where the browser can, the old theme cross-fades into the new one. A colour
  // being dragged follows the pointer instead.
  const doc = document as Document & {
    startViewTransition?: (update: () => void) => unknown;
  };
  if (
    themeChanged &&
    typeof doc.startViewTransition === "function" &&
    !matchMedia("(prefers-reduced-motion: reduce)").matches
  )
    doc.startViewTransition(apply);
  else apply();
}
