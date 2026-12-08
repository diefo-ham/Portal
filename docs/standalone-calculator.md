# Standalone calculator

A copy of the portal's graphing calculator in one file, to share with someone who does not have the portal.

```bash
npm run build:standalone
```

This writes `dist-standalone/`:

- `calculator.html` — the whole calculator (about 2.8 MB, 1.5 MB gzipped). Double-click it, or put it on any static host. No server, no install, no internet.
- `THIRD-PARTY-NOTICES.txt` — licenses of everything bundled in. Send it along with the HTML.

## Same calculator, not a copy of it

It is a second build of the same source (`src/calculator/`, with the portal's own styles). A fix to the calculator reaches both on the next build. The standalone shell is `src/standalone/main.tsx`: the calculator filling the page, a theme choice, and Clear calculator. Everything tied to the portal (questions, sessions, the floating window and its resizing, the `\` shortcut, the keypad calculators) is left out.

## Privacy and offline

- The script and styles are inlined and the fonts are `data:` URLs. A Content Security Policy pinned to the exact script (`default-src 'none'`, `connect-src 'none'`) means the page cannot make a request even if some code tried.
- The workspace is saved in that browser's local storage under `calculator-standalone-state` (the theme under `sat-theme`). Nothing leaves the device. Different files or hosts keep separate workspaces.
- No portal data, question, example or progress is included (`publicDir` is off in `vite.standalone.config.ts`).

## Licenses when you share it

The calculator code is MIT. DesQuill, the formula editor, is MPL-2.0, and its unmodified source is in `vendor/desquill`; point people to this repository for the source. Keep `THIRD-PARTY-NOTICES.txt` with the file.

This is the portal's own calculator, not the hosted Desmos calculator, which is not part of the portal and cannot be shared.
