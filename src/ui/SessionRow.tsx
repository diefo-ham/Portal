import { useEffect, useRef, useState } from "react";
import type { Session, StudyData } from "../core/model";
import { sessionOutcomes } from "../core/review";
import { SESSION_NAME_MAX_LENGTH, sessionDisplayName } from "../core/sessions";
import { useAssessment, useT } from "./i18n";
import { assessmentInfo } from "../core/assessments";
import { useClickOutside } from "@/src/helpers/useClickOutside";

export type SessionRowProps = {
  data: StudyData;
  session: Session;
  onOpen: (id: string) => void;
  onRename: (id: string, name: string) => void;
  onDelete: (id: string) => void;
  onToggleStar: (id: string) => void;
  onRepractice?: (session: Session) => void;
  removesAnswers?: boolean;
  /** The one set to pick up next: it says so, and looks like the way in. */
  prominent?: boolean;
};

export const SessionRow = ({
  data,
  session,
  onOpen,
  onRename,
  onDelete,
  onToggleStar,
  onRepractice,
  removesAnswers = false,
  prominent = false,
}: SessionRowProps) => {
  const t = useT();
  const { language } = assessmentInfo(useAssessment());
  const label = sessionDisplayName(data, session, t);
  const result = sessionOutcomes(data, session);
  const answered = result.correct.length + result.incorrect.length;
  const [menuOpen, setMenuOpen] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [draft, setDraft] = useState(session.name || label);
  const root = useRef<HTMLDivElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const renameInput = useRef<HTMLInputElement>(null);
  const deleteDialog = useRef<HTMLDialogElement>(null);
  const deleteCancel = useRef<HTMLButtonElement>(null);

  useClickOutside(root, menuOpen, () => setMenuOpen(false));

  useEffect(() => {
    if (renaming) renameInput.current?.select();
  }, [renaming]);

  const finishRename = () => {
    onRename(session.id, draft);
    setRenaming(false);
    queueMicrotask(() => menuButton.current?.focus());
  };

  return (
    <div
      className={`study-session-row ${session.finishedAt ? "completed" : "unfinished"} ${prominent ? "prominent" : ""}`}
      ref={root}
    >
      <button
        className="session-row-open"
        onClick={() => onOpen(session.id)}
        aria-label={`${session.finishedAt ? t("Open session results") : t("Resume practice")}: ${label}`}
      >
        <span className="session-row-name">{label}</span>
        <span className="session-row-meta">
          {session.finishedAt
            ? `${answered ? t("{correct} of {answered} answered correctly", { correct: result.correct.length, answered }) : t("{n} unanswered", { n: result.unanswered.length })} · ${t("completed {date}", { date: new Date(session.finishedAt).toLocaleDateString() })}`
            : `${t("{n} answered", { n: answered })} · ${t("{n} left", { n: result.unanswered.length })} · ${t("started {date}", { date: new Date(session.startedAt).toLocaleString(language, { dateStyle: "medium", timeStyle: "short" }) })}`}
        </span>
        {prominent && (
          <span className="session-row-go" aria-hidden="true">
            {t("Resume")}
          </span>
        )}
      </button>
      <button
        className={`session-star ${session.starred ? "selected" : ""}`}
        aria-pressed={!!session.starred}
        aria-label={t(
          session.starred ? "Unstar session {label}" : "Star session {label}",
          { label },
        )}
        title={session.starred ? t("Unstar session") : t("Star session")}
        onClick={() => onToggleStar(session.id)}
      >
        {session.starred ? "★" : "☆"}
      </button>
      <div className="session-action-wrap">
        <button
          ref={menuButton}
          className="session-menu-trigger"
          aria-label={t("Session actions for {label}", { label })}
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen(!menuOpen)}
          onKeyDown={(event) => {
            if (event.key === "Escape") setMenuOpen(false);
          }}
        >
          •••
        </button>
        {menuOpen && (
          <div
            className="session-menu"
            role="menu"
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                event.preventDefault();
                setMenuOpen(false);
                menuButton.current?.focus();
              }
            }}
          >
            <button
              role="menuitem"
              onClick={() => {
                setDraft(session.name || label);
                setMenuOpen(false);
                setRenaming(true);
              }}
            >
              {t("Rename")}
            </button>
            {session.finishedAt && onRepractice && (
              <button
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  onRepractice(session);
                }}
              >
                {t("Practice again")}
              </button>
            )}
            <button
              className="danger"
              role="menuitem"
              onClick={() => {
                setMenuOpen(false);
                deleteDialog.current?.showModal();
                deleteCancel.current?.focus();
              }}
            >
              {t("Delete session")}
            </button>
          </div>
        )}
      </div>
      {renaming && (
        <div
          className="session-rename"
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.preventDefault();
              setRenaming(false);
              menuButton.current?.focus();
            }
          }}
        >
          <label>
            <span className="sr-only">{t("Session name")}</span>
            <input
              ref={renameInput}
              aria-label={t("Session name")}
              maxLength={SESSION_NAME_MAX_LENGTH}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  finishRename();
                }
              }}
            />
          </label>
          <button onClick={finishRename}>{t("Save")}</button>
          <button
            className="text-button"
            onClick={() => {
              setRenaming(false);
              menuButton.current?.focus();
            }}
          >
            {t("Cancel")}
          </button>
          <span className="small muted">
            {t("Clear the name to use the automatic label.")}
          </span>
        </div>
      )}
      <dialog
        ref={deleteDialog}
        className="practice-dialog session-delete-dialog"
        aria-labelledby={`delete-session-${session.id}`}
      >
        <h2 id={`delete-session-${session.id}`}>{t("Delete this session?")}</h2>
        <p>
          {t(
            removesAnswers
              ? "Delete “{label}”? Its answers will also be removed from your progress, and those questions become unanswered again."
              : "Delete “{label}”? Your answers and bookmarks will stay in your study history.",
            { label },
          )}
        </p>
        <div className="row reset-actions">
          <button
            ref={deleteCancel}
            onClick={() => deleteDialog.current?.close()}
          >
            {t("Cancel")}
          </button>
          <button
            className="danger"
            onClick={() => {
              deleteDialog.current?.close();
              onDelete(session.id);
            }}
          >
            {t("Delete session")}
          </button>
        </div>
      </dialog>
    </div>
  );
};
