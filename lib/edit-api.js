// Local edit mode: applies one edit to an act file and writes it, but only if the content still validates.
// Only registered when POE_EDIT=1 (see eleventy.config.cjs); the published site never includes any of this.
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { validate } = require("./validate.js");
const { rich } = require("./rich.js");

const defaultDir = path.join(__dirname, "..", "src", "content");
// Backups live in .cache (gitignored, outside the watched content folder, so writing one does not rebuild).
const defaultBackupDir = path.join(__dirname, "..", ".cache", "edit-backup");
const KEEP_BACKUPS = 10;
const MAX_BODY = 200000;
const PRINT_WIDTH = 100; // as in .prettierrc.json

class EditError extends Error {
    constructor(message, status) {
        super(message);
        this.status = status || 400;
    }
}

function hash(text) {
    return crypto.createHash("sha1").update(text).digest("hex").slice(0, 12);
}

function actFiles(dir) {
    return fs
        .readdirSync(dir)
        .filter((f) => /^act\d+\.json$/.test(f))
        .sort();
}

function readJSON(dir, file) {
    const raw = fs.readFileSync(path.join(dir, file), "utf8");
    try {
        return JSON.parse(raw);
    } catch (e) {
        throw new EditError("Not saved. " + file + " is not valid JSON: " + e.message, 422);
    }
}

function readActs(dir) {
    return actFiles(dir).map((f) => ({ file: f, data: readJSON(dir, f) }));
}

function readGems(dir) {
    return readJSON(dir, "gems.json").gems;
}

// { "1": "<hash>", ... } of the act files as they are on disk now; the page carries this so a save can tell
// whether the file changed after the page was built.
function revs(dir) {
    const out = {};
    actFiles(dir || defaultDir).forEach((f) => {
        out[f.match(/\d+/)[0]] = hash(fs.readFileSync(path.join(dir || defaultDir, f), "utf8"));
    });
    return out;
}

function need(cond, msg) {
    if (!cond) throw new EditError(msg);
}

// A 2-character id, "n0" to "zz", that no gem slot or choice note uses, in any act.
function freeChoiceId(acts) {
    const used = new Set();
    acts.forEach(({ data }) => {
        (data.zones || []).forEach((z) =>
            (z.steps || []).forEach((s) => {
                if (s.gem) used.add(s.gem.key);
                (s.notes || []).forEach((n) => used.add(n.id));
            }),
        );
    });
    for (const a of "nopqrstuvwxyz")
        for (const b of "0123456789abcdefghijklmnopqrstuvwxyz") if (!used.has(a + b)) return a + b;
    throw new EditError("No free choice id left");
}

function noteText(n) {
    return typeof n === "string" ? n : n.text;
}

