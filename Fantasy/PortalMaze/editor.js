function setEditorOpen(open) {
  const sidebar = document.getElementById("editor-sidebar");
  if (sidebar) sidebar.classList.toggle("hidden", !open);
  if (!open && typeof setRevealUnexplored === "function") setRevealUnexplored(false);
  if (!open) setRoomLabOpen(false);
  syncEditorButtons();
}

function syncEditorButtons() {
  const showing = typeof revealUnexploredOn === "function" && revealUnexploredOn();
  const showBtn = document.getElementById("show-unexplored");
  const hideBtn = document.getElementById("hide-unexplored");
  if (showBtn) showBtn.classList.toggle("active", showing);
  if (hideBtn) hideBtn.classList.toggle("active", !showing);
}

function setRoomLabOpen(open) {
  const lab = document.getElementById("room-lab");
  const stage = document.getElementById("stage");
  if (lab) lab.classList.toggle("hidden", !open);
  if (stage && open) stage.classList.add("hidden");
  if (stage && !open && typeof gameMode !== "undefined" && gameMode === "editor") {
    stage.classList.remove("hidden");
  }
  document.body.classList.toggle("room-lab-open", Boolean(open));
}

function editorCharacters() {
  const names = (typeof creaturesThatFollow !== "undefined" ? creaturesThatFollow : []).slice();
  if (names.indexOf("Beast") === -1) names.push("Beast");
  return names;
}

function fillLabList(id, names) {
  const box = document.getElementById(id);
  if (!box) return;
  box.replaceChildren();
  names.forEach(name => {
    const label = document.createElement("label");
    const input = document.createElement("input");
    input.type = "checkbox";
    input.value = name;
    label.append(input, document.createTextNode(" " + name));
    box.append(label);
  });
}

function labChecked(id) {
  const box = document.getElementById(id);
  if (!box) return [];
  return Array.from(box.querySelectorAll("input:checked")).map(input => input.value);
}

function labCountValue(id, fallback) {
  const input = document.getElementById(id);
  const n = input ? Number(input.value) : fallback;
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, Math.floor(n));
}

function setLabChecks(id, names, on) {
  const box = document.getElementById(id);
  if (!box) return;
  const want = new Set(names);
  box.querySelectorAll("input").forEach(input => {
    input.checked = on ? want.has(input.value) : false;
  });
}

function syncLabCount(listId, countId) {
  const input = document.getElementById(countId);
  if (input) input.value = String(labChecked(listId).length);
}

function combinations(list, k) {
  const out = [];
  if (k < 0 || k > list.length) return out;
  if (k === 0) return [[]];
  function walk(start, picked) {
    if (picked.length === k) {
      out.push(picked.slice());
      return;
    }
    for (let i = start; i < list.length; i++) {
      picked.push(list[i]);
      walk(i + 1, picked);
      picked.pop();
    }
  }
  walk(0, []);
  return out;
}

function uniqueContents(parts) {
  const seen = new Set();
  const out = [];
  parts.forEach(name => {
    if (seen.has(name)) return;
    seen.add(name);
    out.push(name);
  });
  return out;
}

function formatRooms(rows) {
  if (!rows.length) return "none";
  return rows.map(row => row.name).join(", ");
}

function renderPossibleRooms() {
  const out = document.getElementById("lab-report-out");
  if (!out) return;
  out.replaceChildren();

  const obstaclePool = typeof blockingItems !== "undefined" ? blockingItems.slice() : [];
  const itemPool = typeof objectItems !== "undefined" ? objectItems.slice() : [];
  const characterPool = editorCharacters();
  const roomPool = typeof namePool !== "undefined" ? namePool.slice() : [];

  const pickedObstacles = labChecked("lab-obstacles");
  const pickedItems = labChecked("lab-items");
  const pickedCharacters = labChecked("lab-characters");
  const pickedRooms = labChecked("lab-rooms");
  const obstacleCount = labCountValue("lab-obstacle-count", pickedObstacles.length);
  const itemCount = labCountValue("lab-item-count", pickedItems.length);
  const characterCount = labCountValue("lab-character-count", pickedCharacters.length);
  const roomCount = Math.max(1, labCountValue("lab-room-count", pickedRooms.length || roomPool.length));

  const candidateRooms = pickedRooms.length ? pickedRooms : roomPool.slice(0, roomCount);
  const obstacleSets = pickedObstacles.length ? [pickedObstacles] : combinations(obstaclePool, obstacleCount);
  const itemSets = pickedItems.length ? [pickedItems] : combinations(itemPool, itemCount);
  const characterSets = pickedCharacters.length ? [pickedCharacters] : combinations(characterPool, characterCount);

  if (!candidateRooms.length) {
    out.textContent = "Pick at least one room.";
    return;
  }
  if (!obstacleSets.length) {
    out.textContent = "That obstacle count is larger than the obstacle list.";
    return;
  }
  if (!itemSets.length) {
    out.textContent = "That item count is larger than the item list.";
    return;
  }
  if (!characterSets.length) {
    out.textContent = "That character count is larger than the character list.";
    return;
  }

  const rows = [];
  obstacleSets.forEach(obstacles => {
    itemSets.forEach(items => {
      characterSets.forEach(characters => {
        const contents = uniqueContents(obstacles.concat(items, characters));
        const possible = typeof possibleRoomNames === "function"
          ? possibleRoomNames(contents, candidateRooms)
          : [];
        rows.push({
          obstacles: obstacles,
          items: items,
          characters: characters,
          contents: contents,
          possible: possible
        });
      });
    });
  });

  const cap = 400;
  const shown = rows.slice(0, cap);
  const summary = document.createElement("p");
  summary.className = "room-lab-summary";
  summary.textContent = rows.length === 1
    ? "Possible rooms for this mix:"
    : rows.length + " mixes. Possible rooms for each:";
  out.append(summary);

  const table = document.createElement("table");
  table.className = "room-lab-table";
  const head = document.createElement("tr");
  ["Obstacles", "Items", "Characters", "Matches", "Unmatches", "Possible rooms"].forEach(text => {
    const th = document.createElement("th");
    th.textContent = text;
    head.append(th);
  });
  table.append(head);

  shown.forEach(row => {
    const tr = document.createElement("tr");
    const best = row.possible[0] || { matches: 0, unmatches: 0 };
    [
      row.obstacles.join(", ") || "—",
      row.items.join(", ") || "—",
      row.characters.join(", ") || "—",
      String(best.matches),
      String(best.unmatches),
      formatRooms(row.possible)
    ].forEach(text => {
      const td = document.createElement("td");
      td.textContent = text;
      tr.append(td);
    });
    table.append(tr);
  });
  out.append(table);

  if (rows.length > cap) {
    const more = document.createElement("p");
    more.textContent = "Showing the first " + cap + " of " + rows.length + " mixes. Pick specific obstacles, items, or characters to narrow the report.";
    out.append(more);
  }
}

