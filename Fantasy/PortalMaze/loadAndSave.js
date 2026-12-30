async function downloadMaze() {
  const data = {
    maze,
    locationNames,
    roomItems,
    blockedPortals,
    portalUnblockers,
    creatureFollowTarget,
    hardestRoom,
    masterPortalUsed,
    currentLocation,
    inventory,
    visited: Array.from(visited),
    seen: Array.from(seen),
    traveled: Array.from(traveled),
    moveCount,
    dialogue: exportDialogue(),
    level: level
  };

  const json = JSON.stringify(data, null, 2);

  // Try modern file picker first
  if (window.showSaveFilePicker) {
    try {
      const fileHandle = await window.showSaveFilePicker({
        suggestedName: "maze.json",
        types: [{
          description: "JSON Files",
          accept: { "application/json": [".json"] }
        }]
      });

      const writable = await fileHandle.createWritable();
      await writable.write(json);
      await writable.close();
      return;
    } catch (err) {
      if (err.name === 'AbortError') {
        console.log("User cancelled save dialog.");
        return;
      }
      console.warn("showSaveFilePicker failed, falling back:", err);
    }
  }

  // Fallback: use blob + anchor click
  const blob = new Blob([json], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "maze.json";
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

const AUTO_SAVE_KEY = "portal-maze-autosave";

function gameSnapshot() {
  return {
    maze,
    locationNames,
    roomItems,
    blockedPortals,
    portalUnblockers,
    creatureFollowTarget,
    hardestRoom,
    masterPortalUsed,
    currentLocation,
    inventory,
    visited: Array.from(visited),
    seen: Array.from(seen),
    traveled: Array.from(traveled),
    moveCount,
    dialogue: typeof exportDialogue === "function" ? exportDialogue() : null,
    level,
    startingPosition,
    gameMode: typeof gameMode === "undefined" ? "main" : gameMode
  };
}

function clearAutosave() {
  try { localStorage.removeItem(AUTO_SAVE_KEY); } catch (err) {}
}

function autosave() {
  if (typeof gameMode !== "undefined" && gameMode === "editor") return;
  if (!maze || !currentLocation || !locationNames || !locationNames.length) return;
  try {
    localStorage.setItem(AUTO_SAVE_KEY, JSON.stringify(gameSnapshot()));
  } catch (err) {
    console.warn("autosave failed", err);
  }
}

function loadAutosave() {
  try {
    const raw = localStorage.getItem(AUTO_SAVE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || !data.maze || !data.currentLocation || !Array.isArray(data.locationNames)) return null;
    return data;
  } catch (err) {
    return null;
  }
}

window.addEventListener("pagehide", () => autosave());


function uploadMaze(event) {
  const file = event.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = function(e) {
    try {
      const data = JSON.parse(e.target.result);
	reset(data);
    } catch (err) {
      alert("Invalid or corrupted maze file.");
      console.error(err);
    }
  };
  reader.readAsText(file);
}

function renameSavedRoom(data, from, to) {
  if (!data) return data;
  const blob = JSON.stringify(data);
  const quoted = "\"" + from + "\"";
  if (blob.indexOf(quoted) === -1) return data;
  return JSON.parse(blob.split(quoted).join("\"" + to + "\""));
}

function reset(data){
      data = renameSavedRoom(data, "Snare", "Beached");
      pendingLevel = false;
      pendingOpening = false;
      pendingCrossing = null;
      messages = [];
      const stage = document.getElementById("stage");
      if (stage) stage.classList.remove("story", "map-blank");
      maze = data.maze;
      locationNames = data.locationNames;
      roomItems = data.roomItems;
      blockedPortals = data.blockedPortals;
      portalUnblockers = data.portalUnblockers;
      creatureFollowTarget = data.creatureFollowTarget;
      hardestRoom = data.hardestRoom || findHardestRoom(data).room;
      masterPortalUsed = Boolean(data.masterPortalUsed);
      if (masterPortalUsed && data.currentLocation && data.currentLocation === data.hardestRoom) masterPortalUsed = false;
      data.hardestRoom = hardestRoom;
      data.masterPortalUsed = masterPortalUsed;
      currentLocation = data.currentLocation;
      inventory = data.inventory;
      visited = new Set(data.visited);
      seen = new Set(data.seen);
      traveled = new Set(data.traveled || []);
      moveCount = data.moveCount;
      if (Number.isInteger(data.level) && data.level >= 1 && data.level <= LEVELS.length) level = data.level;
	  
	  creaturesThatFollow = Object.keys(followOptions);
      importDialogue(data.dialogue);
      hideSpeech();

      showLocation(currentLocation);

      startingPosition = JSON.parse(JSON.stringify(data));
      if (typeof autosave === "function") autosave();
}
