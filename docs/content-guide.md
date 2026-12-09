# Content guide

How to write and edit the act files in `src/content/`. Use `npm run edit` to edit on the page (see the last section) or a text editor. Run `npm test` after editing by hand; both use the same validator.

## File shape

```json
{
  "act": 1,
  "title": "Act 1",
  "zones": [ ... ]
}
```

All three fields are required. Unknown act, zone, cue, step, note and gem fields fail validation. The act number must match the file name. To add an act, add `actN.json`.

## Zones

| Field      | Required           | Notes                                                                                                                                                                                   |
| ---------- | ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`       | yes                | Lowercase letters, digits, hyphens. Unique across all acts. Used in links, so don't change it casually. A second visit that needs its own block gets its own id, e.g. `the-grelwood-2`. |
| `name`     | yes                | In-game name, shown in the band and the sidebar.                                                                                                                                        |
| `waypoint` | this or `town`     | `true` shows "Waypoint", `false` shows "No waypoint".                                                                                                                                   |
| `town`     | this or `waypoint` | `true` shows "Town".                                                                                                                                                                    |
| `cues`     | no                 | Layout hints: `{ "text": "..." }`.                                                                                                                                                      |
| `steps`    | unless `pending`   | The route, in order.                                                                                                                                                                    |
| `pending`  | no                 | `true` marks a zone whose steps are not written yet.                                                                                                                                    |

A repeat visit to a town or hub is a step in the zone you came from, not a new zone. Optional side content that is a whole zone is one zone block.

## Steps

```json
{
    "text": "Kill {boss|Beira of the Rotten Pack} for {perm-buff|+10% Cold Resistance}",
    "notes": ["Helper text"],
    "optional": true,
    "verify": true
}
```

| Field      | Required | Notes                                                                    |
| ---------- | -------- | ------------------------------------------------------------------------ |
| `text`     | yes      | See [Markup](#markup).                                                   |
| `optional` | no       | `true` shows "Optional" and a hollow bullet in front. Otherwise omit it. |
| `verify`   | no       | `true` shows "(unconfirmed)". Otherwise omit it.                         |
| `notes`    | no       | A non-empty list. See [Notes](#notes).                                   |
| `gem`      | no       | See [Gem slots](#gem-slots).                                             |

## Notes

A note is a plain string, or an object with `text` and a `kind`:

| Kind            | Use for                           | Label shown        |
| --------------- | --------------------------------- | ------------------ |
| none (a string) | Helper text                       | none               |
| `reward`        | Rewards                           | none               |
| `permanent`     | Permanent effects                 | Permanent          |
| `switchable`    | Effects that can be changed later | Switchable         |
| `locked`        | Effects that cannot be changed    | Cannot be reverted |

A note can also show the gem picker of its step; see [Gem slots](#gem-slots). Choice options cannot.

Write a single permanent reward into the step text with `{perm-buff|...}`, not into a note.

### Choice notes

A pick-one reward is a note with `options`:

```json
{
    "kind": "switchable",
    "options": ["30% increased Charm Charges gained", "30% increased Charm Effect Duration"],
    "id": "n0"
}
```

- `kind`, `id` and at least two `options` are required. `text` is an optional lead-in.
- Options are shown as plain text; markup in them is stripped.
- `id` has the form of a slot key and must not be used by any other slot or choice note in any act. Edit mode assigns it. By hand, take an unused one from `n0` up.
- Saved links store the option's position. Rewording an option is safe; reordering, inserting or removing one can change links from the same patch.

See [ADR 0015](adr/0015-choice-notes.md).

## Markup

`{kind|text}`. It can nest, and the text is escaped.

| Kind                           | Use for                                                                            |
| ------------------------------ | ---------------------------------------------------------------------------------- |
| `npc`, `boss`, `loc`, `item`   | People, bosses, places, named objects                                              |
| `gem`                          | Gem rewards, e.g. `{gem\|Uncut Skill Gem (Lv 1)}`                                  |
| `gem-text`                     | Looks like `gem` but has no picker and no slot, e.g. `{gem-text\|Uncut Skill Gem}` |
| `perm-buff`                    | Permanent buff, e.g. `{perm-buff\|+30 Spirit}`                                     |
| `switch-buff`                  | Permanent but swappable                                                            |
| `locked-buff`                  | Permanent and cannot be reverted                                                   |
| `italics`, `bold`, `underline` | Text styles                                                                        |

Anything else is rejected. Don't put `{`, `}` or `|` inside the text of a span.

## Gem slots

A step that awards an uncut gem has a `gem` object and a `{gem|...}` span. The picker appears after the first span in the step's text or, if the text has none, the first in its notes. A step has at most one slot, and the `gem` object is always on the step, never on the note.

```json
"gem": { "key": "03", "kind": "skill", "level": 1 }
```

- `kind` is `skill`, `support` or `spirit`.
- `level` is the uncut gem's level and decides which gems are offered (`Tier <= level`). It must equal the `(Lv N)` in the text that shows the picker.
- `key` identifies the slot in saved links: two characters of base 36, unique across all acts and choice note ids.

**Within a patch, use the next key that was never used: `1a`.** Update this line when you add a slot. The validator only rejects keys in use, so reusing a removed one gives links from the same patch a wrong pick. When the patch changes, keys can be reassigned freely.

**To remove a slot,** delete the step's `gem` in the JSON file and change or remove its `{gem|...}` span.

**To keep the text but drop the picker** (for example where the route, and so the level, can vary), change `{gem|Uncut Skill Gem (Lv 12)}` to `{gem-text|Uncut Skill Gem}`, without the level, when you remove the slot.

See [ADR 0017](adr/0017-links-valid-for-one-patch.md) and [ADR 0004](adr/0004-gem-eligibility-and-catalog.md).

## Writing style

The validator does not check these; see [ADR 0013](adr/0013-step-writing-style.md) for why.

**Form**

- Steps are short and action-first, with no trailing full stop.
- Chain actions that belong together with `➔`: `Return to town ➔ Talk to {npc|Alva}`. Don't chain across zones.
- Notes are fragments without a full stop, unless they run to two sentences. Cues are full sentences with one.

**Verbs**

| Verb                                        | Use for                                                         |
| ------------------------------------------- | --------------------------------------------------------------- |
| `Go to {loc\|X}`                            | An exit you can see                                             |
| `Find {loc\|X}`                             | An exit you have to look for                                    |
| `Tag {loc\|X} waypoint ➔ Return`            | A waypoint to tag before going back                             |
| `Tag`                                       | Other things you touch, such as checkpoints, shrines and altars |
| `Return to town ➔ ...`                      | A visit to town                                                 |
| `Kill`, `Talk to`, `Summon`, `Open`, `Take` | As they read                                                    |

**Names**

- Named things follow the in-game name and spelling, Title Cased and marked up.
- Unnamed loot is lowercase. `{underline|...}` marks loot or a landmark worth noticing.

**Rewards**

- Gems: `{gem|Uncut Skill Gem (Lv N)}` with a slot, in the step text or a `reward` note.
- Permanent: inline, `{perm-buff|...}`. Weapon set points are `{perm-buff|+2 Weapon Set Passives}`.
- Choices: a choice note of kind `reward`, `switchable` or `locked`.

**Content**

- Route and rewards only, in your own words ([Sources and licensing](sources-and-licensing.md)).
- Mark anything unconfirmed, or on which sources disagree, with `verify: true`.

## Sample link

`#z=clearfell&v=0.5.5&s=0103-0201` opens Clearfell with Lightning Arrow chosen for slot `01` and Contagion for slot `02`.

