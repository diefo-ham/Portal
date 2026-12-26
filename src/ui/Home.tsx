import { useEffect } from "react";
import type { Filters as FilterValues, StudyData } from "../core/model";
import { assessmentInfo, hasImportedQuestions } from "../core/assessments";
import { filterQuestions, selectedSections } from "../core/practice";
import { reviewQueues } from "../core/review";
import type { AnswerSheet as Sheet, SheetRow } from "../core/sheet";
import { skillKey } from "../core/taxonomy";
import { ContinueSessions } from "./ContinueSessions";
import { ExamDate } from "./ExamDate";
import { Filters } from "./Filters";
import { SessionCollections, type SessionActions } from "./SessionCollections";
import { AnswerSheet } from "./Sheet/AnswerSheet";
import { PencilLine } from "./Sheet/PencilLine";
import { useAssessment, useT } from "./i18n";

export type HomeProps = {
  data: StudyData;
  value: FilterValues;
  onChange: (value: FilterValues) => void;
  limit: string;
  setLimit: (limit: string) => void;
  busy: boolean;
  protectTests: boolean;
  sheet: Sheet;
  /** Questions due again, or undefined when that is switched off in Settings. */
  dueIds?: string[];
  onPracticeDue: () => void;
  examDate?: string;
  onExamDate: (date: string | undefined) => void;
  onStart: (ids: string[], size: number) => void;
  sessionActions: SessionActions;
  onReview: () => void;
  onBrowse: () => void;
  onAddQuestions: () => void;
};

