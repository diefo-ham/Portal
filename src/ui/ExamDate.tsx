import { useId, useRef, useState } from "react";
import { assessmentInfo } from "../core/assessments";
import { daysUntil, examDay, parseExamDate } from "../core/examDate";
import { useClickOutside } from "@/src/helpers/useClickOutside";
import { useAssessment, useT } from "./i18n";

export type ExamDateProps = {
  date?: string;
  onChange: (date: string | undefined) => void;
  /** Questions in the current session size, for the "one set a day" line. */
  perDay: number;
  /** Questions not answered yet: the line never promises more than there are. */
  unanswered: number;
};

/** The countdown to this test, on a date the person sets, changes or removes. */
export const ExamDate = ({
  date,
  onChange,
  perDay,
  unanswered,
}: ExamDateProps) => {
  const t = useT();
  const info = assessmentInfo(useAssessment());
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const field = useId();
  useClickOutside(root, editing, () => setEditing(false));
  const days = date ? daysUntil(date) : undefined;
  const close = () => {
    setEditing(false);
    trigger.current?.focus();
  };
  const next = parseExamDate(draft);
  const reach = days !== undefined && days > 0 ? days * perDay : 0;
  return (
    <div
      className="exam-date"
      ref={root}
      onKeyDown={(event) => {
        if (event.key === "Escape" && editing) {
          event.preventDefault();
          close();
        }
      }}
    >
      <button
        ref={trigger}
        className={`exam-chip ${days === undefined ? "unset" : ""}`}
        aria-expanded={editing}
        onClick={() => {
          setDraft(date ?? "");
          setEditing(!editing);
        }}
      >
        {days === undefined ? (
          t("Set your {name} date", { name: info.name })
        ) : days < 0 ? (
          t("{name} date has passed", { name: info.name })
        ) : days === 0 ? (
          t("{name} is today", { name: info.name })
        ) : (
          <>
            <b>{days}</b>{" "}
            {t(days === 1 ? "day to the {name}" : "days to the {name}", {
              name: info.name,
            })}
          </>
        )}
      </button>
      {editing && (
        <form
          className="exam-popover"
          onSubmit={(event) => {
            event.preventDefault();
            if (!next) return;
            onChange(next);
            close();
          }}
        >
          <label htmlFor={field}>{t("Exam date")}</label>
          <input
            id={field}
            type="date"
            autoFocus
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
          />
          {date && days !== undefined && (
            <p className="small muted">
              {examDay(date).toLocaleDateString(info.language, {
                weekday: "long",
                day: "numeric",
                month: "long",
                year: "numeric",
              })}
              {reach > 0 && unanswered > 0 && (
                <>
                  {". "}
                  {reach >= unanswered
                    ? t(
                        "One set of {n} a day covers all {left} questions you have not answered.",
                        { n: perDay, left: unanswered },
                      )
                    : t("One set of {n} a day is {total} more questions.", {
                        n: perDay,
                        total: reach,
                      })}
                </>
              )}
            </p>
          )}
          <div className="exam-actions">
            <button className="primary" disabled={!next}>
              {t("Save date")}
            </button>
            {date && (
              <button
                type="button"
                className="text-button"
                onClick={() => {
                  onChange(undefined);
                  close();
                }}
              >
                {t("Remove date")}
              </button>
            )}
          </div>
        </form>
      )}
    </div>
  );
};
