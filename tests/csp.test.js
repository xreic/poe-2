// The Content Security Policy added to every built page (lib/csp.js, ADR 0021).
const assert = require("assert");
const crypto = require("crypto");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { execFileSync } = require("child_process");
const { addCsp, scriptHashes } = require("../lib/csp.js");

const sha = (s) =>
    "'sha256-" + crypto.createHash("sha256").update(s, "utf8").digest("base64") + "'";

// hashes: inline scripts only, data blocks and external scripts left out, each once
const page =
    '<html><head><meta charset="utf-8"><script>var a=1</script>' +
    '<script type="module">b()</script><script type=text/javascript>c()</script>' +
    '<script src="/x.js"></script><script type="application/json">{"d":1}</script>' +
    "<script>var a=1</script></head><body></body></html>";
assert.deepStrictEqual(scriptHashes(page), [sha("var a=1"), sha("b()"), sha("c()")]);
assert.deepStrictEqual(scriptHashes("<script>\n  é ➔\n</script>"), [sha("\n  é ➔\n")]);

// placed right after <meta charset>, before any script
const out = addCsp(page);
const meta = out.match(/<meta http-equiv="Content-Security-Policy" content="([^"]*)">/);
assert.ok(meta);
assert.ok(out.indexOf(meta[0]) > out.indexOf('<meta charset="utf-8">'));
assert.ok(out.indexOf(meta[0]) < out.indexOf("<script"));
assert.ok(meta[1].includes("script-src 'self' " + sha("var a=1")));
assert.ok(/object-src 'none'/.test(meta[1]) && /base-uri 'none'/.test(meta[1]));
assert.ok(!/'unsafe-/.test(meta[1]));
assert.strictEqual(addCsp("<p>no charset</p>"), "<p>no charset</p>");

// the real build, with a path prefix so the redirect script differs from a plain build
const outDir = fs.mkdtempSync(path.join(os.tmpdir(), "poe-csp-"));
const bin = path.join(__dirname, "..", "node_modules", "@11ty", "eleventy", "cmd.cjs");
try {
    execFileSync(process.execPath, [bin, "--quiet", "--output=" + outDir], {
        cwd: path.join(__dirname, ".."),
        env: Object.assign({}, process.env, { PATH_PREFIX: "/poe-2/", POE_EDIT: "" }),
        stdio: "pipe",
    });
    const pages = fs
        .readdirSync(outDir, { recursive: true })
        .filter((f) => f.endsWith(".html"))
        .map((f) => path.join(outDir, f));
    assert.ok(pages.length >= 8, "built pages: " + pages.length);
    let hashed = 0;
    pages.forEach((file) => {
        const html = fs.readFileSync(file, "utf8");
        const metas = html.match(/http-equiv="Content-Security-Policy"/g) || [];
        assert.strictEqual(metas.length, 1, file);
        const csp = html.match(/http-equiv="Content-Security-Policy" content="([^"]*)"/)[1];
        scriptHashes(html).forEach((h) => assert.ok(csp.includes(h), file + " misses " + h));
        hashed += scriptHashes(html).length;
    });
    assert.ok(hashed > 0, "no inline script was checked");
} finally {
    fs.rmSync(outDir, { recursive: true, force: true });
}

console.log("csp tests passed");
