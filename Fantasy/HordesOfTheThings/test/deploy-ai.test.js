const test = require('node:test');
const assert = require('node:assert/strict');

const {
    HordesPrototype,
    data,
    geometry,
    rules,
    createBlade,
    createArtillery,
    createRankPair,
    createStorage,
    createAppHarness
} = require('./harness.js');

test('auto deploy groups leftover singles with similar-movement troops', () => {
    const app = createAppHarness({
        state: {
            setupStage: 'unit-deployment',
            setup: {
                armies: Object.create(HordesPrototype.prototype).createArmyDrafts(),
                confirmation: null,
                terrain: { defenderPlayerId: 'player-1' }
            }
        }
    });
    const mixed = app.buildAutoDeployFormations([
        { draftId: 'p1-Blade-1', playerId: 'player-1', type: 'Blade', faction: 'Panda' },
        { draftId: 'p1-Spear-1', playerId: 'player-1', type: 'Spear', faction: 'Panda' },
        { draftId: 'p1-Horde-1', playerId: 'player-1', type: 'Horde', faction: 'Panda' }
    ]);
    assert.equal(mixed.length, 1);
    assert.equal(mixed[0].entries.length, 3);

    const leftover = app.buildAutoDeployFormations([
        { draftId: 'p1-Blade-1', playerId: 'player-1', type: 'Blade', faction: 'Panda' },
        { draftId: 'p1-Blade-2', playerId: 'player-1', type: 'Blade', faction: 'Panda' },
        { draftId: 'p1-Blade-3', playerId: 'player-1', type: 'Blade', faction: 'Panda' },
        { draftId: 'p1-Blade-4', playerId: 'player-1', type: 'Blade', faction: 'Panda' },
        { draftId: 'p1-Blade-5', playerId: 'player-1', type: 'Blade', faction: 'Panda' },
        { draftId: 'p1-Spear-1', playerId: 'player-1', type: 'Spear', faction: 'Panda' }
    ]);
    assert.equal(leftover.length, 2);
    const leftoverSizes = leftover.map((formation) => formation.entries.length).sort((left, right) => left - right);
    assert.deepEqual(leftoverSizes, [2, 4]);
    const mixedRemainder = leftover.find((formation) => formation.entries.length === 2);
    assert.ok(mixedRemainder.entries.some((entry) => entry.type === 'Blade'));
    assert.ok(mixedRemainder.entries.some((entry) => entry.type === 'Spear'));

    const differentMove = app.buildAutoDeployFormations([
        { draftId: 'p1-Blade-1', playerId: 'player-1', type: 'Blade', faction: 'Panda' },
        { draftId: 'p1-Hero-1', playerId: 'player-1', type: 'Hero', faction: 'Panda' }
    ]);
    assert.equal(differentMove.length, 2);

    const closeMove = app.buildAutoDeployFormations([
        { draftId: 'p1-Blade-1', playerId: 'player-1', type: 'Blade', faction: 'Panda' },
        { draftId: 'p1-Shooter-1', playerId: 'player-1', type: 'Shooter', faction: 'Panda' }
    ]);
    assert.equal(closeMove.length, 1);
    assert.equal(closeMove[0].entries.length, 2);

    const leftoverPartials = app.buildAutoDeployFormations([
        { draftId: 'p1-Blade-1', playerId: 'player-1', type: 'Blade', faction: 'Panda' },
        { draftId: 'p1-Blade-2', playerId: 'player-1', type: 'Blade', faction: 'Panda' },
        { draftId: 'p1-Blade-3', playerId: 'player-1', type: 'Blade', faction: 'Panda' },
        { draftId: 'p1-Spear-1', playerId: 'player-1', type: 'Spear', faction: 'Panda' },
        { draftId: 'p1-Horde-1', playerId: 'player-1', type: 'Horde', faction: 'Panda' }
    ]);
    assert.equal(leftoverPartials.length, 2);
    const leftoverPartialSizes = leftoverPartials.map((formation) => formation.entries.length).sort((left, right) => left - right);
    assert.deepEqual(leftoverPartialSizes, [2, 3]);
    const bladePartial = leftoverPartials.find((formation) => formation.entries.length === 3);
    assert.ok(bladePartial.entries.every((entry) => entry.type === 'Blade'));

    const strike = app.buildAutoDeployFormations([
        { draftId: 'p1-Warband-1', playerId: 'player-1', type: 'Warband', faction: 'Undead' },
        { draftId: 'p1-Horde-1', playerId: 'player-1', type: 'Horde', faction: 'Undead' },
        { draftId: 'p1-Behemoth-1', playerId: 'player-1', type: 'Behemoth', faction: 'Undead' },
        { draftId: 'p1-Hero-1', playerId: 'player-1', type: 'Hero', faction: 'Undead' }
    ]);
    assert.equal(strike.length, 2);
    const heroAlone = strike.find((formation) => formation.entries.length === 1);
    assert.equal(heroAlone.entries[0].type, 'Hero');
    const mixedStrike = strike.find((formation) => formation.entries.length === 3);
    assert.deepEqual(mixedStrike.entries.map((entry) => entry.type).sort(), ['Behemoth', 'Horde', 'Warband']);
});

