const assert = require("assert");
const { rich, escapeHtml, gemHost } = require("../lib/rich.js");

assert.strictEqual(escapeHtml('<a href="x">&</a>'), "&lt;a href=&quot;x&quot;&gt;&amp;&lt;/a&gt;");
assert.strictEqual(rich("{npc|Alva}"), '<span class="kw kw-npc">Alva</span>');
["boss", "loc", "item", "perm-buff", "switch-buff"].forEach((k) =>
    assert.strictEqual(rich("{" + k + "|x}"), '<span class="kw kw-' + k + '">x</span>'),
);
assert.strictEqual(rich("{locked-buff|x}"), "x");
assert.strictEqual(
    rich("{italics|a} {bold|b} {underline|c}"),
    "<em>a</em> <strong>b</strong> <u>c</u>",
);
assert.strictEqual(rich("{bold|{italics|x}}"), "<strong><em>x</em></strong>"); // nesting
assert.strictEqual(rich("{bogus|text}"), "text"); // unknown kind unwraps
assert.strictEqual(rich("{npc|<script>}"), '<span class="kw kw-npc">&lt;script&gt;</span>'); // escaped
["constructor", "toString", "__proto__"].forEach((k) =>
    assert.strictEqual(rich("{" + k + "|x}"), "x"),
); // inherited property names are not kinds
assert.strictEqual(rich("plain"), "plain");

// gem picker: after the first gem keyword, or at the end when there is none
const slot = { key: "0j" };
const after = rich("Take {gem|Gem A} and {gem|Gem B}", slot);
assert.strictEqual((after.match(/gem-pick/g) || []).length, 1);
assert.ok(after.indexOf("gem-pick") < after.indexOf("Gem B"));
assert.ok(after.includes('data-slot="0j"'));
assert.ok(rich("no gem keyword", slot).endsWith("</span>"));
assert.ok(!rich("{gem|x}").includes("gem-pick")); // no slot, no picker
assert.ok(rich("x", { key: '"><b>' }).includes("&quot;&gt;&lt;b&gt;")); // slot key escaped

// gem-text: same styling as gem, never a picker
assert.strictEqual(rich("{gem-text|x}"), rich("{gem|x}"));
const mixed = rich("{gem-text|A} then {gem|B} end", slot);
assert.strictEqual((mixed.match(/gem-pick/g) || []).length, 1);
assert.ok(mixed.indexOf("gem-pick") > mixed.indexOf(">B<"));
assert.ok(mixed.indexOf("gem-pick") < mixed.indexOf(" end"));

// where the picker goes: the step text first, then the notes in order
const g = "{gem|Uncut Skill Gem (Lv 1)}";
[
    [{ text: g }, "text"],
    [{ text: g, notes: [g] }, "text"],
    [{ text: "x", notes: [g] }, 0],
    [{ text: "x", notes: ["a", { text: g, kind: "reward" }, g] }, 1],
    [{ text: "x", notes: ["{bold|" + g + "}"] }, 0],
    [{ text: "x", notes: [{ text: g, kind: "reward", options: ["A", "B"], id: "n0" }] }, 0],
    [{ text: "x", notes: [{ kind: "reward", options: [g, "B"], id: "n0" }] }, null],
    [{ text: "{gem-text|x}", notes: ["{gem-text|x}"] }, null],
    [{ text: "x" }, null],
    [{ notes: [null, 5, {}, { text: 5 }, []] }, null],
    [{ text: 5, notes: "{gem|x}" }, null],
].forEach(([step, want]) => assert.strictEqual(gemHost(step), want, JSON.stringify(step)));
console.log("rich tests passed");
