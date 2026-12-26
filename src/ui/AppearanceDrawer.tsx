import {
  useEffect,
  useRef,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import { assessmentInfo } from "../core/assessments";
import { lookFor } from "./appearance";
import { hueOf, mix, oklch } from "./colour";
import { useAssessment, useT } from "./i18n";
import { MAX_TINT, PRESETS } from "./palette";
import type { Appearance } from "./useAppearance";

export type AppearanceDrawerProps = {
  open: boolean;
  onClose: () => void;
  appearance: Appearance;
};

/** The ring itself, drawn in even hue steps so no colour takes more room. */
const RING = `conic-gradient(${Array.from({ length: 13 }, (_, i) =>
  oklch(0.62, 0.14, i * 30),
).join(",")})`;

function Segments<T extends string>({
  title,
  value,
  options,
  onChange,
}: {
  title: string;
  value: T;
  options: readonly (readonly [T, string])[];
  onChange: (value: T) => void;
}) {
  return (
    <>
      <h3>{title}</h3>
      <div className="drawer-segments" role="group" aria-label={title}>
        {options.map(([id, label]) => (
          <button
            key={id}
            aria-pressed={value === id}
            onClick={() => onChange(id)}
          >
            {label}
          </button>
        ))}
      </div>
    </>
  );
}

/**
 * Colour, tint, mode, text size, corners and headings. The page stays visible
 * behind it, so every choice shows at once.
 */
export const AppearanceDrawer = ({
  open,
  onClose,
  appearance,
}: AppearanceDrawerProps): ReactNode => {
  const t = useT();
  const assessment = useAssessment();
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (open && !dialog.current?.open) dialog.current?.showModal();
    else if (!open && dialog.current?.open) dialog.current.close();
  }, [open]);
  const { preferences } = appearance;
  const look = lookFor(preferences, assessment);
  const hue = hueOf(look.accent);
  const setHue = (next: number) =>
    appearance.setLook({
      ...look,
      accent: oklch(0.46, 0.12, (next + 360) % 360),
    });
  const fromPointer = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - box.left - box.width / 2;
    const y = event.clientY - box.top - box.height / 2;
    setHue((Math.atan2(x, -y) * 180) / Math.PI);
  };
  const turn = (event: KeyboardEvent) => {
    const step = {
      ArrowRight: 5,
      ArrowUp: 5,
      ArrowLeft: -5,
      ArrowDown: -5,
    }[event.key];
    if (step === undefined) return;
    event.preventDefault();
    setHue(hue + step);
  };
  const presetNames: Record<string, string> = {
    Sage: t("Sage"),
    Harbor: t("Harbor"),
    Clay: t("Clay"),
    Plum: t("Plum"),
    Rose: t("Rose"),
    Ink: t("Ink"),
  };
  return (
    <dialog
      ref={dialog}
      className="look-drawer"
      aria-labelledby="look-title"
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      {open && (
        <div className="look-body">
          <header>
            <h2 id="look-title">{t("Appearance")}</h2>
            <button
              className="look-close"
              aria-label={t("Close appearance")}
              onClick={onClose}
            >
              ×
            </button>
          </header>
          <h3>{t("Presets")}</h3>
          <div className="look-presets">
            {PRESETS.map((preset) => (
              <button
                key={preset.name}
                aria-pressed={
                  preset.accent === look.accent && preset.tint === look.tint
                }
                onClick={() =>
                  appearance.setLook({
                    accent: preset.accent,
                    tint: preset.tint,
                  })
                }
              >
                <span
                  className="look-tile"
                  aria-hidden="true"
                  style={
                    {
                      "--tile": mix(
                        preset.accent,
                        (preset.tint + 8) / 100,
                        "#f3f4f1",
                      ),
                      "--bar": preset.accent,
                    } as CSSProperties
                  }
                />
                {presetNames[preset.name]}
              </button>
            ))}
          </div>
          <h3>{t("Color")}</h3>
          <div className="look-colour">
            <div
              className="look-ring"
              role="slider"
              tabIndex={0}
              aria-label={t("Accent hue")}
              aria-valuemin={0}
              aria-valuemax={359}
              aria-valuenow={Math.round(hue) % 360}
              style={{ "--ring": RING } as CSSProperties}
              onKeyDown={turn}
              onPointerDown={(event) => {
                event.currentTarget.setPointerCapture(event.pointerId);
                fromPointer(event);
              }}
              onPointerMove={(event) => {
                if (event.currentTarget.hasPointerCapture(event.pointerId))
                  fromPointer(event);
              }}
            >
              <span
                className="look-knob"
                style={{
                  left: `${50 + 42.5 * Math.sin((hue * Math.PI) / 180)}%`,
                  top: `${50 - 42.5 * Math.cos((hue * Math.PI) / 180)}%`,
                  background: look.accent,
                }}
              />
            </div>
            <div>
              <b>{look.accent.toUpperCase()}</b>
              <p className="small muted">
                {t("Drag around the ring, or use the arrow keys.")}
              </p>
              <label className="ghost look-exact">
                <input
                  type="color"
                  aria-label={t("Exact color")}
                  value={look.accent}
                  onChange={(event) =>
                    appearance.setLook({
                      ...look,
                      accent: event.target.value.toLowerCase(),
                    })
                  }
                />
                <span aria-hidden="true">{t("Exact color")}</span>
              </label>
            </div>
          </div>
          <p className="small muted">
            {t(
              "Color is for {name} only; each test keeps its own. A color too pale to read is deepened.",
              { name: assessmentInfo(assessment).name },
            )}
          </p>
          <h3>
            <label htmlFor="look-tint">{t("Background tint")}</label>
            <span>{look.tint}%</span>
          </h3>
          <input
            id="look-tint"
            type="range"
            min={0}
            max={MAX_TINT}
            step={1}
            value={look.tint}
            onChange={(event) =>
              appearance.setLook({ ...look, tint: Number(event.target.value) })
            }
          />
          <div className="look-ends small muted" aria-hidden="true">
            <span>{t("Paper")}</span>
            <span>{t("Wash")}</span>
          </div>
          <Segments
            title={t("Mode")}
            value={appearance.theme}
            onChange={appearance.setTheme}
            options={[
              ["auto", t("Auto")],
              ["light", t("Day")],
              ["dark", t("Night")],
            ]}
          />
          <Segments
            title={t("Text size")}
            value={preferences.size}
            onChange={(size) => appearance.change({ size })}
            options={[
              ["small", t("Small")],
              ["regular", t("Regular")],
              ["large", t("Large")],
            ]}
          />
          <Segments
            title={t("Corners")}
            value={preferences.corners}
            onChange={(corners) => appearance.change({ corners })}
            options={[
              ["crisp", t("Crisp")],
              ["soft", t("Soft")],
              ["round", t("Round")],
            ]}
          />
          <Segments
            title={t("Headings")}
            value={preferences.headings}
            onChange={(headings) => appearance.change({ headings })}
            options={[
              ["serif", t("Serif")],
              ["sans", t("Sans")],
            ]}
          />
          <div className="look-foot">
            <button className="ghost" onClick={appearance.reset}>
              {t("Reset to default")}
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
};
