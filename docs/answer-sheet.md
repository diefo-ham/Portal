# The answer sheet, Due again and Appearance

The December 2026 overhaul. Study rules, stored questions, answers, sessions and tests did not change; there was no data migration.

## The sheet

`answerSheet()` in `src/core/sheet.ts` turns the bank and the saved answers into rows, one per domain, in the bank's own order. `src/ui/Sheet/` draws them.

| Mark           | Meaning                                               |
| -------------- | ----------------------------------------------------- |
| Empty          | Not answered yet                                      |
| Filled         | The latest answer was right; it pales until it is due |
| Struck through | The latest answer was wrong                           |

- Each row is a button that picks that domain, the same choice as the Domain filter under **Choose your own set**.
- Rows are drawn on a canvas, so a bank of thousands stays light. Bubbles shrink to dots when a domain is large. The canvas is decoration: the button's label says the same in words.
- Hidden active questions are never drawn; a line says how many are left out.
- Marks made today are drawn in once on arrival. With reduced motion they are simply there.
- Results show the session's own strip.

## Due again

`src/core/schedule.ts` works out when to show a question again from the saved answers. Nothing is stored.

- First right answer: 1 day. Second: 3 days. After that, the last rest times an ease that starts at 2.5.
- A miss resets the question and lowers its ease by 0.2 (never under 1.3). It waits in Mistakes, not in Due again.
- A right answer before the rest is over restarts the same rest, so repeating a question the same evening does not push it weeks away.
- Days are calendar days in local time. A set holds at most 20 questions, the longest overdue first.
- **Settings → Study preferences → Bring questions back with Due again** hides the list, the count and the mentions on Practice. It is on by default.

## Appearance

The drawer (`src/ui/AppearanceDrawer.tsx`) sets an accent and background tint for the current test, and mode, text size, corners and heading font for all three. `palette()` turns an accent and a tint into every tinted color, darkening or lightening text until it reads at 4.5:1. `tests/palette.test.ts` checks a spread of accents and tints in both modes, and that `tokens.scss` matches the recipe.

## Phones

A question's page image is shown wide enough to read and slides sideways on an upright phone. **Fit to screen** shows all of it; the choice is remembered.

## Stored preferences

All in localStorage, all removed by Erase everything: `sat-look`, `sat-exam-dates`, `sat-due-again`, `sat-phone-fit`, beside the earlier `sat-theme` and `sat-pdf-original`.
