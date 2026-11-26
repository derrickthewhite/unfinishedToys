const test = require('node:test');
const assert = require('node:assert/strict');

const { HordesPrototype, data, rules, geometry, createAppHarness } = require('./harness.js');

function createArmyApp() {
    return createAppHarness({
        state: {
            setupStage: 'army-builder',
            setup: {
                armies: Object.create(HordesPrototype.prototype).createArmyDrafts(),
                confirmation: null
            }
        }
    });
}

function createFightingUnit(type, playerId, x, y, extras = {}) {
    const template = data.UNIT_TYPES[type];
    return {
        id: extras.id || `${type}-${playerId}-${x}-${y}`,
        type,
        playerId,
        width: data.UNIT_WIDTH,
        depth: template.depth,
        x,
        y,
        rotation: extras.rotation || 0,
        troopClass: template.troopClass,
        moves: data.convertMovesToMm(template.moves),
        strength: { ...template.strength },
        movement: { ...(template.movement || {}) },
        combat: { ...(template.combat || {}) },
        ranged: data.convertRangedToMm(template.ranged),
        value: template.value,
        isGeneral: Boolean(extras.isGeneral)
    };
}

test('the first eligible unit type added becomes the general', () => {
    const app = createArmyApp();
    app.state.players['player-1'].faction = 'Undead';
    app.adjustArmyUnit('player-1', 'Horde', 1);
    assert.equal(app.getArmyGeneralType('player-1'), null);
    app.adjustArmyUnit('player-1', 'Blade', 1);
    assert.equal(app.getArmyGeneralType('player-1'), 'Blade');
});

test('starring a type marks it general and dropping it to 0 moves the star', () => {
    const app = createArmyApp();
    app.adjustArmyUnit('player-1', 'Blade', 1);
    app.adjustArmyUnit('player-1', 'Spear', 1);
    app.setArmyGeneral('player-1', 'Spear');
    assert.equal(app.getArmyGeneralType('player-1'), 'Spear');
    app.adjustArmyUnit('player-1', 'Spear', -1);
    assert.equal(app.getArmyGeneralType('player-1'), 'Blade');
});

test('hordes and lurkers cannot be the general', () => {
    const app = createArmyApp();
    app.state.players['player-1'].faction = 'Undead';
    app.adjustArmyUnit('player-1', 'Horde', 4);
    assert.equal(app.getArmyGeneralType('player-1'), null);
    app.setArmyGeneral('player-1', 'Horde');
    assert.equal(app.getArmyGeneralType('player-1'), null);
    app.clearArmy('player-1');
    app.state.players['player-1'].faction = 'Dinosaurs';
    app.adjustArmyUnit('player-1', 'Lurkers', 2);
    assert.equal(app.getArmyGeneralType('player-1'), null);
    app.setArmyGeneral('player-1', 'Lurkers');
    assert.equal(app.getArmyGeneralType('player-1'), null);
});

test('random armies assign the general to a random existing eligible unit', () => {
    const app = createArmyApp();
    let calls = 0;
    const random = () => {
        calls += 1;
        return 0;
    };
    app.chooseRandomArmy('player-1', random);
    const generalType = app.getArmyGeneralType('player-1');
    assert.ok(data.isGeneralEligibleType(generalType));
    assert.ok((app.getArmyDraft('player-1').counts[generalType] || 0) > 0);
    assert.ok(calls > 0);
});

test('deployment puts the star on the first element of the general type', () => {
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
    app.adjustArmyUnit('player-1', 'Blade', 2);
    app.adjustArmyUnit('player-1', 'Spear', 1);
    app.setArmyGeneral('player-1', 'Blade');
    const deployment = app.initializeUnitDeployment();
    const blades = deployment.tray.filter((entry) => entry.playerId === 'player-1' && entry.type === 'Blade');
    assert.equal(blades[0].isGeneral, true);
    assert.equal(blades[1].isGeneral, false);
    assert.equal(deployment.tray.find((entry) => entry.type === 'Spear').isGeneral, false);

    const unit = app.buildDeployedUnit(blades[0], { x: 300, y: 500 });
    assert.equal(unit.isGeneral, true);
});

