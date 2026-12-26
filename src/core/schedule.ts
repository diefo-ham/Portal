import type { Attempt, StudyData } from "./model";

/**
 * When an answered question is worth seeing again. Nothing is stored: the
 * schedule is worked out from the answers already saved, so it can be switched
 * off, on, or changed without touching anyone's data.
 *
 * A first right answer rests 1 day, a second 3 days, and each later one the
 * last rest times the question's ease (2.5 to start). A miss starts the
 * question over and lowers its ease. A right answer given before the rest is
 * over restarts the same rest instead of earning a longer one, so repeating a
 * question the same evening does not push it weeks away.
 */
export interface Schedule {
  /** Whether the latest answer was right. */
  correct: boolean;
  /** Local day number of the latest answer (see `dayNumber`). */
  day: number;
  /** Days the question rests after its latest answer; 0 after a miss. */
  interval: number;
}

const START_EASE = 2.5;
const LOWEST_EASE = 1.3;
const MISS_COST = 0.2;

/** Whole days in local time, so "tomorrow" starts at midnight, not 24 h later. */
export const dayNumber = (time: Date | string | number): number => {
  const d = new Date(time);
  return Math.round(
    Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000,
  );
};

/** One question's schedule, from its answers in any order. */
export function scheduleOf(
  attempts: readonly Pick<Attempt, "correct" | "submittedAt">[],
): Schedule | undefined {
  let ease = START_EASE;
  let streak = 0;
  let state: Schedule | undefined;
  for (const attempt of [...attempts].sort((a, b) =>
    a.submittedAt < b.submittedAt ? -1 : a.submittedAt > b.submittedAt ? 1 : 0,
  )) {
    const day = dayNumber(attempt.submittedAt);
    if (!attempt.correct) {
      ease = Math.max(LOWEST_EASE, ease - MISS_COST);
      streak = 0;
      state = { correct: false, day, interval: 0 };
      continue;
    }
    const early = !!state?.correct && day < state.day + state.interval;
    if (!early) streak += 1;
    const interval = early
      ? state!.interval
      : streak === 1
        ? 1
        : streak === 2
          ? 3
          : Math.round((state?.interval ?? 3) * ease);
    state = { correct: true, day, interval };
  }
  return state;
}

/** Every answered question's schedule, in one pass over the answers. */
export function schedules(
  data: Pick<StudyData, "attempts">,
): Map<string, Schedule> {
  const byQuestion = new Map<string, Attempt[]>();
  for (const attempt of data.attempts) {
    const list = byQuestion.get(attempt.questionId);
    if (list) list.push(attempt);
    else byQuestion.set(attempt.questionId, [attempt]);
  }
  return new Map(
    [...byQuestion].map(([id, attempts]) => [id, scheduleOf(attempts)!]),
  );
}

/** How far the mark has faded: 0 the day it was made, 1 once its rest is over. */
export const fadeOf = (schedule: Schedule, today: number): number =>
  schedule.interval <= 0
    ? 0
    : Math.min(1, Math.max(0, (today - schedule.day) / schedule.interval));

/** Right answers whose rest is over. A miss is never "due": it waits in Mistakes. */
export const isDue = (schedule: Schedule, today: number): boolean =>
  schedule.correct && today >= schedule.day + schedule.interval;

/**
 * The questions due again, the longest overdue for their rest first. Protected
 * practice-test questions are left out, as in the other Review lists.
 */
export function dueQuestionIds(
  data: StudyData,
  protectTests: boolean,
  now: Date | number = Date.now(),
): string[] {
  const today = dayNumber(now);
  const all = schedules(data);
  const overdue = (id: string) => {
    const s = all.get(id)!;
    return (today - s.day) / s.interval;
  };
  return data.questions
    .filter((q) => {
      const s = all.get(q.id);
      return (
        !!s && isDue(s, today) && !(protectTests && q.testStatus === "active")
      );
    })
    .map((q) => q.id)
    .sort((a, b) => overdue(b) - overdue(a));
}

/** A "Due again" set is never longer than this, however long the break was. */
export const DUE_SET_SIZE = 20;
