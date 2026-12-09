// Adds a Content Security Policy <meta> to a built page (ADR 0021). GitHub Pages cannot send headers, so the policy
// goes in the page. Inline scripts are allowed by their SHA-256 hash, computed here from the built HTML, because one of
// them (the redirect in src/index.njk) contains the path prefix and so differs between builds.
const crypto = require("crypto");

const SCRIPT_RE = /<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi;
const CHARSET_RE = /<meta\s+charset=[^>]*>/i;
// Script types the browser runs. Anything else, such as application/json, is data and needs no hash.
const JS_TYPES = ["", "text/javascript", "application/javascript", "module"];

function attr(attrs, name) {
    const m = new RegExp("\\s" + name + "(?:\\s*=\\s*(\"[^\"]*\"|'[^']*'|[^\\s>]+))?", "i").exec(
        " " + attrs,
    );
    if (!m) return null;
    return (m[1] || "").replace(/^["']|["']$/g, "");
}

// The 'sha256-…' source of every inline script the browser would run, in page order, without repeats.
function scriptHashes(html) {
    const out = [];
    for (const m of html.matchAll(SCRIPT_RE)) {
        if (attr(m[1], "src") !== null) continue;
        const type = (attr(m[1], "type") || "").trim().toLowerCase();
        if (!JS_TYPES.includes(type)) continue;
        const h =
            "'sha256-" + crypto.createHash("sha256").update(m[2], "utf8").digest("base64") + "'";
        if (!out.includes(h)) out.push(h);
    }
    return out;
}

function policy(hashes) {
    return [
        "default-src 'self'",
        ["script-src 'self'"].concat(hashes).join(" "),
        "style-src 'self'",
        "img-src 'self' data:", // the SVG mask icons in style.css
        "font-src 'self'",
        "connect-src 'self'", // edit mode's saves and the dev server's reload socket
        "object-src 'none'",
        "base-uri 'none'",
        "form-action 'none'",
    ].join("; ");
}

// Returns html with the policy right after <meta charset>, so it applies before any script. A page without one is
// returned unchanged.
function addCsp(html) {
    const charset = CHARSET_RE.exec(html);
    if (!charset) return html;
    const at = charset.index + charset[0].length;
    const meta =
        '\n  <meta http-equiv="Content-Security-Policy" content="' +
        policy(scriptHashes(html)) +
        '">';
    return html.slice(0, at) + meta + html.slice(at);
}

module.exports = { addCsp, scriptHashes, policy };