test('generals get +1 baked into combat factor', () => {
    const general = createFightingUnit('Blade', 'player-1', 100, 220, { isGeneral: true, id: 'gen' });
    const regular = createFightingUnit('Blade', 'player-1', 100, 260, { id: 'reg' });
    const enemy = createFightingUnit('Blade', 'player-2', 140, 220, { rotation: Math.PI, id: 'enemy' });
    assert.deepEqual(rules.getUnitCombatFactors(general), { infantry: 6, mounted: 4 });
    assert.deepEqual(rules.getUnitCombatFactors(regular), { infantry: 5, mounted: 3 });
    assert.equal(rules.getUnitStrengthAgainst(general, enemy), 6);
    assert.equal(rules.getUnitStrengthAgainst(regular, enemy), 5);
    assert.equal(rules.getUnitStrengthAgainst(general, { troopClass: 'mounted' }), 4);
    const melee = rules.getCombatModifiers({
        phase: 'melee',
        role: 'attacker',
        unit: general,
        opponent: enemy,
        terrain: { roads: [], features: [] }
    });
    const shooting = rules.getCombatModifiers({
        phase: 'shooting',
        role: 'attacker',
        unit: general,
        opponent: enemy,
        terrain: { roads: [], features: [] }
    });
    assert.equal(melee.some((modifier) => modifier.id === 'general'), false);
    assert.equal(shooting.some((modifier) => modifier.id === 'general'), false);

    const previews = rules.previewMeleeCombats([general, enemy], { roads: [], features: [] });
    assert.equal(previews.length, 1);
    const generalSide = previews[0].left.primaryId === 'gen' ? previews[0].left : previews[0].right;
    const enemySide = generalSide === previews[0].left ? previews[0].right : previews[0].left;
    assert.equal(generalSide.strength, 6);
    assert.equal(generalSide.factor, 6);
    assert.equal(enemySide.strength, 5);
    assert.equal(enemySide.factor, 5);
    assert.equal(generalSide.modifiers.some((modifier) => modifier.id === 'general'), false);

    const resolved = rules.resolveMelee([general, enemy], { roads: [], features: [] }, () => 4);
    const fight = resolved.results[0];
    const generalIsLeft = fight.leftPrimaryId === 'gen';
    assert.equal(generalIsLeft ? fight.leftTotal : fight.rightTotal, 10);
    assert.equal(generalIsLeft ? fight.rightTotal : fight.leftTotal, 9);
    assert.equal((generalIsLeft ? fight.leftModifiers : fight.rightModifiers).some((modifier) => modifier.id === 'general'), false);

    const app = createAppHarness({
        state: {
            units: [general, enemy],
            combatResolution: {
                phase: 'melee',
                participantIds: new Set(['gen', 'enemy']),
                destroyedIds: new Set(),
                ghostSnapshot: {},
                movedUnitIds: [],
                results: [{
                    leftPrimaryId: generalIsLeft ? 'gen' : 'enemy',
                    rightPrimaryId: generalIsLeft ? 'enemy' : 'gen',
                    leftRoll: 4,
                    rightRoll: 4,
                    leftTotal: generalIsLeft ? 10 : 9,
                    rightTotal: generalIsLeft ? 9 : 10,
                    leftModifiers: [],
                    rightModifiers: []
                }]
            }
        }
    });
    const marks = app.getCombatReadoutMarks();
    assert.equal(marks.find((mark) => mark.unitId === 'gen' && mark.kind === 'strength').value, 6);
    assert.equal(marks.find((mark) => mark.unitId === 'enemy' && mark.kind === 'strength').value, 5);
});