test('auto deploy roles put artillery in front, shooters in bad-going, and behemoths with fast troops', () => {
    const app = createAppHarness({
        state: {
            setupStage: 'unit-deployment',
            setup: {
                armies: Object.create(HordesPrototype.prototype).createArmyDrafts(),
                confirmation: null,
                terrain: { defenderPlayerId: 'player-1' }
            }
        }
    });
    assert.equal(app.getAutoDeployRole('Artillery'), 'front');
    assert.equal(app.getAutoDeployRole('Shooter'), 'bad-going');
    assert.equal(app.getAutoDeployRole('Behemoth'), 'fast');
    assert.equal(app.getAutoDeployRole('Beasts'), 'bad-going');
    assert.equal(app.getAutoDeployRole('Hero'), 'fast');
    assert.equal(app.getAutoDeployRole('Warband'), 'bad-going');
});

test('getDeploymentMatchupScore favors likely attacker edges from the scored table', () => {
    assert.ok(data.getDeploymentMatchupScore('Knights', 'Shooter') > data.getDeploymentMatchupScore('Knights', 'Spear'));
    assert.ok(data.getDeploymentMatchupScore('Artillery', 'Behemoth') > 0);
});

test('auto deploy places the active player tray in legal same-type ranks and leaves units editable', () => {
    const app = createAppHarness({
        state: {
            setupStage: 'unit-deployment',
            setup: {
                armies: Object.create(HordesPrototype.prototype).createArmyDrafts(),
                confirmation: null,
                terrain: { defenderPlayerId: 'player-1' }
            },
            terrain: {
                roads: [],
                features: [
                    { kind: 'forest', cx: 160, cy: 520, rx: 50, ry: 40, wobble: 0.2 },
                    { kind: 'swamp', cx: 440, cy: 520, rx: 50, ry: 40, wobble: 0.2 }
                ]
            }
        }
    });
    app.ui.autoDeployButton = { disabled: false };
    app.adjustArmyUnit('player-1', 'Blade', 5);
    app.adjustArmyUnit('player-1', 'Warband', 2);
    app.adjustArmyUnit('player-1', 'Shooter', 2);
    app.adjustArmyUnit('player-2', 'Spear', 2);
    app.initializeUnitDeployment();

    app.autoDeployActiveArmy();

    const deployment = app.getDeploymentSetup();
    const playerOneUnits = app.state.units.filter((unit) => unit.playerId === 'player-1');
    assert.equal(playerOneUnits.length, 9);
    assert.equal(deployment.tray.filter((entry) => entry.playerId === 'player-1').length, 0);
    assert.equal(app.canFinishDeploymentTurn(), true);
    playerOneUnits.forEach((unit) => {
        assert.equal(app.isUnitPlacementInZone(unit, 'player-1'), true);
        assert.equal(app.findDeploymentOverlap(unit, unit.id), null);
    });

    const bladeRanks = playerOneUnits.filter((unit) => unit.type === 'Blade');
    assert.equal(bladeRanks.length, 5);
    const forward = geometry.getForwardVector(0);
    const bladeGroups = [];
    bladeRanks.forEach((unit) => {
        const front = app.getUnitFrontCenter(unit);
        const frontDepth = geometry.dot(front, forward);
        let group = bladeGroups.find((entry) => Math.abs(entry.frontDepth - frontDepth) < 0.5);
        if (!group) {
            group = { frontDepth, fronts: [] };
            bladeGroups.push(group);
        }
        group.fronts.push(front);
    });
    assert.ok(bladeGroups.some((group) => group.fronts.length > 1));
    bladeGroups.filter((group) => group.fronts.length > 1).forEach((group) => {
        const baseline = group.frontDepth;
        group.fronts.forEach((front) => {
            assert.ok(Math.abs(geometry.dot(front, forward) - baseline) < 0.01);
        });
    });

    const moved = playerOneUnits[0];
    const originalX = moved.x;
    moved.x += 12;
    assert.notEqual(moved.x, originalX);
    assert.equal(app.ui.autoDeployButton.disabled, false);

    app.autoDeployActiveArmy();
    const redeployed = app.state.units.filter((unit) => unit.playerId === 'player-1');
    assert.equal(redeployed.length, 9);
    assert.equal(app.getDeploymentSetup().tray.filter((entry) => entry.playerId === 'player-1').length, 0);
    assert.equal(app.ui.autoDeployButton.disabled, false);
    assert.equal(app.canFinishDeploymentTurn(), true);
});

