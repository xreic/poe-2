/* PoE 2 Campaign Guide: progressive enhancement over the pre-rendered page.
   The HTML is built by Eleventy; this script only wires up the gem pickers, the choice notes, the URL hash and the notices. */
(function () {
    "use strict";

    var L = window.PoE2Logic;
    var data = JSON.parse(document.getElementById("client-data").textContent);
    // gems: slot key -> gem key; choices: choice-note id -> position of the picked option
    var state = { gems: {}, choices: {} };
    var currentZone = null;

    /* ---------- URL state: everything lives in the hash, e.g. #z=clearfell&v=0.5.5&s=0103 ---------- */

    function readHash() {
        var out = { z: null, v: null, s: null, c: null };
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
        ["v", "s", "c"].forEach(function (k) {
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

    /* ---------- pickers: a button that opens a searchable list, grouped by tier then A to Z ---------- */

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

    function openPicker(btn) {
        var slot = slotsByKey[btn.dataset.slot];
        if (!slot) return;
        closePicker();
        var eligible = L.eligibleGems(slot, data.gems); // already sorted by tier, then name
        var pop = make("div", "gem-pop");
        var input = make("input", "gem-search");
        input.type = "search";
        input.placeholder = "Search gems";
        input.setAttribute("aria-label", "Search gems");
        input.autocomplete = "off";
        var list = make("ul", "gem-list");
        list.setAttribute("role", "listbox");
        list.id = "gem-list-" + slot.key;
        input.setAttribute("role", "combobox");
        input.setAttribute("aria-expanded", "true"); // the list is shown for as long as the input exists
        input.setAttribute("aria-autocomplete", "list");
        input.setAttribute("aria-controls", list.id);
        list.setAttribute("aria-label", "Gems");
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
        var current = state.gems[slot.key] || "";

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
            var tier = null;
            function add(key, label) {
                var li = make("li", "gem-opt", label);
                li.id = list.id + "-" + (key || "none");
                li.setAttribute("role", "option");
                li.setAttribute("aria-selected", key && key === current ? "true" : "false");
                li.dataset.key = key;
                list.appendChild(li);
                items.push(li);
            }
            if (!q && current) add("", "Clear selection");
            eligible.forEach(function (g) {
                if (q && g.name.toLowerCase().indexOf(q) === -1) return;
                if (g.Tier !== tier) {
                    tier = g.Tier;
                    var h = make("li", "gem-tier", "Tier " + tier);
                    h.setAttribute("role", "presentation");
                    list.appendChild(h);
                }
                add(g.key, g.name);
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
            if (key) state.gems[slot.key] = key;
            else delete state.gems[slot.key];
            savePick();
            showPick(btn);
            closePicker();
            btn.focus();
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

    pickers.forEach(function (btn) {
        btn.addEventListener("click", function () {
            if (openPick && openPick.btn === btn) closePicker();
            else openPicker(btn);
        });
    });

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
    var TOAST_ORDER = ["patch", "gem", "reward", "unreadable", "save"];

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

    function scrollToZone() {
        var t = currentZone && document.getElementById(currentZone);
        if (t) t.scrollIntoView();
        else currentZone = null;
    }

    Array.prototype.forEach.call(
        document.querySelectorAll(".zone-index a[data-zone]"),
        function (a) {
            a.addEventListener("click", function (ev) {
                ev.preventDefault();
                var target = document.getElementById(a.dataset.zone);
                if (!target) return;
                currentZone = a.dataset.zone;
                writeHash();
                target.scrollIntoView();
            });
        },
    );

    /* sidebar: always open on wide screens, collapsed by default on narrow ones */
    var side = document.querySelector(".side-all");
    var wide = window.matchMedia("(min-width: 56rem)");
    function syncSidebar() {
        side.open = wide.matches;
    }
    syncSidebar();
    if (wide.addEventListener) wide.addEventListener("change", syncSidebar);

    /* ---------- start ---------- */

    function load() {
        var h = readHash();
        var link = L.decodeLink(h, data);
        state = { gems: link.gems, choices: link.choices };
        currentZone = h.z;
        closePicker();
        applyPicks();
        applyChoices();
        scrollToZone();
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

    window.addEventListener("hashchange", load);
    load();
})();
