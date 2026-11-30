// Text size scales only type: every font-size must use a --fs-* token, and the tokens (the one place
// the --ts multiplier is applied) must all be defined in style.css.
const fs = require("fs");
const path = require("path");
const assert = require("assert");

const root = path.join(__dirname, "..", "src");
const files = ["assets/style.css", "edit-assets/edit.css"].map((f) => [
    f,
    fs.readFileSync(path.join(root, f), "utf8"),
]);

const styleCss = files[0][1];
const defined = new Set();
styleCss.replace(/--(fs-[\w-]+):\s*calc\([^;]*var\(--ts\)\)/g, (_, k) => defined.add(k));
assert(defined.size > 0, "no --fs-* tokens found in style.css");

for (const [name, css] of files) {
    for (const m of css.matchAll(/font-size:\s*([^;]+);/g)) {
        const v = m[1].trim();
        const t = /^var\(--(fs-[\w-]+)\)$/.exec(v);
        assert(t, `${name}: font-size "${v}" must be a var(--fs-*) token`);
        assert(defined.has(t[1]), `${name}: --${t[1]} is not defined with var(--ts)`);
    }
}

// Only .content scales: the tokens are redeclared there and every override is scoped to it.
assert(
    /:root,\s*\.content\s*\{[^}]*--fs-body:/.test(styleCss),
    "tokens must be on :root, .content",
);
assert(
    /\n\.content\s*\{\s*font-size: var\(--fs-body\)/.test(styleCss),
    ".content needs its own font-size",
);
const steps = [...styleCss.matchAll(/:root\[data-textsize="(\w+)"\]([^{]*)\{\s*--ts:\s*[\d.]+/g)];
assert.deepStrictEqual(
    steps.map((s) => s[1]),
    ["xs", "sm", "lg", "xl"],
);
for (const s of steps)
    assert.strictEqual(s[2].trim(), ".content", s[1] + " must only scale .content");

console.log("textsize.test.js ok");
