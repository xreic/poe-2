// Tests for the local edit API (lib/edit-api.js) against a throwaway fixture.
const fs = require("fs");
const os = require("os");
const path = require("path");
const assert = require("assert");
const { save, preview, revs, format } = require("../lib/edit-api.js");
const { writeFixture } = require("./fixture.js");

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "poe-edit-"));
const dir = path.join(tmp, "content");
const backups = path.join(tmp, "backups");
writeFixture(dir);

const read = () => JSON.parse(fs.readFileSync(path.join(dir, "act2.json"), "utf8"));
let rev = revs(dir)["2"];
function run(op, useRev) {
    const res = save(
        { act: 2, ops: [].concat(op), rev: useRev === undefined ? rev : useRev },
        dir,
        backups,
    );
    if (res.status === 200) rev = res.rev;
    return res;
}

// setText on a step saves, creates a backup and returns a new revision
let res = run({
    type: "setText",
    target: "step",
    zone: "vastiri-outskirts",
    i: 1,
    text: "Kill {boss|Rathbreaker} quickly.",
});
assert.strictEqual(res.status, 200, JSON.stringify(res));
assert.strictEqual(read().zones[0].steps[1].text, "Kill {boss|Rathbreaker} quickly.");
assert.strictEqual(fs.readdirSync(backups).length, 1);

// flags set and clear
run({ type: "setFlag", zone: "vastiri-outskirts", i: 1, flag: "verify", value: true });
assert.strictEqual(read().zones[0].steps[1].verify, true);
run({ type: "setFlag", zone: "vastiri-outskirts", i: 1, flag: "verify", value: false });
assert.ok(!("verify" in read().zones[0].steps[1]));

// notes: edit a string note, set a kind, collapse back to a string
res = run({
    type: "setText",
    target: "note",
    zone: "the-halani-gates",
    i: 2,
    j: 0,
    text: "Updated note.",
});
assert.strictEqual(res.status, 200, JSON.stringify(res));
run({ type: "setNoteKind", zone: "the-halani-gates", i: 2, j: 0, kind: "permanent" });
assert.deepStrictEqual(read().zones[2].steps[2].notes[0], {
    text: "Updated note.",
    kind: "permanent",
});
run({ type: "setNoteKind", zone: "the-halani-gates", i: 2, j: 0, kind: "" });
assert.strictEqual(read().zones[2].steps[2].notes[0], "Updated note.");

// choice notes: a note becomes a choice note, keeps its fields through edits, and turns back
res = run({
    type: "setNoteOptions",
    zone: "the-halani-gates",
    i: 2,
    j: 0,
    options: ["One", " Two ", ""],
});
assert.strictEqual(res.status, 200, JSON.stringify(res));
const cn = read().zones[2].steps[2].notes[0];
assert.deepStrictEqual(cn.options, ["One", "Two"]);
assert.strictEqual(cn.kind, "reward");
assert.ok(/^[0-9a-z]{2}$/.test(cn.id));
run({ type: "setNoteKind", zone: "the-halani-gates", i: 2, j: 0, kind: "switchable" });
run({ type: "setText", target: "note", zone: "the-halani-gates", i: 2, j: 0, text: "Lead in" });
assert.deepStrictEqual(read().zones[2].steps[2].notes[0], {
    text: "Lead in",
    kind: "switchable",
    options: ["One", "Two"],
    id: cn.id,
});
assert.strictEqual(
    run({ type: "setNoteKind", zone: "the-halani-gates", i: 2, j: 0, kind: "" }).status,
    400,
);
run({ type: "setNoteOptions", zone: "the-halani-gates", i: 2, j: 0, options: [] });
assert.deepStrictEqual(read().zones[2].steps[2].notes[0], { text: "Lead in", kind: "switchable" });

