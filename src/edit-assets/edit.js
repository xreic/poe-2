// Local edit mode. Loaded only when the site is served with `npm run edit`; it is never part of the published
// build. Click a step, note or cue to edit its raw {kind|text} string. Saves go to the dev server, which checks
// the content and writes the JSON file; Eleventy then rebuilds and reloads the page.
(function () {
    "use strict";

    var data = JSON.parse(document.getElementById("edit-data").textContent);
    var rev = data.rev;
    var enabled = true;
    var open = null; // { panel, anchor, dirty() }
    var busy = false; // a save is being sent
    var saved = false; // saved; the page's step, note and cue numbers are stale until it reloads

    // Markup that wraps the selection, grouped so that like sits with like: [label, [[kind, button text], ...]].
    var MARKUP = [
        [
            "Keywords",
            [
                ["npc", "NPC"],
                ["boss", "Boss"],
                ["loc", "Place"],
                ["item", "Item"],
                ["gem", "Gem"],
                ["gem-text", "Gem (no selector)"],
            ],
        ],
        [
            "Buffs",
            [
                ["perm-buff", "Permanent"],
                ["switch-buff", "Switchable"],
                ["locked-buff", "Locked"],
            ],
        ],
        [
            "Style",
            [
                ["bold", "B"],
                ["italics", "I"],
                ["underline", "U"],
            ],
        ],
    ];

    var NOTE_KINDS = [
        ["", "Plain"],
        ["reward", "Reward"],
        ["permanent", "Permanent"],
        ["switchable", "Switchable"],
        ["locked", "Locked"],
    ];

    function el(tag, cls, text) {
        var e = document.createElement(tag);
        if (cls) e.className = cls;
        if (text) e.textContent = text;
        return e;
    }

    function zoneData(id) {
        return data.zones.filter(function (z) {
            return z.id === id;
        })[0];
    }

    function post(url, body) {
        return fetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
        }).then(function (r) {
            return r.json();
        });
    }

    // Saves edits together: the server writes all of them or none. Only one save runs at a time, and after one
    // nothing more is accepted until the page reloads: the server would apply old numbers to the new file.
    // Resolves to an error message, or null when saved. Callers check busy and saved first.
    function runOps(ops) {
        busy = true;
        return post("/__edit/save", { act: data.act, ops: ops, rev: rev })
            .then(function (res) {
                if (res.status !== 200) throw new Error(res.error || "Not saved.");
                return res;
            })
            .then(
                function (res) {
                    busy = false;
                    close();
                    if (res.unchanged) return null; // nothing was written, so no reload will follow
                    saved = true;
                    toggle.textContent = "Saved, reloading…";
                    toggle.disabled = true;
                    // The dev server normally reloads the page first. If the rebuild failed, the reloaded page
                    // carries the old revision, so its edits are refused instead of misapplied.
                    setTimeout(function () {
                        window.location.reload();
                    }, 5000);
                    return null;
                },
                function (e) {
                    busy = false;
                    return e.message || "Not saved.";
                },
            );
    }

    function close() {
        if (open) {
            open.panel.remove();
            open.anchor.classList.remove("is-editing");
            open = null;
        }
    }

    // True if there are no unsaved changes, or the user agrees to lose them.
    function mayDiscard() {
        return !open || !open.dirty() || window.confirm("Discard your unsaved changes?");
    }

    window.addEventListener("beforeunload", function (e) {
        if (!busy && open && open.dirty()) e.preventDefault();
    });

    // Links store an option's position, so anything but rewording an option can change what they mean.
    function optionsMoved(before, after) {
        return (
            before.length !== after.length ||
            before.some(function (o, i) {
                return after[i] !== o && after.indexOf(o) !== -1;
            })
        );
    }

    // Where an item sits: its zone id plus the step, note and cue numbers it carries.
    function locate(node) {
        var zone = node.closest("[data-zone-id]");
        var step = node.closest("[data-step]");
        var note = node.closest("[data-note]");
        var cue = node.closest("[data-cue]");
        return {
            zone: zone && zone.dataset.zoneId,
            step: step ? Number(step.dataset.step) : null,
            note: note ? Number(note.dataset.note) : null,
            cue: cue ? Number(cue.dataset.cue) : null,
        };
    }

    function describe(node) {
        var at = locate(node);
        var z = zoneData(at.zone);
        if (at.cue !== null) {
            return { target: "cue", zone: at.zone, i: at.cue, text: z.cues[at.cue].text };
        }
        if (at.note !== null) {
            var n = z.steps[at.step].notes[at.note];
            return {
                target: "note",
                zone: at.zone,
                i: at.step,
                j: at.note,
                text: typeof n === "string" ? n : n.text || "",
                options: typeof n === "string" ? [] : n.options || [],
                kind: typeof n === "string" ? "" : n.kind || "",
            };
        }
        var s = z.steps[at.step];
        return {
            target: "step",
            zone: at.zone,
            i: at.step,
            text: s.text,
            optional: !!s.optional,
            verify: !!s.verify,
            hasGem: !!s.gem,
            noteCount: (s.notes || []).length,
        };
    }

    function wrap(area, kind) {
        var a = area.selectionStart;
        var b = area.selectionEnd;
        var sel = area.value.slice(a, b) || "text";
        var out = "{" + kind + "|" + sel + "}";
        area.value = area.value.slice(0, a) + out + area.value.slice(b);
        area.focus();
        area.setSelectionRange(a + kind.length + 2, a + kind.length + 2 + sel.length);
        area.dispatchEvent(new Event("input"));
    }

    function openEditor(anchor) {
        if (busy || saved || (open && open.anchor === anchor) || !mayDiscard()) return;
        close();
        var d = describe(anchor);
        var panel = el("div", "edit-panel");
        var area = el("textarea", "edit-text");
        area.value = d.text;
        area.rows = Math.max(2, Math.ceil(d.text.length / 70));

        // One labelled row: the labels and the controls line up across rows.
        var rows = el("div", "edit-rows");
        function row(label, controls) {
            rows.appendChild(el("span", "edit-label", label));
            var box = el("div", "edit-group");
            box.setAttribute("role", "group");
            box.setAttribute("aria-label", label);
            controls.forEach(function (c) {
                box.appendChild(c);
            });
            rows.appendChild(box);
        }

        MARKUP.forEach(function (group) {
            row(
                group[0],
                group[1].map(function (k) {
                    var b = el("button", "edit-btn", k[1]);
                    b.type = "button";
                    b.title = "{" + k[0] + "|…}";
                    b.addEventListener("click", function () {
                        wrap(area, k[0]);
                    });
                    return b;
                }),
            );
        });
        area.setAttribute("aria-label", "Text");
        row("Text", [area]);

        var optional, verify, kindSel, optsArea;
        if (d.target === "step") {
            optional = checkbox("Optional", d.optional);
            verify = checkbox("Unconfirmed", d.verify);
            row("Flags", [optional.label, verify.label]);
        }
        if (d.target === "note") {
            kindSel = el("select", "edit-select");
            kindSel.setAttribute("aria-label", "Kind");
            NOTE_KINDS.forEach(function (o) {
                var op = el("option", "", o[1]);
                op.value = o[0];
                if (o[0] === d.kind) op.selected = true;
                kindSel.appendChild(op);
            });
            row("Kind", [kindSel]);
            optsArea = el("textarea", "edit-text");
            optsArea.setAttribute("aria-label", "Choices");
            optsArea.rows = Math.max(2, d.options.length + 1);
            optsArea.placeholder = "Choices, one per line. Leave empty for a set reward.";
            optsArea.value = d.options.join("\n");
            row("Choices", [optsArea]);
        }

        function newOptions() {
            return optsArea.value
                .split("\n")
                .map(function (o) {
                    return o.trim();
                })
                .filter(Boolean);
        }
        function optionsChanged() {
            return newOptions().join("\n") !== d.options.join("\n");
        }
        function dirty() {
            if (area.value !== d.text) return true;
            if (d.target === "step")
                return optional.input.checked !== d.optional || verify.input.checked !== d.verify;
            return d.target === "note" && (kindSel.value !== d.kind || optionsChanged());
        }

        var preview = el("div", "edit-preview");
        var error = el("div", "edit-error");
        var actions = el("div", "edit-actions");
        var save = el("button", "edit-btn edit-save", "Save");
        var cancel = el("button", "edit-btn", "Cancel");
        save.type = cancel.type = "button";
        actions.appendChild(save);
        actions.appendChild(cancel);

        var more = el("span", "edit-more");
        function simple(label, op, disabled, question) {
            var b = el("button", "edit-btn", label);
            b.type = "button";
            if (disabled) {
                b.disabled = true;
                b.title = "Gem slots are removed in the JSON file";
            }
            b.addEventListener("click", function () {
                if (busy || saved || !mayDiscard()) return;
                if (question && !window.confirm(question)) return;
                run(op);
            });
            more.appendChild(b);
        }
        var remove = "Delete this " + d.target + "?\n\n" + (d.text || (d.options || []).join("\n"));
        var moveBase = { type: "move", target: d.target, zone: d.zone, i: d.i, j: d.j };
        simple("Up", Object.assign({ dir: -1 }, moveBase));
        simple("Down", Object.assign({ dir: 1 }, moveBase));
        if (d.target === "step") {
            simple("Add step below", { type: "addStep", zone: d.zone, i: d.i });
            simple("Add note", { type: "addNote", zone: d.zone, i: d.i });
            simple("Delete", { type: "deleteStep", zone: d.zone, i: d.i }, d.hasGem, remove);
        } else if (d.target === "note") {
            simple("Delete", { type: "deleteNote", zone: d.zone, i: d.i, j: d.j }, false, remove);
        } else {
            simple("Delete", { type: "deleteCue", zone: d.zone, i: d.i }, false, remove);
        }
        actions.appendChild(more);

        panel.appendChild(rows);
        panel.appendChild(preview);
        panel.appendChild(error);
        panel.appendChild(actions);
        anchor.insertAdjacentElement("afterend", panel);
        anchor.classList.add("is-editing");
        open = { panel: panel, anchor: anchor, dirty: dirty };
        area.focus();

        var timer;
        var asked = 0; // replies can arrive out of order; only the last request's is shown
        function refresh() {
            clearTimeout(timer);
            timer = setTimeout(function () {
                var n = ++asked;
                post("/__edit/preview", { text: area.value }).then(
                    function (res) {
                        if (n !== asked) return;
                        if (res.status === 200) preview.innerHTML = res.html;
                        else preview.textContent = res.error || "Preview failed.";
                    },
                    function () {
                        if (n !== asked) return;
                        preview.textContent = "Preview failed. Is the dev server still running?";
                    },
                );
            }, 200);
        }
        area.addEventListener("input", refresh);
        refresh();

        function fail(msg) {
            error.textContent = msg;
        }

        function runAll(ops) {
            if (busy || saved) return;
            error.textContent = "";
            runOps(ops).then(function (err) {
                if (err) fail(err);
            });
        }
        function run(op) {
            runAll([op]);
        }

        save.addEventListener("click", function () {
            if (busy || saved) return;
            var ops = [
                {
                    type: "setText",
                    target: d.target,
                    zone: d.zone,
                    i: d.i,
                    j: d.j,
                    text: area.value,
                },
            ];
            if (d.target === "step") {
                if (optional.input.checked !== d.optional)
                    ops.push({
                        type: "setFlag",
                        zone: d.zone,
                        i: d.i,
                        flag: "optional",
                        value: optional.input.checked,
                    });
                if (verify.input.checked !== d.verify)
                    ops.push({
                        type: "setFlag",
                        zone: d.zone,
                        i: d.i,
                        flag: "verify",
                        value: verify.input.checked,
                    });
            }
            if (d.target === "note") {
                var base = { zone: d.zone, i: d.i, j: d.j };
                var newOpts = newOptions();
                var optsChanged = optionsChanged();
                if (
                    d.options.length &&
                    optionsMoved(d.options, newOpts) &&
                    !window.confirm(
                        "Links store the position of a choice. Links already shared for this patch may now " +
                            "select a different choice, or none. Save anyway?",
                    )
                )
                    return;
                // A note turning into a choice note may have no text, so set its options before its text.
                if (optsChanged && newOpts.length)
                    ops.unshift(Object.assign({ type: "setNoteOptions", options: newOpts }, base));
                else if (optsChanged)
                    ops.push(Object.assign({ type: "setNoteOptions", options: [] }, base));
                if (kindSel.value !== d.kind)
                    ops.push(Object.assign({ type: "setNoteKind", kind: kindSel.value }, base));
            }
            runAll(ops);
        });
        function cancelEdit() {
            if (!busy && mayDiscard()) close();
        }
        cancel.addEventListener("click", cancelEdit);
        panel.addEventListener("keydown", function (e) {
            if (e.key === "Escape") cancelEdit();
            if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) save.click();
        });
    }

    function checkbox(label, checked) {
        var l = el("label", "edit-check");
        var i = document.createElement("input");
        i.type = "checkbox";
        i.checked = checked;
        l.appendChild(i);
        l.appendChild(document.createTextNode(" " + label));
        return { label: l, input: i };
    }

    // Which element a click edits: a note or cue as itself, any other part of a step as the step.
    document.addEventListener("click", function (e) {
        if (
            !enabled ||
            e.target.closest(
                ".edit-panel, .edit-bar, .gem-pick, .link-pick, .gem-pop, .choice-pick, a, button, select, summary",
            )
        )
            return;
        var anchor = e.target.closest("[data-note], [data-cue], [data-step]");
        if (!anchor) return;
        // The click that ends a drag: the user is selecting text, not asking to edit.
        var sel = window.getSelection();
        if (sel && !sel.isCollapsed && sel.containsNode(anchor, true)) return;
        // A note sits inside its step's li, so the closest match above is already the note when one was clicked.
        openEditor(anchor);
    });

    // A choice note is mostly buttons that make the pick, so it gets its own button to open the editor.
    Array.prototype.forEach.call(document.querySelectorAll("select[data-choice]"), function (sel) {
        var note = sel.closest("[data-note]");
        var btn = el("button", "edit-btn edit-choices", "Edit choices");
        btn.type = "button";
        btn.addEventListener("click", function () {
            openEditor(note);
        });
        note.appendChild(btn);
    });

    // Per-zone buttons for adding a step or a cue.
    Array.prototype.forEach.call(document.querySelectorAll("[data-zone-id]"), function (zone) {
        var row = el("div", "edit-zone-row");
        [
            ["Add step", "addStep"],
            ["Add cue", "addCue"],
        ].forEach(function (b) {
            var btn = el("button", "edit-btn", "+ " + b[0].replace("Add ", ""));
            btn.type = "button";
            btn.addEventListener("click", function () {
                if (busy || saved || !mayDiscard()) return;
                runOps([{ type: b[1], zone: zone.dataset.zoneId }]).then(function (err) {
                    if (err) alert(err);
                });
            });
            row.appendChild(btn);
        });
        zone.appendChild(row);
    });

    var bar = el("div", "edit-bar");
    var toggle = el("button", "edit-btn", "Edit mode: on");
    toggle.type = "button";
    toggle.addEventListener("click", function () {
        if (busy || !mayDiscard()) return;
        enabled = !enabled;
        close();
        document.body.classList.toggle("edit-off", !enabled);
        toggle.textContent = "Edit mode: " + (enabled ? "on" : "off");
    });
    bar.appendChild(toggle);
    document.body.appendChild(bar);
})();
