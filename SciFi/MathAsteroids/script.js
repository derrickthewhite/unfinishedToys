const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
const leftAnswersDiv = document.getElementById("leftAnswers");
const rightAnswersDiv = document.getElementById("rightAnswers");
const challengeInfoDiv = document.getElementById("challengeInfo");
const roundInfoDiv = document.getElementById("roundInfo");
const levelInfoDiv = document.getElementById("levelInfo");
const buildingDiv = document.getElementById("buildings");
const asteroidDiv = document.getElementById("asteroids");
const pauseBtn = document.getElementById("pauseBtn");
const overlay = document.getElementById("overlay");
const overlayTitle = document.getElementById("overlayTitle");
const overlayMessage = document.getElementById("overlayMessage");
const primaryActionBtn = document.getElementById("primaryActionBtn");
const secondaryActionBtn = document.getElementById("secondaryActionBtn");
const setupControls = document.getElementById("setupControls");
const challengeModeSelect = document.getElementById("challengeModeSelect");
const setupModeDescription = document.getElementById("setupModeDescription");
const singleTableField = document.getElementById("singleTableField");
const singleTableSelect = document.getElementById("singleTableSelect");
const specifiedTablesFields = document.getElementById("specifiedTablesFields");
const specifiedTableASelect = document.getElementById("specifiedTableASelect");
const specifiedTableBSelect = document.getElementById("specifiedTableBSelect");
const roundCountSelect = document.getElementById("roundCountSelect");
const levelSelect = document.getElementById("levelSelect");
const hallOfFameScreen = document.getElementById("hallOfFameScreen");
const hallOfFameList = document.getElementById("hallOfFameList");
const hallOfFameMessage = document.getElementById("hallOfFameMessage");
const closeHallOfFameBtn = document.getElementById("closeHallOfFameBtn");

const problemManager = window.MathAsteroidsProblemManager;
if (!problemManager) {
  throw new Error("MathAsteroidsProblemManager is required before loading script.js");
}

const {
  TABLE_VALUE_MIN,
  TABLE_VALUE_MAX,
  clampWholeNumber,
  challengeModes,
  challengeModeMap,
  DEFAULT_CHALLENGE_MODE_ID,
  normalizeDistinctTables,
  createChallenge
} = problemManager;

const config = {
  maxAsteroids: 3,
  spawnInterval: 2000,
  problemSpeed: 0.5
};

const ROCK_SPAWN_Y = -50;
// Upright Moto G (2025), 412×917 CSS px: the playfield is 816px tall and the panel is 120Hz.
const MOTO_G_FALL_HEIGHT = 816;
const MOTO_G_FRAMES_PER_SECOND = 120;

const DEFAULT_LEVEL = 4;
const DEFAULT_ROUND_COUNT = 5;
const MAX_ROUND_OPTIONS = 10;
const ANSWER_BUTTONS_PER_COLUMN = 10;
const HALL_OF_FAME_STORAGE_KEY = "mathAsteroidsHallOfFame";
const LEVEL_SETTINGS = {
  1: { maxAsteroids: 1, spawnInterval: 4000, problemSpeed: 0.25 },
  2: { maxAsteroids: 2, spawnInterval: 3200, problemSpeed: 0.33 },
  3: { maxAsteroids: 2, spawnInterval: 2500, problemSpeed: 0.42 },
  4: { maxAsteroids: 3, spawnInterval: 2000, problemSpeed: 0.5 },
  5: { maxAsteroids: 4, spawnInterval: 1600, problemSpeed: 0.62 },
  6: { maxAsteroids: 5, spawnInterval: 1300, problemSpeed: 0.74 },
  7: { maxAsteroids: 6, spawnInterval: 1000, problemSpeed: 0.9 }
};

const encouragingMessages = [
  "Great job - keep it up!",
  "Nice work - you're getting better!",
  "Well done - ready for more?",
  "Awesome - that was impressive!",
  "You rocked that round!",
  "Fantastic - you're on a roll!",
  "Nice shooting - let's go again!",
  "Excellent - keep the streak alive!",
  "Great focus - onward!",
  "Sweet! You've got this!"
];

