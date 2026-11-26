const test = require('node:test');
const assert = require('node:assert/strict');

const { HordesPrototype, data, createAppHarness } = require('./harness.js');
const blueNoise = require('../src/setup/blue-noise.js');

function createModeApp(extraState = {}) {
    const app = createAppHarness();
    app.state = app.createInitialState();
    Object.assign(app.state, extraState);
    app.initializeTerrainPlacement = () => {
        app.state.setup.terrain = { offers: [] };
    };
    app.scheduleControllerAction = () => {};
    app.chooseRandomArmy = (playerId) => {
        app.getArmyDraft(playerId).counts = { Blade: 12 };
        app.getArmyDraft(playerId).random = false;
    };
    return app;
}

test('blue-noise graph keeps 65 nodes and drops long edges', () => {
    const graph = blueNoise.generateBlueNoiseGraph({
        random: blueNoise.mulberry32(20261117)
    });
    assert.equal(graph.nodes.length, 65);
    assert.equal(graph.bounds.width, 600);
    assert.equal(graph.bounds.height, 400);
    graph.edges.forEach((edge) => {
        const a = graph.nodes[edge.source];
        const b = graph.nodes[edge.target];
        const dx = a.x - b.x;
        const dy = a.y - b.y;
        assert.ok(((dx * dx) + (dy * dy)) <= (110 * 110) + 1e-6);
    });
});

test('load game is the third start tile and opens the saved-games dialog', () => {
    const app = createModeApp();
    const titles = app.getGameModeCatalog().slice(0, 3).map((mode) => mode.title);
    assert.deepEqual(titles, ['Hotseat Game', 'Single Game', 'Load Game']);

    let opened = false;
    app.openStorageModal = () => {
        opened = true;
    };
    assert.equal(app.selectGameMode('load'), true);
    assert.equal(opened, true);
    assert.equal(app.state.setupStage, 'mode-select');
    assert.equal(app.state.setup.gameMode, null);
});

test('hotseat, single, and AI competition open the army builder with matching controllers', () => {
    const app = createModeApp();
    assert.equal(app.state.setupStage, 'mode-select');

    app.selectGameMode('hotseat');
    assert.equal(app.state.setupStage, 'army-builder');
    assert.equal(app.state.players['player-1'].controller, 'local');
    assert.equal(app.state.players['player-2'].controller, 'local');

    app.returnToModeSelect();
    app.selectGameMode('single');
    assert.equal(app.state.players['player-2'].controller, 'computer');

    app.returnToModeSelect();
    app.selectGameMode('ai-competition');
    assert.equal(app.state.players['player-1'].controller, 'computer');
    assert.equal(app.state.players['player-2'].controller, 'computer');
});

test('gauntlet locks a random computer opponent and keeps the player army across battles', () => {
    const app = createModeApp();
    app.selectGameMode('gauntlet');
    assert.equal(app.state.setupStage, 'army-builder');
    assert.equal(app.state.players['player-2'].controller, 'computer');
    assert.equal(app.getArmyDraft('player-2').random, true);
    assert.deepEqual(app.state.setup.gauntlet.opponents, [...data.FACTIONS]);

    app.getArmyDraft('player-1').counts = { Spear: 12 };
    app.snapshotGauntletPlayer();
    app.state.victory = { winnerPlayerId: 'player-1', loserPlayerId: 'player-2' };
    app.continueGauntlet();

    assert.equal(app.state.setupStage, 'terrain-placement');
    assert.equal(app.state.setup.gauntlet.index, 1);
    assert.deepEqual(app.getArmyDraft('player-1').counts, { Spear: 12 });
    assert.equal(app.state.players['player-2'].faction, data.FACTIONS[1]);
});

test('AI analysis and campaign stay stubs', () => {
    const app = createModeApp();
    app.selectGameMode('ai-analysis');
    assert.equal(app.state.setupStage, 'mode-stub');
    assert.equal(app.state.setup.stub.title, 'AI Analysis');

    app.returnToModeSelect();
    app.selectGameMode('campaign');
    assert.equal(app.state.setup.stub.title, 'Campaign');
});

test('sandbox campaign seeds one army per faction and a winter levy', () => {
    const app = createModeApp();
    app.selectGameMode('sandbox');
    const sandbox = app.getSandbox();
    assert.equal(app.state.setupStage, 'sandbox');
    assert.equal(sandbox.nodes.length, 65);
    assert.equal(sandbox.nodes.filter((node) => node.kind === 'water').length >= 4, true);
    assert.equal(sandbox.nodes.filter((node) => node.capital).length, data.FACTIONS.length);
    assert.equal(sandbox.armies.length, data.FACTIONS.length);

    const capital = sandbox.nodes.find((node) => node.capital);
    assert.equal(app.claimSandboxFaction(capital.faction), true);
    assert.equal(sandbox.playerFaction, capital.faction);

    const army = app.getSandboxPlayerArmy();
    const legal = app.getSandboxLegalDestinations(army);
    legal.forEach((nodeId) => {
        const node = app.getSandboxNode(nodeId);
        const occupant = app.getSandboxArmyAt(nodeId);
        assert.equal(node.kind !== 'water', true);
        assert.equal(Boolean(!node.owner || occupant), true);
    });

    sandbox.nodes.forEach((node) => {
        if (node.kind !== 'water' && node.faction === capital.faction) {
            node.owner = capital.faction;
        }
    });
    sandbox.seasonIndex = 3;
    app.resolveSandboxWinter();
    const ownedLand = sandbox.nodes.filter((node) => node.kind !== 'water' && node.owner === capital.faction).length;
    const capitals = sandbox.nodes.filter((node) => node.capital && node.owner === capital.faction).length;
    assert.equal(sandbox.recruit.budget, (ownedLand * 2) + (capitals * 2));
    const nativeType = (data.FACTION_ROSTERS[capital.faction] || ['Blade'])[0];
    const foreignType = Object.keys(data.UNIT_TYPES).find((type) => (
        !data.UNIT_TYPES[type].combat?.unpurchasable
        && !(data.FACTION_ROSTERS[capital.faction] || []).includes(type)
    ));
    assert.equal(app.getSandboxUnitRecruitCost(nativeType, capital.faction), data.UNIT_TYPES[nativeType].value);
    if (foreignType) {
        assert.equal(app.getSandboxUnitRecruitCost(foreignType, capital.faction), data.UNIT_TYPES[foreignType].value * 2);
    }
});
