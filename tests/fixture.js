// A small, fixed content folder for the edit-mode tests, so editing the real guide cannot break them.
const fs = require("fs");
const path = require("path");

const gems = {
    gems: [{ id: "contagion", name: "Contagion", kind: "skill", Tier: 1, key: "01" }],
};

const act1 = {
    act: 1,
    title: "Act 1",
    zones: [
        {
            id: "clearfell-encampment",
            name: "Clearfell Encampment",
            town: true,
            steps: [{ text: "Talk to {npc|Renly}" }],
        },
    ],
};

const act2 = {
    act: 2,
    title: "Act 2",
    zones: [
        {
            id: "vastiri-outskirts",
            name: "Vastiri Outskirts",
            waypoint: true,
            cues: [{ text: "Hug the inner edge of the zone." }],
            steps: [
                { text: "Talk to {npc|The Hooded One}" },
                { text: "Kill {boss|Rathbreaker}" },
                {
                    text: "Talk to {npc|Zarka} for an {gem|Uncut Skill Gem (Lv 5)}",
                    gem: { key: "0j", kind: "skill", level: 5 },
                },
                { text: "Go to {loc|The Ardura Caravan}" },
            ],
        },
        {
            id: "the-ardura-caravan",
            name: "The Ardura Caravan",
            town: true,
            steps: [{ text: "Go to {loc|Mawdun Quarry}" }],
        },
        {
            id: "the-halani-gates",
            name: "The Halani Gates",
            waypoint: false,
            steps: [
                { text: "Talk to {npc|Sekhema Asala}" },
                { text: "Talk to {npc|Risu}" },
                { text: "Go to {loc|Traitor's Passage}", notes: ["A note."] },
            ],
        },
    ],
};

function writeFixture(dir) {
    fs.mkdirSync(dir, { recursive: true });
    Object.entries({ gems, act1, act2 }).forEach(([name, data]) =>
        fs.writeFileSync(path.join(dir, name + ".json"), JSON.stringify(data, null, "\t") + "\n"),
    );
}

module.exports = { writeFixture };
