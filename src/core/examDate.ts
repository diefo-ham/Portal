import { dayNumber } from "./schedule";

/** A calendar date as a date input writes it: YYYY-MM-DD, with no time zone. */
export function parseExamDate(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return undefined;
  const [year, month, day] = match.slice(1).map(Number);
  const date = new Date(year, month - 1, day);
  return year >= 2000 && date.getMonth() === month - 1 && date.getDate() === day
    ? value
    : undefined;
}

/** The date at local midnight; `new Date("YYYY-MM-DD")` would read it as UTC. */
export const examDay = (value: string): Date => {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
};

/** Days from today to the exam: 0 on the day, negative once it has passed. */
export const daysUntil = (
  value: string,
  now: Date | number = Date.now(),
): number => dayNumber(examDay(value)) - dayNumber(now);
