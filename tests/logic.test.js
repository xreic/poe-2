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
const none = {
    gems: {},
    links: {},
    loadouts: {},
    choices: {},
    otherPatch: false,
    from: null,
    dropped: [],
};
const sample = L.decodeLink({ v: real.patch, s: "0103-0201", c: null }, real);
assert.deepStrictEqual(sample, { ...none, gems: { "01": "03", "02": "01" } });

// everything below uses fixed data, so editing the guide cannot break it
const data = {
    patch: "1.2.3",
    acts: [1, 2, 3, 4, 5, 6],
    slots: [
        { key: "01", kind: "skill", level: 1, zone: "Alpha", act: 1 },
        { key: "02", kind: "skill", level: 5, zone: "Beta", act: 2 },
        { key: "03", kind: "support", level: 1, zone: "Beta", act: 2 },
        { key: "04", kind: "spirit", level: 4, zone: "Gamma", act: 2 },
    ],
    gems: [
        { key: "01", kind: "skill", Tier: 1, name: "Spark" },
        { key: "02", kind: "skill", Tier: 3, name: "Comet" },
        { key: "03", kind: "support", Tier: 1, name: "Pierce" },
        { key: "04", kind: "support", Tier: 1, name: "Scattershot" },
        { key: "05", kind: "spirit", Tier: 4, name: "Herald" },
    ],
    choices: [{ id: "n0", count: 2, zone: "Beta", act: 2 }],
};
const decode = (s, c, v = "1.2.3") => L.decodeLink({ v, s, c }, data);
const issues = (r) => L.groupIssues(r, data.patch);

// round trip; the patch is written only with picks
const full = { gems: { "02": "02", "01": "01" }, links: {}, loadouts: {}, choices: { n0: "1" } };
const link = L.encodeLink(full, data.patch);
assert.deepStrictEqual(link, { v: "1.2.3", s: "0101-0202", l: null, b: null, c: "n0.1" });
assert.deepStrictEqual(L.decodeLink(link, data), { ...none, ...full });
assert.deepStrictEqual(L.encodeLink({ gems: {}, links: {}, loadouts: {}, choices: {} }, "1.2.3"), {
    v: null,
    s: null,
    l: null,
    b: null,
    c: null,
});
assert.deepStrictEqual(
    L.encodeLink({ gems: {}, links: {}, loadouts: {}, choices: { n0: "0" } }, "1.2.3"),
    {
        v: "1.2.3",
        s: null,
        l: null,
        b: null,
        c: "n0.0",
    },
);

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

// support gem links: round trip, to a skill and to a spirit gem, neither picked at any reward
const decodeL = (s, l, v = "1.2.3") => L.decodeLink({ v, s, l, c: null }, data);
["02", "05"].forEach((gem) => {
    const st = { gems: { "03": "03" }, links: { "03": gem }, loadouts: {}, choices: {} };
    const enc = L.encodeLink(st, data.patch);
    assert.strictEqual(enc.l, "03" + gem);
    assert.deepStrictEqual(L.decodeLink(enc, data), { ...none, ...st });
});
// each reason a link is dropped; the gem picks still load
[
    ["0101", "0301", "link-gone"], // support not picked
    ["0303", "03zz", "link-gone"], // no such gem
    ["0303", "zz01", "link-gone"], // no such support
    ["0303", "0304", "link-gone"], // a support gem is not a target
    ["0101", "0102", "link-gone"], // a skill reward is not a support
    ["0303", "0301x", "unreadable"],
    ["0303", "0301-".repeat(101), "too-long"],
].forEach(([s, l, reason]) => {
    const r = decodeL(s, l);
    assert.deepStrictEqual(
        r.dropped.map((d) => d.reason),
        [reason],
    );
    assert.deepStrictEqual(r.links, {});
    assert.deepStrictEqual(r.gems, decodeL(s, null).gems);
});
// a dropped skill pick leaves the link alone; a dropped support takes its link with it
assert.deepStrictEqual(decodeL("0102-0303", "0302").links, { "03": "02" });
assert.deepStrictEqual(
    issues(decodeL("0301", "0302")).map((i) => [i.id, i.title, i.lines]),
    [
        ["gem", "1 gem is not available for its reward", ["Beta (Act 2): Spark"]],
        ["link", "1 support gem link could not be loaded", ["Beta (Act 2): Comet"]],
    ],
);
assert.strictEqual(
    issues(decodeL(null, "0301-0302"))[0].title,
    "2 support gem links could not be loaded",
);
assert.strictEqual(decodeL(null, "0301", "1.2.4").otherPatch, true);
["", "-", "__proto__", "constructor", "%00", 5, {}, []].forEach((x) =>
    assert.doesNotThrow(() => issues(decodeL("0303", x))),
);

// targets: every skill and spirit gem of any tier, by tier then name, and no support gems
assert.deepStrictEqual(
    L.linkTargets(data.gems).map((g) => g.name),
    ["Spark", "Comet", "Herald"],
);

