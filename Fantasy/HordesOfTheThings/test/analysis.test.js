const test = require('node:test');
const assert = require('node:assert/strict');

const stats = require('../src/ai/analysis-stats.js');
const analysisGame = require('../src/ai/analysis-game.js');
const { HordesPrototype, data } = require('./harness.js');

test('analysis rolls a 24 AP army with a general and pairs each army once', () => {
    const random = () => 0.1;
    const armies = stats.rollFactionArmies(data.FACTIONS, 2, random, true);
    assert.equal(armies.length, data.FACTIONS.length * 2);
    armies.forEach((army) => {
        assert.equal(army.points, 24);
        assert.ok(data.isGeneralEligibleType(army.generalType));
    });
    const games = stats.buildPairings(armies, () => 0.1);
    assert.equal(games.length, (armies.length * (armies.length - 1)) / 2);
    assert.equal(new Set(games.map((game) => game.seed)).size, games.length);
    const seen = new Set();
    games.forEach((game) => {
        const key = [game.homeId, game.awayId].sort().join('|');
        assert.equal(seen.has(key), false);
        seen.add(key);
    });
});

test('a formation move is counted once on the worst ground', () => {
    const units = [
        { id: 'a', type: 'Blade', width: 40, depth: 20, x: 100, y: 200, rotation: 0 },
        { id: 'b', type: 'Spear', width: 40, depth: 20, x: 140, y: 200, rotation: 0 }
    ];
    const terrain = {
        roads: [],
        features: [{ kind: 'water', cx: 120, cy: 210, rx: 30, ry: 30, wobble: 0, rotation: 0 }]
    };
    const move = stats.captureMove({
        unitIds: ['a', 'b'],
        moveKind: 'forward'
    }, units, terrain);
    assert.equal(move.terrain, 'water');
    assert.deepEqual(move.types, { Blade: 1, Spear: 1 });
});

test('destroyed flank victims credit a double or quick kill and a positional assist', () => {
    const units = [
        { id: 'killer', type: 'Blade', playerId: 'player-1', isGeneral: true, value: 2 },
        { id: 'helper', type: 'Spear', playerId: 'player-1', value: 2 },
        { id: 'victim', type: 'Warband', playerId: 'player-2', value: 2 }
    ];
    const doubled = stats.classifyCombat('melee', {
        results: [{
            leftTotal: 8,
            rightTotal: 3,
            leftPrimaryId: 'killer',
            rightPrimaryId: 'victim',
            leftUnitIds: ['killer', 'helper'],
            rightUnitIds: ['victim'],
            loserCombatantId: 'right',
            outcome: 'destroy',
            rightModifiers: [{
                id: 'flank-attacked',
                sources: [{ unitId: 'helper' }]
            }]
        }],
        destroyedUnits: [units[2]],
        recoilDestructions: []
    }, units);
    assert.equal(doubled.kills[0].killType, 'double');
    assert.equal(doubled.kills[0].killerIsGeneral, true);
    assert.equal(doubled.assists[0].helperType, 'Spear');
    assert.equal(doubled.assists[0].via, 'flank-attacked');

    const recoiled = stats.classifyCombat('melee', {
        results: [{
            leftTotal: 6,
            rightTotal: 5,
            leftPrimaryId: 'killer',
            rightPrimaryId: 'victim',
            leftUnitIds: ['killer'],
            rightUnitIds: ['victim'],
            loserCombatantId: 'right',
            outcome: 'recoil',
            rightModifiers: [{
                id: 'rear-attacked',
                sources: [{ unitId: 'helper' }]
            }]
        }],
        destroyedUnits: [units[2]],
        recoilDestructions: [{ unitId: 'victim', kind: 'recoil' }]
    }, units);
    assert.equal(recoiled.kills[0].killType, 'recoil');
    assert.equal(recoiled.assists[0].via, 'rear-attacked');
});

test('the same two armies and seed defend the same way', async () => {
    const armies = stats.rollFactionArmies(['Panda', 'Undead'], 1, () => 0.2, true);
    async function defend() {
        const battle = await analysisGame.run(HordesPrototype, {
            seed: 77,
            home: armies[0],
            away: armies[1],
            boundLimit: 1
        }, { stopAt: 'game-start' });
        return battle.defenderArmyId;
    }
    assert.equal(await defend(), await defend());
});

