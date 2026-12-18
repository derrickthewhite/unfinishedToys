var visited = new Set();
var seen = new Set();
var traveled = new Set();
var inventory = [];
var moveCount = 0;
var currentLocation = null;
var messages = [];
var maze = {};
var locationNames = [];
var roomItems = {};
var blockedPortals = {};
var portalUnblockers = {};
var creatureFollowTarget = {};
var hardestRoom = null;
var masterPortalUsed = false;
var startingPosition = null;
var level = 1;
var levelSearching = false;

function makeSeed() {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  let seed = "";
  for (let i = 0; i < 10; i++) {
    seed += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return seed;
}

function startWorld(world, entranceLine) {
  const stage = document.getElementById("stage");
  if (stage) stage.classList.remove("story", "map-blank");
  maze = world.maze;
  locationNames = world.locationNames;
  roomItems = world.roomItems;
  blockedPortals = world.blockedPortals;
  portalUnblockers = world.portalUnblockers;
  creatureFollowTarget = world.creatureFollowTarget;
  const hardest = findHardestRoom(world);
  hardestRoom = hardest.room;
  masterPortalUsed = false;
  currentLocation = world.currentLocation;
  inventory = [];
  visited = new Set();
  seen = new Set();
  traveled = new Set();
  moveCount = 0;
  console.log("level", level, "hardest room", hardest.room, "in", hardest.dist, "crossings", "gear", world.gearTotal);
  messages = [];
  if (entranceLine) messages.push(entranceLine);
  resetDialogue(world.seed);
  const opening = roomComment({ from: null, to: currentLocation, leftBehind: [], joined: [], access: null, cameWith: [] });
  opening.forEach(line => messages.push(line));
  showLocation(currentLocation, true);
  startingPosition = JSON.parse(JSON.stringify({
    maze: maze,
    locationNames: locationNames,
    roomItems: roomItems,
    blockedPortals: blockedPortals,
    portalUnblockers: portalUnblockers,
    creatureFollowTarget: creatureFollowTarget,
    hardestRoom: hardestRoom,
    masterPortalUsed: masterPortalUsed,
    currentLocation: currentLocation,
    inventory: inventory,
    visited: Array.from(visited),
    seen: Array.from(seen),
    traveled: Array.from(traveled),
    moveCount: moveCount,
    dialogue: exportDialogue(),
    level: level
  }));
  if (typeof autosave === "function") autosave();
  initMap();
}

function newGame() {
  level = 1;
  levelSearching = false;
  if (typeof clearAutosave === "function") clearAutosave();
  beginGame();
}

function setLevelNote(text, retry) {
  const nameEl = document.getElementById("room-name");
  if (nameEl) nameEl.textContent = text;
  const old = document.getElementById("level-retry");
  if (old) old.remove();
  if (!retry || !nameEl) return;
  const button = document.createElement("button");
  button.id = "level-retry";
  button.type = "button";
  button.textContent = "Try again";
  button.onclick = retry;
  nameEl.after(button);
}

async function beginGame(entranceLine) {
  if (levelSearching) return;
  levelSearching = true;
  const spec = LEVELS[level - 1];
  numLocations = spec.rooms;
  setLevelNote("Looking for level " + level + "…");
  if (typeof renderGoals === "function") renderGoals();
  await new Promise(resolve => setTimeout(resolve, 0));

  try {
    for (let attempt = 1; attempt <= 120; attempt++) {
      const seed = makeSeed();
      const world = generateMaze(seed);
      const verdict = world && verifyMaze(world);
      if (verdict && verdict.ok) {
        const hardest = findHardestRoom(world);
        const gear = gearToFarthest(world, hardest.room);
        const longEnough = hardest.dist >= spec.minCrossings;
        const heavyEnough = gear && gear.total >= spec.minGear;
        if (longEnough && heavyEnough) {
          world.gearTotal = gear.total;
          console.log(seed, "level", level, "on attempt", attempt, hardest.dist, "crossings", gear.total, "gear");
          startWorld(world, entranceLine);
          return;
        }
      }
      if (attempt % 4 === 0) {
        setLevelNote("Looking for level " + level + "… " + attempt);
        await new Promise(resolve => setTimeout(resolve, 0));
      }
    }

    const stage = document.getElementById("stage");
    if (stage) stage.classList.remove("story", "map-blank");
    setLevelNote("Could not find level " + level + ".", () => beginGame(entranceLine));
  } finally {
    levelSearching = false;
  }
}

const savedGame = typeof loadAutosave === "function" ? loadAutosave() : null;
if (savedGame) {
  const levelStart = savedGame.startingPosition;
  delete savedGame.startingPosition;
  reset(savedGame);
  if (levelStart) startingPosition = renameSavedRoom(levelStart, "Snare", "Beached");
  autosave();
  initMap();
} else {
  beginGame();
}
