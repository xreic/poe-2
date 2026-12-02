# 0018. Support gem links

Status: Accepted
Date: 2026-11-30

## Context
A reader can pick what each uncut support gem becomes, but a support only matters together with the skill it goes into, and the guide had no place to record that.

## Decision
- Once a support gem is picked, a chain icon button appears after its picker. It opens the popover of [0008](0008-searchable-gem-popover.md), and the line then reads `linked to Gem Name`.
- The target is a free choice: any skill or spirit gem in the catalog, of any tier, grouped by tier, then those that cannot be cut by source. It does not depend on the gems picked at rewards and does not change with them, so a support can be linked to a skill gained elsewhere.
- Changing the support keeps its link, and clearing the support removes it.
- Links are stored in the hash as `l=`: one token per link (support slot key, then linked gem key), joined by `-`. They follow the rules of [0017](0017-links-valid-for-one-patch.md). A token that does not join a picked support to an existing skill or spirit gem is dropped, with a notice.
- The button is built by `src/assets/app.js`, so the generated HTML does not change.

## Consequences
- A link can name a gem the reader has not picked, and stays as it is when a reward's gem changes.
- Links without `l=` keep working.
- Nothing checks socket counts or whether the support fits the skill: the catalog has no data for either.
