let pendingCrossing = null;
let pendingLevel = false;
let pendingOpening = false;
const OPENING_LINE = "As you sleep, something happens. The world of dreams is made real, and somehow not yours any more. You see beautiful landscapes, and impossible ones. Portals blur in front of your eyes. And somehow you land in an impossible place, shaped from magic and pocket dimensions.";

function leaveLevel() {
  if (typeof gameMode !== "undefined" && gameMode === "tutorial") {
    if (typeof enterMode === "function") enterMode("main");
    return;
  }
  if (level >= LEVELS.length) {
    showCampaignWin();
    return;
  }
  level += 1;
  beginGame();
}

function showTutorialWin() {
  const victoryDiv = document.getElementById("victory-message");
  if (!victoryDiv) return;
  victoryDiv.replaceChildren();
  const line = document.createElement("p");
  line.textContent = "The tutorial maze lets you go. The Dog was never required.";
  const again = document.createElement("button");
  again.id = "reset-button";
  again.type = "button";
  again.textContent = "Play again";
  again.onclick = () => {
    if (typeof resetEverMet === "function") resetEverMet();
    beginGame();
  };
  const menu = document.createElement("button");
  menu.type = "button";
  menu.textContent = "Menu";
  menu.onclick = () => showLanding();
  victoryDiv.append(line, again, menu);
}

function crossPortal(from, to) {
	if (pendingCrossing) return;
	const access = portalAccess(from, to);
	if (!access.open) return;
	const cameWith = getParty().filter(name => LINES[name]);
	const doorLine = doorComment(from, to, access, cameWith);
	if (doorLine) {
		pendingCrossing = { from: from, to: to };
		messages.unshift(doorLine);
		const speech = document.getElementById("speech");
		if (!speech || speech.classList.contains("hidden")) showNextMessage();
		return;
	}
	movefromTo(from, to);
}

function movefromTo(from,to) {
	let previousParty = getParty();
	const access = portalAccess(from, to);
	const leftBehind = Object.keys(dialogueState.accompanied).filter(name =>
		LINES[name] &&
		(roomItems[from] || []).includes(name) &&
		!(creatureFollowTarget[name] && inventory.includes(creatureFollowTarget[name]))
	);
	roomItems[from].forEach(item => {
		if(creatureFollowTarget[item] && inventory.includes(creatureFollowTarget[item])) {
			roomItems[to].unshift(item);
			roomItems[from] = roomItems[from].filter(i => i !== item);
		}
	});
	traveled.add(from + "\t" + to);
	currentLocation= to;
	const joined = getParty().filter(member => !previousParty.includes(member) && LINES[member]);
	const cameWith = previousParty.filter(name => LINES[name] && getParty().includes(name));
	const lines = roomComment({ from: from, to: to, leftBehind: leftBehind, joined: joined, access: access, cameWith: cameWith });
	if (lines && lines.length) lines.forEach(line => messages.push(line));
	else hideSpeech();

	showLocation(to, true);
}
	
function countHands() {
	return 2 + inventory.reduce((sofar, item) => sofar - handsRequired[item], 0) + getParty().reduce((sofar, item) => sofar + followHands[item],0);
}
function getParty () {
	if(!roomItems[currentLocation])return [];
	return roomItems[currentLocation].filter(item => creatureFollowTarget[item] && inventory.includes(creatureFollowTarget[item]));
}

function portalShape(blocker) {
  if (blocker === "Pond" || blocker === "Waterfall") return "pool";
  if (blocker === "Hole" || blocker === "High Cliff") return "pit";
  if (blocker === "Dragon" || blocker === "Hairy Ogre" || blocker === "Ghost") return "maw";
  if (blocker === "Tangled Roots" || blocker === "Thorn Patch" || blocker === "Fire" || blocker === "Fog of Darkness") return "thicket";
  if (blocker === "Glowing Runes" || blocker === "Enchanted Mirror" || blocker === "Mysterious Lock") return "seal";
  return "arch";
}

