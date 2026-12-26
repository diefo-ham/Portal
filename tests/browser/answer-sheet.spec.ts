import { expect, test, type Page } from "@playwright/test";

// The real first run: the bundled example questions, nothing answered.
test.use({ storageState: { cookies: [], origins: [] } });

const DAY = 86_400_000;

type Stored = {
  questions: { id: string; assessment?: string; domain?: string }[];
  attempts: unknown[];
  sessions: { name?: string; questionIds: string[] }[];
};

/** Reads the study state, or adds answers to it, straight in the database. */
const database = (
  page: Page,
  add: { index: number; daysAgo: number; correct: boolean }[] = [],
) =>
  page.evaluate(async (answers) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open("sat-study-local", 2);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const state = await new Promise<Stored>((resolve) => {
      const request = db
        .transaction("state")
        .objectStore("state")
        .get("current");
      request.onsuccess = () => resolve(request.result);
    });
    const sat = state.questions.filter(
      (q) => (q.assessment ?? "SAT") === "SAT",
    );
    for (const { index, daysAgo, correct } of answers)
      state.attempts.push({
        id: `seed-${index}`,
        questionId: sat[index].id,
        assessment: "SAT",
        answer: "A",
        correct,
        durationMs: 1000,
        submittedAt: new Date(Date.now() - daysAgo * 86_400_000).toISOString(),
      });
    if (answers.length)
      await new Promise<void>((resolve) => {
        const tx = db.transaction("state", "readwrite");
        tx.objectStore("state").put(state, "current");
        tx.oncomplete = () => resolve();
      });
    db.close();
    return state;
  }, add);

const row = (page: Page, name: RegExp) =>
  page.locator(".answer-sheet").getByRole("button", { name });

async function openHome(page: Page) {
  await page.goto("/#/sat");
  await expect(page.locator(".answer-sheet")).toBeVisible();
}

test("a row on the sheet picks its domain, together with the filter below it", async ({
  page,
}) => {
  await openHome(page);
  await expect(page.getByText("0 of 120 questions answered")).toBeVisible();
  const algebra = row(page, /^Algebra:/);
  await expect(algebra).toHaveAttribute("aria-pressed", "false");
  await algebra.click();
  await expect(algebra).toHaveAttribute("aria-pressed", "true");
  const total = (await algebra.getAttribute("aria-label"))!.match(
    /0 of (\d+) answered/,
  )![1];
  await expect(page.getByText(`Max ${total}`, { exact: true })).toBeVisible();
  await page.getByText(/^Choose your own set/).click();
  await expect(
    page.getByRole("button", { name: "Domain: Algebra" }),
  ).toBeVisible();

  // Picking a row from the other part moves on from the chosen part.
  await page
    .getByRole("group", { name: "Section" })
    .getByRole("button", { name: "Math", exact: true })
    .click();
  await row(page, /^Craft and Structure:/).click();
  await expect(
    page
      .getByRole("group", { name: "Section" })
      .locator('[aria-pressed="true"]'),
  ).toHaveCount(0);
  await row(page, /^Craft and Structure:/).click();
  await algebra.click();
  await expect(page.getByText("Max 120", { exact: true })).toBeVisible();

  // The answer shows on the sheet afterwards. (Math can ask for a typed number.)
  await row(page, /^Craft and Structure:/).click();
  await page.getByRole("textbox", { name: "Session size" }).fill("1");
  await page.getByRole("button", { name: "Start practice" }).click();
  await page.getByRole("radio").first().check({ force: true });
  await page.getByRole("button", { name: "Check answer" }).click();
  await expect(page.locator(".feedback")).toBeVisible();
  await page.getByRole("button", { name: "← Exit", exact: true }).click();
  await expect(row(page, /^Craft and Structure: 1 of/)).toContainText(
    "last here",
  );
  await expect(page.getByText("1 of 120 questions answered")).toBeVisible();
});

