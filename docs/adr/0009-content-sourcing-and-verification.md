# 0009. Content sourcing and verification policy

Status: Accepted
Date: 2026-11-25
Updated: 2026-11-30

## Context

The route and rewards come from public guides, which sometimes disagree. Acts 1 to 4 were validated against a full campaign run.

## Decision

- Steps are paraphrased in original words. The footer and README credit PoE2DB, Maxroll and Mobalytics. The footer only names them; the README and Sources and licensing say what each was used for.
- Content is route and rewards only: no level, resistance or build advice, and no Interludes.
- When sources conflict, PoE2DB quest data wins and then Maxroll. Layout conflicts are the exception: the maintainer resolves them by hand or directs the agent case by case. An agent does not resolve them on its own.
- Maintainers vet all information, however many sources back it. PoE2DB is trusted for gems and their restrictions.
- A step that is unconfirmed or conflicting is marked `verify: true`, shown as "(unconfirmed)". Cues carry no such mark.
- Conflicts are not logged separately; the mark on the step is the record.
- There is no site-wide accuracy notice; the step marks above are the only notice.
- Where guides order a route differently or an act is non-linear (Act 4), the file is one suggested route.

Sources and licences are in [Sources and licensing](../sources-and-licensing.md).

## Consequences

- Readers see which steps are marked unconfirmed, but not which sources disagree.
- Accuracy depends on maintainer review, and changed or new steps need vetting again.
- PoE2DB's licence keeps the project non-commercial.