test('unit and battle summaries show the general\'s higher base combat factor', () => {
    const general = createFightingUnit('Blade', 'player-1', 100, 220, { isGeneral: true, id: 'gen' });
    const enemy = createFightingUnit('Blade', 'player-2', 140, 220, { rotation: Math.PI, id: 'enemy' });
    const app = createAppHarness({
        state: {
            mode: 'game',
            phase: 'move',
            showBattleStats: true,
            units: [general, enemy],
            selectedIds: ['gen']
        },
        ui: {
            selectionText: { textContent: '' },
            selectionPanel: {
                toggled: [],
                classList: {
                    toggle(name, value) {
                        this.owner.toggled.push([name, value]);
                    },
                    owner: null
                }
            },
            selectionPanelEyebrow: { textContent: '' },
            selectionPanelTitle: { textContent: '' },
            selectionPanelAp: { textContent: '', hidden: true, innerHTML: '' },
            selectionPanelHint: { textContent: '', hidden: false },
            selectionPanelStats: { hidden: true, innerHTML: '' },
            selectionPanelPortrait: { hidden: true, style: { setProperty() {} } },
            selectionPanelAsset: { hidden: true, src: '', alt: '', removeAttribute() {} }
        }
    });
    app.ui.selectionPanel.classList.owner = app.ui.selectionPanel;
    app.updateSelectionAnalysis();
    app.renderSelectionInfo();
    assert.equal(app.ui.selectionPanelTitle.textContent, 'Blade · General');
    assert.match(app.ui.selectionPanelStats.innerHTML, />\+6</);
    assert.match(app.ui.selectionPanelStats.innerHTML, />\+4</);
    assert.equal(app.ui.selectionPanelStats.innerHTML.includes('>+5<'), false);

    const markers = app.getBattleStatMarkers();
    assert.equal(markers.length, 1);
    assert.equal(markers[0].label, '6 vs 5');
    const details = app.getSelectedBattleDetails(markers[0]).join(' ');
    assert.match(details, /6 vs infantry/);
    assert.equal(details.includes('+1 General'), false);
    assert.equal(details.includes('General +1'), false);
});

test('ordering a unit more than 1200p from its general costs an extra PIP', () => {
    const general = createFightingUnit('Hero', 'player-1', 100, 100, { isGeneral: true, id: 'gen' });
    const nearby = createFightingUnit('Blade', 'player-1', 140, 100, { id: 'near' });
    const far = createFightingUnit('Blade', 'player-1', 100, 450, { id: 'far' });
    const units = [general, nearby, far];
    assert.equal(rules.getDraftMoveCost(['gen'], units, { roads: [], features: [] }), 1);
    assert.equal(rules.getDraftMoveCost(['near'], units, { roads: [], features: [] }), 1);
    assert.equal(rules.getDraftMoveCost(['far'], units, { roads: [], features: [] }), 2);
});

test('units outside general reach are marked out of command', () => {
    const general = createFightingUnit('Hero', 'player-1', 100, 100, { isGeneral: true, id: 'gen' });
    const nearby = createFightingUnit('Blade', 'player-1', 140, 100, { id: 'near' });
    const far = createFightingUnit('Blade', 'player-1', 100, 450, { id: 'far' });
    const enemy = createFightingUnit('Blade', 'player-2', 100, 450, { id: 'enemy' });
    const terrain = { roads: [], features: [] };
    const units = [general, nearby, far, enemy];
    assert.equal(rules.isArmyUnitOutOfCommand(far, units, terrain), true);
    assert.equal(rules.isArmyUnitOutOfCommand(nearby, units, terrain), false);
    assert.equal(rules.isArmyUnitOutOfCommand(general, units, terrain), false);
    assert.equal(rules.isArmyUnitOutOfCommand(enemy, units, terrain), false);

    const app = createAppHarness({
        state: { units, terrain }
    });
    const arcs = [];
    let strokeCount = 0;
    app.drawOutOfCommandMarks({
        save() {},
        restore() {},
        beginPath() {},
        fill() {},
        stroke() {
            strokeCount += 1;
        },
        arc(x, y, radius) {
            arcs.push({ x, y, radius });
        }
    }, far);
    assert.equal(arcs.length, 4);
    assert.equal(strokeCount, 0);
    const frontLeft = geometry.getUnitCorners(far).frontLeft;
    const right = geometry.getRightVector(far.rotation);
    const forward = geometry.getForwardVector(far.rotation);
    const fromCorner = geometry.subtract(arcs[0], frontLeft);
    assert.ok(Math.abs(geometry.dot(fromCorner, right) - geometry.dot(fromCorner, geometry.scaleVector(forward, -1))) < 0.0001);
    const nearArcs = [];
    app.drawOutOfCommandMarks({
        save() {},
        restore() {},
        beginPath() {},
        fill() {},
        stroke() {},
        arc() {
            nearArcs.push(1);
        }
    }, nearby);
    assert.equal(nearArcs.length, 0);
});