test('a headless analysis game can reach the first move without a browser', async () => {
    const armies = stats.rollFactionArmies(['Panda', 'Undead'], 1, () => 0.2, true);
    const battle = await analysisGame.run(HordesPrototype, {
        seed: 11,
        defender: armies[0],
        attacker: armies[1],
        boundLimit: 1
    }, { stopAt: 'game-start' });
    assert.equal(battle.reached, 'game');
    assert.ok(battle.unitCount > 0, battle.error || 'no units deployed');
    assert.equal(battle.defenderArmyId, armies[0].id);
    assert.equal(battle.attackerArmyId, armies[1].id);
});

test('random matches cap each army and the full cap is every pairing', () => {
    const armies = Array.from({ length: 6 }, (_, index) => ({ id: `Army-${index + 1}` }));
    const games = stats.buildLimitedPairings(armies, 2, () => 0.1);
    const played = new Map(armies.map((army) => [army.id, 0]));
    const pairs = new Set();
    games.forEach((game) => {
        const key = [game.homeId, game.awayId].sort().join('|');
        assert.equal(pairs.has(key), false);
        pairs.add(key);
        played.set(game.homeId, played.get(game.homeId) + 1);
        played.set(game.awayId, played.get(game.awayId) + 1);
    });
    played.forEach((count) => assert.equal(count, 2));
    assert.equal(new Set(games.map((game) => game.seed)).size, games.length);
    assert.equal(stats.buildLimitedPairings(armies, 5, () => 0.3).length, 15);
    const odd = Array.from({ length: 5 }, (_, index) => ({ id: `Odd-${index + 1}` }));
    const oddGames = stats.buildLimitedPairings(odd, 2, () => 0.4);
    const oddPlayed = new Map(odd.map((army) => [army.id, 0]));
    oddGames.forEach((game) => {
        oddPlayed.set(game.homeId, oddPlayed.get(game.homeId) + 1);
        oddPlayed.set(game.awayId, oddPlayed.get(game.awayId) + 1);
    });
    oddPlayed.forEach((count) => assert.equal(count, 2));
});

test('an AI competition replay of the analysis seed keeps the defender and the terrain', async () => {
    const armies = stats.rollFactionArmies(['Panda', 'Undead'], 1, () => 0.2, true);
    const job = { seed: 77, home: armies[0], away: armies[1], boundLimit: 1 };

    async function play(app) {
        let steps = 0;
        while (app.state.setupStage !== 'game' && steps < 4000) {
            const decision = app.getPendingControllerDecision();
            if (!decision) {
                break;
            }
            await app.performComputerDecision(decision);
            steps += 1;
        }
        const terrain = app.state.terrain;
        return {
            defender: {
                faction: app.state.players['player-1'].faction,
                counts: app.getArmyDraft('player-1').counts,
                generalType: app.getArmyDraft('player-1').generalType
            },
            attacker: {
                faction: app.state.players['player-2'].faction,
                counts: app.getArmyDraft('player-2').counts,
                generalType: app.getArmyDraft('player-2').generalType
            },
            roads: (terrain.roads || []).map((road) => road.kind),
            features: (terrain.features || []).map((feature) => feature.kind),
            units: (app.state.units || []).map((unit) => unit.type).sort()
        };
    }

    const analysisApp = analysisGame.createHeadless(HordesPrototype);
    const random = require('../src/setup/blue-noise.js').mulberry32(job.seed);
    const defender = random() < 0.5 ? job.home : job.away;
    const attacker = defender === job.home ? job.away : job.home;
    const previous = Math.random;
    Math.random = random;
    analysisApp.installCompetitionArmy('player-1', defender);
    analysisApp.installCompetitionArmy('player-2', attacker);
    analysisApp.state.setup.defenderChoice = 'player-1';
    analysisApp.state.setup.gameMode = 'ai-analysis';
    analysisApp.state.setup.confirmation = 'armies';
    analysisApp.confirmSetupStage();
    const fromAnalysis = await play(analysisApp);
    Math.random = previous;

    const replayApp = analysisGame.createHeadless(HordesPrototype);
    replayApp.state.setup.gameMode = 'ai-competition';
    replayApp.state.setup.competitionSeed = job.seed;
    replayApp.state.setup.competitionReplay = { home: job.home, away: job.away, settled: false };
    replayApp.installCompetitionArmy('player-1', job.home);
    replayApp.installCompetitionArmy('player-2', job.away);
    replayApp.state.setup.confirmation = 'armies';
    replayApp.confirmSetupStage();
    const fromReplay = await play(replayApp);
    replayApp.clearCompetitionRandom();

    assert.deepEqual(fromReplay, fromAnalysis);
    assert.equal(fromReplay.defender.faction, defender.faction);
    assert.deepEqual(fromReplay.defender.counts, defender.counts);
});