const finalVictoryMessages = [
  "Outstanding work. You cleared every round and defended the whole city.",
  "That was a full campaign win. Excellent focus from start to finish.",
  "Mission complete. You beat the whole run and kept the defenses standing.",
  "Brilliant finish. Every round is done and the city is still here."
];

function getEncouragingMessage() {
  return encouragingMessages[Math.floor(Math.random() * encouragingMessages.length)];
}

function getFinalVictoryMessage() {
  return finalVictoryMessages[Math.floor(Math.random() * finalVictoryMessages.length)];
}

const initialRoundAsteroids = 10;

let asteroids = [];
let asteroidsComing = initialRoundAsteroids;
let totalAsteroidsThisRound = initialRoundAsteroids;
let cooldown = false;
let lastFxTime = 0;
const combat = window.MathAsteroidsShow.create(canvas, () => resumeSharedAudio());
let lastAsteroidTime = 0;
let paused = false;
let animation = null;
let gameState = "setup";
let round = 1;
let roundSpawnInterval = config.spawnInterval;
let activeChallenge = null;
let stagedChallenge = null;
let currentAnswerValues = [];
let selectedLevel = DEFAULT_LEVEL;
let selectedRoundCount = DEFAULT_ROUND_COUNT;
let asteroidsDestroyedThisRun = 0;

class Asteroid {
  constructor(problem, x, y) {
    this.problem = problem;
    this.x = x;
    this.y = y;
    this.radius = 40;
    this.destroyed = false;
    combat.dress(this);
  }

  update(dt) {
    if (!this.alive) {
      return;
    }
    const distance = Math.max(1, canvas.height - ROCK_SPAWN_Y);
    const reference = MOTO_G_FALL_HEIGHT - ROCK_SPAWN_Y;
    this.y += config.problemSpeed * (distance / reference) * MOTO_G_FRAMES_PER_SECOND * dt;
    this.angle += 0.012;
  }
}

function resizeCanvas() {
  canvas.width = Math.max(1, Math.round(canvas.clientWidth));
  canvas.height = Math.max(1, Math.round(canvas.clientHeight));
}

let fittingScreen = false;