// Applies one edit to an act's parsed JSON, in place. Throws EditError for a request that makes no sense.
// acts is every act, including this one, for picking an unused choice id.
function applyOp(act, op, acts) {
    need(op && typeof op === "object", "bad operation");
    need(Array.isArray(act.zones), "this act has no zones list");
    const zone = act.zones.find((z) => z.id === op.zone);
    need(zone, "unknown zone " + op.zone);
    const steps = zone.steps || [];
    const step = () => {
        need(Number.isInteger(op.i) && steps[op.i], "unknown step " + op.i);
        return steps[op.i];
    };
    const note = () => {
        const s = step();
        need(
            Number.isInteger(op.j) && s.notes && s.notes[op.j] !== undefined,
            "unknown note " + op.j,
        );
        return s;
    };
    const cue = () => {
        need(Number.isInteger(op.i) && zone.cues && zone.cues[op.i], "unknown cue " + op.i);
        return zone.cues;
    };
    const text = () => {
        need(typeof op.text === "string", "text is required");
        // One line: the textarea allows line breaks, the page does not show them.
        return op.text.replace(/\s*[\r\n]+\s*/g, " ").trim();
    };

    switch (op.type) {
        case "setText":
            if (op.target === "step") step().text = text();
            else if (op.target === "cue") cue()[op.i].text = text();
            else if (op.target === "note") {
                const s = note();
                const n = s.notes[op.j];
                if (typeof n === "string") s.notes[op.j] = text();
                else if (n.options && !text())
                    delete n.text; // a choice note's lead-in is optional
                else n.text = text();
            } else throw new EditError("unknown target " + op.target);
            break;
        case "setFlag": {
            const s = step();
            need(op.flag === "optional" || op.flag === "verify", "unknown flag " + op.flag);
            if (op.value) s[op.flag] = true;
            else delete s[op.flag];
            break;
        }
        case "setNoteKind": {
            const s = note();
            const n = s.notes[op.j];
            if (typeof n === "object" && n.options) {
                need(op.kind, "A choice note needs a kind");
                n.kind = op.kind;
                break;
            }
            const t = noteText(n);
            s.notes[op.j] = op.kind ? { text: t, kind: op.kind } : t;
            break;
        }
        case "setNoteOptions": {
            // Turns a note into a choice note, or edits its options. An empty list turns it back into a plain note.
            const s = note();
            const n = s.notes[op.j];
            need(Array.isArray(op.options), "options must be a list");
            const opts = op.options.map((o) => String(o).trim()).filter(Boolean);
            if (!opts.length) {
                need(typeof n === "object" && n.options, "This note has no options");
                const t = n.text || "";
                need(t, "Add note text before removing the options");
                s.notes[op.j] = n.kind ? { text: t, kind: n.kind } : t;
                break;
            }
            const obj = typeof n === "string" ? { text: n } : n;
            const out = {};
            if (obj.text) out.text = obj.text;
            out.kind = obj.kind || "reward";
            out.options = opts;
            out.id = obj.id || freeChoiceId(acts);
            s.notes[op.j] = out;
            break;
        }
        case "addStep": {
            const at = Number.isInteger(op.i) ? op.i + 1 : steps.length;
            steps.splice(at, 0, { text: "New step" });
            // A zone with steps is no longer "not written yet".
            zone.steps = steps;
            delete zone.pending;
            break;
        }
        case "deleteStep": {
            const s = step();
            need(
                !s.gem,
                "This step holds gem slot " + s.gem?.key + ". Remove gem slots in the JSON file.",
            );
            steps.splice(op.i, 1);
            if (!steps.length) {
                delete zone.steps;
                zone.pending = true;
            }
            break;
        }
        case "addNote": {
            const s = step();
            (s.notes || (s.notes = [])).push("New note");
            break;
        }
        case "deleteNote": {
            const s = note();
            s.notes.splice(op.j, 1);
            if (!s.notes.length) delete s.notes;
            break;
        }
        case "addCue":
            (zone.cues || (zone.cues = [])).push({ text: "New cue." });
            break;
        case "deleteCue":
            cue().splice(op.i, 1);
            if (!zone.cues.length) delete zone.cues;
            break;
        case "move": {
            need(op.dir === -1 || op.dir === 1, "dir must be -1 or 1");
            const list =
                op.target === "note"
                    ? (note(), steps[op.i].notes)
                    : op.target === "cue"
                      ? cue()
                      : (step(), steps);
            const from = op.target === "note" ? op.j : op.i;
            const to = from + op.dir;
            need(to >= 0 && to < list.length, "cannot move further");
            list.splice(to, 0, list.splice(from, 1)[0]);
            break;
        }
        default:
            throw new EditError("unknown operation " + op.type);
    }
}

// Step, note and cue numbers shift when something is added, deleted or moved, so compare problems with the
// numbers masked.
const mask = (p) => p.replace(/\b(step|note|cue) \d+/g, "$1 #");

// The problems in after that were not there before. Masked problems are counted, so one broken step does not
// hide the same new problem in another. Exact matches are used up first, so the new one is the one reported.
function newProblems(before, after) {
    const left = {};
    before.forEach((p) => (left[mask(p)] = (left[mask(p)] || 0) + 1));
    const known = new Set(before);
    return [...after.filter((p) => known.has(p)), ...after.filter((p) => !known.has(p))].filter(
        (p) => !(left[mask(p)]-- > 0),
    );
}

// Formats JSON the way Prettier formats the act files, so a save only changes the lines it edits: 4 spaces, and a
// list of plain values on one line if it fits. start is the column the value begins at, end what follows it.
function formatValue(v, indent, start, end) {
    if (v === null || typeof v !== "object") return JSON.stringify(v);
    const pad = " ".repeat(indent + 4);
    const close = "\n" + " ".repeat(indent);
    if (Array.isArray(v)) {
        if (v.every((x) => x === null || typeof x !== "object")) {
            const line = "[" + v.map((x) => JSON.stringify(x)).join(", ") + "]";
            if (!v.length || start + line.length + end <= PRINT_WIDTH) return line;
        }
        const items = v.map((x) => pad + formatValue(x, indent + 4, indent + 4, 1));
        return "[\n" + items.join(",\n") + close + "]";
    }
    const keys = Object.keys(v);
    if (!keys.length) return "{}";
    const lines = keys.map((k, i) => {
        const head = pad + JSON.stringify(k) + ": ";
        return head + formatValue(v[k], indent + 4, head.length, i < keys.length - 1 ? 1 : 0);
    });
    return "{\n" + lines.join(",\n") + close + "}";
}

function format(data) {
    return formatValue(data, 0, 0, 0) + "\n";
}

