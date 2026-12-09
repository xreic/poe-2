/* PoE 2 Campaign Guide: progressive enhancement over the pre-rendered page.
   The HTML is built by Eleventy; this script only wires up the gem pickers, the choice notes, the URL hash and the notices. */
(function () {
    "use strict";

    var L = window.PoE2Logic;
    var data = JSON.parse(document.getElementById("client-data").textContent);
    // gems: slot key -> gem key; links: support slot key -> key of the gem it is linked to;
    // loadouts: act -> loadout (see logic.js); choices: choice-note id -> position of the picked option
    var state = { gems: {}, links: {}, loadouts: {}, choices: {} };
    var currentZone = null;

    /* ---------- URL state: everything lives in the hash, e.g. #z=clearfell&v=0.5.5&s=0103 ---------- */

    function readHash() {
        var out = { z: null, v: null, s: null, l: null, b: null, c: null };
        try {
            var h = window.location.hash.replace(/^#/, "");
            if (!h) return out;
            if (h.indexOf("=") === -1) {
                out.z = h;
                return out;
            } // plain #zone-id still works
            var p = new URLSearchParams(h);
            out.z = p.get("z");
            out.v = p.get("v");
            out.s = p.get("s");
            out.l = p.get("l");
            out.b = p.get("b");
            out.c = p.get("c");
        } catch (e) {
            /* ignore */
        }
        return out;
    }

    // The hash for a zone plus the current picks, or "" when there is neither.
    function hashFor(zone) {
        var link = L.encodeLink(state, data.patch);
        var parts = [];
        if (zone) parts.push("z=" + encodeURIComponent(zone));
        ["v", "s", "l", "b", "c"].forEach(function (k) {
            if (link[k]) parts.push(k + "=" + encodeURIComponent(link[k]));
        });
        return parts.length ? "#" + parts.join("&") : "";
    }

    // Returns whether the address bar could be updated.
    function writeHash() {
        syncPageLinks();
        try {
            var u = new URL(window.location.href);
            u.hash = hashFor(currentZone);
            u.search = "";
            window.history.replaceState(null, "", u.toString());
            return true;
        } catch (e) {
            return false; // some hosts refuse this
        }
    }

    function savePick() {
        if (!writeHash())
            showToasts([
                { id: "save", title: "Your selection could not be saved to the link", lines: [] },
            ]);
    }

    // Links to other act pages carry the current picks, so they survive the page change.
    var pageLinks = Array.prototype.slice.call(document.querySelectorAll("a[data-page]"));
    function pageHref(el) {
        return el.dataset.page + hashFor(el.dataset.linkZone);
    }
    function syncPageLinks() {
        pageLinks.forEach(function (a) {
            a.href = pageHref(a);
        });
    }

    /* ---------- pickers: a button that opens a searchable, grouped list ---------- */

    var pickers = Array.prototype.slice.call(document.querySelectorAll(".gem-btn"));
    var slotsByKey = {};
    data.slots.forEach(function (s) {
        slotsByKey[s.key] = s;
    });
    var gemsByKey = {};
    data.gems.forEach(function (g) {
        gemsByKey[g.key] = g;
    });
    var openPick = null; // { btn, pop }

    // The button reads "Gem ▾" until a gem is chosen, then shows "Gem Name ▾".
    function showPick(btn) {
        var g = gemsByKey[state.gems[btn.dataset.slot]];
        btn.textContent = (g ? g.name : "Gem") + " ▾";
        btn.classList.toggle("has-pick", !!g);
    }

    function applyPicks() {
        pickers.forEach(showPick);
        linkers.forEach(showLink);
    }

    function closePicker() {
        if (!openPick) return;
        openPick.btn.setAttribute("aria-expanded", "false");
        openPick.pop.remove();
        document.removeEventListener("mousedown", onOutside, true);
        openPick = null;
    }

    function onOutside(ev) {
        if (openPick && !openPick.btn.parentNode.contains(ev.target)) closePicker();
    }

    function make(tag, cls, text) {
        var e = document.createElement(tag);
        if (cls) e.className = cls;
        if (text) e.textContent = text;
        return e;
    }

    // opts: { id, label, placeholder, clearLabel, current, options: [{ key, name, group }], choose(key) }.
    // Options of one group must be next to each other. choose("") means the selection was cleared, which is
    // offered only with a clearLabel. choose may remove the button, and then has to place the focus itself.
    function openPicker(btn, opts) {
        closePicker();
        var pop = make("div", "gem-pop");
        var input = make("input", "gem-search");
        input.type = "search";
        input.placeholder = opts.placeholder;
        input.setAttribute("aria-label", opts.placeholder);
        input.autocomplete = "off";
        var list = make("ul", "gem-list");
        list.setAttribute("role", "listbox");
        list.id = opts.id;
        input.setAttribute("role", "combobox");
        input.setAttribute("aria-expanded", "true"); // the list is shown for as long as the input exists
        input.setAttribute("aria-autocomplete", "list");
        input.setAttribute("aria-controls", list.id);
        list.setAttribute("aria-label", opts.label);
        pop.appendChild(input);
        pop.appendChild(list);
        btn.parentNode.appendChild(pop);
        btn.setAttribute("aria-expanded", "true");
        openPick = { btn: btn, pop: pop };
        document.addEventListener("mousedown", onOutside, true);

        // keep the popover inside the content column (and the viewport), not just the viewport
        var area = btn.closest(".content");
        var bounds = area ? area.getBoundingClientRect() : { left: 0, right: window.innerWidth };
        var maxRight = Math.min(bounds.right, window.innerWidth - 8);
        var minLeft = Math.max(bounds.left, 8);
        var pr = pop.getBoundingClientRect();
        if (pr.right > maxRight) {
            pop.style.left = "auto";
            pop.style.right = "0";
            pr = pop.getBoundingClientRect();
            if (pr.left < minLeft) {
                pop.style.right = "auto";
                pop.style.left = minLeft - btn.parentNode.getBoundingClientRect().left + "px";
            }
        }

        var items = [];
        var active = -1;
        var current = opts.current || "";

        function setActive(i, scroll) {
            if (items[active]) items[active].classList.remove("is-active");
            active = i;
            var it = items[i];
            if (!it) return input.removeAttribute("aria-activedescendant");
            it.classList.add("is-active");
            input.setAttribute("aria-activedescendant", it.id);
            if (scroll) it.scrollIntoView({ block: "nearest" });
        }

        function render(q) {
            q = q.trim().toLowerCase();
            list.textContent = "";
            items = [];
            var group = null;
            function add(key, label) {
                var li = make("li", "gem-opt", label);
                li.id = list.id + "-" + (key || "none");
                li.setAttribute("role", "option");
                li.setAttribute("aria-selected", key && key === current ? "true" : "false");
                li.dataset.key = key;
                list.appendChild(li);
                items.push(li);
            }
            if (!q && current && opts.clearLabel) add("", opts.clearLabel);
            opts.options.forEach(function (o) {
                if (q && o.name.toLowerCase().indexOf(q) === -1) return;
                if (o.group !== group) {
                    group = o.group;
                    var h = make("li", "gem-tier", group);
                    h.setAttribute("role", "presentation");
                    list.appendChild(h);
                }
                add(o.key, o.name);
            });
            if (!items.length) {
                var e = make("li", "gem-empty", "No matching gems");
                e.setAttribute("role", "presentation");
                list.appendChild(e);
            }
            var sel = 0;
            if (!q && current) {
                items.forEach(function (it, i) {
                    if (it.dataset.key === current) sel = i;
                });
            }
            active = -1;
            setActive(items.length ? sel : -1, true);
        }

        function choose(key) {
            opts.choose(key);
            closePicker();
            if (document.contains(btn)) btn.focus();
        }

        input.addEventListener("input", function () {
            render(input.value);
        });
        input.addEventListener("keydown", function (ev) {
            if (ev.key === "ArrowDown" && items.length) {
                ev.preventDefault();
                setActive((active + 1) % items.length, true);
            } else if (ev.key === "ArrowUp" && items.length) {
                ev.preventDefault();
                setActive((active - 1 + items.length) % items.length, true);
            } else if (ev.key === "Enter") {
                ev.preventDefault();
                if (items[active]) choose(items[active].dataset.key);
            } else if (ev.key === "Escape") {
                ev.preventDefault();
                closePicker();
                btn.focus();
            } else if (ev.key === "Tab") {
                closePicker();
            }
        });
        list.addEventListener("click", function (ev) {
            var li = ev.target.closest(".gem-opt");
            if (li) choose(li.dataset.key);
        });
        list.addEventListener("mousemove", function (ev) {
            var i = items.indexOf(ev.target.closest(".gem-opt"));
            if (i !== -1 && i !== active) setActive(i, false);
        });

        render("");
        input.focus();
    }

    function togglePicker(btn, makeOpts) {
        btn.addEventListener("click", function () {
            if (openPick && openPick.btn === btn) closePicker();
            else openPicker(btn, makeOpts());
        });
    }

    // gems must already be sorted. Gems that cannot be cut have a source instead of a tier.
    function tierOptions(gems, withKind) {
        return gems.map(function (g) {
            var group = g.Tier ? "Tier " + g.Tier : g.source;
            if (withKind) group = (g.kind === "skill" ? "Skill" : "Support") + " gems, " + group;
            return { key: g.key, name: g.name, group: group };
        });
    }

    // Records a pick (or "" to clear it) in one part of the state, then updates everything that shows it.
    function setPick(part, slotKey, key) {
        if (key) state[part][slotKey] = key;
        else delete state[part][slotKey];
        if (!state.gems[slotKey]) delete state.links[slotKey]; // a link needs its support
        savePick();
        applyPicks();
    }

    pickers.forEach(function (btn) {
        var slot = slotsByKey[btn.dataset.slot];
        if (!slot) return;
        togglePicker(btn, function () {
            return {
                id: "gem-list-" + slot.key,
                label: "Gems",
                placeholder: "Search gems",
                clearLabel: "Clear selection",
                current: state.gems[slot.key],
                options: tierOptions(L.eligibleGems(slot, data.gems)),
                choose: function (key) {
                    setPick("gems", slot.key, key);
                },
            };
        });
    });

    /* ---------- support gem links: an icon button after a picked support, then "linked to Gem Name" ---------- */

    var LINK_ICON =
        '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">' +
        '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/>' +
        '<path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>';

    function addLinker(pickBtn) {
        var key = pickBtn.dataset.slot;
        var box = make("span", "link-pick");
        var anchor = make("span", "link-anchor"); // the popover opens under the icon
        var btn = make("button", "link-btn");
        btn.type = "button";
        btn.innerHTML = LINK_ICON;
        btn.setAttribute("aria-haspopup", "listbox");
        btn.setAttribute("aria-expanded", "false");
        var text = make("span", "link-text", " linked to ");
        var name = make("span", "kw kw-gem");
        text.appendChild(name);
        anchor.appendChild(btn);
        box.appendChild(document.createTextNode(" "));
        box.appendChild(anchor);
        box.appendChild(text);
        pickBtn.parentNode.insertAdjacentElement("afterend", box);
        togglePicker(btn, function () {
            return {
                id: "link-list-" + key,
                label: "Skill and spirit gems",
                placeholder: "Search gems",
                clearLabel: "Clear link",
                current: state.links[key],
                options: tierOptions(L.linkTargets(data.gems)),
                choose: function (target) {
                    setPick("links", key, target);
                },
            };
        });
        return { key: key, box: box, btn: btn, text: text, name: name };
    }

    function showLink(l) {
        var target = gemsByKey[state.links[l.key]];
        var label = target ? "Change link: " + target.name : "Link to a skill gem";
        l.box.hidden = !state.gems[l.key];
        l.text.hidden = !target;
        l.name.textContent = target ? target.name : "";
        l.btn.title = label;
        l.btn.setAttribute("aria-label", label);
    }

    var linkers = pickers
        .filter(function (btn) {
            var slot = slotsByKey[btn.dataset.slot];
            return slot && slot.kind === "support";
        })
        .map(addLinker);

    /* ---------- loadout: the act's skills and their supports, and one priority list of all supports.
       Rebuilt on every change; it neither reads nor changes the picks and links in the steps ---------- */

    var loadoutBox = document.querySelector(".loadout");
    var loadoutBody = loadoutBox.querySelector(".loadout-body");
    var loadoutStatus = loadoutBox.querySelector(".loadout-status");
    var loadoutAct = loadoutBox.dataset.act;

    var loadoutSaved = null;
    try {
        loadoutSaved = localStorage.getItem("poe-loadout");
    } catch (e) {}
    loadoutBox.open = loadoutSaved !== "closed";
    loadoutBox.hidden = false;
    loadoutBox.addEventListener("toggle", function () {
        try {
            localStorage.setItem("poe-loadout", loadoutBox.open ? "open" : "closed");
        } catch (e) {}
    });

    function gemName(key) {
        return gemsByKey[key].name;
    }

    // Saves and redraws, then focuses the first of the named controls that can take focus.
    function loadoutChanged(lo, focusIds, message) {
        if (lo.skills.length) state.loadouts[loadoutAct] = lo;
        else delete state.loadouts[loadoutAct];
        savePick();
        renderLoadout();
        loadoutStatus.textContent = message || "";
        for (var i = 0; i < focusIds.length; i++) {
            var el = loadoutBody.querySelector('[data-focus="' + focusIds[i] + '"]');
            if (el && !el.disabled) return el.focus();
        }
    }

    // focusId names a control, so it can be found again after a redraw.
    function loadoutButton(focusId, cls, text, label) {
        var b = make("button", cls, text);
        b.type = "button";
        b.dataset.focus = focusId;
        if (label) {
            b.title = label;
            b.setAttribute("aria-label", label);
        }
        return b;
    }

    // A button that opens the gem list: { focusId, text, isPick, title, label, current, options(), withKind, choose(key) }.
    function loadoutPicker(o) {
        var wrap = make("span", "gem-pick");
        var b = loadoutButton(o.focusId, o.isPick ? "gem-btn has-pick" : "loadout-add", o.text);
        b.setAttribute("aria-haspopup", "listbox");
        b.setAttribute("aria-expanded", "false");
        if (o.title) {
            b.disabled = true;
            b.title = o.title;
        }
        wrap.appendChild(b);
        togglePicker(b, function () {
            return {
                id: "loadout-list",
                label: o.label,
                placeholder: "Search gems",
                current: o.current,
                options: tierOptions(o.options(), o.withKind),
                choose: o.choose,
            };
        });
        return wrap;
    }

    function removeButton(focusId, label, onClick) {
        var b = loadoutButton(focusId, "loadout-icon", "\u00d7", label);
        b.addEventListener("click", onClick);
        return b;
    }

    function skillBlock(lo, i) {
        var skill = gemName(lo.skills[i]);
        var li = make("li", "loadout-skill");
        var head = make("div", "loadout-row");
        head.appendChild(
            loadoutPicker({
                focusId: "skill-" + i,
                text: skill + " ▾",
                isPick: true,
                label: "Skill and spirit gems",
                current: lo.skills[i],
                options: function () {
                    return L.linkTargets(data.gems);
                },
                choose: function (key) {
                    L.setSkill(lo, i, key);
                    loadoutChanged(lo, ["skill-" + i]);
                },
            }),
        );
        head.appendChild(
            removeButton("skill-x-" + i, "Remove " + skill + " and its supports", function () {
                L.removeSkill(lo, i);
                loadoutChanged(lo, ["skill-x-" + i, "skill-x-" + (i - 1), "add-skill"]);
            }),
        );
        li.appendChild(head);

        var list = make("ul", "loadout-supports");
        var own = lo.supports
            .map(function (s, j) {
                return { pos: j, skill: s.skill, gem: s.gem };
            })
            .filter(function (s) {
                return s.skill === i;
            });
        own.forEach(function (s, n) {
            var row = make("li", "loadout-row");
            row.appendChild(
                loadoutPicker({
                    focusId: "support-" + s.pos,
                    text: gemName(s.gem) + " ▾",
                    isPick: true,
                    label: "Skill and support gems for " + skill,
                    withKind: true,
                    current: s.gem,
                    options: function () {
                        return L.supportOptions(lo, i, s.gem, data.gems);
                    },
                    choose: function (key) {
                        L.setSupport(lo, s.pos, key);
                        loadoutChanged(lo, ["support-" + s.pos]);
                    },
                }),
            );
            var label = "Remove " + gemName(s.gem) + " from " + skill;
            row.appendChild(
                removeButton("support-x-" + s.pos, label, function () {
                    L.removeSupport(lo, s.pos);
                    // the ones after it moved up by one
                    var next = own[n + 1] ? "support-x-" + (own[n + 1].pos - 1) : "";
                    loadoutChanged(lo, [next, "add-support-" + i]);
                }),
            );
            list.appendChild(row);
        });
        var last = make("li", "loadout-row");
        var add = loadoutPicker({
            focusId: "add-support-" + i,
            text: "+ Add support",
            title: L.skillFull(lo, i)
                ? "A skill holds up to " + L.MAX_PER_SKILL + " supports"
                : lo.supports.length >= L.MAX_SUPPORTS
                  ? "A loadout holds up to " + L.MAX_SUPPORTS + " supports"
                  : "",
            label: "Skill and support gems for " + skill,
            withKind: true,
            options: function () {
                return L.supportOptions(lo, i, null, data.gems);
            },
            choose: function (key) {
                L.addSupport(lo, i, key);
                loadoutChanged(lo, ["add-support-" + i, "support-" + (lo.supports.length - 1)]);
            },
        });
        add.firstChild.setAttribute("aria-label", "Add support to " + skill);
        last.appendChild(add);
        list.appendChild(last);
        li.appendChild(list);
        return li;
    }

    function priorityRow(lo, j) {
        var name = gemName(lo.supports[j].gem);
        var skill = gemName(lo.skills[lo.supports[j].skill]);
        var li = make("li");
        var row = make("div", "loadout-row");
        var text = make("span", "loadout-rank-text");
        text.appendChild(make("span", "kw kw-gem", name));
        var linked = make("span", "loadout-linked", "linked to ");
        linked.appendChild(make("span", "kw kw-gem", skill));
        text.appendChild(document.createTextNode(" "));
        text.appendChild(linked);
        row.appendChild(text);

        [-1, 1].forEach(function (by) {
            var up = by < 0;
            var b = loadoutButton(
                (up ? "up-" : "down-") + j,
                "loadout-icon",
                up ? "\u2191" : "\u2193",
                (up ? "Raise" : "Lower") + " priority of " + name + ", linked to " + skill,
            );
            b.disabled = !lo.supports[j + by];
            b.addEventListener("click", function () {
                L.moveSupport(lo, j, by);
                var to = j + by;
                loadoutChanged(
                    lo,
                    up ? ["up-" + to, "down-" + to] : ["down-" + to, "up-" + to],
                    name + ", priority " + (to + 1) + " of " + lo.supports.length,
                );
            });
            row.appendChild(b);
        });
        li.appendChild(row);
        return li;
    }

    function renderLoadout() {
        var lo = state.loadouts[loadoutAct] || { skills: [], supports: [] };
        loadoutBody.textContent = "";
        loadoutStatus.textContent = "";

        var left = make("div", "loadout-col");
        var skills = make("ul", "loadout-skills");
        lo.skills.forEach(function (key, i) {
            skills.appendChild(skillBlock(lo, i));
        });
        if (lo.skills.length) left.appendChild(skills);
        left.appendChild(
            loadoutPicker({
                focusId: "add-skill",
                text: "+ Add skill",
                title:
                    lo.skills.length >= L.MAX_SKILLS
                        ? "A loadout holds up to " + L.MAX_SKILLS + " skills"
                        : "",
                label: "Skill and spirit gems",
                options: function () {
                    return L.linkTargets(data.gems);
                },
                choose: function (key) {
                    L.addSkill(lo, key);
                    loadoutChanged(lo, ["add-support-" + (lo.skills.length - 1), "add-skill"]);
                },
            }),
        );
        loadoutBody.appendChild(left);

        if (!lo.supports.length) return;
        var right = make("div", "loadout-col");
        var title = make("h2", "loadout-title", "Support priority");
        title.id = "loadout-priority";
        var ranks = make("ol", "loadout-ranks");
        ranks.setAttribute("aria-labelledby", title.id);
        lo.supports.forEach(function (s, j) {
            ranks.appendChild(priorityRow(lo, j));
        });
        right.appendChild(title);
        right.appendChild(ranks);
        loadoutBody.appendChild(right);
    }

    /* ---------- choice notes: set rewards shown as clickable text; the pick lives in the URL ---------- */

    var selects = Array.prototype.slice.call(document.querySelectorAll("select[data-choice]"));

    // Each select becomes a group of buttons, one per option: the picked one is bold and the rest are
    // struck through. Clicking the picked one again clears it. The select stays (hidden) as the
    // source of truth, so the URL code and state handling are unchanged.
    selects.forEach(function (sel) {
        var wrap = make("span", "choice-pick");
        var group = make("span", "choice-group");
        group.setAttribute("role", "group");
        group.setAttribute("aria-label", "Choose one reward");
        var buttons = [];
        Array.prototype.forEach.call(sel.options, function (o, i) {
            if (i === 0) return; // the empty "Choose..." option means "no pick"
            var b = make("button", "choice-opt", o.textContent);
            b.type = "button";
            b.addEventListener("click", function () {
                sel.selectedIndex = sel.selectedIndex === i ? 0 : i;
                sel.dispatchEvent(new Event("change"));
            });
            group.appendChild(b);
            buttons[i] = b;
        });

        sel.parentNode.insertBefore(wrap, sel);
        wrap.appendChild(sel);
        wrap.appendChild(group);
        sel.hidden = true;
        sel.tabIndex = -1;

        function refresh() {
            group.classList.toggle("has-pick", sel.selectedIndex > 0);
            buttons.forEach(function (b, i) {
                b.setAttribute("aria-pressed", i === sel.selectedIndex ? "true" : "false");
            });
        }
        sel._refresh = refresh;

        sel.addEventListener("change", function () {
            if (sel.value === "") delete state.choices[sel.dataset.choice];
            else state.choices[sel.dataset.choice] = sel.value;
            refresh();
            savePick();
        });
        refresh();
    });

    function applyChoices() {
        selects.forEach(function (sel) {
            sel.value = state.choices[sel.dataset.choice] || "";
            sel._refresh();
        });
    }

    /* ---------- notices: one per kind of issue; each stays until its own button closes it ---------- */

    var toastBox = document.querySelector(".toasts");
    var TOAST_ORDER = ["patch", "gem", "link", "loadout", "reward", "unreadable", "save"];

    function toastEl(issue) {
        var box = make("div", "toast");
        box.dataset.issue = issue.id;
        var body = make("div", "toast-body");
        body.appendChild(make("strong", "", issue.title));
        if (issue.lines.length === 1) body.appendChild(make("p", "", issue.lines[0]));
        else if (issue.lines.length) {
            var list = make("ul");
            issue.lines.forEach(function (l) {
                list.appendChild(make("li", "", l));
            });
            body.appendChild(list);
        }
        var btn = make("button", "toast-close", "Dismiss");
        btn.type = "button";
        btn.setAttribute("aria-label", "Dismiss: " + issue.title);
        btn.addEventListener("click", function () {
            var next = box.nextElementSibling || box.previousElementSibling;
            box.remove();
            (next ? next.querySelector(".toast-close") : document.getElementById("main")).focus({
                preventScroll: true,
            });
        });
        box.appendChild(body);
        box.appendChild(btn);
        return box;
    }

    // A newer notice of the same kind takes the older one's place. Never moves focus to a new notice.
    function showToasts(issues) {
        issues.forEach(function (issue) {
            var el = toastEl(issue);
            var old = toastBox.querySelector('[data-issue="' + issue.id + '"]');
            if (old) {
                var focused = old.contains(document.activeElement);
                old.replaceWith(el);
                if (focused) el.querySelector(".toast-close").focus({ preventScroll: true });
                return;
            }
            var rank = TOAST_ORDER.indexOf(issue.id);
            var after = Array.prototype.filter.call(toastBox.children, function (c) {
                return TOAST_ORDER.indexOf(c.dataset.issue) > rank;
            })[0];
            toastBox.insertBefore(el, after || null);
        });
    }

    /* ---------- zones ---------- */

    function scrollToZone(behavior) {
        var t = currentZone && document.getElementById(currentZone);
        if (t) t.scrollIntoView({ behavior: behavior });
        else currentZone = null;
    }

    // A page load jumps to its zone: a smooth scroll would keep aiming at where the zone was before the web fonts
    // changed the height of the text above it. Once they have loaded it jumps again, unless the reader has
    // done something by then.
    function openAtZone() {
        scrollToZone("instant");
        var zone = currentZone;
        // checked after the jump, whose layout is what starts the font downloads
        if (!zone || !document.fonts || document.fonts.status !== "loading") return;
        // on a reload or back/forward the browser restores the position itself
        var nav = performance.getEntriesByType("navigation")[0];
        if (nav && nav.type !== "navigate") return;

        var events = ["wheel", "touchstart", "pointerdown", "keydown"];
        var opts = { capture: true, passive: true };
        var acted = false;
        function onAct() {
            acted = true;
            stop();
        }
        function stop() {
            events.forEach(function (n) {
                window.removeEventListener(n, onAct, opts);
            });
        }
        events.forEach(function (n) {
            window.addEventListener(n, onAct, opts);
        });
        document.fonts.ready.then(function () {
            stop();
            if (!acted && currentZone === zone) scrollToZone("instant");
        }, stop);
    }

    /* header menus: act and zone, <details> so they work without script; one open at a time */
    var crumbs = Array.prototype.slice.call(document.querySelectorAll(".crumb"));
    var zoneLabel = document.querySelector(".crumb-zone");
    var zoneLinks = Array.prototype.slice.call(document.querySelectorAll("a[data-zone]"));

    function closeCrumbs(except) {
        crumbs.forEach(function (d) {
            if (d !== except) d.open = false;
        });
    }
    crumbs.forEach(function (d) {
        d.addEventListener("toggle", function () {
            if (d.open) closeCrumbs(d);
        });
        d.addEventListener("keydown", function (ev) {
            if (ev.key !== "Escape" || !d.open) return;
            d.open = false;
            d.querySelector("summary").focus();
        });
    });
    document.addEventListener("click", function (ev) {
        if (!ev.target.closest(".crumb")) closeCrumbs(null);
    });

    // The zone menu names the zone last jumped to. It does not follow scrolling (ADR 0007).
    function syncZoneLabel() {
        if (!zoneLabel) return;
        var name = "Zones";
        zoneLinks.forEach(function (a) {
            var on = a.dataset.zone === currentZone;
            if (on) name = a.textContent;
            if (a.closest(".crumb-menu")) {
                if (on) a.setAttribute("aria-current", "location");
                else a.removeAttribute("aria-current");
            }
        });
        zoneLabel.textContent = name;
    }

    // The current act's links go to the top of the page: the address may not change, so the browser would stay put.
    Array.prototype.forEach.call(
        document.querySelectorAll(".side-act[aria-current], .crumb-act[aria-current]"),
        function (actLink) {
            actLink.addEventListener("click", function (ev) {
                if (ev.ctrlKey || ev.metaKey || ev.shiftKey || ev.altKey) return; // new tab or window
                ev.preventDefault();
                closeCrumbs(null);
                currentZone = null;
                writeHash();
                syncZoneLabel();
                window.scrollTo(0, 0);
            });
        },
    );

    zoneLinks.forEach(function (a) {
        a.addEventListener("click", function (ev) {
            ev.preventDefault();
            var target = document.getElementById(a.dataset.zone);
            if (!target) return;
            closeCrumbs(null);
            currentZone = a.dataset.zone;
            writeHash();
            syncZoneLabel();
            target.scrollIntoView();
        });
    });

    /* sidebar: always open on wide screens, collapsed by default on narrow ones */
    var side = document.querySelector(".side-all");
    var wide = window.matchMedia("(min-width: 56rem)");
    function syncSidebar() {
        side.open = wide.matches;
    }
    syncSidebar();
    if (wide.addEventListener) wide.addEventListener("change", syncSidebar);

    /* ---------- start ---------- */

    function load(scroll) {
        var h = readHash();
        var link = L.decodeLink(h, data);
        state = {
            gems: link.gems,
            links: link.links,
            loadouts: link.loadouts,
            choices: link.choices,
        };
        currentZone = h.z;
        closePicker();
        applyPicks();
        applyChoices();
        renderLoadout();
        scroll();
        syncZoneLabel(); // after the scroll, which drops a zone that is not on this page
        // Leave only what was accepted in the address bar.
        if (window.location.hash) writeHash();
        else syncPageLinks();
        showToasts(L.groupIssues(link, data.patch));
    }

    /* ---------- mode toggle: the saved or OS mode is applied early by an inline script in <head> ---------- */

    var modeBtn = document.querySelector(".theme-toggle");
    var lightQuery = window.matchMedia("(prefers-color-scheme: light)");
    var savedMode = null;
    try {
        savedMode = localStorage.getItem("poe-theme");
    } catch (e) {}

    function setMode(mode) {
        document.documentElement.dataset.theme = mode;
        if (modeBtn) modeBtn.setAttribute("aria-pressed", mode === "dark" ? "true" : "false");
    }
    setMode(document.documentElement.dataset.theme === "light" ? "light" : "dark");

    if (modeBtn)
        modeBtn.addEventListener("click", function () {
            var next = document.documentElement.dataset.theme === "light" ? "dark" : "light";
            savedMode = next;
            try {
                localStorage.setItem("poe-theme", next);
            } catch (e) {}
            setMode(next);
        });

    // With nothing saved, keep following the OS setting.
    if (lightQuery.addEventListener)
        lightQuery.addEventListener("change", function (ev) {
            if (savedMode !== "light" && savedMode !== "dark")
                setMode(ev.matches ? "light" : "dark");
        });

    /* ---------- text size: 5-step slider; scales .content only (see --ts in style.css) ---------- */

    var SIZES = ["xs", "sm", "md", "lg", "xl"];
    var SIZE_LABELS = ["80%", "90%", "100%", "115%", "130%"];
    var sizeInput = document.getElementById("text-size");

    function syncSize(i) {
        sizeInput.value = i;
        sizeInput.setAttribute("aria-valuetext", SIZE_LABELS[i]);
        document.querySelector(".text-size output").textContent = SIZE_LABELS[i];
        document.querySelectorAll(".ts-ticks i").forEach(function (t, n) {
            t.classList.toggle("is-current", n === i);
        });
    }

    // The first line of content below the sticky header: kept in place while the text reflows.
    function readingAnchor() {
        var top = document.querySelector(".top").getBoundingClientRect().bottom;
        var els = document.querySelectorAll(".act h2, .zone-band, .step, .pending");
        for (var i = 0; i < els.length; i++)
            if (els[i].getBoundingClientRect().top >= top) return els[i];
        return null;
    }

    if (sizeInput) {
        var startSize = SIZES.indexOf(document.documentElement.dataset.textsize);
        syncSize(startSize < 0 ? 2 : startSize);

        sizeInput.addEventListener("input", function () {
            var i = Number(sizeInput.value);
            var root = document.documentElement;
            var anchor = readingAnchor();
            var before = anchor && anchor.getBoundingClientRect().top;

            // the browser's own scroll anchoring would correct a second time
            root.style.overflowAnchor = "none";
            root.dataset.textsize = SIZES[i];
            if (anchor)
                window.scrollBy({
                    top: anchor.getBoundingClientRect().top - before,
                    behavior: "instant",
                });
            requestAnimationFrame(function () {
                requestAnimationFrame(function () {
                    root.style.overflowAnchor = "";
                });
            });

            try {
                localStorage.setItem("poe-textsize", SIZES[i]);
            } catch (e) {}
            syncSize(i);
        });
    }

    // Skip link: focus <main> directly so it doesn't go through the hash router (#main is not a zone).
    var skip = document.querySelector(".skip-link");
    if (skip)
        skip.addEventListener("click", function (ev) {
            ev.preventDefault();
            document.getElementById("main").focus();
        });

    window.addEventListener("hashchange", function () {
        load(scrollToZone.bind(null, "auto")); // "auto" follows scroll-behavior in style.css
    });
    load(openAtZone);
})();