function fitToVisibleScreen() {
  if (fittingScreen) {
    return;
  }
  fittingScreen = true;
  try {
    const viewport = window.visualViewport;
    const height = Math.round(viewport ? viewport.height : window.innerHeight);
    const top = Math.round(viewport ? viewport.offsetTop : 0);
    document.documentElement.style.setProperty("--app-height", `${height}px`);
    document.documentElement.style.setProperty("--app-top", `${top}px`);
    const nextWidth = Math.max(1, Math.round(canvas.clientWidth));
    const nextHeight = Math.max(1, Math.round(canvas.clientHeight));
    if (canvas.width !== nextWidth || canvas.height !== nextHeight) {
      const oldSpan = Math.max(1, canvas.height - ROCK_SPAWN_Y);
      const fallProgress = canvas.height !== nextHeight
        ? asteroids.map((asteroid) => (asteroid.y - ROCK_SPAWN_Y) / oldSpan)
        : null;
      resizeCanvas();
      if (fallProgress) {
        const newSpan = Math.max(1, canvas.height - ROCK_SPAWN_Y);
        asteroids.forEach((asteroid, index) => {
          asteroid.y = ROCK_SPAWN_Y + fallProgress[index] * newSpan;
        });
        combat.seatCity();
      }
      if (gameState !== "playing" && gameState !== "paused") {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    }
  } finally {
    fittingScreen = false;
  }
}

function populateSelect(select, values, labelBuilder = (value) => value) {
  if (!select) {
    return;
  }

  select.innerHTML = "";
  values.forEach((value) => {
    const option = document.createElement("option");
    option.value = String(value);
    option.textContent = labelBuilder(value);
    select.appendChild(option);
  });
}

function getSelectedRoundCount() {
  return Math.max(1, parseInt(roundCountSelect ? roundCountSelect.value : DEFAULT_ROUND_COUNT, 10) || DEFAULT_ROUND_COUNT);
}

function getSelectedLevel() {
  return Math.min(7, Math.max(1, parseInt(levelSelect ? levelSelect.value : DEFAULT_LEVEL, 10) || DEFAULT_LEVEL));
}

function getLevelSettings(level) {
  return LEVEL_SETTINGS[level] || LEVEL_SETTINGS[DEFAULT_LEVEL];
}

function applyLevelSettings(level) {
  const levelSettings = getLevelSettings(level);
  selectedLevel = level;
  config.maxAsteroids = levelSettings.maxAsteroids;
  config.spawnInterval = levelSettings.spawnInterval;
  config.problemSpeed = levelSettings.problemSpeed;
  roundSpawnInterval = levelSettings.spawnInterval;
}

function updateSetupControlsVisibility(showSetupControls) {
  if (!setupControls) {
    return;
  }

  setupControls.hidden = !showSetupControls;
  setupControls.style.display = showSetupControls ? "" : "none";
  setupControls.setAttribute("aria-hidden", showSetupControls ? "false" : "true");
}

function setSetupFieldHidden(element, hidden) {
  if (!element) {
    return;
  }

  element.hidden = hidden;
  element.style.display = hidden ? "none" : "";
}

function setSecondaryAction(label, action) {
  if (!secondaryActionBtn || !label || !action) {
    if (secondaryActionBtn) {
      secondaryActionBtn.hidden = true;
      secondaryActionBtn.onclick = null;
    }
    return;
  }

  secondaryActionBtn.hidden = false;
  secondaryActionBtn.textContent = label;
  secondaryActionBtn.onclick = action;
}

function setOverlay(title, message, buttonLabel, action, options = {}) {
  const { showSetupControls = false, secondaryLabel = "", secondaryAction = null } = options;
  overlayTitle.textContent = title;
  overlayMessage.textContent = message;
  primaryActionBtn.textContent = buttonLabel;
  primaryActionBtn.onclick = action;
  updateSetupControlsVisibility(showSetupControls);
  setSecondaryAction(secondaryLabel, secondaryAction);
  if (showSetupControls) {
    refreshSetupPreview();
  }
  overlay.classList.add("visible");
}

function hideOverlay() {
  setSecondaryAction("", null);
  overlay.classList.remove("visible");
}

function updateHud() {
  const visibleChallenge = activeChallenge || stagedChallenge;
  challengeInfoDiv.textContent = visibleChallenge ? visibleChallenge.label : "Math Asteroids";
  roundInfoDiv.textContent = `Round ${Math.min(round, selectedRoundCount)} / ${selectedRoundCount}`;
  levelInfoDiv.textContent = `Level ${selectedLevel}`;
  buildingDiv.textContent = `Buildings ${combat.aliveCount()}`;
  asteroidDiv.textContent = `Asteroids ${asteroidsComing + asteroids.length}`;
}

function drawScene() {
  combat.drawCity();
  asteroids.forEach((asteroid) => combat.drawAsteroid(asteroid));
  combat.drawFx();
  combat.drawGun();
}

function getSelectedChallengeModeId() {
  if (challengeModeSelect && challengeModeMap[challengeModeSelect.value]) {
    return challengeModeSelect.value;
  }
  return DEFAULT_CHALLENGE_MODE_ID;
}

function readSetupValues() {
  const singleTable = clampWholeNumber(singleTableSelect ? singleTableSelect.value : 6, TABLE_VALUE_MIN, TABLE_VALUE_MAX, 6);
  const [specifiedTableA, specifiedTableB] = normalizeDistinctTables(
    specifiedTableASelect ? specifiedTableASelect.value : 6,
    specifiedTableBSelect ? specifiedTableBSelect.value : 8
  );
  const roundCount = getSelectedRoundCount();
  const level = getSelectedLevel();

  if (singleTableSelect) {
    singleTableSelect.value = String(singleTable);
  }
  if (specifiedTableASelect) {
    specifiedTableASelect.value = String(specifiedTableA);
  }
  if (specifiedTableBSelect) {
    specifiedTableBSelect.value = String(specifiedTableB);
  }
  if (roundCountSelect) {
    roundCountSelect.value = String(roundCount);
  }
  if (levelSelect) {
    levelSelect.value = String(level);
  }

  return {
    modeId: getSelectedChallengeModeId(),
    singleTable,
    specifiedTableA,
    specifiedTableB,
    roundCount,
    level
  };
}

function createChallengeFromSetup(setupValues = readSetupValues()) {
  try {
    return createChallenge(setupValues);
  } catch (error) {
    console.error("Failed to create challenge from setup", error);
    return null;
  }
}

function updateSetupFieldVisibility() {
  const definition = challengeModeMap[getSelectedChallengeModeId()] || challengeModeMap[DEFAULT_CHALLENGE_MODE_ID];
  const visibleFields = new Set(definition.setupFields || []);

  setSetupFieldHidden(singleTableField, !visibleFields.has("singleTable"));
  setSetupFieldHidden(specifiedTablesFields, !visibleFields.has("specifiedTables"));
}

function updateSetupDescription() {
  if (!setupModeDescription) {
    return;
  }

  const definition = challengeModeMap[getSelectedChallengeModeId()] || challengeModeMap[DEFAULT_CHALLENGE_MODE_ID];
  const levelSettings = getLevelSettings(selectedLevel);
  const summary = stagedChallenge && stagedChallenge.id === definition.id && stagedChallenge.summary
    ? ` ${stagedChallenge.summary}.`
    : "";
  setupModeDescription.textContent = `${definition.description}${summary} Level ${selectedLevel}: ${levelSettings.maxAsteroids} at a time, speed ${levelSettings.problemSpeed}, spawn ${levelSettings.spawnInterval / 1000}s.`;
}

function refreshSetupPreview() {
  if (gameState === "playing" || gameState === "paused") {
    return;
  }

  const setupValues = readSetupValues();
  selectedRoundCount = setupValues.roundCount;
  selectedLevel = setupValues.level;
  stagedChallenge = createChallengeFromSetup(setupValues);
  currentAnswerValues = stagedChallenge ? stagedChallenge.answerValues : [];
  updateSetupFieldVisibility();
  updateSetupDescription();
  renderAnswers();
  updateHud();
}

function initializeSetupControls() {
  if (!challengeModeSelect) {
    return;
  }

  setSetupFieldHidden(singleTableField, true);
  setSetupFieldHidden(specifiedTablesFields, true);

  const tableOptions = Array.from({ length: TABLE_VALUE_MAX - TABLE_VALUE_MIN + 1 }, (_, index) => index + TABLE_VALUE_MIN);
  populateSelect(challengeModeSelect, challengeModes.map((mode) => mode.id), (modeId) => challengeModeMap[modeId].label);
  populateSelect(singleTableSelect, tableOptions);
  populateSelect(specifiedTableASelect, tableOptions);
  populateSelect(specifiedTableBSelect, tableOptions);
  populateSelect(roundCountSelect, Array.from({ length: MAX_ROUND_OPTIONS }, (_, index) => index + 1));
  populateSelect(levelSelect, Array.from({ length: 7 }, (_, index) => index + 1));

  challengeModeSelect.value = DEFAULT_CHALLENGE_MODE_ID;
  singleTableSelect.value = "6";
  specifiedTableASelect.value = "6";
  specifiedTableBSelect.value = "8";
  roundCountSelect.value = String(DEFAULT_ROUND_COUNT);
  levelSelect.value = String(DEFAULT_LEVEL);

  challengeModeSelect.addEventListener("change", refreshSetupPreview);
  singleTableSelect.addEventListener("change", refreshSetupPreview);
  specifiedTableASelect.addEventListener("change", refreshSetupPreview);
  specifiedTableBSelect.addEventListener("change", refreshSetupPreview);
  roundCountSelect.addEventListener("change", refreshSetupPreview);
  levelSelect.addEventListener("change", refreshSetupPreview);
  closeHallOfFameBtn.onclick = closeHallOfFame;

  refreshSetupPreview();
}

function normalizeHallOfFameEntry(key, entry) {
  if (!entry || typeof entry !== "object") {
    return null;
  }

  const [challengeIdFromKey = "", levelFromKey = "0"] = String(key).split("::");
  const roundsCleared = Math.max(
    0,
    parseInt(
      entry.roundsCleared ?? entry.rounds ?? entry.bestRound ?? entry.bestRounds ?? 0,
      10
    ) || 0
  );
  const asteroidsDestroyed = Math.max(
    0,
    parseInt(
      entry.asteroidsDestroyed ?? entry.asteroids ?? entry.bestAsteroids ?? 0,
      10
    ) || 0
  );
  const level = Math.max(1, parseInt(entry.level ?? levelFromKey, 10) || 1);

  return {
    challengeId: entry.challengeId || challengeIdFromKey,
    challengeLabel: entry.challengeLabel || entry.modeLabel || entry.challengeId || challengeIdFromKey,
    level,
    roundsCleared,
    asteroidsDestroyed,
    playerName: entry.playerName || entry.name || "Anonymous"
  };
}

function getHallOfFameData() {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(HALL_OF_FAME_STORAGE_KEY) || "{}");
    if (!parsed || typeof parsed !== "object") {
      return {};
    }

    const normalizedEntries = Object.entries(parsed)
      .map(([key, entry]) => [key, normalizeHallOfFameEntry(key, entry)])
      .filter(([, entry]) => Boolean(entry));

    return Object.fromEntries(normalizedEntries);
  } catch (error) {
    console.error("Failed to read hall of fame data", error);
    return {};
  }
}