test('auto deploy spreads line troops laterally instead of stacking files', () => {
    const app = createAppHarness({
        state: {
            setupStage: 'unit-deployment',
            setup: {
                armies: Object.create(HordesPrototype.prototype).createArmyDrafts(),
                confirmation: null,
                terrain: { defenderPlayerId: 'player-1' }
            },
            terrain: { roads: [], features: [] }
        }
    });
    app.adjustArmyUnit('player-1', 'Blade', 8);
    app.adjustArmyUnit('player-2', 'Spear', 2);
    app.initializeUnitDeployment();
    app.autoDeployActiveArmy();

    const blades = app.state.units.filter((unit) => unit.playerId === 'player-1' && unit.type === 'Blade');
    assert.equal(blades.length, 8);
    const fronts = blades.map((unit) => app.getUnitFrontCenter(unit));
    const xs = fronts.map((front) => front.x).sort((left, right) => left - right);
    assert.ok(xs[xs.length - 1] - xs[0] >= 200);

    const forward = geometry.getForwardVector(0);
    const depths = fronts.map((front) => geometry.dot(front, forward));
    const depthSpan = Math.max(...depths) - Math.min(...depths);
    assert.ok(depthSpan < 50);
});

test('auto deploy keeps good-going troops off lanes with bad going, water, or impassable ahead', () => {
    const app = createAppHarness({
        state: {
            setupStage: 'unit-deployment',
            setup: {
                armies: Object.create(HordesPrototype.prototype).createArmyDrafts(),
                confirmation: null,
                terrain: { defenderPlayerId: 'player-1' }
            },
            terrain: {
                roads: [],
                features: [
                    { kind: 'forest', cx: 300, cy: 390, rx: 70, ry: 50, wobble: 0.18 },
                    { kind: 'water', cx: 300, cy: 300, rx: 60, ry: 40, wobble: 0.16 },
                    { kind: 'impassable', cx: 80, cy: 390, rx: 40, ry: 36, wobble: 0.14 }
                ]
            }
        }
    });
    app.adjustArmyUnit('player-1', 'Blade', 4);
    app.adjustArmyUnit('player-2', 'Spear', 2);
    app.initializeUnitDeployment();
    app.autoDeployActiveArmy();

    const blades = app.state.units.filter((unit) => unit.playerId === 'player-1' && unit.type === 'Blade');
    assert.equal(blades.length, 4);
    blades.forEach((unit) => {
        const hits = app.collectFrontCorridorHits(unit);
        assert.equal(hits.water, 0);
        assert.equal(hits.impassable, 0);
        assert.equal(hits.forest + hits.swamp, 0);
    });
});

function createDeploymentApp(terrain = { roads: [], features: [] }, units = []) {
    return createAppHarness({
        state: {
            setupStage: 'unit-deployment',
            setup: {
                armies: Object.create(HordesPrototype.prototype).createArmyDrafts(),
                confirmation: null,
                terrain: { defenderPlayerId: 'player-1' }
            },
            terrain,
            units
        }
    });
}

function createDeployedUnit(type, id, x, y, extras = {}) {
    return data.createUnit(type, 'player-1', 'Panda', {
        x,
        y,
        rotation: 0,
        isGeneral: Boolean(extras.isGeneral)
    }, () => id);
}

test('deployment scoring penalizes each unit outside general command', () => {
    const general = createDeployedUnit('Hero', 'gen', 100, 100, { isGeneral: true });
    const near = createDeployedUnit('Blade', 'near', 140, 100);
    const far = createDeployedUnit('Blade', 'far', 100, 450);
    const farther = createDeployedUnit('Blade', 'farther', 140, 450);
    const app = createDeploymentApp({ roads: [], features: [] }, [general]);

    assert.equal(rules.isUnitOutOfCommand(near, general, app.state.terrain), false);
    assert.equal(rules.isUnitOutOfCommand(far, general, app.state.terrain), true);
    assert.equal(app.scoreAutoDeployCommand([near], 'player-1'), 0);
    const one = app.scoreAutoDeployCommand([far], 'player-1');
    const two = app.scoreAutoDeployCommand([far, farther], 'player-1');
    assert.ok(one < 0);
    assert.equal(two, one * 2);
});

test('deployment scoring uses the shorter command reach across a wood', () => {
    const terrain = {
        roads: [],
        features: [{ kind: 'forest', cx: 180, cy: 200, rx: 30, ry: 40, rotation: 0, wobble: 0 }]
    };
    const general = createDeployedUnit('Hero', 'gen', 80, 200, { isGeneral: true });
    const across = createDeployedUnit('Blade', 'across', 280, 200);
    const open = { roads: [], features: [] };
    const app = createDeploymentApp(terrain, [general]);

    assert.equal(rules.isUnitOutOfCommand(across, general, terrain), true);
    assert.equal(rules.isUnitOutOfCommand(across, general, open), false);
    assert.ok(app.scoreAutoDeployCommand([across], 'player-1') < 0);
    app.state.terrain = open;
    assert.equal(app.scoreAutoDeployCommand([across], 'player-1'), 0);
});

