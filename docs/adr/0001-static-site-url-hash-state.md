# 0001. Static site, no backend, state only in the URL hash

Status: Accepted
Date: 2026-11-25
Updated: 2026-11-30

## Context
The guide is a read-only walkthrough meant to sit in a side window next to the game. The only things a reader changes are which gem they take at each gem reward, which skill each support gem goes into, which option they take at each choice of rewards, and a loadout for each act. Accounts, progress tracking, checkboxes and `Client.txt` reading were considered and dropped.

## Decision
- The site is static: no backend, no database, no cookies.
- Every pick lives in the URL hash: `z=` (zone), `v=` (game patch), `s=` (gem picks), `l=` (support gem links, [0018](0018-support-gem-links.md)), `b=` (loadouts, [0019](0019-loadout.md)) and `c=` (choice picks). The format is in [0017](0017-links-valid-for-one-patch.md). All parts are optional, and a bare `#zone-id` works.
- State changes use `history.replaceState`, so picks never add history entries.
- `localStorage` holds display preferences only ([0016](0016-display-preferences.md)), never picks.
- A malformed or outdated hash never breaks the page: bad tokens are dropped with a notice, valid ones load, and an unknown zone opens at the top. Picks from another patch are not loaded.

## Consequences
- Any static host works, and a setup can be shared or bookmarked as a plain link, until the guide moves to another patch.
- The link format has to stay compact.
- Picks are lost with the link; they are not remembered across devices or visits.