test("questions answered right come back as Due again; a miss does not; the switch hides it all", async ({
  page,
}) => {
  await openHome(page);
  await database(page, [
    { index: 0, daysAgo: 5, correct: true },
    { index: 1, daysAgo: 2, correct: true },
    { index: 2, daysAgo: 0, correct: true },
    { index: 3, daysAgo: 5, correct: false },
  ]);
  await page.reload();
  await expect(
    page.getByText("2 questions you got right a while ago are due again."),
  ).toBeVisible();
  await expect(page.locator(".nav-count")).toHaveText("2");
  const before = await database(page);

  await page.getByRole("button", { name: "Review", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Due again" })).toBeVisible();
  await expect(
    page.getByText(/Right answers return after 1 day/),
  ).toBeVisible();

  // Off: no list, no count, and nothing stored has changed.
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  const toggle = page.getByLabel("Bring questions back with Due again");
  await expect(toggle).toBeChecked();
  await toggle.uncheck();
  await expect(page.locator(".nav-count")).toHaveCount(0);
  await page.reload();
  await expect(page.getByText(/due again/i)).toHaveCount(0);
  await page.getByRole("button", { name: "Review", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Due again" })).toHaveCount(0);
  expect(await database(page)).toEqual(before);

  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await toggle.check();
  await page.getByRole("button", { name: "Review", exact: true }).click();
  await page.getByRole("button", { name: "Practice 2 due" }).click();
  await expect(page.getByText("Question 1 of 2")).toBeVisible();
  const { sessions, questions } = await database(page);
  const sat = questions.filter((q) => (q.assessment ?? "SAT") === "SAT");
  expect([...sessions.at(-1)!.questionIds].sort()).toEqual(
    [sat[0].id, sat[1].id].sort(),
  );
  expect(sessions.at(-1)!.name).toBe("Due again");
});

test("the exam date is set, counted, kept per test and removed by the person", async ({
  page,
}) => {
  await openHome(page);
  await page.getByRole("button", { name: "Set your SAT date" }).click();
  const field = page.getByLabel("Exam date");
  await expect(field).toBeFocused();
  await expect(page.getByRole("button", { name: "Save date" })).toBeDisabled();
  const date = await page.evaluate((ms) => {
    const d = new Date(Date.now() + ms);
    const two = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
  }, 30 * DAY);
  await field.fill(date);
  await page.getByRole("button", { name: "Save date" }).click();
  const chip = page.getByRole("button", { name: /days to the SAT/ });
  await expect(chip).toBeFocused();
  await expect(chip).toContainText(/^(29|30|31) days to the SAT$/);
  await page.reload();
  await expect(chip).toBeVisible();

  await page.getByRole("button", { name: "Switch to PAA" }).click();
  await expect(
    page.getByRole("button", { name: "Pon la fecha de tu PAA" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Cambiar a SAT" }).click();
  await chip.click();
  await page.keyboard.press("Escape");
  await expect(field).toHaveCount(0);
  await chip.click();
  await page.getByRole("button", { name: "Remove date" }).click();
  await expect(
    page.getByRole("button", { name: "Set your SAT date" }),
  ).toBeVisible();
});

test("the Appearance drawer recolours only the current test and is remembered", async ({
  page,
}) => {
  // Firefox rounds a computed size to 1/64 of a pixel, so 17.6 reads 17.5938.
  const expectLargeText = () =>
    expect
      .poll(() =>
        page.evaluate(() =>
          parseFloat(getComputedStyle(document.documentElement).fontSize),
        ),
      )
      .toBeCloseTo(17.6, 1);
  await openHome(page);
  const token = (name: string) =>
    page.evaluate(
      (key) =>
        getComputedStyle(document.documentElement).getPropertyValue(key).trim(),
      name,
    );
  const before = { accent: await token("--accent"), bg: await token("--bg") };
  await page.getByRole("button", { name: "Appearance", exact: true }).click();
  const drawer = page.getByRole("dialog", { name: "Appearance" });
  await expect(drawer).toBeVisible();
  await drawer.getByRole("button", { name: "Clay" }).click();
  expect(await token("--accent")).not.toBe(before.accent);
  expect(await token("--bg")).not.toBe(before.bg);

  // The ring: arrow keys turn it, and so does a drag.
  const ring = drawer.getByRole("slider", { name: "Accent hue" });
  await ring.focus();
  const hue = Number(await ring.getAttribute("aria-valuenow"));
  await page.keyboard.press("ArrowRight");
  expect(Number(await ring.getAttribute("aria-valuenow"))).toBeGreaterThan(hue);
  const box = (await ring.boundingBox())!;
  await page.mouse.move(box.x + box.width - 8, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height - 8);
  await page.mouse.up();
  await expect
    .poll(async () => Number(await ring.getAttribute("aria-valuenow")))
    .toBeGreaterThan(170);
  expect(Number(await ring.getAttribute("aria-valuenow"))).toBeLessThan(190);

  await drawer.getByLabel("Background tint").fill("20");
  await drawer.getByRole("button", { name: "Large" }).click();
  await drawer.getByRole("button", { name: "Round" }).click();
  await drawer.getByRole("button", { name: "Sans" }).click();
  await drawer.getByRole("button", { name: "Night" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expectLargeText();
  await expect(page.locator("h1")).toHaveCSS("font-family", /Instrument Sans/);
  const chosen = await token("--accent");
  await page.keyboard.press("Escape");
  await expect(drawer).toHaveCount(0);

  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  expect(await token("--accent")).toBe(chosen);
  // Another test keeps its own colour, and shares the rest.
  await page.getByRole("button", { name: "Switch to TSI" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-assessment", "TSI");
  await expect.poll(() => token("--accent")).not.toBe(chosen);
  await expectLargeText();
  await page.getByRole("button", { name: "Switch to SAT" }).click();
  await expect.poll(() => token("--accent")).toBe(chosen);

  await page.getByRole("button", { name: "Appearance", exact: true }).click();
  await drawer.getByRole("button", { name: "Reset to default" }).click();
  await drawer.getByRole("button", { name: "Day" }).click();
  await expect.poll(() => token("--accent")).toBe(before.accent);
  await expect.poll(() => token("--bg")).toBe(before.bg);
  // A press on the page behind closes it, once the theme's cross-fade is over.
  await expect(async () => {
    await page.mouse.click(200, 400);
    await expect(drawer).toHaveCount(0, { timeout: 500 });
  }).toPass();
});

test.describe("on a phone", () => {
  test.use({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });

  test("every control on every page can be reached and nothing overflows", async ({
    page,
  }) => {
    await openHome(page);
    await database(page, [
      { index: 0, daysAgo: 5, correct: true },
      { index: 3, daysAgo: 5, correct: false },
    ]);
    await page.reload();
    const problems: string[] = [];
    for (const name of ["Practice", "Review", "Browse", "Tests", "Settings"]) {
      await page.getByRole("button", { name, exact: true }).first().tap();
      await expect(page.locator("main.page")).toBeVisible();
      if (name === "Practice")
        await page.getByText(/^Choose your own set/).tap();
      problems.push(
        ...(await page.evaluate((where) => {
          const found: string[] = [];
          if (document.documentElement.scrollWidth > innerWidth)
            found.push(`${where}: wider than the screen`);
          for (const element of document.querySelectorAll<HTMLElement>(
            "button, select, summary, input",
          )) {
            if (!element.checkVisibility() || element.matches(":disabled"))
              continue;
            element.scrollIntoView({ block: "center", inline: "center" });
            const box = element.getBoundingClientRect();
            if (!box.width || !box.height) continue;
            const hit = document.elementFromPoint(
              box.x + box.width / 2,
              box.y + box.height / 2,
            );
            if (
              !hit ||
              !(
                element.contains(hit) ||
                hit.contains(element) ||
                hit.closest("label")?.contains(element)
              )
            )
              found.push(
                `${where}: ${element.getAttribute("aria-label") ?? element.textContent} is covered by ${hit?.className}`,
              );
          }
          scrollTo(0, 0);
          return found;
        }, name)),
      );
    }
    expect(problems).toEqual([]);
  });
});