test('general placement is penalized for leaving deployed units out of command', () => {
    const blade = createDeployedUnit('Blade', 'blade', 80, 520);
    const app = createDeploymentApp({ roads: [], features: [] }, [blade]);
    const nearGeneral = createDeployedUnit('Hero', 'gen-near', 140, 520, { isGeneral: true });
    const farGeneral = createDeployedUnit('Hero', 'gen-far', 480, 520, { isGeneral: true });

    assert.equal(rules.isUnitOutOfCommand(blade, nearGeneral, app.state.terrain), false);
    assert.equal(rules.isUnitOutOfCommand(blade, farGeneral, app.state.terrain), true);
    assert.equal(app.scoreAutoDeployCommand([nearGeneral], 'player-1'), 0);
    assert.ok(app.scoreAutoDeployCommand([farGeneral], 'player-1') < 0);
});

test('auto deploy places the general where the army stays in command', () => {
    const app = createDeploymentApp({
        roads: [],
        features: [
            { kind: 'water', cx: 300, cy: 300, rx: 70, ry: 50, wobble: 0.1 },
            { kind: 'impassable', cx: 300, cy: 420, rx: 80, ry: 40, wobble: 0.1 }
        ]
    });
    app.adjustArmyUnit('player-1', 'Hero', 1);
    app.adjustArmyUnit('player-1', 'Blade', 4);
    app.adjustArmyUnit('player-2', 'Spear', 1);
    app.initializeUnitDeployment();

    const deployment = app.getDeploymentSetup();
    const planted = deployment.tray.find((entry) => entry.playerId === 'player-1' && entry.type === 'Blade');
    const plantedUnit = createDeployedUnit('Blade', 'planted', 500, 540);
    plantedUnit.draftId = planted.draftId;
    app.state.units.push(plantedUnit);
    deployment.tray.splice(deployment.tray.indexOf(planted), 1);
    deployment.deployedByPlayerId['player-1'].push(plantedUnit.id);

    app.autoDeployActiveArmy();

    const units = app.state.units.filter((unit) => unit.playerId === 'player-1');
    const general = units.find((unit) => unit.isGeneral);
    assert.ok(general);
    assert.equal(units.length, 5);
    units.forEach((unit) => {
        assert.equal(rules.isArmyUnitOutOfCommand(unit, units, app.state.terrain), false, unit.id);
    });
});

test('auto deploy places an army when impassable terrain covers the usual lines', async () => {
    const analysisGame = require('../src/ai/analysis-game.js');
    const blueNoise = require('../src/setup/blue-noise.js');
    const defender = {
        id: 'Goblin-4',
        faction: 'Goblin',
        generalType: 'Riders',
        counts: { Riders: 5, Horde: 1, Spear: 3, Shooter: 2, 'Heavy-Warband': 1 }
    };
    const attacker = {
        id: 'Panda-2',
        faction: 'Panda',
        generalType: 'Blade',
        counts: { Blade: 3, Artillery: 2, Hero: 2, Knights: 1, Spear: 1 }
    };
    const previous = Math.random;
    const app = analysisGame.createHeadless(HordesPrototype);
    Math.random = blueNoise.mulberry32(3949114588);
    try {
        app.state.players['player-1'] = { id: 'player-1', colorId: 'blue', faction: defender.faction, controller: 'computer' };
        app.state.players['player-2'] = { id: 'player-2', colorId: 'red', faction: attacker.faction, controller: 'computer' };
        app.getArmyDraft('player-1').counts = { ...defender.counts };
        app.getArmyDraft('player-1').generalType = defender.generalType;
        app.getArmyDraft('player-1').random = false;
        app.getArmyDraft('player-2').counts = { ...attacker.counts };
        app.getArmyDraft('player-2').generalType = attacker.generalType;
        app.getArmyDraft('player-2').random = false;
        app.state.setup.defenderChoice = 'player-1';
        app.state.setup.confirmation = 'armies';
        app.state.mode = 'edit';
        app.confirmSetupStage();
        let steps = 0;
        while (app.state.setupStage !== 'game' && steps < 40) {
            const decision = app.getPendingControllerDecision();
            if (!decision) {
                break;
            }
            await app.performComputerDecision(decision);
            steps += 1;
        }
        assert.equal(app.state.setupStage, 'game');
        assert.equal((app.getDeploymentSetup()?.tray || []).length, 0);
    } finally {
        Math.random = previous;
    }
});