// loadouts: every operation, and what it refuses
const build = () => {
    const lo = { skills: [], supports: [] };
    ["01", "05", "02"].forEach((g) => assert.ok(L.addSkill(lo, g)));
    assert.ok(L.addSupport(lo, 0, "03"));
    assert.ok(L.addSupport(lo, 2, "03")); // the same support under another skill
    assert.ok(L.addSupport(lo, 0, "04"));
    return lo;
};
const ranking = (lo) => lo.supports.map((s) => s.skill + s.gem).join(" ");
let lo = build();
assert.strictEqual(ranking(lo), "003 203 004");
assert.strictEqual(L.addSupport(lo, 0, "03"), false); // already there
assert.strictEqual(L.addSupport(lo, 3, "03"), false); // no such skill
assert.strictEqual(L.addSupport(lo, undefined, "03"), false);
assert.strictEqual(L.setSupport(lo, 2, "03"), false); // would be there twice
assert.ok(L.setSupport(lo, 1, "04")); // keeps its rank
assert.strictEqual(ranking(lo), "003 204 004");
assert.ok(L.moveSupport(lo, 2, -1));
assert.strictEqual(ranking(lo), "003 004 204");
assert.ok(L.moveSupport(lo, 0, 1));
assert.strictEqual(ranking(lo), "004 003 204");
assert.strictEqual(L.moveSupport(lo, 0, -1), false);
assert.strictEqual(L.moveSupport(lo, 2, 1), false);
assert.ok(L.setSkill(lo, 0, "02")); // keeps its supports
assert.strictEqual(ranking(lo), "004 003 204");
assert.ok(L.removeSkill(lo, 1));
assert.strictEqual(ranking(lo), "004 003 104"); // later skills move down
assert.ok(L.removeSkill(lo, 0)); // with its supports
assert.deepStrictEqual(lo, { skills: ["02"], supports: [{ skill: 0, gem: "04" }] });
assert.ok(L.removeSupport(lo, 0));
["setSkill", "removeSkill", "setSupport", "removeSupport"].forEach((op) =>
    assert.strictEqual(L[op](lo, 9, "01"), false),
);
lo = build();
const names = (gems) => gems.map((g) => g.name);
assert.deepStrictEqual(names(L.supportOptions(lo, 0, null, data.gems)), ["Spark", "Comet"]);
assert.deepStrictEqual(names(L.supportOptions(lo, 0, "04", data.gems)), [
    "Scattershot",
    "Spark",
    "Comet",
]);
assert.deepStrictEqual(names(L.supportOptions(lo, 1, null, data.gems)), [
    "Pierce",
    "Scattershot",
    "Spark",
    "Comet",
]);

// links: several acts, with and without supports; a loadout alone writes v
const decodeB = (b, v = "1.2.3") => L.decodeLink({ v, s: null, l: null, b, c: null }, data);
const only = (loadouts) => ({ gems: {}, links: {}, loadouts, choices: {} });
const two = only({ 1: build(), 3: { skills: ["01"], supports: [] } });
assert.deepStrictEqual(L.encodeLink(two, data.patch), {
    v: "1.2.3",
    s: null,
    l: null,
    b: "1.010502.003203004_3.01",
    c: null,
});
assert.deepStrictEqual(L.decodeLink(L.encodeLink(two, data.patch), data), { ...none, ...two });
assert.strictEqual(L.encodeLink(only({ 1: { skills: [], supports: [] } }), "1.2.3").v, null);
assert.strictEqual(decodeB("1.01", "1.2.4").otherPatch, true);

// the limits, and the largest loadouts still fit in a link (with generated gems)
const many = { ...data, gems: [] };
for (let i = 0; i < 36; i++)
    many.gems.push({ key: "g" + i.toString(36), kind: "support", Tier: 1, name: "S" + i });
many.gems.push({ key: "01", kind: "skill", Tier: 1, name: "Spark" });
const fullLoadout = () => {
    const f = { skills: [], supports: [] };
    while (L.addSkill(f, "01"));
    f.skills.forEach((_, k) => many.gems.slice(0, 36).forEach((g) => L.addSupport(f, k, g.key)));
    return f;
};
const biggest = only({});
many.acts.forEach((a) => (biggest.loadouts[a] = fullLoadout()));
assert.strictEqual(biggest.loadouts[1].skills.length, L.MAX_SKILLS);
assert.strictEqual(biggest.loadouts[1].supports.length, L.MAX_SUPPORTS);
assert.deepStrictEqual(L.decodeLink(L.encodeLink(biggest, "1.2.3"), many), { ...none, ...biggest });