export const Home = ({
  data,
  value,
  onChange,
  limit,
  setLimit,
  busy,
  protectTests,
  sheet,
  dueIds,
  onPracticeDue,
  examDate,
  onExamDate,
  onStart,
  sessionActions,
  onReview,
  onBrowse,
  onAddQuestions,
}: HomeProps) => {
  const t = useT();
  const info = assessmentInfo(useAssessment());
  const questions = filterQuestions(data, value);
  const maximum = questions.length;
  const numericLimit = Number(limit);
  useEffect(() => {
    if (maximum > 0 && /^\d+$/.test(limit) && numericLimit > maximum)
      setLimit(String(maximum));
  }, [limit, maximum, numericLimit, setLimit]);
  const validLimit =
    /^\d+$/.test(limit) &&
    Number.isInteger(numericLimit) &&
    numericLimit >= 1 &&
    numericLimit <= maximum;
  const queues = reviewQueues(data, protectTests);
  const reset = () =>
    onChange({
      section: "",
      domain: "",
      skill: "",
      difficulty: "",
      status: "",
      bookmark: "",
      search: "",
      active: protectTests ? "hide" : "include",
      domains: [],
      skills: [],
      statuses: ["unanswered"],
      difficulties: [],
    });
  // Picking a row on the sheet is picking that domain in the filter below it.
  const toggleRow = (row: SheetRow) => {
    const current = value.domains ?? [];
    const domains = current.includes(row.key)
      ? current.filter((key) => key !== row.key)
      : [...current, row.key];
    const sections = selectedSections(value);
    const kept = new Set(
      sheet.sections
        .flatMap((part) => part.rows)
        .filter((candidate) => domains.includes(candidate.key))
        .flatMap((candidate) => candidate.marks.map((mark) => mark.id)),
    );
    const skills = new Set(
      data.questions.filter((q) => kept.has(q.id)).map(skillKey),
    );
    onChange({
      ...value,
      domain: "",
      skill: "",
      domains,
      // A row outside the chosen part means the person has moved on from it.
      ...(sections.length && !sections.includes(row.section)
        ? { section: "", sections: [] }
        : {}),
      skills: domains.length
        ? (value.skills ?? []).filter((key) => skills.has(key))
        : (value.skills ?? []),
    });
  };
  // The usual pool is unanswered questions, or every one after a reset.
  const usualStatus =
    !value.status &&
    (value.statuses ?? []).every((status) => status === "unanswered");
  return (
    <main className="page home-page">
      <div className="home-top">
        <p className="eyebrow">{t("YOUR PRACTICE")}</p>
        {data.questions.length > 0 && (
          <ExamDate
            key={info.id}
            date={examDate}
            onChange={onExamDate}
            perDay={validLimit ? numericLimit : 10}
            unanswered={sheet.total - sheet.answered}
          />
        )}
      </div>
      <h1>{t("What would you like to work on?")}</h1>
      {sheet.total > 0 && (
        <PencilLine answered={sheet.answered} total={sheet.total} />
      )}
      <ContinueSessions data={data} actions={sessionActions} />
      {!data.questions.length ? (
        <section className="empty-state">
          <h2>{t("Add your questions to begin.")}</h2>
          <p>
            {t(
              "This portal comes with no questions. Add your own question PDFs and they are prepared on this device; nothing is uploaded.",
            )}
          </p>
          <button className="primary" onClick={onAddQuestions}>
            {t("Add your question PDFs")}
          </button>
        </section>
      ) : (
        <>
          <section
            className="practice-composer"
            aria-label={t("Practice selection")}
          >
            <div className="section-heading">
              <h2>{t("Choose your focus")}</h2>
              <button className="text-button" onClick={reset}>
                {t("Reset filters")}
              </button>
            </div>
            <p className="muted sheet-lead">
              {t(
                "Every bubble is one question. Tap a topic to practice only that, or start with all of them.",
              )}
            </p>
            <Filters
              data={data}
              value={value}
              onChange={onChange}
              only="sections"
            />
            <AnswerSheet
              sheet={sheet}
              chosen={value.domains ?? []}
              sections={selectedSections(value)}
              showDue={dueIds !== undefined}
              onToggle={toggleRow}
            />
            <details className="refine-selection">
              <summary>
                {t("Choose your own set")}
                {!usualStatus ||
                value.skills?.length ||
                value.difficulty ||
                value.difficulties?.length ||
                value.bookmark ||
                value.active !== (protectTests ? "hide" : "include")
                  ? t(" · customized")
                  : ""}
              </summary>
              <Filters
                data={data}
                value={value}
                onChange={onChange}
                only="rest"
              />
            </details>
            {value.search && (
              <p className="small muted">
                {t("Search carried over from Browse: {search}", {
                  search: value.search,
                })}{" "}
                <button
                  className="text-button"
                  onClick={() => onChange({ ...value, search: "" })}
                >
                  {t("Clear search")}
                </button>
              </p>
            )}
            <div className="composer-start">
              <label>
                {t("Session size")}
                <input
                  className="session-size-input"
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  value={limit}
                  aria-invalid={limit !== "" && !validLimit}
                  aria-describedby="session-size-maximum"
                  onChange={(event) => {
                    if (/^\d*$/.test(event.target.value))
                      setLimit(event.target.value);
                  }}
                />
              </label>
              <button
                className="primary"
                disabled={busy || !validLimit}
                onClick={() =>
                  onStart(
                    questions.map((q) => q.id),
                    numericLimit,
                  )
                }
              >
                {t("Start practice →")}
              </button>
              <span className="small muted" id="session-size-maximum">
                {maximum
                  ? t("Max {n}", { n: maximum })
                  : t("No questions available")}
              </span>
            </div>
            {!questions.length && (
              <p className="muted small" role="status">
                {t(
                  "No questions match or remain for these filters. Change the filters, or reset relevant study progress in Settings to restore availability when appropriate.",
                )}
              </p>
            )}
          </section>
          {!hasImportedQuestions(data) && (
            <p className="small muted examples-note">
              {t(
                "You are working with the example questions that come with the portal. Add your own question PDFs for more, and to open the tests.",
              )}{" "}
              <button className="text-button" onClick={onAddQuestions}>
                {t("Add your question PDFs")}
              </button>
            </p>
          )}
          <SessionCollections data={data} actions={sessionActions} />
          {(queues.mistakes.length > 0 ||
            queues.unanswered.length > 0 ||
            !!dueIds?.length) && (
            <section className="gentle-review">
              <h2>{t("Something to revisit")}</h2>
              {!!dueIds?.length && (
                <p className="muted">
                  {t(
                    dueIds.length === 1
                      ? "{n} question you got right a while ago is due again."
                      : "{n} questions you got right a while ago are due again.",
                    { n: dueIds.length },
                  )}{" "}
                  <button className="text-button" onClick={onPracticeDue}>
                    {t("Practice what is due")}
                  </button>
                </p>
              )}
              {queues.mistakes.length + queues.unanswered.length > 0 && (
                <p className="muted">
                  {queues.mistakes.length > 0
                    ? t("{n} questions could use another attempt.", {
                        n: queues.mistakes.length,
                      }) + " "
                    : ""}
                  {queues.unanswered.length > 0
                    ? t(
                        "{n} questions from your practice sets are still unanswered.",
                        { n: queues.unanswered.length },
                      )
                    : ""}
                </p>
              )}
              <button className="text-button" onClick={onReview}>
                {t("See what’s waiting in Review →")}
              </button>
            </section>
          )}
          <button className="text-button browse-link" onClick={onBrowse}>
            {t("Browse individual questions →")}
          </button>
        </>
      )}
    </main>
  );
};
