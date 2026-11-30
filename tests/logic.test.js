const assert = require("assert");
const L = require("../src/assets/logic.js");
const { loadClientData } = require("../lib/content.js");

// catalog keys of the real content are present, well formed and unique
const real = loadClientData();
assert.deepStrictEqual(L.checkCatalog(real.slots, real.gems), []);

// eligibility: same kind, Tier <= slot level
const first = real.slots.find((s) => s.key === "01");
assert.ok(
    L.eligibleGems(first, real.gems).every((g) => g.kind === first.kind && g.Tier <= first.level),
);

// the sample link from the content guide
const none = { gems: {}, choices: {}, otherPatch: false, from: null, dropped: [] };
const sample = L.decodeLink({ v: real.patch, s: "0103-0301", c: null }, real);
assert.deepStrictEqual(sample, { ...none, gems: { "01": "03", "03": "01" } });

// everything below uses fixed data, so editing the guide cannot break it
const data = {
    patch: "1.2.3",
    slots: [
        { key: "01", kind: "skill", level: 1, zone: "Alpha", act: 1 },
        { key: "02", kind: "skill", level: 5, zone: "Beta", act: 2 },
    ],
    gems: [
        { key: "01", kind: "skill", Tier: 1, name: "Spark" },
        { key: "02", kind: "skill", Tier: 3, name: "Comet" },
        { key: "03", kind: "support", Tier: 1, name: "Pierce" },
    ],
    choices: [{ id: "n0", count: 2, zone: "Beta", act: 2 }],
};
const decode = (s, c, v = "1.2.3") => L.decodeLink({ v, s, c }, data);
const issues = (r) => L.groupIssues(r, data.patch);

// round trip; the patch is written only with picks
const full = { gems: { "02": "02", "01": "01" }, choices: { n0: "1" } };
const link = L.encodeLink(full, data.patch);
assert.deepStrictEqual(link, { v: "1.2.3", s: "0101-0202", c: "n0.1" });
assert.deepStrictEqual(L.decodeLink(link, data), { ...none, ...full });
assert.deepStrictEqual(L.encodeLink({ gems: {}, choices: {} }, "1.2.3"), {
    v: null,
    s: null,
    c: null,
});
assert.deepStrictEqual(L.encodeLink({ gems: {}, choices: { n0: "0" } }, "1.2.3"), {
    v: "1.2.3",
    s: null,
    c: "n0.0",
});

// no picks is never a failure, whatever the patch
["1.2.3", "0.0.1", null, undefined].forEach((v) =>
    assert.deepStrictEqual(L.decodeLink({ v, s: null, c: null }, data), none),
);

// another patch, a missing one and the old v3 format load nothing, gems and choices alike
[
    ["0101", "n0.1", "1.2.4"],
    ["0101", null, null],
    [null, "n0.1", null],
    ["v3-0101", null, null],
    ["0101", null, "1.2.3 "],
].forEach(([s, c, v]) => {
    const r = decode(s, c, v);
    assert.deepStrictEqual(r, { ...none, otherPatch: true, from: v });
    assert.deepStrictEqual(
        issues(r).map((i) => i.id),
        ["patch"],
    );
});
assert.deepStrictEqual(issues(decode("0101", null, "0.5.4"))[0].lines, [
    "This link was made for patch 0.5.4. The guide covers patch 1.2.3.",
]);
// only something that looks like a patch is repeated back
["<b>1</b>", "1.2", "1.2.3.4", "9999.1.1", null].forEach((v) =>
    assert.ok(/for another version of the guide\./.test(issues(decode("0101", null, v))[0].lines)),
);

// each reason a pick is dropped; valid picks next to it still load
[
    ["0102", null, "gem-ineligible"], // tier too high
    ["0103", null, "gem-ineligible"], // wrong kind
    ["01zz", null, "gem-gone"],
    ["zz01", null, "reward-gone"],
    ["v3", null, "unreadable"],
    ["01012", null, "unreadable"],
    [null, "zz.0", "reward-gone"],
    [null, "n0.2", "option-gone"],
    [null, "n0", "unreadable"],
    [null, "n0.-1", "unreadable"],
].forEach(([s, c, reason]) => {
    const r = decode((s ? s + "-" : "") + "0202", c);
    assert.deepStrictEqual(
        r.dropped.map((d) => d.reason),
        [reason],
    );
    assert.deepStrictEqual(r.gems, { "02": "02" });
    assert.deepStrictEqual(r.choices, {});
});
assert.deepStrictEqual(decode(null, "n0.01").choices, { n0: "1" }); // position is normalised
assert.deepStrictEqual(decode("x".repeat(501), null).dropped[0].reason, "too-long");
assert.deepStrictEqual(decode("0101", "x".repeat(501)).gems, { "01": "01" });

// hostile input never throws
["", "-", "__proto__", "constructor.1", "<script>", "%00", 5, {}, []].forEach((x) =>
    assert.doesNotThrow(() => {
        issues(decode(x, x));
        issues(decode(x, x, x));
    }),
);

// batching: many like issues make one notice, and lines for one place are merged
assert.deepStrictEqual(issues(decode("0101", "n0.0")), []);
assert.deepStrictEqual(issues(decode("0102-0103-0102-0203-01zz", null)), [
    {
        id: "gem",
        title: "5 gems are not available for their rewards",
        lines: ["Alpha (Act 1): Comet, Pierce, unknown gem", "Beta (Act 2): Pierce"],
    },
]);
assert.deepStrictEqual(issues(decode("0102", null)), [
    { id: "gem", title: "1 gem is not available for its reward", lines: ["Alpha (Act 1): Comet"] },
]);
// gem slots and choices share a notice; an unknown reward has no place to name
assert.deepStrictEqual(issues(decode("zz01", "n0.9_zz.0")), [
    {
        id: "reward",
        title: "3 rewards or options no longer exist",
        lines: ["Beta (Act 2)"],
    },
]);
assert.strictEqual(issues(decode("zz01", null))[0].title, "1 reward or option no longer exists");
assert.deepStrictEqual(issues(decode("a-b", "c"))[0].lines, ["3 selections were skipped."]);
assert.deepStrictEqual(issues(decode("a", null))[0].lines, ["1 selection was skipped."]);
assert.deepStrictEqual(issues(decode("x".repeat(501), "c"))[0].lines, [
    "Some selections were skipped.",
]);
// mixed issues: one notice per kind, in a fixed order
assert.deepStrictEqual(
    issues(decode("bad-zz01-0102-0103", "n0.9_bad")).map((i) => i.id),
    ["gem", "reward", "unreadable"],
);

console.log("logic tests passed");
