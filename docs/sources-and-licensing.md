# Sources and licensing

The policy is in [ADR 0009](adr/0009-content-sourcing-and-verification.md).

## Sources

| Source             | Used for                                                         | Terms           |
| ------------------ | ---------------------------------------------------------------- | --------------- |
| PoE2DB (poe2db.tw) | Gem catalog; areas, bosses, points of interest and quest rewards | CC BY-NC-SA 3.0 |
| Maxroll            | Act 1 content; routes and rewards, Acts 2 to 4                   | Paraphrased     |
| Mobalytics         | Act 1 content; layout guides                                     | Paraphrased     |

Act 1 content means quest rewards, zone layouts and points of interest.

When sources disagree: PoE2DB quest data, then Maxroll. Layout conflicts are resolved by the maintainer ([ADR 0009](adr/0009-content-sourcing-and-verification.md)).

## Rules

- Write steps in original words. Do not copy text from any source.
- Keep the PoE2DB credit and licence link, and the Maxroll and Mobalytics credits, in the footer and README.
- PoE2DB's licence is non-commercial and share-alike, so the project stays non-commercial.
- State that it is an unofficial fan project, not affiliated with Grinding Gear Games.
- Keep the AI disclosure (Claude) in the footer and README.

## Verification status

Acts 1 to 4 were validated against a full campaign run. Maintainers vet all information. `verify: true` marks steps that are still unconfirmed. PoE2DB is trusted for gems and their restrictions; the picker's eligibility rule has not been verified in game.