// 5 supports per skill: no sixth, but one can be swapped, moved, or added after a removal
const five = { skills: ["01", "01"], supports: [] };
["g0", "g1", "g2", "g3", "g4"].forEach((g) => assert.ok(L.addSupport(five, 0, g)));
assert.ok(L.skillFull(five, 0));
assert.strictEqual(L.addSupport(five, 0, "g5"), false);
assert.ok(!L.skillFull(five, 1));
assert.ok(L.addSupport(five, 1, "g5")); // other skills are not affected
assert.ok(L.setSupport(five, 0, "g6"));
assert.ok(L.moveSupport(five, 0, 1));
assert.ok(L.removeSupport(five, 0));
assert.ok(L.addSupport(five, 0, "g7"));
// a link with six keeps the first five by priority, and says so
const six = L.decodeLink({ v: "1.2.3", b: "1.01.0g00g10g20g30g40g5" }, many);
assert.strictEqual(ranking(six.loadouts[1]), "0g0 0g1 0g2 0g3 0g4");
assert.deepStrictEqual(issues(six), [
    { id: "loadout", title: "1 loadout entry could not be loaded", lines: ["Act 1: S5"] },
]);

// what is dropped, and what still loads: [b, reasons, skills and ranking of act 1]
[
    ["1.01zz", ["loadout-gone"], "01", ""], // no such gem
    ["1.0103", ["loadout-gone"], "01", ""], // a support is not a skill
    ["1.01.0zz", ["loadout-gone"], "01", ""],
    ["1.01.005", ["loadout-gone"], "01", ""], // a spirit gem is not a support
    ["1.01.103", ["loadout-gone"], "01", ""], // no such skill position
    ["1.01.003003004", ["loadout-gone"], "01", "003 004"], // twice under one skill
    ["1.zz0102.003103204", ["loadout-gone", "loadout-gone"], "0102", "003 104"], // positions remapped
    ["1.01_1.02", ["loadout-gone"], "01", ""], // a repeated act keeps the first
    ["1.01_9.01", ["loadout-gone"], "01", ""], // no such act
    ["1." + "01".repeat(13), ["loadout-gone"], "01".repeat(12), ""],
    ["1.01_2", ["unreadable"], "01", ""],
    ["1.01_01.01", ["unreadable"], "01", ""],
    ["1.01_2.01.00", ["unreadable"], "01", ""],
    ["1.01_2.01.", ["unreadable"], "01", ""],
    ["1.01_2.0", ["unreadable"], "01", ""],
].forEach(([b, reasons, skills, ranks]) => {
    const r = decodeB(b);
    assert.deepStrictEqual(
        r.dropped.map((d) => d.reason),
        reasons,
        b,
    );
    assert.deepStrictEqual(Object.keys(r.loadouts), ["1"], b);
    assert.strictEqual(r.loadouts[1].skills.join(""), skills, b);
    assert.strictEqual(ranking(r.loadouts[1]), ranks, b);
});
assert.deepStrictEqual(decodeB("1.zz").loadouts, {});
assert.strictEqual(decodeB("1.01" + "_".repeat(1000)).dropped[0].reason, "too-long");
assert.deepStrictEqual(issues(decodeB("1.0103zz")), [
    {
        id: "loadout",
        title: "2 loadout entries could not be loaded",
        lines: ["Act 1: Pierce, unknown gem"],
    },
]);
["", "_", "__proto__", "constructor", "%00", "1..", 5, {}, []].forEach((x) =>
    assert.doesNotThrow(() => issues(decodeB(x))),
);

// gems that cannot be cut have a source: never eligible, listed after the tiers, usable in links and loadouts
const extra = {
    ...data,
    gems: [
        { key: "x1", kind: "skill", source: "Other", name: "Aaa" },
        { key: "x2", kind: "skill", source: "Kalguuran", name: "Zzz" },
        { key: "x3", kind: "support", source: "Kalguuran", name: "Rune" },
        ...data.gems,
    ],
};
["skill", "support"].forEach((kind) =>
    assert.ok(L.eligibleGems({ kind, level: 99 }, extra.gems).every((g) => g.Tier)),
);
assert.deepStrictEqual(
    L.linkTargets(extra.gems).map((g) => g.name),
    ["Spark", "Comet", "Herald", "Zzz", "Aaa"],
);
// supports first, then skills; no spirit gems
assert.deepStrictEqual(
    L.supportOptions({ skills: ["01"], supports: [] }, 0, null, extra.gems).map((g) => g.name),
    ["Pierce", "Scattershot", "Rune", "Spark", "Comet", "Zzz", "Aaa"],
);
const trigger = L.decodeLink({ v: "1.2.3", b: "1.05x1.0020x21x30x1005" }, extra);
assert.strictEqual(trigger.loadouts[1].skills.join(), "05,x1");
assert.strictEqual(ranking(trigger.loadouts[1]), "002 0x2 1x3 0x1");
assert.strictEqual(trigger.dropped.length, 1); // 05 is a spirit gem
assert.strictEqual(L.encodeLink(trigger, "1.2.3").b, "1.05x1.0020x21x30x1");
console.log("logic tests passed");
