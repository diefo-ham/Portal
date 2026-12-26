import { useState } from "react";
import { ASSESSMENTS } from "../core/assessments";
import { parseExamDate } from "../core/examDate";
import type { Assessment } from "../core/model";
import { readJson, writeJson } from "@/src/utils/storage";

const KEY = "sat-exam-dates";
type ExamDates = Partial<Record<Assessment, string>>;

const read = (): ExamDates => {
  const stored = readJson(KEY);
  if (typeof stored !== "object" || stored === null) return {};
  const dates: ExamDates = {};
  for (const id of ASSESSMENTS) {
    const date = parseExamDate((stored as Record<string, unknown>)[id]);
    if (date) dates[id] = date;
  }
  return dates;
};

/** Each test's exam date, kept in this browser. */
export function useExamDates() {
  const [dates, setDates] = useState(read);
  const set = (assessment: Assessment, date: string | undefined) => {
    const next = { ...dates };
    if (date) next[assessment] = date;
    else delete next[assessment];
    setDates(next);
    writeJson(KEY, next);
  };
  return [dates, set] as const;
}