function saveHallOfFameData(data) {
  try {
    window.localStorage.setItem(HALL_OF_FAME_STORAGE_KEY, JSON.stringify(data));
  } catch (error) {
    console.error("Failed to save hall of fame data", error);
  }
}

function getHallOfFameKey(challengeId, level) {
  return `${challengeId}::${level}`;
}

function isBetterHallOfFameRun(candidate, existing) {
  const normalizedExisting = normalizeHallOfFameEntry(
    getHallOfFameKey(candidate.challengeId, candidate.level),
    existing
  );

  if (!normalizedExisting) {
    return true;
  }

  if (candidate.roundsCleared !== normalizedExisting.roundsCleared) {
    return candidate.roundsCleared > normalizedExisting.roundsCleared;
  }

  return candidate.asteroidsDestroyed > normalizedExisting.asteroidsDestroyed;
}

function renderHallOfFame() {
  const entries = Object.values(getHallOfFameData()).sort((left, right) => {
    if (left.challengeLabel !== right.challengeLabel) {
      return left.challengeLabel.localeCompare(right.challengeLabel);
    }
    return left.level - right.level;
  });

  hallOfFameMessage.textContent = "Best progress for each challenge and level.";
  hallOfFameList.innerHTML = "";

  if (entries.length === 0) {
    const emptyState = document.createElement("div");
    emptyState.className = "hall-of-fame-empty";
    emptyState.textContent = "No hall of fame entries yet. Finish a run to set the first mark.";
    hallOfFameList.appendChild(emptyState);
    return;
  }

  entries.forEach((entry) => {
    const item = document.createElement("div");
    item.className = "hall-of-fame-entry";

    const title = document.createElement("strong");
    title.textContent = `${entry.challengeLabel} - Level ${entry.level}`;

    const player = document.createElement("span");
    player.textContent = `Best run: ${entry.playerName}`;

    const progress = document.createElement("span");
    progress.textContent = `Rounds ${entry.roundsCleared}, Asteroids ${entry.asteroidsDestroyed}`;

    item.appendChild(title);
    item.appendChild(player);
    item.appendChild(progress);
    hallOfFameList.appendChild(item);
  });
}

