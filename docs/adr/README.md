# Architecture decision records

One decision per file, named `NNNN-kebab-title.md`. A record says what was decided and why; how things work is in the [architecture](../architecture.md), [content guide](../content-guide.md) and [gem catalog](../gem-catalog.md).

When details of a decision change, update its record in place and set `Updated`. When the decision itself is replaced, write a new record and mark the old one _Superseded by NNNN_. Numbers are never reused.

| #                                                 | Decision                                                   | Status                             |
| ------------------------------------------------- | ---------------------------------------------------------- | ---------------------------------- |
| [0001](0001-static-site-url-hash-state.md)        | Static site, no backend, state only in the URL hash        | Accepted                           |
| [0002](0002-eleventy-static-generation.md)        | Eleventy 3 for static generation                           | Accepted                           |
| [0003](0003-stable-keys-and-link-format.md)       | Stable 2-character keys and the `v3` link format           | Superseded by 0017                 |
| [0004](0004-gem-eligibility-and-catalog.md)       | Gem eligibility rule and catalog source                    | Accepted (rule unverified in game) |
| [0005](0005-content-as-data.md)                   | Content as JSON data, gem slots on steps                   | Accepted                           |
| [0006](0006-inline-markup.md)                     | Inline `{kind\|text}` markup                               | Accepted                           |
| [0007](0007-colour-coding-and-layout.md)          | Colour coding instead of badges, zone bands, plain sidebar | Accepted                           |
| [0008](0008-searchable-gem-popover.md)            | Searchable gem popover instead of a native select          | Accepted                           |
| [0009](0009-content-sourcing-and-verification.md) | Content sourcing and verification policy                   | Accepted                           |
| [0010](0010-layout-guide-deferred.md)             | Layout guide (deferred)                                    | Deferred                           |
| [0011](0011-one-page-per-act.md)                  | One page per act                                           | Accepted                           |
| [0012](0012-local-edit-mode.md)                   | Local edit mode                                            | Accepted                           |
| [0013](0013-step-writing-style.md)                | Step writing style                                         | Accepted                           |
| [0014](0014-testing-strategy.md)                  | Testing strategy                                           | Accepted                           |
| [0015](0015-choice-notes.md)                      | Choice notes                                               | Accepted                           |
| [0016](0016-display-preferences.md)               | Display preferences: theme and text size                   | Accepted                           |
| [0017](0017-links-valid-for-one-patch.md)         | Links are valid for one game patch                         | Accepted (supersedes 0003)         |
| [0018](0018-support-gem-links.md)                 | Support gem links                                          | Accepted                           |
| [0019](0019-loadout.md)                           | Skill loadout per act                                      | Accepted                           |
| [0020](0020-visual-refresh.md)                    | Visual refresh: square zone sections and shape markers     | Accepted                           |
| [0021](0021-security-hardening.md)                | Security hardening: page CSP and pinned actions            | Accepted                           |

## Template

```markdown
# NNNN. Title

Status: Accepted | Deferred | Deprecated | Superseded by NNNN
Date: YYYY-MM-DD
Updated: YYYY-MM-DD (only if changed since)

## Context

What forced the decision.

## Decision

What we do.

## Consequences

What gets easier, what gets harder, what is still unknown.
```
