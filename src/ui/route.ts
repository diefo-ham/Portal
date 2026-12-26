import { isAssessment } from "../core/assessments";
import type { Assessment } from "../core/model";
import { readStorage } from "@/src/utils/storage";

/** Which test the person last used; a fresh browser starts on the SAT. */
export const LAST_KEY = "sat-last-assessment";

/** Hash routes work on any static host; no server rewrite is needed. */
export const routeOf = (): Assessment | undefined => {
  const hash = location.hash.toLowerCase();
  return hash.startsWith("#/paa")
    ? "PAA"
    : hash.startsWith("#/tsi")
      ? "TSI"
      : hash.startsWith("#/sat")
        ? "SAT"
        : undefined;
};

export const lastChoice = (): Assessment | undefined => {
  const last = readStorage(LAST_KEY);
  return isAssessment(last) ? last : undefined;
};

/** The test the app opens on: the address, then the last one used, then the SAT. */
export const openingAssessment = (): Assessment =>
  routeOf() ?? lastChoice() ?? "SAT";
