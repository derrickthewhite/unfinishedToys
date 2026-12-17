const fs = require("fs");
const path = require("path");
const vm = require("vm");

function load(file) {
  const code = fs.readFileSync(path.join(__dirname, "..", file), "utf8");
  vm.runInThisContext(code, { filename: file });
}

function hash(text) {
  let h = 1779033703;
  for (let i = 0; i < text.length; i++) {
    h = Math.imul(h ^ text.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return h >>> 0;
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

Math.seedrandom = function (seed) {
  Math.random = mulberry32(hash(String(seed)));
};

load("catalog.js");
load("room-fit.js");
load("name-rooms.js");
load("generate-maze.js");
load("verify-maze.js");

function blank(rooms) {
  return Object.fromEntries(rooms.map(room => [room, []]));
}

function check(name, world, expectOk) {
  const result = verifyMaze(world);
  const pass = result.ok === expectOk;
  console.log((pass ? "ok  " : "FAIL") + " " + name + " -> " + result.reason + " (" + result.states + " states)");
  return pass;
}

const rules = {
  objectItems: objectItems,
  handsRequired: handsRequired,
  followHands: followHands,
  creaturesThatFollow: creaturesThatFollow
};

let failed = 0;

const openRooms = ["A", "B", "C"];
failed += !check("open triangle", {
  ...rules,
  locationNames: openRooms,
  currentLocation: "A",
  maze: { A: ["B", "C"], B: ["C"], C: ["A"] },
  roomItems: blank(openRooms),
  blockedPortals: {},
  portalUnblockers: {},
  creatureFollowTarget: {}
}, true);

const trapRooms = ["A", "B", "C", "D"];
failed += !check("trap basin", {
  ...rules,
  locationNames: trapRooms,
  currentLocation: "A",
  maze: { A: ["B", "C"], B: ["D"], C: ["A"], D: ["B"] },
  roomItems: blank(trapRooms),
  blockedPortals: {},
  portalUnblockers: {},
  creatureFollowTarget: {}
}, false);

const keyRooms = ["A", "B"];
const keyItems = blank(keyRooms);
keyItems.A = ["Key"];
failed += !check("key in the room", {
  ...rules,
  locationNames: keyRooms,
  currentLocation: "A",
  maze: { A: ["B"], B: ["A"] },
  roomItems: keyItems,
  blockedPortals: { A: { B: "Mysterious Lock" } },
  portalUnblockers: { "Mysterious Lock-A": "Key" },
  creatureFollowTarget: {}
}, true);

const hiddenRooms = ["A", "B", "C"];
const hiddenItems = blank(hiddenRooms);
hiddenItems.C = ["Key"];
failed += !check("key out of reach", {
  ...rules,
  locationNames: hiddenRooms,
  currentLocation: "A",
  maze: { A: ["B"], B: ["A"], C: ["A"] },
  roomItems: hiddenItems,
  blockedPortals: { A: { B: "Mysterious Lock" } },
  portalUnblockers: { "Mysterious Lock-A": "Key" },
  creatureFollowTarget: {}
}, false);

const counts = {};
const samples = [];
const started = Date.now();
for (let i = 0; i < 40; i++) {
  const world = generateMaze("fair-" + i);
  const t0 = Date.now();
  const result = world ? verifyMaze(world) : { ok: false, reason: "generate failed", states: 0 };
  const ms = Date.now() - t0;
  counts[result.reason] = (counts[result.reason] || 0) + 1;
  if (samples.length < 8) samples.push({ i, ms, states: result.states, reason: result.reason, seed: world && world.seed });
}
console.log("counts", counts);
console.log("samples", samples);
console.log("elapsed", Date.now() - started, "ms");
if (failed) process.exit(1);