// choice ids are unique among the notes in use, and deleting one leaves nothing behind
const z2 = "the-halani-gates";
const makeChoice = () => {
    assert.strictEqual(
        run([
            { type: "addNote", zone: z2, i: 1 },
            { type: "setNoteOptions", zone: z2, i: 1, j: 0, options: ["A", "B"] },
        ]).status,
        200,
    );
    return read().zones[2].steps[1].notes[0].id;
};
assert.strictEqual(makeChoice(), cn.id); // free again
assert.strictEqual(run({ type: "deleteNote", zone: z2, i: 1, j: 0 }).status, 200);
makeChoice();
assert.strictEqual(run({ type: "deleteStep", zone: z2, i: 1 }).status, 200);
assert.deepStrictEqual(Object.keys(read()).sort(), ["act", "title", "zones"]);
run([
    { type: "addStep", zone: z2, i: 0 },
    { type: "addNote", zone: z2, i: 1 },
    { type: "addNote", zone: z2, i: 1 },
    { type: "setNoteOptions", zone: z2, i: 1, j: 0, options: ["A", "B"] },
    { type: "setNoteOptions", zone: z2, i: 1, j: 1, options: ["A", "B"] },
]);
const two = read().zones[2].steps[1].notes.map((n) => n.id);
assert.strictEqual(new Set(two).size, 2);

// add, move and delete a step
const before = read().zones[0].steps.length;
run({ type: "addStep", zone: "vastiri-outskirts", i: 0 });
assert.strictEqual(read().zones[0].steps[1].text, "New step");
run({ type: "move", target: "step", zone: "vastiri-outskirts", i: 1, dir: 1 });
assert.strictEqual(read().zones[0].steps[2].text, "New step");
run({ type: "deleteStep", zone: "vastiri-outskirts", i: 2 });
assert.strictEqual(read().zones[0].steps.length, before);

// cues: add and delete (a zone without cues gets the key, and loses it again)
run({ type: "addCue", zone: "the-ardura-caravan" });
assert.strictEqual(read().zones[1].cues[0].text, "New cue.");
run({ type: "deleteCue", zone: "the-ardura-caravan", i: 0 });
assert.ok(!("cues" in read().zones[1]));

// refused edits leave the file untouched
const snapshot = fs.readFileSync(path.join(dir, "act2.json"), "utf8");
const refuse = (op, status, re, useRev) => {
    const r = run(op, useRev);
    assert.strictEqual(r.status, status, JSON.stringify(r));
    assert.ok(re.test(r.error), r.error);
    assert.strictEqual(fs.readFileSync(path.join(dir, "act2.json"), "utf8"), snapshot);
};
refuse(
    {
        type: "setText",
        target: "step",
        zone: "vastiri-outskirts",
        i: 1,
        text: "Kill {boss|Rathbreaker.",
    },
    422,
    /stray brace|malformed/,
);
refuse(
    {
        type: "setText",
        target: "step",
        zone: "vastiri-outskirts",
        i: 1,
        text: "Kill {wizard|Rathbreaker}.",
    },
    422,
    /unknown keyword/,
);
refuse(
    {
        type: "setText",
        target: "step",
        zone: "vastiri-outskirts",
        i: 2,
        text: "Return for an {gem|Uncut Skill Gem (Lv 9)}.",
    },
    422,
    /slot level/,
);
refuse(
    { type: "setText", target: "step", zone: "vastiri-outskirts", i: 1, text: "   " },
    422,
    /empty/,
);
refuse({ type: "deleteStep", zone: "vastiri-outskirts", i: 2 }, 400, /gem slot 0j/);
refuse(
    { type: "setText", target: "step", zone: "no-such-zone", i: 0, text: "x" },
    400,
    /unknown zone/,
);
refuse({ type: "frobnicate", zone: "vastiri-outskirts" }, 400, /unknown operation/);
refuse(
    { type: "move", target: "step", zone: "vastiri-outskirts", i: 0, dir: -1 },
    400,
    /cannot move/,
);

// edits sent together are saved together or not at all
refuse(
    [
        { type: "setText", target: "step", zone: "vastiri-outskirts", i: 1, text: "Fine." },
        { type: "setFlag", zone: "vastiri-outskirts", i: 1, flag: "bogus", value: true },
    ],
    400,
    /unknown flag/,
);
refuse(
    [
        { type: "setText", target: "note", zone: z2, i: 1, j: 0, text: "" },
        { type: "setNoteOptions", zone: z2, i: 1, j: 0, options: [] },
    ],
    400,
    /Add note text/,
);
refuse([], 400, /non-empty list/);
refuse([null], 400, /bad operation/);

