// Fixed tutorial maze from the handwritten plan.
// Room names follow room-fit.js: fewest unmatches, then most matches.
function buildTutorialWorld() {
  const locationNames = ["Whisper", "Moon", "Howl", "Glow", "River", "Cave", "Stone", "Branch"];
  const maze = {
    Whisper: ["Moon", "Cave"],
    Moon: ["Glow", "Howl"],
    Howl: ["Whisper"],
    Glow: ["River"],
    River: ["Whisper"],
    Cave: ["Stone", "Branch"],
    Stone: ["Branch", "River"],
    Branch: ["River"]
  };
  const roomItems = {
    Whisper: ["Princess", "Ancient Tome", "Fire"],
    Moon: ["Fairy", "Enchanted Mirror"],
    Howl: ["Dog"],
    Glow: [],
    River: ["Bucket"],
    Cave: ["Wizard", "Hole"],
    Stone: ["staff"],
    Branch: ["Rope"]
  };
  const blockedPortals = {
    Whisper: { Moon: "Fire" },
    Moon: { Glow: "Enchanted Mirror" },
    Cave: { Stone: "Hole" }
  };
  const portalUnblockers = {
    "Fire-Whisper": "Bucket",
    "Enchanted Mirror-Moon": "Wizard",
    "Hole-Cave": "Rope"
  };
  const creatureFollowTarget = {
    Princess: "Ancient Tome",
    Wizard: "staff",
    Fairy: "Ancient Tome",
    Dog: "Rope"
  };

  return {
    seed: "tutorial",
    maze: maze,
    locationNames: locationNames,
    roomItems: roomItems,
    blockedPortals: blockedPortals,
    portalUnblockers: portalUnblockers,
    creatureFollowTarget: creatureFollowTarget,
    currentLocation: "Whisper",
    hardestRoom: "Glow",
    gearTotal: 0
  };
}