test('ordering a unit more than 600p away across a wood costs an extra PIP', () => {
    const general = createFightingUnit('Hero', 'player-1', 80, 200, { isGeneral: true, id: 'gen' });
    const across = createFightingUnit('Blade', 'player-1', 280, 200, { id: 'across' });
    const terrain = {
        roads: [],
        features: [{ kind: 'forest', cx: 180, cy: 200, rx: 30, ry: 40, rotation: 0, wobble: 0 }]
    };
    assert.equal(rules.getDraftMoveCost(['across'], [general, across], terrain), 2);
    assert.equal(rules.getDraftMoveCost(['across'], [general, across], { roads: [], features: [] }), 1);
});

test('a distant order is disabled when only one PIP remains', () => {
    const general = createFightingUnit('Hero', 'player-1', 100, 100, { isGeneral: true, id: 'gen' });
    const far = createFightingUnit('Blade', 'player-1', 100, 450, { id: 'far' });
    const app = createAppHarness({
        state: {
            mode: 'game',
            setupStage: 'game',
            phase: 'move',
            remainingMoves: 1,
            units: [general, far]
        }
    });
    assert.equal(app.ensureDraft(['far']), false);
    assert.match(app.state.status, /requires 2/);
    assert.equal(app.shouldMarkUnaffordableUnit(far), true);
    assert.equal(app.shouldMarkUnaffordableUnit(general), false);
    assert.equal(app.ensureDraft(['gen']), true);
});

test('losing the general while behind on AP ends the battle', () => {
    const app = createAppHarness({
        state: {
            mode: 'game',
            setupStage: 'game',
            startingArmyValueByPlayerId: { 'player-1': 24, 'player-2': 24 },
            units: [
                createFightingUnit('Hero', 'player-2', 400, 400, { isGeneral: true, id: 'p2-gen' })
            ]
        }
    });
    app.state.losses['player-1'] = [{ id: 'p1-gen', type: 'Hero', value: 4, isGeneral: true }];
    app.state.losses['player-2'] = [{ id: 'p2-blade', type: 'Blade', value: 2 }];
    app.advanceToNextTurn();
    assert.ok(app.state.victory);
    assert.equal(app.state.victory.reasonId, 'general-lost');
    assert.equal(app.state.victory.loserPlayerId, 'player-1');
});

test('losing the general does not end the battle when that side is not behind on AP', () => {
    const app = createAppHarness({
        state: {
            mode: 'game',
            setupStage: 'game',
            startingArmyValueByPlayerId: { 'player-1': 24, 'player-2': 24 },
            units: [
                createFightingUnit('Hero', 'player-2', 400, 400, { isGeneral: true, id: 'p2-gen' })
            ]
        }
    });
    app.state.losses['player-1'] = [{ id: 'p1-gen', type: 'Hero', value: 4, isGeneral: true }];
    app.state.losses['player-2'] = [{ id: 'p2-hero', type: 'Hero', value: 4 }];
    app.advanceToNextTurn();
    assert.ok(!app.state.victory);
});

test('general reach draws black 600p and 1200p rings around on-board generals', () => {
    const general = createFightingUnit('Hero', 'player-1', 200, 200, { isGeneral: true, id: 'gen' });
    const reserved = createFightingUnit('Hero', 'player-2', 400, 400, { isGeneral: true, id: 'reserved' });
    reserved.inReserve = true;
    const app = createAppHarness({
        state: {
            showGeneralReach: true,
            units: [general, reserved]
        }
    });
    assert.deepEqual(app.getGeneralReachRadii(), [
        data.pacesToMm(data.GENERAL_WOOD_COMMAND_PACES),
        data.pacesToMm(data.GENERAL_COMMAND_PACES)
    ]);
    const arcs = [];
    const strokes = [];
    app.drawGeneralReachOverlays({
        save() {},
        restore() {},
        beginPath() {},
        stroke() {},
        arc(x, y, radius) {
            arcs.push({ x, y, radius });
        },
        set strokeStyle(value) {
            strokes.push(value);
        },
        get strokeStyle() {
            return strokes[strokes.length - 1];
        }
    });
    assert.equal(arcs.length, 2);
    assert.equal(arcs[0].radius, data.pacesToMm(600));
    assert.equal(arcs[1].radius, data.pacesToMm(1200));
    assert.ok(strokes.includes('#000000'));
    app.state.showGeneralReach = false;
    const offArcs = [];
    app.drawGeneralReachOverlays({
        save() {},
        restore() {},
        beginPath() {},
        stroke() {},
        arc(x, y, radius) {
            offArcs.push({ x, y, radius });
        }
    });
    assert.equal(offArcs.length, 0);
});
