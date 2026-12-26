import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import {
  ASSESSMENTS,
  assessmentInfo,
  hasImportedQuestions,
  scopeStudyData,
} from "../../core/assessments";
import {
  beginSession,
  deleteSession,
  renameSession,
  resetStudyProgress,
  toggleSessionStar,
} from "../../core/commands";
import {
  defaultFilters,
  isPracticeTestSession,
  isTimedTestSession,
  type Assessment,
  type Filters as FilterValues,
  type Session,
} from "../../core/model";
import { filterQuestions, selectSessionQuestionIds } from "../../core/practice";
import { useStudy } from "../useStudy";
import { Practice } from "../Practice/Practice";
import {
  PracticeTestSetup,
  PracticeTestRun,
} from "../PracticeTest/PracticeTest";
import { Home } from "../Home";
import { Review } from "../Review";
import { applyUpdate, subscribeToUpdates, updateReady } from "../../updates";
import {
  eraseAllLocalData,
  removePdfQuestions,
  removeQuestionLibrary,
  storageErrorMessage,
} from "../../storage/localData";
import { useAppearance } from "../useAppearance";
import { AppearanceDrawer } from "../AppearanceDrawer";
import { LAST_KEY, openingAssessment, routeOf } from "../route";
import { useExamDates } from "../useExamDates";
import { useToday } from "../useToday";
import { daysUntil } from "../../core/examDate";
import { DUE_SET_SIZE, dueQuestionIds } from "../../core/schedule";
import { answerSheet } from "../../core/sheet";
import { Browse } from "../Browse";
import { AddPdfsDialog } from "../AddPdfsDialog";
import { AssessmentProvider, translator } from "../i18n";
import { TimedTestRun, TimedTestSetup } from "../TimedTest";
import { TestsLocked } from "../TestsLocked";
import { UpdateDialog } from "./UpdateDialog";
import { TsiTests } from "../TsiTest/TsiTests";
import { usePersistedBoolean } from "@/src/helpers/usePersistedBoolean";
import { readStorage, writeStorage } from "@/src/utils/storage";
import { ActiveQuestionsDialog } from "./ActiveQuestionsDialog";
import { AppFooter } from "./AppFooter";
import { AppHeader } from "./AppHeader";
import { BrandMark } from "./BrandMark";
import { Banners } from "./Banners";
import {
  practiceTestRetryFilters,
  reviewFilters,
  sessionRetry,
  timedTestRetryFilters,
} from "./retry";
import { SettingsPage } from "./SettingsPage";
import type { Page, ReviewSource } from "@/src/types/ui";

