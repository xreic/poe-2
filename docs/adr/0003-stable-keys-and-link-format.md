# 0003. Stable 2-character keys and the `v3` link format

Status: Superseded by 0017
Date: 2026-11-25
Updated: 2026-11-29

## Context
A saved link has to keep working when gems are renamed, reordered or added. Earlier attempts broke: numeric ids shifted when lists changed, and hashed names broke on every rename.

## Decision
- Every gem and every gem slot has a stored `key`: two characters of base 36 (`0-9a-z`), assigned once and never changed or reassigned.
- A code is `v3` followed by one 4-character token per pick (slot key, then gem key), e.g. `v3-0103-0301`.
- Gem keys are unique across the catalog. Slot keys are unique across the whole site and share one namespace, including `retiredKeys`, with choice note ids ([0015](0015-choice-notes.md)). Gem keys and slot keys are independent lists.
- A key in an act's `retiredKeys` may not be used by a live slot or choice note.
- Decoding drops a token whose slot or gem no longer exists, or whose gem is no longer eligible for the slot.
- Before launch, the keys of removed slots do not have to be retired. They are still not reused: new slots take the next unused key in the [content guide](../content-guide.md#gem-slots).

## Consequences
- Renaming a gem or moving a slot to another zone never breaks a link.
- Removing a gem or slot silently drops that pick.
- Two characters give 1,296 values per list. A catalog past that needs 3-character keys and a `v4` prefix.
- Slot keys are assigned by hand, and nothing detects the reuse of a removed key that was not retired.
