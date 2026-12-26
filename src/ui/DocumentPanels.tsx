import { useEffect, useState } from "react";
import { usePersistedBoolean } from "@/src/helpers/usePersistedBoolean";
import { usePhoneReading } from "./usePhoneReading";
import type { DocumentPanel, Question } from "../core/model";
import { readAsset } from "../storage/database";
import { useT } from "./i18n";
import { RotateHint } from "./RotateHint";
function Panel({ panel }: { panel: DocumentPanel }) {
  const t = useT();
  const [src, setSrc] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    let alive = true;
    let url = "";
    if (!panel.src) {
      setError(
        t(
          "Original PDF image is unavailable. Reload to retry importing the local library.",
        ),
      );
      return;
    }
    if (panel.src.startsWith("data:")) {
      setSrc(panel.src);
      return;
    }
    setSrc("");
    setError("");
    readAsset(panel.src.slice(6))
      .then((blob) => {
        if (!blob)
          throw new Error(
            t(
              "Original PDF image is unavailable. Reload to retry importing the local library.",
            ),
          );
        if (alive) {
          url = URL.createObjectURL(blob);
          setSrc(url);
        }
      })
      .catch((e) => {
        if (alive) setError(e.message);
      });
    return () => {
      alive = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [panel.src, t]);
  return (
    <div className="pdf-panel">
      {error ? (
        <p role="alert">{error}</p>
      ) : src ? (
        <img
          src={src}
          alt={panel.alt}
          width={panel.width}
          height={panel.height}
        />
      ) : (
        <p className="muted small">{t("Loading original PDF content…")}</p>
      )}
    </div>
  );
}
export type DocumentPanelsProps = {
  question: Question;
  kind: "question" | "rationale";
};

export const DocumentPanels = ({ question, kind }: DocumentPanelsProps) => {
  const t = useT();
  const phone = usePhoneReading();
  const [fit, setFit] = usePersistedBoolean("sat-phone-fit", false);
  // On an upright phone the page is shown large enough to read and slides
  // sideways; Fit shows all of it at once, small.
  const slides = phone && !fit;
  return (
    <>
      {kind === "question" && <RotateHint />}
      {phone && (
        <p className="phone-reading small">
          <span className="muted">
            {slides
              ? t("Slide sideways to read.")
              : t("Showing the whole page.")}
          </span>
          <button className="text-button" onClick={() => setFit(!fit)}>
            {slides ? t("Fit to screen") : t("Larger text")}
          </button>
        </p>
      )}
      <div
        className={`pdf-document ${slides ? "slides" : ""}`}
        // A region that scrolls must be reachable without a touch screen.
        role={slides ? "region" : undefined}
        tabIndex={slides ? 0 : undefined}
        aria-label={
          kind === "question"
            ? t("Original PDF question")
            : t("Original PDF explanation")
        }
      >
        {(question.document?.[kind] ?? []).map((panel, i) => (
          <Panel panel={panel} key={panel.src + i} />
        ))}
      </div>
    </>
  );
};