function portalAccess(roomName, destination) {
  const blocked = blockedPortals[roomName] && blockedPortals[roomName][destination];
  if (!blocked) return { blocked: null, open: true, unblocker: null };
  const unblocker = portalUnblockers[blocked + "-" + roomName];
  const open = inventory.includes(unblocker) || (roomItems[roomName] || []).includes(unblocker);
  return { blocked, open, unblocker };
}

function handMarks(count) {
  const marks = document.createElement("div");
  marks.className = "figure-hands";
  const hands = count || 0;
  marks.title = hands === 1 ? "1 hand" : hands + " hands";
  for (let i = 0; i < hands; i++) marks.appendChild(handSymbol());
  return marks;
}

function itemCard(name) {
  const card = figureCard(name);
  const cost = handsRequired[name] || 0;
  if (cost > 0) {
    const marks = handMarks(cost);
    marks.classList.add("item-hands");
    card.appendChild(marks);
  }
  return card;
}

function characterCard(name, following) {
  const card = figureCard(name, following || "");
  card.classList.add("companion");
  card.appendChild(handMarks(followHands[name] || 0));
  return card;
}

function figureCard(name, note) {
  const card = document.createElement("button");
  card.type = "button";
  card.className = "figure";
  const icon = document.createElement("div");
  icon.className = "figure-art";
  const picture = figurePicture(name);
  if (picture) {
    const img = document.createElement("img");
    img.className = "figure-picture";
    img.alt = name;
    img.draggable = false;
    img.src = picture;
    icon.appendChild(img);
  } else {
    icon.appendChild(iconElement(name));
  }
  const label = document.createElement("div");
  label.className = "figure-name";
  label.textContent = name;
  card.append(icon, label);
  if (note) {
    const detail = document.createElement("div");
    detail.className = "figure-note";
    detail.textContent = note;
    card.appendChild(detail);
  }
  return card;
}

function handSymbol() {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 40 44");
  svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("fill", "currentColor");
  path.setAttribute("d", [
    "M4 41",
    "L4 27",
    "L1 27",
    "L1 19",
    "Q1 14 4.5 14",
    "Q8 14 8 19",
    "L8 27",
    "L11 27",
    "L11 13",
    "Q11 8 14.5 8",
    "Q18 8 18 13",
    "L18 27",
    "L21 27",
    "L21 6",
    "Q21 2 24.5 2",
    "Q28 2 28 6",
    "L28 27",
    "L31 27",
    "L31 16",
    "Q31 12 35 13",
    "Q39 17 36 23",
    "Q33 27 30 24",
    "L30 36",
    "Q29 42 23 42",
    "L8 42",
    "Q4 42 4 41",
    "Z"
  ].join(" "));
  svg.appendChild(path);
  return svg;
}

function askCompanion(name) {
  const spoken = companionRoomLine(name, currentLocation);
  if (spoken) {
    showModal(spoken.icon, spoken.text, "", "", spoken.about, spoken.aboutRoom || "");
    return;
  }
  explainThing(name);
}

function explainThing(item, unblocker) {
  if (blockingItems.includes(item)) {
    if (!unblocker) unblocker = portalUnblockers[item + "-" + currentLocation];
    const spoken = companionObstacleLine(item, unblocker, currentLocation);
    if (spoken) {
      showModal(spoken.icon, spoken.text, "", "", spoken.about, spoken.aboutRoom || "");
      return;
    }
    showModal(item, blockingMessages[item], "", "Can be passed with: " + unblockingOptions[item].join(", "));
    return;
  }
  showModal(item, followerMessages[item], "", "Will follow: " + followOptions[item].join(", "));
}

function roomImageFile(name) {
  const artName = name === "Haze" ? "lava" : name;
  return "assets/rooms/room-" + String(artName).toLowerCase() + ".jpg";
}

