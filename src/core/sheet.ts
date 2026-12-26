import { assessmentInfo } from "./assessments";
import type { Assessment, Section, StudyData } from "./model";
import { dayNumber, fadeOf, isDue, schedules } from "./schedule";
import { domainKey, metadataKey, taxonomyOptions } from "./taxonomy";

/**
 * The question bank as one answer sheet: a bubble for every question, in the
 * bank's own order, grouped by part and domain. The screen only draws it.
 */
export type Mark = "open" | "right" | "missed";

export interface SheetMark {
  id: string;
  mark: Mark;
  /** 0 a fresh mark, 1 one whose rest is over; always 0 unless `right`. */
  fade: number;
  /** Answered today, so the screen can draw it in as you arrive. */
  today: boolean;
}

export interface SheetRow {
  /** The domain filter's own key, so picking a row is picking that domain. */
  key: string;
  section: Section;
  /** Empty when the questions name no domain. */
  label: string;
  marks: SheetMark[];
  answered: number;
  due: number;
}

export interface AnswerSheet {
  sections: { section: Section; label: string; rows: SheetRow[] }[];
  answered: number;
  total: number;
  /** Protected practice-test questions, counted but never drawn. */
  hidden: number;
  /** The row of the latest answer: where the pencil was put down. */
  lastRow?: string;
}

export function answerSheet(
  data: StudyData,
  assessment: Assessment,
  protectTests: boolean,
  now: Date | number = Date.now(),
): AnswerSheet {
  const info = assessmentInfo(assessment);
  const today = dayNumber(now);
  const all = schedules(data);
  const shown = data.questions.filter(
    (q) => !(protectTests && q.testStatus === "active"),
  );
  const labels = new Map(
    taxonomyOptions(shown, "domain").map((o) => [o.value, o.label]),
  );
  const rows = new Map<string, SheetRow>();
  const rowOf = new Map<string, string>();
  for (const q of shown) {
    const key = domainKey(q);
    rowOf.set(q.id, key);
    let row = rows.get(key);
    if (!row) {
      row = {
        key,
        section: q.section,
        label: labels.get(key) ?? "",
        marks: [],
        answered: 0,
        due: 0,
      };
      rows.set(key, row);
    }
    const s = all.get(q.id);
    row.marks.push({
      id: q.id,
      mark: !s ? "open" : s.correct ? "right" : "missed",
      fade: s?.correct ? fadeOf(s, today) : 0,
      today: s?.day === today,
    });
    if (s) row.answered += 1;
    if (s && isDue(s, today)) row.due += 1;
  }
  const order = (row: SheetRow) => {
    const at = (info.domains[row.section] ?? []).findIndex(
      (name) => metadataKey(name) === metadataKey(row.label),
    );
    return at < 0 ? Number.MAX_SAFE_INTEGER : at;
  };
  let lastRow: string | undefined;
  let lastAt = "";
  for (const attempt of data.attempts)
    if (attempt.submittedAt >= lastAt && rowOf.has(attempt.questionId)) {
      lastAt = attempt.submittedAt;
      lastRow = rowOf.get(attempt.questionId);
    }
  const list = [...rows.values()];
  return {
    sections: info.parts
      .map((part) => ({
        section: part.id,
        label: part.label,
        rows: list
          .filter((row) => row.section === part.id)
          .sort(
            (a, b) => order(a) - order(b) || a.label.localeCompare(b.label),
          ),
      }))
      .filter((part) => part.rows.length),
    answered: list.reduce((n, row) => n + row.answered, 0),
    total: shown.length,
    hidden: data.questions.length - shown.length,
    lastRow,
  };
}