const PROTECT_KEY = "sat-protect-tests";
/** Where each "Include example questions" setting is kept: one for the SAT and the PAA together, one for the TSI. */
const EXAMPLES_KEYS = {
  main: "sat-show-examples",
  tsi: "sat-show-examples-tsi",
} as const;
type ExamplesSetting = keyof typeof EXAMPLES_KEYS;
const readExamples = (setting: ExamplesSetting) => {
  const stored = readStorage(EXAMPLES_KEYS[setting]);
  return stored === "true" ? true : stored === "false" ? false : undefined;
};
export const App = () => {
  const [assessment, setAssessment] = useState<Assessment>(openingAssessment);
  const appearance = useAppearance(assessment);
  const [lookOpen, setLookOpen] = useState(false);
  const [examDates, setExamDate] = useExamDates();
  const today = useToday();
  const info = assessmentInfo(assessment);
  const t = useMemo(() => translator(assessment), [assessment]);
  const {
    data,
    mutate,
    adoptLibrary,
    error,
    setError,
    loadingMessage,
    revoked,
  } = useStudy();
  // TSI questions labelled Original can be hidden, leaving the Official ones. The
  // choice is only offered when both kinds are stored, and only applies then, so
  // it can never leave a bank empty with nothing to turn back on.
  const [includeOriginal, setIncludeOriginal] = usePersistedBoolean(
    "sat-tsi-original",
    true,
  );
  const bothKinds = useMemo(() => {
    if (!info.hasOrigins || !data) return false;
    // The bundled examples are Original; they never decide whether the switch is offered.
    const mine = scopeStudyData(data, assessment).questions.filter(
      (question) => question.bundled !== true,
    );
    return (
      mine.some((question) => question.origin === "official") &&
      mine.some((question) => question.origin === "original")
    );
  }, [data, assessment, info.hasOrigins]);
  const hideOrigin = bothKinds && !includeOriginal ? "original" : undefined;
  // Tests are built from the person's own questions only, and stay locked until
  // there are some: the bundled examples are for studying.
  const ownQuestions = useMemo(
    () => (data ? hasImportedQuestions(data, assessment) : false),
    [data, assessment],
  );
  // Once a test has questions of the person's own, its bundled examples are
  // hidden unless they ask for them (the TSI shows them unless they ask it not
  // to). A test with none keeps its examples, so it is never empty. Nothing is
  // deleted either way. The SAT and the PAA share one choice and the TSI has
  // its own; until a choice is made each follows its test's default.
  const [chosenExamples, setChosenExamples] = useState<
    Record<ExamplesSetting, boolean | undefined>
  >(() => ({ main: readExamples("main"), tsi: readExamples("tsi") }));
  const examplesSetting = info.examplesSetting;
  const showExamples =
    chosenExamples[examplesSetting] ?? info.examplesByDefault;
  const setShowExamples = (next: boolean) => {
    setChosenExamples((current) => ({ ...current, [examplesSetting]: next }));
    writeStorage(EXAMPLES_KEYS[examplesSetting], String(next));
  };
  const hideBundled = ownQuestions && !showExamples;
  // Offered once a test that shares this setting has questions of its own.
  const offerExamples = useMemo(() => {
    if (!data) return false;
    const sharing = ASSESSMENTS.filter(
      (id) => assessmentInfo(id).examplesSetting === examplesSetting,
    );
    return (
      data.questions.some((question) => question.bundled === true) &&
      sharing.some((id) => hasImportedQuestions(data, id))
    );
  }, [data, examplesSetting]);
  const scoped = useMemo(
    () =>
      data
        ? scopeStudyData(data, assessment, { hideOrigin, hideBundled })
        : undefined,
    [data, assessment, hideOrigin, hideBundled],
  );
  const testView = useMemo(
    () =>
      data
        ? scopeStudyData(data, assessment, { hideOrigin, hideBundled: true })
        : undefined,
    [data, assessment, hideOrigin],
  );
  // A PAA test in progress is shown exactly as stored: only the test's own
  // questions and answers, never filtered by the example-questions setting. A
  // filtered copy drops questions from the session and moves its position, so
  // Siguiente would jump over them and Anterior could not return.
  const runView = useMemo(
    () => (data ? scopeStudyData(data, assessment) : undefined),
    [data, assessment],
  );
  const [page, setPage] = useState<Page>("home");
  const [protectedTests, setProtectedTests] = usePersistedBoolean(
    PROTECT_KEY,
    true,
  );
  const [timerDefault, setTimerDefault] = usePersistedBoolean(
    "sat-timer-default",
    true,
  );
  const [deleteRemovesAnswers, setDeleteRemovesAnswers] = usePersistedBoolean(
    "sat-delete-removes-answers",
    false,
  );
  const [showCorrectExplanations, setShowCorrectExplanations] =
    usePersistedBoolean("sat-show-correct-explanations", false);
  const [dueAgain, setDueAgain] = usePersistedBoolean("sat-due-again", true);
  const protect = info.protectedTests && protectedTests;
  // `today` is a dependency so marks fade, and questions fall due, overnight.
  const sheet = useMemo(
    () => (scoped ? answerSheet(scoped, assessment, protect) : undefined),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [scoped, assessment, protect, today],
  );
  const dueIds = useMemo(
    () => (scoped && dueAgain ? dueQuestionIds(scoped, protect) : undefined),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [scoped, dueAgain, protect, today],
  );
  const [filters, setFilters] = useState<FilterValues>(() => ({
    ...defaultFilters,
    active:
      readStorage(PROTECT_KEY) === "false" ||
      !assessmentInfo(routeOf() ?? "SAT").protectedTests
        ? "include"
        : "hide",
  }));
  const [sessionId, setSessionId] = useState("");
  const [addOpen, setAddOpen] = useState(false);
  const newVersion = useSyncExternalStore(subscribeToUpdates, updateReady);
  const [message, setMessage] = useState("");
  // Said once, when the app opens and removes questions of a PDF whose access
  // code is no longer accepted.
  useEffect(() => {
    if (revoked)
      setMessage(
        t(
          "{n} questions from PDFs without a valid access code were removed. Your answers and bookmarks stay; add a current PDF to bring the questions back.",
          { n: revoked },
        ),
      );
  }, [revoked]);
  const [busy, setBusy] = useState(false);
  const [limit, setLimit] = useState("10");
  const [visible, setVisible] = useState(40);
  const [pendingStart, setPendingStart] = useState<{
    ids: string[];
    filters: FilterValues;
    name?: string;
  }>();
  const choose = (next: Assessment) => {
    writeStorage(LAST_KEY, next);
    const hash = "#/" + next.toLowerCase();
    if (location.hash.toLowerCase() !== hash) location.hash = hash;
    setAssessment(next);
  };
  // Screen readers and spell-checkers follow the test's language.
  useEffect(() => {
    document.documentElement.lang = info.language;
  }, [info.language]);
  useEffect(() => {
    const sync = () => {
      const linked = routeOf();
      if (linked) setAssessment(linked);
    };
    // The address may have changed between the first render and now.
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);
  // Switching tests starts that test's own home, with its own filters.
  useEffect(() => {
    setPage("home");
    setSessionId("");
    setMessage("");
    setVisible(40);
    setFilters({
      ...defaultFilters,
      active: protect ? "hide" : "include",
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assessment]);
  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setError("");
    try {
      await fn();
    } catch (e) {
      setError(storageErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  // The PDF reader is loaded only when someone prepares a library from PDFs.
  const prepareSatPdfs = async (
    files: File[],
    options: Parameters<
      (typeof import("../../importing/pdf/run"))["prepareFromSatPdfs"]
    >[1],
  ) => {
    const { prepareFromSatPdfs } = await import("../../importing/pdf/run");
    return adoptLibrary(() => prepareFromSatPdfs(files, options));
  };
  const prepareTsiPdfs = async (
    files: File[],
    options: Parameters<
      (typeof import("../../importing/pdf/run"))["prepareFromTsiPdfs"]
    >[1],
  ) => {
    const { prepareFromTsiPdfs } = await import("../../importing/pdf/run");
    return adoptLibrary(() => prepareFromTsiPdfs(files, options));
  };
  const detectPdf = async (file: File) => {
    const { detectBankKind } = await import("../../importing/pdf/run");
    return detectBankKind(file);
  };
  const preparePaaPdfs = async (
    files: File[],
    options: Parameters<
      (typeof import("../../importing/pdf/run"))["prepareFromPaaPdfs"]
    >[1],
  ) => {
    const { prepareFromPaaPdfs } = await import("../../importing/pdf/run");
    return adoptLibrary(() => prepareFromPaaPdfs(files, options));
  };
  const beginSelectedSession = async ({
    ids,
    filters: sessionFilters,
    name,
  }: {
    ids: string[];
    filters: FilterValues;
    name?: string;
  }) => {
    await run(async () => {
      let id = "";
      await mutate((d) => {
        id = beginSession(d, ids, sessionFilters, name, timerDefault).id;
      });
      setSessionId(id);
      setMessage("");
      setPage("practice");
    });
  };
  const start = async (
    ids: string[],
    size = 0,
    sessionFilters = filters,
    name?: string,
  ) => {
    if (!ids.length) return;
    const selected = selectSessionQuestionIds(
      scoped?.questions ?? [],
      ids,
      size,
      scoped?.sessions.at(-1)?.questionIds,
    );
    const request = { ids: selected, filters: sessionFilters, name };
    if (
      info.protectedTests &&
      scoped?.questions.some(
        (q) => selected.includes(q.id) && q.testStatus === "active",
      )
    ) {
      setPendingStart(request);
      return;
    }
    await beginSelectedSession(request);
  };
  if (!data)
    return (
      <main className="page loading-page">
        <BrandMark className={`loading-mark ${error ? "" : "working"}`} />
        <h1>SAT Study</h1>
        <p>{error || loadingMessage}</p>
        {error && <button onClick={() => location.reload()}>Try again</button>}
      </main>
    );
  const view = scoped ?? data;
  const testData = testView ?? view;
  const filtered = filterQuestions(view, filters);
  const current = view.sessions.find((s) => s.id === sessionId);
  const timedCurrent = (runView ?? view).sessions.find(
    (s) => s.id === sessionId && isTimedTestSession(s),
  );
  const changeFilters = (value: FilterValues) => {
    setFilters(value);
    setVisible(40);
  };
  const openSession = (id: string) => {
    setSessionId(id);
    setPage("practice");
  };
  const changeSessionName = (id: string, name: string) =>
    void run(() => mutate((draft) => renameSession(draft, id, name)));
  const changeSessionStar = (id: string) =>
    void run(() => mutate((draft) => toggleSessionStar(draft, id)));
  const removeSession = (id: string) =>
    void run(() =>
      mutate((draft) => deleteSession(draft, id, deleteRemovesAnswers)),
    );
  const repracticeSession = (session: Session) => {
    const { filters: again, name } = sessionRetry(session, "entire");
    void start(session.questionIds, 0, again, name);
  };
  const startReview = (ids: string[], source?: ReviewSource) =>
    void start(
      ids,
      0,
      reviewFilters(source, protect),
      source === "due" ? t("Due again") : undefined,
    );
  const examDate = examDates[assessment];
  const daysLeft = examDate ? daysUntil(examDate) : undefined;
  const clearStudyFilters = () =>
    changeFilters({ ...filters, status: "", statuses: [], bookmark: "" });
  const removePdf = (key: string) =>
    run(async () => {
      await adoptLibrary(async () => ({
        result: { data: await removePdfQuestions(assessment, key) },
      }));
      setSessionId("");
      setMessage(
        t(
          "PDF removed. Add it again whenever you like; your answers and bookmarks were kept.",
        ),
      );
    });
  const resetProgress = (clearBookmarks: boolean) =>
    run(async () => {
      await mutate((d) => resetStudyProgress(d, clearBookmarks, assessment));
      setSessionId("");
      clearStudyFilters();
      setMessage(
        t("Study progress reset. Your question bank is ready to use."),
      );
    });
  const removeQuestions = () =>
    run(async () => {
      await adoptLibrary(async () => ({
        result: { data: await removeQuestionLibrary(assessment) },
      }));
      setSessionId("");
      setMessage(
        t("Questions removed. Add your PDFs again whenever you like."),
      );
    });
  const eraseEverything = () =>
    run(async () => {
      await eraseAllLocalData();
      location.reload();
    });
  return (
    <AssessmentProvider value={assessment}>
      {!(
        page === "practice" &&
        (timedCurrent ?? current) &&
        !(timedCurrent ?? current)?.finishedAt
      ) && (
        <AppHeader
          info={info}
          assessments={ASSESSMENTS.map(assessmentInfo)}
          page={page}
          testOpen={
            !!(current?.practiceTest || current?.timedTest || current?.tsiTest)
          }
          progress={sheet}
          daysLeft={
            daysLeft !== undefined && daysLeft > 0 ? daysLeft : undefined
          }
          dueCount={dueIds?.length}
          onAppearance={() => setLookOpen(true)}
          onHome={() => setPage("home")}
          onNavigate={(next) => {
            setPage(next);
            setMessage("");
          }}
          onSwitchAssessment={choose}
        />
      )}
      {newVersion && <UpdateDialog onUpdate={applyUpdate} />}
      <Banners
        error={error}
        onDismissError={() => setError("")}
        message={message}
        onDismissMessage={() => setMessage("")}
      />
      {pendingStart && (
        <ActiveQuestionsDialog
          busy={busy}
          onCancel={() => setPendingStart(undefined)}
          onBegin={() => {
            const request = pendingStart;
            setPendingStart(undefined);
            void beginSelectedSession(request);
          }}
        />
      )}
      {page === "tests" && !ownQuestions ? (
        <TestsLocked onAddQuestions={() => setAddOpen(true)} />
      ) : page === "tests" && info.fixedTests ? (
        <TsiTests
          data={testData}
          mutate={mutate}
          onOpen={openSession}
          removesAnswers={deleteRemovesAnswers}
          timerDefault={timerDefault}
          onAddQuestions={() => setAddOpen(true)}
        />
      ) : page === "tests" && info.testMode ? (
        <TimedTestSetup
          data={testData}
          mutate={mutate}
          onOpen={openSession}
          removesAnswers={deleteRemovesAnswers}
          onAddQuestions={() => setAddOpen(true)}
        />
      ) : page === "practice" &&
        timedCurrent &&
        isTimedTestSession(timedCurrent) ? (
        <TimedTestRun
          data={runView ?? view}
          session={timedCurrent}
          mutate={mutate}
          onBack={() => setPage("tests")}
          onRetry={(ids, kind) =>
            void start(ids, 0, timedTestRetryFilters(kind))
          }
        />
      ) : page === "tests" && info.practiceTests ? (
        <PracticeTestSetup
          data={testData}
          mutate={mutate}
          onOpen={openSession}
          onSettings={() => setPage("data")}
        />
      ) : page === "practice" && current && isPracticeTestSession(current) ? (
        <PracticeTestRun
          data={view}
          session={current}
          mutate={mutate}
          onBack={() => setPage("tests")}
          onRetry={(ids, kind) =>
            void start(ids, 0, practiceTestRetryFilters(kind))
          }
        />
      ) : page === "practice" && current ? (
        <Practice
          key={current.id}
          data={view}
          session={current}
          mutate={mutate}
          showCorrectExplanations={showCorrectExplanations}
          onBack={() => setPage(current.tsiTest ? "tests" : "home")}
          onRetry={(ids, kind) => {
            const { filters: again, name } = sessionRetry(current, kind);
            void start(ids, 0, again, name);
          }}
        />
      ) : page === "home" ? (
        <Home
          data={view}
          value={filters}
          onChange={changeFilters}
          limit={limit}
          setLimit={setLimit}
          busy={busy}
          protectTests={protect}
          sheet={sheet ?? answerSheet(view, assessment, protect)}
          dueIds={dueIds}
          onPracticeDue={() =>
            startReview((dueIds ?? []).slice(0, DUE_SET_SIZE), "due")
          }
          examDate={examDate}
          onExamDate={(date) => setExamDate(assessment, date)}
          onStart={(ids, size) => void start(ids, size)}
          sessionActions={{
            onOpen: openSession,
            onRename: changeSessionName,
            onDelete: removeSession,
            onToggleStar: changeSessionStar,
            onRepractice: repracticeSession,
            removesAnswers: deleteRemovesAnswers,
          }}
          onReview={() => setPage("review")}
          onBrowse={() => setPage("library")}
          onAddQuestions={() => setAddOpen(true)}
        />
      ) : page === "library" ? (
        <Browse
          data={view}
          filters={filters}
          filtered={filtered}
          visible={visible}
          onShowMore={() => setVisible(visible + 40)}
          onChangeFilters={changeFilters}
          protectTests={protect}
          onAddQuestions={() => setAddOpen(true)}
          mutate={mutate}
        />
      ) : page === "review" ? (
        <Review
          data={view}
          protectTests={protect}
          dueIds={dueIds}
          onStart={startReview}
          onOpen={openSession}
        />
      ) : (
        <SettingsPage
          appearance={appearance}
          onOpenAppearance={() => setLookOpen(true)}
          preferences={{
            dueAgain,
            onDueAgain: setDueAgain,
            timerDefault,
            onTimerDefault: setTimerDefault,
            showCorrectExplanations,
            onShowCorrectExplanations: setShowCorrectExplanations,
            deleteRemovesAnswers,
            onDeleteRemovesAnswers: setDeleteRemovesAnswers,
            offerProtection: ownQuestions && info.protectedTests,
            exampleQuestions: offerExamples
              ? { checked: showExamples, onChange: setShowExamples }
              : undefined,
            originalQuestions: bothKinds
              ? { checked: includeOriginal, onChange: setIncludeOriginal }
              : undefined,
            protectedTests,
            onProtectedTests: (next) => {
              setProtectedTests(next);
              changeFilters({ ...filters, active: next ? "hide" : "include" });
            },
          }}
          maintenance={{
            data: view,
            busy,
            onAddPdfs: () => setAddOpen(true),
            onRemovePdf: removePdf,
            onReset: resetProgress,
            onRemoveQuestions: removeQuestions,
            onEraseEverything: eraseEverything,
          }}
        />
      )}
      {page === "data" && <AppFooter />}
      <AppearanceDrawer
        open={lookOpen}
        onClose={() => setLookOpen(false)}
        appearance={appearance}
      />
      <AddPdfsDialog
        open={addOpen}
        onClose={() => setAddOpen(false)}
        prepareSat={prepareSatPdfs}
        preparePaa={preparePaaPdfs}
        prepareTsi={prepareTsiPdfs}
        detect={detectPdf}
      />
    </AssessmentProvider>
  );
};
