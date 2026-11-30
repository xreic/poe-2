# 0014. Testing strategy

Status: Accepted
Date: 2026-11-28
Updated: 2026-11-29

## Context
The site is static and its content is data, so most risk is in content validity, link encoding and the local edit API. There is no browser tooling.

## Decision
- Tests are plain Node scripts using `assert`, with no framework. `npm test` runs them in sequence and stops at the first failure.
- Logic lives in modules without DOM access so it can be tested in Node.
- The real content is validated on every run. The validator has its own tests, with broken variants that must be rejected.
- Edit tests run against a fixed fixture (`tests/fixture.js`) in a temporary folder, so editing the guide cannot break them. The middleware is tested with fake request and response objects.
- Style rules that can be read from the CSS are tested: colour contrast and text size tokens ([0016](0016-display-preferences.md)).
- A new validator rule, edit operation or markup kind needs a test in the same change.
- Formatting is not tested; Prettier runs on staged files through husky and lint-staged.

Out of scope: browser code (`app.js`, `edit.js`), the Eleventy build and templates, and the in-game accuracy of content.

## Consequences
- Tests are fast, and the same validator guards `npm test` and saves from the page.
- UI regressions are not caught automatically. Browser tests would be a new record.
