// Optional tutorial. Remove the tutorial.js script tag in DoorMaze.html to take this out.
// Tutorial dialogue lives in the steps list below. Each step has a speaker, the line to say, a hint, and the click it allows.
(function () {
  const steps = [
    {
      id: "introduction",
      speaker: "Princess",
      text: "This place... this is the Maze of Yunarius. A labyrinth of portals, each leading to distinct rooms. We are stuck in here, but hopefully we will be able to escape soon.",
      hint: "none",
      allow: { type: "dismiss" }
    },
	{
		id: "on-characters",
		speaker: "Princess",
		text: "There are many people trapped in here with us. They generally stay where they are, but if you pick up the correct item, they will follow you.",
		hint: "none",
		allow: { type: "dismiss" }
	},
	  {
		id: "on-items",
		speaker: "Princess",
		text: "That book is the Tome of Yunarius. It was written by Yunarius, who either discoverd or created this portal complex. Right now I'm reading it, so if you want me to follow, you should pick up the book.",
		hint: "none",
		allow: { type: "dismiss" }
	},
    {
      id: "pick-tome",
      speaker: "Princess",
	  text: "To pick up the book, click on it. It will move to your inventory, and I will move to your party",
      hint: "click on the tile marked 'Ancient Tome'.",
      allow: { type: "item", name: "Ancient Tome" }
    },
	{
		id: "on-portals",
		speaker: "Princess",
		text: "Good, now we can travel to the next room. I call this room 'Whisper'. This time, there is a portal to Cave and another to the Moon room. A mystical fire obstructs our way Moon, so we can only go to Cave.",
		hint: "none",
		allow: { type: "dismiss" }
	},
    {
      id: "go-stone",
      speaker: "Princess",
      text: "To go through the portal to Cave, click on the tile marked 'Cave'.",
      hint: "Go back. Click the tile marked 'Cave'.",
      allow: { type: "portal", name: "Cave" }
    },
    {
      id: "no-return",
      speaker: "Princess",
      text: "Now this is the hardest part of the maze. We can't go back. At least not directly. But other portals will eventually lead us back here. You have a map that should help with that.",
      hint: "Go back. Look around this room, then click to continue.",
      allow: { type: "dismiss" }
    },
    {
      id: "click-hole",
      speaker: "Princess",
      text: "The portal to the Stone room is through that dirty little hole. We need a rope to get down it. But go ahead and try to go to the Stone room anyways .",
      hint: "Click the Hole on the Stone portal.",
      allow: { type: "obstacle", name: "Hole" }
    },
    {
      id: "go-branch",
      speaker: "Princess",
      text: "We cannot climb down to stone yet. Lets continue and go through the portal to Branch.",
      hint: "Click the portal to Branch.",
      allow: { type: "portal", name: "Branch" }
    },
    {
      id: "pick-rope",
      speaker: "Princess",
      text: "Oh look, some rope! that's just what we need to get to the Stone Room! Pick it up.",
      hint: "Pick up the Rope. (Click the tile marked 'Rope')",
      allow: { type: "item", name: "Rope" }
    },
    {
      id: "go-river",
      speaker: "Princess",
      text: "Looks like there is only one way to go. Lets go through the portal to River.",
      hint: "Go back. Click the portal to River.",
      allow: { type: "portal", name: "River" }
    },
    {
      id: "pick-bucket",
      speaker: "Princess",
      text: "Hmmm, a bucket. I feel like that might be useful for overcoming an obstacle. Pick it up.",
      hint: "Pick up the Bucket by clicking on the tile marked 'Bucket'.",
      allow: { type: "item", name: "Bucket" }
    },
    {
      id: "hands",
      speaker: "Princess",
      text: "Items take one, two, or no hands to carry. You have two hands, and some of your companions will lend a hand or two. I willlend one hand. I'm a princess, not a maid.",
      hint: "Go back. Click to continue.",
      allow: { type: "dismiss" }
    },
    {
      id: "drop-tome",
      speaker: "Princess",
      text: "If you put down an item, it will stay in the room, and free up a hand. Click the tile marked 'Ancient Tome' to drop it.",
      hint: "Click the tile marked 'Ancient Tome' to drop it.",
      allow: { type: "drop", name: "Ancient Tome" }
    },
    {
      id: "drop-bucket-for-tome",
      speaker: "Princess",
      text: "Of course, I'm only with you because you have the tome, and I was lending a hand, so you haven't increased your ability to carry anything at all. I'll stay here until you pick up the tome again. But you'll have to drop the bucket first.",
      hint: "Drop the Bucket by clicking on the tile marked 'Bucket'.",
      allow: { type: "drop", name: "Bucket" }
    },
    {
      id: "pick-tome-again",
      speaker: "Princess",
      text: "Ok, you can pick up the tome again. I'll come with you, and provide you with another hand, which will let you carry what you need.",
      hint: "Pick up the Ancient Tome by clicking on the tile marked 'Ancient Tome'.",
      allow: { type: "item", name: "Ancient Tome" }
    },
    {
      id: "pick-bucket-again",
      speaker: "Princess",
      text: "Now you can pick up that old bucket again.",
      hint: "Go back. Pick up the Bucket.",
      allow: { type: "item", name: "Bucket" }
    },
    {
      id: "go-vale",
      speaker: "Princess",
      text: "Now we can go back to whisper. We're back to where we started. You can always get back to this room.",
      hint: "Click the portal to Whisper.",
      allow: { type: "portal", name: "Whisper" }
    },
    {
      id: "cross-fire",
      speaker: "Princess",
      text: "Oh! the bucket can put out the fire! we can go to moon now. Just click the tile marked 'Moon'.",
      hint: "Click the tile marked 'Moon'.",
      allow: { type: "portal", name: "Moon" }
    },    
	{
		id: "fairy-intro",
		speaker: "Fairy",
		text: "Hello Hello Princess! Hello Hello Strange human servant! This mirror is dumb! It doesn't talk! I can't open it.",
		hint: "Go back. Click the Enchanted Mirror.",
		allow: { type: "dismiss" }
	},
    {
      id: "click-all-obstacles",
      speaker: "Princess",
      text: "Some obstacles are opened with items. Some you need a specific helper. Each obstacle has a number of ways to overcome it, but only one will work for any specific obstacle. Open the All obstacles menu to see all the possibilities.",
      hint: "Click the All Obstacles menu.",
      allow: { type: "menu", name: "All Obstacles" }
    },
	{
		id: "click-mirror",
		speaker: "Princess",
		text: "You can tell the enchanted mirror won't open with the fairy or the book, but try to go through it anyways.",
		hint: "Click the tile marked 'Enchanted Mirror'.",
		allow: { type: "obstacle", name: "Enchanted Mirror" }
	  },
    {
      id: "many-keys",
      speaker: "Fairy",
      text: "You can't! I can't! Lets look around more! I'll come with you. Your head looks like a good chair.",
      hint: "Go back. Click to continue.",
      allow: { type: "dismiss" }
    },
    {
      id: "go-howl",
      speaker: "Fairy",
      text: "Howl, Howl! Go to howl!.",
      hint: "Go back. Click the portal to Howl.",
      allow: { type: "portal", name: "Howl" }
    },
    {
      id: "dog-follows",
      speaker: "Fairy",
      text: "Now to Whisper! I like that room. so many pretty lights!",
      hint: "Go back. Click the portal to Whisper.",
      allow: { type: "portal", name: "Whisper" }
    },
    {
      id: "go-stone-again",
      speaker: "Fairy",
      text: "Now to Cave! Now to Cave!",
      hint: "Go back. Click the portal to Cave.",
      allow: { type: "portal", name: "Cave" }
    },
    {
      id: "map-move",
      speaker: "Wizard",
      text: "Use the map. Drag a room to move it.",
      hint: "Go back. Drag a room on the map.",
      allow: { type: "map-drag" }
    },
    {
      id: "map",
      speaker: "Wizard",
      text: "Now press Shake, and the rooms will settle.",
      hint: "Go back. Press Shake on the map.",
      allow: { type: "shake" }
    },
    {
      id: "cross-hole",
      speaker: "Wizard",
      text: "You can use the Rope to climb down the hole. Go through the portal to Stone.",
      hint: "Go back. Click the portal to Stone.",
      allow: { type: "portal", name: "Stone" }
    },
    {
      id: "drop-bucket",
      speaker: "Princess",
      text: "The staff takes a hand, and the Bucket takes both of yours. Drop the Bucket, then pick up the staff.",
      hint: "Go back. Drop the Bucket.",
      allow: { type: "drop", name: "Bucket" }
    },
    {
      id: "pick-staff",
      speaker: "Princess",
      text: "Pick up Renard's staff.",
      hint: "Go back. Pick up the staff.",
      allow: { type: "item", name: "staff" }
    },
    {
      id: "go-stone-for-bucket",
      speaker: "Wizard",
      text: "My staff. I suppose I'm obligated to thank you and open a door or two. But you'll need to go get that bucket again to get past the fire.",
      hint: "Click the tile marked 'Stone'.",
      allow: { type: "portal", name: "Stone" }
    },
    {
      id: "go-river-again",
      speaker: "Princess",
      text: "Renard is still in Cave. Go through the portal to River.",
      hint: "Go back. Click the portal to River.",
      allow: { type: "portal", name: "River" }
    },
    {
      id: "recover-tome",
      speaker: "Princess",
      text: "Pick up the Ancient Tome again. I will come with you while you carry it.",
      hint: "Go back. Pick up the Ancient Tome.",
      allow: { type: "item", name: "Ancient Tome" }
    },
    {
      id: "go-vale-again",
      speaker: "Princess",
      text: "Go through the portal to Whisper. We still need to get back to Renard.",
      hint: "Go back. Click the portal to Whisper.",
      allow: { type: "portal", name: "Whisper" }
    },
    {
      id: "go-stone-for-renard",
      speaker: "Princess",
      text: "Go through the portal to Cave. Renard will come with you while you carry the staff.",
      hint: "Go back. Click the portal to Cave.",
      allow: { type: "portal", name: "Cave" }
    },
    {
      id: "pick-bucket-renard",
      speaker: "Wizard",
      text: "Pick up the Bucket again.",
      hint: "Go back. Pick up the Bucket.",
      allow: { type: "item", name: "Bucket" }
    },
    {
      id: "go-river-with-bucket",
      speaker: "Princess",
      text: "Now we can get back to the Mirror! Lead us through the portal to River.",
      hint: "Click the portal to River.",
      allow: { type: "portal", name: "River" }
    },
    {
      id: "go-river-home",
      speaker: "Wizard",
      text: "Go through the portal to River.",
      hint: "Go back. Click the portal to River.",
      allow: { type: "portal", name: "River" }
    },
    {
      id: "go-vale-home",
      speaker: "Wizard",
      text: "Go through the portal to Whisper.",
      hint: "Go back. Click the portal to Whisper.",
      allow: { type: "portal", name: "Whisper" }
    },
    {
      id: "go-moon-again",
      speaker: "Wizard",
      text: "You brought the bucket for the fire. Darn. I was hoping for a break.",
      hint: "Go back. Click the portal to Moon.",
      allow: { type: "portal", name: "Moon" }
    },
    {
      id: "cross-mirror",
      speaker: "Wizard",
      text: "Ahh yes, I recognize this one. The way is open now.",
      hint: "Go back. Click the portal to Glow.",
      allow: { type: "portal", name: "Glow" }
    },
    {
      id: "master-landing",
      speaker: "Princess",
      text: "The Master Portal, at last, The end has been discovered!",
      hint: "Go back. Click the Master Portal.",
      allow: { type: "dismiss" }
    },
	{
		id: "ten-portals",
		speaker: "Wizard",
		text: "Not so fast! The maze is far more devious than that! The Tome of Yunarius claims if we can get through the master portal 10 times in a day, we can escape! I personally doubt it",
		hint: "none.",
		allow: { type: "dismiss" }
	  },
	  {
		id: "rearrange-maze",
		speaker: "Wizard",
		text: "Once you go through the portal, the maze will rearrange itself. We will be seperated from each other and from our tools. Its a devious trick intended to keep us here forever ",
		hint: "none.",
		allow: { type: "master" }
	  },
	  {
		id: "master",
		speaker: "Princess",
		text: "Go through the portal, and then find us on the other side. Everyone has a part to play. See you on the other side.",
		hint: "Go back. Click the Master Portal.",
		allow: { type: "master" }
	  }
  ];

  const style = document.createElement("style");
  style.textContent = `
    .tutorial-target {
      outline: 4px solid #e07a00;
      outline-offset: 3px;
      animation: tutorial-pulse 1s ease-in-out infinite;
      z-index: 3;
    }
    @keyframes tutorial-pulse {
      0%, 100% { outline-color: #e07a00; }
      50% { outline-color: #ffd27a; }
    }
  `;
  document.head.appendChild(style);

  let enabled = false;
  let stepIndex = 0;
  let spokenId = null;
  let holeSeen = false;
  let mirrorSeen = false;
  let mapMoved = false;
  let mapShaken = false;
  let noReturnSeen = false;
  let handsExplained = false;
  let manyKeysHeard = false;
  let tomeDroppedOnce = false;
  let fairyIntroHeard = false;
  let obstaclesMenuSeen = false;
  let introHeard = false;
  let charactersHeard = false;
  let itemsHeard = false;
  let portalsHeard = false;
  let masterLandingHeard = false;
  let tenPortalsHeard = false;
  let rearrangeHeard = false;
  const heardDismiss = new Set();
  let guidingSpeech = false;

  function hasItem(name) {
    return typeof inventory !== "undefined" && inventory.indexOf(name) !== -1;
  }

  function roomHas(room, name) {
    return typeof roomItems !== "undefined" && roomItems[room] && roomItems[room].indexOf(name) !== -1;
  }

  function wizardWithYou() {
    return typeof getParty === "function" && getParty().indexOf("Wizard") !== -1;
  }

  function currentStep() {
    return steps[stepIndex] || null;
  }

  function inferStep() {
    holeSeen = holeSeen || (typeof visited !== "undefined" && visited.has("Cave") && visited.has("Branch"));
    mirrorSeen = mirrorSeen || (typeof visited !== "undefined" && visited.has("Moon") && visited.has("Howl"));
    if (currentLocation === "Whisper" && !visited.has("Cave")) {
      if (!heardDismiss.has("introduction")) return indexOf("introduction");
      if (!heardDismiss.has("on-characters")) return indexOf("on-characters");
      if (!heardDismiss.has("on-items")) return indexOf("on-items");
      if (!hasItem("Ancient Tome")) return indexOf("pick-tome");
      if (!heardDismiss.has("on-portals")) return indexOf("on-portals");
      return indexOf("go-stone");
    }
    if (currentLocation === "Cave" && !visited.has("Branch") && !heardDismiss.has("no-return")) return indexOf("no-return");
    if (currentLocation === "Cave" && !visited.has("Branch") && !holeSeen) return indexOf("click-hole");
    if (currentLocation === "Cave" && !visited.has("Branch")) return indexOf("go-branch");
    if (currentLocation === "Branch" && !hasItem("Rope") && !visited.has("Stone")) return indexOf("pick-rope");
    if (currentLocation === "Branch" && !visited.has("Moon")) return indexOf("go-river");
    if (currentLocation === "River" && !visited.has("Moon") && handsExplained && !hasItem("Ancient Tome") && roomHas("River", "Ancient Tome")) tomeDroppedOnce = true;
    if (currentLocation === "River" && !visited.has("Moon") && handsExplained && !tomeDroppedOnce && hasItem("Ancient Tome") && hasItem("Bucket")) return indexOf("drop-tome");
    if (currentLocation === "River" && !visited.has("Moon") && !hasItem("Ancient Tome") && roomHas("River", "Ancient Tome") && hasItem("Bucket")) return indexOf("drop-bucket-for-tome");
    if (currentLocation === "River" && !visited.has("Moon") && !hasItem("Ancient Tome") && roomHas("River", "Ancient Tome") && !hasItem("Bucket")) return indexOf("pick-tome-again");
    if (currentLocation === "River" && !visited.has("Moon") && tomeDroppedOnce && hasItem("Ancient Tome") && !hasItem("Bucket") && roomHas("River", "Bucket")) return indexOf("pick-bucket-again");
    if (currentLocation === "River" && !hasItem("Bucket") && roomHas("River", "Bucket") && !visited.has("Moon") && !handsExplained) return indexOf("pick-bucket");
    if (currentLocation === "River" && hasItem("Bucket") && !visited.has("Moon") && !heardDismiss.has("hands")) return indexOf("hands");
    if (currentLocation === "River" && hasItem("Bucket") && !visited.has("Moon")) return indexOf("go-vale");
    if (currentLocation === "Whisper" && hasItem("Bucket") && !visited.has("Moon")) return indexOf("cross-fire");
    if (currentLocation === "Moon" && !visited.has("Stone") && !heardDismiss.has("fairy-intro")) return indexOf("fairy-intro");
    if (currentLocation === "Moon" && !visited.has("Stone") && !obstaclesMenuSeen) return indexOf("click-all-obstacles");
    if (currentLocation === "Moon" && !visited.has("Stone") && !mirrorSeen) return indexOf("click-mirror");
    if (currentLocation === "Moon" && !visited.has("Stone") && !heardDismiss.has("many-keys")) return indexOf("many-keys");
    if (currentLocation === "Moon" && !visited.has("Stone") && !visited.has("Howl")) return indexOf("go-howl");
    if (currentLocation === "Howl" && !visited.has("Stone")) return indexOf("dog-follows");
    if (currentLocation === "Whisper" && visited.has("Moon") && !visited.has("Stone")) return indexOf("go-stone-again");
    if (currentLocation === "Cave" && visited.has("Moon") && !visited.has("Stone") && !mapMoved) return indexOf("map-move");
    if (currentLocation === "Cave" && visited.has("Moon") && !visited.has("Stone") && !mapShaken) return indexOf("map");
    if (currentLocation === "Cave" && visited.has("Moon") && !visited.has("Stone")) return indexOf("cross-hole");
    if (currentLocation === "Stone" && !hasItem("staff") && hasItem("Bucket")) return indexOf("drop-bucket");
    if (currentLocation === "Stone" && !hasItem("staff")) return indexOf("pick-staff");
    if (!hasItem("Ancient Tome") && roomHas(currentLocation, "Ancient Tome") && visited.has("Moon")) return indexOf("recover-tome");
    if (hasItem("staff") && !wizardWithYou()) {
      if (currentLocation === "Stone") return indexOf("go-river-again");
      if (currentLocation === "Branch") return indexOf("go-river-home");
      if (currentLocation === "River") return indexOf("go-vale-again");
      if (currentLocation === "Whisper") return indexOf("go-stone-for-renard");
    }
    if (currentLocation === "Cave" && wizardWithYou() && !hasItem("Bucket")) return indexOf("go-stone-for-bucket");
    if (currentLocation === "Stone" && wizardWithYou() && !hasItem("Bucket") && roomHas("Stone", "Bucket")) return indexOf("pick-bucket-renard");
    if (currentLocation === "Stone" && wizardWithYou() && hasItem("Bucket")) return indexOf("go-river-with-bucket");
    if (currentLocation === "Branch" && wizardWithYou()) return indexOf("go-river-home");
    if (currentLocation === "River" && wizardWithYou() && visited.has("Stone")) return indexOf("go-vale-home");
    if (currentLocation === "Whisper" && wizardWithYou() && hasItem("Bucket")) return indexOf("go-moon-again");
    if (currentLocation === "Moon" && wizardWithYou() && visited.has("Stone")) return indexOf("cross-mirror");
    if (currentLocation === "Glow") {
      if (!heardDismiss.has("master-landing")) return indexOf("master-landing");
      if (!heardDismiss.has("ten-portals")) return indexOf("ten-portals");
      if (!rearrangeHeard) return indexOf("rearrange-maze");
      return indexOf("master");
    }
    return stepIndex;
  }

  function indexOf(id) {
    return steps.findIndex(step => step.id === id);
  }

  function clearHighlights() {
    document.querySelectorAll(".tutorial-target").forEach(node => node.classList.remove("tutorial-target"));
  }

  function highlightStep() {
    clearHighlights();
    const step = currentStep();
    if (!enabled || !step) return;
    const allow = step.allow;
    if (allow.type === "item") {
      findFigure(allow.name, "#room-figures")?.classList.add("tutorial-target");
    } else if (allow.type === "drop") {
      findFigure(allow.name, "#inventory")?.classList.add("tutorial-target");
    } else if (allow.type === "portal") {
      findPortal(allow.name)?.classList.add("tutorial-target");
    } else if (allow.type === "obstacle") {
      const obstacle = document.querySelector('.portal-obstacle-art[alt="' + allow.name + '"]');
      if (obstacle) obstacle.closest(".portal").classList.add("tutorial-target");
    } else if (allow.type === "shake") {
      document.getElementById("arrangeNodesButton")?.classList.add("tutorial-target");
    } else if (allow.type === "map-drag") {
      document.getElementById("map-canvas")?.classList.add("tutorial-target");
    } else if (allow.type === "master") {
      findPortal("Master Portal")?.classList.add("tutorial-target");
    } else if (allow.type === "menu") {
      findMenuButton(allow.name)?.classList.add("tutorial-target");
    }
  }

  function findFigure(name, root) {
    return Array.from(document.querySelectorAll(root + " .figure")).find(card => {
      const label = card.querySelector(".figure-name");
      return label && label.textContent === name;
    });
  }

  function findPortal(name) {
    return Array.from(document.querySelectorAll("#doors .portal")).find(portal => {
      const label = portal.querySelector(".portal-name");
      return label && label.textContent.indexOf(name) === 0;
    });
  }

  function findMenuButton(name) {
    const wanted = String(name || "").trim().toLowerCase();
    if (wanted === "all obstacles") return document.getElementById("show-blocking-options");
    if (wanted === "all companions") return document.getElementById("show-follow-options");
    return Array.from(document.querySelectorAll("#lists button, #file-actions button")).find(button => {
      return button.textContent.trim().toLowerCase() === wanted;
    });
  }

  function speechBusy() {
    const speech = document.getElementById("speech");
    return speech && !speech.classList.contains("hidden");
  }

  function speak(speaker, text) {
    guidingSpeech = true;
    showModal(speaker, text, "", "", "", currentLocation);
  }

  function speakCurrent() {
    if (!enabled || !currentLocation) return;
    if (messages.length || speechBusy() || pendingCrossing || pendingLevel || pendingOpening) return;
    const step = currentStep();
    if (!step) return;
    if (spokenId === step.id) {
      highlightStep();
      return;
    }
    spokenId = step.id;
    speak(step.speaker, step.text);
    highlightStep();
  }

  function hintWrong() {
    const step = currentStep();
    if (!step) return;
    spokenId = null;
    speak(step.speaker, step.hint);
  }

  function syncFromWorld() {
    if (!enabled || typeof currentLocation === "undefined" || !currentLocation) return;
    if (pendingLevel || pendingOpening) return;
    const inferred = inferStep();
    if (inferred !== stepIndex) {
      stepIndex = inferred;
      spokenId = null;
    }
    highlightStep();
    speakCurrent();
  }

  function hitsMapOrButton(event) {
    return Boolean(event.target.closest("button, #map-canvas, .portal-obstacle"));
  }

  function clickAllowed(event) {
    const step = currentStep();
    if (!step) return true;
    if (event.target.closest("#speech, #file-actions, #room-menu, #room-menu-toggle, #belt-map, #map-buttons, #landing, #tutorial-coach, #game-modal")) return true;
    const allow = step.allow;
    if (allow.type === "dismiss") return false;
    if (allow.type === "item") {
      const card = event.target.closest("#room-figures .figure");
      return Boolean(card && card.querySelector(".figure-name")?.textContent === allow.name);
    }
    if (allow.type === "drop") {
      const card = event.target.closest("#inventory .figure");
      return Boolean(card && card.querySelector(".figure-name")?.textContent === allow.name);
    }
    if (allow.type === "portal") {
      const portal = event.target.closest("#doors .portal");
      const label = portal && portal.querySelector(".portal-name");
      return Boolean(label && label.textContent.indexOf(allow.name) === 0 && !event.target.closest(".portal-obstacle"));
    }
    if (allow.type === "obstacle") {
      const art = event.target.closest(".portal-obstacle-art");
      if (art && art.alt === allow.name) return true;
      const portal = event.target.closest("#doors .portal.tutorial-target");
      const obstacle = portal && portal.querySelector(".portal-obstacle-art");
      return Boolean(obstacle && obstacle.alt === allow.name);
    }
    if (allow.type === "map-drag") {
      return Boolean(event.target.closest("#map-canvas"));
    }
    if (allow.type === "shake") {
      return Boolean(event.target.closest("#arrangeNodesButton"));
    }
    if (allow.type === "master") {
      const portal = event.target.closest("#doors .portal");
      const label = portal && portal.querySelector(".portal-name");
      return Boolean(label && label.textContent === "Master Portal");
    }
    if (allow.type === "menu") {
      const button = event.target.closest("button");
      const target = findMenuButton(allow.name);
      return Boolean(button && target && button === target);
    }
    return false;
  }

  document.addEventListener("click", event => {
    if (!enabled || !currentLocation) return;
    if (event.target.closest("#speech")) return;
    if (speechBusy()) return;
    if (!hitsMapOrButton(event)) return;
    if (clickAllowed(event)) {
      const step = currentStep();
      if (step && step.allow.type === "menu" && event.target.closest("button") === findMenuButton(step.allow.name)) {
        obstaclesMenuSeen = true;
      }
      if (step && step.id === "rearrange-maze") rearrangeHeard = true;
      if (step && (step.id === "click-hole" || step.id === "click-mirror")) {
        if (step.id === "click-hole") holeSeen = true;
        if (step.id === "click-mirror") mirrorSeen = true;
        if (!event.target.closest(".portal-obstacle")) {
          event.preventDefault();
          event.stopPropagation();
        }
        setTimeout(syncFromWorld, 0);
      }
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    hintWrong();
  }, true);

  document.getElementById("arrangeNodesButton").addEventListener("click", () => {
    if (!enabled) return;
    if (currentStep() && currentStep().id === "map") mapShaken = true;
    setTimeout(syncFromWorld, 0);
  });

  window.onTutorialMapNodeMoved = function () {
    if (!enabled) return;
    if (currentStep() && currentStep().id === "map-move") mapMoved = true;
    setTimeout(syncFromWorld, 0);
  };

  function tutorialOn() {
    return enabled;
  }

  function silenceTutorialMessages() {
    if (!tutorialOn()) return;
    messages = [];
  }

  const originalRoomComment = roomComment;
  roomComment = function (ctx) {
    const lines = originalRoomComment(ctx);
    if (tutorialOn() && ctx && ctx.from) return [];
    return lines;
  };

  const originalJoinLine = joinLine;
  joinLine = function (name) {
    if (tutorialOn()) return null;
    return originalJoinLine(name);
  };

  const originalDropComment = dropComment;
  dropComment = function (room, item, stayed) {
    const lines = originalDropComment(room, item, stayed);
    if (tutorialOn()) return [];
    return lines;
  };

  const originalDoorComment = doorComment;
  doorComment = function (from, to, access, cameWith) {
    if (tutorialOn()) return null;
    return originalDoorComment(from, to, access, cameWith);
  };

  const originalExplainThing = explainThing;
  explainThing = function (item, unblocker) {
    if (tutorialOn()) return;
    originalExplainThing(item, unblocker);
  };

  const originalAskCompanion = askCompanion;
  askCompanion = function (name) {
    if (tutorialOn()) return;
    originalAskCompanion(name);
  };

  let tutorialOpened = false;
  const originalShowLocation = showLocation;
  showLocation = function (location, add) {
    if (tutorialOn() && tutorialOpened && !pendingLevel && !pendingOpening) silenceTutorialMessages();
    originalShowLocation(location, add);
    if (!tutorialOn()) return;
    tutorialOpened = true;
    if (!pendingLevel && !pendingOpening) silenceTutorialMessages();
    syncFromWorld();
  };

  const originalShowNext = showNextMessage;
  showNextMessage = function () {
    if (pendingLevel || pendingOpening) {
      originalShowNext();
      return;
    }
    if (enabled && tutorialOpened) silenceTutorialMessages();
    if (enabled && !messages.length) {
      const step = currentStep();
      if (guidingSpeech && step && step.allow.type === "dismiss") {
        heardDismiss.add(step.id);
        if (step.id === "introduction") introHeard = true;
        if (step.id === "on-characters") charactersHeard = true;
        if (step.id === "on-items") itemsHeard = true;
        if (step.id === "on-portals") portalsHeard = true;
        if (step.id === "no-return") noReturnSeen = true;
        if (step.id === "hands") handsExplained = true;
        if (step.id === "fairy-intro") fairyIntroHeard = true;
        if (step.id === "many-keys") manyKeysHeard = true;
        if (step.id === "master-landing") masterLandingHeard = true;
        if (step.id === "ten-portals") tenPortalsHeard = true;
      }
      if (guidingSpeech && step && step.id === "rearrange-maze") rearrangeHeard = true;
      guidingSpeech = false;
      syncFromWorld();
      return;
    }
    originalShowNext();
  };

  window.setTutorialEnabled = function (on) {
    enabled = Boolean(on);
    stepIndex = 0;
    spokenId = null;
    holeSeen = false;
    mirrorSeen = false;
    mapMoved = false;
    mapShaken = false;
    noReturnSeen = false;
    handsExplained = false;
    manyKeysHeard = false;
    tomeDroppedOnce = false;
    fairyIntroHeard = false;
    obstaclesMenuSeen = false;
    introHeard = false;
    charactersHeard = false;
    itemsHeard = false;
    portalsHeard = false;
    masterLandingHeard = false;
    tenPortalsHeard = false;
    rearrangeHeard = false;
    heardDismiss.clear();
    guidingSpeech = false;
    tutorialOpened = false;
    clearHighlights();
    if (enabled) syncFromWorld();
  };

  window.updateTutorial = syncFromWorld;
})();
