# Gem catalog

`src/content/gems.json` holds 864 gems as of 2026-12-01. A slot can offer 685 of them (181 skill, 451 support, 53 spirit). The other 179 (151 skill, 28 support) cannot be cut from an uncut gem, and are only offered in the loadout and, for skills, as link targets. The reasons are in [ADR 0004](adr/0004-gem-eligibility-and-catalog.md).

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
| `Tier` | The lowest tier the gem appears at on PoE2DB. Capital `T`. Only gems that can be cut have it. |
| `source` | Instead of `Tier`, for a gem that cannot be cut: `Kalguuran`, `Item skills`, `Ascendancy and passive skills`, `Unique items` or `Other` (`SOURCES` in `src/assets/logic.js`). It comes from the gem's group on PoE2DB. |
| `key` | Two-character base-36 key, unique in the catalog ([ADR 0017](adr/0017-links-valid-for-one-patch.md)). |

The file also has a top-level `note` describing the source and the eligibility rule.

## Sources

| Kind | Page | Layout |
|---|---|---|
| Skill | https://poe2db.tw/us/Skill_Gems#SkillGemsGemcutting | Grouped by weapon type, then tier |
| Spirit | https://poe2db.tw/us/Spirit_Gems#SpiritGemsGemcutting | Same as skill |
| Support | https://poe2db.tw/us/Support_Gems#SupportGemsAllGems | One list per tier |
| Skill, cannot be cut | https://poe2db.tw/us/Skill_Gems#SkillGems | Grouped by weapon type or origin |
| Support, cannot be cut | https://poe2db.tw/us/Support_Gems#SupportGems | Same |

Left out of the last two: basic attacks (the `CharacterMeleeSkills` group, which includes Maul, Shred and Rend), unused `[DNT]` entries, and lineage supports. Bhatair's Vengeance and Zarokh's Revolt are left out as lineage supports by name, since PoE2DB does not tag them; the list is `LINEAGE` in the script.

PoE2DB data is CC BY-NC-SA 3.0 ([Sources and licensing](sources-and-licensing.md)).

## Refreshing the catalog

1. Save the three pages into `gemfetch/` (gitignored) as `Skill_Gems.html`, `Support_Gems.html` and `Spirit_Gems.html`, for example with `curl -L -A "Mozilla/5.0" --create-dirs -o gemfetch/Skill_Gems.html https://poe2db.tw/us/Skill_Gems`.
2. Run `node scripts/build-gems.js gemfetch`.
3. Read the report: `added` counts new gems per kind, `updated` lists changed names or tiers, `missing` lists gems no longer on the pages.
4. Run `npm test`.

To try it without touching the real file, pass the path of a copy of `gems.json` as the second argument.

The script keeps the keys of existing gems, updates their names and tiers, and gives new gems the next unused keys. It does not remove a gem that has left the pages, so a `missing` entry needs a manual decision. The one exception is an entry whose name contains `<`, `>`, `"` or `=` (leftover page markup), which is dropped.

It stops without writing if a section is not found, a kind has no gems, a full list has an unknown group or an unreadable row, the keys run out, or the result fails validation. Validation includes the act files, so fix any content problem first.

## Known gaps

- Gems with a `source` are assumed not to come from uncut gems, and which of them can really support another skill is unchecked. Some may reserve Spirit; PoE2DB lists them as skills.
- A gem that moves from the gemcutting lists to only the full list keeps its `Tier`, and is reported under `updated`.
- The eligibility rule is unverified in game, and the support-gem level cap (3 or 5) is disputed.