// a missing revision is refused
refuse({ type: "addCue", zone: "vastiri-outskirts" }, 400, /rev is required/, null);

// a stale revision is refused, with a message that says what to do
const stale = run(
    { type: "setFlag", zone: "vastiri-outskirts", i: 1, flag: "verify", value: true },
    "deadbeef0000",
);
assert.strictEqual(stale.status, 409);
assert.ok(/Reload the page/.test(stale.error));

// content that was already invalid does not block an unrelated edit
fs.writeFileSync(
    path.join(dir, "act1.json"),
    fs.readFileSync(path.join(dir, "act1.json"), "utf8").replace("{npc|Renly}", "{npc|Renly"),
);
res = run({
    type: "setText",
    target: "step",
    zone: "vastiri-outskirts",
    i: 1,
    text: "Kill {boss|Rathbreaker} again.",
});
assert.strictEqual(res.status, 200, JSON.stringify(res));

// a broken step does not hide the same new problem in another step, and the new one is the one reported
const broken = read();
broken.zones[0].steps[3].text = "Go to {loc|Nowhere";
fs.writeFileSync(path.join(dir, "act2.json"), JSON.stringify(broken));
rev = revs(dir)["2"];
const bad = { type: "setText", target: "step", zone: "vastiri-outskirts", i: 0, text: "{npc|X" };
res = run(bad);
assert.strictEqual(res.status, 422, JSON.stringify(res));
assert.strictEqual(res.error, "Not saved. zone vastiri-outskirts step 1: stray brace");
// moving or fixing the broken step is still allowed
assert.strictEqual(
    run({ type: "move", target: "step", zone: "vastiri-outskirts", i: 3, dir: -1 }).status,
    200,
);
assert.strictEqual(run(Object.assign({}, bad, { i: 2, text: "Fixed." })).status, 200);

// a pending zone stays untouched by a cue, stops being pending with its first step, and is again without steps
const pz = "pending-zone";
const withPending = read();
withPending.zones.push({ id: pz, name: "Pending", waypoint: false, pending: true });
fs.writeFileSync(path.join(dir, "act2.json"), JSON.stringify(withPending));
rev = revs(dir)["2"];
const pend = () => read().zones.find((z) => z.id === pz);
run({ type: "addCue", zone: pz });
assert.ok(pend().pending && !("steps" in pend()) && pend().cues.length === 1);
run({ type: "addStep", zone: pz });
assert.ok(!("pending" in pend()) && pend().steps.length === 1);
run({ type: "deleteStep", zone: pz, i: 0 });
assert.ok(pend().pending && !("steps" in pend()));

// a step without a slot can use gem-text
res = run({
    type: "setText",
    target: "step",
    zone: "vastiri-outskirts",
    i: 1,
    text: "Loot an {gem-text|Uncut Skill Gem}",
});
assert.strictEqual(res.status, 200, JSON.stringify(res));

