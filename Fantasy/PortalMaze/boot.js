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
var gameMode = null;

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
  if (typeof hideSpeech === "function") hideSpeech();
  maze = world.maze;
  locationNames = world.locationNames;
  roomItems = world.roomItems;
  blockedPortals = world.blockedPortals;
  portalUnblockers = world.portalUnblockers;
  creatureFollowTarget = world.creatureFollowTarget;
  hardestRoom = world.hardestRoom || findHardestRoom(world).room;
  masterPortalUsed = false;
  currentLocation = world.currentLocation;
  inventory = [];
  visited = new Set();
  seen = new Set();
  traveled = new Set();
  moveCount = 0;
  console.log("level", level, "hardest room", hardestRoom, "gear", world.gearTotal);
  messages = [];
  pendingOpening = false;
  const playOpening = gameMode === "tutorial" || (gameMode === "main" && level === 1);
  if (playOpening) {
    pendingOpening = true;
    if (stage) stage.classList.add("story", "map-blank");
    messages.push({ text: OPENING_LINE });
  }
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
  if (!pendingOpening && stage) stage.classList.remove("story", "map-blank");
}

function newGame() {
  level = 1;
  levelSearching = false;
  if (gameMode !== "editor" && typeof clearAutosave === "function") clearAutosave();
  beginGame();
}

function refreshContinueButton() {
  const button = document.getElementById("mode-continue");
  if (!button) return;
  const savedGame = typeof loadAutosave === "function" ? loadAutosave() : null;
  button.classList.toggle("hidden", !savedGame);
}

function isEditorPage() {
  return document.body && document.body.dataset.page === "editor";
}

function showLanding() {
  if (isEditorPage()) {
    enterMode("editor");
    return;
  }
  gameMode = null;
  if (typeof setTutorialEnabled === "function") setTutorialEnabled(false);
  if (typeof setEditorOpen === "function") setEditorOpen(false);
  if (typeof setRevealUnexplored === "function") setRevealUnexplored(false);
  document.body.classList.remove("mode-editor", "mode-tutorial", "mode-main", "playing");
  const landing = document.getElementById("landing");
  const stage = document.getElementById("stage");
  if (landing) landing.classList.remove("hidden");
  if (stage) {
    stage.classList.add("hidden");
    stage.classList.remove("map-fallback", "map-mode", "map-dock-hidden", "compact-play", "landscape-play");
  }
  if (typeof setRoomMenu === "function") setRoomMenu(false);
  refreshContinueButton();
}

function openPlayScreen(mode) {
  gameMode = mode;
  document.body.classList.remove("mode-editor", "mode-tutorial", "mode-main");
  document.body.classList.add("mode-" + mode, "playing");
  const landing = document.getElementById("landing");
  const stage = document.getElementById("stage");
  if (landing) landing.classList.add("hidden");
  if (stage) stage.classList.remove("hidden");
  if (typeof fitPlayLayout === "function") fitPlayLayout();
  if (typeof setTutorialEnabled === "function") setTutorialEnabled(mode === "tutorial");
  if (typeof setEditorOpen === "function") setEditorOpen(mode === "editor");
  if (typeof setRevealUnexplored === "function") setRevealUnexplored(false);
}

function enterMode(mode) {
  const keepEverMet = gameMode === "tutorial" && mode === "main";
  openPlayScreen(mode);
  if (mode !== "editor" && typeof clearAutosave === "function") clearAutosave();
  if (!keepEverMet && typeof resetEverMet === "function") resetEverMet();
  level = mode === "tutorial" ? 0 : 1;
  levelSearching = false;
  beginGame();
}

function continueGame() {
  const savedGame = typeof loadAutosave === "function" ? loadAutosave() : null;
  if (!savedGame) {
    refreshContinueButton();
    return;
  }
  const mode = savedGame.gameMode === "tutorial" ? "tutorial" : "main";
  openPlayScreen(mode);
  const levelStart = savedGame.startingPosition;
  delete savedGame.startingPosition;
  reset(savedGame);
  if (levelStart) startingPosition = renameSavedRoom(levelStart, "Snare", "Beached");
  autosave();
  initMap();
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
  if (gameMode === "tutorial" && typeof buildTutorialWorld === "function") {
    level = 0;
    startWorld(buildTutorialWorld(), entranceLine);
    return;
  }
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

function bindClick(id, fn) {
  const el = document.getElementById(id);
  if (el) el.addEventListener("click", fn);
}

function setRoomMenu(open) {
  const locationEl = document.getElementById("location");
  const toggle = document.getElementById("room-menu-toggle");
  if (!locationEl) return;
  locationEl.classList.toggle("menu-open", Boolean(open));
  if (toggle) toggle.setAttribute("aria-expanded", open ? "true" : "false");
}

bindClick("room-menu-toggle", () => {
  const locationEl = document.getElementById("location");
  setRoomMenu(!(locationEl && locationEl.classList.contains("menu-open")));
});
bindClick("room-menu-close", () => setRoomMenu(false));
const roomMenu = document.getElementById("room-menu");
if (roomMenu) {
  roomMenu.addEventListener("click", event => {
    if (event.target === roomMenu) setRoomMenu(false);
  });
}
const fileActions = document.getElementById("file-actions");
if (fileActions) {
  fileActions.addEventListener("click", event => {
    if (event.target.closest("button")) setRoomMenu(false);
  });
}
document.addEventListener("keydown", event => {
  if (event.key === "Escape") setRoomMenu(false);
});

bindClick("mode-continue", () => continueGame());
bindClick("mode-main", () => enterMode("main"));
bindClick("mode-tutorial", () => enterMode("tutorial"));
if (isEditorPage()) enterMode("editor");
else showLanding();
