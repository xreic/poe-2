# 0020. Visual refresh: square zone sections and shape markers

Status: Accepted
Date: 2026-12-09

## Context

With the features done, the look was reviewed against three mockups: a dark-fantasy style ("Forge"), a neutral app style ("Slate") and a tightened version of the current design ("Ember polish"). The chosen design takes parts of each. The guide stays on Eleventy: the change is CSS and markup only.

## Decision

- Keep the Ember palette and fonts ([0016](0016-display-preferences.md)). No colour token changed, so the contrast rules are unchanged.
- Each zone is a square section on `--surface` with a border and a drop shadow (`--shadow`). The band keeps its flat tint and heavy top rule. The corner triangle is removed for now. No gradients.
- No rounded corners: loadout, popovers, toasts, buttons and the text-size slider are square. The one exception is the round sun/moon theme toggle in the header.
- Zone kind is a symbol after the zone name: a filled hexagon for Waypoint, a hollow one for No waypoint, a house for Town. The zone head no longer shows the word; it stays as screen-reader text and a tooltip, and a legend under the act heading explains every symbol. This replaces the waypoint label of [0007](0007-colour-coding-and-layout.md). Steps get diamond bullets, hollow for optional steps, which now read "Optional". Loadout gems are diamonds: filled for the skill, hollow for its supports, joined by a line.
- Shapes are SVG masks held in `--m-*` tokens, so they take any token colour and need no image files.
- The header reads "PoE 2 Campaign Guide / Act 1 / The Grelwood". The act and zone are plain muted text that open menus of all acts and of the act's zones. The zone part names the zone last jumped to ("Zones" before that) and does not follow scrolling ([0007](0007-colour-coding-and-layout.md)).
- Sidebar zone links are muted and light up on hover; the open act has a tinted block and an accent bar. There is still no active-zone marker ([0007](0007-colour-coding-and-layout.md)).
- The act pager stays as plain text links.

## Consequences

- Shapes help scanning but still are not the only signal; the wording carries the meaning.
- `mask` needs a current browser. Where it is missing, markers show as plain squares.
