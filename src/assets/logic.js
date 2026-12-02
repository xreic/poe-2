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
                return g.kind === slot.kind && g.Tier && g.Tier <= slot.level;
            })
            .sort(byTier);
    }

    // A gem that cannot be cut has one of these sources instead of a Tier. Lists show them in this order, after the tiers.
    var SOURCES = [
        "Kalguuran",
        "Item skills",
        "Ascendancy and passive skills",
        "Unique items",
        "Other",
    ];

    function byTier(a, b) {
        function rank(g) {
            return g.Tier || 100 + SOURCES.indexOf(g.source);
        }
        return rank(a) - rank(b) || a.name.localeCompare(b.name);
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

    function isTarget(gem) {
        return gem.kind === "skill" || gem.kind === "spirit";
    }

    // In a loadout a skill can also be a support, for skills that are triggered by another one.
    function canSupport(gem) {
        return gem.kind === "support" || gem.kind === "skill";
    }

    function placeOf(slot) {
        return slot.zone + " (Act " + slot.act + ")";
    }

    // What a support gem can be linked to: any skill or spirit gem, whatever has been picked in the guide.
    function linkTargets(gems) {
        return gems.filter(isTarget).sort(byTier);
    }

    /* A loadout is { skills: [<gem key>], supports: [{ skill: <position in skills>, gem: <gem key> }] }.
       The order of supports is their priority, over all skills. There is one per act, and none of it has
       to do with the picks and links in the steps. The functions below return whether they changed it. */
    var MAX_SKILLS = 12;
    var MAX_SUPPORTS = 40;
    var MAX_PER_SKILL = 5;

    function hasSupport(loadout, skill, gem) {
        return loadout.supports.some(function (s) {
            return s.skill === skill && s.gem === gem;
        });
    }

    function skillFull(loadout, skill) {
        return (
            loadout.supports.filter(function (s) {
                return s.skill === skill;
            }).length >= MAX_PER_SKILL
        );
    }

    function addSkill(loadout, gem) {
        if (loadout.skills.length >= MAX_SKILLS) return false;
        loadout.skills.push(gem);
        return true;
    }

    function setSkill(loadout, i, gem) {
        if (!loadout.skills[i]) return false;
        loadout.skills[i] = gem;
        return true;
    }

    // Takes the skill's supports with it.
    function removeSkill(loadout, i) {
        if (!loadout.skills[i]) return false;
        loadout.skills.splice(i, 1);
        loadout.supports = loadout.supports.filter(function (s) {
            return s.skill !== i;
        });
        loadout.supports.forEach(function (s) {
            if (s.skill > i) s.skill--;
        });
        return true;
    }

    function addSupport(loadout, skill, gem) {
        if (!loadout.skills[skill] || loadout.supports.length >= MAX_SUPPORTS) return false;
        if (skillFull(loadout, skill) || hasSupport(loadout, skill, gem)) return false;
        loadout.supports.push({ skill: skill, gem: gem });
        return true;
    }

    function setSupport(loadout, i, gem) {
        var s = loadout.supports[i];
        if (!s || hasSupport(loadout, s.skill, gem)) return false;
        s.gem = gem;
        return true;
    }

    function removeSupport(loadout, i) {
        if (!loadout.supports[i]) return false;
        loadout.supports.splice(i, 1);
        return true;
    }

    // by: -1 for a higher priority, 1 for a lower one.
    function moveSupport(loadout, i, by) {
        var list = loadout.supports;
        if (!list[i] || !list[i + by]) return false;
        list.splice(i + by, 0, list.splice(i, 1)[0]);
        return true;
    }

    // The supports a skill can take: all it does not have yet, plus the one being replaced. Support gems come first.
    function supportOptions(loadout, skill, current, gems) {
        return gems
            .filter(function (g) {
                return canSupport(g) && (g.key === current || !hasSupport(loadout, skill, g.key));
            })
            .sort(function (a, b) {
                return (a.kind === "skill") - (b.kind === "skill") || byTier(a, b);
            });
    }

    // A link is valid for one game patch. Its picks are read only if v is the guide's patch (src/content/patch.json).
    // s holds gem picks: "<slot key><gem key>" tokens (4 characters each) joined by "-".
    // l holds support gem links: "<support slot key><linked gem key>" tokens joined by "-".
    // b holds loadouts: "<act>.<skills>.<supports>" joined by "_". Skills are gem keys run together; supports are
    // "<skill position, base 36><gem key>" run together, by priority. ".<supports>" is left out when there are none.
    // c holds choice picks: "<choice id>.<option position>" joined by "_".
    var MAX_CODE = 500;
    var MAX_LOADOUT = 1000; // for b: 6 full loadouts take about 900 characters

    // state: { gems: { <slot key>: <gem key> }, choices: { <choice id>: <position, as a string> },
    // links: { <support slot key>: <linked gem key> }, loadouts: { <act>: <loadout> } }.
    // Returns { v, s, l, b, c }; all null when nothing is picked.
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
        var l = Object.keys(state.links)
            .sort()
            .map(function (k) {
                return k + state.links[k];
            })
            .join("-");
        var b = Object.keys(state.loadouts)
            .sort()
            .filter(function (act) {
                return state.loadouts[act].skills.length;
            })
            .map(function (act) {
                var lo = state.loadouts[act];
                var supports = lo.supports.map(function (x) {
                    return x.skill.toString(36) + x.gem;
                });
                var parts = [act, lo.skills.join("")];
                if (supports.length) parts.push(supports.join(""));
                return parts.join(".");
            })
            .join("_");
        return {
            v: s || l || b || c ? patch : null,
            s: s || null,
            l: l || null,
            b: b || null,
            c: c || null,
        };
    }

    function find(list, field, value) {
        return list.filter(function (x) {
            return x[field] === value;
        })[0];
    }

    // link: { v, s, l, b, c } as read from the URL. data: { patch, acts, slots, gems, choices }.
    // Never throws. Picks that cannot be used are left out and listed in dropped.
    function decodeLink(link, data) {
        var out = {
            gems: {},
            links: {},
            loadouts: {},
            choices: {},
            otherPatch: false,
            from: null,
            dropped: [],
        };
        if (!link.s && !link.l && !link.b && !link.c) return out;
        if (link.v !== data.patch) {
            out.otherPatch = true;
            out.from = link.v;
            return out;
        }
        function drop(reason, at, gem) {
            out.dropped.push({
                reason: reason,
                place: !at ? null : at.zone ? placeOf(at) : "Act " + at.act,
                gem: gem ? gem.name : null,
            });
        }
        function tokens(code, sep, max) {
            if (!code) return [];
            if (typeof code !== "string" || code.length > (max || MAX_CODE)) {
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

        tokens(link.l, "-").forEach(function (t) {
            var m = /^([0-9a-z]{2})([0-9a-z]{2})$/.exec(t);
            if (!m) return drop("unreadable");
            var support = find(data.slots, "key", m[1]);
            var gem = find(data.gems, "key", m[2]);
            var picked = support && support.kind === "support" && out.gems[support.key];
            if (!picked || !gem || !isTarget(gem)) return drop("link-gone", support, gem);
            out.links[support.key] = gem.key;
        });

        tokens(link.b, "_", MAX_LOADOUT).forEach(function (t) {
            var m = /^([1-9]\d?)\.((?:[0-9a-z]{2})+)(?:\.((?:[0-9a-z]{3})+))?$/.exec(t);
            if (!m) return drop("unreadable");
            var act = Number(m[1]);
            if (data.acts.indexOf(act) === -1) return drop("loadout-gone");
            if (out.loadouts[act]) return drop("loadout-gone", { act: act });
            var lo = { skills: [], supports: [] };
            // position in the link -> position in the loadout, for the skills that were accepted
            var position = {};
            m[2].match(/../g).forEach(function (key, i) {
                var gem = find(data.gems, "key", key);
                if (gem && isTarget(gem) && addSkill(lo, key)) position[i] = lo.skills.length - 1;
                else drop("loadout-gone", { act: act }, gem || UNKNOWN);
            });
            ((m[3] || "").match(/.../g) || []).forEach(function (code) {
                var skill = position[parseInt(code.charAt(0), 36)];
                var gem = find(data.gems, "key", code.slice(1));
                var ok = gem && canSupport(gem) && addSupport(lo, skill, gem.key);
                if (!ok) drop("loadout-gone", { act: act }, gem || UNKNOWN);
            });
            if (lo.skills.length) out.loadouts[act] = lo;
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

    var UNKNOWN = { name: "unknown gem" };

    var GROUP_OF = {
        "gem-gone": "gem",
        "gem-ineligible": "gem",
        "link-gone": "link",
        "loadout-gone": "loadout",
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
        var linked = of("link");
        var loadout = of("loadout");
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
        if (linked.length)
            out.push({
                id: "link",
                title:
                    linked.length === 1
                        ? "1 support gem link could not be loaded"
                        : linked.length + " support gem links could not be loaded",
                lines: placeLines(linked),
            });
        if (loadout.length)
            out.push({
                id: "loadout",
                title:
                    loadout.length === 1
                        ? "1 loadout entry could not be loaded"
                        : loadout.length + " loadout entries could not be loaded",
                lines: placeLines(loadout),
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
        SOURCES: SOURCES,
        eligibleGems: eligibleGems,
        checkCatalog: checkCatalog,
        linkTargets: linkTargets,
        MAX_SKILLS: MAX_SKILLS,
        MAX_SUPPORTS: MAX_SUPPORTS,
        MAX_PER_SKILL: MAX_PER_SKILL,
        skillFull: skillFull,
        addSkill: addSkill,
        setSkill: setSkill,
        removeSkill: removeSkill,
        addSupport: addSupport,
        setSupport: setSupport,
        removeSupport: removeSupport,
        moveSupport: moveSupport,
        supportOptions: supportOptions,
        encodeLink: encodeLink,
        decodeLink: decodeLink,
        groupIssues: groupIssues,
    };
});
