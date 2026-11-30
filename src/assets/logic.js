/* Pure setup logic: gem eligibility and the compact setup code. No DOM access. */
(function (root, factory) {
    var api = factory();
    if (typeof module === "object" && module.exports) {
        module.exports = api;
    } else {
        root.PoE2Logic = api;
    }
})(typeof self !== "undefined" ? self : this, function () {
    "use strict";

    // An uncut gem can become a gem of its own kind whose Tier is at or below its level.
    // This rule is unverified in game; it lives only here so it is easy to change.
    function eligibleGems(slot, gems) {
        return gems
            .filter(function (g) {
                return g.kind === slot.kind && g.Tier <= slot.level;
            })
            .sort(function (a, b) {
                return a.Tier - b.Tier || a.name.localeCompare(b.name);
            });
    }

    // Every gem slot and gem has a stored 2-character key (base 36, 1,296 values per list), unique in its list.
    var KEY_RE = /^[0-9a-z]{2}$/;

    // Returns a list of problems (empty when the catalog is safe): missing, malformed or duplicate keys.
    function checkCatalog(slots, gems) {
        var problems = [];
        [
            ["slot", slots],
            ["gem", gems],
        ].forEach(function (g) {
            var seen = {};
            g[1].forEach(function (item) {
                var label = item.id || item.name;
                if (!KEY_RE.test(item.key || "")) {
                    problems.push(g[0] + ' "' + label + '" has a missing or malformed key');
                    return;
                }
                if (seen[item.key])
                    problems.push(
                        g[0] +
                            " key " +
                            item.key +
                            ' is shared by "' +
                            seen[item.key] +
                            '" and "' +
                            label +
                            '"',
                    );
                else seen[item.key] = label;
            });
        });
        return problems;
    }

    // A link is valid for one game patch. Its picks are read only if v is the guide's patch (src/content/patch.json).
    // s holds gem picks: "<slot key><gem key>" tokens (4 characters each) joined by "-".
    // c holds choice picks: "<choice id>.<option position>" joined by "_".
    var MAX_CODE = 500;

    // state: { gems: { <slot key>: <gem key> }, choices: { <choice id>: <position, as a string> } }.
    // Returns { v, s, c }; all null when nothing is picked.
    function encodeLink(state, patch) {
        var s = Object.keys(state.gems)
            .sort()
            .map(function (k) {
                return k + state.gems[k];
            })
            .join("-");
        var c = Object.keys(state.choices)
            .sort()
            .map(function (k) {
                return k + "." + state.choices[k];
            })
            .join("_");
        return { v: s || c ? patch : null, s: s || null, c: c || null };
    }

    function find(list, field, value) {
        return list.filter(function (x) {
            return x[field] === value;
        })[0];
    }

    // link: { v, s, c } as read from the URL. data: { patch, slots, gems, choices }.
    // Never throws. Picks that cannot be used are left out and listed in dropped.
    function decodeLink(link, data) {
        var out = { gems: {}, choices: {}, otherPatch: false, from: null, dropped: [] };
        if (!link.s && !link.c) return out;
        if (link.v !== data.patch) {
            out.otherPatch = true;
            out.from = link.v;
            return out;
        }
        function drop(reason, at, gem) {
            out.dropped.push({
                reason: reason,
                place: at ? at.zone + " (Act " + at.act + ")" : null,
                gem: gem ? gem.name : null,
            });
        }
        function tokens(code, sep) {
            if (!code) return [];
            if (typeof code !== "string" || code.length > MAX_CODE) {
                drop("too-long");
                return [];
            }
            return code.split(sep).filter(Boolean);
        }

        tokens(link.s, "-").forEach(function (t) {
            var m = /^([0-9a-z]{2})([0-9a-z]{2})$/.exec(t);
            if (!m) return drop("unreadable");
            var slot = find(data.slots, "key", m[1]);
            var gem = find(data.gems, "key", m[2]);
            if (!slot) return drop("reward-gone");
            if (!gem) return drop("gem-gone", slot);
            if (eligibleGems(slot, [gem]).length === 0) return drop("gem-ineligible", slot, gem);
            out.gems[slot.key] = gem.key;
        });

        tokens(link.c, "_").forEach(function (t) {
            var m = /^([0-9a-z]{2})\.(\d+)$/.exec(t);
            if (!m) return drop("unreadable");
            var choice = find(data.choices, "id", m[1]);
            if (!choice) return drop("reward-gone");
            if (Number(m[2]) >= choice.count) return drop("option-gone", choice);
            out.choices[choice.id] = String(Number(m[2]));
        });
        return out;
    }

    var GROUP_OF = {
        "gem-gone": "gem",
        "gem-ineligible": "gem",
        "reward-gone": "reward",
        "option-gone": "reward",
        unreadable: "unreadable",
        "too-long": "unreadable",
    };

    // One line per place: "Freythorn (Act 1): Contagion, Spark".
    function placeLines(items) {
        var order = [];
        var names = {};
        items.forEach(function (d) {
            if (!d.place) return;
            if (!Object.prototype.hasOwnProperty.call(names, d.place)) {
                names[d.place] = [];
                order.push(d.place);
            }
            var name = d.gem || (d.reason === "gem-gone" ? "unknown gem" : null);
            if (name && names[d.place].indexOf(name) === -1) names[d.place].push(name);
        });
        return order.map(function (p) {
            return p + (names[p].length ? ": " + names[p].join(", ") : "");
        });
    }

    // Batches a decodeLink result into notices, one per kind of issue: [{ id, title, lines }].
    function groupIssues(result, patch) {
        if (result.otherPatch) {
            var from = /^\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(result.from || "")
                ? "patch " + result.from
                : "another version of the guide";
            return [
                {
                    id: "patch",
                    title: "Selections not loaded",
                    lines: [
                        "This link was made for " +
                            from +
                            ". The guide covers patch " +
                            patch +
                            ".",
                    ],
                },
            ];
        }
        function of(id) {
            return result.dropped.filter(function (d) {
                return GROUP_OF[d.reason] === id;
            });
        }
        var gem = of("gem");
        var reward = of("reward");
        var unreadable = of("unreadable");
        var out = [];
        if (gem.length)
            out.push({
                id: "gem",
                title:
                    gem.length === 1
                        ? "1 gem is not available for its reward"
                        : gem.length + " gems are not available for their rewards",
                lines: placeLines(gem),
            });
        if (reward.length)
            out.push({
                id: "reward",
                title:
                    reward.length === 1
                        ? "1 reward or option no longer exists"
                        : reward.length + " rewards or options no longer exist",
                lines: placeLines(reward),
            });
        if (unreadable.length) {
            var n = unreadable.length;
            var tooLong = unreadable.some(function (d) {
                return d.reason === "too-long";
            });
            out.push({
                id: "unreadable",
                title: "Part of the link could not be read",
                lines: [
                    tooLong
                        ? "Some selections were skipped."
                        : n === 1
                          ? "1 selection was skipped."
                          : n + " selections were skipped.",
                ],
            });
        }
        return out;
    }

    return {
        eligibleGems: eligibleGems,
        checkCatalog: checkCatalog,
        encodeLink: encodeLink,
        decodeLink: decodeLink,
        groupIssues: groupIssues,
    };
});