function portalRoomShot(name) {
  const shot = document.createElement("div");
  shot.className = "portal-window room-shot" + (visited.has(name) ? "" : " unvisited");
  shot.style.setProperty("--room-image", "url(\"" + roomImageFile(name) + "\")");
  return shot;
}

function showLocation(roomName, add) {
  const doorsDiv = document.getElementById("doors");
  const figuresDiv = document.getElementById("room-figures");
  const inventoryDiv = document.getElementById("inventory");
  const partyDiv = document.getElementById("party");
  const victoryDiv = document.getElementById("victory-message");

  if (add) {
    moveCount++;
  }
  visited.add(roomName);
  seen.add(roomName);
  maze[roomName].forEach(portal => seen.add(portal));

  const room = document.getElementById("room");
  room.style.setProperty("--room-image", "url(\"" + roomImageFile(roomName) + "\")");
  const thumb = document.getElementById("room-thumb");
  const nameEl = document.getElementById("room-name");
  if (thumb) thumb.style.backgroundImage = "url(\"" + roomImageFile(roomName) + "\")";
  if (nameEl) nameEl.textContent = roomName;
  const retry = document.getElementById("level-retry");
  if (retry) retry.remove();

  doorsDiv.replaceChildren();
  figuresDiv.replaceChildren();
  partyDiv.replaceChildren();
  victoryDiv.replaceChildren();

  const here = roomItems[roomName] || [];
  here.forEach(item => {
    const withYou = creatureFollowTarget[item] && inventory.includes(creatureFollowTarget[item]);
    if (withYou) {
      const mate = characterCard(item, creatureFollowTarget[item]);
      mate.onclick = () => askCompanion(item);
      partyDiv.appendChild(mate);
      return;
    }
    if (objectItems.includes(item)) {
      const card = itemCard(item);
      card.onclick = () => {
        if (countHands() - handsRequired[item] < 0) return;
        const before = getParty().slice();
        inventory.push(item);
        roomItems[roomName] = roomItems[roomName].filter(entry => entry !== item);
        const joined = getParty().filter(name => LINES[name] && before.indexOf(name) === -1);
        joined.forEach(name => {
          dialogueState.accompanied[name] = true;
          if (dialogueState.pending === name) dialogueState.pending = null;
          const line = joinLine(name);
          if (typeof markMet === "function") markMet(name);
          else dialogueState.met[name] = true;
          if (line) messages.push(line);
        });
        showLocation(roomName);
      };
      figuresDiv.appendChild(card);
      return;
    }
    const card = figureCard(item);
    card.onclick = () => explainThing(item);
    figuresDiv.appendChild(card);
  });

  maze[roomName].forEach(destination => {
    const access = portalAccess(roomName, destination);
    const button = document.createElement("button");
    button.type = "button";
    button.className = "portal shape-" + portalShape(access.blocked) + (access.open ? " open" : " shut");

    const windowPane = portalRoomShot(destination);
    let obstacle = null;
    if (access.blocked) {
      obstacle = document.createElement("span");
      obstacle.className = "portal-obstacle";
      const art = document.createElement("img");
      art.className = "portal-obstacle-art";
      art.alt = access.blocked;
      art.draggable = false;
      art.src = obstaclePicture(access.blocked, roomName);
      obstacle.appendChild(art);
    }
    const label = document.createElement("div");
    label.className = "portal-name";
    const knownExits = visited.has(destination) ? " (" + maze[destination].length + ")" : "";
    label.textContent = destination + knownExits;
    button.append(label, windowPane);
    if (access.blocked) button.appendChild(obstacle);
    button.onclick = (event) => {
      const onObstacle = event.target.closest(".portal-obstacle");
      if (!access.open && onObstacle) {
        explainThing(access.blocked, access.unblocker);
        return;
      }
      if (access.open) crossPortal(roomName, destination);
    };
    doorsDiv.appendChild(button);
  });

  if (roomName === hardestRoom) {
    const portal = document.createElement("button");
    portal.type = "button";
    portal.className = "portal shape-master open";
    const windowPane = document.createElement("div");
    windowPane.className = "portal-window room-shot";
    windowPane.style.setProperty("--room-image", "url(\"assets/rooms/room-master.jpg\")");
    const label = document.createElement("div");
    label.className = "portal-name";
    label.textContent = "Master Portal";
    portal.append(label, windowPane);
    portal.onclick = (event) => {
      event.stopPropagation();
      if (levelSearching || pendingLevel) return;
      pendingLevel = true;
      const stage = document.getElementById("stage");
      if (stage) stage.classList.add("story", "map-blank");
      scatterScript().slice().reverse().forEach(line => messages.unshift(line));
      const speech = document.getElementById("speech");
      if (!speech || speech.classList.contains("hidden")) showNextMessage();
    };
    doorsDiv.prepend(portal);
  }

  inventoryDiv.replaceChildren();
  const freeHands = Math.max(0, countHands());
  const handsFree = document.createElement("div");
  handsFree.className = "hands-free count-box";
  if (freeHands === 0) {
    handsFree.textContent = "Hands Full";
    handsFree.classList.add("hands-full");
    handsFree.title = "Hands full";
  } else {
    handsFree.title = freeHands === 1 ? "1 hand free" : freeHands + " hands free";
    for (let i = 0; i < freeHands; i++) handsFree.appendChild(handSymbol());
  }
  inventoryDiv.appendChild(handsFree);
  inventory.forEach(item => {
    const btn = itemCard(item);
    btn.classList.add("carried");
    btn.onclick = () => {
      const before = getParty().slice();
      roomItems[roomName].push(item);
      inventory.splice(inventory.indexOf(item), 1);
      const stayed = before.filter(name => getParty().indexOf(name) === -1);
      const lines = typeof dropComment === "function" ? dropComment(roomName, item, stayed) : [];
      if (lines.length) lines.forEach(line => messages.push(line));
      else hideSpeech();
      showLocation(roomName);
    };
    inventoryDiv.appendChild(btn);
  });

  renderGoals();

  const speech = document.getElementById("speech");
  const speechOpen = speech && !speech.classList.contains("hidden");
  if (!speechOpen) showNextMessage();
  if (typeof autosave === "function") autosave();
}

