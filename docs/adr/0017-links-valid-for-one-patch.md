# 0017. Links are valid for one game patch

Status: Accepted (supersedes 0003)
Date: 2026-11-29
Updated: 2026-11-30

## Context
Path of Exile 2 is a live service game and the guide covers only the current patch. Links were built to work forever, which needed a format number (`v3`), keys that could never be reused and a list of retired ones. A link from an earlier patch could still load, and where a key had been given to another reward it selected the wrong thing without saying so. Choice picks had no version at all.

## Decision
- A link with picks carries the game patch: `#z=clearfell&v=0.5.5&s=0103-0201&c=n4.1_n5.0`. The patch is set only in `src/content/patch.json`, as three numbers. Hotfix letters (0.5.5h) are left out, so a hotfix does not break links.
- Gem and choice picks load only if `v` equals the guide's patch. Any other link keeps only its zone.
- Gems and gem slots have a stored 2-character base-36 key, and choice notes an id of the same form. Gem keys are unique across the catalog; slot keys and choice ids share one namespace across all acts. They only have to be unique now: there is no list of retired keys.
- `s=` holds one token per gem pick (slot key, then gem key) and `c=` one per choice pick. Support gem links are in `l=` ([0018](0018-support-gem-links.md)) and loadouts in `b=` ([0019](0019-loadout.md)). A token is dropped if its slot, gem, choice or option does not exist, if the gem is not eligible, or if it cannot be read. The rest still load.
- After loading, the address bar is rewritten with only what was accepted.
- Failed selections are reported in notices that stay until dismissed. Like issues are batched: one notice per kind (another patch, gem, support gem link, loadout, reward or option, unreadable, could not be saved), never one per pick.

## Consequences
- Updating the patch breaks every saved link on purpose, and is the time to reassign keys or reorder options freely. Forgetting to update it lets old links through.
- Within one patch, reusing a removed key or reordering options can still give an existing link a wrong pick, with no notice.
- Cleaning loses the dropped picks for that tab; they survive only in the original link. A cached page from the previous patch strips a newer link's picks until it is refreshed.
- A format change that does not come with a patch cannot be told apart by `v`.
- Two characters give 1,296 values per list.
