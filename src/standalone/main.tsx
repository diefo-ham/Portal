import React from "react";
import { createRoot } from "react-dom/client";
import { CalculatorSurface } from "@/src/calculator/CalculatorSurface";
import {
  emptyCalculator,
  validateCalculator,
  withBlankExpression,
} from "@/src/calculator/model";
import {
  applyAppearance,
  readTheme,
  saveAppearance,
} from "@/src/ui/appearance";
import { focusClickedControls } from "@/src/focusClicks";
import { readJson, writeJson } from "@/src/utils/storage";
import type { CalculatorState } from "@/src/types/calculator";
import "../ui/styles.scss";
import "../ui/refresh.scss";
import "../calculator/layout.scss";
import "./standalone.scss";

/** The standalone page keeps one workspace in this browser's local storage. */
const stateKey = "calculator-standalone-state";

function load(): CalculatorState {
  try {
    return withBlankExpression(validateCalculator(readJson(stateKey)));
  } catch {
    return withBlankExpression(emptyCalculator());
  }
}

function Standalone() {
  const [state, setState] = React.useState(load);
  const [theme, setTheme] = React.useState(readTheme);
  const latest = React.useRef(state);
  const dirty = React.useRef(false);
  const flush = React.useCallback(() => {
    if (dirty.current) {
      writeJson(stateKey, latest.current);
      dirty.current = false;
    }
  }, []);
  const change = (next: CalculatorState) => {
    next = withBlankExpression(next);
    latest.current = next;
    dirty.current = true;
    setState(next);
  };
  React.useEffect(() => {
    if (!dirty.current) return;
    const timer = setTimeout(flush, 350);
    return () => clearTimeout(timer);
  }, [state, flush]);
  React.useEffect(() => {
    const hidden = () => document.hidden && flush();
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", hidden);
    return () => {
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", hidden);
      flush();
    };
  }, [flush]);
  return (
    <div className="calculator-sheet standalone-calculator">
      <header className="calc-window-heading">
        <div className="calc-drag-handle">
          <h2>Calculator</h2>
        </div>
        <label className="standalone-theme">
          <span>Theme</span>
          <select
            value={theme}
            onChange={(e) => {
              const next = e.target.value as typeof theme;
              setTheme(next);
              saveAppearance(next, false);
            }}
          >
            <option value="auto">Match device</option>
            <option value="light">Light</option>
            <option value="dark">Dark</option>
          </select>
        </label>
        <button
          className="text-button"
          onClick={() => {
            change(emptyCalculator());
            requestAnimationFrame(() =>
              document
                .querySelector<HTMLElement>(".offline-workspace textarea")
                ?.focus(),
            );
          }}
        >
          Clear calculator
        </button>
      </header>
      <CalculatorSurface state={state} onChange={change} />
    </div>
  );
}

applyAppearance();
focusClickedControls();
createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <Standalone />
  </React.StrictMode>,
);