function showCampaignWin() {
  const victoryDiv = document.getElementById("victory-message");
  if (!victoryDiv) return;
  victoryDiv.replaceChildren();
  const line = document.createElement("p");
  line.textContent = "Ten levels. The maze lets you go.";
  const again = document.createElement("button");
  again.id = "reset-button";
  again.type = "button";
  again.textContent = "Play again";
  again.onclick = () => {
    level = 1;
    masterPortalUsed = false;
    if (typeof resetEverMet === "function") resetEverMet();
    beginGame();
  };
  victoryDiv.append(line, again);
  renderGoals();
}

function renderGoals() {
  const stats = document.getElementById("room-stats");
  if (!stats || typeof LEVELS === "undefined") return;
  const total = (typeof locationNames !== "undefined" && locationNames.length) || 0;
  const tutorial = typeof gameMode !== "undefined" && gameMode === "tutorial";
  const shownLevel = tutorial ? 0 : level;
  const levelDone = !tutorial && level >= LEVELS.length && masterPortalUsed;
  const portalFound = Boolean(masterPortalUsed);
  stats.replaceChildren(
    statChip("Level", shownLevel + " / " + LEVELS.length, levelDone),
    statChip("Portal", portalFound ? "found" : "hidden", portalFound),
    statChip("Visited", (typeof visited !== "undefined" ? visited.size : 0) + " / " + total, total > 0 && visited.size >= total),
    statChip("Discovered", (typeof seen !== "undefined" ? seen.size : 0) + " / " + total, total > 0 && seen.size >= total),
    statChip("Moves", String(typeof moveCount === "number" ? moveCount : 0), false)
  );
}