function openHallOfFame() {
  renderHallOfFame();
  hallOfFameScreen.classList.add("visible");
}

function closeHallOfFame() {
  hallOfFameScreen.classList.remove("visible");
}

function maybeAddHallOfFameEntry(completedRounds) {
  if (!activeChallenge) {
    return false;
  }

  const hallOfFameData = getHallOfFameData();
  const key = getHallOfFameKey(activeChallenge.id, selectedLevel);
  const candidate = {
    challengeId: activeChallenge.id,
    challengeLabel: activeChallenge.label,
    level: selectedLevel,
    roundsCleared: completedRounds,
    asteroidsDestroyed: asteroidsDestroyedThisRun
  };

  if (!isBetterHallOfFameRun(candidate, hallOfFameData[key])) {
    return false;
  }

  const playerName = window.prompt(
    "Parent or guardian: if this run should go into the Hall of Fame, enter a name or initials.",
    ""
  );

  if (!playerName || !playerName.trim()) {
    return false;
  }

  hallOfFameData[key] = {
    ...candidate,
    playerName: playerName.trim()
  };
  saveHallOfFameData(hallOfFameData);
  return true;
}

function showSetupScreen() {
  if (animation) {
    cancelAnimationFrame(animation);
    animation = null;
  }

  gameState = "setup";
  round = 1;
  activeChallenge = null;
  asteroids = [];
  cooldown = false;
  buildingsReady();
  asteroidsComing = initialRoundAsteroids;
  closeHallOfFame();
  updateSetupFieldVisibility();
  resizeCanvas();
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  setOverlay(
    "Setup",
    "Pick a challenge, rounds, and level, then press start.",
    "Start",
    startInitialGame,
    { showSetupControls: true, secondaryLabel: "Hall of Fame", secondaryAction: openHallOfFame }
  );
}

