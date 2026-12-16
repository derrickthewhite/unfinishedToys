(function (root, factory) {
    if (typeof module !== 'undefined' && module.exports) {
        module.exports = factory(require('../data.js'), require('./blue-noise.js'));
        return;
    }
    root.HordesGameModes = factory(root.HordesData, root.HordesBlueNoise);
}(typeof globalThis !== 'undefined' ? globalThis : this, function (data, blueNoise) {
    const SEASONS = Object.freeze(['spring', 'summer', 'fall', 'winter']);
    let restoredRandom = null;

    function normalizeCompetitionSeed(value) {
        const seed = Math.floor(Number(value));
        if (!Number.isFinite(seed) || seed <= 0) {
            return (Math.floor(Math.random() * 1000000000) || 1) >>> 0;
        }
        return seed >>> 0;
    }
    const GAME_MODES = Object.freeze([
        {
            id: 'hotseat',
            title: 'Hotseat Game',
            summary: 'One battle. Two humans at the same table.',
            kind: 'battle',
            controllers: { 'player-1': 'local', 'player-2': 'local' }
        },
        {
            id: 'single',
            title: 'Single Game',
            summary: 'One battle against the computer.',
            kind: 'battle',
            controllers: { 'player-1': 'local', 'player-2': 'computer' }
        },
        {
            id: 'load',
            title: 'Load Game',
            summary: 'Open a saved setup or battle.',
            kind: 'load'
        },
        {
            id: 'ai-competition',
            title: 'AI Competition',
            summary: 'One battle. Two computer armies.',
            kind: 'battle',
            controllers: { 'player-1': 'computer', 'player-2': 'computer' }
        },
        {
            id: 'gauntlet',
            title: 'Gauntlet',
            summary: 'Build one army, then fight a random computer force for every faction.',
            kind: 'gauntlet',
            controllers: { 'player-1': 'local', 'player-2': 'computer' }
        },
        {
            id: 'ai-analysis',
            title: 'AI Analysis',
            summary: 'Roll armies for every faction and play each army against each other army.',
            kind: 'analysis'
        },
        {
            id: 'campaign',
            title: 'Campaign',
            summary: 'A scripted campaign. Not built yet.',
            kind: 'stub'
        },
        {
            id: 'sandbox',
            title: 'Sandbox Campaign',
            summary: 'A living map of provinces, seasons, and marching armies.',
            kind: 'sandbox'
        }
    ]);

    function neighborsOf(graph, nodeId) {
        const next = [];
        (graph.edges || []).forEach((edge) => {
            if (edge.source === nodeId) {
                next.push(edge.target);
            } else if (edge.target === nodeId) {
                next.push(edge.source);
            }
        });
        return next;
    }

    function distanceSq(a, b) {
        const dx = a.x - b.x;
        const dy = a.y - b.y;
        return (dx * dx) + (dy * dy);
    }

    function install(ModesPrototype) {
        Object.assign(ModesPrototype.prototype, {
            getGameModeCatalog() {
                return GAME_MODES;
            },

            getGameMode(id) {
                return GAME_MODES.find((mode) => mode.id === id) || null;
            },

            getSelectedGameMode() {
                return this.getGameMode(this.state.setup?.gameMode);
            },

            selectGameMode(modeId) {
                const mode = this.getGameMode(modeId);
                if (!mode) {
                    return false;
                }
                if (mode.kind === 'load') {
                    this.openStorageModal();
                    return true;
                }
                if (!this.state.setup) {
                    this.state.setup = {
                        armies: this.createArmyDrafts(),
                        confirmation: null,
                        terrain: null,
                        deployment: null,
                        defenderChoice: 'coin-flip'
                    };
                }
                this.state.setup.gameMode = mode.id;
                this.state.setup.armies = this.createArmyDrafts();
                this.state.setup.stub = null;
                this.state.setup.gauntlet = null;
                this.state.setup.sandbox = null;
                this.state.setup.sandboxBattle = null;
                this.state.players = this.createDefaultPlayers();
                if (mode.kind === 'stub') {
                    this.state.setup.stub = {
                        title: mode.title,
                        body: mode.summary
                    };
                    this.state.setupStage = 'mode-stub';
                    this.updateStatus(`${mode.title} is a stub.`);
                    return true;
                }
                if (mode.kind === 'sandbox') {
                    this.beginSandboxCampaign();
                    return true;
                }
                if (mode.kind === 'analysis') {
                    this.beginAiAnalysis();
                    return true;
                }
                this.applyBattleModeControllers(mode);
                if (mode.kind === 'gauntlet') {
                    this.beginGauntletSetup();
                }
                if (mode.id === 'ai-competition') {
                    this.beginAiCompetitionSetup();
                }
                this.state.setupStage = 'army-builder';
                this.updateStatus('Build the armies for this battle.');
                return true;
            },

            applyBattleModeControllers(mode) {
                const controllers = mode?.controllers || {};
                data.PLAYER_IDS.forEach((playerId) => {
                    if (controllers[playerId]) {
                        this.state.players[playerId].controller = data.normalizeController(controllers[playerId]);
                    }
                });
            },

            returnToModeSelect() {
                this.clearCompetitionRandom();
                this.state.setupStage = 'mode-select';
                if (this.state.setup) {
                    this.state.setup.confirmation = null;
                    this.state.setup.stub = null;
                }
                this.updateStatus('Choose a kind of game.');
                return true;
            },

            beginAiCompetitionSetup() {
                this.clearCompetitionRandom();
                data.PLAYER_IDS.forEach((playerId) => {
                    this.state.players[playerId].faction = data.RANDOM_IDENTITY;
                    const draft = this.getArmyDraft(playerId);
                    draft.random = true;
                    draft.counts = {};
                    draft.generalType = null;
                });
                this.state.setup.competitionSeed = normalizeCompetitionSeed(null);
            },

            readCompetitionSeed() {
                return normalizeCompetitionSeed(this.state.setup?.competitionSeed);
            },

            setCompetitionSeed(value) {
                if (!this.state.setup) {
                    return;
                }
                this.state.setup.competitionSeed = normalizeCompetitionSeed(value);
            },

            installCompetitionRandom() {
                if (this.state.setup?.gameMode !== 'ai-competition' || this.state.setup.competitionRandomInstalled) {
                    return;
                }
                const seed = this.readCompetitionSeed();
                this.state.setup.competitionSeed = seed;
                if (!restoredRandom) {
                    restoredRandom = Math.random;
                }
                Math.random = blueNoise.mulberry32(seed);
                this.state.setup.competitionRandomInstalled = true;
            },

            installCompetitionArmy(playerId, army) {
                const player = this.state.players[playerId];
                player.faction = army.faction;
                player.colorId = playerId === 'player-1' ? 'blue' : 'red';
                player.controller = 'computer';
                const draft = this.getArmyDraft(playerId);
                draft.random = false;
                draft.counts = { ...(army.counts || {}) };
                draft.generalType = army.generalType || null;
            },

            settleCompetitionReplay() {
                const replay = this.state.setup?.competitionReplay;
                if (!replay || replay.settled || this.state.setup?.gameMode !== 'ai-competition') {
                    return;
                }
                const defender = Math.random() < 0.5 ? replay.home : replay.away;
                const attacker = defender === replay.home ? replay.away : replay.home;
                this.installCompetitionArmy('player-1', defender);
                this.installCompetitionArmy('player-2', attacker);
                this.state.setup.defenderChoice = 'player-1';
                replay.settled = true;
            },

            beginCompetitionReplay(replay) {
                if (!replay?.home || !replay?.away || !replay.seed) {
                    return;
                }
                this.selectGameMode('ai-competition');
                const seed = normalizeCompetitionSeed(replay.seed);
                this.state.setup.competitionSeed = seed;
                this.state.setup.competitionReplay = {
                    home: replay.home,
                    away: replay.away,
                    settled: false
                };
                this.installCompetitionArmy('player-1', replay.home);
                this.installCompetitionArmy('player-2', replay.away);
                this.state.setup.defenderChoice = 'coin-flip';
                this.state.setup.confirmation = 'armies';
                this.confirmSetupStage();
                this.updateStatus(`AI competition. Seed ${seed}.`);
            },

            clearCompetitionRandom() {
                if (restoredRandom) {
                    Math.random = restoredRandom;
                    restoredRandom = null;
                }
                if (this.state.setup) {
                    this.state.setup.competitionRandomInstalled = false;
                }
            },

            beginGauntletSetup() {
                const opponents = [...data.FACTIONS];
                this.state.setup.gauntlet = {
                    opponents,
                    index: 0,
                    results: [],
                    player: null
                };
                this.state.players['player-2'].controller = 'computer';
                this.state.players['player-2'].faction = opponents[0];
                this.getArmyDraft('player-2').random = true;
                this.getArmyDraft('player-2').counts = {};
            },

            snapshotGauntletPlayer() {
                const gauntlet = this.state.setup?.gauntlet;
                if (!gauntlet) {
                    return;
                }
                const player = this.state.players['player-1'];
                gauntlet.player = {
                    colorId: player.colorId,
                    faction: player.faction,
                    counts: { ...(this.getArmyDraft('player-1').counts || {}) },
                    generalType: this.getArmyDraft('player-1').generalType || null
                };
            },

            isGauntletMode() {
                return this.state.setup?.gameMode === 'gauntlet' && Boolean(this.state.setup.gauntlet);
            },

            hasGauntletBattlesRemaining() {
                const gauntlet = this.state.setup?.gauntlet;
                return Boolean(gauntlet && gauntlet.index < gauntlet.opponents.length - 1);
            },

            continueGauntlet() {
                const gauntlet = this.state.setup?.gauntlet;
                if (!gauntlet || !this.state.victory) {
                    return false;
                }
                gauntlet.results.push({
                    opponent: gauntlet.opponents[gauntlet.index],
                    winnerPlayerId: this.state.victory.winnerPlayerId
                });
                if (!this.hasGauntletBattlesRemaining()) {
                    this.state.setup.stub = {
                        title: 'Gauntlet Complete',
                        body: gauntlet.results.map((entry) => {
                            const won = entry.winnerPlayerId === 'player-1' ? 'won' : 'lost';
                            return `${won} against ${entry.opponent}`;
                        }).join('. ') + '.'
                    };
                    this.state.setupStage = 'mode-stub';
                    this.state.victory = null;
                    this.state.victoryModalDismissed = false;
                    this.state.units = [];
                    this.state.terrain = { roads: [], features: [] };
                    this.syncUiFromState();
                    this.updateStatus('The gauntlet is finished.');
                    return true;
                }
                gauntlet.index += 1;
                this.prepareNextGauntletBattle();
                return true;
            },

            prepareNextGauntletBattle() {
                const gauntlet = this.state.setup.gauntlet;
                const player = gauntlet.player || {
                    colorId: this.state.players['player-1'].colorId,
                    faction: this.state.players['player-1'].faction,
                    counts: { ...(this.getArmyDraft('player-1').counts || {}) },
                    generalType: this.getArmyDraft('player-1').generalType || null
                };
                this.nextUnitId = 1;
                this.state.units = [];
                this.state.reserveUnits = [];
                this.state.losses = { 'player-1': [], 'player-2': [] };
                this.state.terrain = { roads: [], features: [] };
                this.state.victory = null;
                this.state.victoryModalDismissed = false;
                this.state.draft = null;
                this.state.formUp = null;
                this.state.shooting = null;
                this.state.melee = null;
                this.state.combatResolution = null;
                this.state.mode = 'edit';
                this.state.players['player-1'].colorId = player.colorId;
                this.state.players['player-1'].faction = player.faction;
                this.state.players['player-1'].controller = 'local';
                this.getArmyDraft('player-1').counts = { ...player.counts };
                this.getArmyDraft('player-1').random = false;
                this.getArmyDraft('player-1').generalType = player.generalType || null;
                this.state.players['player-2'].controller = 'computer';
                this.state.players['player-2'].faction = gauntlet.opponents[gauntlet.index];
                this.getArmyDraft('player-2').random = true;
                this.getArmyDraft('player-2').counts = {};
                this.chooseRandomArmy('player-2');
                this.getArmyDraft('player-2').random = false;
                this.state.setup.confirmation = null;
                this.state.setup.terrain = null;
                this.state.setup.deployment = null;
                this.initializeTerrainPlacement();
                this.state.setupStage = 'terrain-placement';
                this.updateStatus(`Gauntlet battle ${gauntlet.index + 1} of ${gauntlet.opponents.length}: ${gauntlet.opponents[gauntlet.index]}.`);
                this.scheduleControllerAction();
            },

            beginSandboxCampaign(seed = 20261117) {
                this.state.setup.sandbox = this.createSandboxCampaign(seed);
                this.state.setupStage = 'sandbox';
                this.updateStatus('Sandbox campaign. Click a capital to command that faction.');
            },

            createSandboxCampaign(seed) {
                const random = blueNoise.mulberry32(seed);
                const graph = blueNoise.generateBlueNoiseGraph({ random });
                const nodes = graph.nodes.map((node) => ({
                    ...node,
                    kind: 'land',
                    faction: null,
                    owner: null,
                    militia: 1,
                    capital: false
                }));
                const waterCount = Math.max(4, Math.round(nodes.length * 0.12));
                const byY = [...nodes].sort((left, right) => left.y - right.y);
                byY.slice(0, waterCount).forEach((node) => {
                    node.kind = 'water';
                });
                const land = nodes.filter((node) => node.kind !== 'water');
                const capitals = [];
                if (land.length) {
                    capitals.push(land[Math.floor(random() * land.length)]);
                }
                while (capitals.length < data.FACTIONS.length && capitals.length < land.length) {
                    let best = null;
                    let bestScore = -1;
                    land.forEach((node) => {
                        if (capitals.includes(node)) {
                            return;
                        }
                        const score = Math.min(...capitals.map((capital) => distanceSq(node, capital)));
                        if (score > bestScore) {
                            best = node;
                            bestScore = score;
                        }
                    });
                    if (!best) {
                        break;
                    }
                    capitals.push(best);
                }
                capitals.forEach((node, index) => {
                    node.faction = data.FACTIONS[index];
                    node.owner = node.faction;
                    node.capital = true;
                    node.militia = 3;
                });
                land.forEach((node) => {
                    if (node.capital) {
                        return;
                    }
                    let nearest = capitals[0];
                    let nearestDist = Infinity;
                    capitals.forEach((capital) => {
                        const dist = distanceSq(node, capital);
                        if (dist < nearestDist) {
                            nearest = capital;
                            nearestDist = dist;
                        }
                    });
                    node.faction = nearest.faction;
                    node.owner = null;
                    node.militia = 1 + Math.floor(random() * 3);
                });
                const armies = capitals.map((node, index) => ({
                    id: `army-${node.faction}`,
                    faction: node.faction,
                    nodeId: node.id,
                    controller: 'computer',
                    colorId: Object.keys(data.PLAYER_COLORS)[index % Object.keys(data.PLAYER_COLORS).length],
                    counts: {}
                }));
                return {
                    seed,
                    graph: { bounds: graph.bounds, edges: graph.edges },
                    nodes,
                    armies,
                    playerFaction: null,
                    seasonIndex: 0,
                    year: 1,
                    selectedArmyId: null,
                    movedArmyIds: [],
                    recruit: null
                };
            },

            getSandbox() {
                return this.state.setup?.sandbox || null;
            },

            getSandboxSeason() {
                return SEASONS[this.getSandbox()?.seasonIndex || 0] || 'spring';
            },

            isSandboxWinter() {
                return this.getSandboxSeason() === 'winter';
            },

            getSandboxNode(nodeId) {
                return this.getSandbox()?.nodes.find((node) => node.id === nodeId) || null;
            },

            getSandboxArmyAt(nodeId) {
                return this.getSandbox()?.armies.find((army) => army.nodeId === nodeId) || null;
            },

            getSandboxPlayerArmy() {
                const sandbox = this.getSandbox();
                if (!sandbox?.playerFaction) {
                    return null;
                }
                return sandbox.armies.find((army) => army.faction === sandbox.playerFaction) || null;
            },

            claimSandboxFaction(faction) {
                const sandbox = this.getSandbox();
                if (!sandbox || sandbox.playerFaction) {
                    return false;
                }
                const army = sandbox.armies.find((entry) => entry.faction === faction);
                if (!army) {
                    return false;
                }
                sandbox.playerFaction = faction;
                army.controller = 'local';
                this.state.players['player-1'].faction = faction;
                this.state.players['player-1'].colorId = army.colorId;
                this.state.players['player-1'].controller = 'local';
                this.chooseRandomArmy('player-1');
                army.counts = { ...(this.getArmyDraft('player-1').counts || {}) };
                sandbox.armies.forEach((entry) => {
                    if (entry.id === army.id) {
                        return;
                    }
                    this.state.players['player-2'].faction = entry.faction;
                    this.chooseRandomArmy('player-2');
                    entry.counts = { ...(this.getArmyDraft('player-2').counts || {}) };
                });
                this.updateStatus(`You command ${faction}. Move up to two provinces each fighting season.`);
                this.syncUiFromState();
                return true;
            },

            getSandboxLegalDestinations(army) {
                const sandbox = this.getSandbox();
                if (!sandbox || !army || this.isSandboxWinter()) {
                    return [];
                }
                const graph = { edges: sandbox.graph.edges };
                const visited = new Map([[army.nodeId, 0]]);
                const queue = [army.nodeId];
                const legal = [];
                while (queue.length) {
                    const current = queue.shift();
                    const depth = visited.get(current);
                    if (depth >= 2) {
                        continue;
                    }
                    neighborsOf(graph, current).forEach((nextId) => {
                        if (visited.has(nextId)) {
                            return;
                        }
                        const node = this.getSandboxNode(nextId);
                        if (!node || node.kind === 'water') {
                            return;
                        }
                        const occupant = this.getSandboxArmyAt(nextId);
                        if (depth === 0 && occupant && occupant.faction !== army.faction) {
                            visited.set(nextId, depth + 1);
                            legal.push(nextId);
                            return;
                        }
                        if (occupant && occupant.faction !== army.faction && depth > 0) {
                            visited.set(nextId, depth + 1);
                            legal.push(nextId);
                            return;
                        }
                        if (occupant && occupant.faction === army.faction) {
                            return;
                        }
                        visited.set(nextId, depth + 1);
                        queue.push(nextId);
                        const unowned = !node.owner;
                        const enemyArmy = Boolean(occupant && occupant.faction !== army.faction);
                        if (unowned || enemyArmy) {
                            legal.push(nextId);
                        }
                    });
                }
                return [...new Set(legal)];
            },

            moveSandboxArmy(armyId, nodeId) {
                const sandbox = this.getSandbox();
                const army = sandbox?.armies.find((entry) => entry.id === armyId);
                if (!sandbox || !army || sandbox.movedArmyIds.includes(armyId)) {
                    return false;
                }
                const legal = this.getSandboxLegalDestinations(army);
                if (!legal.includes(nodeId)) {
                    this.updateStatus('That province is not a legal end of a two-space march.');
                    return false;
                }
                const occupant = this.getSandboxArmyAt(nodeId);
                if (occupant && occupant.faction !== army.faction) {
                    return this.beginSandboxBattle(army, occupant, nodeId);
                }
                army.nodeId = nodeId;
                sandbox.movedArmyIds.push(armyId);
                sandbox.selectedArmyId = null;
                this.updateStatus(`${army.faction} marches.`);
                this.syncUiFromState();
                return true;
            },

            beginSandboxBattle(attacker, defender, nodeId) {
                const sandbox = this.getSandbox();
                sandbox.sandboxReturn = true;
                this.state.setup.sandboxBattle = {
                    nodeId,
                    attackerId: attacker.id,
                    defenderId: defender.id
                };
                const playerIsAttacker = attacker.faction === sandbox.playerFaction;
                const playerArmy = playerIsAttacker ? attacker : defender;
                const enemyArmy = playerIsAttacker ? defender : attacker;
                this.state.players['player-1'].faction = playerArmy.faction;
                this.state.players['player-1'].colorId = playerArmy.colorId;
                this.state.players['player-1'].controller = 'local';
                this.state.players['player-2'].faction = enemyArmy.faction;
                this.state.players['player-2'].colorId = enemyArmy.colorId;
                this.state.players['player-2'].controller = 'computer';
                this.getArmyDraft('player-1').counts = { ...(playerArmy.counts || {}) };
                this.getArmyDraft('player-1').random = false;
                this.getArmyDraft('player-2').counts = { ...(enemyArmy.counts || {}) };
                this.getArmyDraft('player-2').random = false;
                if (!Object.keys(this.getArmyDraft('player-1').counts).length) {
                    this.chooseRandomArmy('player-1');
                    playerArmy.counts = { ...(this.getArmyDraft('player-1').counts || {}) };
                }
                if (!Object.keys(this.getArmyDraft('player-2').counts).length) {
                    this.chooseRandomArmy('player-2');
                    enemyArmy.counts = { ...(this.getArmyDraft('player-2').counts || {}) };
                }
                this.state.units = [];
                this.state.reserveUnits = [];
                this.state.losses = { 'player-1': [], 'player-2': [] };
                this.state.victory = null;
                this.state.mode = 'edit';
                this.initializeTerrainPlacement();
                this.state.setupStage = 'terrain-placement';
                this.updateStatus(`Battle in the field: ${attacker.faction} against ${defender.faction}.`);
                this.scheduleControllerAction();
                return true;
            },

            returnToSandboxFromBattle() {
                const sandbox = this.getSandbox();
                const battle = this.state.setup?.sandboxBattle;
                if (!sandbox || !battle || !this.state.victory) {
                    this.state.setupStage = 'sandbox';
                    this.syncUiFromState();
                    return false;
                }
                const winnerIsPlayer = this.state.victory.winnerPlayerId === 'player-1';
                const playerFaction = sandbox.playerFaction;
                const attacker = sandbox.armies.find((army) => army.id === battle.attackerId);
                const defender = sandbox.armies.find((army) => army.id === battle.defenderId);
                const playerWonAttacker = attacker && attacker.faction === playerFaction;
                const attackerWins = (playerWonAttacker && winnerIsPlayer) || (!playerWonAttacker && !winnerIsPlayer);
                const winner = attackerWins ? attacker : defender;
                const loser = attackerWins ? defender : attacker;
                if (winner) {
                    winner.nodeId = battle.nodeId;
                    winner.counts = { ...(this.getArmyDraft(winner.faction === playerFaction ? 'player-1' : 'player-2').counts || winner.counts) };
                }
                if (loser) {
                    const capital = sandbox.nodes.find((node) => node.capital && node.faction === loser.faction);
                    const capitalFree = capital && !sandbox.armies.some((army) => army.nodeId === capital.id && army.id !== loser.id);
                    if (capital && capitalFree) {
                        loser.nodeId = capital.id;
                    } else {
                        sandbox.armies = sandbox.armies.filter((army) => army.id !== loser.id);
                    }
                }
                sandbox.movedArmyIds.push(winner?.id, loser?.id);
                sandbox.selectedArmyId = null;
                this.state.setup.sandboxBattle = null;
                this.state.victory = null;
                this.state.victoryModalDismissed = false;
                this.state.units = [];
                this.state.terrain = { roads: [], features: [] };
                this.state.setupStage = 'sandbox';
                this.updateStatus('The field is settled. The campaign continues.');
                this.syncUiFromState();
                return true;
            },

            endSandboxSeason() {
                const sandbox = this.getSandbox();
                if (!sandbox || !sandbox.playerFaction) {
                    return false;
                }
                this.resolveSandboxComputerMoves();
                if (this.state.setup?.sandboxBattle) {
                    return true;
                }
                sandbox.seasonIndex = (sandbox.seasonIndex + 1) % SEASONS.length;
                if (sandbox.seasonIndex === 0) {
                    sandbox.year += 1;
                }
                sandbox.movedArmyIds = [];
                sandbox.selectedArmyId = null;
                if (this.isSandboxWinter()) {
                    this.resolveSandboxWinter();
                }
                this.syncUiFromState();
                this.updateStatus(`${this.getSandboxSeason()} of year ${sandbox.year}.`);
                return true;
            },

            resolveSandboxComputerMoves() {
                const sandbox = this.getSandbox();
                if (!sandbox || this.isSandboxWinter()) {
                    return;
                }
                sandbox.armies.forEach((army) => {
                    if (army.faction === sandbox.playerFaction || sandbox.movedArmyIds.includes(army.id)) {
                        return;
                    }
                    const destinations = this.getSandboxLegalDestinations(army);
                    if (!destinations.length) {
                        return;
                    }
                    const playerArmy = this.getSandboxPlayerArmy();
                    const attack = playerArmy ? destinations.find((nodeId) => this.getSandboxArmyAt(nodeId)?.id === playerArmy.id) : null;
                    const target = attack || destinations[0];
                    const occupant = this.getSandboxArmyAt(target);
                    if (occupant && occupant.faction !== army.faction) {
                        if (occupant.faction === sandbox.playerFaction) {
                            this.beginSandboxBattle(army, occupant, target);
                            return;
                        }
                        if (this.state.setup?.sandboxBattle) {
                            return;
                        }
                        sandbox.armies = sandbox.armies.filter((entry) => entry.id !== occupant.id);
                        army.nodeId = target;
                    } else {
                        army.nodeId = target;
                    }
                    sandbox.movedArmyIds.push(army.id);
                });
            },

            resolveSandboxWinter() {
                const sandbox = this.getSandbox();
                sandbox.armies.forEach((army) => {
                    const node = this.getSandboxNode(army.nodeId);
                    if (node && node.kind !== 'water') {
                        node.owner = army.faction;
                    }
                });
                sandbox.recruit = {
                    budget: this.getSandboxRecruitBudget(sandbox.playerFaction),
                    spent: 0
                };
            },

            getSandboxOwnedNodes(faction) {
                return (this.getSandbox()?.nodes || []).filter((node) => node.owner === faction && node.kind !== 'water');
            },

            getSandboxRecruitBudget(faction) {
                const owned = this.getSandboxOwnedNodes(faction);
                const capitals = owned.filter((node) => node.capital).length;
                return (owned.length * 2) + (capitals * 2);
            },

            getSandboxUnitRecruitCost(type, faction) {
                const unit = data.UNIT_TYPES[type];
                if (!unit) {
                    return Infinity;
                }
                const matches = this.getSandboxOwnedNodes(faction).some((node) => (
                    (data.FACTION_ROSTERS[node.faction] || []).includes(type)
                ));
                return matches ? unit.value : unit.value * 2;
            },

            recruitSandboxUnit(type) {
                const sandbox = this.getSandbox();
                if (!sandbox?.recruit || !sandbox.playerFaction) {
                    return false;
                }
                const cost = this.getSandboxUnitRecruitCost(type, sandbox.playerFaction);
                if (sandbox.recruit.spent + cost > sandbox.recruit.budget) {
                    this.updateStatus('Not enough winter levy for that unit.');
                    return false;
                }
                let army = this.getSandboxPlayerArmy();
                if (!army) {
                    const capital = sandbox.nodes.find((node) => node.capital && node.faction === sandbox.playerFaction);
                    if (!capital || this.getSandboxArmyAt(capital.id)) {
                        this.updateStatus('No place to raise a new army.');
                        return false;
                    }
                    army = {
                        id: `army-${sandbox.playerFaction}`,
                        faction: sandbox.playerFaction,
                        nodeId: capital.id,
                        controller: 'local',
                        colorId: this.state.players['player-1'].colorId,
                        counts: {}
                    };
                    sandbox.armies.push(army);
                }
                army.counts[type] = (army.counts[type] || 0) + 1;
                sandbox.recruit.spent += cost;
                this.updateStatus(`Raised ${type}. ${sandbox.recruit.budget - sandbox.recruit.spent} AP remain.`);
                this.syncUiFromState();
                return true;
            },

            finishSandboxWinter() {
                const sandbox = this.getSandbox();
                if (!sandbox) {
                    return false;
                }
                sandbox.recruit = null;
                sandbox.seasonIndex = 0;
                sandbox.year += 1;
                sandbox.movedArmyIds = [];
                this.updateStatus(`Spring of year ${sandbox.year}.`);
                this.syncUiFromState();
                return true;
            },

            handleSandboxPointer(event) {
                const canvas = this.ui.sandboxCanvas;
                const sandbox = this.getSandbox();
                if (!canvas || !sandbox) {
                    return;
                }
                const rect = canvas.getBoundingClientRect();
                const x = ((event.clientX - rect.left) / rect.width) * sandbox.graph.bounds.width;
                const y = ((event.clientY - rect.top) / rect.height) * sandbox.graph.bounds.height;
                let nearest = null;
                let nearestDist = 18 * 18;
                sandbox.nodes.forEach((node) => {
                    const dist = ((node.x - x) ** 2) + ((node.y - y) ** 2);
                    if (dist < nearestDist) {
                        nearest = node;
                        nearestDist = dist;
                    }
                });
                if (!nearest) {
                    sandbox.selectedArmyId = null;
                    this.syncUiFromState();
                    return;
                }
                if (!sandbox.playerFaction && nearest.capital) {
                    this.claimSandboxFaction(nearest.faction);
                    return;
                }
                const army = this.getSandboxArmyAt(nearest.id);
                const playerArmy = this.getSandboxPlayerArmy();
                if (sandbox.selectedArmyId && playerArmy && sandbox.selectedArmyId === playerArmy.id) {
                    if (this.moveSandboxArmy(playerArmy.id, nearest.id)) {
                        return;
                    }
                }
                if (army && army.faction === sandbox.playerFaction && !this.isSandboxWinter()) {
                    sandbox.selectedArmyId = army.id;
                    this.updateStatus('Choose a highlighted province to march into.');
                    this.syncUiFromState();
                    return;
                }
                sandbox.selectedArmyId = null;
                const owner = nearest.owner || 'unclaimed';
                this.updateStatus(`${nearest.kind === 'water' ? 'Water' : nearest.faction} · ${owner}${nearest.capital ? ' capital' : ''}. Militia ${nearest.militia}.`);
                this.syncUiFromState();
            },

            renderSandboxCampaign() {
                const canvas = this.ui.sandboxCanvas;
                const sandbox = this.getSandbox();
                if (!canvas || !sandbox || typeof canvas.getContext !== 'function') {
                    return;
                }
                const bounds = sandbox.graph.bounds;
                const rect = canvas.getBoundingClientRect();
                const dpr = (typeof window !== 'undefined' && window.devicePixelRatio) || 1;
                canvas.width = Math.max(1, Math.floor(rect.width * dpr));
                canvas.height = Math.max(1, Math.floor(rect.height * dpr));
                const ctx = canvas.getContext('2d');
                ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
                const scaleX = rect.width / bounds.width;
                const scaleY = rect.height / bounds.height;
                ctx.clearRect(0, 0, rect.width, rect.height);
                ctx.fillStyle = '#d8cbb6';
                ctx.fillRect(0, 0, rect.width, rect.height);
                ctx.strokeStyle = 'rgba(70, 62, 52, 0.35)';
                ctx.lineWidth = 1.4;
                sandbox.graph.edges.forEach((edge) => {
                    const a = this.getSandboxNode(edge.source);
                    const b = this.getSandboxNode(edge.target);
                    if (!a || !b) {
                        return;
                    }
                    ctx.beginPath();
                    ctx.moveTo(a.x * scaleX, a.y * scaleY);
                    ctx.lineTo(b.x * scaleX, b.y * scaleY);
                    ctx.stroke();
                });
                const selected = sandbox.armies.find((army) => army.id === sandbox.selectedArmyId);
                const legal = selected ? new Set(this.getSandboxLegalDestinations(selected)) : new Set();
                sandbox.nodes.forEach((node) => {
                    const px = node.x * scaleX;
                    const py = node.y * scaleY;
                    const colorId = Object.keys(data.PLAYER_COLORS)[Math.max(0, data.FACTIONS.indexOf(node.faction))];
                    const colors = data.PLAYER_COLORS[colorId] || data.PLAYER_COLORS.blue;
                    ctx.beginPath();
                    ctx.arc(px, py, node.capital ? 8 : 5.5, 0, Math.PI * 2);
                    if (node.kind === 'water') {
                        ctx.fillStyle = '#6f93b3';
                    } else if (node.owner) {
                        ctx.fillStyle = colors.fill;
                    } else {
                        ctx.fillStyle = 'rgba(255, 250, 241, 0.9)';
                    }
                    ctx.fill();
                    ctx.lineWidth = node.capital ? 2.4 : 1.2;
                    ctx.strokeStyle = legal.has(node.id) ? '#b2483d' : colors.stroke;
                    ctx.stroke();
                });
                sandbox.armies.forEach((army) => {
                    const node = this.getSandboxNode(army.nodeId);
                    if (!node) {
                        return;
                    }
                    const colorId = army.colorId || Object.keys(data.PLAYER_COLORS)[Math.max(0, data.FACTIONS.indexOf(army.faction))];
                    const colors = data.PLAYER_COLORS[colorId] || data.PLAYER_COLORS.blue;
                    const px = node.x * scaleX;
                    const py = node.y * scaleY;
                    ctx.beginPath();
                    ctx.arc(px, py - 14, 6, 0, Math.PI * 2);
                    ctx.fillStyle = colors.fill;
                    ctx.fill();
                    ctx.lineWidth = army.id === sandbox.selectedArmyId ? 3 : 1.5;
                    ctx.strokeStyle = '#2c2a28';
                    ctx.stroke();
                });
                if (this.ui.sandboxSeasonLabel) {
                    const season = this.getSandboxSeason();
                    this.ui.sandboxSeasonLabel.textContent = `${season.charAt(0).toUpperCase()}${season.slice(1)} · Year ${sandbox.year}`;
                }
                if (this.ui.sandboxStatus) {
                    this.ui.sandboxStatus.textContent = sandbox.playerFaction
                        ? (this.isSandboxWinter()
                            ? `Winter levy: ${(sandbox.recruit?.budget || 0) - (sandbox.recruit?.spent || 0)} AP remaining.`
                            : 'Select your army, then a highlighted province.')
                        : 'Click a capital to command that faction.';
                }
                if (this.ui.sandboxEndSeasonButton) {
                    this.ui.sandboxEndSeasonButton.hidden = !sandbox.playerFaction || this.isSandboxWinter();
                    this.ui.sandboxEndSeasonButton.textContent = 'End Season';
                }
                if (this.ui.sandboxRecruit) {
                    this.ui.sandboxRecruit.hidden = !this.isSandboxWinter() || !sandbox.playerFaction;
                    if (!this.ui.sandboxRecruit.hidden) {
                        this.renderSandboxRecruit(sandbox);
                    }
                }
            },

            renderSandboxRecruit(sandbox) {
                const host = this.ui.sandboxRecruit;
                if (!host) {
                    return;
                }
                const remaining = (sandbox.recruit?.budget || 0) - (sandbox.recruit?.spent || 0);
                const types = Object.keys(data.UNIT_TYPES).filter((type) => !data.UNIT_TYPES[type].combat?.unpurchasable);
                host.innerHTML = `
                    <p>Winter recruiting · ${remaining} of ${sandbox.recruit?.budget || 0} AP left. Matching the local faction costs full AP; foreign types cost double.</p>
                    <div class="sandbox-recruit-list">
                        ${types.map((type) => {
                            const cost = this.getSandboxUnitRecruitCost(type, sandbox.playerFaction);
                            return `<button type="button" data-recruit-type="${type}">${type} · ${cost} AP</button>`;
                        }).join('')}
                    </div>
                    <button type="button" data-finish-winter="true">Finish Winter</button>
                `;
                host.querySelectorAll('[data-recruit-type]').forEach((button) => {
                    button.addEventListener('click', () => this.recruitSandboxUnit(button.dataset.recruitType));
                });
                host.querySelector('[data-finish-winter]')?.addEventListener('click', () => this.finishSandboxWinter());
            },

            renderModeSelect() {
                const host = this.ui.modeTileGrid;
                if (!host) {
                    return;
                }
                host.innerHTML = this.getGameModeCatalog().map((mode) => `
                    <button type="button" class="mode-tile" data-game-mode="${mode.id}">
                        <span class="mode-tile-title">${mode.title}</span>
                        <span class="mode-tile-summary">${mode.summary}</span>
                    </button>
                `).join('');
                host.querySelectorAll('[data-game-mode]').forEach((button) => {
                    button.addEventListener('click', () => this.selectGameMode(button.dataset.gameMode));
                });
            },

            renderModeStub() {
                const stub = this.state.setup?.stub;
                if (this.ui.modeStubTitle) {
                    this.ui.modeStubTitle.textContent = stub?.title || 'Not ready';
                }
                if (this.ui.modeStubBody) {
                    this.ui.modeStubBody.textContent = stub?.body || 'This mode is a stub.';
                }
            }
        });
    }

    return { install, GAME_MODES, SEASONS };
}));
