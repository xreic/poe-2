// {kind|text} markup -> coloured keyword spans and text styles. Shared by the Eleventy `rich` filter and the
// edit-mode preview, so the preview is rendered exactly like the page.

// Plain text styles: {italics|text}, {bold|text}, {underline|text}.
const TEXT_STYLES = { italics: "em", bold: "strong", underline: "u" };

// perm-buff: permanent buff; switch-buff: permanent but swappable; locked-buff: cannot be reverted.
// gem-text: looks like gem but never gets a picker. Each value is the suffix of the kw- class.
const KW_KINDS = {
    npc: "npc",
    boss: "boss",
    loc: "loc",
    item: "item",
    gem: "gem",
    "gem-text": "gem",
    "perm-buff": "perm-buff",
    "switch-buff": "switch-buff",
    "locked-buff": "locked-buff",
};

function escapeHtml(s) {
    return String(s)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
}

// The gem control that sits right after a gem reward. The list itself is built in the browser from client-data.
function gemPicker(slot) {
    return (
        ' <span class="gem-pick"><button type="button" class="gem-btn" data-slot="' +
        escapeHtml(slot.key) +
        '" aria-haspopup="listbox" aria-expanded="false">Gem &#9662;</button></span>'
    );
}

// Where the picker of a step's gem slot goes: the first {gem|...} in the step text, otherwise the first in its
// notes. Returns "text", the position of the note, or null if there is none. Choice options are plain text, so they
// cannot hold it. Also used on content that has not been checked yet.
function gemHost(step) {
    const has = (s) => typeof s === "string" && /\{gem\|/.test(s);
    if (has(step.text)) return "text";
    const notes = Array.isArray(step.notes) ? step.notes : [];
    const i = notes.findIndex((n) => has(n) || has(n && n.text));
    return i === -1 ? null : i;
}

// Text is escaped first, so the output is safe to mark safe. Markup can nest, e.g. {bold|{italics|text}}: the
// innermost pair is replaced first. With a gem slot, the picker is placed after the first gem keyword (or at the
// end if there is none).
function rich(str, slot) {
    let placed = !slot;
    const re = /\{([\w-]+)\|([^{}]*)\}/g;
    let out = escapeHtml(str);
    let prev;
    do {
        prev = out;
        out = out.replace(re, function (m, kind, text) {
            if (Object.hasOwn(TEXT_STYLES, kind)) {
                const tag = TEXT_STYLES[kind];
                return "<" + tag + ">" + text + "</" + tag + ">";
            }
            if (!Object.hasOwn(KW_KINDS, kind)) return text;
            const span = '<span class="kw kw-' + KW_KINDS[kind] + '">' + text + "</span>";
            if (!placed && kind === "gem") {
                placed = true;
                return span + gemPicker(slot);
            }
            return span;
        });
    } while (out !== prev);
    return placed ? out : out + gemPicker(slot);
}

// Markup removed, text left as is (not escaped). For <option> text, which can't hold spans.
function plain(str) {
    let out = String(str);
    let prev;
    do {
        prev = out;
        out = out.replace(/\{[\w-]+\|([^{}]*)\}/g, "$1");
    } while (out !== prev);
    return out;
}

module.exports = { rich, plain, escapeHtml, gemHost };