function buildingsReady() {
  combat.clear();
  combat.resetCity();
}

function spawnAsteroid() {
  if (!activeChallenge) {
    return;
  }

  const problem = activeChallenge.generateProblem();
  const x = Math.random() * Math.max(canvas.width - 80, 80) + 40;
  const asteroid = new Asteroid(problem, x, ROCK_SPAWN_Y);
  asteroids.push(asteroid);
  asteroidsComing -= 1;
  updateHud();
}

function renderAnswerColumn(container, values) {
  container.innerHTML = "";
  container.style.gridTemplateRows = `repeat(${ANSWER_BUTTONS_PER_COLUMN}, minmax(0, 1fr))`;

  Array.from({ length: ANSWER_BUTTONS_PER_COLUMN }, (_, index) => values[index] ?? null).forEach((answer) => {
    if (answer === null) {
      const spacer = document.createElement("div");
      spacer.className = "answer-spacer";
      spacer.setAttribute("aria-hidden", "true");
      container.appendChild(spacer);
      return;
    }

    const button = document.createElement("button");
    button.className = "answer-button";
    button.textContent = answer;
    button.disabled = gameState !== "playing" || cooldown;
    button.onclick = () => handleAnswer(answer);
    container.appendChild(button);
  });
}

function renderAnswers() {
  renderAnswerColumn(leftAnswersDiv, currentAnswerValues.slice(0, ANSWER_BUTTONS_PER_COLUMN));
  renderAnswerColumn(rightAnswersDiv, currentAnswerValues.slice(ANSWER_BUTTONS_PER_COLUMN, ANSWER_BUTTONS_PER_COLUMN * 2));
}

function startRound() {
  resizeCanvas();
  asteroids = [];
  cooldown = false;
  paused = false;
  pauseBtn.textContent = "Pause";
  gameState = "playing";
  buildingsReady();
  asteroidsComing = totalAsteroidsThisRound;
  lastAsteroidTime = performance.now();
  lastFxTime = performance.now();
  closeHallOfFame();
  hideOverlay();
  renderAnswers();
  updateHud();

  if (animation) {
    cancelAnimationFrame(animation);
  }
  animation = requestAnimationFrame(updateGame);
}

