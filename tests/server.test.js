// edit-api middleware, remaining edit operations, and the content loaders.
const assert = require("assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { EventEmitter } = require("events");
const api = require("../lib/edit-api.js");
const content = require("../lib/content.js");
const { writeFixture } = require("./fixture.js");

function call(method, url, body, headers, ip) {
    return new Promise((resolve) => {
        const req = new EventEmitter();
        req.method = method;
        req.url = url;
        req.socket = { remoteAddress: ip || "127.0.0.1" };
        req.headers = Object.assign(
            { host: "localhost:8080", "content-type": "application/json" },
            headers,
        );
        const res = {
            setHeader() {},
            end(s) {
                resolve({ status: this.statusCode, body: JSON.parse(s) });
            },
        };
        api.middleware(req, res, () => resolve({ next: true }));
        if (method === "POST")
            setImmediate(() => {
                // one byte per chunk, so multi-byte characters are always split
                for (const byte of Buffer.from(body)) req.emit("data", Buffer.from([byte]));
                req.emit("end");
            });
    });
}

(async () => {
    assert.ok((await call("GET", "/__edit/save", "")).next);
    assert.ok((await call("POST", "/other", "")).next);
    assert.strictEqual((await call("POST", "/__edit/preview", "{bad")).status, 400);
    assert.strictEqual((await call("POST", "/__edit/nope", "{}")).status, 404);
    assert.strictEqual((await call("POST", "/__edit/preview", "{}")).status, 400);
    const p = await call("POST", "/__edit/preview", JSON.stringify({ text: "{npc|A}" }));
    assert.strictEqual(p.status, 200);
    assert.ok(p.body.html.includes("kw-npc"));
    assert.strictEqual(
        (await call("POST", "/__edit/preview", "{}", { origin: "http://evil.example" })).status,
        403,
    );
    assert.strictEqual(
        (
            await call("POST", "/__edit/preview", JSON.stringify({ text: "x" }), {
                origin: "http://localhost:8080",
            })
        ).status,
        200,
    );
    assert.strictEqual(
        (await call("POST", "/__edit/save", JSON.stringify({ act: "x" }))).status,
        400,
    );

    const arrow = await call("POST", "/__edit/preview", JSON.stringify({ text: "A ➔ B" }));
    assert.strictEqual(arrow.body.html, "A ➔ B");

    // only this computer, a local host name, our own origin and JSON are accepted
    const text = JSON.stringify({ text: "x" });
    const status = async (headers, ip) =>
        (await call("POST", "/__edit/preview", text, headers, ip)).status;
    for (const ip of ["192.168.1.20", "::ffff:192.168.1.20", "fe80::1"])
        assert.strictEqual(await status({}, ip), 403, ip);
    for (const ip of ["127.0.0.1", "::1", "::ffff:127.0.0.1"])
        assert.strictEqual(await status({}, ip), 200, ip);
    for (const host of ["127.0.0.1:8080", "[::1]:8080", "localhost"])
        assert.strictEqual(await status({ host }), 200, host);
    for (const host of ["evil.example:8080", "localhost.evil.example", ""])
        assert.strictEqual(await status({ host, origin: "http://" + host }), 403, host);
    assert.strictEqual(await status({ origin: "null" }), 403);
    assert.strictEqual(await status({ "content-type": "text/plain" }), 415);
    assert.strictEqual(await status({ "content-type": "application/json; charset=utf-8" }), 200);

    // a body over the limit is refused once, and not parsed
    assert.strictEqual((await call("POST", "/__edit/save", "x".repeat(200001))).status, 413);

    // remaining operations, on a fixture
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "poe-srv-"));
    writeFixture(tmp);
    const bk = path.join(tmp, "bk");
    const read = () => JSON.parse(fs.readFileSync(path.join(tmp, "act2.json"), "utf8"));
    const run = (op) =>
        api.save(
            {
                act: 2,
                ops: [Object.assign({ zone: "vastiri-outskirts" }, op)],
                rev: api.revs(tmp)["2"],
            },
            tmp,
            bk,
        );
    const ok = (op) => {
        const r = run(op);
        assert.strictEqual(r.status, 200, JSON.stringify(r));
        return read().zones[0];
    };

    let z = ok({ type: "setText", target: "cue", i: 0, text: "Edited cue." });
    assert.strictEqual(z.cues[0].text, "Edited cue.");
    const n0 = (z.steps[1].notes || []).length;
    ok({ type: "addNote", i: 1 });
    z = ok({ type: "addNote", i: 1 });
    assert.strictEqual(z.steps[1].notes.length, n0 + 2);
    ok({ type: "setText", target: "note", i: 1, j: n0, text: "First." });
    z = ok({ type: "move", target: "note", i: 1, j: n0, dir: 1 });
    assert.strictEqual(z.steps[1].notes[n0 + 1], "First.");
    ok({ type: "deleteNote", i: 1, j: n0 });
    z = ok({ type: "deleteNote", i: 1, j: n0 });
    assert.strictEqual((z.steps[1].notes || []).length, n0);
    ok({ type: "addCue" });
    ok({ type: "setText", target: "cue", i: read().zones[0].cues.length - 1, text: "Last cue." });
    z = ok({ type: "addCue" });
    const c = z.cues.length;
    z = ok({ type: "move", target: "cue", i: c - 1, dir: -1 });
    assert.strictEqual(z.cues[c - 1].text, "Last cue.");
    assert.strictEqual(run({ type: "setFlag", i: 1, flag: "bogus", value: true }).status, 400);
    assert.strictEqual(run({ type: "setText", target: "nope", i: 1, text: "x" }).status, 400);
    assert.strictEqual(run({ type: "setText", target: "step", i: 999, text: "x" }).status, 400);
    assert.strictEqual(run({ type: "setText", target: "step", i: 1 }).status, 400);
    assert.strictEqual(run({ type: "move", target: "step", i: 1, dir: 2 }).status, 400);
    assert.strictEqual(
        api.save({ act: 99, ops: [{ type: "addCue", zone: "x" }] }, tmp, bk).status,
        400,
    );
    assert.ok(/^[0-9a-f]{12}$/.test(api.revs(tmp)["2"]));
    fs.rmSync(tmp, { recursive: true, force: true });

    // content loaders
    const acts = content.loadActs();
    assert.ok(acts.length >= 6);
    acts.forEach((a) => {
        assert.ok(Array.isArray(a.gemSlots));
        a.zones.forEach((zn) =>
            (zn.steps || []).forEach((s) =>
                (s.notes || []).forEach((n) => assert.strictEqual(typeof n, "object")),
            ),
        );
    });
    // every gem slot is handed to exactly one text: the step's or one of its notes'
    acts.forEach((a) =>
        a.zones.forEach((zn) =>
            (zn.steps || []).forEach((s) => {
                const held = [s.textGem, ...(s.notes || []).map((n) => n.gem)].filter(Boolean);
                assert.deepStrictEqual(held, s.gem ? [s.gem] : []);
            }),
        ),
    );
    const cd = content.loadClientData();
    assert.strictEqual(
        cd.slots.length,
        acts.reduce((n, a) => n + a.gemSlots.length, 0),
    );
    assert.strictEqual(cd.patch, content.loadPatch());
    const badPatch = path.join(os.tmpdir(), "poe-patch-" + process.pid + ".json");
    ["0.5", "v3", "0.5.5h", ""].forEach((p) => {
        fs.writeFileSync(badPatch, JSON.stringify({ patch: p }));
        assert.throws(() => content.loadPatch(badPatch), /must look like/);
    });
    fs.rmSync(badPatch);
    assert.deepStrictEqual(Object.keys(cd.slots[0]).sort(), [
        "act",
        "key",
        "kind",
        "level",
        "zone",
    ]);
    const noteOptions = acts.flatMap((a) =>
        a.zones.flatMap((z) =>
            (z.steps || []).flatMap((s) =>
                s.notes
                    .filter((n) => n.options)
                    .map((n) => [n.id, n.options.length, z.name, a.act]),
            ),
        ),
    );
    assert.ok(noteOptions.length > 0);
    assert.deepStrictEqual(
        cd.choices.map((c) => [c.id, c.count, c.zone, c.act]),
        noteOptions,
    );
    assert.deepStrictEqual(Object.keys(cd.gems[0]).sort(), ["Tier", "key", "kind", "name"]);
    const uncuttable = cd.gems.filter((g) => !g.Tier);
    assert.deepStrictEqual(Object.keys(uncuttable[0]).sort(), ["key", "kind", "name", "source"]);
    ["Firebolt", "Cast on Block", "Skyfall", "Auto Reload", "Scouring Flame"].forEach((n) =>
        assert.ok(
            uncuttable.some((g) => g.name === n),
            n,
        ),
    );
    // left out on purpose: basic attacks, unused entries, lineage supports
    ["Mace Strike", "Maul", "[DNT] Crushing Earth", "Dialla's Desire", "Zarokh's Revolt"].forEach(
        (n) => assert.ok(!cd.gems.some((g) => g.name === n), n),
    );
    assert.strictEqual(content.loadGems().length, cd.gems.length);
    console.log("server tests passed");
})().catch((e) => {
    console.error(e);
    process.exit(1);
});
