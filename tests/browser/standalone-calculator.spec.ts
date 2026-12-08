import { existsSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { expect, test } from "@playwright/test";
import { enterExpression } from "./math-input";

// Needs `npm run build:standalone` first; skipped when the file is not there.
const file = join(import.meta.dirname, "../../dist-standalone/calculator.html");
test.skip(!existsSync(file), "run npm run build:standalone first");

test("the standalone file graphs from disk and makes no request", async ({
  page,
}) => {
  const requests: string[] = [];
  const problems: string[] = [];
  page.on("request", (request) => requests.push(request.url()));
  page.on("console", (m) => m.type() === "error" && problems.push(m.text()));
  page.on("pageerror", (error) => problems.push(error.message));
  await page.goto(pathToFileURL(file).href);
  await enterExpression(page, 1, "y=x^2-4");
  await enterExpression(page, 2, "345*.17");
  await expect(page.locator(".graph-plane path").first()).toBeVisible();
  await expect(page.getByText("= 58.65")).toBeVisible();
  // The workspace is kept for the next visit.
  await expect
    .poll(() => page.evaluate(() => localStorage.length))
    .toBeGreaterThan(0);
  await page.reload();
  await expect(page.getByText("= 58.65")).toBeVisible();
  expect(requests.filter((url) => !url.startsWith("file:"))).toEqual([]);
  expect(problems).toEqual([]);
});
