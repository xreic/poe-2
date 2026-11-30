# Architecture

How the site works. The reasons are in the [decision records](adr/README.md).

## Data flow

```
src/content/actN.json ──┐
src/content/gems.json ──┼─► lib/content.js ─► eleventy.config.cjs ─► src/act.njk ─► _site/campaign-guide/act-N/index.html
                        │   loadActs()          global data: acts,      (rich and plain
                        │   loadGems()          clientData              filters, lib/rich.js)
                        │   loadClientData()
                        └──────────────────────────────► <script id="client-data"> in the page
                                                                      │
                          src/assets/logic.js + app.js ◄──────────────┘  (browser)
```

1. **Content** is plain JSON, one file per act plus the gem catalog ([content guide](content-guide.md), [gem catalog](gem-catalog.md)).
2. **`lib/content.js`** reads the files fresh on every call. `loadActs()` gathers each step's `gem` into `act.gemSlots` and turns string notes into `{ text }`. `loadClientData()` returns what the browser needs: `{ patch, slots: [{ key, kind, level, zone, act }], choices: [{ id, count, zone, act }], gems: [{ key, kind, Tier, name }] }`. `loadPatch()` reads `src/content/patch.json` and stops the build if the value is not three numbers.
3. **`eleventy.config.cjs`** supplies `acts`, `clientData` and `editMode` as global data, watches `src/content/` and `src/assets/`, copies `src/assets/` through, and registers the `rich`, `plain` and `json` filters. With `POE_EDIT=1` it also sets up edit mode.
4. **`src/act.njk`** renders one page per act at `/campaign-guide/act-N/`. `src/index.njk` redirects `/` and `/campaign-guide/` to Act 1 and keeps the hash. The sub-path is `guidePath` in `eleventy.config.cjs`.
5. **In the browser**, `logic.js` and `app.js` add the pickers and state. All content is in the HTML without them.

## Browser code

`src/assets/logic.js` has no DOM access, so the same file runs in the browser and in Node tests. It holds the eligibility rule, the key checks, the link encoder and decoder, and `groupIssues()`, which batches failed selections into notices.

`src/assets/app.js` does the rest:

- **URL state.** Reads the hash, rewrites it with what was accepted, saves picks to it, and updates the links to other acts (`a[data-page]`) to carry the picks.
- **Gem popover**, built on click from `client-data` ([ADR 0008](adr/0008-searchable-gem-popover.md)).
- **Choice notes**, which turn each `<select data-choice>` into a group of buttons ([ADR 0015](adr/0015-choice-notes.md)).
- **Notices** for failed selections, one per kind of issue ([ADR 0017](adr/0017-links-valid-for-one-patch.md)).
- **Zone links and sidebar.**
- **Theme toggle and text size slider** ([ADR 0016](adr/0016-display-preferences.md)).

### URL hash

`#z=<zone-id>&v=<patch>&s=<slot><gem>-<slot><gem>&c=<id>.<n>_<id>.<n>`

| Part | Holds | Record |
|---|---|---|
| `z` | Zone to scroll to | [0001](adr/0001-static-site-url-hash-state.md) |
| `v` | Game patch; written only with picks, which load only if it matches | [0017](adr/0017-links-valid-for-one-patch.md) |
| `s` | Gem picks | [0017](adr/0017-links-valid-for-one-patch.md) |
| `c` | Choice picks (option position from 0) | [0015](adr/0015-choice-notes.md) |

### Notices

| Kind | When |
|---|---|
| `patch` | The link has picks but another `v` or none. Nothing else is checked |
| `gem` | A gem does not exist or is not eligible for its slot |
| `reward` | A slot, choice or option does not exist |
| `unreadable` | A token is malformed, or a code is over 500 characters |
| `save` | The browser refused to update the address bar after a pick |

Each stays until its own button closes it, and a newer notice of the same kind replaces it. They are lost when the page changes. An unknown zone raises none.

### localStorage

Display preferences only: `poe-theme` (`dark`, `light`) and `poe-textsize` (`xs`, `sm`, `md`, `lg`, `xl`).

### Styles

`src/assets/style.css` holds the theme tokens (`:root[data-theme]`) and the font size tokens (`--fs-*`, scaled by `--ts` inside `.content`).

## Edit mode

Local only ([ADR 0012](adr/0012-local-edit-mode.md)). `scripts/dev-edit.js` sets `POE_EDIT=1` and starts the Eleventy dev server, which then:

- builds to `.cache/edit-site` instead of `_site`;
- adds `data-*` attributes, `edit-data`, `edit.js` and `edit.css` (from `src/edit-assets/`) to the pages;
- adds the middleware in `lib/edit-api.js`.

| Request | Does |
|---|---|
| `POST /__edit/preview` | Renders `{ text }` with `lib/rich.js` |
| `POST /__edit/save` | Applies `{ act, rev, ops }` to one act file |

A save checks `rev` against a hash of the file on disk, applies every op to the parsed JSON, and runs `lib/validate.js` before and after. Problems are compared with step, note and cue numbers masked and counted, so moving an item is not a new problem and one broken step does not hide another. If nothing changed it writes nothing and replies `unchanged`. Otherwise it backs up the old file to `.cache/edit-backup/`, writes a temporary file and renames it. Eleventy's watch rebuilds and reloads the page.

| Status | Meaning |
|---|---|
| 200 | Saved, unchanged, or the rendered preview |
| 400 | Bad request |
| 403, 415 | Not this computer, not a local host name or another origin (403); not JSON (415) |
| 404 | Unknown edit URL |
| 409 | The file changed after the page was built |
| 413 | The request is over 200,000 bytes |
| 422 | The edit would add a validation problem, or a content file is not JSON |
| 500 | The file could not be written, or another unexpected error |

## Tests

`npm test` runs these in order ([ADR 0014](adr/0014-testing-strategy.md)):

| File | Covers |
|---|---|
| `logic.test.js` | Catalog keys, eligibility, link encoding and decoding, malformed input, batching of notices |
| `validate-content.js` | The real content, through `lib/validate.js` |
| `rich.test.js` | Markup rendering, nesting, escaping, gem picker placement |
| `contrast.test.js` | Text and keyword colours in both themes (WCAG AA) |
| `textsize.test.js` | Font size tokens and their scope |
| `validate.test.js` | The validator itself |
| `edit-api.test.js` | Edit operations, refused edits, revisions, backups, preview |
| `server.test.js` | Edit middleware, remaining edit operations, content loaders |

`fixture.js` is the content the edit tests run on.

## Gotchas

- **Hot reload** needs both the watch targets and the global data functions in `eleventy.config.cjs` ([ADR 0002](adr/0002-eleventy-static-generation.md)).
- **Port 8080 may be taken** (Steam's debug page has used it). Pass a port: `npm start -- --port=3000`. `npm run edit` also accepts `--port=3000` without the `--`.
- **Windows PowerShell 5.1 corrupts UTF-8** when `Get-Content` and `Set-Content` touch files with characters such as `▾` or `➔`. Use an editor, or `[System.IO.File]::WriteAllText` with `UTF8Encoding($false)`.
- **Sub-path hosts** need `PATH_PREFIX` set when building.
