# 0021. Security hardening: page CSP and pinned actions

Status: Accepted
Date: 2026-12-09

## Context
A security review found no exploitable issue, but two places with no second line of defence:
- Pages rely on escaping alone ([0006](0006-inline-markup.md)). GitHub Pages cannot send response headers, so there was no Content Security Policy.
- The workflows used movable tags such as `actions/checkout@v7`. The deploy job can publish the site, so a moved or compromised tag could publish anything.

## Decision
- Every built page carries a CSP `<meta>` right after `<meta charset>`, added by an Eleventy transform (`lib/csp.js`) in every mode, so violations show up while developing.
- The policy allows only this site's own origin, plus `data:` images for the icons in `style.css`. It blocks plugins, `<base>` and form posts, and has no `'unsafe-inline'` or `'unsafe-eval'`.
- Inline scripts are allowed by SHA-256 hash, computed from the built HTML. The redirect in `src/index.njk` contains the path prefix, so its hash differs between builds and could not be kept by hand. `application/json` data blocks are not scripts and need no hash.
- Workflow actions are pinned to full commit SHAs, with the tag kept as a comment. Dependabot updates them weekly, along with the npm lockfile. Checkouts do not keep the token, since no job pushes.

## Consequences
- A new inline script is allowed automatically. A new inline `style=` attribute, external script, font or image host is blocked until the policy in `lib/csp.js` is changed. `tests/csp.test.js` builds the site and checks every page's policy.
- `frame-ancestors` is ignored in a `<meta>` policy, so framing cannot be prevented on GitHub Pages.
- Action updates arrive as Dependabot pull requests and must be reviewed before merging.
