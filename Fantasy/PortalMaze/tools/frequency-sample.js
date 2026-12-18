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
load("goals.js");

function tally() {
  const counts = {};
  const mazes = {};
  return {
    add(name, n) {
      counts[name] = (counts[name] || 0) + n;
      if (n > 0) mazes[name] = (mazes[name] || 0) + 1;
    },
    rows(names) {
      return names.map(name => ({
        name,
        mazes: mazes[name] || 0,
        placements: counts[name] || 0
      })).sort((a, b) => b.placements - a.placements || a.name.localeCompare(b.name));
    }
  };
}

function oneFairMaze(spec, label) {
  numLocations = spec.rooms;
  let attempts = 0;
  while (attempts < 4000) {
    attempts++;
    const world = generateMaze(label + "-" + attempts);
    if (!world) continue;
    const verdict = verifyMaze(world);
    if (!verdict || !verdict.ok) continue;
    const hard = findHardestRoom(world);
    const gear = gearToFarthest(world, hard.room);
    if (!gear) continue;
    if (hard.dist >= spec.minCrossings && gear.total >= spec.minGear) {
      return { world, attempts };
    }
  }
  throw new Error("gave up on " + label);
}

const runs = 10;
const obstacles = tally();
const items = tally();
const companions = tally();
const rooms = tally();
let roomSlots = 0;
let attemptTotal = 0;
const started = Date.now();

for (let run = 1; run <= runs; run++) {
  LEVELS.forEach((spec, index) => {
    const { world, attempts } = oneFairMaze(spec, "run" + run + "-L" + (index + 1));
    attemptTotal += attempts;
    roomSlots += world.locationNames.length;
    const seenRoom = new Set();
    world.locationNames.forEach(name => {
      if (seenRoom.has(name)) return;
      seenRoom.add(name);
      rooms.add(name, 1);
    });
    const seenObstacle = {};
    Object.keys(world.blockedPortals).forEach(from => {
      Object.keys(world.blockedPortals[from]).forEach(to => {
        const name = world.blockedPortals[from][to];
        seenObstacle[name] = (seenObstacle[name] || 0) + 1;
      });
    });
    Object.keys(seenObstacle).forEach(name => obstacles.add(name, seenObstacle[name]));
    blockingItems.forEach(name => {
      if (!seenObstacle[name]) obstacles.add(name, 0);
    });
    const seenItem = {};
    const seenCompanion = {};
    world.locationNames.forEach(room => {
      (world.roomItems[room] || []).forEach(entry => {
        if (objectItems.includes(entry)) seenItem[entry] = (seenItem[entry] || 0) + 1;
        if (creaturesThatFollow.includes(entry) && world.creatureFollowTarget[entry]) {
          seenCompanion[entry] = (seenCompanion[entry] || 0) + 1;
        }
      });
    });
    objectItems.forEach(name => items.add(name, seenItem[name] || 0));
    creaturesThatFollow.forEach(name => companions.add(name, seenCompanion[name] || 0));
  });
  console.error("run", run, "attempts", attemptTotal, "ms", Date.now() - started);
}

const result = {
  runs,
  mazes: runs * LEVELS.length,
  roomSlots,
  attempts: attemptTotal,
  elapsedMs: Date.now() - started,
  levels: LEVELS.map((spec, i) => ({ level: i + 1, rooms: spec.rooms })),
  obstacles: obstacles.rows(blockingItems),
  items: items.rows(objectItems),
  companions: companions.rows(creaturesThatFollow),
  rooms: rooms.rows(namePool)
};

console.log(JSON.stringify(result));
