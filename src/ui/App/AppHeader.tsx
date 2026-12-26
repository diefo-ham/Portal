import { useEffect, useRef, useState } from "react";
import type { AssessmentInfo } from "../../core/assessments";
import type { Assessment } from "../../core/model";
import { Help } from "../Help";
import { useT } from "../i18n";
import { BrandMark } from "./BrandMark";
import type { Page } from "@/src/types/ui";
import { readStorage, writeStorage } from "@/src/utils/storage";

const RAIL_KEY = "sat-rail";

export type AppHeaderProps = {
  info: AssessmentInfo;
  /** Every test, in the order the switch lists them. */
  assessments: readonly AssessmentInfo[];
  page: Page;
  /** A Practice Test or timed test is open, so "Tests" stays highlighted. */
  testOpen: boolean;
  /** How much of this test's bank has been answered. */
  progress?: { answered: number; total: number };
  /** Days to the exam, when a date is set and still ahead. */
  daysLeft?: number;
  /** Questions due again; shown beside Review. */
  dueCount?: number;
  onAppearance?: () => void;
  onHome: () => void;
  onNavigate: (page: Page) => void;
  onSwitchAssessment: (next: Assessment) => void;
};

/** The brand, the test switch (SAT, PAA, TSI), the main navigation, Help and Settings. */
export const AppHeader = ({
  info,
  assessments,
  page,
  testOpen,
  progress,
  daysLeft,
  dueCount = 0,
  onAppearance,
  onHome,
  onNavigate,
  onSwitchAssessment,
}: AppHeaderProps) => {
  const t = useT();
  // The side rail can shrink to its icons and open again on hover (laptop
  // widths only; the top bar on a narrow screen ignores this).
  const [collapsed, setCollapsed] = useState(
    () => readStorage(RAIL_KEY) === "collapsed",
  );
  // Right after it is shut the pointer is still over it; it stays shut until
  // the pointer (or keyboard focus) has left, instead of springing open again.
  const [settling, setSettling] = useState(false);
  // The page slides only when the person toggles the rail, never on load.
  const [toggled, setToggled] = useState(false);
  const toggleRail = () => {
    writeStorage(RAIL_KEY, collapsed ? "open" : "collapsed");
    setSettling(!collapsed);
    setToggled(true);
    setCollapsed(!collapsed);
  };
  // On a narrow screen the navigation is a row that slides: keep the current
  // page's pill in it.
  const header = useRef<HTMLElement>(null);
  useEffect(() => {
    const row = header.current?.querySelector("nav");
    const pill = row?.querySelector<HTMLElement>("[aria-current]");
    if (row && pill && row.scrollWidth > row.clientWidth)
      row.scrollLeft =
        pill.offsetLeft - (row.clientWidth - pill.offsetWidth) / 2;
  }, [page]);
  // One stroke style for every icon; they are decoration beside a text label.
  const icons: Partial<Record<Page, string>> = {
    home: "M4 16V5l6-2 6 2v11M8 16v-5h4v5",
    review: "M4 10a6 6 0 1 0 2-4.5M4 3v3h3M10 7v3l2 2",
    library: "M4 5h12M4 10h12M4 15h8",
    tests: "M6 3h8v14H6zM8.5 7h3M8.5 10h3",
    data: "M4 6h7M15 6h1M4 14h1M9 14h7M13 4a2 2 0 1 0 0 4a2 2 0 1 0 0-4M7 12a2 2 0 1 0 0 4a2 2 0 1 0 0-4",
  };
  const icon = (id: Page) => (
    <svg className="nav-icon" viewBox="0 0 20 20" aria-hidden="true">
      <path d={icons[id]} />
    </svg>
  );
  const links: [Page, string][] = [
    ["home", "Practice"],
    ["review", "Review"],
    ["library", "Browse"],
  ];
  // The SAT has module-style Practice Tests; the PAA has a timed test mode.
  if (info.practiceTests) links.push(["tests", "Tests"]);
  else if (info.testMode) links.push(["tests", "Test mode"]);
  else if (info.fixedTests) links.push(["tests", "Tests"]);
  return (
    <header
      ref={header}
      className={`app-header ${collapsed ? "rail-collapsed" : ""} ${settling ? "rail-settling" : ""} ${toggled ? "rail-toggled" : ""}`}
      onMouseLeave={() => setSettling(false)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget))
          setSettling(false);
      }}
    >
      <button className="brand" onClick={onHome}>
        <span className="brand-icon">
          <BrandMark />
        </span>
        <span className="brand-name">
          {info.name} <b>Study</b>
        </span>
      </button>
      <div
        className="assessment-switch"
        role="group"
        aria-label={t("Choose a test")}
      >
        {assessments.map((test) => (
          <button
            key={test.id}
            className={test.id === info.id ? "active" : ""}
            aria-pressed={test.id === info.id}
            aria-label={
              test.id === info.id
                ? t("Test: {name}", { name: test.name })
                : t("Switch to {other}", { other: test.name })
            }
            title={
              test.id === info.id
                ? undefined
                : t("Switch to {other}", { other: test.name })
            }
            onClick={() => test.id !== info.id && onSwitchAssessment(test.id)}
          >
            {test.name}
          </button>
        ))}
      </div>
      {progress && progress.total > 0 && (
        <div className="rail-progress">
          <span className="rail-bar" aria-hidden="true">
            <i
              style={{
                width: `${(100 * progress.answered) / progress.total}%`,
              }}
            />
          </span>
          <span className="nav-label">
            {t("{answered} of {total} answered", progress)}
            {daysLeft !== undefined && (
              <>
                {" · "}
                {t(daysLeft === 1 ? "{n} day left" : "{n} days left", {
                  n: daysLeft,
                })}
              </>
            )}
          </span>
        </div>
      )}
      <nav aria-label={t("Main navigation")}>
        {links.map(([id, label]) => {
          const current =
            page === id || (id === "tests" && page === "practice" && testOpen);
          return (
            <button
              className={current ? "active" : ""}
              aria-current={current ? "page" : undefined}
              key={id}
              onClick={() => onNavigate(id)}
            >
              {icon(id)}
              <span className="nav-label">{t(label)}</span>
              {id === "review" && dueCount > 0 && (
                <span
                  className="nav-count"
                  aria-hidden="true"
                  title={t("{n} due again", { n: dueCount })}
                >
                  {dueCount > 99 ? "99+" : dueCount}
                </span>
              )}
            </button>
          );
        })}
        <Help />
        <button
          className={`settings-link ${page === "data" ? "active" : ""}`}
          aria-current={page === "data" ? "page" : undefined}
          aria-label={t("Settings")}
          title={t("Settings")}
          onClick={() => onNavigate("data")}
        >
          {icon("data")}
          <span className="settings-label nav-label" aria-hidden="true">
            {t("Settings")}
          </span>
        </button>
      </nav>
      {onAppearance && (
        <button
          className="look-pill"
          aria-label={t("Appearance")}
          title={t("Appearance")}
          onClick={onAppearance}
        >
          <i aria-hidden="true" />
          <span className="nav-label" aria-hidden="true">
            {t("Appearance")}
          </span>
        </button>
      )}
      <button className="rail-toggle" onClick={toggleRail}>
        <svg className="nav-icon" viewBox="0 0 20 20" aria-hidden="true">
          <path d="M3 4h14v12H3zM8 4v12" />
        </svg>
        <span className="nav-label">
          {collapsed ? t("Keep sidebar open") : t("Collapse sidebar")}
        </span>
      </button>
    </header>
  );
};
