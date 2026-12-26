import { describe, expect, it } from "vitest";
import { emptyData, type Attempt, type Question } from "../src/core/model";
import { daysUntil, parseExamDate } from "../src/core/examDate";
import {
  dayNumber,
  dueQuestionIds,
  fadeOf,
  isDue,
  scheduleOf,
} from "../src/core/schedule";
import { answerSheet } from "../src/core/sheet";
import { weakestSkills } from "../src/core/review";

const at = (day: number, hour = 12) => new Date(2026, 0, day, hour);
let made = 0;
const answer = (questionId: string, day: number, correct = true): Attempt => ({
  id: `a${made++}`,
  questionId,
  assessment: "SAT",
  answer: "A",
  correct,
  durationMs: 1000,
  submittedAt: at(day).toISOString(),
});
const question = (id: string, more: Partial<Question> = {}): Question =>
  ({
    id,
    assessment: "SAT",
    section: "math",
    domain: "Algebra",
    skill: "Linear functions",
    prompt: id,
    choices: [],
    testStatus: "inactive",
    ...more,
  }) as Question;
const today = (day: number) => dayNumber(at(day));

describe("the spacing of right answers", () => {
  it("rests 1 day, then 3, then longer each time", () => {
    const first = scheduleOf([answer("q", 1)])!;
    expect(first.interval).toBe(1);
    expect(isDue(first, today(1))).toBe(false);
    expect(isDue(first, today(2))).toBe(true);
    expect(scheduleOf([answer("q", 1), answer("q", 2)])!.interval).toBe(3);
    expect(
      scheduleOf([answer("q", 1), answer("q", 2), answer("q", 5)])!.interval,
    ).toBe(8);
  });

  it("starts over after a miss, and lengthens more slowly from then on", () => {
    const missed = [answer("q", 1), answer("q", 2), answer("q", 5, false)];
    const s = scheduleOf(missed)!;
    expect(s).toMatchObject({ correct: false, interval: 0 });
    // A miss belongs to Mistakes, never to Due again.
    expect(isDue(s, today(30))).toBe(false);
    const again = [...missed, answer("q", 6), answer("q", 7), answer("q", 10)];
    expect(scheduleOf(again.slice(0, 4))!.interval).toBe(1);
    expect(scheduleOf(again)!.interval).toBe(7);
  });

  it("does not reward answering again before the rest is over", () => {
    const s = scheduleOf([answer("q", 1), answer("q", 1), answer("q", 1)])!;
    expect(s.interval).toBe(1);
  });

  it("reads answers in time order, whatever order they are stored in", () => {
    const list = [answer("q", 5, false), answer("q", 1)];
    expect(scheduleOf(list)!.correct).toBe(false);
  });

  it("counts calendar days, not 24-hour spans", () => {
    const late = { ...answer("q", 1), submittedAt: at(1, 23).toISOString() };
    expect(isDue(scheduleOf([late])!, dayNumber(at(2, 1)))).toBe(true);
  });

  it("fades from fresh to due", () => {
    const s = { correct: true, day: today(1), interval: 4 };
    expect(fadeOf(s, today(1))).toBe(0);
    expect(fadeOf(s, today(3))).toBe(0.5);
    expect(fadeOf(s, today(40))).toBe(1);
  });
});

describe("due questions and the answer sheet", () => {
  const data = {
    ...emptyData(),
    questions: [
      question("a"),
      question("b"),
      question("c", { domain: "Advanced Math" }),
      question("hidden", { testStatus: "active" }),
      question("open", { section: "reading-writing", domain: "" }),
    ],
    attempts: [
      answer("a", 1),
      answer("b", 8),
      answer("c", 9, false),
      answer("hidden", 1),
      answer("gone", 9),
    ],
  };

  it("lists the longest overdue first and leaves protected questions out", () => {
    expect(dueQuestionIds(data, true, at(10))).toEqual(["a", "b"]);
    expect(dueQuestionIds(data, false, at(10)).sort()).toEqual([
      "a",
      "b",
      "hidden",
    ]);
  });

  it("draws one mark per question shown, and never a protected one", () => {
    const sheet = answerSheet(data, "SAT", true, at(9));
    expect(sheet).toMatchObject({ total: 4, answered: 3, hidden: 1 });
    const marks = sheet.sections
      .flatMap((part) => part.rows)
      .flatMap((row) => row.marks);
    expect(marks.map((mark) => mark.id).sort()).toEqual([
      "a",
      "b",
      "c",
      "open",
    ]);
    expect(marks.find((m) => m.id === "c")).toMatchObject({
      mark: "missed",
      fade: 0,
      today: true,
    });
    expect(marks.find((m) => m.id === "a")).toMatchObject({
      mark: "right",
      fade: 1,
      today: false,
    });
    expect(marks.find((m) => m.id === "open")!.mark).toBe("open");
  });

  it("marks the row of the latest answer that is still in the bank", () => {
    const sheet = answerSheet(data, "SAT", true, at(9));
    const row = sheet.sections
      .flatMap((part) => part.rows)
      .find((r) => r.key === sheet.lastRow);
    expect(row?.label).toBe("Advanced Math");
  });

  it("changes nothing in the saved data", () => {
    const before = JSON.stringify(data);
    answerSheet(data, "SAT", false, at(9));
    dueQuestionIds(data, false, at(9));
    expect(JSON.stringify(data)).toBe(before);
  });

  it("names the skills missed most, three at most", () => {
    const questions = ["w", "w", "x", "y", "z"].map((skill, i) =>
      question(`${skill}${i}`, { skill }),
    );
    const weakest = weakestSkills(
      { ...emptyData(), questions },
      questions.map((q) => q.id),
    );
    expect(weakest).toHaveLength(3);
    expect(weakest[0].ids).toEqual(["w0", "w1"]);
  });
});

describe("the exam date", () => {
  it("accepts a real calendar date and nothing else", () => {
    expect(parseExamDate("2026-03-14")).toBe("2026-03-14");
    for (const bad of ["2026-02-30", "14/03/2026", "", null, 5, "0020-01-01"])
      expect(parseExamDate(bad)).toBeUndefined();
  });

  it("counts calendar days", () => {
    expect(daysUntil("2026-01-11", at(10, 23))).toBe(1);
    expect(daysUntil("2026-01-10", at(10, 1))).toBe(0);
    expect(daysUntil("2026-01-09", at(10))).toBe(-1);
  });
});
