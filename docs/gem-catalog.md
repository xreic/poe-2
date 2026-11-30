# Gem catalog

`src/content/gems.json` holds every gem a slot can offer: 685 gems (181 skill, 451 support, 53 spirit) as of 2026-11-29. The reasons are in [ADR 0004](adr/0004-gem-eligibility-and-catalog.md).

```json
{
	"id": "lightning-arrow",
	"name": "Lightning Arrow",
	"kind": "skill",
	"Tier": 1,
	"key": "03"
}
```

| Field | Notes |
|---|---|
| `id` | Unique slug. Support gems start `support-`, spirit gems `spirit-`, skill gems have no prefix. |
| `name` | As shown in the picker. |
| `kind` | `skill`, `support` or `spirit`. |
| `Tier` | The lowest tier the gem appears at on PoE2DB. Capital `T`. |
| `key` | Two-character base-36 key, unique in the catalog ([ADR 0017](adr/0017-links-valid-for-one-patch.md)). |

The file also has a top-level `note` describing the source and the eligibility rule.

## Sources

| Kind | Page | Layout |
|---|---|---|
| Skill | https://poe2db.tw/us/Skill_Gems#SkillGemsGemcutting | Grouped by weapon type, then tier |
| Spirit | https://poe2db.tw/us/Spirit_Gems#SpiritGemsGemcutting | Same as skill |
| Support | https://poe2db.tw/us/Support_Gems#SupportGemsAllGems | One list per tier |

PoE2DB data is CC BY-NC-SA 3.0 ([Sources and licensing](sources-and-licensing.md)).

## Refreshing the catalog

1. Save the three pages into `gemfetch/` (gitignored) as `Skill_Gems.html`, `Support_Gems.html` and `Spirit_Gems.html`, for example with `curl -L -A "Mozilla/5.0" --create-dirs -o gemfetch/Skill_Gems.html https://poe2db.tw/us/Skill_Gems`.
2. Run `node scripts/build-gems.js gemfetch`.
3. Read the report: `added` counts new gems per kind, `updated` lists changed names or tiers, `missing` lists gems no longer on the pages.
4. Run `npm test`.

To try it without touching the real file, pass the path of a copy of `gems.json` as the second argument.

The script keeps the keys of existing gems, updates their names and tiers, and gives new gems the next unused keys. It does not remove a gem that has left the pages, so a `missing` entry needs a manual decision. The one exception is an entry whose name contains `<`, `>`, `"` or `=` (leftover page markup), which is dropped.

It stops without writing if a section is not found, a kind has no gems, the keys run out, or the result fails validation. Validation includes the act files, so fix any content problem first.

## Known gaps

- The support list is shorter than PoE2DB's full support page. The rest are assumed not to come from uncut gems (unchecked).
- The eligibility rule is unverified in game, and the support-gem level cap (3 or 5) is disputed.