function startInitialGame() {
  resumeSharedAudio();

  const setupValues = readSetupValues();
  selectedRoundCount = setupValues.roundCount;
  applyLevelSettings(setupValues.level);
  activeChallenge = stagedChallenge || createChallengeFromSetup(setupValues);
  if (!activeChallenge) {
    return;
  }

  currentAnswerValues = activeChallenge.answerValues;
  round = 1;
  totalAsteroidsThisRound = initialRoundAsteroids;
  asteroidsDestroyedThisRun = 0;
  startRound();
}

function startNextRound() {
  resumeSharedAudio();

  if (!activeChallenge) {
    activeChallenge = createChallengeFromSetup();
  }

  if (!activeChallenge) {
    return;
  }

  currentAnswerValues = activeChallenge.answerValues;
  round += 1;
  totalAsteroidsThisRound += 2;
  applyLevelSettings(selectedLevel);
  startRound();
}

function endRound(title, message, buttonLabel, action, options = {}) {
  gameState = title === "Game Over" ? "lost" : "won";
  if (animation) {
    cancelAnimationFrame(animation);
    animation = null;
  }
  pauseBtn.textContent = "Pause";
  renderAnswers();
  setOverlay(title, message, buttonLabel, action, options);
}

let sharedAudioContext = null;

function getSharedAudioContext() {
  const AudioContextCtor = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextCtor) {
    return null;
  }

  if (!sharedAudioContext || sharedAudioContext.state === "closed") {
    sharedAudioContext = new AudioContextCtor();
  }

  return sharedAudioContext;
}

function resumeSharedAudio() {
  const audioCtx = getSharedAudioContext();
  if (!audioCtx) {
    return null;
  }

  if (audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }

  return audioCtx;
}

function handleAnswer(answer) {
  if (gameState !== "playing" || cooldown) {
    return;
  }

  resumeSharedAudio();

  const target = asteroids.find((asteroid) => !asteroid.destroyed && asteroid.alive && asteroid.problem.answer === answer);
  if (target) {
    target.destroyed = true;
    asteroidsDestroyedThisRun += 1;
    renderAnswers();
    combat.fire(target);
    return;
  }

  cooldown = true;
  combat.miss();
  renderAnswers();
  playLaserMissSound();
  setTimeout(() => {
    cooldown = false;
    renderAnswers();
  }, 1000);
}

function playLaserMissSound() {
  const audioCtx = resumeSharedAudio();
  if (!audioCtx) {
    return;
  }

  const oscillator = audioCtx.createOscillator();
  const gain = audioCtx.createGain();

  oscillator.type = "sawtooth";
  oscillator.frequency.setValueAtTime(200, audioCtx.currentTime);
  oscillator.frequency.exponentialRampToValueAtTime(1000, audioCtx.currentTime + 0.75);

  gain.gain.setValueAtTime(0.2, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.75);

  oscillator.connect(gain);
  gain.connect(audioCtx.destination);

  oscillator.start();
  oscillator.stop(audioCtx.currentTime + 0.75);
}

function playVictorySong() {
  const audioCtx = resumeSharedAudio();
  if (!audioCtx) {
    return;
  }

  const now = audioCtx.currentTime;
  const melody = [
    { note: 523.25, duration: 0.3 },
    { note: 659.25, duration: 0.3 },
    { note: 783.99, duration: 0.3 },
    { note: 1046.5, duration: 0.3 },
    { note: 880, duration: 0.3 },
    { note: 987.77, duration: 0.3 },
    { note: 1046.5, duration: 0.6 }
  ];

  let time = now;
  melody.forEach(({ note, duration }) => {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();

    osc.type = "square";
    osc.frequency.setValueAtTime(note, time);

    gain.gain.setValueAtTime(0.2, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + duration);

    osc.connect(gain).connect(audioCtx.destination);
    osc.start(time);
    osc.stop(time + duration);
    time += duration;
  });
}

