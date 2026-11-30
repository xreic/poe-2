// Rebuilds src/content/gems.json from saved poe2db pages. Existing gems keep their keys; new gems are appended.
// Usage: node scripts/build-gems.js <folder with Skill_Gems.html, Support_Gems.html, Spirit_Gems.html> [gems.json]
const fs = require("fs");
const path = require("path");
const { validate } = require("../lib/validate.js");
const [dir, gemsArg] = process.argv.slice(2);
if (!dir) {
    console.error("Usage: node scripts/build-gems.js <pages folder> [gems.json]");
    process.exit(1);
}
const gemsPath = gemsArg || path.join(__dirname, "..", "src", "content", "gems.json");
const ent = (s) =>
    s
        .replace(/&#39;|&#x27;|&apos;/g, "'")
        .replace(/&amp;/g, "&")
        .replace(/&quot;/g, '"')
        .replace(/&nbsp;/g, " ");
function tokens(file, id) {
    const h = fs.readFileSync(dir + "/" + file, "utf8");
    const i = h.indexOf('id="' + id + '"');
    if (i < 0)
        throw new Error(
            file + ': section "' + id + '" not found; the page layout may have changed',
        );
    let seg = h.slice(h.indexOf(">", i) + 1);
    const j = seg.search(/class="tab-pane/);
    if (j > 0) seg = seg.slice(0, seg.lastIndexOf("<", j));
    seg = seg
        .replace(/<img[^>]*>/g, "")
        .replace(/<div class="gem_tags[\s\S]*?<\/div>/g, "")
        .replace(/<[^>]+>/g, "|");
    return ent(seg)
        .split("|")
        .map((s) => s.trim())
        .filter(Boolean);
}
function grouped(file, id) {
    // Category | Tier | gems...
    const t = tokens(file, id);
    const hdr = t.indexOf("Gems"); // header ends with "Weapon|Tier|Gems"
    if (hdr < 0) throw new Error(file + ': no "Gems" header in "' + id + '"');
    const cats = new Set(t.slice(0, hdr).filter((x) => /^[A-Z][a-z]+$/.test(x)));
    const out = [];
    let tier = null,
        cur = false;
    for (let k = hdr + 1; k < t.length; k++) {
        if (cats.has(t[k]) && /^\d+$/.test(t[k + 1] || "")) {
            tier = +t[k + 1];
            k++;
            cur = true;
            continue;
        }
        if (cur) out.push([t[k], tier]);
    }
    return out;
}
function flat(file, id) {
    // Tier | gems...
    const t = tokens(file, id);
    const out = [];
    let tier = null;
    for (let k = t.indexOf("Gems") + 1; k < t.length; k++) {
        if (/^\d+$/.test(t[k])) {
            tier = +t[k];
            continue;
        }
        if (tier) out.push([t[k], tier]);
    }
    return out;
}
const sources = {
    skill: grouped("Skill_Gems.html", "SkillGemsGemcutting"),
    support: flat("Support_Gems.html", "SupportGemsAllGems"),
    spirit: grouped("Spirit_Gems.html", "SpiritGemsGemcutting"),
};
Object.keys(sources).forEach((kind) => {
    if (!sources[kind].length)
        throw new Error("No " + kind + " gems found; gems.json was not changed");
});
const slug = (n) =>
    n
        .toLowerCase()
        .replace(/'/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
const prefix = { skill: "", support: "support-", spirit: "spirit-" };
const old = JSON.parse(fs.readFileSync(gemsPath, "utf8"));
old.gems = old.gems.filter((g) => !/[<>"=]/.test(g.name));
const byId = {};
old.gems.forEach((g) => (byId[g.id] = g));
let next = Math.max(...old.gems.map((g) => parseInt(g.key, 36))) + 1;
const seen = {},
    report = { updated: [], added: {}, missing: [] };
const gems = old.gems.map((g) => ({ ...g }));
for (const kind of ["skill", "support", "spirit"]) {
    const min = {},
        order = [];
    sources[kind].forEach(([n, t]) => {
        if (!(n in min)) order.push(n);
        min[n] = Math.min(min[n] ?? 99, t);
    });
    report.added[kind] = 0;
    order.forEach((n) => {
        const id = prefix[kind] + slug(n);
        seen[id] = 1;
        const ex = byId[id];
        if (ex) {
            if (ex.name !== n || ex.Tier !== min[n])
                report.updated.push(ex.name + " -> " + n + " T" + ex.Tier + "->" + min[n]);
            ex.name = n;
            ex.Tier = min[n];
        } else {
            gems.push({ id, name: n, kind, Tier: min[n], key: next.toString(36).padStart(2, "0") });
            next++;
            report.added[kind]++;
        }
    });
}
old.gems.forEach((g) => {
    if (!seen[g.id]) report.missing.push(g.id);
});
if (next > 36 * 36) throw new Error("out of keys");
old.note =
    "Catalog built from PoE2DB gemcutting lists (skill and spirit gems by weapon type, support gems by tier). Tier is the lowest tier a gem appears at across weapon types. Eligibility rule used by the picker (unverified in game): an uncut gem can become a gem of its own kind whose Tier is at or below the uncut gem's level.";
old.gems = gems;
const content = path.join(__dirname, "..", "src", "content");
const acts = fs
    .readdirSync(content)
    .filter((f) => /^act\d+\.json$/.test(f))
    .map((f) => ({ file: f, data: JSON.parse(fs.readFileSync(path.join(content, f), "utf8")) }));
const { problems } = validate(acts, gems);
if (problems.length)
    throw new Error(
        "The new catalog is invalid; gems.json was not changed:\n" + problems.join("\n"),
    );
fs.writeFileSync(gemsPath, JSON.stringify(old, null, "\t") + "\n");
console.log(JSON.stringify(report, null, 1), "total", gems.length);