function setupRoomLab() {
  const obstaclePool = typeof blockingItems !== "undefined" ? blockingItems.slice() : [];
  const itemPool = typeof objectItems !== "undefined" ? objectItems.slice() : [];
  const characterPool = editorCharacters();
  const roomPool = typeof namePool !== "undefined" ? namePool.slice() : [];
  fillLabList("lab-obstacles", obstaclePool);
  fillLabList("lab-items", itemPool);
  fillLabList("lab-characters", characterPool);
  fillLabList("lab-rooms", roomPool);

  const obstacleCount = document.getElementById("lab-obstacle-count");
  const itemCount = document.getElementById("lab-item-count");
  const characterCount = document.getElementById("lab-character-count");
  const roomCount = document.getElementById("lab-room-count");
  if (obstacleCount) obstacleCount.max = String(obstaclePool.length);
  if (itemCount) itemCount.max = String(itemPool.length);
  if (characterCount) characterCount.max = String(characterPool.length);
  if (roomCount) {
    roomCount.max = String(roomPool.length);
    roomCount.value = String(roomPool.length);
  }
  setLabChecks("lab-rooms", roomPool, true);

  const obstaclesBox = document.getElementById("lab-obstacles");
  const itemsBox = document.getElementById("lab-items");
  const charactersBox = document.getElementById("lab-characters");
  const roomsBox = document.getElementById("lab-rooms");
  if (obstaclesBox) obstaclesBox.addEventListener("change", () => syncLabCount("lab-obstacles", "lab-obstacle-count"));
  if (itemsBox) itemsBox.addEventListener("change", () => syncLabCount("lab-items", "lab-item-count"));
  if (charactersBox) charactersBox.addEventListener("change", () => syncLabCount("lab-characters", "lab-character-count"));
  if (roomsBox) roomsBox.addEventListener("change", () => syncLabCount("lab-rooms", "lab-room-count"));

  if (obstacleCount) {
    obstacleCount.addEventListener("change", () => {
      setLabChecks("lab-obstacles", [], false);
    });
  }
  if (itemCount) {
    itemCount.addEventListener("change", () => {
      setLabChecks("lab-items", [], false);
    });
  }
  if (characterCount) {
    characterCount.addEventListener("change", () => {
      setLabChecks("lab-characters", [], false);
    });
  }
  if (roomCount) {
    roomCount.addEventListener("change", () => {
      const n = Math.min(roomPool.length, Math.max(1, labCountValue("lab-room-count", roomPool.length)));
      roomCount.value = String(n);
      setLabChecks("lab-rooms", roomPool.slice(0, n), true);
    });
  }

  const reportBtn = document.getElementById("lab-report");
  const backBtn = document.getElementById("lab-back");
  const openBtn = document.getElementById("open-room-lab");
  if (reportBtn) reportBtn.addEventListener("click", renderPossibleRooms);
  if (backBtn) backBtn.addEventListener("click", () => setRoomLabOpen(false));
  if (openBtn) openBtn.addEventListener("click", () => setRoomLabOpen(true));
}

const showUnexplored = document.getElementById("show-unexplored");
const hideUnexplored = document.getElementById("hide-unexplored");
if (showUnexplored) {
  showUnexplored.addEventListener("click", () => {
    if (typeof setRevealUnexplored === "function") setRevealUnexplored(true);
    syncEditorButtons();
  });
}
if (hideUnexplored) {
  hideUnexplored.addEventListener("click", () => {
    if (typeof setRevealUnexplored === "function") setRevealUnexplored(false);
    syncEditorButtons();
  });
}

setupRoomLab();