// a gem moves from the step text into a note in two saves; after that the note has to keep it
const vz = "vastiri-outskirts";
const gi = read().zones[0].steps.findIndex((s) => s.gem);
const setNote = (text, j) => ({ type: "setText", target: "note", zone: vz, i: gi, j, text });
const setGemStep = (text) => ({ type: "setText", target: "step", zone: vz, i: gi, text });
assert.ok(!read().zones[0].steps[gi].notes);
assert.strictEqual(run(setGemStep("Talk to {npc|Zarka}")).status, 422); // nowhere to go yet
assert.strictEqual(
    run([
        { type: "addNote", zone: vz, i: gi },
        setNote("{gem|Uncut Skill Gem (Lv 5)}", 0),
        { type: "setNoteKind", zone: vz, i: gi, j: 0, kind: "reward" },
    ]).status,
    200,
);
assert.strictEqual(run(setGemStep("Talk to {npc|Zarka}")).status, 200);
const inNote = fs.readFileSync(path.join(dir, "act2.json"), "utf8");
[
    [{ type: "deleteNote", zone: vz, i: gi, j: 0 }, /no \{gem\|/],
    [setNote("No gem", 0), /no \{gem\|/],
    [setNote("{gem|Uncut Skill Gem (Lv 6)}", 0), /note 1: text says Lv 6/],
].forEach(([op, re]) => {
    const r = run(op);
    assert.strictEqual(r.status, 422, JSON.stringify(r));
    assert.ok(re.test(r.error), r.error);
    assert.strictEqual(fs.readFileSync(path.join(dir, "act2.json"), "utf8"), inNote);
});

// backups are pruned
for (let i = 0; i < 15; i++)
    run({
        type: "setText",
        target: "step",
        zone: "vastiri-outskirts",
        i: 1,
        text: "Kill {boss|Rathbreaker} " + i + ".",
    });
assert.ok(fs.readdirSync(backups).filter((f) => f.startsWith("act2.json.")).length <= 10);

// the writer formats the real act files exactly as they are, so a save only changes the lines it edits
const real = path.join(__dirname, "..", "src", "content");
fs.readdirSync(real)
    .filter((f) => /^act\d+\.json$/.test(f))
    .forEach((f) => {
        const raw = fs.readFileSync(path.join(real, f), "utf8").replace(/\r\n/g, "\n");
        assert.strictEqual(format(JSON.parse(raw)), raw, f);
    });
assert.strictEqual(format({ a: [], b: {} }), '{\n    "a": [],\n    "b": {}\n}\n');
// a list goes on one line if the line is at most 100 columns
const lineCount = (n) => format({ a: ["x".repeat(n)] }).split("\n").length;
assert.strictEqual(lineCount(87), 4); // exactly 100
assert.strictEqual(lineCount(88), 6);

// line breaks become spaces, and an edit that changes nothing writes nothing
const act2 = path.join(dir, "act2.json");
const setStep = (text) => ({
    type: "setText",
    target: "step",
    zone: "vastiri-outskirts",
    i: 1,
    text,
});
assert.strictEqual(run(setStep("Line one\r\n\n  line two\n")).status, 200);
assert.strictEqual(read().zones[0].steps[1].text, "Line one line two");
const untidy = fs.readFileSync(act2, "utf8") + "\n"; // an untidy file is not rewritten either
const kept = fs.readdirSync(backups).sort();
fs.writeFileSync(act2, untidy);
rev = revs(dir)["2"];
res = run(setStep("Line one line two"));
assert.deepStrictEqual(res, { status: 200, rev, unchanged: true });
assert.strictEqual(fs.readFileSync(act2, "utf8"), untidy);
assert.deepStrictEqual(fs.readdirSync(backups).sort(), kept);

// a failed write leaves the file as it was and no temporary file behind
const rename = fs.renameSync;
fs.renameSync = () => {
    throw new Error("EPERM");
};
try {
    res = run(setStep("Never written"));
} finally {
    fs.renameSync = rename;
}
assert.strictEqual(res.status, 500);
assert.ok(/act2\.json could not be written: EPERM/.test(res.error), res.error);
assert.strictEqual(fs.readFileSync(act2, "utf8"), untidy);
assert.ok(!fs.existsSync(act2 + ".tmp"));

// a content file that is not JSON is named
const act1Raw = fs.readFileSync(path.join(dir, "act1.json"), "utf8");
fs.writeFileSync(path.join(dir, "act1.json"), "{");
res = run(setStep("Never written"));
assert.strictEqual(res.status, 422);
assert.ok(/act1\.json is not valid JSON/.test(res.error), res.error);
fs.writeFileSync(path.join(dir, "act1.json"), act1Raw);

// preview renders the same markup as the page and escapes HTML
assert.strictEqual(
    preview({ text: "Talk to {npc|Alva} <b>" }).html,
    'Talk to <span class="kw kw-npc">Alva</span> &lt;b&gt;',
);
assert.strictEqual(preview({}).status, 400);

fs.rmSync(tmp, { recursive: true, force: true });
console.log("edit api tests passed");
