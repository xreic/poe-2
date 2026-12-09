# 0012. Local edit mode

Status: Accepted
Date: 2026-11-27
Updated: 2026-12-09

## Context
Content was edited by hand in a text editor. The site is static ([0001](0001-static-site-url-hash-state.md)), so a published page can never write content.

## Decision
- `npm run edit` starts the Eleventy dev server with `POE_EDIT=1`. Only then do the editor and its save middleware exist. It builds to its own folder, so none of it can end up in `_site`.
- Steps, notes, cues and choice options are edited on the page as raw markup, with a preview of the text from the real renderer.
- A save is a list of edits applied together: all are written or none. It is written only if it adds no new validation problem; existing problems do not block an unrelated edit.
- A save carries the revision of the file the page was built from and is refused if the file has changed since. Writes are atomic, and the last 10 versions of each file are kept as backups.
- Requests are accepted only from this computer, addressed to a local host name, from the page's own origin or a local tool, and as JSON.

Out of scope, edited in the JSON file: gem slots, zones and their flags, and `gems.json`. A step that holds a gem slot can be edited and moved but not deleted. Neither can a note that shows the slot's picker.

How it works is in [Architecture](../architecture.md#edit-mode); how to use it is in the [content guide](../content-guide.md#editing-on-the-page).

## Consequences
- An edit that adds a validation problem cannot be saved from the page.
- The writer reproduces Prettier's format for the act files itself, so a save changes only the lines it edits. A test checks this against the real files.
- Discarding changes, deleting and moving choice options ask first; there is no undo beyond the backups.
- The dev server is for local use only and should not be exposed. Never put it behind a reverse proxy or tunnel: the "this computer" check trusts the connection address, so proxied requests would all look local.
