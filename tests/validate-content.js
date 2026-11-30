// Validates the guide content files (rules live in lib/validate.js). Run by `npm test`.
const fs = require("fs");
const path = require("path");
const { validate } = require("../lib/validate.js");

const dir = path.join(__dirname, "..", "src", "content");
const load = (f) => JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"));

const gems = load("gems.json").gems;
const acts = fs
    .readdirSync(dir)
    .filter((f) => /^act\d+\.json$/.test(f))
    .sort()
    .map((f) => ({ file: f, data: load(f) }));

const { problems, stats } = validate(acts, gems);
console.log(
    "acts:",
    stats.acts,
    "| zones:",
    stats.zones,
    "| steps:",
    stats.steps,
    "| gem slots:",
    stats.slots,
    "| gems in catalog:",
    stats.gems,
);
console.log(
    problems.length
        ? problems.length + " problem(s):\n- " + problems.join("\n- ")
        : "No problems found.",
);
process.exit(problems.length ? 1 : 0);
