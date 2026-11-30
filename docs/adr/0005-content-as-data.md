# 0005. Content as JSON data, gem slots on steps

Status: Accepted
Date: 2026-11-25
Updated: 2026-11-29

## Context
Content is edited far more often than code. Gem slots were first listed in a separate `gemSlots` array, so adding a reward meant editing two places.

## Decision
- One JSON file per act, with zones and steps in route order. An act that is not written yet is a file with one `pending` zone, so its page and navigation already exist.
- A gem slot is an object on the step that awards it.
- Permanent rewards go inline in the step text ([0006](0006-inline-markup.md)), and helper text and choices go in the step's notes ([0015](0015-choice-notes.md)).
- Only fields that are used exist. `lib/validate.js` whitelists every act, zone, step, note and gem field and rejects the rest.

The format is described in the [content guide](../content-guide.md).

## Consequences
- An act reads top to bottom, and the slot sits next to the text it belongs to.
- Adding a field means touching the validator, usually the template and, for editable fields, `lib/edit-api.js` and the editor.
