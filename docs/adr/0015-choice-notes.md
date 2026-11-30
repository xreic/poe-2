# 0015. Choice notes

Status: Accepted
Date: 2026-11-29

## Context
Some rewards are a pick-one choice, and some of those cannot be reverted. As plain text, a reader could not record which option they took or plan to take.

## Decision
- A note can have `options` (at least two) and an `id`. It must have a kind, and its lead-in text is optional.
- The build renders a `<select>`. `app.js` hides it and shows one button per option: the pick is bold, the others are struck through, and clicking the pick again clears it. The select stays the source of truth.
- Options are shown as plain text, without markup colours.
- Picks are stored in the hash as `c=`, e.g. `c=n4.1_n5.0`: the note id, a dot and the option's position from 0.
- An id has the same form as a slot key and shares its namespace ([0017](0017-links-valid-for-one-patch.md)). Edit mode assigns the first id from `n0` up that is not in use, which can be one that was just deleted.

## Consequences
- A choice can be shared in the same link as the gem picks.
- Picks are stored by position, so reordering, inserting or removing options can change what links from the same patch mean. Changing an option's wording does not.
- The choices of all acts are checked on every page, so picks for other acts are kept and unknown ones are dropped.