function statChip(label, value, done) {
  const chip = document.createElement("div");
  chip.className = "room-stat" + (done ? " done" : "");
  const title = document.createElement("span");
  title.className = "room-stat-label";
  title.textContent = label;
  const detail = document.createElement("span");
  detail.className = "room-stat-value";
  detail.textContent = value;
  chip.append(title, detail);
  return chip;
}

function showNextMessage() {
	if(messages.length){
		let message = messages.shift();
		showModal(message.icon, message.text, "", "", message.about || "", message.aboutRoom || "")
	  }	
}

const TALKING_PORTRAITS = {
  Dog: "assets/portraits/dog.png",
  Fairy: "assets/portraits/fairy.png",
  Crow: "assets/portraits/crow.png",
  Wizard: "assets/portraits/wizard.png",
  Hero: "assets/portraits/hero.png",
  Princess: "assets/portraits/princess.png",
  Scholar: "assets/portraits/scholar.png",
  Carpenter: "assets/portraits/carpenter.png",
  Castaway: "assets/portraits/castaway.png"
};

const OBSTACLE_STEMS = {
  Hole: "hole",
  Fire: "fire",
  Pond: "pond",
  "Tangled Roots": "roots",
  "Thorn Patch": "thorns",
  "Fog of Darkness": "fog",
  Dragon: "dragon",
  "Hairy Ogre": "ogre",
  "High Cliff": "cliff",
  "Mysterious Lock": "lock",
  "Glowing Runes": "runes",
  "Enchanted Mirror": "mirror",
  Waterfall: "waterfall",
  Ghost: "ghost"
};

function obstaclePicture(name, room) {
  const stem = OBSTACLE_STEMS[name];
  if (!stem) return "";
  const variants = ["a", "b", "c"];
  const key = String(typeof mazeSeed === "string" ? mazeSeed : "") + "|" + (room || "") + "|" + name;
  const index = (typeof dialogueHash === "function" ? dialogueHash(key) : 0) % 3;
  return "assets/obstacles/" + stem + "-" + variants[index] + ".png";
}

const PARTY_PICTURES = {
  Dog: "assets/party/dog.png",
  Fairy: "assets/party/fairy.png",
  Crow: "assets/party/crow.png",
  Wizard: "assets/party/wizard.png",
  Hero: "assets/party/hero.png",
  Princess: "assets/party/princess.png",
  Scholar: "assets/party/scholar.png",
  Carpenter: "assets/party/carpenter.png",
  Castaway: "assets/party/castaway.png"
};

const ITEM_PICTURES = {
  Key: "assets/items/key.png",
  Bucket: "assets/items/bucket.png",
  Rope: "assets/items/rope.png",
  "Meat Scraps": "assets/items/meat.png",
  Axe: "assets/items/axe.png",
  Sword: "assets/items/sword.png",
  "Ancient Tome": "assets/items/tome.png",
  staff: "assets/items/staff.png",
  Lantern: "assets/items/lantern.png",
  "Diamond Necklace": "assets/items/necklace.png",
  Berries: "assets/items/berries.png",
  Whistle: "assets/items/whistle.png",
  Gold: "assets/items/gold.png",
  Tools: "assets/items/tools.png"
};

function figurePicture(name) {
  if (PARTY_PICTURES[name]) return PARTY_PICTURES[name];
  if (ITEM_PICTURES[name]) return ITEM_PICTURES[name];
  return obstaclePicture(name, typeof currentLocation === "string" ? currentLocation : "");
}

function clearItemPicture(name) {
  const src = ITEM_PICTURES[name];
  if (!src) return "";
  return src.replace("assets/items/", "assets/items/clear/");
}

