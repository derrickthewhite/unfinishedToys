(function (root) {
  const ART = {
  "Pond": "assets/pond.svg",
  "Tiger": "assets/tiger.svg",
  "Fire": "assets/fire.svg",
  "Stone": "assets/stone.svg",
  "Ash": "assets/ash.svg",
  "Leaf": "assets/leaf.svg",
  "Storm": "assets/storm.svg",
  "Echo": "assets/echo.svg",
  "Fang": "assets/fang.svg",
  "River": "assets/river.svg",
  "Flame": "assets/flame.svg",
  "Wolf": "assets/wolf.svg",
  "Cave": "assets/cave.svg",
  "Mist": "assets/mist.svg",
  "Shadow": "assets/shadow.svg",
  "Thorn": "assets/thorn.svg",
  "Ice": "assets/ice.svg",
  "Drift": "assets/drift.svg",
  "Claw": "assets/claw.svg",
  "Root": "assets/root.svg",
  "Moon": "assets/moon.svg",
  "Blaze": "assets/blaze.svg",
  "Dust": "assets/dust.svg",
  "Hollow": "assets/hollow.svg",
  "Ridge": "assets/ridge.svg",
  "Glade": "assets/glade.svg",
  "Frost": "assets/frost.svg",
  "Vale": "assets/vale.svg",
  "Spire": "assets/spire.svg",
  "Ember": "assets/ember.svg",
  "Groove": "assets/groove.svg",
  "Boulder": "assets/boulder.svg",
  "Howl": "assets/howl.svg",
  "Branch": "assets/branch.svg",
  "Cloud": "assets/cloud.svg",
  "Beached": "assets/beached.svg",
  "Peak": "assets/peak.svg",
  "Cinder": "assets/cinder.svg",
  "Glow": "assets/glow.svg",
  "Whisper": "assets/whisper.svg",
  "Burrow": "assets/burrow.svg",
  "Tide": "assets/tide.svg",
  "Stalk": "assets/stalk.svg",
  "Crag": "assets/crag.svg",
  "Fog": "assets/fog.svg",
  "Wisp": "assets/wisp.svg",
  "Dusk": "assets/dusk.svg",
  "Glint": "assets/glint.svg",
  "Haze": "assets/haze.svg",
  "Nest": "assets/nest.svg",
  "Key": "assets/key.svg",
  "Bucket": "assets/bucket.svg",
  "Rope": "assets/rope.svg",
  "Meat Scraps": "assets/meat-scraps.svg",
  "Axe": "assets/axe.svg",
  "Sword": "assets/sword.svg",
  "Ancient Tome": "assets/ancient-tome.svg",
  "staff": "assets/staff.svg",
  "Lantern": "assets/lantern.svg",
  "Diamond Necklace": "assets/diamond-necklace.svg",
  "Berries": "assets/berries.svg",
  "Whistle": "assets/whistle.svg",
  "Gold": "assets/gold.svg",
  "Tools": "assets/tools.svg",
  "Hole": "assets/hole.svg",
  "Dog": "assets/dog.svg",
  "Crow": "assets/crow.svg",
  "Ghost": "assets/ghost.svg",
  "Fog of Darkness": "assets/fog-of-darkness.svg",
  "Tangled Roots": "assets/tangled-roots.svg",
  "Thorn Patch": "assets/thorn-patch.svg",
  "Dragon": "assets/dragon.svg",
  "Hairy Ogre": "assets/hairy-ogre.svg",
  "High Cliff": "assets/high-cliff.svg",
  "Mysterious Lock": "assets/mysterious-lock.svg",
  "Enchanted Mirror": "assets/enchanted-mirror.svg",
  "Glowing Runes": "assets/glowing-runes.svg",
  "Waterfall": "assets/waterfall.svg",
  "Wizard": "assets/wizard.svg",
  "Hero": "assets/hero.svg",
  "Scholar": "assets/scholar.svg",
  "Princess": "assets/princess.svg",
  "Beast": "assets/beast.svg",
  "Carpenter": "assets/carpenter.svg",
  "Fairy": "assets/fairy.svg",
  "Castaway": "assets/castaway.svg",
  "Master Portal": "assets/master-portal.svg"
};

  function iconElement(name, tiny) {
    const img = document.createElement("img");
    img.className = tiny ? "art-icon tiny" : "art-icon";
    img.alt = name || "";
    img.draggable = false;
    if (ART[name]) img.src = ART[name];
    return img;
  }

  const images = {};
  let ready = false;
  const waiters = [];

  function loadArt() {
    const entries = Object.keys(ART);
    let pending = entries.length;
    function finishOne() {
      pending -= 1;
      if (pending > 0) return;
      ready = true;
      waiters.splice(0).forEach(fn => fn());
    }
    entries.forEach(name => {
      const img = new Image();
      img.onload = finishOne;
      img.onerror = finishOne;
      img.src = ART[name];
      images[name] = img;
    });
  }

  function onArtReady(fn) {
    if (ready) fn();
    else waiters.push(fn);
  }

  function drawArt(ctx, name, x, y, size) {
    const img = images[name];
    if (!img || !img.complete || !img.naturalWidth) return;
    ctx.drawImage(img, x - size / 2, y - size / 2, size, size);
  }

  root.ART = ART;
  root.iconElement = iconElement;
  root.onArtReady = onArtReady;
  root.drawArt = drawArt;
  if (typeof document !== "undefined") loadArt();
})(typeof globalThis !== "undefined" ? globalThis : this);