## New game patch

The guide covers one patch, and links work only on the patch they were made for ([ADR 0017](adr/0017-links-valid-for-one-patch.md)).

1. Set the patch in `src/content/patch.json`, as three numbers without the hotfix letter. Skip this for a hotfix. All existing links stop loading.
2. [Refresh the gem catalog](gem-catalog.md#refreshing-the-catalog).
3. Review the steps, rewards and choices. This is the time to reassign keys or reorder options.
4. Update the sample link above.
5. Run `npm test`.

## Editing on the page

Run `npm run edit` (add `-- --port=3000` to choose a port) and open the site. Click a step, note or cue to edit it, and use the buttons to wrap the selection in markup. They are grouped as keywords, buffs and style. `Edit choices` opens a choice note. Ctrl+Enter saves and Escape closes. You are asked before unsaved changes are lost and before a delete.

| Item | You can                                                                                                                     |
| ---- | --------------------------------------------------------------------------------------------------------------------------- |
| Step | Edit, move, add, delete, toggle optional and unconfirmed                                                                    |
| Note | Edit, move, add, delete, change the kind, edit the choices (one per line; clear them to turn it back into an ordinary note) |
| Cue  | Edit, move, add, delete                                                                                                     |

- Edit gem slots, zones and their fields, and `gems.json` in the JSON file. A step that holds a gem slot cannot be deleted on the page, nor can the note that shows its picker. To move a gem into a note, add it to the note and save, then remove it from the step.
- Deleting a zone's last step marks the zone `pending`; adding a step clears that.
- A save that would add a problem is refused, with the reason shown. Existing problems do not block an unrelated edit.
- A save is refused if the file changed since the page loaded. Reload and repeat the edit.
- Saving keeps the Prettier format of the act files. Saving without a change writes nothing.
- You are asked before a save that adds, removes or reorders the options of a choice note, because links from the same patch may change.
- The last 10 versions of each act file are in `.cache/edit-backup/`.

See [ADR 0012](adr/0012-local-edit-mode.md).
