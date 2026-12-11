const assert = require("assert");
const { validate } = require("../lib/validate.js");

const gems = () => [
    { id: "a", name: "A", kind: "skill", Tier: 1, key: "01" },
    { id: "b", name: "B", kind: "support", Tier: 2, key: "02" },
];
const acts = () => [
    {
        file: "act1.json",
        data: {
            act: 1,
            title: "T",
            zones: [
                {
                    id: "z1",
                    name: "Z1",
                    waypoint: true,
                    cues: [{ text: "Cue {npc|X}" }],
                    steps: [
                        {
                            text: "Get {gem|Uncut Skill Gem (Lv 1)}.",
                            gem: { key: "0a", kind: "skill", level: 1 },
                            notes: ["n", { text: "m", kind: "reward" }],
                        },
                        { text: "Plain.", optional: true, verify: true },
                    ],
                },
                { id: "z2", name: "Z2", town: true, pending: true },
            ],
        },
    },
];
const problems = (mutate) => {
    const a = acts(),
        g = gems();
    if (mutate) mutate(a[0].data, g);
    return validate(a, g).problems;
};
const expect = (mutate, re) => {
    const p = problems(mutate);
    assert.ok(
        p.some((x) => re.test(x)),
        re + " not in " + JSON.stringify(p),
    );
};

assert.deepStrictEqual(problems(), []);
assert.deepStrictEqual(validate(acts(), gems()).stats, {
    acts: 1,
    zones: 2,
    steps: 2,
    slots: 1,
    gems: 2,
});

