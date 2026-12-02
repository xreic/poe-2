# 0016. Display preferences: theme and text size

Status: Accepted
Date: 2026-11-29
Updated: 2026-11-30

## Context
The guide is read next to the game, on different screens. A theme that only followed the system and a fixed text size gave the reader no control. Preferences belong to a reader, not to a shared link.

## Decision
- Two themes, Ember (dark) and Ember Light, are token sets chosen by `<html data-theme>`. With nothing saved the page follows the OS; the header toggle overrides it.
- A five-step slider (80, 90, 100, 115 and 130%) scales the text of `.content` only, through `<html data-textsize>`. The header, sidebar and footer keep their size, and the line being read stays in place.
- Both are kept in `localStorage` (`poe-theme`, `poe-textsize`) and applied by an inline script in `<head>` before first paint. If storage is unavailable they still work for the current page.
- Whether the loadout ([0019](0019-loadout.md)) is open is kept as `poe-loadout`, one setting for all acts, applied by `app.js`.
- Every text and keyword colour must reach WCAG AA (4.5:1) on its theme's backgrounds. Every font size must use a `--fs-*` token. Tests enforce both.

## Consequences
- Preferences never appear in a link and are not shared across browsers.
- A new colour or font size has to fit the tokens. A new colour token must also be added to the list in `tests/contrast.test.js` to be checked.
