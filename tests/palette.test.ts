import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { contrast, oklch } from "../src/ui/colour";
import {
  DEFAULT_LOOKS,
  MAX_TINT,
  palette,
  PRESETS,
  type Look,
} from "../src/ui/palette";

const scss = readFileSync("src/ui/tokens.scss", "utf8");
const block = (selector: string) => {
  const start = scss.indexOf(`${selector} {`);
  expect(start, selector).toBeGreaterThanOrEqual(0);
  return scss.slice(start, scss.indexOf("\n}", start));
};

describe("the stylesheet's own colours", () => {
  it.each([
    ["SAT", false, ":root"],
    ["SAT", true, ':root[data-theme="dark"]'],
    ["PAA", false, ':root[data-assessment="PAA"]'],
    ["PAA", true, ':root[data-assessment="PAA"][data-theme="dark"]'],
    ["TSI", false, ':root[data-assessment="TSI"]'],
    ["TSI", true, ':root[data-assessment="TSI"][data-theme="dark"]'],
  ] as const)("are the recipe's for %s, dark %s", (test, dark, selector) => {
    const css = block(selector);
    for (const [name, value] of Object.entries(
      palette(DEFAULT_LOOKS[test], dark),
    ))
      expect(css).toContain(`${name}: ${value};`);
  });
});

describe("any accent and tint stays readable", () => {
  const accents = [
    ...PRESETS.map((p) => p.accent),
    ...Object.values(DEFAULT_LOOKS).map((l) => l.accent),
    ...Array.from({ length: 24 }, (_, i) => oklch(0.46, 0.12, i * 15)),
    // The exact picker allows anything.
    "#ffffff",
    "#ffff00",
    "#00ffff",
    "#ff0000",
    "#0000ff",
    "#808080",
    "#000000",
  ];
  const looks: Look[] = accents.flatMap((accent) =>
    [0, 8, 16, MAX_TINT].map((tint) => ({ accent, tint })),
  );
  // Fixed in tokens.scss, whatever the accent is.
  const verdicts = {
    light: ["#15632f", "#92361f"],
    dark: ["#89d298", "#f8a18a"],
  };

  it.each([false, true])("dark %s", (dark) => {
    const failures: string[] = [];
    for (const look of looks) {
      const c = palette(look, dark);
      const check = (text: string, on: string, least: number, what: string) => {
        const ratio = contrast(text, on);
        if (ratio < least)
          failures.push(
            `${look.accent} ${look.tint}% ${what}: ${ratio.toFixed(2)}`,
          );
      };
      for (const ground of [
        "--bg",
        "--bg-deep",
        "--paper",
        "--surface",
        "--surface-hover",
        "--surface-selected",
      ])
        for (const text of ["--ink", "--muted", "--accent"])
          check(c[text], c[ground], 4.5, `${text} on ${ground}`);
      check(c["--on-accent"], c["--accent"], 4.5, "text on accent");
      check(c["--on-accent"], c["--accent-hover"], 4.5, "text on accent hover");
      check(c["--control-border"], c["--paper"], 3, "control edge");
      for (const verdict of verdicts[dark ? "dark" : "light"])
        check(verdict, c["--paper"], 4.5, `verdict ${verdict}`);
    }
    expect(failures.slice(0, 12)).toEqual([]);
  });
});
