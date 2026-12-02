# 0004. Gem eligibility rule and catalog source

Status: Accepted (rule unverified in game)
Date: 2026-11-25
Updated: 2026-12-01

## Context
Each gem reward is an uncut gem of a given kind and level. The picker has to offer the gems that uncut gem can become. PoE2DB publishes gemcutting lists for skill and spirit gems and a tiered list for support gems.

## Decision
- An uncut gem of kind K and level N can become any gem of kind K whose `Tier <= N`. Kinds are `skill`, `support` and `spirit`.
- The rule lives only in `eligibleGems()` in `src/assets/logic.js`.
- The catalog is built by script from the PoE2DB pages ([gem catalog](../gem-catalog.md)). A gem listed under several weapon types takes its lowest tier.
- The support gems a slot can offer are PoE2DB's `AllGems` tab. The rest of its full list is assumed not to come from uncut gems.
- Gems that cannot be cut are in the catalog too, with a `source` instead of a `Tier`, so a slot never offers them. Basic attacks, unused entries and lineage supports are left out ([gem catalog](../gem-catalog.md#sources)).

## Consequences
- Changing the rule is a one-function change.
- The catalog is only as accurate as PoE2DB.
- The support-gem level cap (3 or 5) is disputed between sources and is not modelled.
