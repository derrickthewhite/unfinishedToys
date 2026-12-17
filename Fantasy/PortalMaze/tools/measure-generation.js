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

function histogram(values) {
  const hist = new Map();
  values.forEach(value => hist.set(value, (hist.get(value) || 0) + 1));
  return [...hist.keys()].sort((a, b) => a - b).map(value => ({ value, count: hist.get(value) }));
}

function collect(size, want) {
  numLocations = size;
  const distances = [];
  const items = [];
  const companions = [];
  let attempts = 0;
  let gaveUp = 0;
  let mismatch = 0;
  const started = Date.now();

  while (distances.length < want) {
    const world = generateMaze(size + "-" + attempts);
    attempts++;
    if (!world) continue;
    const verdict = verifyMaze(world);
    if (!verdict || !verdict.ok) {
      if (verdict && verdict.reason === "gave up while checking") gaveUp++;
      continue;
    }
    const hard = findHardestRoom(world);
    const gear = gearToFarthest(world, hard.room);
    if (!gear) {
      mismatch++;
      continue;
    }
    distances.push(hard.dist);
    items.push(gear.items);
    companions.push(gear.companions);
    if (distances.length % 5 === 0) {
      console.error("size", size, "fair", distances.length, "attempts", attempts, "ms", Date.now() - started);
    }
  }

  return {
    size,
    fair: want,
    attempts,
    gaveUp,
    mismatch,
    elapsedMs: Date.now() - started,
    distances,
    items,
    companions,
    totals: items.map((count, i) => count + companions[i]),
    distanceHist: histogram(distances),
    itemHist: histogram(items),
    companionHist: histogram(companions),
    totalHist: histogram(items.map((count, i) => count + companions[i]))
  };
}

const size = Number(process.argv[2] || 20);
const want = Number(process.argv[3] || 25);
console.log(JSON.stringify(collect(size, want)));
