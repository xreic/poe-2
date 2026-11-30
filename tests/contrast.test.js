// Both modes: text and keyword colours must reach WCAG AA (4.5:1) on its --bg and --surface, and on the zone band.
const fs = require("fs");
const path = require("path");
const assert = require("assert");

const css = fs.readFileSync(path.join(__dirname, "..", "src", "assets", "style.css"), "utf8");

function lum(hex) {
    const c = [1, 3, 5]
        .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
        .map((v) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)));
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
function ratio(a, b) {
    const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
}

// The zone band is --accent mixed into --bg; read the share from the stylesheet so the two cannot drift.
const bandMix =
    /\.zone-band\s*\{[^}]*color-mix\(in srgb, var\(--accent\) (\d+)%, var\(--bg\)\)/.exec(css);
assert.ok(bandMix, "zone band background not found");
function band(t) {
    const p = Number(bandMix[1]) / 100;
    const ch = (hex, i) => parseInt(hex.slice(i, i + 2), 16);
    const mix = (i) => Math.round(ch(t.accent, i) * p + ch(t.bg, i) * (1 - p));
    return "#" + [1, 3, 5].map((i) => mix(i).toString(16).padStart(2, "0")).join("");
}

const themes = {};
const re = /:root\[data-theme="([\w-]+)"\]\s*\{([^}]*)\}/g;
let m;
while ((m = re.exec(css))) {
    const vars = {};
    m[2].replace(/--([\w-]+):\s*(#[0-9a-fA-F]{6})/g, (_, k, v) => (vars[k] = v));
    themes[m[1]] = vars;
}
assert.deepStrictEqual(Object.keys(themes).sort(), ["dark", "light"]);

const textTokens = [
    "ink",
    "muted",
    "accent",
    "t-permanent",
    "t-switch",
    "t-locked",
    "t-warn",
    "kw-npc",
    "kw-boss",
    "kw-loc",
    "kw-gem",
    "kw-item",
];
Object.keys(themes).forEach((name) => {
    const t = themes[name];
    const bandBg = band(t);
    textTokens.forEach((tok) => {
        // --accent is never a text colour on the band
        if (tok !== "accent") {
            const r = ratio(t[tok], bandBg);
            assert.ok(
                r >= 4.5,
                name + ": --" + tok + " on the zone band is " + r.toFixed(2) + ":1",
            );
        }
        assert.ok(t[tok], name + " is missing --" + tok);
        ["bg", "surface"].forEach((bgTok) => {
            const r = ratio(t[tok], t[bgTok]);
            assert.ok(
                r >= 4.5,
                name + ": --" + tok + " on --" + bgTok + " is " + r.toFixed(2) + ":1",
            );
        });
    });
});
console.log("contrast tests passed");
