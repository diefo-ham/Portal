import { useEffect, useState } from "react";
import type { Assessment } from "../core/model";
import {
  applyAppearance,
  DEFAULT_PREFERENCES,
  readOriginalPdf,
  readPreferences,
  readTheme,
  saveAppearance,
  type LookPreferences,
  type Theme,
} from "./appearance";
import type { Look } from "./palette";

/** The appearance choices, saved and applied as they change. */
export function useAppearance(assessment: Assessment) {
  const [theme, setTheme] = useState<Theme>(readTheme);
  const [originalPdf, setOriginalPdf] = useState(readOriginalPdf);
  const [preferences, setPreferences] =
    useState<LookPreferences>(readPreferences);
  // Each test keeps its own colour (tokens.scss, or the person's choice). This
  // only applies: writing here would put this tab's choices over ones just made
  // in another tab.
  useEffect(() => {
    document.documentElement.dataset.assessment = assessment;
    applyAppearance(theme, originalPdf, preferences);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assessment]);
  useEffect(() => {
    saveAppearance(theme, originalPdf, preferences);
    const system = matchMedia("(prefers-color-scheme: dark)");
    const update = () => applyAppearance(theme, originalPdf, preferences);
    system.addEventListener("change", update);
    return () => system.removeEventListener("change", update);
  }, [theme, originalPdf, preferences]);
  return {
    theme,
    setTheme,
    originalPdf,
    setOriginalPdf,
    preferences,
    change: (next: Partial<Omit<LookPreferences, "looks">>) =>
      setPreferences((current) => ({ ...current, ...next })),
    /** Colour for the current test only. */
    setLook: (look: Look) =>
      setPreferences((current) => ({
        ...current,
        looks: { ...current.looks, [assessment]: look },
      })),
    /** Everything in the drawer, and this test's colour, back to the default. */
    reset: () => {
      setTheme("auto");
      setPreferences((current) => {
        const looks = { ...current.looks };
        delete looks[assessment];
        return { ...DEFAULT_PREFERENCES, looks };
      });
    },
  };
}

export type Appearance = ReturnType<typeof useAppearance>;