function speechPicture(name, room) {
  if (!name) return "";
  if (TALKING_PORTRAITS[name]) return TALKING_PORTRAITS[name];
  if (ITEM_PICTURES[name]) return clearItemPicture(name);
  return obstaclePicture(name, room);
}

function bustImage(src, alt, item) {
  const img = document.createElement("img");
  img.className = "speech-bust" + (item ? " speech-item" : "");
  img.alt = alt || "";
  img.draggable = false;
  img.src = src;
  return img;
}

function showModal(icon = "", text = "", imageUrl = "", bottom = "", about = "", aboutRoom = "") {
  const speech = document.getElementById("speech");
  const portrait = document.getElementById("speech-portrait");
  const nameEl = document.getElementById("speech-name");
  const textEl = document.getElementById("speech-text");
  const detail = document.getElementById("speech-detail");
  const closeButton = document.getElementById("speech-ok");
  const image = document.getElementById("modal-image");
  if (image) {
    if (imageUrl) {
      image.src = imageUrl;
      image.style.display = "block";
    } else {
      image.style.display = "none";
    }
  }

  const room = aboutRoom || (typeof currentLocation === "string" ? currentLocation : "");
  const leftSrc = speechPicture(icon, room);
  const rightSrc = about && about !== icon ? speechPicture(about, room) : "";
  portrait.replaceChildren();
  if (leftSrc) portrait.appendChild(bustImage(leftSrc, icon));
  else if (icon && typeof iconElement === "function") portrait.appendChild(iconElement(icon));
  const subject = document.getElementById("speech-subject");
  if (subject) {
    subject.replaceChildren();
    if (rightSrc) subject.appendChild(bustImage(rightSrc, about, Boolean(ITEM_PICTURES[about])));
  }
  speech.classList.toggle("character", Boolean(leftSrc));
  speech.classList.toggle("has-subject", Boolean(rightSrc));
  speech.classList.toggle("narration", !leftSrc);
  speech.classList.remove("hidden");
  if (nameEl) nameEl.textContent = leftSrc ? icon : "";
  textEl.textContent = text || "";
  detail.textContent = bottom || "";

  function closeSpeech() {
    dismissSpeech = function () {};
    speech.classList.add("hidden");
    document.removeEventListener("keydown", handleSpeechKey);
    if (pendingCrossing && !messages.length) {
      const trip = pendingCrossing;
      pendingCrossing = null;
      movefromTo(trip.from, trip.to);
      return;
    }
    if (pendingLevel && !messages.length) {
      pendingLevel = false;
      const stage = document.getElementById("stage");
      const campaignDone = typeof LEVELS !== "undefined" && level >= LEVELS.length && gameMode !== "tutorial";
      if (campaignDone && stage) stage.classList.remove("story", "map-blank");
      leaveLevel();
      return;
    }
    if (pendingOpening) {
      const stage = document.getElementById("stage");
      if (stage) stage.classList.remove("story", "map-blank");
      if (messages.length) {
        showNextMessage();
        pendingOpening = false;
        return;
      }
      pendingOpening = false;
    }
    showNextMessage();
  }

  function handleSpeechKey(event) {
    if (event.code === "Space") closeSpeech();
  }

  dismissSpeech = closeSpeech;
  if (closeButton) closeButton.onclick = closeSpeech;
  document.addEventListener("keydown", handleSpeechKey);
}

let dismissSpeech = function () {};

document.getElementById("room-thumb").addEventListener("click", (event) => {
  event.stopPropagation();
  document.getElementById("room").classList.toggle("looking");
});

document.getElementById("room").addEventListener("click", (event) => {
  const room = document.getElementById("room");
  if (!room.classList.contains("looking")) return;
  if (event.target.closest("#file-actions, #room-stats, #room-menu, #room-menu-toggle")) return;
  room.classList.remove("looking");
});