function playDefeatSong() {
  const audioCtx = resumeSharedAudio();
  if (!audioCtx) {
    return;
  }

  const now = audioCtx.currentTime;
  const melody = [
    { note: 880, duration: 0.3 },
    { note: 783.99, duration: 0.3 },
    { note: 698.46, duration: 0.3 },
    { note: 659.25, duration: 0.3 },
    { note: 440, duration: 0.6 }
  ];

  let time = now;
  melody.forEach(({ note, duration }) => {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();

    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(note, time);

    gain.gain.setValueAtTime(0.2, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + duration);

    osc.connect(gain).connect(audioCtx.destination);
    osc.start(time);
    osc.stop(time + duration);
    time += duration;
  });
}

function updateGame(timestamp) {
  if (gameState !== "playing") {
    return;
  }

  const dt = Math.min(0.033, lastFxTime ? (timestamp - lastFxTime) / 1000 : 0.016);
  lastFxTime = timestamp;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  for (let i = asteroids.length - 1; i >= 0; i -= 1) {
    const asteroid = asteroids[i];
    asteroid.update(dt);

    if (!asteroid.destroyed && asteroid.alive && asteroid.y > canvas.height) {
      combat.hitCity();
      asteroids.splice(i, 1);
      updateHud();
      continue;
    }

    if (!asteroid.alive) {
      asteroids.splice(i, 1);
    }
  }

  const flying = asteroids.filter((asteroid) => asteroid.alive && !asteroid.breaking);
  combat.update(dt, flying);
  drawScene();
  updateHud();

  if (combat.aliveCount() <= 0) {
    playDefeatSong();
    maybeAddHallOfFameEntry(round - 1);
    endRound(
      "Game Over",
      `You reached round ${Math.max(1, round)} on level ${selectedLevel}. Head back to setup to try again.`,
      "Back to setup",
      showSetupScreen,
      { secondaryLabel: "Hall of Fame", secondaryAction: openHallOfFame }
    );
    return;
  }

  if (asteroidsComing + asteroids.length <= 0) {
    playVictorySong();
    if (round >= selectedRoundCount) {
      maybeAddHallOfFameEntry(selectedRoundCount);
      endRound(
        "Mission Complete",
        `${getFinalVictoryMessage()} You finished all ${selectedRoundCount} rounds on level ${selectedLevel}.`,
        "Back to setup",
        showSetupScreen,
        { secondaryLabel: "Hall of Fame", secondaryAction: openHallOfFame }
      );
    } else {
      endRound(
        "Round Cleared",
        `${getEncouragingMessage()} Round ${round} of ${selectedRoundCount} is complete.`,
        "Next round",
        startNextRound
      );
    }
    return;
  }

  if (timestamp - lastAsteroidTime > roundSpawnInterval && asteroids.length < config.maxAsteroids && asteroidsComing > 0) {
    spawnAsteroid();
    lastAsteroidTime = timestamp;
  }

  animation = requestAnimationFrame(updateGame);
}

function resumeFromPause() {
  paused = false;
  gameState = "playing";
  hideOverlay();
  pauseBtn.textContent = "Pause";
  lastAsteroidTime = performance.now();
  lastFxTime = performance.now();
  renderAnswers();
  animation = requestAnimationFrame(updateGame);
}

pauseBtn.onclick = () => {
  if (gameState !== "playing" && gameState !== "paused") {
    return;
  }

  if (gameState === "playing") {
    paused = true;
    gameState = "paused";
    if (animation) {
      cancelAnimationFrame(animation);
      animation = null;
    }
    setOverlay("Paused", "Game paused.", "Resume", resumeFromPause);
    pauseBtn.textContent = "Resume";
    renderAnswers();
    return;
  }

  resumeFromPause();
};

window.addEventListener("resize", fitToVisibleScreen);
if (window.visualViewport) {
  window.visualViewport.addEventListener("resize", fitToVisibleScreen);
  window.visualViewport.addEventListener("scroll", fitToVisibleScreen);
}

renderAnswers();
fitToVisibleScreen();
updateHud();
initializeSetupControls();
showSetupScreen();