expect((a, g) => {
    g[1].key = "01";
}, /shared by/);
expect((a, g) => {
    g[0].key = "ABC";
}, /bad key/);
expect((a, g) => {
    g[1].id = "a";
}, /duplicate gem id/);
expect((a, g) => {
    g[0].kind = "x";
}, /kind x/);
expect((a, g) => {
    g[0].Tier = 0;
}, /Tier/);
expect((a, g) => {
    g[0].extra = 1;
}, /unexpected field extra/);
expect((a) => {
    delete a.title;
}, /missing title/);
expect((a) => {
    a.act = 2;
}, /does not match the file name/);
expect((a) => {
    a.bogus = 1;
}, /unexpected field bogus/);
expect((a) => {
    a.retiredKeys = [];
}, /unexpected field retiredKeys/);
expect((a) => {
    a.zones[1].id = "z1";
}, /duplicate id/);
expect((a) => {
    a.zones[0].id = "Bad Id";
}, /bad id/);
expect((a) => {
    delete a.zones[0].name;
}, /missing name/);
expect((a) => {
    delete a.zones[0].waypoint;
}, /not a town/);
expect((a) => {
    a.zones[0].waypoint = "yes";
}, /not boolean/);
expect((a) => {
    a.zones[0].junk = 1;
}, /unexpected field junk/);
expect((a) => {
    delete a.zones[1].pending;
}, /not marked pending/);
expect((a) => {
    a.zones[0].cues[0].confidence = "low";
}, /cue 0: unexpected field confidence/);
expect((a) => {
    a.zones[0].steps[1].text = "Bad {npc|x";
}, /stray brace|malformed/);
expect((a) => {
    a.zones[0].steps[1].text = "{wizard|x}";
}, /unknown keyword/);
expect((a) => {
    a.zones[0].steps[1].text = "{locked-buff|x}";
}, /unknown keyword/);
expect((a) => {
    a.zones[0].steps[1].text = "";
}, /empty/);
expect((a) => {
    a.zones[0].steps[1].optional = false;
}, /should be true/);
expect((a) => {
    a.zones[0].steps[1].junk = 1;
}, /unexpected field junk/);
expect((a) => {
    a.zones[0].steps[0].gem.level = 2;
}, /slot level/);
expect((a) => {
    a.zones[0].steps[0].gem.key = "zzz";
}, /gem key/);
expect((a) => {
    a.zones[0].steps[0].gem.kind = "x";
}, /gem kind/);
expect((a) => {
    a.zones[0].steps[0].gem.extra = 1;
}, /unexpected gem field/);
expect((a) => {
    a.zones[0].steps[0].gem.kind = "spirit";
}, /no eligible gems/);
expect((a) => {
    a.zones[0].steps[1].gem = { key: "0a", kind: "skill", level: 1 };
    a.zones[0].steps[1].text = "{gem|x}";
}, /also used in/);
expect((a) => {
    a.zones[0].steps[0].text = "No gem here";
}, /no \{gem\|/);
expect((a) => {
    delete a.zones[0].steps[0].gem;
}, /uncut gem but has no gem slot/);
expect((a) => {
    a.zones[0].steps[0].notes = [];
}, /non-empty/);
expect((a) => {
    a.zones[0].steps[0].notes[1].kind = "x";
}, /kind x/);
expect((a) => {
    a.zones[0].steps[0].notes[1].kind = "locked";
}, /kind locked/);
expect((a) => {
    a.zones[0].steps[0].notes[1].junk = 1;
}, /unexpected field junk/);
// choice notes
const choice = (extra) =>
    Object.assign({ kind: "switchable", options: ["A", "B"], id: "n0" }, extra);
const withChoice = (extra) => (a) => {
    a.zones[0].steps[1].notes = [choice(extra)];
};
assert.deepStrictEqual(problems(withChoice()), []);
assert.deepStrictEqual(problems(withChoice({ text: "Take {item|X}:" })), []);
expect(withChoice({ options: ["A"] }), /at least 2/);
expect(withChoice({ id: "x" }), /choice id/);
expect(withChoice({ kind: undefined }), /needs a kind/);
expect(withChoice({ options: ["A", "{bad|x}"] }), /unknown keyword/);
expect((a) => {
    a.zones[0].steps[1].notes = [choice(), choice()];
}, /also used in/);
expect((a) => {
    a.zones[0].steps[1].notes = [choice({ id: "0a" })];
    a.zones[0].steps[0].gem.key = "0a";
}, /also used in/);
expect((a) => {
    a.zones[0].steps[0].notes[1].id = "n0";
}, /id is only for choice notes/);
expect((a) => {
    delete a.zones;
}, /zones must be a list/);
// gem-text needs no slot, and does not count as the gem of a slot
assert.deepStrictEqual(
    problems((a) => {
        a.zones[0].steps[1].text = "Loot an {gem-text|Uncut Skill Gem}";
    }),
    [],
);
expect((a) => {
    a.zones[0].steps[0].text = "Loot an {gem-text|Uncut Skill Gem}";
}, /delete the step's gem block/);

// the gem of a slot can be in a note instead of the step text
const inNote = (note) => (a) => {
    a.zones[0].steps[0].text = "Find the stash";
    a.zones[0].steps[0].notes = ["n", note];
};
const uncut = "{gem|Uncut Skill Gem (Lv 1)}";
[uncut, { text: uncut, kind: "reward" }, choice({ text: uncut })].forEach((n) =>
    assert.deepStrictEqual(problems(inNote(n)), []),
);
["{gem|Uncut Skill Gem (Lv 2)}", { text: "{gem|Uncut Skill Gem (Lv 2)}", kind: "reward" }].forEach(
    (n) => expect(inNote(n), /step 1 note 2: text says Lv 2 but the slot level is 1/),
);
expect(inNote("No gem here"), /no \{gem\|\.\.\.\} in the text or a note/);
expect(inNote("{gem-text|Uncut Skill Gem}"), /delete the step's gem block/);
expect(inNote(choice({ options: [uncut, "B"] })), /no \{gem\|/);
expect(inNote({ text: uncut, kind: "reward", gem: {} }), /unexpected field gem/);
// the step text goes first, so a note that also names a gem is not checked against the slot
assert.deepStrictEqual(
    problems((a) => {
        a.zones[0].steps[0].notes = ["{gem|Uncut Skill Gem (Lv 9)}"];
    }),
    [],
);
// a note can name a gem on a step without a slot
assert.deepStrictEqual(
    problems((a) => {
        a.zones[0].steps[1].notes = [uncut];
    }),
    [],
);
// a gem has a Tier or a known source
const gemProblems = (g) =>
    validate([], [{ id: "g", name: "G", kind: "skill", key: "01", ...g }]).problems;
[
    [{ Tier: 1 }, null],
    [{ source: "Kalguuran" }, null],
    [{ kind: "support", source: "Other" }, null],
    [{}, /Tier undefined/],
    [{ Tier: 100 }, /Tier 100/],
    [{ source: "Shop" }, /source Shop/],
    [{ source: "Other", Tier: 1 }, /both a Tier and a source/],
    [{ kind: "spirit", source: "Other" }, /spirit gem needs a Tier/],
].forEach(([g, re]) => {
    const p = gemProblems(g).filter((x) => /^gem g:/.test(x));
    assert.ok(re ? p.length === 1 && re.test(p[0]) : !p.length, JSON.stringify([g, p]));
});
console.log("validate tests passed");
