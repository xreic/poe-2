// Validates the guide content: structure, keys, markup and gem slots. Used by `npm test` and by edit mode,
// which refuses to save anything that does not pass.
const { gemHost } = require("./rich.js");
const { SOURCES } = require("../src/assets/logic.js");

const KEY = /^[0-9a-z]{2}$/;
const KW = new Set([
    "npc",
    "boss",
    "loc",
    "item",
    "gem",
    "gem-text",
    "perm-buff",
    "switch-buff",
    "locked-buff",
    "italics",
    "bold",
    "underline",
]);
const NOTE_KINDS = new Set(["reward", "permanent", "switchable", "locked"]);
const STEP_KEYS = new Set(["text", "gem", "notes", "optional", "verify"]);
const ZONE_KEYS = new Set(["id", "name", "waypoint", "town", "cues", "steps", "pending"]);

// acts: [{ file: 'act1.json', data }], gems: the catalog array. Returns { problems, stats }.
function validate(acts, gems) {
    const problems = [];
    const bad = (m) => problems.push(m);

    const gemKeys = {},
        gemIds = {};
    gems.forEach((g) => {
        if (!KEY.test(g.key || "")) bad("gem " + g.id + ": bad key " + g.key);
        if (gemKeys[g.key])
            bad("gem key " + g.key + " shared by " + gemKeys[g.key] + " and " + g.id);
        gemKeys[g.key] = g.id;
        if (gemIds[g.id]) bad("duplicate gem id " + g.id);
        gemIds[g.id] = 1;
        if (!["skill", "support", "spirit"].includes(g.kind))
            bad("gem " + g.id + ": kind " + g.kind);
        if ("source" in g) {
            if ("Tier" in g) bad("gem " + g.id + ": has both a Tier and a source");
            if (g.kind === "spirit") bad("gem " + g.id + ": a spirit gem needs a Tier");
            if (!SOURCES.includes(g.source)) bad("gem " + g.id + ": source " + g.source);
        } else if (!Number.isInteger(g.Tier) || g.Tier < 1 || g.Tier >= 100)
            bad("gem " + g.id + ": Tier " + g.Tier);
        Object.keys(g).forEach((k) => {
            if (!["id", "name", "kind", "Tier", "source", "key"].includes(k))
                bad("gem " + g.id + ": unexpected field " + k);
        });
    });

    const zoneIds = {},
        slotKeys = {},
        choiceIds = {},
        counts = { zones: 0, steps: 0 };
    function checkMarkup(where, s) {
        if (typeof s !== "string" || !s.trim()) {
            bad(where + ": empty or non-string text");
            return;
        }
        // Markup can nest, so check the innermost pairs and peel them off until none are left.
        let rest = s,
            prev;
        do {
            prev = rest;
            rest = rest.replace(/\{[^{}]*\}/g, (m) => {
                const mm = /^\{([\w-]+)\|([^{}]+)\}$/.exec(m);
                if (!mm) bad(where + ": malformed markup " + m);
                else if (!KW.has(mm[1])) bad(where + ": unknown keyword kind " + mm[1]);
                return mm ? mm[2] : "";
            });
        } while (rest !== prev);
        if (/[{}]/.test(rest)) bad(where + ": stray brace");
    }

    acts.forEach(({ file, data: act }) => {
        ["act", "title", "zones"].forEach((k) => {
            if (!(k in act)) bad(file + ": missing " + k);
        });
        Object.keys(act).forEach((k) => {
            if (!["act", "title", "zones"].includes(k)) bad(file + ": unexpected field " + k);
        });
        if (act.act !== Number(file.match(/\d+/)[0]))
            bad(file + ": act number " + act.act + " does not match the file name");

        if (!Array.isArray(act.zones)) {
            bad(file + ": zones must be a list");
            return;
        }
        counts.zones += act.zones.length;
        act.zones.forEach((z, zi) => {
            const zw = "zone " + (z.id || "#" + zi);
            if (!/^[a-z0-9-]+$/.test(z.id || "")) bad(zw + ": bad id");
            if (zoneIds[z.id]) bad(zw + ": duplicate id");
            zoneIds[z.id] = 1;
            if (!z.name) bad(zw + ": missing name");
            Object.keys(z).forEach((k) => {
                if (!ZONE_KEYS.has(k)) bad(zw + ": unexpected field " + k);
            });
            if ("waypoint" in z && typeof z.waypoint !== "boolean")
                bad(zw + ": waypoint not boolean");
            if (!("waypoint" in z) && !z.town) bad(zw + ": no waypoint flag and not a town");
            (z.cues || []).forEach((c, i) => {
                checkMarkup(zw + " cue " + i, c.text);
                Object.keys(c).forEach((k) => {
                    if (k !== "text") bad(zw + " cue " + i + ": unexpected field " + k);
                });
            });
            if (!z.steps && !z.pending) bad(zw + ": no steps and not marked pending");
            (z.steps || []).forEach((s, i) => {
                const sw = zw + " step " + (i + 1);
                counts.steps++;
                Object.keys(s).forEach((k) => {
                    if (!STEP_KEYS.has(k)) bad(sw + ": unexpected field " + k);
                });
                checkMarkup(sw, s.text);
                ["optional", "verify"].forEach((k) => {
                    if (k in s && s[k] !== true) bad(sw + ": " + k + " should be true or omitted");
                });
                if (s.gem) {
                    const g = s.gem;
                    if (!KEY.test(g.key || "")) bad(sw + ": gem key " + g.key);
                    if (slotKeys[g.key] || choiceIds[g.key])
                        bad(
                            sw +
                                ": gem slot key " +
                                g.key +
                                " also used in " +
                                (slotKeys[g.key] || choiceIds[g.key]),
                        );
                    slotKeys[g.key] = zw;
                    if (!["skill", "support", "spirit"].includes(g.kind))
                        bad(sw + ": gem kind " + g.kind);
                    if (!Number.isInteger(g.level) || g.level < 1)
                        bad(sw + ": gem level " + g.level);
                    const host = gemHost(s);
                    const inNote = typeof host === "number";
                    const held = inNote ? s.notes[host].text || s.notes[host] : s.text;
                    const lv = /\{gem\|[^}]*\(Lv (\d+)\)/.exec(held);
                    if (lv && Number(lv[1]) !== g.level)
                        bad(
                            sw +
                                (inNote ? " note " + (host + 1) : "") +
                                ": text says Lv " +
                                lv[1] +
                                " but the slot level is " +
                                g.level,
                        );
                    if (host === null)
                        bad(
                            sw +
                                ": has a gem slot but no {gem|...} in the text or a note (picker goes at the end of the text); if it is now {gem-text|...}, delete the step's gem block in the JSON file",
                        );
                    if (!gems.some((x) => x.kind === g.kind && x.Tier <= g.level))
                        bad(sw + ": no eligible gems for " + g.kind + " level " + g.level);
                    Object.keys(g).forEach((k) => {
                        if (!["key", "kind", "level"].includes(k))
                            bad(sw + ": unexpected gem field " + k);
                    });
                } else if (/\{gem\|Uncut/.test(s.text))
                    bad(sw + ": mentions an uncut gem but has no gem slot");
                if ("notes" in s) {
                    if (!Array.isArray(s.notes) || !s.notes.length)
                        bad(sw + ": notes must be a non-empty list");
                    else
                        s.notes.forEach((n, j) => {
                            const nw = sw + " note " + (j + 1);
                            if (typeof n === "string") checkMarkup(nw, n);
                            else {
                                if ("kind" in n && !NOTE_KINDS.has(n.kind))
                                    bad(nw + ": kind " + n.kind);
                                Object.keys(n).forEach((k) => {
                                    if (!["text", "kind", "options", "id"].includes(k))
                                        bad(nw + ": unexpected field " + k);
                                });
                                if ("options" in n) {
                                    // A choice note: a pick-one list shown as a dropdown. The id keys the saved choice in the URL.
                                    if (!n.kind) bad(nw + ": a choice note needs a kind");
                                    if ("text" in n) checkMarkup(nw, n.text);
                                    if (!Array.isArray(n.options) || n.options.length < 2)
                                        bad(nw + ": options must be a list of at least 2");
                                    else
                                        n.options.forEach((o, k) =>
                                            checkMarkup(nw + " option " + (k + 1), o),
                                        );
                                    if (!KEY.test(n.id || "")) bad(nw + ": choice id " + n.id);
                                    else if (choiceIds[n.id] || slotKeys[n.id])
                                        bad(
                                            nw +
                                                ": choice id " +
                                                n.id +
                                                " also used in " +
                                                (choiceIds[n.id] || slotKeys[n.id]),
                                        );
                                    else choiceIds[n.id] = zw;
                                } else {
                                    checkMarkup(nw, n.text);
                                    if ("id" in n) bad(nw + ": id is only for choice notes");
                                }
                            }
                        });
                }
            });
        });
    });

    return {
        problems,
        stats: {
            acts: acts.length,
            zones: counts.zones,
            steps: counts.steps,
            slots: Object.keys(slotKeys).length,
            gems: gems.length,
        },
    };
}

module.exports = { validate };
