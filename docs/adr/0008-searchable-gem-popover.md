# 0008. Searchable gem popover instead of a native select

Status: Accepted
Date: 2026-11-25
Updated: 2026-11-29

## Context
The picker started as a transparent `<select>` over the label. A slot can offer hundreds of gems, which a native select cannot search, and embedding every option made the page large.

## Decision
- The build renders only a button, which reads `Gem ▾` or the chosen gem's name.
- `src/assets/app.js` builds the popover on click: a search box over a list grouped by tier, A to Z within each tier. Search is a case-insensitive substring match on the name.
- It works by keyboard (arrows, Enter, Escape, Tab) and as an ARIA combobox. A chosen gem can be cleared.
- It is positioned over the page and kept inside the content column, so opening it never moves the text.
- All three gem kinds use the same component.

## Consequences
- The page does not carry thousands of `<option>` elements.
- The picker needs JavaScript. Saved links already did.
