# 0006. Inline `{kind|text}` markup

Status: Accepted
Date: 2026-11-25
Updated: 2026-11-29

## Context
Step text needs coloured keywords and a few text styles without per-step HTML or badges.

## Decision
- The syntax is `{kind|text}`. It nests, and the innermost pair is replaced first.
- One renderer, `lib/rich.js`, serves the page build and the edit-mode preview. Text is HTML-escaped before markup is replaced.
- The gem picker is placed after the first `{gem|...}` of a step with a gem slot, or at the end if there is none. `gem-text` looks the same but never gets a picker.
- `plain()` strips the markup where spans cannot be used (choice options).
- An unknown kind renders as plain text. The validator rejects unknown kinds and stray braces.

The kinds are listed in the [content guide](../content-guide.md#markup).

## Consequences
- Authors write one string per step and no HTML.
- A new kind needs entries in `lib/rich.js` and `lib/validate.js`, a style if it is a keyword, a test, and a toolbar button in `src/edit-assets/edit.js` if it should be there.
- Marked-up text cannot contain `{`, `}` or `|`.
