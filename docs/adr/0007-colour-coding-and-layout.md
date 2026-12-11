# 0007. Colour coding instead of badges, zone bands, plain sidebar

Status: Accepted
Date: 2026-11-25
Updated: 2026-12-09 (zone sections and shape markers: [0020](0020-visual-refresh.md))

## Context

An earlier design put a badge column and reward badges on every step. It was cluttered and made the text harder to scan.

## Decision

- No badges. Colour on the text marks what matters ([0006](0006-inline-markup.md)).
- Each zone is a banded header with the name, a Waypoint / No waypoint / Town label and the layout cues. Steps follow as a bullet list.
- Helper text and choices go in notes under the step. Notes with a kind get a `↳` prefix; permanent and switchable notes also get a label. Locked (cannot be reverted) notes and buffs were removed on 2026-12-11, as the game no longer has them.
- The sidebar stays open on wide screens and collapses on narrow ones. It links every act and lists the zones of the open act ([0011](0011-one-page-per-act.md)).
- No active-zone highlighting. A scroll-based version never matched what the reader clicked.

## Consequences

- Colour carries meaning, so colour-blind readers rely on the wording.
- The sidebar has no "you are here" marker for zones.
