(function animationLab() {
  const PROBLEMS = [
    { id: "easy", text: "2 + 3", answer: "5", chars: ["2", "+", "3"] },
    { id: "mid", text: "17 - 9", answer: "8", chars: ["1", "7", "-", "9"] },
    { id: "hard", text: "12 x 8", answer: "96", chars: ["1", "2", "x", "8"] }
  ];

  const canvas = document.getElementById("labCanvas");
  const ctx = canvas.getContext("2d");
  const effectList = document.getElementById("effectList");
  const rayList = document.getElementById("rayList");
  const stressList = document.getElementById("stressList");
  const collapseList = document.getElementById("collapseList");
  const problemRow = document.getElementById("problemRow");
  const spendLine = document.getElementById("spendLine");
  const blurb = document.getElementById("blurb");
  const fireBtn = document.getElementById("fireBtn");
  const pauseBtn = document.getElementById("pauseBtn");
  const comboNameInput = document.getElementById("comboName");
  const saveComboBtn = document.getElementById("saveComboBtn");
  const comboList = document.getElementById("comboList");
  const soundToggle = document.getElementById("soundToggle");

  const chunks = [];
  const sparks = [];
  const dusts = [];
  const rings = [];
  const glyphs = [];
  const fx = [];
  const shots = [];
  let rocks = [];
  let stars = [];
  let selected = 0;
  let rayIndex = 0;
  let stressIndex = 0;
  let collapseIndex = 0;
  let buildings = [];
  const ruins = [];
  let problemIndex = 0;
  let rockSeed = 40;
  const gun = { angle: -Math.PI / 2, recoil: 0 };
  const FILLERS = ["4 + 4", "9 - 2", "3 + 6", "8 x 2", "5 + 7", "11 - 4"];
  let audioCtx = null;
  let lastTime = 0;
  let paused = false;
  const COMBO_KEY = "mathAsteroidsLabCombos";
  let combos = [];

  function richness() {
    return problemIndex / (PROBLEMS.length - 1);
  }

  function problem() {
    return PROBLEMS[problemIndex];
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function count(min, max, t) {
    return Math.round(lerp(min, max, t));
  }

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function easeOut(u) {
    return 1 - Math.pow(1 - u, 3);
  }

  function nextSeed() {
    rockSeed += 17;
    return rockSeed;
  }

  function unitRand(seed) {
    let state = seed || 1;
    return () => {
      state = (state * 16807) % 2147483647;
      return (state % 10000) / 10000;
    };
  }

  function rockPoints(radius, seed) {
    const rand = unitRand(seed || 1);
    const total = 10 + (seed % 4);
    const points = [];
    for (let i = 0; i < total; i += 1) {
      const a = ((i + (rand() - 0.5) * 0.48) / total) * Math.PI * 2;
      let scale = 0.74 + rand() * 0.5;
      if (rand() < 0.2) {
        scale *= 0.82;
      }
      points.push({ a, r: radius * scale });
    }
    points.sort((left, right) => left.a - right.a);
    return points;
  }

  function makeCraters(seed, radius) {
    const rand = unitRand(seed * 3 + 11);
    return [0, 1, 2].map(() => ({
      x: (rand() - 0.5) * radius * 0.8,
      y: (rand() - 0.5) * radius * 0.8,
      rx: radius * (0.12 + rand() * 0.18),
      ry: radius * (0.08 + rand() * 0.12),
      rot: rand() * Math.PI
    }));
  }

  function makeRock(role, x, y, radius, seed, text) {
    return {
      role,
      x,
      y,
      homeX: x,
      homeY: y,
      radius,
      seed,
      text,
      points: rockPoints(radius, seed),
      angle: (seed % 20) / 10,
      spin: role === "target" ? 0.4 : 0.25 + (seed % 5) * 0.04,
      phase: seed,
      alive: true,
      showText: true,
      renderScale: 1,
      squash: 1,
      aimAngle: 0,
      shiftX: 0,
      shiftY: 0,
      hole: 0,
      tint: null,
      flash: 0,
      crackFlash: 0,
      kickX: 0,
      kickY: 0,
      waved: false,
      overlay: null,
      overlayScale: 1,
      breaking: false,
      deadFor: 0,
      filler: FILLERS[seed % FILLERS.length],
      body: ["#6a7380", "#5e564e", "#4c5868", "#7c6756"][seed % 4],
      craters: makeCraters(seed, radius),
      vy: 108 + (seed % 36),
      vx: ((seed % 9) - 4) * 5
    };
  }

  function spawnRock(x, y, seed) {
    const radius = 36 + (seed % 16);
    const rock = makeRock("fall", x, y, radius, seed, FILLERS[seed % FILLERS.length]);
    rock.spin = 0.7 + (seed % 6) * 0.22;
    return rock;
  }

  function seedField() {
    const width = canvas.width || 800;
    const height = canvas.height || 700;
    rocks = [
      spawnRock(width * 0.3, height * 0.08, nextSeed()),
      spawnRock(width * 0.52, height * 0.4, nextSeed()),
      spawnRock(width * 0.74, -36, nextSeed())
    ];
  }

  function pickTarget() {
    const living = rocks.filter((rock) => rock.alive && !rock.breaking);
    living.sort((left, right) => right.y - left.y);
    return living[0] || null;
  }

  function resize() {
    const wrap = canvas.parentElement;
    const previousWidth = canvas.width;
    canvas.width = wrap.clientWidth;
    canvas.height = wrap.clientHeight;
    if (!stars.length) {
      stars = Array.from({ length: 70 }, (_, index) => ({
        x: ((index * 97) % 100) / 100,
        y: ((index * 53) % 100) / 100,
        r: index % 4 === 0 ? 1.6 : 1
      }));
    }
    makeSkyline();
    if (!rocks.length) {
      seedField();
    } else if (previousWidth > 0 && previousWidth !== canvas.width) {
      const scale = canvas.width / previousWidth;
      rocks.forEach((rock) => {
        rock.x *= scale;
      });
    }
    if (paused) {
      drawScene();
    }
  }

  function clearFx() {
    chunks.length = 0;
    sparks.length = 0;
    dusts.length = 0;
    rings.length = 0;
    glyphs.length = 0;
    fx.length = 0;
    shots.length = 0;
  }

  function ac() {
    if (!soundToggle.checked) {
      return null;
    }
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) {
      return null;
    }
    if (!audioCtx || audioCtx.state === "closed") {
      audioCtx = new Ctor();
    }
    if (audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playTone(options) {
    const context = ac();
    if (!context) {
      return;
    }
    const now = context.currentTime + (options.delay || 0);
    const duration = options.dur;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = options.type || "sine";
    osc.frequency.setValueAtTime(Math.max(40, options.freq), now);
    if (options.freqTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, options.freqTo), now + duration);
    }
    gain.gain.setValueAtTime(options.gain || 0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain).connect(context.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function playNoise(options) {
    const context = ac();
    if (!context) {
      return;
    }
    const now = context.currentTime + (options.delay || 0);
    const duration = options.dur;
    const length = Math.max(1, Math.floor(context.sampleRate * duration));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    const fade = options.fade || 1.2;
    for (let i = 0; i < length; i += 1) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, fade);
    }
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = options.filter || "bandpass";
    filter.frequency.setValueAtTime(options.freq || 900, now);
    if (options.freqTo) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(40, options.freqTo), now + duration);
    }
    filter.Q.value = options.q || 0.7;
    const gain = context.createGain();
    gain.gain.setValueAtTime(options.gain || 0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    source.connect(filter).connect(gain).connect(context.destination);
    source.start(now);
    source.stop(now + duration);
  }

  function lifeAlpha(item) {
    const u = item.age / item.life;
    if (u < 0.65) {
      return 1;
    }
    return clamp(1 - (u - 0.65) / 0.35, 0, 1);
  }

  function pushChunk(spec) {
    chunks.push(Object.assign({
      age: 0,
      life: 0.8,
      vx: 0,
      vy: 0,
      spin: (Math.random() - 0.5) * 3,
      angle: 0,
      gravity: 0,
      drag: 1,
      bounce: false,
      bounced: false,
      color: "#6d7686",
      stroke: "rgba(255,255,255,0.25)",
      mode: "free"
    }, spec));
  }

  function pushSpark(spec) {
    sparks.push(Object.assign({
      age: 0,
      life: 0.35,
      vx: 0,
      vy: 0,
      gravity: 0,
      color: "#ffdf70",
      width: 2
    }, spec));
  }

  function pushDust(spec) {
    dusts.push(Object.assign({
      age: 0,
      life: 0.5,
      vx: 0,
      vy: 0,
      radius: 10,
      grow: 40,
      color: "180, 190, 200"
    }, spec));
  }

  function pushRing(spec) {
    rings.push(Object.assign({
      age: 0,
      life: 0.4,
      radius: 10,
      grow: 140,
      width: 3,
      color: "#ffdf70"
    }, spec));
  }

  function pushGlyph(spec) {
    glyphs.push(Object.assign({
      age: 0,
      life: 0.6,
      vx: 0,
      vy: 0,
      gravity: 0,
      spin: (Math.random() - 0.5) * 2,
      angle: 0,
      size: 22,
      color: "#ffffff",
      trail: false
    }, spec));
  }

  function schedule(delay, fn) {
    fx.push({
      age: 0,
      life: delay,
      dead: false,
      fired: false,
      update(dt) {
        this.age += dt;
        if (this.age >= this.life && !this.fired) {
          this.fired = true;
          this.dead = true;
          fn();
        }
      },
      draw() {}
    });
  }

  function addFx(item) {
    fx.push(Object.assign({ age: 0, dead: false }, item));
  }

  function radialChunks(rock, amount, speed, life, color, gravity) {
    const step = rock.points.length / amount;
    for (let i = 0; i < amount; i += 1) {
      const poly = [{ x: 0, y: 0 }];
      const start = Math.floor(i * step);
      const end = Math.floor((i + 1) * step);
      for (let k = start; k <= end; k += 1) {
        const point = rock.points[k % rock.points.length];
        const angle = point.a + rock.angle;
        poly.push({ x: Math.cos(angle) * point.r * rock.renderScale, y: Math.sin(angle) * point.r * rock.renderScale });
      }
      const mid = ((i + 0.5) / amount) * Math.PI * 2 + rock.angle;
      pushChunk({
        x: rock.x + rock.shiftX,
        y: rock.y + rock.shiftY,
        vx: Math.cos(mid) * speed,
        vy: Math.sin(mid) * speed,
        life,
        points: poly,
        color,
        gravity: gravity || 0,
        drag: 0.4
      });
    }
  }

  function coneChunks(rock, amount, speed, spread, dir, life, gravity) {
    for (let i = 0; i < amount; i += 1) {
      const along = dir + (i / Math.max(1, amount - 1) - 0.5) * spread;
      const size = rock.radius * lerp(0.28, 0.48, i % 3 / 2);
      pushChunk({
        x: rock.x + rock.shiftX,
        y: rock.y + rock.shiftY,
        vx: Math.cos(along) * speed * lerp(0.7, 1.2, (i % 4) / 3),
        vy: Math.sin(along) * speed,
        life,
        points: rockPoints(size, rock.seed + i * 9, 6).map((point) => ({
          x: Math.cos(point.a) * point.r,
          y: Math.sin(point.a) * point.r
        })),
        color: i % 2 ? "#7c8796" : "#5d6777",
        gravity: gravity || 80,
        drag: 0.6
      });
    }
  }

  function kill(rock) {
    rock.alive = false;
    rock.showText = false;
    rock.overlay = null;
  }

  function lerpAngle(from, to, amount) {
    let delta = to - from;
    while (delta > Math.PI) {
      delta -= Math.PI * 2;
    }
    while (delta < -Math.PI) {
      delta += Math.PI * 2;
    }
    return from + delta * amount;
  }

  function gunX() {
    return canvas.width / 2;
  }

  function gunY() {
    return canvas.height - 78;
  }

  function groundY() {
    return canvas.height - 46;
  }

  function muzzle() {
    const reach = 46 - gun.recoil * 12;
    return {
      x: gunX() + Math.cos(gun.angle) * reach,
      y: gunY() + Math.sin(gun.angle) * reach
    };
  }

  function aimRock() {
    for (let i = shots.length - 1; i >= 0; i -= 1) {
      const shot = shots[i];
      if (!shot.dead && shot.age < shot.detonateAt && shot.rock && shot.rock.alive) {
        return shot.rock;
      }
    }
    return pickTarget();
  }

  function updateGun(dt) {
    const rock = aimRock();
    if (rock) {
      const aim = Math.atan2(rock.y - gunY(), rock.x - gunX());
      gun.angle = lerpAngle(gun.angle, aim, 1 - Math.exp(-8 * dt));
    }
    gun.recoil = Math.max(0, gun.recoil - dt * 4.5);
  }

  function drawGun() {
    const x = gunX();
    const y = gunY();
    const ground = canvas.height - 14;
    ctx.fillStyle = "rgba(4, 8, 12, 0.55)";
    ctx.beginPath();
    ctx.ellipse(x, ground - 1, 36, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#1c2c24";
    ctx.beginPath();
    ctx.moveTo(x - 12, y + 8);
    ctx.lineTo(x + 12, y + 8);
    ctx.lineTo(x + 22, ground - 11);
    ctx.lineTo(x - 22, ground - 11);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#24362c";
    ctx.fillRect(x - 28, ground - 14, 56, 14);
    ctx.fillStyle = "#3d5c48";
    ctx.fillRect(x - 22, ground - 12, 44, 3);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(gun.angle);
    ctx.translate(-gun.recoil * 12, 0);
    ctx.fillStyle = "#c5d0c4";
    ctx.fillRect(12, -5, 30, 10);
    ctx.fillStyle = "#edfff6";
    ctx.fillRect(40, -3.5, 8, 7);
    if (gun.recoil > 0.4) {
      ctx.fillStyle = `rgba(255, 236, 190, ${gun.recoil})`;
      ctx.beginPath();
      ctx.arc(54, 0, 7 + gun.recoil * 6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    ctx.fillStyle = "#214e34";
    ctx.beginPath();
    ctx.arc(x, y, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#35d27b";
    ctx.beginPath();
    ctx.arc(x, y, 8, 0, Math.PI * 2);
    ctx.fill();
  }

  function shotDirection(rock) {
    const origin = muzzle();
    const dx = rock.x - origin.x;
    const dy = rock.y - origin.y;
    const length = Math.hypot(dx, dy) || 1;
    return { x: dx / length, y: dy / length, angle: Math.atan2(dy, dx) };
  }

  function along(from, to, u) {
    return { x: lerp(from.x, to.x, u), y: lerp(from.y, to.y, u) };
  }

  function beamNormal(from, to) {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const len = Math.hypot(dx, dy) || 1;
    return { x: -dy / len, y: dx / len };
  }

  function strokePath(points, color, width, alpha) {
    if (!points || points.length < 2) {
      return;
    }
    ctx.save();
    ctx.globalAlpha = alpha == null ? 1 : alpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    points.forEach((point, index) => {
      if (index === 0) {
        ctx.moveTo(point.x, point.y);
      } else {
        ctx.lineTo(point.x, point.y);
      }
    });
    ctx.stroke();
    ctx.restore();
  }

  function wobblePoints(from, to, amp, phase, waves) {
    const normal = beamNormal(from, to);
    const points = [];
    const steps = 18;
    for (let i = 0; i <= steps; i += 1) {
      const u = i / steps;
      const off = Math.sin(u * Math.PI * waves + phase) * amp * Math.sin(u * Math.PI);
      points.push({
        x: lerp(from.x, to.x, u) + normal.x * off,
        y: lerp(from.y, to.y, u) + normal.y * off
      });
    }
    return points;
  }

  function jaggedPoints(from, to, amount, phase) {
    const normal = beamNormal(from, to);
    const points = [{ x: from.x, y: from.y }];
    const steps = 7;
    for (let i = 1; i < steps; i += 1) {
      const u = i / steps;
      const off = Math.sin(phase + i * 2.2) * amount;
      points.push({
        x: lerp(from.x, to.x, u) + normal.x * off,
        y: lerp(from.y, to.y, u) + normal.y * off
      });
    }
    points.push({ x: to.x, y: to.y });
    return points;
  }

  function shotEnds(shot) {
    if (shot.frozenFrom) {
      return { from: shot.frozenFrom, to: { x: shot.holdX, y: shot.holdY } };
    }
    return { from: muzzle(), to: { x: shot.holdX, y: shot.holdY } };
  }

  function castShot(rock, detonateAt, life, draw, extra) {
    const origin = muzzle();
    shots.push(Object.assign({
      age: 0,
      life,
      dead: false,
      detonateAt,
      rock,
      fromX: origin.x,
      fromY: origin.y,
      holdX: rock.x,
      holdY: rock.y,
      frozenFrom: null,
      draw
    }, extra || {}));
  }

  function fadeAfter(shot, tail) {
    if (shot.age <= shot.detonateAt) {
      return 1;
    }
    return clamp(1 - (shot.age - shot.detonateAt) / tail, 0, 1);
  }

  function detonationPop(rock) {
    const x = rock.x + (rock.shiftX || 0);
    const y = rock.y + (rock.shiftY || 0);
    pushRing({ x, y, life: 0.14, radius: 8, grow: 64, width: 3, color: "#ffffff" });
    playTone({ type: "triangle", freq: 210, freqTo: 70, dur: 0.07, gain: 0.045 });
  }

  function effectLead(effect, t, current) {
    switch (effect.name) {
      case "Crack and Split":
        return 0.14;
      case "Molten Shell":
        return 0.12;
      case "Ice Calving":
        return 0.1;
      case "Glass Pop":
        return 0.05;
      case "Laser Punch":
        return 0.1;
      case "Suck and Bloom":
        return lerp(0.1, 0.18, t) + lerp(0.03, 0.07, t);
      case "Burning Equation":
        return current.chars.length * 0.07 + 0.05;
      case "Answer Brand":
        return 0.2;
      case "Two-Stage Spall":
        return 0.16;
      case "Bore and Unzip":
        return lerp(0.14, 0.28, t);
      default:
        return 0;
    }
  }

  const RAYS = [
    {
      name: "Green pulses",
      blurb: "Five green pulses, each with its own blip. The middle pulse is the detonation.",
      prefer: 0.36,
      tail: 0.32,
      cast(rock, detonateAt) {
        const spacing = 0.08;
        for (let i = 0; i < 5; i += 1) {
          playTone({
            type: "square",
            freq: 460 + i * 120,
            freqTo: 280 + i * 70,
            dur: 0.06,
            gain: i === 2 ? 0.07 : 0.035,
            delay: Math.max(0, detonateAt + (i - 2) * spacing)
          });
        }
        castShot(rock, detonateAt, detonateAt + this.tail, (shot) => {
          const { from, to } = shotEnds(shot);
          strokePath([from, to], "rgba(80, 255, 140, 0.28)", 2, fadeAfter(shot, 0.32));
          for (let i = 0; i < 5; i += 1) {
            const center = detonateAt + (i - 2) * spacing;
            const travel = 0.12;
            const u = (shot.age - (center - travel)) / travel;
            if (u < 0 || u > 1.4) {
              continue;
            }
            const point = along(from, to, clamp(u, 0, 1));
            const alpha = u > 1 ? clamp(1 - (u - 1) / 0.4, 0, 1) : 1;
            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.fillStyle = i === 2 ? "#e9ffe8" : "#3dff7a";
            ctx.beginPath();
            ctx.arc(point.x, point.y, i === 2 ? 12 : 7, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        });
      }
    },
    {
      name: "Swell beam",
      blurb: "A yellow-white ray that starts thin and is thickest at detonation, then eases off.",
      prefer: 0.3,
      tail: 0.4,
      cast(rock, detonateAt) {
        playTone({ type: "sawtooth", freq: 180, freqTo: 760, dur: Math.max(0.08, detonateAt), gain: 0.028 });
        playTone({ type: "triangle", freq: 620, freqTo: 160, dur: 0.16, gain: 0.05, delay: detonateAt });
        castShot(rock, detonateAt, detonateAt + this.tail, (shot) => {
          const { from, to } = shotEnds(shot);
          const grow = clamp(shot.age / shot.detonateAt, 0, 1);
          const width = lerp(1.6, 22, easeOut(grow));
          const alpha = fadeAfter(shot, 0.4);
          strokePath([from, to], "#fff4c4", width, alpha * 0.85);
          strokePath([from, to], "#ffe14a", Math.max(1.2, width * 0.28), alpha);
        });
      }
    },
    {
      name: "Wiggle settle",
      blurb: "A red ray that wiggles, straightens at detonation, and holds that line.",
      prefer: 0.34,
      tail: 0.3,
      cast(rock, detonateAt) {
        playTone({ type: "sine", freq: 420, freqTo: 190, dur: Math.max(0.08, detonateAt), gain: 0.04 });
        playTone({ type: "square", freq: 540, freqTo: 120, dur: 0.08, gain: 0.04, delay: detonateAt });
        castShot(rock, detonateAt, detonateAt + this.tail, (shot) => {
          const { from, to } = shotEnds(shot);
          const settle = clamp(shot.age / shot.detonateAt, 0, 1);
          const amp = lerp(18, 0, easeOut(settle));
          strokePath(wobblePoints(from, to, amp, shot.age * 24, 3), "#ff4d5c", lerp(3.5, 7, settle), fadeAfter(shot, 0.3));
        });
      }
    },
    {
      name: "Thick white",
      blurb: "A heavy white ray that hits fast. Detonation is a flash at the rock while the ray is still up.",
      prefer: 0.1,
      tail: 0.16,
      cast(rock, detonateAt) {
        playNoise({ dur: Math.max(0.08, detonateAt + 0.1), gain: 0.045, freq: 280, filter: "lowpass" });
        playTone({ type: "sine", freq: 120, freqTo: 48, dur: 0.12, gain: 0.07, delay: detonateAt });
        castShot(rock, detonateAt, detonateAt + this.tail, (shot) => {
          const { from, to } = shotEnds(shot);
          const alpha = fadeAfter(shot, 0.16);
          strokePath([from, to], "rgba(255,255,255,0.28)", 36, alpha);
          strokePath([from, to], "#ffffff", 14, alpha);
          const flash = shot.age - shot.detonateAt;
          if (flash > -0.02 && flash < 0.1) {
            ctx.save();
            ctx.globalAlpha = 1 - Math.max(0, flash) / 0.1;
            ctx.fillStyle = "#ffffff";
            ctx.beginPath();
            ctx.arc(to.x, to.y, 26, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        });
      }
    },
    {
      name: "Helix",
      blurb: "Two cyan strands twist along the shot, pinch together at detonation, then loosen.",
      prefer: 0.32,
      tail: 0.36,
      cast(rock, detonateAt) {
        playTone({ type: "sine", freq: 520, dur: detonateAt + 0.2, gain: 0.03 });
        playTone({ type: "sine", freq: 560, dur: detonateAt + 0.2, gain: 0.025 });
        playTone({ type: "triangle", freq: 880, freqTo: 240, dur: 0.1, gain: 0.04, delay: detonateAt });
        castShot(rock, detonateAt, detonateAt + this.tail, (shot) => {
          const { from, to } = shotEnds(shot);
          const pinch = clamp(shot.age / shot.detonateAt, 0, 1);
          const open = shot.age > shot.detonateAt ? clamp((shot.age - shot.detonateAt) / 0.36, 0, 1) : 0;
          const spread = lerp(12, 1.5, easeOut(pinch)) + open * 7;
          const alpha = fadeAfter(shot, 0.36);
          [0, Math.PI].forEach((phase) => {
            const normal = beamNormal(from, to);
            const points = [];
            for (let i = 0; i <= 26; i += 1) {
              const u = i / 26;
              const off = Math.sin(u * Math.PI * 6 + shot.age * 10 + phase) * spread;
              points.push({
                x: lerp(from.x, to.x, u) + normal.x * off,
                y: lerp(from.y, to.y, u) + normal.y * off
              });
            }
            strokePath(points, phase === 0 ? "#7af0ff" : "#d8fbff", 2.5, alpha);
          });
        });
      }
    },
    {
      name: "Marching dashes",
      blurb: "Orange dashes travel the path. One arrives at detonation; more are still on the way.",
      prefer: 0.38,
      tail: 0.34,
      cast(rock, detonateAt) {
        const gap = 0.055;
        for (let i = 0; i < 7; i += 1) {
          playTone({
            type: "square",
            freq: 700 + (i % 3) * 80,
            dur: 0.04,
            gain: i === 3 ? 0.05 : 0.025,
            delay: Math.max(0, detonateAt + (i - 3) * gap)
          });
        }
        castShot(rock, detonateAt, detonateAt + this.tail, (shot) => {
          const { from, to } = shotEnds(shot);
          const travel = 0.2;
          for (let i = 0; i < 7; i += 1) {
            const arrive = shot.detonateAt + (i - 3) * gap;
            const u = (shot.age - (arrive - travel)) / travel;
            if (u < 0 || u > 1.3) {
              continue;
            }
            const head = along(from, to, clamp(u, 0, 1));
            const tail = along(from, to, clamp(u - 0.07, 0, 1));
            const alpha = u > 1 ? clamp(1 - (u - 1) / 0.3, 0, 1) : 1;
            strokePath([tail, head], i === 3 ? "#fff1d2" : "#ff9a3c", i === 3 ? 7 : 4, alpha);
          }
        });
      }
    },
    {
      name: "Fork bolt",
      blurb: "A blue bolt. At detonation it splits into forks that keep crackling.",
      prefer: 0.28,
      tail: 0.34,
      cast(rock, detonateAt) {
        playNoise({ dur: detonateAt + 0.2, gain: 0.06, freq: 1400, filter: "highpass" });
        playTone({ type: "square", freq: 240, freqTo: 80, dur: 0.1, gain: 0.04, delay: detonateAt });
        castShot(rock, detonateAt, detonateAt + this.tail, (shot) => {
          const { from, to } = shotEnds(shot);
          const alpha = fadeAfter(shot, 0.34);
          strokePath(jaggedPoints(from, to, 10, shot.age * 16), "#7eb6ff", 3.5, alpha);
          if (shot.age >= shot.detonateAt) {
            const normal = beamNormal(from, to);
            const dx = to.x - from.x;
            const dy = to.y - from.y;
            const len = Math.hypot(dx, dy) || 1;
            [-0.7, 0.05, 0.75].forEach((spread, index) => {
              const tip = {
                x: to.x + (dx / len) * 18 + normal.x * spread * 36,
                y: to.y + (dy / len) * 18 + normal.y * spread * 36
              };
              strokePath(jaggedPoints(to, tip, 6, index + shot.age * 20), "#d7e8ff", 2, alpha);
            });
          }
        }, {});
      }
    },
    {
      name: "Needle bloom",
      blurb: "A violet hairline. At detonation a wide glow opens and keeps spreading.",
      prefer: 0.26,
      tail: 0.4,
      cast(rock, detonateAt) {
        playTone({ type: "sine", freq: 980, dur: detonateAt, gain: 0.03 });
        playNoise({ dur: 0.28, gain: 0.05, freq: 900, filter: "lowpass", delay: detonateAt });
        castShot(rock, detonateAt, detonateAt + this.tail, (shot) => {
          const { from, to } = shotEnds(shot);
          strokePath([from, to], "#d7b3ff", 1.6, shot.age < shot.detonateAt ? 1 : fadeAfter(shot, 0.4));
          if (shot.age >= shot.detonateAt) {
            const u = clamp((shot.age - shot.detonateAt) / 0.4, 0, 1);
            strokePath([from, to], "rgba(214, 180, 255, 0.45)", lerp(6, 28, u), 1 - u);
          }
        });
      }
    },
    {
      name: "Buzz saw",
      blurb: "A flickering magenta beam. The buzz drops and the beam steadies at detonation.",
      prefer: 0.3,
      tail: 0.32,
      cast(rock, detonateAt) {
        playTone({ type: "sawtooth", freq: 190, freqTo: 90, dur: detonateAt + 0.2, gain: 0.03 });
        playNoise({ dur: detonateAt, gain: 0.05, freq: 1800, filter: "bandpass" });
        playTone({ type: "triangle", freq: 300, freqTo: 90, dur: 0.14, gain: 0.05, delay: detonateAt });
        castShot(rock, detonateAt, detonateAt + this.tail, (shot) => {
          const { from, to } = shotEnds(shot);
          const wild = shot.age < shot.detonateAt;
          const width = wild ? 5 + Math.sin(shot.age * 90) * 3.5 : 8 + Math.sin(shot.age * 16) * 0.8;
          strokePath([from, to], wild ? "#ff4fa3" : "#ffd0e6", width, fadeAfter(shot, 0.32));
        });
      }
    },
    {
      name: "Comet",
      blurb: "A bright head flies to the rock and arrives at detonation. The tail is still fading after.",
      prefer: 0.34,
      tail: 0.36,
      cast(rock, detonateAt) {
        playTone({ type: "sine", freq: 280, freqTo: 920, dur: Math.max(0.08, detonateAt), gain: 0.04 });
        playNoise({ dur: 0.12, gain: 0.08, freq: 500, filter: "lowpass", delay: detonateAt });
        castShot(rock, detonateAt, detonateAt + this.tail, (shot) => {
          const { from, to } = shotEnds(shot);
          const u = clamp(shot.age / shot.detonateAt, 0, 1);
          const head = along(from, to, u);
          const tail = along(from, to, Math.max(0, u - 0.24));
          const alpha = fadeAfter(shot, 0.36);
          strokePath([tail, head], "#b9dcff", 5, alpha);
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.fillStyle = "#ffffff";
          ctx.beginPath();
          ctx.arc(head.x, head.y, 8, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });
      }
    },
    {
      name: "Staggered trio",
      blurb: "Three gold lines. The middle one is the detonation. The third arrives after the break.",
      prefer: 0.32,
      tail: 0.34,
      cast(rock, detonateAt) {
        [-0.1, 0, 0.11].forEach((offset, index) => {
          playTone({
            type: "triangle",
            freq: 640 + index * 90,
            dur: 0.1,
            gain: index === 1 ? 0.06 : 0.03,
            delay: Math.max(0, detonateAt + offset)
          });
        });
        castShot(rock, detonateAt, detonateAt + this.tail, (shot) => {
          const { from, to } = shotEnds(shot);
          const normal = beamNormal(from, to);
          [-8, 0, 8].forEach((offset, index) => {
            const when = shot.detonateAt + [-0.1, 0, 0.11][index];
            const local = shot.age - (when - 0.06);
            if (local < 0) {
              return;
            }
            const alpha = local < 0.06 ? local / 0.06 : clamp(1 - (shot.age - when) / 0.28, 0, 1);
            const shift = { x: normal.x * offset, y: normal.y * offset };
            strokePath([
              { x: from.x + shift.x, y: from.y + shift.y },
              { x: to.x + shift.x, y: to.y + shift.y }
            ], index === 1 ? "#fff6d2" : "#ffd15c", index === 1 ? 5 : 2.5, alpha);
          });
        });
      }
    },
    {
      name: "Lance",
      blurb: "A short thick slug travels the path and strikes at detonation. A thin afterimage stays.",
      prefer: 0.32,
      tail: 0.38,
      cast(rock, detonateAt) {
        playNoise({ dur: Math.max(0.08, detonateAt), gain: 0.06, freq: 240, freqTo: 700, filter: "bandpass" });
        playTone({ type: "sine", freq: 90, freqTo: 40, dur: 0.16, gain: 0.07, delay: detonateAt });
        castShot(rock, detonateAt, detonateAt + this.tail, (shot) => {
          const { from, to } = shotEnds(shot);
          const u = clamp(shot.age / shot.detonateAt, 0, 1);
          const head = along(from, to, u);
          const tail = along(from, to, Math.max(0, u - 0.16));
          const alpha = fadeAfter(shot, 0.38);
          if (shot.age >= shot.detonateAt) {
            strokePath([from, to], "rgba(230, 240, 255, 0.8)", 2, alpha * 0.7);
          }
          strokePath([tail, head], "#ffffff", 18, shot.age < shot.detonateAt ? 1 : alpha);
        });
      }
    }
  ];

  function drawPoly(context, points) {
    context.beginPath();
    points.forEach((point, index) => {
      if (index === 0) {
        context.moveTo(point.x, point.y);
      } else {
        context.lineTo(point.x, point.y);
      }
    });
    context.closePath();
  }

  function drawRockPath(context, rock) {
    context.beginPath();
    rock.points.forEach((point, index) => {
      const angle = point.a + rock.angle;
      const x = Math.cos(angle) * point.r;
      const y = Math.sin(angle) * point.r;
      if (index === 0) {
        context.moveTo(x, y);
      } else {
        context.lineTo(x, y);
      }
    });
    context.closePath();
  }

  const EFFECTS = [
    {
      name: "Crack and Split",
      blurb: "Seams flash, then the rock separates into chunks.",
      spend(t) {
        const pieces = count(2, 4, t);
        return t > 0.75
          ? `${pieces} chunks, then the largest piece splits again.`
          : `${pieces} chunks along a short crack.`;
      },
      fire(rock, t) {
        const seams = count(2, 5, t);
        const pieces = count(2, 4, t);
        addFx({
          life: 0.14,
          update(dt) { this.age += dt; },
          draw(context) {
            const alpha = 1 - this.age / this.life;
            context.save();
            context.translate(rock.x, rock.y);
            context.strokeStyle = `rgba(255, 223, 112, ${alpha})`;
            context.lineWidth = 2;
            for (let i = 0; i < seams; i += 1) {
              const angle = rock.angle + (i / seams) * Math.PI;
              context.beginPath();
              context.moveTo(0, 0);
              context.lineTo(Math.cos(angle) * rock.radius, Math.sin(angle) * rock.radius);
              context.stroke();
            }
            context.restore();
          }
        });
        schedule(0.14, () => {
          kill(rock);
          radialChunks(rock, pieces, lerp(80, 170, t), 0.95, "#6b7484", 30);
          playNoise({ dur: 0.16, gain: 0.18, freq: 420, filter: "highpass", fade: 0.8 });
          for (let i = 0; i < pieces; i += 1) {
            playTone({ type: "triangle", freq: 190 - i * 24, freqTo: 70, dur: 0.1, gain: 0.04, delay: 0.03 * i });
          }
          if (t > 0.75) {
            schedule(0.22, () => {
              radialChunks(rock, 3, 150, 0.7, "#8d96a3", 90);
              playNoise({ dur: 0.1, gain: 0.1, freq: 980, filter: "highpass" });
            });
          }
        });
      }
    },
    {
      name: "Shard Fan",
      blurb: "Sharp shards spray out and cool from white to gray.",
      spend(t) {
        return `${count(8, 18, t)} shards, white edges fading to rock.`;
      },
      fire(rock, t) {
        kill(rock);
        const amount = count(8, 18, t);
        for (let i = 0; i < amount; i += 1) {
          const angle = (i / amount) * Math.PI * 2 + rock.angle;
          const size = lerp(10, 16, (i % 5) / 4);
          pushChunk({
            x: rock.x,
            y: rock.y,
            vx: Math.cos(angle) * lerp(140, 280, t),
            vy: Math.sin(angle) * lerp(140, 280, t),
            life: lerp(0.45, 0.8, t),
            drag: 1.6,
            color: "#f4f7fb",
            cool: "#66717f",
            points: [
              { x: size, y: 0 },
              { x: -size * 0.45, y: size * 0.28 },
              { x: -size * 0.2, y: -size * 0.28 }
            ]
          });
        }
        playNoise({ dur: 0.18, gain: 0.16, freq: 1800, freqTo: 240, filter: "bandpass", q: 0.6 });
      }
    },
    {
      name: "Core Detonation",
      blurb: "A core flare and shock rings burn the body away from the inside.",
      spend(t) {
        const ringsOut = count(1, 3, t);
        return t < 0.34 ? `${ringsOut} amber ring.` : t < 0.8 ? `${ringsOut} white rings.` : `${ringsOut} blue-white rings, plus a late thin ring.`;
      },
      fire(rock, t) {
        const color = t < 0.34 ? "#ffb703" : t < 0.8 ? "#fff4cc" : "#d7ecff";
        const total = count(1, 3, t);
        addFx({
          life: lerp(0.28, 0.42, t),
          update(dt) {
            this.age += dt;
            rock.renderScale = lerp(1, 0.15, this.age / this.life);
            if (this.age >= this.life) {
              kill(rock);
            }
          },
          draw(context) {
            const alpha = 1 - this.age / this.life;
            context.save();
            context.translate(rock.x, rock.y);
            context.fillStyle = color;
            context.globalAlpha = alpha;
            context.beginPath();
            context.arc(0, 0, rock.radius * 0.35 * (1 + this.age * 2), 0, Math.PI * 2);
            context.fill();
            context.restore();
          }
        });
        for (let i = 0; i < total; i += 1) {
          pushRing({
            x: rock.x,
            y: rock.y,
            age: -i * 0.06,
            life: 0.45,
            radius: 8,
            grow: lerp(180, 280, t),
            width: i === total - 1 ? 2 : 5,
            color
          });
        }
        if (t > 0.75) {
          schedule(0.16, () => {
            pushRing({ x: rock.x, y: rock.y, life: 0.35, radius: 20, grow: 160, width: 1.5, color });
          });
        }
        playTone({ type: "sine", freq: 90, freqTo: 48, dur: 0.28, gain: 0.1 });
        playNoise({ dur: 0.35, gain: 0.1, freq: 300, freqTo: 1400, filter: "bandpass" });
      }
    },
    {
      name: "Geode Bloom",
      blurb: "The shell opens and crystals punch outward, then glitter.",
      spend(t) {
        if (t < 0.34) return "Small quartz crystals.";
        if (t < 0.8) return "Larger amethyst crystals.";
        return "Large gold crystals.";
      },
      fire(rock, t) {
        const crystal = t < 0.34 ? "#d5dde6" : t < 0.8 ? "#c084fc" : "#ffd166";
        kill(rock);
        radialChunks(rock, count(4, 7, t), lerp(50, 90, t), 0.7, "#66717f", 40);
        const spikes = count(5, 9, t);
        for (let i = 0; i < spikes; i += 1) {
          const angle = (i / spikes) * Math.PI * 2;
          const length = lerp(18, 34, t);
          pushChunk({
            x: rock.x,
            y: rock.y,
            vx: Math.cos(angle) * lerp(110, 210, t),
            vy: Math.sin(angle) * lerp(110, 210, t),
            life: 0.7,
            color: crystal,
            stroke: "rgba(255,255,255,0.7)",
            points: [
              { x: length, y: 0 },
              { x: 0, y: 6 },
              { x: -4, y: 0 },
              { x: 0, y: -6 }
            ]
          });
          playTone({ type: "sine", freq: 880 + i * 70, freqTo: 440, dur: 0.12, gain: 0.03, delay: 0.02 * i });
        }
        schedule(0.18, () => {
          for (let i = 0; i < count(8, 16, t); i += 1) {
            const angle = Math.random() * Math.PI * 2;
            pushSpark({
              x: rock.x,
              y: rock.y,
              vx: Math.cos(angle) * 80,
              vy: Math.sin(angle) * 80,
              life: 0.4,
              color: crystal,
              width: 1.5
            });
          }
        });
        playNoise({ dur: 0.14, gain: 0.12, freq: 500, filter: "bandpass" });
      }
    },
    {
      name: "Molten Shell",
      blurb: "Glowing seams, then plates and droplets that cool to crust.",
      spend(t) {
        return t > 0.75
          ? `${count(6, 12, t)} droplets, a few still bright as they leave.`
          : `${count(6, 12, t)} droplets cooling from yellow to black.`;
      },
      fire(rock, t) {
        rock.tint = "#ffb703";
        addFx({
          life: 0.12,
          update(dt) { this.age += dt; },
          draw(context) {
            context.save();
            context.translate(rock.x, rock.y);
            context.strokeStyle = `rgba(255, 180, 40, ${1 - this.age / this.life})`;
            context.lineWidth = 3;
            for (let i = 0; i < 4; i += 1) {
              const angle = i * 1.4 + rock.angle;
              context.beginPath();
              context.moveTo(Math.cos(angle) * 8, Math.sin(angle) * 8);
              context.lineTo(Math.cos(angle) * rock.radius, Math.sin(angle) * rock.radius);
              context.stroke();
            }
            context.restore();
          }
        });
        schedule(0.12, () => {
          kill(rock);
          radialChunks(rock, count(4, 6, t), 70, 0.8, "#5c534c", 120);
          const drops = count(6, 12, t);
          for (let i = 0; i < drops; i += 1) {
            const angle = (i / drops) * Math.PI * 2;
            pushSpark({
              x: rock.x,
              y: rock.y,
              vx: Math.cos(angle) * lerp(60, 160, t),
              vy: Math.sin(angle) * lerp(40, 120, t) - 30,
              gravity: 280,
              life: i < 3 && t > 0.75 ? 1.3 : 0.7,
              color: "#ffd166",
              coolTo: "#2b1d1a",
              width: lerp(3, 5, (i % 3) / 2)
            });
          }
          playNoise({ dur: 0.45, gain: 0.1, freq: 1200, freqTo: 180, filter: "bandpass", q: 0.4 });
          playTone({ type: "sine", freq: 140, freqTo: 60, dur: 0.4, gain: 0.05 });
        });
      }
    },
    {
      name: "Ice Calving",
      blurb: "A frost web, then plates drift apart into mist.",
      spend(t) {
        return t > 0.75
          ? `${count(4, 8, t)} plates, mist, and a snow sparkle.`
          : `${count(4, 8, t)} plates drifting into mist.`;
      },
      fire(rock, t) {
        rock.tint = "#e7f2f8";
        addFx({
          life: 0.1,
          update(dt) { this.age += dt; },
          draw(context) {
            context.save();
            context.translate(rock.x, rock.y);
            context.strokeStyle = `rgba(230, 246, 255, ${1 - this.age / this.life})`;
            context.lineWidth = 1.5;
            for (let i = 0; i < 6; i += 1) {
              const angle = i + rock.angle;
              context.beginPath();
              context.moveTo(0, 0);
              context.lineTo(Math.cos(angle) * rock.radius, Math.sin(angle) * rock.radius * 0.7);
              context.stroke();
            }
            context.restore();
          }
        });
        schedule(0.1, () => {
          kill(rock);
          const plates = count(4, 8, t);
          radialChunks(rock, plates, lerp(28, 70, t), 1.1, "#d5e4ee", 12);
          for (let i = 0; i < count(4, 8, t); i += 1) {
            pushDust({
              x: rock.x,
              y: rock.y,
              vx: (Math.random() - 0.5) * 24,
              vy: (Math.random() - 0.5) * 16,
              radius: 16,
              grow: lerp(30, 70, t),
              life: 0.8,
              color: "214, 232, 242"
            });
          }
          if (t > 0.75) {
            for (let i = 0; i < 14; i += 1) {
              const angle = Math.random() * Math.PI * 2;
              pushSpark({
                x: rock.x,
                y: rock.y,
                vx: Math.cos(angle) * 50,
                vy: Math.sin(angle) * 50,
                life: 0.45,
                color: "#ffffff",
                width: 1.4
              });
            }
          }
          playTone({ type: "triangle", freq: 1400, freqTo: 700, dur: 0.08, gain: 0.05 });
          playNoise({ dur: 0.4, gain: 0.06, freq: 2000, freqTo: 500, filter: "highpass" });
        });
      }
    },
    {
      name: "Glass Pop",
      blurb: "One crack frame, then a tight burst of sparkling dust.",
      spend(t) {
        return "A fast pop. The full problem only adds a denser web and a slightly longer dust.";
      },
      fire(rock, t) {
        addFx({
          life: 0.05,
          update(dt) { this.age += dt; },
          draw(context) {
            context.save();
            context.translate(rock.x, rock.y);
            context.strokeStyle = "#ffffff";
            context.lineWidth = 1;
            const lines = count(5, 9, t);
            for (let i = 0; i < lines; i += 1) {
              const angle = (i / lines) * Math.PI * 2;
              context.beginPath();
              context.moveTo(0, 0);
              context.lineTo(Math.cos(angle) * rock.radius, Math.sin(angle) * rock.radius);
              context.stroke();
            }
            context.restore();
          }
        });
        schedule(0.05, () => {
          kill(rock);
          pushRing({ x: rock.x, y: rock.y, life: 0.16, radius: rock.radius * 0.4, grow: lerp(80, 130, t), width: 2, color: "#ffffff" });
          for (let i = 0; i < count(16, 28, t); i += 1) {
            const angle = Math.random() * Math.PI * 2;
            const speed = 40 + Math.random() * 90;
            pushDust({
              x: rock.x,
              y: rock.y,
              vx: Math.cos(angle) * speed,
              vy: Math.sin(angle) * speed,
              radius: 2,
              grow: 8,
              life: lerp(0.18, 0.32, t),
              color: "255, 255, 255"
            });
          }
          playTone({ type: "square", freq: 1800, freqTo: 400, dur: 0.05, gain: 0.04 });
          playNoise({ dur: 0.08, gain: 0.12, freq: 2400, filter: "highpass" });
        });
      }
    },
    {
      name: "Onion Peel",
      blurb: "Shells strip off one by one. The core pops last.",
      spend(t) {
        const shells = count(2, 5, t);
        return `${shells} shells, then the core.`;
      },
      fire(rock, t) {
        const shells = count(2, 5, t);
        for (let i = 0; i < shells; i += 1) {
          schedule(i * 0.09, () => {
            rock.renderScale = 1 - (i + 1) / (shells + 0.4);
            pushRing({
              x: rock.x,
              y: rock.y,
              life: 0.28,
              radius: rock.radius * rock.renderScale,
              grow: 70,
              width: 4,
              color: i % 2 ? "#9aa6b5" : "#dfe7f0"
            });
            playTone({ type: "sine", freq: 360 + i * 90, dur: 0.1, gain: 0.045 });
          });
        }
        schedule(shells * 0.09, () => {
          kill(rock);
          for (let i = 0; i < 8; i += 1) {
            const angle = (i / 8) * Math.PI * 2;
            pushSpark({
              x: rock.x,
              y: rock.y,
              vx: Math.cos(angle) * 120,
              vy: Math.sin(angle) * 120,
              life: 0.25,
              color: "#ffffff",
              width: 2
            });
          }
          playTone({ type: "triangle", freq: 880, freqTo: 220, dur: 0.08, gain: 0.05 });
        });
      }
    },
    {
      name: "Laser Punch",
      blurb: "The rock deforms away from the gun, then rubble flies along the beam.",
      spend(t) {
        return `A cone about ${Math.round(lerp(35, 90, t))} degrees wide.`;
      },
      fire(rock, t) {
        const dir = shotDirection(rock);
        const deform = lerp(8, 18, t);
        rock.aimAngle = dir.angle;
        addFx({
          life: 0.1,
          update(dt) {
            this.age += dt;
            const u = this.age / this.life;
            rock.shiftX = dir.x * deform * u;
            rock.shiftY = dir.y * deform * u;
            rock.squash = lerp(1, lerp(0.82, 0.62, t), u);
            rock.flash = 1 - u;
          },
          draw() {}
        });
        schedule(0.1, () => {
          kill(rock);
          coneChunks(rock, count(6, 12, t), lerp(160, 260, t), lerp(0.55, 1.5, t), dir.angle, 0.8, 160);
          playNoise({ dur: 0.12, gain: 0.2, freq: 240, filter: "lowpass" });
        });
      }
    },
    {
      name: "Suck and Bloom",
      blurb: "The rock collapses inward, holds, then bursts past its old size.",
      spend(t) {
        return t > 0.75 ? "A deep collapse, a short hold, then a wide bloom." : "A shallow collapse and a smaller bloom.";
      },
      fire(rock, t) {
        const collapse = lerp(0.1, 0.18, t);
        const hold = lerp(0.03, 0.07, t);
        playTone({ type: "sine", freq: 520, freqTo: 90, dur: collapse, gain: 0.06 });
        playNoise({ dur: collapse, gain: 0.06, freq: 1600, freqTo: 200, filter: "lowpass" });
        addFx({
          life: collapse + hold,
          update(dt) {
            this.age += dt;
            const u = clamp(this.age / collapse, 0, 1);
            rock.renderScale = lerp(1, lerp(0.55, 0.28, t), easeOut(u));
          },
          draw() {}
        });
        schedule(collapse + hold, () => {
          const scale = rock.renderScale;
          rock.renderScale = 1;
          kill(rock);
          radialChunks(rock, count(8, 14, t), lerp(180, 320, t), 0.7, "#8ea0b5", 20);
          pushRing({ x: rock.x, y: rock.y, life: 0.28, radius: rock.radius * scale, grow: lerp(160, 280, t), width: 4, color: "#fff1c9" });
          playNoise({ dur: 0.16, gain: 0.16, freq: 500, freqTo: 120, filter: "lowpass" });
          playTone({ type: "triangle", freq: 220, freqTo: 80, dur: 0.16, gain: 0.07 });
        });
      }
    },
    {
      name: "Burning Equation",
      blurb: "The problem chars into embers, then the rock breaks.",
      spend(t, current) {
        return `${current.chars.length} embers lift off before the crumbs fall.`;
      },
      fire(rock, t) {
        const chars = problem().chars;
        rock.showText = false;
        chars.forEach((char, index) => {
          schedule(index * 0.07, () => {
            pushGlyph({
              text: char,
              x: rock.x + (index - (chars.length - 1) / 2) * 16,
              y: rock.y + 6,
              vx: (index - (chars.length - 1) / 2) * 18,
              vy: -70 - index * 8,
              gravity: -20,
              life: lerp(0.45, 0.85, t),
              color: "#ffb703",
              trail: true,
              size: 22
            });
            playNoise({ dur: 0.05, gain: 0.04, freq: 1800, filter: "highpass" });
          });
        });
        schedule(chars.length * 0.07 + 0.05, () => {
          kill(rock);
          radialChunks(rock, 6, 100, 0.7, "#6a5a52", 180);
          playNoise({ dur: 0.16, gain: 0.14, freq: 360, filter: "bandpass" });
        });
      }
    },
    {
      name: "Answer Brand",
      blurb: "The correct answer stamps through the rock and splits it.",
      spend(t, current) {
        return t > 0.75
          ? `${current.answer} stamps large, then pulses a second time.`
          : `${current.answer} stamps through the rock.`;
      },
      fire(rock, t) {
        const answer = problem().answer;
        rock.overlay = answer;
        const pitch = lerp(420, 980, clamp(Number(answer) / 96, 0, 1));
        addFx({
          life: 0.2,
          update(dt) {
            this.age += dt;
            rock.overlayScale = lerp(0.4, lerp(1.1, 2, t), easeOut(this.age / this.life));
            rock.flash = 0.4 + 0.6 * (this.age / this.life);
          },
          draw(context) {
            context.save();
            context.translate(rock.x, rock.y);
            context.strokeStyle = `rgba(255, 223, 112, ${this.age / this.life})`;
            context.lineWidth = 2;
            const lines = count(4, 8, t);
            for (let i = 0; i < lines; i += 1) {
              const angle = (i / lines) * Math.PI * 2;
              context.beginPath();
              context.moveTo(Math.cos(angle) * 18, Math.sin(angle) * 18);
              context.lineTo(Math.cos(angle) * rock.radius, Math.sin(angle) * rock.radius);
              context.stroke();
            }
            context.restore();
          }
        });
        schedule(0.08, () => playTone({ type: "square", freq: pitch, freqTo: pitch * 0.5, dur: 0.12, gain: 0.05 }));
        schedule(0.2, () => {
          const overlay = rock.overlay;
          kill(rock);
          radialChunks(rock, count(4, 7, t), 130, 0.75, "#6d7686", 40);
          pushGlyph({ text: overlay, x: rock.x, y: rock.y, life: 0.28, size: 28 * lerp(1, 1.6, t), color: "#fff6d0" });
          playNoise({ dur: 0.14, gain: 0.14, freq: 700, filter: "bandpass" });
          if (t > 0.75) {
            schedule(0.12, () => {
              pushRing({ x: rock.x, y: rock.y, life: 0.25, radius: 10, grow: 150, width: 2, color: "#ffdf70" });
              pushGlyph({ text: answer, x: rock.x, y: rock.y - 10, vy: -40, life: 0.35, size: 22, color: "#ffffff" });
            });
          }
        });
      }
    },
    {
      name: "Stress Wave",
      blurb: "The kill throws a ring that makes the other rocks flinch.",
      spend(t) {
        return t > 0.75 ? "The ring reaches both neighbors." : "The ring reaches the nearer neighbor.";
      },
      fire(rock, t) {
        kill(rock);
        radialChunks(rock, 8, 150, 0.55, "#7d8794", 20);
        const reach = lerp(150, 340, t);
        pushRing({ x: rock.x, y: rock.y, life: 0.45, radius: 12, grow: reach / 0.45, width: 2, color: "rgba(180, 210, 255, 0.9)" });
        playNoise({ dur: 0.12, gain: 0.12, freq: 900, filter: "highpass" });
        addFx({
          life: 0.45,
          reach,
          touched: new Set(),
          update(dt) {
            this.age += dt;
            const radius = 12 + (this.reach) * (this.age / this.life);
            rocks.forEach((other) => {
              if (!other.alive || other === rock || this.touched.has(other)) {
                return;
              }
              const distance = Math.hypot(other.x - rock.x, other.y - rock.y);
              if (distance < radius + other.radius) {
                this.touched.add(other);
                const angle = Math.atan2(other.y - rock.y, other.x - rock.x);
                other.kickX = Math.cos(angle) * 140;
                other.kickY = Math.sin(angle) * 90;
                other.crackFlash = 0.22;
                playTone({ type: "triangle", freq: 660, freqTo: 330, dur: 0.06, gain: 0.03 });
              }
            });
          },
          draw() {}
        });
      }
    },
    {
      name: "Digit Debris",
      blurb: "The rock shatters into the characters of the problem.",
      spend(t, current) {
        return t > 0.75
          ? `${current.chars.join(" ")} tumble with trails, then the answer flashes.`
          : `${current.chars.join(" ")} tumble and fade.`;
      },
      fire(rock, t) {
        kill(rock);
        const chars = problem().chars;
        chars.forEach((char, index) => {
          const angle = (index / chars.length) * Math.PI * 2 - Math.PI / 2;
          pushGlyph({
            text: char,
            x: rock.x,
            y: rock.y,
            vx: Math.cos(angle) * lerp(70, 130, t),
            vy: Math.sin(angle) * lerp(70, 130, t),
            gravity: 80,
            life: lerp(0.5, 1, t),
            size: 28,
            color: "#ffffff",
            trail: t > 0.45
          });
          playTone({ type: "square", freq: 500 + index * 90, dur: 0.05, gain: 0.03, delay: index * 0.02 });
        });
        playNoise({ dur: 0.1, gain: 0.1, freq: 800, filter: "bandpass" });
        if (t > 0.75) {
          schedule(0.28, () => {
            pushGlyph({
              text: problem().answer,
              x: rock.x,
              y: rock.y,
              life: 0.32,
              size: 34,
              color: "#ffdf70"
            });
          });
        }
      }
    },
    {
      name: "Heavy Crumbs",
      blurb: "A few heavy chunks arc, bounce, and can break again.",
      spend(t) {
        return t > 0.75
          ? `${count(3, 6, t)} chunks. They shatter on the bounce.`
          : `${count(3, 6, t)} chunks. One bounce, then they settle.`;
      },
      fire(rock, t) {
        kill(rock);
        const amount = count(3, 6, t);
        for (let i = 0; i < amount; i += 1) {
          const angle = -Math.PI * 0.85 + (i / Math.max(1, amount - 1)) * Math.PI * 0.7;
          const size = rock.radius * lerp(0.45, 0.7, (i % 3) / 2);
          pushChunk({
            x: rock.x,
            y: rock.y,
            vx: Math.cos(angle) * lerp(70, 140, t),
            vy: Math.sin(angle) * lerp(160, 240, t),
            gravity: 620,
            bounce: true,
            shatter: t > 0.75,
            life: 1.6,
            color: "#66707e",
            points: rockPoints(size, rock.seed + i * 5, 7).map((point) => ({
              x: Math.cos(point.a) * point.r,
              y: Math.sin(point.a) * point.r
            }))
          });
        }
        playTone({ type: "sine", freq: 110, freqTo: 50, dur: 0.16, gain: 0.08 });
        playNoise({ dur: 0.12, gain: 0.12, freq: 180, filter: "lowpass" });
      }
    },
    {
      name: "Flash and Dust",
      blurb: "A one-frame flash and a soft puff. The board stays readable.",
      spend(t) {
        return "A brighter flash and a slightly wider puff. It stays clear of the other rocks.";
      },
      fire(rock, t) {
        kill(rock);
        addFx({
          life: 0.06,
          update(dt) { this.age += dt; },
          draw(context) {
            context.save();
            context.globalAlpha = 1 - this.age / this.life;
            context.fillStyle = "#ffffff";
            context.beginPath();
            context.arc(rock.x, rock.y, rock.radius * lerp(0.7, 1, t), 0, Math.PI * 2);
            context.fill();
            context.restore();
          }
        });
        for (let i = 0; i < 5; i += 1) {
          pushDust({
            x: rock.x + (i - 2) * 6,
            y: rock.y,
            vx: (i - 2) * 8,
            vy: 18,
            radius: 18,
            grow: lerp(36, 58, t),
            life: 0.55,
            color: "190, 198, 210"
          });
        }
        playTone({ type: "triangle", freq: 900, freqTo: 300, dur: 0.05, gain: 0.03 });
        playNoise({ dur: 0.18, gain: 0.06, freq: 400, filter: "lowpass" });
      }
    },
    {
      name: "Two-Stage Spall",
      blurb: "Chips fly while the problem is still visible, then the body breaks.",
      spend(t) {
        return t > 0.75 ? "Chips, then the body, then a late crumb aftershock." : "Chips, a short gap, then the body.";
      },
      fire(rock, t) {
        for (let i = 0; i < count(6, 10, t); i += 1) {
          const angle = Math.random() * Math.PI * 2;
          pushSpark({
            x: rock.x + Math.cos(angle) * rock.radius * 0.8,
            y: rock.y + Math.sin(angle) * rock.radius * 0.8,
            vx: Math.cos(angle) * 180,
            vy: Math.sin(angle) * 180,
            life: 0.28,
            color: "#d5dbe3",
            width: 2
          });
        }
        rock.flash = 1;
        playNoise({ dur: 0.08, gain: 0.08, freq: 2000, filter: "highpass" });
        addFx({
          life: 0.16,
          update(dt) {
            this.age += dt;
            rock.flash = 0.4 + 0.6 * Math.abs(Math.sin(this.age * 40));
          },
          draw() {}
        });
        schedule(0.16, () => {
          kill(rock);
          radialChunks(rock, count(4, 7, t), 110, 0.8, "#6d7686", 140);
          playNoise({ dur: 0.14, gain: 0.16, freq: 480, filter: "bandpass" });
        });
        if (t > 0.75) {
          schedule(0.34, () => {
            for (let i = 0; i < 10; i += 1) {
              const angle = Math.random() * Math.PI * 2;
              pushDust({
                x: rock.x,
                y: rock.y + 10,
                vx: Math.cos(angle) * 50,
                vy: Math.sin(angle) * 40 + 20,
                radius: 3,
                grow: 6,
                life: 0.4,
                color: "170, 176, 186"
              });
            }
            playNoise({ dur: 0.08, gain: 0.05, freq: 1200, filter: "highpass" });
          });
        }
      }
    },
    {
      name: "Spark Spectrum",
      blurb: "The rock goes white-hot. Harder problems add rarer spark colors.",
      spend(t) {
        if (t < 0.34) return "Orange sparks.";
        if (t < 0.8) return "Orange and white sparks.";
        return "Orange, white, copper green, and gold.";
      },
      fire(rock, t) {
        const colors = ["#ff8c42"];
        if (t >= 0.34) colors.push("#fff7e8");
        if (t >= 0.8) colors.push("#7dffb3", "#ffd166");
        addFx({
          life: 0.18,
          update(dt) {
            this.age += dt;
            rock.renderScale = lerp(1, 0.2, this.age / this.life);
            rock.tint = "#fff4d2";
            if (this.age >= this.life) {
              kill(rock);
            }
          },
          draw() {}
        });
        colors.forEach((color, index) => {
          const amount = count(6, 10, t);
          for (let i = 0; i < amount; i += 1) {
            const angle = Math.random() * Math.PI * 2;
            const speed = 80 + Math.random() * 160;
            pushSpark({
              x: rock.x,
              y: rock.y,
              vx: Math.cos(angle) * speed,
              vy: Math.sin(angle) * speed,
              life: 0.35 + index * 0.05,
              color,
              width: index === 0 ? 2 : 1.6
            });
          }
        });
        playNoise({ dur: 0.2, gain: 0.1, freq: 1600, filter: "highpass" });
        playTone({ type: "triangle", freq: 740, freqTo: 240, dur: 0.12, gain: 0.04 });
        if (t > 0.75) {
          playTone({ type: "sine", freq: 1320, freqTo: 660, dur: 0.14, gain: 0.03, delay: 0.05 });
        }
      }
    },
    {
      name: "Bore and Unzip",
      blurb: "The laser bites a hole, then the rock tears in two.",
      spend(t) {
        return t > 0.75 ? "A long bright bore, then a hard tear." : "A short bore, then the two halves spin apart.";
      },
      fire(rock, t) {
        const dir = shotDirection(rock);
        const duration = lerp(0.14, 0.28, t);
        playTone({ type: "sawtooth", freq: 180, freqTo: 640, dur: duration, gain: 0.03 });
        addFx({
          life: duration,
          update(dt) {
            this.age += dt;
            rock.hole = lerp(2, rock.radius * lerp(0.35, 0.7, t), this.age / this.life);
            rock.flash = 0.5;
          },
          draw() {}
        });
        schedule(duration, () => {
          kill(rock);
          const side = dir.angle + Math.PI / 2;
          for (let i = -1; i <= 1; i += 2) {
            pushChunk({
              x: rock.x,
              y: rock.y,
              vx: Math.cos(side) * i * lerp(80, 160, t) + dir.x * 40,
              vy: Math.sin(side) * i * lerp(80, 160, t) + dir.y * 40,
              spin: i * lerp(2, 5, t),
              life: 0.8,
              gravity: 80,
              color: "#66717f",
              points: rock.points
                .filter((_, index) => (i < 0 ? index < rock.points.length / 2 : index >= rock.points.length / 2 - 1))
                .map((point) => {
                  const angle = point.a + rock.angle;
                  return { x: Math.cos(angle) * point.r, y: Math.sin(angle) * point.r };
                })
            });
          }
          pushSpark({
            x: rock.x - dir.x * rock.radius * 0.3,
            y: rock.y - dir.y * rock.radius * 0.3,
            vx: dir.x * 20,
            vy: dir.y * 20,
            life: 0.25,
            color: "#fff6d0",
            width: 6
          });
          playNoise({ dur: 0.16, gain: 0.16, freq: 900, freqTo: 180, filter: "bandpass" });
        });
      }
    },
    {
      name: "Medal Burst",
      blurb: "Pieces freeze in a ring, then fall. A harder problem holds a second ring.",
      spend(t) {
        const ringsOut = t > 0.75 ? 2 : 1;
        return `${ringsOut} ring${ringsOut === 1 ? "" : "s"}, held just long enough to read.`;
      },
      fire(rock, t) {
        kill(rock);
        const ringCount = t > 0.75 ? 2 : 1;
        const perRing = count(8, 12, t);
        const launch = 0.12;
        const hold = lerp(0.08, 0.2, t);
        for (let ringIndex = 0; ringIndex < ringCount; ringIndex += 1) {
          const radius = rock.radius + 28 + ringIndex * 26;
          for (let i = 0; i < perRing; i += 1) {
            const angle = (i / perRing) * Math.PI * 2 + ringIndex * 0.2;
            const size = 7 - ringIndex;
            pushChunk({
              mode: "medal",
              x: rock.x,
              y: rock.y,
              originX: rock.x,
              originY: rock.y,
              aimX: rock.x + Math.cos(angle) * radius,
              aimY: rock.y + Math.sin(angle) * radius,
              launch,
              hold,
              released: false,
              life: launch + hold + 0.7,
              color: ringIndex ? "#ffdf70" : "#d5deea",
              points: [
                { x: size, y: 0 },
                { x: 0, y: size * 0.6 },
                { x: -size, y: 0 },
                { x: 0, y: -size * 0.6 }
              ]
            });
          }
        }
        schedule(launch, () => {
          const notes = t > 0.75 ? [523, 659, 784] : [523, 659];
          notes.forEach((freq) => playTone({ type: "triangle", freq, dur: 0.18, gain: 0.04 }));
        });
        schedule(launch + hold, () => {
          playTone({ type: "sine", freq: 880, freqTo: 220, dur: 0.08, gain: 0.03 });
        });
      }
    }
  ];

  function updateChunks(dt) {
    chunks.forEach((chunk) => {
      chunk.age += dt;
      if (chunk.mode === "medal") {
        if (chunk.age < chunk.launch) {
          const u = easeOut(chunk.age / chunk.launch);
          chunk.x = lerp(chunk.originX, chunk.aimX, u);
          chunk.y = lerp(chunk.originY, chunk.aimY, u);
        } else if (chunk.age < chunk.launch + chunk.hold) {
          chunk.x = chunk.aimX;
          chunk.y = chunk.aimY;
        } else if (!chunk.released) {
          chunk.released = true;
          chunk.vx = (chunk.x - chunk.originX) * 0.35;
          chunk.vy = 30;
        } else {
          chunk.vy += 240 * dt;
          chunk.x += chunk.vx * dt;
          chunk.y += chunk.vy * dt;
          chunk.angle += dt;
        }
      } else {
        chunk.vy += chunk.gravity * dt;
        const drag = Math.exp(-(chunk.drag || 0) * dt);
        chunk.vx *= drag;
        chunk.vy *= drag;
        chunk.x += chunk.vx * dt;
        chunk.y += chunk.vy * dt;
        chunk.angle += chunk.spin * dt;
        if (chunk.bounce && !chunk.bounced && chunk.y >= groundY()) {
          chunk.y = groundY();
          chunk.vy *= -0.42;
          chunk.vx *= 0.65;
          chunk.bounced = true;
          playTone({ type: "sine", freq: 80, freqTo: 48, dur: 0.08, gain: 0.04 });
          if (chunk.shatter) {
            chunk.dead = true;
            for (let i = 0; i < 3; i += 1) {
              pushChunk({
                x: chunk.x,
                y: chunk.y,
                vx: chunk.vx + (i - 1) * 50,
                vy: -80 - i * 20,
                gravity: 520,
                life: 0.6,
                color: "#8b93a0",
                points: rockPoints(8, i + 3, 5).map((point) => ({
                  x: Math.cos(point.a) * point.r,
                  y: Math.sin(point.a) * point.r
                }))
              });
            }
          }
        }
      }
      if (chunk.age >= chunk.life) {
        chunk.dead = true;
      }
    });
  }

  function updateSimple(list, dt, extra) {
    list.forEach((item) => {
      item.age += dt;
      if (extra) {
        extra(item, dt);
      }
      if (item.age >= item.life) {
        item.dead = true;
      }
    });
  }

  function updateRocks(dt) {
    rocks.forEach((rock) => {
      if (!rock.alive) {
        rock.deadFor += dt;
        return;
      }
      rock.angle += rock.spin * dt;
      rock.vx += Math.sin(performance.now() / 1000 * 0.8 + rock.phase) * 12 * dt;
      rock.vx = clamp(rock.vx, -32, 32);
      if (rock.x < 54) {
        rock.vx += 40 * dt;
      }
      if (rock.x > canvas.width - 54) {
        rock.vx -= 40 * dt;
      }
      rock.x += (rock.vx + rock.kickX) * dt;
      rock.y += (rock.vy + rock.kickY) * dt;
      rock.kickX *= Math.exp(-3 * dt);
      rock.kickY *= Math.exp(-3 * dt);
      rock.crackFlash = Math.max(0, rock.crackFlash - dt);
      const ground = canvas.height - 16;
      if (rock.y > ground - rock.radius * 0.2) {
        if (!rock.breaking) {
          collapseAt(rock.x);
        }
        rock.alive = false;
        rock.deadFor = 0;
        return;
      }
      if (rock.y - rock.radius > canvas.height) {
        rock.alive = false;
        rock.deadFor = 0;
      }
    });
    rocks = rocks.filter((rock) => rock.alive || rock.deadFor < 1.8);
    let guard = 0;
    while (rocks.filter((rock) => rock.alive).length < 3 && guard < 4) {
      guard += 1;
      const seed = nextSeed();
      rocks.push(spawnRock(70 + Math.random() * Math.max(40, canvas.width - 140), -40 - Math.random() * 180, seed));
    }
    const tracked = pickTarget();
    rocks.forEach((rock) => {
      if (!rock.alive || rock.breaking) {
        return;
      }
      rock.text = rock === tracked ? problem().text : rock.filler;
    });
  }

  function updateShots(dt) {
    rocks.forEach((rock) => {
      rock.stressU = 0;
    });
    shots.forEach((shot) => {
      shot.age += dt;
      if (shot.age < shot.detonateAt && shot.rock && shot.rock.alive) {
        const origin = muzzle();
        shot.fromX = origin.x;
        shot.fromY = origin.y;
        shot.holdX = shot.rock.x + (shot.rock.shiftX || 0);
        shot.holdY = shot.rock.y + (shot.rock.shiftY || 0);
        const amount = clamp(shot.age / shot.detonateAt, 0, 1);
        shot.rock.stressU = amount;
        shot.rock.stressKind = stressIndex;
        if (STRESSES[stressIndex] && STRESSES[stressIndex].whirl) {
          shot.rock.angle += (2 + amount * 9) * dt;
        }
      } else if (!shot.frozenFrom) {
        shot.frozenFrom = { x: shot.fromX, y: shot.fromY };
      }
      if (shot.age >= shot.life) {
        shot.dead = true;
      }
    });
  }

  function sweep(list) {
    for (let i = list.length - 1; i >= 0; i -= 1) {
      if (list[i].dead) {
        list.splice(i, 1);
      }
    }
  }

  function mixHex(from, to, amount) {
    const parse = (hex) => [1, 3, 5].map((index) => parseInt(hex.slice(index, index + 2), 16));
    const left = parse(from);
    const right = parse(to);
    const mixed = left.map((channel, index) => Math.round(lerp(channel, right[index], amount)));
    return `rgb(${mixed[0]}, ${mixed[1]}, ${mixed[2]})`;
  }

  const STRESSES = [
    {
      name: "Rattle",
      blurb: "The rock shakes harder as the beam closes in.",
      pose(rock, u, time) {
        return {
          x: Math.sin(time * 68) * 6 * u,
          y: Math.cos(time * 81) * 4 * u
        };
      }
    },
    {
      name: "Heat wash",
      blurb: "The rock heats from its own gray through orange toward white.",
      pose(rock, u) {
        const hot = mixHex(rock.body || "#5d6777", "#ff6a1a", Math.min(1, u * 1.25));
        return {
          fill: u > 0.62 ? mixHex("#ff6a1a", "#fff3c4", (u - 0.62) / 0.38) : hot
        };
      }
    },
    {
      name: "Heartbeat",
      blurb: "The rock throbs, faster as detonation gets close.",
      pose(rock, u, time) {
        return { scale: 1 + Math.sin(time * lerp(8, 26, u)) * 0.07 * u };
      }
    },
    {
      name: "Hot seams",
      blurb: "Glowing cracks grow inside the rock. They stay inside the shape.",
      pose(rock, u) {
        return { seams: u };
      }
    },
    {
      name: "Whirl",
      whirl: true,
      blurb: "The rock spins up while the beam is on the way.",
      pose() {
        return {};
      }
    },
    {
      name: "Impact blush",
      blurb: "A hot spot grows on the face toward the gun.",
      pose(rock, u) {
        return { blush: u };
      }
    },
    {
      name: "Shivering numbers",
      blurb: "The problem text jitters and warms. The rock stays put.",
      pose(rock, u, time) {
        return {
          textX: Math.sin(time * 75) * 4 * u,
          textY: Math.cos(time * 63) * 3 * u,
          textColor: mixHex("#ffffff", "#ffb15a", u)
        };
      }
    },
    {
      name: "Ember flecks",
      blurb: "Small embers show on the surface and multiply as it heats.",
      pose(rock, u) {
        return { flecks: u };
      }
    },
    {
      name: "Compress",
      blurb: "The rock flattens along the beam, as if the shot has weight.",
      pose(rock, u) {
        return { squash: lerp(1, 0.68, u) };
      }
    },
    {
      name: "Strobe",
      blurb: "The rock flashes between stone and hot, quicker near the end.",
      pose(rock, u, time) {
        const blink = Math.sin(time * lerp(12, 40, u)) > 0;
        return { fill: blink ? "#ffb15a" : (rock.body || "#5d6777") };
      }
    }
  ];

  function drawBuildingShape(b, x, y, w, h, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha == null ? 1 : alpha;
    ctx.translate(x, y);
    ctx.fillStyle = b.body;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = b.roof;
    ctx.fillRect(-2, -5, w + 4, 7);
    b.windows.forEach((pane) => {
      ctx.fillStyle = pane.lit ? "#ffe3a3" : "#101a2a";
      const py = pane.y * (h / b.h);
      const ph = Math.max(2, pane.h * (h / b.h));
      ctx.fillRect(pane.x, py, pane.w, ph);
    });
    if (b.antenna && h > 24) {
      ctx.fillStyle = "#c5d4ea";
      ctx.fillRect(w / 2 - 1, -16, 2, 14);
      ctx.beginPath();
      ctx.arc(w / 2, -16, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawBuilding(b) {
    drawBuildingShape(b, b.x, b.y, b.w, b.h, 1);
  }

  function makeSkyline() {
    ruins.length = 0;
    const ground = canvas.height - 14;
    const gap = 78;
    const mid = canvas.width / 2;
    const specs = [
      [46, 84, 0],
      [34, 124, 1],
      [54, 66, 2],
      [30, 98, 0],
      [42, 112, 1],
      [50, 74, 2],
      [32, 136, 1],
      [48, 58, 0]
    ];
    const place = (group, x0, x1, salt) => {
      const totalW = group.reduce((sum, spec) => sum + spec[0], 0);
      const spacing = Math.max(6, (x1 - x0 - totalW) / (group.length + 1));
      let x = x0 + spacing;
      return group.map((spec, index) => {
        const building = createBuilding(x, ground, spec[0], spec[1], spec[2], salt + index);
        x += spec[0] + spacing;
        return building;
      });
    };
    buildings = [
      ...place(specs.slice(0, 4), 12, mid - gap, 1),
      ...place(specs.slice(4), mid + gap, canvas.width - 12, 20)
    ];
  }

  function createBuilding(x, ground, w, h, style, salt) {
    const windows = [];
    const cols = Math.max(2, Math.floor(w / 14));
    const rows = Math.max(2, Math.floor((h - 16) / 16));
    for (let row = 0; row < rows; row += 1) {
      for (let col = 0; col < cols; col += 1) {
        windows.push({
          x: 6 + col * ((w - 10) / cols),
          y: 12 + row * ((h - 18) / rows),
          w: Math.max(3, (w - 10) / cols - 5),
          h: 6,
          lit: (salt + row * 3 + col) % 4 !== 0
        });
      }
    }
    return {
      x,
      y: ground - h,
      w,
      h,
      style,
      body: ["#243656", "#1c304f", "#2a4064", "#314868"][style % 4],
      roof: ["#8ea2c4", "#d7c4a3", "#9eb0c8", "#c9b59a"][style % 4],
      antenna: h > 108,
      windows,
      alive: true
    };
  }

  function dustAt(x, y, color, count) {
    for (let i = 0; i < count; i += 1) {
      pushDust({
        x: x + (Math.random() - 0.5) * 20,
        y,
        vx: (Math.random() - 0.5) * 40,
        vy: -10 - Math.random() * 30,
        radius: 8,
        grow: 18,
        life: 0.55,
        color
      });
    }
  }

  const COLLAPSES = [
    {
      name: "Pancake",
      blurb: "The building slams flat. A thud, then a crunch.",
      life: 0.75,
      sound() {
        playTone({ type: "sine", freq: 90, freqTo: 36, dur: 0.18, gain: 0.1 });
        playNoise({ dur: 0.28, gain: 0.12, freq: 240, filter: "lowpass", delay: 0.06 });
      },
      draw(ruin) {
        const u = easeOut(clamp(ruin.age / 0.42, 0, 1));
        const h = lerp(ruin.b.h, 7, u);
        const y = ruin.b.y + ruin.b.h - h;
        drawBuildingShape(ruin.b, ruin.b.x, y, ruin.b.w, h, 1);
        if (ruin.age > 0.2) {
          ctx.fillStyle = `rgba(180, 176, 168, ${0.35 * (1 - clamp((ruin.age - 0.2) / 0.5, 0, 1))})`;
          ctx.beginPath();
          ctx.ellipse(ruin.b.x + ruin.b.w / 2, ruin.b.y + ruin.b.h, ruin.b.w * (0.6 + u), 8, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    },
    {
      name: "Topple",
      blurb: "It tips off its base and crashes on its side.",
      life: 1,
      sound() {
        playTone({ type: "sawtooth", freq: 220, freqTo: 480, dur: 0.22, gain: 0.03 });
        playTone({ type: "sine", freq: 70, freqTo: 34, dur: 0.28, gain: 0.1, delay: 0.38 });
        playNoise({ dur: 0.35, gain: 0.14, freq: 180, filter: "lowpass", delay: 0.36 });
      },
      draw(ruin) {
        const u = easeOut(clamp(ruin.age / 0.62, 0, 1));
        ctx.save();
        ctx.translate(ruin.b.x + (ruin.dir > 0 ? ruin.b.w : 0), ruin.b.y + ruin.b.h);
        ctx.rotate(ruin.dir * u * (Math.PI / 2));
        ctx.translate(ruin.dir > 0 ? -ruin.b.w : 0, -ruin.b.h);
        drawBuildingShape(ruin.b, 0, 0, ruin.b.w, ruin.b.h, 1);
        ctx.restore();
      }
    },
    {
      name: "Implode",
      blurb: "The windows blow, then the shell drops into dust.",
      life: 0.85,
      sound() {
        playNoise({ dur: 0.12, gain: 0.14, freq: 1800, filter: "highpass" });
        playTone({ type: "sine", freq: 60, freqTo: 30, dur: 0.4, gain: 0.09, delay: 0.1 });
        playNoise({ dur: 0.45, gain: 0.1, freq: 300, filter: "lowpass", delay: 0.12 });
      },
      draw(ruin) {
        const flash = clamp(1 - ruin.age / 0.12, 0, 1);
        const u = easeOut(clamp((ruin.age - 0.1) / 0.4, 0, 1));
        const h = lerp(ruin.b.h, 8, Math.max(0, u));
        const y = ruin.b.y + ruin.b.h - h;
        drawBuildingShape(ruin.b, ruin.b.x, y, ruin.b.w, h, 1);
        if (flash > 0) {
          ctx.fillStyle = `rgba(255, 244, 210, ${flash * 0.7})`;
          ctx.fillRect(ruin.b.x, ruin.b.y, ruin.b.w, ruin.b.h);
        }
      }
    },
    {
      name: "Shear",
      blurb: "Floors slide apart like cards, then drop.",
      life: 0.95,
      sound() {
        for (let i = 0; i < 4; i += 1) {
          playTone({ type: "square", freq: 210 - i * 28, dur: 0.05, gain: 0.035, delay: i * 0.07 });
        }
        playNoise({ dur: 0.4, gain: 0.09, freq: 500, filter: "lowpass", delay: 0.22 });
      },
      draw(ruin) {
        const floors = 4;
        const floorH = ruin.b.h / floors;
        for (let i = 0; i < floors; i += 1) {
          const delay = i * 0.05;
          const u = easeOut(clamp((ruin.age - delay) / 0.45, 0, 1));
          const slide = (i % 2 === 0 ? -1 : 1) * 46 * u;
          const drop = u * u * 36;
          ctx.fillStyle = ruin.b.body;
          ctx.fillRect(ruin.b.x + slide, ruin.b.y + i * floorH + drop, ruin.b.w, floorH - 2);
        }
      }
    },
    {
      name: "Crumble",
      blurb: "Bricks peel from the top down, then the pile settles.",
      life: 1.15,
      bits(building) {
        const bits = [];
        const rows = 6;
        const cols = 3;
        for (let row = 0; row < rows; row += 1) {
          for (let col = 0; col < cols; col += 1) {
            bits.push({
              x: building.x + col * (building.w / cols),
              y: building.y + row * (building.h / rows),
              w: building.w / cols - 2,
              h: building.h / rows - 2,
              vx: (col - 1) * 30,
              vy: 0,
              delay: (rows - row) * 0.06
            });
          }
        }
        return bits;
      },
      sound() {
        for (let i = 0; i < 6; i += 1) {
          playTone({ type: "triangle", freq: 520 - i * 40, dur: 0.04, gain: 0.03, delay: i * 0.06 });
        }
        playNoise({ dur: 0.5, gain: 0.1, freq: 700, freqTo: 180, filter: "lowpass", delay: 0.28 });
      },
      draw(ruin) {
        ruin.bits.forEach((bit) => {
          if (ruin.age < bit.delay) {
            ctx.fillStyle = ruin.b.body;
            ctx.fillRect(bit.x, bit.y, bit.w, bit.h);
            return;
          }
          ctx.fillStyle = ruin.b.body;
          ctx.fillRect(bit.x, bit.y, bit.w, bit.h);
        });
      },
      step(ruin, dt) {
        const ground = canvas.height - 16;
        ruin.bits.forEach((bit) => {
          if (ruin.age < bit.delay) {
            return;
          }
          bit.vy += 900 * dt;
          bit.x += bit.vx * dt;
          bit.y += bit.vy * dt;
          if (bit.y + bit.h > ground) {
            bit.y = ground - bit.h;
            bit.vy *= -0.2;
            bit.vx *= 0.6;
          }
        });
      }
    },
    {
      name: "Dome blast",
      blurb: "The block bursts upward and outward.",
      life: 0.9,
      bits(building) {
        const bits = [];
        const cols = 3;
        const rows = 3;
        for (let row = 0; row < rows; row += 1) {
          for (let col = 0; col < cols; col += 1) {
            bits.push({
              x: building.x + col * (building.w / cols),
              y: building.y + row * (building.h / rows),
              w: building.w / cols - 2,
              h: building.h / rows - 2,
              vx: (col - 1) * 110,
              vy: -200 - (rows - row) * 24
            });
          }
        }
        return bits;
      },
      sound() {
        playNoise({ dur: 0.22, gain: 0.16, freq: 180, filter: "lowpass" });
        playTone({ type: "sine", freq: 150, freqTo: 46, dur: 0.24, gain: 0.08 });
      },
      draw(ruin) {
        ruin.bits.forEach((bit) => {
          ctx.fillStyle = ruin.b.body;
          ctx.fillRect(bit.x, bit.y, bit.w, bit.h);
        });
      },
      step(ruin, dt) {
        ruin.bits.forEach((bit) => {
          bit.vy += 560 * dt;
          bit.x += bit.vx * dt;
          bit.y += bit.vy * dt;
        });
      }
    },
    {
      name: "Melt",
      blurb: "The tower slumps and drips.",
      life: 0.9,
      sound() {
        playTone({ type: "sine", freq: 180, freqTo: 50, dur: 0.55, gain: 0.05 });
        playNoise({ dur: 0.5, gain: 0.07, freq: 400, freqTo: 120, filter: "lowpass" });
      },
      draw(ruin) {
        const u = easeOut(clamp(ruin.age / 0.7, 0, 1));
        const h = lerp(ruin.b.h, ruin.b.h * 0.28, u);
        const w = ruin.b.w * lerp(1, 1.4, u);
        const x = ruin.b.x - (w - ruin.b.w) / 2;
        const y = ruin.b.y + ruin.b.h - h;
        ctx.fillStyle = u > 0.35 ? "#8a4324" : ruin.b.body;
        ctx.fillRect(x, y, w, h);
        for (let i = 0; i < 4; i += 1) {
          ctx.fillRect(x + 6 + i * (w / 4), y + h, 4, 8 + u * 26);
        }
      }
    },
    {
      name: "Shatter",
      blurb: "The windows blow out, then the frame gives way.",
      life: 0.85,
      bits(building) {
        return building.windows.map((pane, index) => ({
          x: building.x + pane.x,
          y: building.y + pane.y,
          w: pane.w,
          h: pane.h,
          vx: (index % 2 === 0 ? -1 : 1) * (70 + (index % 5) * 18),
          vy: -30 - (index % 4) * 22
        }));
      },
      sound() {
        for (let i = 0; i < 5; i += 1) {
          playTone({ type: "sine", freq: 1400 - i * 90, dur: 0.05, gain: 0.03, delay: i * 0.03 });
        }
        playNoise({ dur: 0.18, gain: 0.1, freq: 2200, filter: "highpass" });
      },
      draw(ruin) {
        if (ruin.age < 0.28) {
          drawBuildingShape(ruin.b, ruin.b.x, ruin.b.y, ruin.b.w, ruin.b.h, 1 - ruin.age / 0.28);
        }
        ruin.bits.forEach((bit) => {
          ctx.fillStyle = "#d7f4ff";
          ctx.fillRect(bit.x, bit.y, bit.w, bit.h);
        });
      },
      step(ruin, dt) {
        ruin.bits.forEach((bit) => {
          bit.vy += 420 * dt;
          bit.x += bit.vx * dt;
          bit.y += bit.vy * dt;
        });
      }
    },
    {
      name: "Vacuum",
      blurb: "It stretches upward, then snaps down to a point.",
      life: 0.7,
      sound() {
        playTone({ type: "sine", freq: 240, freqTo: 720, dur: 0.28, gain: 0.04 });
        playNoise({ dur: 0.16, gain: 0.1, freq: 500, filter: "lowpass", delay: 0.3 });
      },
      draw(ruin) {
        const u = clamp(ruin.age / 0.55, 0, 1);
        const rising = u < 0.45;
        const stretch = rising ? lerp(1, 1.4, u / 0.45) : lerp(1.4, 0.06, (u - 0.45) / 0.55);
        const widthScale = rising ? 1 : lerp(1, 0.15, (u - 0.45) / 0.55);
        const h = ruin.b.h * stretch;
        const w = ruin.b.w * widthScale;
        const x = ruin.b.x + (ruin.b.w - w) / 2;
        const y = ruin.b.y + ruin.b.h - h;
        drawBuildingShape(ruin.b, x, y, w, h, 1);
      }
    },
    {
      name: "Split",
      blurb: "The tower cracks down the middle and the halves fall outward.",
      life: 0.85,
      sound() {
        playNoise({ dur: 0.12, gain: 0.12, freq: 900, filter: "bandpass" });
        playTone({ type: "sine", freq: 80, freqTo: 40, dur: 0.2, gain: 0.07, delay: 0.18 });
      },
      draw(ruin) {
        const u = easeOut(clamp(ruin.age / 0.6, 0, 1));
        const pivotX = ruin.b.x + ruin.b.w / 2;
        const pivotY = ruin.b.y + ruin.b.h;
        ctx.save();
        ctx.translate(pivotX, pivotY);
        ctx.rotate(-u * 0.7);
        ctx.fillStyle = ruin.b.body;
        ctx.fillRect(-ruin.b.w / 2 - u * 10, -ruin.b.h, ruin.b.w / 2 - 1, ruin.b.h);
        ctx.restore();
        ctx.save();
        ctx.translate(pivotX, pivotY);
        ctx.rotate(u * 0.7);
        ctx.fillStyle = ruin.b.roof;
        ctx.fillRect(1 + u * 10, -ruin.b.h, ruin.b.w / 2 - 1, ruin.b.h);
        ctx.restore();
      }
    },
    {
      name: "Blackout",
      blurb: "The windows die one by one, then the shell drops.",
      life: 0.9,
      sound() {
        for (let i = 0; i < 4; i += 1) {
          playTone({ type: "square", freq: 660, freqTo: 180, dur: 0.04, gain: 0.03, delay: i * 0.08 });
        }
        playNoise({ dur: 0.3, gain: 0.1, freq: 160, filter: "lowpass", delay: 0.4 });
      },
      draw(ruin) {
        const blackout = clamp(ruin.age / 0.42, 0, 1);
        const fall = easeOut(clamp((ruin.age - 0.42) / 0.3, 0, 1));
        const y = ruin.b.y + fall * 18;
        drawBuildingShape(ruin.b, ruin.b.x, y, ruin.b.w, ruin.b.h, 1 - fall * 0.75);
        const deadPanes = Math.floor(blackout * ruin.b.windows.length);
        ctx.fillStyle = "#070b12";
        ruin.b.windows.forEach((pane, index) => {
          if (index < deadPanes) {
            ctx.fillRect(ruin.b.x + pane.x, y + pane.y, pane.w, pane.h);
          }
        });
      }
    },
    {
      name: "Sinkhole",
      blurb: "The building slides down into the street.",
      life: 0.85,
      sound() {
        playNoise({ dur: 0.55, gain: 0.1, freq: 140, filter: "lowpass" });
        playTone({ type: "sawtooth", freq: 90, freqTo: 40, dur: 0.4, gain: 0.04 });
      },
      draw(ruin) {
        const u = easeOut(clamp(ruin.age / 0.7, 0, 1));
        ctx.save();
        ctx.beginPath();
        ctx.rect(ruin.b.x - 6, ruin.b.y - 8, ruin.b.w + 12, ruin.b.h + 10);
        ctx.clip();
        drawBuildingShape(ruin.b, ruin.b.x, ruin.b.y + ruin.b.h * u, ruin.b.w, ruin.b.h, 1);
        ctx.restore();
        ctx.fillStyle = `rgba(4, 7, 12, ${0.35 + u * 0.55})`;
        ctx.beginPath();
        ctx.ellipse(ruin.b.x + ruin.b.w / 2, ruin.b.y + ruin.b.h, ruin.b.w * (0.45 + u * 0.35), 6 + u * 3, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    },
    {
      name: "Spin-off",
      blurb: "It spins off its foundation and throws itself aside.",
      life: 0.9,
      sound() {
        playTone({ type: "sawtooth", freq: 160, freqTo: 40, dur: 0.45, gain: 0.04 });
        playNoise({ dur: 0.2, gain: 0.1, freq: 200, filter: "lowpass", delay: 0.5 });
      },
      draw(ruin) {
        const u = clamp(ruin.age / 0.8, 0, 1);
        ctx.save();
        ctx.translate(
          ruin.b.x + ruin.b.w / 2 + u * 90 * ruin.dir,
          ruin.b.y + ruin.b.h / 2 + u * u * 30
        );
        ctx.rotate(u * Math.PI * 3 * ruin.dir);
        drawBuildingShape(ruin.b, -ruin.b.w / 2, -ruin.b.h / 2, ruin.b.w, ruin.b.h, 1);
        ctx.restore();
      }
    },
    {
      name: "Floor knocks",
      blurb: "Each floor drops onto the street, one knock at a time.",
      life: 0.95,
      sound() {
        for (let i = 0; i < 5; i += 1) {
          playTone({ type: "sine", freq: 160 - i * 18, freqTo: 60, dur: 0.07, gain: 0.06, delay: i * 0.1 });
        }
      },
      draw(ruin) {
        const floors = 5;
        const floorH = ruin.b.h / floors;
        const ground = ruin.b.y + ruin.b.h;
        for (let i = 0; i < floors; i += 1) {
          const u = easeOut(clamp((ruin.age - i * 0.1) / 0.2, 0, 1));
          const startY = ruin.b.y + i * floorH;
          const y = lerp(startY, ground - floorH, u);
          ctx.fillStyle = i % 2 ? ruin.b.body : ruin.b.roof;
          ctx.fillRect(ruin.b.x, y, ruin.b.w, floorH - 2);
        }
      }
    },
    {
      name: "Ash",
      blurb: "It burns away from the ground up and lifts off as ash.",
      life: 1,
      sound() {
        playNoise({ dur: 0.35, gain: 0.06, freq: 1600, filter: "highpass" });
        playNoise({ dur: 0.5, gain: 0.07, freq: 500, freqTo: 140, filter: "bandpass", delay: 0.15 });
      },
      draw(ruin) {
        const u = easeOut(clamp(ruin.age / 0.8, 0, 1));
        const remain = 1 - u;
        ctx.save();
        ctx.beginPath();
        ctx.rect(ruin.b.x - 2, ruin.b.y, ruin.b.w + 4, Math.max(1, ruin.b.h * remain));
        ctx.clip();
        drawBuildingShape(ruin.b, ruin.b.x, ruin.b.y, ruin.b.w, ruin.b.h, 1);
        ctx.restore();
        ctx.fillStyle = `rgba(255, 150, 60, ${0.35 * (1 - remain)})`;
        ctx.fillRect(ruin.b.x, ruin.b.y + ruin.b.h * remain, ruin.b.w, 4);
        for (let i = 0; i < 6; i += 1) {
          const rise = (ruin.age * 70 + i * 14) % (ruin.b.h + 24);
          ctx.globalAlpha = 0.7 * u;
          ctx.fillStyle = "#ffd2a8";
          ctx.fillRect(ruin.b.x + 4 + i * (ruin.b.w / 6), ruin.b.y + ruin.b.h - rise, 2, 2);
          ctx.globalAlpha = 1;
        }
      }
    }
  ];

  function aliveBuildings() {
    return buildings.filter((building) => building.alive);
  }

  function startCollapse(building) {
    if (!building || !building.alive) {
      return;
    }
    building.alive = false;
    const kind = COLLAPSES[collapseIndex] || COLLAPSES[0];
    const ruin = {
      b: building,
      age: 0,
      life: kind.life,
      dead: false,
      dir: building.x + building.w / 2 < canvas.width / 2 ? 1 : -1,
      bits: kind.bits ? kind.bits(building) : null,
      draw: kind.draw,
      step: kind.step || null
    };
    ruins.push(ruin);
    kind.sound();
    dustAt(building.x + building.w / 2, building.y + building.h, "170, 176, 186", 6);
  }

  function collapseAt(x) {
    if (!aliveBuildings().length) {
      if (ruins.length) {
        return;
      }
      makeSkyline();
    }
    const standing = aliveBuildings();
    let nearest = standing[0];
    let best = Infinity;
    standing.forEach((building) => {
      const center = building.x + building.w / 2;
      const distance = Math.abs(center - x);
      if (distance < best) {
        best = distance;
        nearest = building;
      }
    });
    startCollapse(nearest);
  }

  function previewCollapse() {
    const standing = aliveBuildings();
    if (!standing.length) {
      makeSkyline();
    }
    const next = aliveBuildings()[0];
    if (next) {
      startCollapse(next);
    }
  }

  function updateRuins(dt) {
    ruins.forEach((ruin) => {
      ruin.age += dt;
      if (ruin.step) {
        ruin.step(ruin, dt);
      }
      if (ruin.age >= ruin.life) {
        ruin.dead = true;
      }
    });
    for (let i = ruins.length - 1; i >= 0; i -= 1) {
      if (ruins[i].dead) {
        ruins.splice(i, 1);
      }
    }
    if (!aliveBuildings().length && !ruins.length) {
      makeSkyline();
    }
  }

  function drawRock(rock) {
    if (!rock.alive) {
      return;
    }
    const amount = rock.stressU || 0;
    const stress = amount > 0 ? STRESSES[rock.stressKind] || STRESSES[0] : null;
    const pose = stress ? stress.pose(rock, amount, performance.now() / 1000) : {};
    let fill = rock.tint || rock.body || "#5d6777";
    if (pose.fill) {
      fill = pose.fill;
    }
    if (rock.flash > 0.2) {
      fill = "#ffdf70";
    } else if (rock.crackFlash > 0) {
      fill = mixHex(rock.body || "#5d6777", "#ffdf70", Math.min(1, rock.crackFlash / 0.22));
    }
    ctx.save();
    ctx.translate(rock.x + rock.shiftX + (pose.x || 0), rock.y + rock.shiftY + (pose.y || 0));
    ctx.rotate(rock.aimAngle);
    ctx.scale(rock.squash * (pose.squash || 1), 1);
    ctx.rotate(-rock.aimAngle);
    ctx.scale(rock.renderScale * (pose.scale || 1), rock.renderScale * (pose.scale || 1));
    drawRockPath(ctx, rock);
    ctx.fillStyle = fill;
    ctx.fill();
    if (rock.craters && rock.craters.length) {
      ctx.save();
      drawRockPath(ctx, rock);
      ctx.clip();
      rock.craters.forEach((crater) => {
        const cos = Math.cos(rock.angle);
        const sin = Math.sin(rock.angle);
        const x = crater.x * cos - crater.y * sin;
        const y = crater.x * sin + crater.y * cos;
        ctx.fillStyle = "rgba(0, 0, 0, 0.22)";
        ctx.beginPath();
        ctx.ellipse(x, y, crater.rx, crater.ry, crater.rot + rock.angle, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();
    }
    if (pose.seams) {
      ctx.save();
      drawRockPath(ctx, rock);
      ctx.clip();
      ctx.strokeStyle = `rgba(255, 150, 50, ${pose.seams})`;
      ctx.lineWidth = 2;
      for (let i = 0; i < 4; i += 1) {
        const angle = rock.angle + i * 1.4;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(angle) * rock.radius * pose.seams, Math.sin(angle) * rock.radius * pose.seams);
        ctx.stroke();
      }
      ctx.restore();
    }
    if (pose.blush) {
      ctx.save();
      drawRockPath(ctx, rock);
      ctx.clip();
      const gradient = ctx.createRadialGradient(0, rock.radius * 0.2, 2, 0, rock.radius * 0.15, rock.radius);
      gradient.addColorStop(0, `rgba(255, 186, 80, ${0.85 * pose.blush})`);
      gradient.addColorStop(1, "rgba(255, 186, 80, 0)");
      ctx.fillStyle = gradient;
      ctx.fillRect(-rock.radius, -rock.radius, rock.radius * 2, rock.radius * 2);
      ctx.restore();
    }
    if (pose.flecks) {
      ctx.save();
      drawRockPath(ctx, rock);
      ctx.clip();
      const count = Math.round(lerp(2, 8, pose.flecks));
      for (let i = 0; i < count; i += 1) {
        const angle = rock.angle + i * 1.7;
        const dist = rock.radius * (0.25 + (i % 3) * 0.18);
        ctx.fillStyle = `rgba(255, ${170 - i * 8}, 60, ${0.4 + pose.flecks * 0.6})`;
        ctx.beginPath();
        ctx.arc(Math.cos(angle) * dist, Math.sin(angle) * dist, 1.6 + (i % 2), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    if (rock.hole > 0) {
      ctx.beginPath();
      ctx.fillStyle = "#070b12";
      ctx.arc(0, rock.radius * 0.15, rock.hole, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.strokeStyle = "#fff6d0";
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.restore();

    if (rock.showText) {
      ctx.save();
      ctx.fillStyle = pose.textColor || "#ffffff";
      ctx.font = `${Math.max(14, Math.min(22, rock.radius * 0.46) * rock.renderScale)}px Trebuchet MS, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(
        rock.text,
        rock.x + rock.shiftX + (pose.x || 0) + (pose.textX || 0),
        rock.y + rock.shiftY + (pose.y || 0) + (pose.textY || 0)
      );
      ctx.restore();
    }
    if (rock.overlay) {
      ctx.save();
      ctx.fillStyle = "#fff6d0";
      ctx.font = `700 ${Math.round(26 * rock.overlayScale)}px Trebuchet MS, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(rock.overlay, rock.x, rock.y);
      ctx.restore();
    }
  }

  function drawChunk(chunk) {
    const alpha = lifeAlpha(chunk);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(chunk.x, chunk.y);
    ctx.rotate(chunk.angle);
    drawPoly(ctx, chunk.points);
    if (chunk.cool) {
      const u = clamp(chunk.age / (chunk.life * 0.7), 0, 1);
      ctx.fillStyle = u < 0.5 ? "#f7f9fb" : chunk.cool;
    } else {
      ctx.fillStyle = chunk.color;
    }
    ctx.fill();
    if (chunk.stroke) {
      ctx.strokeStyle = chunk.stroke;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawScene() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    stars.forEach((star) => {
      ctx.fillStyle = "rgba(214, 228, 255, 0.8)";
      ctx.fillRect(star.x * canvas.width, star.y * canvas.height, star.r, star.r);
    });

    ctx.fillStyle = "#101820";
    ctx.fillRect(0, canvas.height - 14, canvas.width, 14);
    buildings.forEach((building) => {
      if (building.alive) {
        drawBuilding(building);
      }
    });
    ruins.forEach((ruin) => {
      if (!ruin.dead && ruin.draw) {
        ruin.draw(ruin);
      }
    });

    rocks.forEach(drawRock);

    dusts.forEach((dust) => {
      const u = clamp(dust.age / dust.life, 0, 1);
      ctx.beginPath();
      ctx.fillStyle = `rgba(${dust.color}, ${(1 - u) * 0.35})`;
      ctx.arc(dust.x, dust.y, dust.radius + dust.grow * u, 0, Math.PI * 2);
      ctx.fill();
    });

    chunks.forEach(drawChunk);

    rings.forEach((ring) => {
      if (ring.age < 0) {
        return;
      }
      const u = clamp(ring.age / ring.life, 0, 1);
      ctx.beginPath();
      ctx.strokeStyle = ring.color;
      ctx.globalAlpha = 1 - u;
      ctx.lineWidth = ring.width;
      ctx.arc(ring.x, ring.y, ring.radius + ring.grow * u, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    });

    sparks.forEach((spark) => {
      const u = clamp(spark.age / spark.life, 0, 1);
      ctx.save();
      ctx.globalAlpha = 1 - u;
      ctx.strokeStyle = spark.coolTo && u > 0.45 ? spark.coolTo : spark.color;
      ctx.lineWidth = spark.width;
      ctx.beginPath();
      ctx.moveTo(spark.x, spark.y);
      ctx.lineTo(spark.x - spark.vx * 0.03, spark.y - spark.vy * 0.03);
      ctx.stroke();
      ctx.restore();
    });

    glyphs.forEach((glyph) => {
      const alpha = lifeAlpha(glyph);
      if (glyph.trail) {
        ctx.strokeStyle = `rgba(255, 170, 60, ${alpha * 0.7})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(glyph.x, glyph.y);
        ctx.lineTo(glyph.x - glyph.vx * 0.08, glyph.y - glyph.vy * 0.08);
        ctx.stroke();
      }
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(glyph.x, glyph.y);
      ctx.rotate(glyph.angle);
      ctx.fillStyle = glyph.color;
      ctx.font = `700 ${glyph.size}px Trebuchet MS, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(glyph.text, 0, 0);
      ctx.restore();
    });

    fx.forEach((item) => item.draw(ctx));
    shots.forEach((shot) => {
      if (shot.draw) {
        shot.draw(shot);
      }
    });
    drawGun();
  }

  function frame(timestamp) {
    if (paused) {
      lastTime = timestamp;
      requestAnimationFrame(frame);
      return;
    }
    const dt = Math.min(0.033, lastTime ? (timestamp - lastTime) / 1000 : 0.016);
    lastTime = timestamp;
    updateGun(dt);
    updateRocks(dt);
    updateShots(dt);
    updateRuins(dt);
    updateChunks(dt);
    updateSimple(sparks, dt, (spark) => {
      spark.vy += (spark.gravity || 0) * dt;
      spark.x += spark.vx * dt;
      spark.y += spark.vy * dt;
    });
    updateSimple(dusts, dt, (dust) => {
      dust.x += dust.vx * dt;
      dust.y += dust.vy * dt;
    });
    updateSimple(rings, dt);
    updateSimple(glyphs, dt, (glyph) => {
      glyph.vy += glyph.gravity * dt;
      glyph.x += glyph.vx * dt;
      glyph.y += glyph.vy * dt;
      glyph.angle += glyph.spin * dt;
    });
    fx.forEach((item) => {
      if (item.update && !item.dead) {
        const before = item.age;
        item.update(dt);
        if (item.life != null && item.age >= item.life && item.age !== before) {
          item.dead = true;
        }
      }
    });
    sweep(chunks);
    sweep(sparks);
    sweep(dusts);
    sweep(rings);
    sweep(glyphs);
    sweep(fx);
    sweep(shots);
    drawScene();
    requestAnimationFrame(frame);
  }

  function renderProblems() {
    problemRow.querySelectorAll("button").forEach((button) => button.remove());
    PROBLEMS.forEach((item, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "choice";
      button.textContent = item.text;
      button.setAttribute("aria-pressed", index === problemIndex ? "true" : "false");
      button.addEventListener("click", () => {
        problemIndex = index;
        renderProblems();
        fire();
      });
      problemRow.appendChild(button);
    });
  }

  function paintSelection() {
    rayList.querySelectorAll("button").forEach((button, index) => {
      button.setAttribute("aria-pressed", index === rayIndex ? "true" : "false");
    });
    effectList.querySelectorAll("button").forEach((button, index) => {
      button.setAttribute("aria-pressed", index === selected ? "true" : "false");
    });
    stressList.querySelectorAll("button").forEach((button, index) => {
      button.setAttribute("aria-pressed", index === stressIndex ? "true" : "false");
    });
    collapseList.querySelectorAll("button").forEach((button, index) => {
      button.setAttribute("aria-pressed", index === collapseIndex ? "true" : "false");
    });
    const ray = RAYS[rayIndex];
    const effect = EFFECTS[selected];
    const stress = STRESSES[stressIndex];
    blurb.textContent = `${stress.blurb} ${ray.blurb} ${effect.blurb}`;
    spendLine.textContent = effect.spend(richness(), problem());
    comboList.querySelectorAll(".combo-fire").forEach((button, index) => {
      const combo = combos[index];
      const on = combo
        && combo.ray === ray.name
        && combo.effect === effect.name
        && combo.stress === stress.name;
      button.setAttribute("aria-pressed", on ? "true" : "false");
    });
  }

  function usableCombos(raw) {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed)
        ? parsed.filter((combo) => combo && combo.name && combo.ray && combo.effect && combo.stress)
        : [];
    } catch (error) {
      return [];
    }
  }

  function readHashCombos() {
    const hash = location.hash.startsWith("#") ? location.hash.slice(1) : location.hash;
    const marker = "combos=";
    if (!hash.startsWith(marker)) {
      return [];
    }
    try {
      return usableCombos(decodeURIComponent(hash.slice(marker.length)));
    } catch (error) {
      return [];
    }
  }

  function loadCombos() {
    try {
      const raw = localStorage.getItem(COMBO_KEY);
      if (raw != null) {
        combos = usableCombos(raw);
        return;
      }
    } catch (error) {
      combos = readHashCombos();
      return;
    }
    combos = readHashCombos();
  }

  function persistCombos() {
    const payload = JSON.stringify(combos);
    let stored = false;
    try {
      localStorage.setItem(COMBO_KEY, payload);
      stored = true;
    } catch (error) {
      stored = false;
    }
    if (stored) {
      if (location.hash.startsWith("#combos=")) {
        try {
          history.replaceState(null, "", location.pathname + location.search);
        } catch (error) {
          location.hash = "";
        }
      }
      return;
    }
    const next = "#combos=" + encodeURIComponent(payload);
    if (location.hash === next) {
      return;
    }
    try {
      history.replaceState(null, "", next);
    } catch (error) {
      location.hash = next;
    }
  }

  function renderCombos() {
    comboList.innerHTML = "";
    if (!combos.length) {
      const empty = document.createElement("li");
      empty.className = "combo-empty";
      empty.textContent = "No saved combos yet.";
      comboList.appendChild(empty);
      return;
    }
    combos.forEach((combo, index) => {
      const item = document.createElement("li");
      const button = document.createElement("button");
      button.type = "button";
      button.className = "choice combo-fire";
      button.textContent = combo.name;
      button.title = `${combo.ray} · ${combo.effect} · ${combo.stress}`;
      button.addEventListener("click", () => fireCombo(combo));
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "combo-remove";
      remove.setAttribute("aria-label", `Remove ${combo.name}`);
      remove.textContent = "×";
      remove.addEventListener("click", () => {
        combos.splice(index, 1);
        persistCombos();
        renderCombos();
      });
      item.appendChild(button);
      item.appendChild(remove);
      comboList.appendChild(item);
    });
    paintSelection();
  }

  function saveCurrentCombo() {
    const typed = comboNameInput.value.trim();
    const name = typed || `${RAYS[rayIndex].name} · ${EFFECTS[selected].name} · ${STRESSES[stressIndex].name}`;
    const combo = {
      name,
      ray: RAYS[rayIndex].name,
      effect: EFFECTS[selected].name,
      stress: STRESSES[stressIndex].name
    };
    const existing = combos.findIndex((item) => item.name.toLowerCase() === name.toLowerCase());
    if (existing >= 0) {
      combos[existing] = combo;
    } else {
      combos.push(combo);
    }
    comboNameInput.value = "";
    renderCombos();
    persistCombos();
  }

  function fireCombo(combo) {
    const ray = RAYS.findIndex((item) => item.name === combo.ray);
    const effect = EFFECTS.findIndex((item) => item.name === combo.effect);
    const stress = STRESSES.findIndex((item) => item.name === combo.stress);
    if (ray < 0 || effect < 0 || stress < 0) {
      return;
    }
    rayIndex = ray;
    selected = effect;
    stressIndex = stress;
    paintSelection();
    fire();
  }

  function setPaused(next) {
    paused = next;
    pauseBtn.textContent = paused ? "Resume" : "Pause";
    pauseBtn.setAttribute("aria-pressed", paused ? "true" : "false");
    if (paused) {
      drawScene();
    }
  }

  function buildChoiceList(list, entries, choose) {
    list.innerHTML = "";
    entries.forEach((entry, index) => {
      const item = document.createElement("li");
      const button = document.createElement("button");
      button.type = "button";
      button.className = "effect";
      button.textContent = `${index + 1}. ${entry.name}`;
      button.addEventListener("click", () => choose(index));
      item.appendChild(button);
      list.appendChild(item);
    });
  }

  function renderEffects() {
    if (rayList.childElementCount !== RAYS.length) {
      buildChoiceList(rayList, RAYS, (index) => {
        rayIndex = index;
        paintSelection();
        fire();
      });
    }
    if (effectList.childElementCount !== EFFECTS.length) {
      buildChoiceList(effectList, EFFECTS, (index) => {
        selected = index;
        paintSelection();
        fire();
      });
    }
    if (stressList.childElementCount !== STRESSES.length) {
      buildChoiceList(stressList, STRESSES, (index) => {
        stressIndex = index;
        paintSelection();
        fire();
      });
    }
    if (collapseList.childElementCount !== COLLAPSES.length) {
      buildChoiceList(collapseList, COLLAPSES, (index) => {
        collapseIndex = index;
        paintSelection();
        previewCollapse();
      });
    }
    paintSelection();
  }

  function fire() {
    const rock = pickTarget();
    if (!rock) {
      paintSelection();
      return;
    }
    const effect = EFFECTS[selected];
    const ray = RAYS[rayIndex];
    const t = richness();
    const current = problem();
    const lead = effectLead(effect, t, current);
    const detonateAt = Math.max(ray.prefer, lead + 0.04);
    rock.text = current.text;
    rock.breaking = true;
    gun.recoil = 1;
    const startAt = detonateAt - lead;
    if (startAt <= 0.001) {
      effect.fire(rock, t);
    } else {
      schedule(startAt, () => effect.fire(rock, t));
    }
    schedule(detonateAt, () => detonationPop(rock));
    ray.cast(rock, detonateAt);
    paintSelection();
  }

  fireBtn.addEventListener("click", fire);
  pauseBtn.addEventListener("click", () => setPaused(!paused));
  saveComboBtn.addEventListener("click", saveCurrentCombo);
  comboNameInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      saveCurrentCombo();
    }
  });
  window.addEventListener("resize", resize);
  window.addEventListener("keydown", (event) => {
    if (event.target === comboNameInput) {
      return;
    }
    if (event.code === "Space") {
      event.preventDefault();
      fire();
    }
  });

  loadCombos();
  renderCombos();
  renderProblems();
  renderEffects();
  resize();
  requestAnimationFrame(frame);
})();
