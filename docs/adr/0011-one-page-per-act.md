# 0011. One page per act

Status: Accepted
Date: 2026-11-25
Updated: 2026-11-29

## Context
With Act 2 written, a single page held every act. It got long, and the sidebar listed every zone at once.

## Decision
- Eleventy paginates over the acts, one page each at `/campaign-guide/act-N/`. `/` and `/campaign-guide/` redirect to Act 1 and keep the hash.
- The guide has its own sub-path (`guidePath` in `eleventy.config.cjs`) so that other PoE 2 content can sit beside it. The project and repository are named `poe-2`. Assets are shared, at `/assets/`.
- The sidebar links every act and lists the zones of the open act only. A previous / next pager sits under the last zone.
- Every page embeds the gem slots, gems and choices of all acts, so picks are checked on any page. `app.js` rewrites links to other acts to carry the current picks.
- Internal links go through Eleventy's `url` filter, so `PATH_PREFIX` works.

## Consequences
- Pages are smaller and the sidebar stays short.
- Picks cross acts only through links `app.js` has rewritten. Typing an act URL by hand drops them.
- Every page ships the full gem and choice data.
- Adding an act is adding `actN.json`; no template change.
