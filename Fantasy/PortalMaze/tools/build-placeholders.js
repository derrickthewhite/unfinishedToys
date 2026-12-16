const fs = require("fs");
const path = require("path");
const vm = require("vm");

const rootDir = path.join(__dirname, "..");
vm.runInThisContext(fs.readFileSync(path.join(rootDir, "catalog.js"), "utf8"), { filename: "catalog.js" });

const names = [...new Set([
  ...namePool,
  ...objectItems,
  ...featureAndCreatureItems,
  "Master Portal"
])];

function svg(bg, body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">
  <rect width="64" height="64" rx="14" fill="${bg}"/>
  ${body}
</svg>
`;
}

function hash(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function medallion(name) {
  const hue = hash(name) % 360;
  const sky = `hsl(${hue} 42% 46%)`;
  const ground = `hsl(${(hue + 28) % 360} 36% 28%)`;
  const paper = `hsl(${hue} 70% 92%)`;
  const n = hash(name + "n");
  const trees = [];
  const count = 2 + (n % 3);
  for (let i = 0; i < count; i++) {
    const x = 14 + ((n >> (i * 3)) % 36);
    const h = 10 + ((n >> (i + 4)) % 12);
    trees.push(`<polygon points="${x},${40 - h} ${x - 6},40 ${x + 6},40" fill="${paper}"/>`);
  }
  const moonX = 16 + (n % 32);
  return svg(sky, `
    <circle cx="${moonX}" cy="18" r="6" fill="${paper}"/>
    <ellipse cx="32" cy="48" rx="26" ry="10" fill="${ground}"/>
    ${trees.join("")}
  `);
}

const ink = "#f7f3e8";
const symbols = {
  "Key": ["#8c6a2f", `<circle cx="22" cy="32" r="8" fill="none" stroke="${ink}" stroke-width="4"/><rect x="30" y="29" width="20" height="6" fill="${ink}"/><rect x="42" y="29" width="5" height="12" fill="${ink}"/>`],
  "Bucket": ["#3d6f8c", `<path d="M20 24 h24 l-4 26 h-16 z" fill="${ink}"/><path d="M24 24c0-8 16-8 16 0" fill="none" stroke="${ink}" stroke-width="4"/>`],
  "Rope": ["#b5834a", `<circle cx="24" cy="26" r="7" fill="none" stroke="${ink}" stroke-width="4"/><circle cx="38" cy="34" r="7" fill="none" stroke="${ink}" stroke-width="4"/><path d="M30 30c6 2 4 10 12 12" fill="none" stroke="${ink}" stroke-width="4"/>`],
  "Meat Scraps": ["#8d3b32", `<ellipse cx="34" cy="32" rx="14" ry="8" fill="${ink}"/><circle cx="22" cy="32" r="7" fill="${ink}"/><circle cx="24" cy="32" r="3" fill="#8d3b32"/>`],
  "Axe": ["#4e6b52", `<rect x="30" y="14" width="5" height="36" rx="2" fill="${ink}"/><path d="M35 16c12 2 12 16 0 18z" fill="${ink}"/>`],
  "Sword": ["#5c6b7a", `<rect x="29" y="10" width="6" height="30" fill="${ink}"/><rect x="22" y="38" width="20" height="5" fill="${ink}"/><rect x="29" y="43" width="6" height="10" fill="${ink}"/>`],
  "Ancient Tome": ["#6b3f55", `<path d="M16 16h16c6 0 8 4 8 8v24H24c-6 0-8-3-8-8z" fill="${ink}"/><path d="M48 16H32c-6 0-8 4-8 8v24h16c6 0 8-3 8-8z" fill="${ink}" opacity="0.8"/>`],
  "staff": ["#6a4a86", `<rect x="30" y="16" width="4" height="34" fill="${ink}"/><circle cx="32" cy="14" r="7" fill="${ink}"/>`],
  "Lantern": ["#c4842a", `<rect x="24" y="20" width="16" height="22" rx="3" fill="${ink}"/><rect x="29" y="14" width="6" height="6" fill="${ink}"/><circle cx="32" cy="31" r="4" fill="#c4842a"/>`],
  "Diamond Necklace": ["#2f6d62", `<path d="M22 20c6 8 14 8 20 0" fill="none" stroke="${ink}" stroke-width="3"/><polygon points="32,28 40,36 32,48 24,36" fill="${ink}"/>`],
  "Berries": ["#7a2f45", `<circle cx="24" cy="34" r="7" fill="${ink}"/><circle cx="36" cy="30" r="7" fill="${ink}"/><circle cx="33" cy="42" r="7" fill="${ink}"/>`],
  "Whistle": ["#3f6f4a", `<ellipse cx="30" cy="34" rx="14" ry="8" fill="${ink}"/><circle cx="22" cy="34" r="3" fill="#3f6f4a"/><rect x="42" y="31" width="8" height="6" fill="${ink}"/>`],
  "Gold": ["#a88422", `<ellipse cx="32" cy="40" rx="14" ry="6" fill="${ink}"/><ellipse cx="32" cy="34" rx="14" ry="6" fill="${ink}"/><ellipse cx="32" cy="28" rx="14" ry="6" fill="${ink}"/>`],
  "Tools": ["#44586a", `<rect x="18" y="30" width="22" height="5" transform="rotate(-40 29 32)" fill="${ink}"/><circle cx="40" cy="24" r="6" fill="none" stroke="${ink}" stroke-width="4"/>`],
  "Hole": ["#243038", `<ellipse cx="32" cy="36" rx="16" ry="8" fill="#0e1418"/><ellipse cx="32" cy="34" rx="16" ry="8" fill="none" stroke="${ink}" stroke-width="3"/>`],
  "Fire": ["#a33b1a", `<path d="M32 10c8 10 16 14 12 28 10-6 8-20 4-24-2 10-8 12-10 22-8-8-14-12-14-24 6 6 8 8 8-2z" fill="${ink}"/>`],
  "Pond": ["#2c6e78", `<ellipse cx="32" cy="36" rx="18" ry="10" fill="${ink}" opacity="0.9"/><path d="M20 36c4 4 8-4 12 0s8-4 12 0" fill="none" stroke="#2c6e78" stroke-width="2"/>`],
  "Dog": ["#8a6239", `<circle cx="32" cy="34" r="12" fill="${ink}"/><circle cx="20" cy="22" r="6" fill="${ink}"/><circle cx="44" cy="22" r="6" fill="${ink}"/><circle cx="28" cy="33" r="2" fill="#8a6239"/><circle cx="36" cy="33" r="2" fill="#8a6239"/>`],
  "Crow": ["#2c3338", `<ellipse cx="30" cy="34" rx="12" ry="8" fill="${ink}"/><polygon points="42,32 54,36 42,40" fill="${ink}"/><circle cx="26" cy="32" r="2" fill="#2c3338"/>`],
  "Ghost": ["#5d6a78", `<path d="M20 30c0-12 24-12 24 0v20l-6-4-6 4-6-4-6 4z" fill="${ink}"/><circle cx="28" cy="28" r="2" fill="#5d6a78"/><circle cx="36" cy="28" r="2" fill="#5d6a78"/>`],
  "Fog of Darkness": ["#3a4450", `<ellipse cx="24" cy="34" rx="12" ry="8" fill="${ink}" opacity="0.85"/><ellipse cx="38" cy="30" rx="12" ry="8" fill="${ink}"/><ellipse cx="34" cy="40" rx="10" ry="6" fill="${ink}" opacity="0.7"/>`],
  "Tangled Roots": ["#5a4632", `<path d="M16 44c8-16 8-8 16-20 6 14 10 8 16 20" fill="none" stroke="${ink}" stroke-width="3"/><path d="M24 40c6-8 12-2 16-12" fill="none" stroke="${ink}" stroke-width="3"/>`],
  "Thorn Patch": ["#4f6a32", `<polygon points="20,44 24,28 28,44" fill="${ink}"/><polygon points="30,44 34,24 38,44" fill="${ink}"/><polygon points="40,44 44,30 48,44" fill="${ink}"/>`],
  "Dragon": ["#7a3b2e", `<path d="M14 40c8-18 18-10 22-18 2 8 8 8 14 2-6 8-4 16-12 18-6 8-16 6-24-2z" fill="${ink}"/>`],
  "Hairy Ogre": ["#6d5a3a", `<circle cx="32" cy="30" r="14" fill="${ink}"/><rect x="18" y="28" width="28" height="6" fill="#6d5a3a" opacity="0.35"/><circle cx="26" cy="30" r="2" fill="#6d5a3a"/><circle cx="38" cy="30" r="2" fill="#6d5a3a"/>`],
  "High Cliff": ["#5d6a62", `<polygon points="10,48 28,16 36,32 52,14 58,48" fill="${ink}"/>`],
  "Mysterious Lock": ["#6a5428", `<path d="M24 28V22a8 8 0 0 1 16 0v6" fill="none" stroke="${ink}" stroke-width="4"/><rect x="18" y="28" width="28" height="22" rx="3" fill="${ink}"/><circle cx="32" cy="37" r="3" fill="#6a5428"/><rect x="30.5" y="37" width="3" height="7" fill="#6a5428"/>`],
  "Enchanted Mirror": ["#3e5e78", `<rect x="22" y="12" width="20" height="32" rx="10" fill="${ink}"/><rect x="30" y="44" width="4" height="8" fill="${ink}"/>`],
  "Glowing Runes": ["#3c4d86", `<circle cx="32" cy="32" r="16" fill="none" stroke="${ink}" stroke-width="3"/><path d="M26 24h6v16h-6M34 24h8M34 32h6M34 40h8" fill="none" stroke="${ink}" stroke-width="2"/>`],
  "Waterfall": ["#3a7394", `<rect x="22" y="12" width="20" height="8" fill="${ink}"/><path d="M26 22v22M32 22v26M38 22v22" stroke="${ink}" stroke-width="3"/>`],
  "Wizard": ["#4a3d78", `<polygon points="32,10 44,36 20,36" fill="${ink}"/><circle cx="32" cy="44" r="8" fill="${ink}"/>`],
  "Hero": ["#8a3d3d", `<path d="M32 12l16 6v12c0 12-8 18-16 22-8-4-16-10-16-22V18z" fill="${ink}"/>`],
  "Scholar": ["#3f5c4c", `<circle cx="32" cy="22" r="8" fill="${ink}"/><path d="M18 48c2-10 26-10 28 0z" fill="${ink}"/>`],
  "Princess": ["#8a4d6a", `<polygon points="20,20 26,12 32,20 38,12 44,20 40,28 24,28" fill="${ink}"/><circle cx="32" cy="42" r="8" fill="${ink}"/>`],
  "Beast": ["#6a4030", `<circle cx="32" cy="34" r="12" fill="${ink}"/><polygon points="18,28 14,16 26,26" fill="${ink}"/><polygon points="46,28 50,16 38,26" fill="${ink}"/>`],
  "Carpenter": ["#6a5438", `<rect x="16" y="30" width="32" height="6" fill="${ink}"/><rect x="30" y="18" width="6" height="28" fill="${ink}"/>`],
  "Fairy": ["#6a4a78", `<circle cx="32" cy="34" r="7" fill="${ink}"/><ellipse cx="18" cy="30" rx="8" ry="12" fill="${ink}" opacity="0.85"/><ellipse cx="46" cy="30" rx="8" ry="12" fill="${ink}" opacity="0.85"/>`],
  "Castaway": ["#8a6840", `<circle cx="32" cy="24" r="8" fill="${ink}"/><path d="M20 50c2-12 22-12 24 0z" fill="${ink}"/><path d="M44 18c8 2 10 10 6 14" fill="none" stroke="${ink}" stroke-width="3"/>`],
  "Master Portal": ["#2a2140", `<ellipse cx="32" cy="34" rx="16" ry="20" fill="none" stroke="#f0d78c" stroke-width="4"/><ellipse cx="32" cy="34" rx="8" ry="12" fill="#f0d78c"/>`]
};

const assetsDir = path.join(rootDir, "assets");
fs.mkdirSync(assetsDir, { recursive: true });

const artMap = {};
names.forEach(name => {
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const file = slug + ".svg";
  const picture = symbols[name]
    ? svg(symbols[name][0], symbols[name][1])
    : medallion(name);
  fs.writeFileSync(path.join(assetsDir, file), picture);
  artMap[name] = "assets/" + file;
});

const runtime = `(function (root) {
  const ART = ${JSON.stringify(artMap, null, 2)};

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
`;

fs.writeFileSync(path.join(rootDir, "art.js"), runtime);
console.log("wrote", names.length, "placeholders");
