import { useSyncExternalStore } from "react";

/** The same phones the turn-sideways tip is for: narrow, upright, touch. */
const QUERY =
  "(max-width: 43.75rem) and (orientation: portrait) and (pointer: coarse)";

const list = () =>
  typeof matchMedia === "function" ? matchMedia(QUERY) : undefined;

const subscribe = (changed: () => void) => {
  const media = list();
  media?.addEventListener?.("change", changed);
  return () => media?.removeEventListener?.("change", changed);
};

/** Whether a question's page image would be too small to read at full width. */
export const usePhoneReading = () =>
  useSyncExternalStore(subscribe, () => list()?.matches ?? false);