document.getElementById("room-stage").addEventListener("click", (event) => {
  const room = document.getElementById("room");
  if (room && room.classList.contains("looking")) return;
  if (event.target.closest("#file-actions, #room-thumb, #room-menu, #room-menu-toggle")) return;
  const stage = document.getElementById("stage");
  if (stage && stage.classList.contains("story")) return;
  const speech = document.getElementById("speech");
  if (!speech || speech.classList.contains("hidden")) return;
  event.preventDefault();
  event.stopPropagation();
  dismissSpeech();
}, true);

document.getElementById("speech").addEventListener("click", (event) => {
  if (event.target.closest("button")) return;
  event.preventDefault();
  event.stopPropagation();
  dismissSpeech();
});

  function createOptionDisplay(options) {

	const container = document.createElement("div");
	container.className = "follow-options";
	keys = Object.keys(options).sort();

	for (const key of keys) {
		const items = options[key];
		const keyRow = document.createElement("div");
		keyRow.className = "follow-row";
	
		// Creature name and emoji
		const keyLabel = document.createElement("div");
		keyLabel.className = "follow-creature";
		keyLabel.appendChild(iconElement(key, true));
		const keyName = document.createElement("strong");
		keyName.textContent = key;
		keyLabel.appendChild(keyName);
		keyRow.appendChild(keyLabel);
	
		// Each item that can make the creature follow
		const itemList = document.createElement("div");
		itemList.className = "follow-items";
	
		items.forEach(item => {
		  const itemSpan = document.createElement("span");
		  itemSpan.className = "follow-item";
		  itemSpan.appendChild(iconElement(item, true));
		  itemSpan.appendChild(document.createTextNode(" " + item));
		  itemList.appendChild(itemSpan);
		});
	
		keyRow.appendChild(itemList);
		container.appendChild(keyRow);
  
	  }
	  return container;
  }

  function closeModal() {
	const modal = document.getElementById("game-modal");
	modal.classList.add("hidden");
	showNextMessage();
  }

  function handleKey(e) {
	if (e.code === "Space") {
		e.stopPropagation()
	  	closeModal();
	}
  }

  let listenerAdded = false;
  function displayInModal(container) {

	const modal = document.getElementById("game-modal");
	const textDivTop = document.getElementById("modal-text-top");
	const textDivBottom = document.getElementById("modal-text-bottom");
	const iconDiv = document.getElementById("modal-icon");	
	const closeButton = document.getElementById("modal-close-button");

	modal.classList.remove("hidden");

	textDivTop.innerHTML = "";
	textDivBottom.innerHTML = "";
	iconDiv.innerHTML = "";
	textDivTop.appendChild(container);

	if(!listenerAdded){
		closeButton.addEventListener("click", closeModal);
		document.addEventListener("keydown", handleKey);
		listenerAdded= true;
	}
	closeButton.focus();
  }
  

  function displayFollowOptions() {
	const container = createOptionDisplay (followOptions);
	displayInModal(container);
  }

  function displayUnblockOptions() {
	const container = createOptionDisplay (unblockingOptions);
	displayInModal(container);

  }

const preloadedArt = [];

function preloadGameArt() {
  const urls = [];
  Object.keys(TALKING_PORTRAITS).forEach(name => urls.push(TALKING_PORTRAITS[name]));
  Object.keys(PARTY_PICTURES).forEach(name => urls.push(PARTY_PICTURES[name]));
  Object.keys(ITEM_PICTURES).forEach(name => {
    urls.push(ITEM_PICTURES[name]);
    urls.push(clearItemPicture(name));
  });
  Object.keys(OBSTACLE_STEMS).forEach(name => {
    ["a", "b", "c"].forEach(variant => {
      urls.push("assets/obstacles/" + OBSTACLE_STEMS[name] + "-" + variant + ".png");
    });
  });
  urls.forEach(src => {
    if (!src) return;
    const img = new Image();
    img.src = src;
    preloadedArt.push(img);
  });
}

preloadGameArt();