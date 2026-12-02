# 0019. Skill loadout per act

Status: Accepted
Date: 2026-11-30

## Context
Support gem links ([0018](0018-support-gem-links.md)) sit in the steps where the gems are found. Readers also want one place that shows which supports each skill uses, and which supports to get first.

## Decision
- Every act page has its own loadout, in a collapsible section above the act. It is open unless the reader closed it ([0016](0016-display-preferences.md)).
- The reader fills it from the whole catalog: skill or spirit gems, each with supports. A support can be a support gem or, for skills that trigger others, any skill gem, but not a spirit gem. It neither reads nor changes the picks and links in the steps.
- All supports of an act share one priority list, whatever their skill. The order within a skill follows it, so there is one order to maintain. New supports go last, and swapping a gem keeps its place.
- A skill holds up to 5 supports, each once. An act holds up to 12 skills and 40 supports. Extra ones in a link are dropped, with a notice.
- Loadouts are stored in the hash as `b=`, under the rules of [0017](0017-links-valid-for-one-patch.md): acts joined by `_`, each `<act>.<skills>.<supports>`. Skills are gem keys run together. Supports are run together by priority, each a skill position (one base-36 digit) and a gem key. `.<supports>` is left out when there are none.
- `b=` may be up to 1,000 characters; the other parts stay at 500.
- The section is built by `src/assets/app.js`, and stays hidden without JavaScript.

## Consequences
- Six full loadouts add about 900 characters to a link.
- Nothing is copied between acts or from the steps, so every loadout is built by hand.
- Nothing checks socket counts, whether a support fits its skill, or whether a skill can be triggered by it: the catalog has no data for either.
