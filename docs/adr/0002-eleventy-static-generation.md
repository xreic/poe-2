# 0002. Eleventy 3 for static generation

Status: Accepted
Date: 2026-11-25
Updated: 2026-11-29

## Context
The first version was plain HTML, CSS and JavaScript that rendered every step in the browser from JSON. The page was empty without JavaScript, and the markup logic lived in the browser.

## Decision
- Use Eleventy 3. Pages are rendered at build time; the browser script only adds behaviour.
- Read the content with `fs` on every build rather than through Eleventy's data cascade. Eleventy cannot see those reads, so the content folder is a watch target and the data is supplied through global data functions.
- `PATH_PREFIX` sets the path prefix for hosts that serve from a sub-path.

## Consequences
- The content is real HTML before any script runs.
- Hot reload needs both the watch targets and the data functions; with only one of them the page shows stale data.
- Building needs Node. The output folder can be served by any static host.
