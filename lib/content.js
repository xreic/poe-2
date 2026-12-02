// Reads the guide content fresh from disk on every call, so a rebuild always sees edits made while
// `npm start` is running (Eleventy caches data files it can't see changing, and fs reads aren't tracked).
const fs = require("fs");
const path = require("path");
const { gemHost } = require("./rich.js");

const dir = path.join(__dirname, "..", "src", "content");

function readJSON(file) {
    return JSON.parse(fs.readFileSync(path.resolve(dir, file), "utf8"));
}

function loadGems() {
    return readJSON("gems.json").gems;
}

// The game patch the guide covers. Links made for any other patch are not loaded.
function loadPatch(file) {
    const patch = readJSON(file || "patch.json").patch;
    if (!/^\d+\.\d+\.\d+$/.test(patch))
        throw new Error("patch.json: patch must look like 1.2.3, not " + patch);
    return patch;
}

function loadActs() {
    return fs
        .readdirSync(dir)
        .filter(function (f) {
            return /^act\d+\.json$/.test(f);
        })
        .sort()
        .map(function (f) {
            const act = readJSON(f);
            // Gem slots live on the steps that award them; collect them here in route order.
            act.gemSlots = [];
            act.zones.forEach(function (z) {
                (z.steps || []).forEach(function (st) {
                    if (st.gem) act.gemSlots.push(st.gem);
                    // A note is a plain string (helper text) or { text, kind } for rewards and permanent effects.
                    st.notes = (st.notes || []).map(function (n) {
                        return typeof n === "string" ? { text: n } : Object.assign({}, n);
                    });
                    // The slot is handed to the text that shows its picker.
                    if (st.gem) {
                        const host = gemHost(st);
                        if (typeof host === "number") st.notes[host].gem = st.gem;
                        else st.textGem = st.gem;
                    }
                });
            });
            return act;
        });
}

// What the browser needs to decode a link: the patch, the act numbers, every gem slot and choice note (with the zone they are in,
// for messages) and the gems.
function loadClientData() {
    const slots = [],
        choices = [],
        acts = [];
    loadActs().forEach(function (a) {
        acts.push(a.act);
        a.zones.forEach(function (z) {
            (z.steps || []).forEach(function (st) {
                if (st.gem)
                    slots.push({
                        key: st.gem.key,
                        kind: st.gem.kind,
                        level: st.gem.level,
                        zone: z.name,
                        act: a.act,
                    });
                st.notes.forEach(function (n) {
                    if (n.options)
                        choices.push({
                            id: n.id,
                            count: n.options.length,
                            zone: z.name,
                            act: a.act,
                        });
                });
            });
        });
    });
    return {
        patch: loadPatch(),
        acts: acts,
        slots: slots,
        choices: choices,
        gems: loadGems().map(function (g) {
            const gem = { key: g.key, kind: g.kind, name: g.name };
            if (g.source) gem.source = g.source;
            else gem.Tier = g.Tier;
            return gem;
        }),
    };
}

module.exports = { loadActs, loadGems, loadPatch, loadClientData };
