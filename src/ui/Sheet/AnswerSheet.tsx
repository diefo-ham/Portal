import type { AnswerSheet as Sheet, SheetRow } from "../../core/sheet";
import { useT } from "../i18n";
import { Marks } from "./Marks";

export type AnswerSheetProps = {
  sheet: Sheet;
  /** Chosen domains, by key; none means every one. */
  chosen: readonly string[];
  /** Chosen parts; none means every one. */
  sections: readonly string[];
  /** Whether faded marks are counted as due (the "Due again" setting). */
  showDue: boolean;
  onToggle: (row: SheetRow) => void;
};

/** The whole bank as an answer sheet. A row is a domain, and picks it. */
export const AnswerSheet = ({
  sheet,
  chosen,
  sections,
  showDue,
  onToggle,
}: AnswerSheetProps) => {
  const t = useT();
  return (
    <div className="answer-sheet">
      <div className="sheet-parts">
        {sheet.sections.map((part) => (
          <section key={part.section} aria-label={part.label}>
            <h3>{part.label}</h3>
            {part.rows.map((row) => {
              const picked = chosen.includes(row.key);
              const left =
                (sections.length > 0 && !sections.includes(row.section)) ||
                (chosen.length > 0 && !picked);
              const label = row.label || t("Other questions");
              return (
                <button
                  key={row.key}
                  className={`sheet-row ${left ? "left-out" : ""}`}
                  aria-pressed={picked}
                  aria-label={
                    showDue && row.due
                      ? t(
                          "{domain}: {answered} of {total} answered, {due} due again",
                          {
                            domain: label,
                            answered: row.answered,
                            total: row.marks.length,
                            due: row.due,
                          },
                        )
                      : t("{domain}: {answered} of {total} answered", {
                          domain: label,
                          answered: row.answered,
                          total: row.marks.length,
                        })
                  }
                  onClick={() => onToggle(row)}
                >
                  <span className="sheet-row-head">
                    <span className="sheet-row-name">{label}</span>
                    {row.key === sheet.lastRow && (
                      <span className="sheet-last">{t("last here")}</span>
                    )}
                    {showDue && row.due > 0 && (
                      <span className="sheet-due">
                        {t("{n} due", { n: row.due })}
                      </span>
                    )}
                    <span className="sheet-count">
                      {row.answered}/{row.marks.length}
                    </span>
                  </span>
                  <Marks marks={row.marks} arrive />
                </button>
              );
            })}
          </section>
        ))}
      </div>
      <p className="sheet-key">
        <span>
          <i className="key-right" /> {t("Right")}
        </span>
        <span>
          <i className="key-faded" /> {t("Right a while ago, fading")}
        </span>
        <span>
          <i className="key-missed" /> {t("Missed")}
        </span>
        <span>
          <i className="key-open" /> {t("Not answered yet")}
        </span>
      </p>
      {sheet.hidden > 0 && (
        <p className="small muted sheet-hidden">
          {t("{n} protected practice-test questions are not drawn here.", {
            n: sheet.hidden,
          })}
        </p>
      )}
    </div>
  );
};