function backup(bdir, file, raw) {
    fs.mkdirSync(bdir, { recursive: true });
    fs.writeFileSync(path.join(bdir, file + "." + Date.now()), raw);
    fs.readdirSync(bdir)
        .filter((f) => f.startsWith(file + "."))
        .sort()
        .slice(0, -KEEP_BACKUPS)
        .forEach((f) => fs.unlinkSync(path.join(bdir, f)));
}

// req: { act, rev, ops }. The ops are applied in order and saved together: if one is refused, none are.
// Returns { status, ... }. 200 saved (or unchanged: nothing is written), 400 bad request, 409 file changed since the page was built,
// 422 the edit would make the content invalid or a content file is not JSON, 500 the file could not be written.
function save(req, dir, backupDir) {
    dir = dir || defaultDir;
    try {
        const actNo = String(req && req.act);
        need(/^\d+$/.test(actNo), "bad act");
        const file = "act" + actNo + ".json";
        need(actFiles(dir).includes(file), "unknown act " + actNo);
        const full = path.join(dir, file);
        const raw = fs.readFileSync(full, "utf8");
        need(Array.isArray(req.ops) && req.ops.length, "ops must be a non-empty list");
        need(typeof req.rev === "string" && req.rev, "rev is required");
        if (hash(raw) !== req.rev) {
            return {
                status: 409,
                error:
                    file +
                    " changed on disk after this page loaded. Reload the page, then repeat the edit.",
            };
        }

        const gems = readGems(dir);
        const acts = readActs(dir);
        const act = acts.find((a) => a.file === file).data;
        const original = format(act);
        const before = validate(acts, gems).problems;
        req.ops.forEach((op) => applyOp(act, op, acts));
        const created = newProblems(before, validate(acts, gems).problems);
        if (created.length) return { status: 422, error: "Not saved. " + created.join("; ") };

        const next = format(act);
        if (next === original) return { status: 200, rev: req.rev, unchanged: true };
        backup(backupDir || defaultBackupDir, file, raw);
        try {
            fs.writeFileSync(full + ".tmp", next);
            fs.renameSync(full + ".tmp", full);
        } catch (e) {
            fs.rmSync(full + ".tmp", { force: true });
            throw new EditError("Not saved. " + file + " could not be written: " + e.message, 500);
        }
        return { status: 200, rev: hash(next) };
    } catch (e) {
        if (e instanceof EditError) return { status: e.status, error: e.message };
        throw e;
    }
}

function preview(req) {
    if (typeof req.text !== "string") return { status: 400, error: "text is required" };
    return { status: 200, html: rich(req.text) };
}

// The dev server listens on every network interface, so only accept requests from this machine, addressed to a
// local host name (a rebound DNS name would otherwise look same-origin), sent by our own page or a local tool.
// Requiring JSON means a page on another site cannot send one without a CORS preflight.
function refusal(req) {
    const ip = req.socket.remoteAddress || "";
    if (ip !== "::1" && !/^(::ffff:)?127\./.test(ip))
        return { status: 403, error: "Edit mode only accepts requests from this computer" };
    const host = req.headers.host || "";
    if (!/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(host))
        return { status: 403, error: "Edit mode only works on localhost" };
    const origin = req.headers.origin;
    if (origin !== undefined && origin !== "http://" + host && origin !== "https://" + host)
        return { status: 403, error: "cross-origin request refused" };
    if (!/^application\/json\s*(;|$)/i.test(req.headers["content-type"] || ""))
        return { status: 415, error: "Content-Type must be application/json" };
    return null;
}

// Connect-style middleware for the Eleventy dev server. Anything but POST /__edit/* falls through.
function middleware(req, res, next) {
    if (req.method !== "POST" || !req.url.startsWith("/__edit/")) return next();
    const refused = refusal(req);
    if (refused) return send(res, refused);
    const chunks = [];
    let size = 0;
    req.on("data", (chunk) => {
        if (size > MAX_BODY) return; // already refused
        // Decoded only once complete: a character such as ➔ can be split across chunks.
        chunks.push(Buffer.from(chunk));
        size += chunk.length;
        if (size > MAX_BODY) {
            chunks.length = 0;
            send(res, { status: 413, error: "The edit is too large" });
        }
    });
    req.on("end", () => {
        if (size > MAX_BODY) return;
        let json;
        try {
            json = JSON.parse(Buffer.concat(chunks).toString("utf8"));
        } catch (e) {
            return send(res, { status: 400, error: "invalid JSON" });
        }
        try {
            if (req.url === "/__edit/save") return send(res, save(json));
            if (req.url === "/__edit/preview") return send(res, preview(json));
            return send(res, { status: 404, error: "not found" });
        } catch (e) {
            return send(res, { status: 500, error: e.message });
        }
    });
}

function send(res, result) {
    res.statusCode = result.status;
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify(result));
}

module.exports = { applyOp, format, save, preview, middleware, revs, EditError };
