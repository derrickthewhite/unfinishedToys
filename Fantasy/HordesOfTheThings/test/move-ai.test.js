const test = require('node:test');
const assert = require('node:assert/strict');

const moveAi = require('../src/ai/move.js');
const {
    data,
    geometry,
    rules,
    createBlade,
    createArtillery,
    createRankPair,
    createAppHarness
} = require('./harness.js');

function getPlayerId(unit) {
    return unit.playerId;
}

function wireDraftValidation(app) {
    app.evaluateDraft = function evaluateDraft() {
        const draft = this.state.draft;
        if (!draft) {
            return;
        }
        const result = rules.validateDraftState(draft, this.state.units, this.state.terrain);
        draft.invalidIds = result.invalidIds;
        draft.reasonById = result.reasonById;
        draft.cornerViolations = result.cornerViolations;
    };
    app.getSelectedUnits = function getSelectedUnits() {
        return this.state.selectedIds.map((unitId) => this.getUnitById(unitId)).filter(Boolean);
    };
}

function createSpear(id, x, y, playerId = 'player-1') {
    return {
        id,
        type: 'Spear',
        playerId,
        width: 40,
        depth: 20,
        x,
        y,
        rotation: 0,
        movedThisTurn: false,
        troopClass: 'infantry',
        moves: { road: 100, good: 50, bad: 50, water: 25 },
        ranged: null,
        value: 2,
        strength: { infantry: 4, mounted: 4 },
        combat: { ignoresBadGoingPenalty: false }
    };
}

function createKnights(id, x, y, playerId = 'player-1') {
    return {
        id,
        type: 'Knights',
        playerId,
        width: 40,
        depth: 20,
        x,
        y,
        rotation: 0,
        movedThisTurn: false,
        troopClass: 'mounted',
        moves: { road: 150, good: 100, bad: 50, water: 25 },
        ranged: null,
        value: 3,
        strength: { infantry: 3, mounted: 5 },
        combat: { ignoresBadGoingPenalty: false }
    };
}

test('scoreFightQuality rewards stacked support and matchup on a new contact', () => {
    const terrain = createEmptyTerrain();
    const knights = {
        ...createKnights('r1', 140, 220, 'player-2'),
        rotation: Math.PI
    };
    const lead = createSpear('s1', 60, 220);
    const support = createSpear('s2', 60, 240);
    const before = [lead, support, knights];
    const after = [
        { ...lead, x: 100, y: 220 },
        { ...support, x: 100, y: 240 },
        knights
    ];
    const quality = moveAi.scoreFightQuality(before, after, 'player-1', terrain, ['s1', 's2']);
    assert.ok(quality.modifiers > 0);
    assert.ok(quality.matchup > 0);
    assert.ok(quality.newContact > 0);
});

test('scoreFightQuality credits a delivered flank or rear and penalizes receiving one', () => {
    const terrain = createEmptyTerrain();
    const flanker = {
        ...createBlade('atk', 100, 200),
        rotation: Math.PI / 2
    };
    const flanked = {
        ...createBlade('def', 100, 200, 'player-2'),
        type: 'Hero',
        depth: 40,
        troopClass: 'mounted',
        rotation: 0,
        strength: { infantry: 5, mounted: 5 }
    };
    const delivered = moveAi.scoreFightQuality(
        [{ ...flanker, y: 400 }, flanked],
        [flanker, flanked],
        'player-1',
        terrain,
        ['atk']
    );
    const suffered = moveAi.scoreFightQuality(
        [{ ...flanked, playerId: 'player-1', y: 400 }, { ...flanker, playerId: 'player-2' }],
        [{ ...flanked, playerId: 'player-1' }, { ...flanker, playerId: 'player-2' }],
        'player-1',
        terrain,
        ['def']
    );
    const rearAttacker = createBlade('rear', 100, 220);
    const rearTarget = { ...createBlade('front', 100, 200, 'player-2'), rotation: 0 };
    const rear = moveAi.scoreFightQuality(
        [{ ...rearAttacker, y: 400 }, rearTarget],
        [rearAttacker, rearTarget],
        'player-1',
        terrain,
        ['rear']
    );

    assert.equal(delivered.modifiers, 1);
    assert.equal(suffered.modifiers, -1);
    assert.equal(rear.modifiers, 1);
});

test('scoreFormationSupport rewards dressing a straggler into an existing rank', () => {
    const terrain = createEmptyTerrain();
    const line = [
        createBlade('u1', 100, 400),
        createBlade('u2', 140, 400)
    ];
    const straggler = createBlade('u3', 100, 520);
    const before = [...line, straggler];
    const after = [
        ...line,
        { ...straggler, x: 180, y: 400 }
    ];
    const support = moveAi.scoreFormationSupport(
        before,
        after,
        'player-1',
        getPlayerId,
        ['u3'],
        terrain
    );
    assert.ok(support.dress > 0);
});

test('line step rewards matching a friendly front and not stepping past it', () => {
    const terrain = createEmptyTerrain();
    const leader = createBlade('lead', 140, 150);
    const trailer = createBlade('trail', 180, 200);
    const level = createBlade('level', 100, 150);
    const enemy = { ...createBlade('enemy', 200, 40), playerId: 'player-2', rotation: Math.PI };
    const before = [leader, trailer, level, enemy];
    const matched = moveAi.scoreCandidate(
        before,
        [leader, { ...trailer, y: 150 }, level, enemy],
        'player-1',
        'player-2',
        getPlayerId,
        ['trail'],
        terrain,
        { moveKind: 'forward', distance: 50, remainingMoves: 4 }
    );
    const steppedPast = moveAi.scoreCandidate(
        before,
        [leader, trailer, { ...level, y: 100 }, enemy],
        'player-1',
        'player-2',
        getPlayerId,
        ['level'],
        terrain,
        { moveKind: 'forward', distance: 50, remainingMoves: 4 }
    );

    assert.ok(matched.breakdown.lineStep > 0.3, `expected a line-step bonus, got ${matched.breakdown.lineStep}`);
    assert.equal(steppedPast.breakdown.lineStep, 0);
    assert.ok(matched.total > steppedPast.total);
});

test('line step is withheld when catching up loses the fight', () => {
    const terrain = createEmptyTerrain();
    const leader = createBlade('lead', 60, 180);
    const horde = {
        ...createBlade('horde', 100, 240),
        type: 'Horde',
        depth: 40,
        strength: { infantry: 2, mounted: 2 }
    };
    const enemy = { ...createSpear('spear', 140, 180), playerId: 'player-2', rotation: Math.PI };
    const before = [leader, horde, enemy];
    const after = [leader, { ...horde, y: 180 }, enemy];
    const scored = moveAi.scoreCandidate(
        before,
        after,
        'player-1',
        'player-2',
        getPlayerId,
        ['horde'],
        terrain,
        { moveKind: 'forward', distance: 70, remainingMoves: 4 }
    );

    assert.ok(scored.breakdown.fight < 0, `expected a losing fight, got ${scored.breakdown.fight}`);
    assert.equal(scored.breakdown.lineStep, 0);
});

test('a trailing element matches the step ahead of a further bound', () => {
    const leader = createBlade('lead', 140, 150);
    const trailer = createBlade('trail', 180, 200);
    const enemy = { ...createBlade('enemy', 220, 40), playerId: 'player-2', rotation: Math.PI };
    const suggestion = moveAi.findBestAutoMove({
        units: [leader, trailer, enemy],
        terrain: createEmptyTerrain(),
        activePlayerId: 'player-1',
        remainingMoves: 4,
        getPlayerId
    });

    assert.ok(suggestion, 'expected a move');
    assert.deepEqual(suggestion.unitIds, ['trail']);
    assert.equal(suggestion.moveKind, 'forward');
    assert.ok(suggestion.breakdown.lineStep > 0);
});

test('move benefit cutoff accepts a modest formation step', () => {
    assert.equal(moveAi.MIN_BENEFIT, 0.2);
});

test('scoreFormationSupport penalizes breaking an existing stacked combat', () => {
    const terrain = createEmptyTerrain();
    const blade = {
        ...createBlade('r1', 140, 220),
        playerId: 'player-2',
        rotation: Math.PI
    };
    const front = createSpear('s1', 100, 220);
    const support = createSpear('s2', 100, 240);
    const before = [front, support, blade];
    const after = [
        { ...front, x: 100, y: 220 },
        { ...support, x: 60, y: 240 },
        blade
    ];
    const scored = moveAi.scoreFormationSupport(
        before,
        after,
        'player-1',
        getPlayerId,
        ['s2'],
        terrain
    );
    assert.ok(scored.stackBreak < 0);
});

test('scoreFightQuality penalizes shuffling an existing melee without improvement', () => {
    const terrain = createEmptyTerrain();
    const blade = {
        ...createBlade('r1', 140, 220),
        playerId: 'player-2',
        rotation: Math.PI
    };
    const spear = createSpear('s1', 100, 220);
    const before = [spear, blade];
    const after = [{ ...spear, x: 102, y: 220 }, blade];
    const quality = moveAi.scoreFightQuality(before, after, 'player-1', terrain, ['s1']);
    assert.ok(quality.newContact < 0);
});

test('collectMoveCandidateGroups includes singles and rank subsets, not only the largest rank', () => {
    const units = [
        createBlade('u1', 100, 400),
        createBlade('u2', 140, 400),
        createBlade('u3', 180, 400)
    ];
    const groups = moveAi.collectMoveCandidateGroups(units, 'player-1', getPlayerId);
    const keys = groups.map((group) => [...group.unitIds].sort().join(',')).sort();
    assert.ok(keys.includes('u1'));
    assert.ok(keys.includes('u2'));
    assert.ok(keys.includes('u3'));
    assert.ok(keys.includes('u1,u2'));
    assert.ok(keys.includes('u2,u3'));
    assert.ok(keys.includes('u1,u2,u3'));
    assert.equal(keys.filter((key) => key.includes('u1') && key.includes('u2') && !key.includes('u3')).length, 1);
});

function createEmptyTerrain() {
    return { roads: [], features: [] };
}

function createStragglerScenario() {
    return {
        terrain: createEmptyTerrain(),
        units: [
            createBlade('u1', 100, 130),
            createBlade('u2', 140, 130),
            createBlade('u3', 400, 580),
            { ...createBlade('r1', 400, 100, 'player-2') }
        ]
    };
}

test('scoreAdvance rewards more material moved via mean × sqrt(n) scaling', () => {
    const enemy = { ...createBlade('r1', 400, 100), playerId: 'player-2', rotation: Math.PI };
    const left = createBlade('u1', 100, 400);
    const middle = createBlade('u2', 140, 400);
    const right = createBlade('u3', 180, 400);
    const before = [left, middle, right, enemy];
    const afterSingle = [{ ...middle, y: 350 }, left, right, enemy];
    const afterRank = [
        { ...left, y: 350 },
        { ...middle, y: 350 },
        { ...right, y: 350 },
        enemy
    ];
    const single = moveAi.scoreAdvance(before, afterSingle, ['u2'], 'player-1', 'player-2', getPlayerId);
    const rank = moveAi.scoreAdvance(before, afterRank, ['u1', 'u2', 'u3'], 'player-1', 'player-2', getPlayerId);
    // Moving the same distance with 3 units should score sqrt(3) times higher than 1 unit
    assert.ok(single > 0);
    assert.ok(rank > single, 'rank advance should exceed single-unit advance');
    assert.ok(Math.abs(rank - single * Math.sqrt(3)) < 0.05, `rank ${rank} should be single × √3 = ${single * Math.sqrt(3)}`);
});

test('findBestAutoMove prefers moving a whole rank over peeling one unit from the middle', () => {
    const units = [
        createBlade('u1', 100, 400),
        createBlade('u2', 140, 400),
        createBlade('u3', 180, 400),
        { ...createBlade('r1', 140, 80), playerId: 'player-2', rotation: Math.PI }
    ];
    const suggestion = moveAi.findBestAutoMove({
        units,
        terrain: createEmptyTerrain(),
        activePlayerId: 'player-1',
        remainingMoves: 4,
        getPlayerId
    });
    assert.ok(suggestion);
    assert.deepEqual([...suggestion.unitIds].sort(), ['u1', 'u2', 'u3']);
});

test('findBestAutoMove can prefer a straggler single over a larger formation', () => {
    const { units, terrain } = createStragglerScenario();
    const suggestion = moveAi.findBestAutoMove({
        units,
        terrain,
        activePlayerId: 'player-1',
        remainingMoves: 4,
        getPlayerId
    });
    assert.ok(suggestion);
    assert.deepEqual(suggestion.unitIds, ['u3']);
    assert.ok(suggestion.distance > 0);
});

test('scoreRecoilRisk penalizes moving into a recoil death pinch', () => {
    const terrain = {
        roads: [],
        features: [{ kind: 'water', cx: 100, cy: 250, rx: 30, ry: 30, wobble: 0 }]
    };
    const enemy = {
        ...createBlade('e1', 140, 220),
        playerId: 'player-2',
        rotation: Math.PI
    };
    const before = [createBlade('u1', 100, 320), enemy];
    const after = [createBlade('u1', 100, 220), enemy];
    const risk = moveAi.scoreRecoilRisk(before, after, 'player-1', getPlayerId, ['u1'], terrain);
    assert.ok(risk.recoilDeath < 0);
});

test('collectExtendedMoveCandidates includes wheel and reserve redeploy options', () => {
    const units = [
        createBlade('u1', 100, 400),
        createBlade('u2', 140, 400)
    ];
    const reserveUnits = [{
        id: 'h1',
        type: 'Horde',
        playerId: 'player-1',
        width: 40,
        depth: 40,
        inReserve: true,
        troopClass: 'infantry',
        moves: { road: 400, good: 200, bad: 200, water: 100 },
        strength: { infantry: 2, mounted: 2 },
        combat: { ignoresBadGoingPenalty: false }
    }];
    const candidates = moveAi.collectExtendedMoveCandidates({
        units,
        terrain: createEmptyTerrain(),
        activePlayerId: 'player-1',
        remainingMoves: 2,
        getPlayerId,
        reserveUnits
    });
    assert.ok(candidates.some((candidate) => candidate.moveKind === 'wheel-left'));
    assert.ok(candidates.some((candidate) => candidate.moveKind === 'reserve-deploy'));
});

test('collectExtendedMoveCandidates skips wheel angles beyond the legal maximum', () => {
    const blade = createBlade('u1', 20, 20);
    const blocking = createBlade('u2', 60, 20);
    const candidates = moveAi.collectExtendedMoveCandidates({
        units: [blade, blocking],
        terrain: createEmptyTerrain(),
        activePlayerId: 'player-1',
        remainingMoves: 2,
        getPlayerId
    });
    const wheelAngles = candidates
        .filter((candidate) => candidate.unitIds[0] === 'u1' && candidate.moveKind === 'wheel-right')
        .map((candidate) => Math.round(((candidate.moveParam || 0) * 180) / Math.PI));
    assert.ok(wheelAngles.length > 0, 'expected at least one legal wheel-right candidate');
    assert.ok(wheelAngles.every((degrees) => degrees <= 45));
    assert.equal(wheelAngles.includes(45), false, 'expected 45° wheel to be omitted when blocked early');
});

test('collectExtendedMoveCandidates includes half forward for typical units', () => {
    const blade = createBlade('u1', 100, 400);
    const candidates = moveAi.collectExtendedMoveCandidates({
        units: [blade],
        terrain: createEmptyTerrain(),
        activePlayerId: 'player-1',
        remainingMoves: 2,
        getPlayerId
    });
    assert.ok(candidates.some((candidate) => (
        candidate.unitIds[0] === 'u1'
        && candidate.moveKind === 'forward'
        && candidate.moveParam === 0.5
    )));
    assert.equal(candidates.filter((candidate) => (
        candidate.unitIds[0] === 'u1' && candidate.moveKind === 'forward' && candidate.moveParam === 0.25
    )).length, 0);
});

test('collectExtendedMoveCandidates includes extra partial forward fractions for Flyers', () => {
    const flyer = {
        id: 'f1',
        type: 'Flyers',
        playerId: 'player-1',
        width: 40,
        depth: 30,
        x: 100,
        y: 400,
        rotation: 0,
        movedThisTurn: false,
        troopClass: 'mounted',
        moves: { road: 1200, good: 1200, bad: 1200, water: 1200 },
        ranged: null,
        value: 2,
        strength: { infantry: 2, mounted: 2 },
        combat: { ignoresBadGoingPenalty: false },
        movement: { ignoresTerrain: true, ignoresUnitsWhenUnengaged: true, disengageDistance: 20 }
    };
    const fractions = moveAi.collectExtendedMoveCandidates({
        units: [flyer],
        terrain: createEmptyTerrain(),
        activePlayerId: 'player-1',
        remainingMoves: 2,
        getPlayerId
    })
        .filter((candidate) => candidate.unitIds[0] === 'f1' && candidate.moveKind === 'forward' && candidate.moveParam !== null)
        .map((candidate) => candidate.moveParam)
        .sort();
    assert.deepEqual(fractions, [0.25, 0.5, 0.75]);
});

test('collectExtendedMoveCandidates includes partial forward fractions for fast Magicians', () => {
    const mag = createMagician('m1', 100, 400);
    const fractions = moveAi.collectExtendedMoveCandidates({
        units: [mag],
        terrain: createEmptyTerrain(),
        activePlayerId: 'player-1',
        remainingMoves: 4,
        getPlayerId
    })
        .filter((candidate) => candidate.unitIds[0] === 'm1' && candidate.moveKind === 'forward' && candidate.moveParam !== null)
        .map((candidate) => candidate.moveParam)
        .sort();
    assert.deepEqual(fractions, [0.5, 0.75]);
});

test('simulateMoveCandidate applies half of the max legal forward distance', () => {
    const blade = createBlade('u1', 100, 400);
    const enemy = { ...createBlade('e1', 100, 80, 'player-2'), rotation: Math.PI };
    const context = {
        units: [blade, enemy],
        terrain: createEmptyTerrain(),
        activePlayerId: 'player-1',
        remainingMoves: 2,
        getPlayerId
    };
    const full = moveAi.simulateMoveCandidate(context, {
        unitIds: ['u1'],
        analysis: rules.analyzeSelection([blade]),
        moveKind: 'forward',
        moveParam: null
    }, new Map());
    const half = moveAi.simulateMoveCandidate(context, {
        unitIds: ['u1'],
        analysis: rules.analyzeSelection([blade]),
        moveKind: 'forward',
        moveParam: 0.5
    }, new Map());
    assert.ok(full && half, 'expected full and half forward simulations to be legal');
    assert.ok(half.distance < full.distance, 'expected half forward to travel less than full');
    assert.ok(Math.abs(half.distance - (full.distance / 2)) <= 5, 'expected half forward to be roughly half the max distance');
});

test('findBestAutoMove can prefer reserve redeploy when a Horde lot is available', () => {
    const units = [{ ...createBlade('r1', 50, 50), playerId: 'player-2', rotation: Math.PI }];
    const reserveUnits = [{
        id: 'h1',
        type: 'Horde',
        playerId: 'player-1',
        width: 40,
        depth: 40,
        inReserve: true,
        troopClass: 'infantry',
        moves: { road: 400, good: 200, bad: 200, water: 100 },
        strength: { infantry: 2, mounted: 2 },
        combat: { ignoresBadGoingPenalty: false }
    }];
    const suggestion = moveAi.findBestAutoMove({
        units,
        terrain: createEmptyTerrain(),
        activePlayerId: 'player-1',
        remainingMoves: 2,
        getPlayerId,
        reserveUnits,
        getHomeEdge: () => 'bottom'
    });
    assert.ok(suggestion);
    assert.equal(suggestion.moveKind, 'reserve-deploy');
});

test('findBestAutoMove prefers reserve deploy over weak board moves when hordes are in reserve', () => {
    const friendly = createSpear('u1', 200, 400);
    const enemy = { ...createBlade('e1', 300, 50, 'player-2'), rotation: Math.PI };
    const reserveUnits = [{
        id: 'h1',
        type: 'Horde',
        playerId: 'player-1',
        width: 40,
        depth: 40,
        inReserve: true,
        troopClass: 'infantry',
        moves: { road: 400, good: 200, bad: 200, water: 100 },
        strength: { infantry: 2, mounted: 2 },
        combat: { ignoresBadGoingPenalty: false }
    }];
    const suggestion = moveAi.findBestAutoMove({
        units: [friendly, enemy],
        terrain: createEmptyTerrain(),
        activePlayerId: 'player-1',
        remainingMoves: 2,
        getPlayerId,
        reserveUnits,
        getHomeEdge: () => 'bottom'
    });
    assert.ok(suggestion);
    assert.equal(suggestion.moveKind, 'reserve-deploy');
    assert.equal(suggestion.reserveUnitId, 'h1');
});

function createHero(id, x, y, playerId = 'player-1') {
    return {
        id,
        type: 'Hero',
        playerId,
        width: 40,
        depth: 40,
        x,
        y,
        rotation: 0,
        movedThisTurn: false,
        troopClass: 'mounted',
        moves: { road: 125, good: 125, bad: 50, water: 25 },
        ranged: null,
        value: 4,
        strength: { infantry: 5, mounted: 5 },
        combat: { ignoresBadGoingPenalty: false }
    };
}

test('findBestAutoMove strongly prefers a 6-PIP ensorcelled Hero return', () => {
    const magician = {
        ...createMagician('mag', 280, 80, 'player-2'),
        rotation: Math.PI
    };
    const reserveUnits = [{
        ...createHero('hero', 280, 520),
        inReserve: true,
        ensorcelledByUnitId: 'mag'
    }];
    const suggestion = moveAi.findBestAutoMove({
        units: [magician],
        terrain: createEmptyTerrain(),
        activePlayerId: 'player-1',
        remainingMoves: 6,
        getPlayerId,
        reserveUnits,
        getHomeEdge: (playerId) => (playerId === 'player-2' ? 'top' : 'bottom')
    });
    assert.ok(suggestion);
    assert.equal(suggestion.moveKind, 'ensorcelled-return');
    assert.equal(suggestion.reserveUnitId, 'hero');
    assert.equal(suggestion.returnCost, 6);
    assert.ok(suggestion.score >= 15, `expected high ensorcelled score, got ${suggestion.score}`);
    assert.ok(
        suggestion.breakdown.ensorcelledReturn >= 16,
        `expected ensorcelledReturn breakdown >= 16, got ${suggestion.breakdown.ensorcelledReturn}`
    );
});

test('findBestAutoMove beats water escape for a 6-PIP ensorcelled Hero return', () => {
    const magician = {
        ...createMagician('mag', 280, 80, 'player-2'),
        rotation: Math.PI
    };
    const reserveUnits = [{
        ...createHero('hero', 280, 520),
        inReserve: true,
        ensorcelledByUnitId: 'mag'
    }];
    const wateryMagician = {
        ...createMagician('m2', 500, 75, 'player-1'),
        rotation: Math.PI,
        movedThisTurn: false
    };
    const terrain = {
        roads: [],
        features: [{ kind: 'water', cx: 500, cy: 53, rx: 42.5, ry: 35, wobble: 0 }]
    };
    const suggestion = moveAi.findBestAutoMove({
        units: [magician, wateryMagician],
        terrain,
        activePlayerId: 'player-1',
        remainingMoves: 6,
        getPlayerId,
        reserveUnits,
        getHomeEdge: (playerId) => (playerId === 'player-2' ? 'top' : 'bottom')
    });
    assert.ok(suggestion);
    assert.equal(suggestion.moveKind, 'ensorcelled-return');
});

test('playComputerMove deploys a Horde from reserve onto the home edge', async () => {
    const { createAppHarness } = require('./harness.js');
    const data = require('../src/data.js');
    const enemy = { ...createBlade('e1', 300, 50, 'player-2'), rotation: Math.PI };
    const app = createAppHarness({
        state: {
            setupStage: 'game',
            mode: 'game',
            phase: 'move',
            activePlayerId: 'player-1',
            remainingMoves: 2,
            units: [enemy],
            terrain: createEmptyTerrain(),
            homeEdgeByPlayerId: { 'player-1': 'bottom', 'player-2': 'top' }
        }
    });
    app.state.players['player-1'].controller = 'computer';
    app._skipControllerDelay = true;
    wireDraftValidation(app);
    const horde = data.createUnit('Horde', 'player-1', 'Undead', { x: 120, y: 660, rotation: 0 }, () => 'h1');
    app.sendUnitToReserve(horde);
    app.resetControllerRuntime();

    const result = await app.playComputerMove();

    assert.equal(result, 'moved');
    assert.equal(app.isUnitInReserve('h1'), false);
    const deployed = app.getUnitById('h1');
    assert.ok(deployed);
    assert.equal(deployed.y, data.BOARD_SIZE - deployed.depth);
    assert.equal(deployed.movedThisTurn, true);
    assert.equal(app.state.remainingMoves, 1);
    const arrows = app.getComputerMoveArrows();
    assert.equal(arrows.length, 1);
    assert.ok(arrows[0].from.y > data.BOARD_SIZE);
    assert.ok(arrows[0].to.y < data.BOARD_SIZE);
    app.resetControllerRuntime();
});

test('findBestAutoMove evaluates rank subsets rather than only the full rank', () => {
    const units = [
        createBlade('u1', 100, 400),
        createBlade('u2', 140, 400),
        createBlade('u3', 180, 400)
    ];
    const suggestion = moveAi.findBestAutoMove({
        units,
        terrain: data.createDefaultTerrain(),
        activePlayerId: 'player-1',
        remainingMoves: 4,
        getPlayerId
    });
    assert.ok(suggestion);
    assert.ok(suggestion.unitIds.length <= 3);
    assert.ok(suggestion.distance > 0);
});

test('findBestAutoMove skips groups that cost more PIPs than remain', () => {
    const magician = {
        id: 'm1',
        type: 'Magician',
        playerId: 'player-1',
        width: 40,
        depth: 20,
        x: 200,
        y: 400,
        rotation: 0,
        movedThisTurn: false,
        troopClass: 'infantry',
        moves: { road: 100, good: 50, bad: 50, water: 25 },
        ranged: { phase: 'shooting', range: 125, width: 120, requiresOwnTurn: true, requiresStationary: false },
        value: 4,
        strength: { infantry: 3, mounted: 3 },
        combat: { moveCost: 2, attackDeclareCost: 2, ignoresBadGoingPenalty: false }
    };
    const suggestion = moveAi.findBestAutoMove({
        units: [magician],
        terrain: data.createDefaultTerrain(),
        activePlayerId: 'player-1',
        remainingMoves: 1,
        getPlayerId
    });
    assert.equal(suggestion, null);
});

test('autoMove executes the chosen forward move and spends a PIP', async () => {
    const { units, terrain } = createStragglerScenario();
    const app = createAppHarness({
        state: {
            mode: 'game',
            phase: 'move',
            activePlayerId: 'player-1',
            remainingMoves: 3,
            terrain,
            units,
            selectedIds: []
        }
    });
    wireDraftValidation(app);
    const startY = units[2].y;
    await app.autoMove();
    assert.ok(app.state.status.startsWith('Auto Move:'));
    assert.equal(app.state.draft, null);
    assert.equal(app.state.remainingMoves, 2);
    assert.equal(units[2].movedThisTurn, true);
    assert.ok(units[2].y < startY);
    assert.equal(units[0].movedThisTurn, false);
    assert.equal(units[1].movedThisTurn, false);
    assert.ok(app.state.autoMoveGhost);
});

test('autoMove waits for acknowledgement when no beneficial move exists', () => {
    const app = createAppHarness({
        state: {
            mode: 'game',
            phase: 'move',
            autoMoveModalOpen: true,
            autoMoveInProgress: true
        }
    });
    app.showAutoMoveNoMovesAcknowledgement();
    assert.equal(app.state.autoMoveAwaitingAck, true);
    assert.equal(app.state.autoMoveInProgress, false);
    assert.equal(app.state.autoMoveModalOpen, true);
    app.acknowledgeAutoMoveModal();
    assert.equal(app.state.autoMoveModalOpen, false);
    assert.equal(app.state.autoMoveAwaitingAck, false);
    assert.match(app.state.status, /no beneficial forward move found/i);
});

test('undoFinishedMove restores a completed move this turn', () => {
    const { units, terrain } = createStragglerScenario();
    const app = createAppHarness({
        state: {
            mode: 'game',
            phase: 'move',
            activePlayerId: 'player-1',
            remainingMoves: 3,
            terrain,
            units,
            selectedIds: ['u3']
        }
    });
    wireDraftValidation(app);
    app.updateSelectionAnalysis();
    app.ensureDraft(['u3']);
    app.applyForwardMove(50);
    app.finishDraft();
    const movedY = units[2].y;
    assert.equal(app.state.remainingMoves, 2);
    app.undoFinishedMove();
    assert.equal(app.state.remainingMoves, 3);
    assert.equal(units[2].movedThisTurn, false);
    assert.ok(units[2].y > movedY);
    assert.equal(app.state.moveHistory.length, 0);
});

function createRiders(id, x, y, playerId = 'player-1') {
    return {
        id,
        type: 'Riders',
        playerId,
        width: 40,
        depth: 30,
        x,
        y,
        rotation: 0,
        movedThisTurn: false,
        troopClass: 'mounted',
        moves: { road: 125, good: 125, bad: 50, water: 25 },
        ranged: null,
        value: 2,
        strength: { infantry: 3, mounted: 3 },
        combat: { ignoresBadGoingPenalty: false }
    };
}

test('scoreStationaryShooter penalizes moving an Artillery unit with a target in range', () => {
    const terrain = createEmptyTerrain();
    // Enemy Blade placed directly in Artillery's shooting box (within 125mm range).
    const art = createArtillery('a1', 100, 300);
    const enemy = { ...createBlade('e1', 100, 200), playerId: 'player-2', rotation: Math.PI };
    const before = [art, enemy];
    // Now Artillery has a live target — moving it should be penalised.
    const artMoved = moveAi.scoreStationaryShooter(before, ['a1'], terrain, getPlayerId);
    assert.ok(artMoved < 0, 'moving Artillery with targets in range should incur a penalty');

    // Artillery far from any enemy — free to advance.
    const farEnemy = { ...createBlade('e2', 100, 50), playerId: 'player-2', rotation: Math.PI };
    const noTarget = moveAi.scoreStationaryShooter([art, farEnemy], ['a1'], terrain, getPlayerId);
    assert.equal(noTarget, 0, 'moving Artillery with no targets in range should not be penalized');

    // Non-stationary unit is never penalised.
    const bladeMoved = moveAi.scoreStationaryShooter(before, ['e1'], terrain, getPlayerId);
    assert.equal(bladeMoved, 0, 'moving a non-stationary unit should not be penalized');
});

test('findBestAutoMove does not advance Artillery when it already has a target in range', () => {
    // Artillery at y=300, enemy at y=200 (100mm apart, within 125mm range).
    // Moving sacrifices a live shot — should stay.
    const art = createArtillery('a1', 100, 300);
    const enemy = { ...createBlade('e1', 100, 200), playerId: 'player-2', rotation: Math.PI };
    const units = [art, enemy];
    const terrain = createEmptyTerrain();

    const suggestion = moveAi.findBestAutoMove({
        units,
        terrain,
        activePlayerId: 'player-1',
        remainingMoves: 3,
        getPlayerId
    });

    // Artillery should not be the chosen unit when it has a live target.
    if (suggestion) {
        assert.ok(
            !suggestion.unitIds.includes('a1'),
            `Artillery should not move when it has a target in range (chose: ${JSON.stringify(suggestion.unitIds)})`
        );
    }
});

function createMagician(id, x, y, playerId = 'player-1') {
    // Range in mm: MAGICIAN_MAX_RANGE_PACES * MM_PER_PACE = 600 * 0.25 = 150
    return {
        id,
        type: 'Magician',
        playerId,
        width: 40,
        depth: 40,
        x,
        y,
        rotation: 0,
        movedThisTurn: false,
        troopClass: 'mounted',
        moves: { road: 125, good: 125, bad: 50, water: 25 },
        ranged: { phase: 'shooting', range: 150, magician: true, requiresOwnTurn: true },
        value: 4,
        strength: { infantry: 4, mounted: 4 },
        combat: { ignoresBadGoingPenalty: false, moveCost: 2, attackDeclareCost: 2 }
    };
}

test('scoreStationaryShooter penalizes moving a Magician that has a target in range', () => {
    const terrain = createEmptyTerrain();
    const enemy = { ...createBlade('e1', 100, 200), playerId: 'player-2', rotation: Math.PI };
    const mag = createMagician('m1', 100, 300);
    const before = [mag, enemy];
    // Moving the magician when it has a target should incur a penalty.
    const withTarget = moveAi.scoreStationaryShooter(before, ['m1'], terrain, getPlayerId);
    assert.ok(withTarget < 0, 'moving Magician with targets in range should incur a penalty');

    // Moving a Magician with no targets in range should not.
    const farEnemy = { ...createBlade('e2', 100, 900), playerId: 'player-2', rotation: Math.PI };
    const noTarget = moveAi.scoreStationaryShooter([mag, farEnemy], ['m1'], terrain, getPlayerId);
    assert.equal(noTarget, 0, 'moving Magician with no targets should not be penalized');
});

test('scoreRangedOpportunity penalizes moving a Magician away from a valid target', () => {
    const terrain = createEmptyTerrain();
    const enemy = { ...createBlade('e1', 100, 200), playerId: 'player-2', rotation: Math.PI };
    const mag = createMagician('m1', 100, 300);
    const before = [mag, enemy];

    const opp = moveAi.scoreRangedOpportunity(before, ['m1'], 'player-1', 'player-2', getPlayerId, terrain);
    assert.ok(opp < 0, 'moving a Magician away from a valid target should have a negative opportunity score');

    // A Blade unit (no ranged) should not be affected.
    const bladeOpp = moveAi.scoreRangedOpportunity(before, ['e1'], 'player-2', 'player-1', getPlayerId, terrain);
    assert.equal(bladeOpp, 0, 'non-ranged units should have zero ranged opportunity score');
});

test('findBestAutoMove reserves a Magician shot instead of moving when a target is in range', () => {
    // Magician at y=300 facing up; enemy Blade at y=200 (100mm away, within 150mm range).
    // Reserving the shot should beat advancing the Magician or a distant friendly.
    const mag = createMagician('m1', 100, 300);
    const spear = createSpear('s1', 400, 500);
    const enemy = { ...createBlade('e1', 100, 200), playerId: 'player-2', rotation: Math.PI };
    const units = [mag, spear, enemy];
    const terrain = createEmptyTerrain();

    const suggestion = moveAi.findBestAutoMove({
        units,
        terrain,
        activePlayerId: 'player-1',
        remainingMoves: 4,
        getPlayerId
    });

    assert.ok(suggestion);
    assert.equal(suggestion.moveKind, 'hold-magician-shot');
    assert.deepEqual(suggestion.unitIds, ['m1']);
    assert.ok(suggestion.score >= 6, `expected a high reservation score, got ${suggestion.score}`);
    const after = suggestion.afterUnits.find((unit) => unit.id === 'm1');
    assert.equal(after.x, mag.x);
    assert.equal(after.y, mag.y);
    assert.equal(after.heldShot, true);
    assert.equal(mag.heldShot, undefined);
});

test('findBestAutoMove prefers reserving the Magician who can shoot the better target', () => {
    const heroMagician = createMagician('m-hero', 100, 300);
    const bladeMagician = createMagician('m-blade', 700, 300);
    const hero = {
        ...createHero('hero', 100, 200, 'player-2'),
        rotation: Math.PI
    };
    const blade = { ...createBlade('blade', 700, 200, 'player-2'), rotation: Math.PI };
    const suggestion = moveAi.findBestAutoMove({
        units: [bladeMagician, heroMagician, hero, blade],
        terrain: createEmptyTerrain(),
        activePlayerId: 'player-1',
        remainingMoves: 4,
        getPlayerId
    });

    assert.equal(suggestion.moveKind, 'hold-magician-shot');
    assert.deepEqual(suggestion.unitIds, ['m-hero']);
});

test('findBestAutoMove does not reserve a Magician shot without a target or enough PIPs', () => {
    const mag = createMagician('m1', 100, 300);
    const farEnemy = { ...createBlade('e1', 100, 900), playerId: 'player-2', rotation: Math.PI };
    const outOfRange = moveAi.collectHoldMagicianShotCandidates({
        units: [mag, farEnemy],
        terrain: createEmptyTerrain(),
        activePlayerId: 'player-1',
        remainingMoves: 4,
        getPlayerId
    });
    assert.equal(outOfRange.length, 0);

    const inRange = { ...createBlade('e2', 100, 200), playerId: 'player-2', rotation: Math.PI };
    const shortOnPips = moveAi.collectHoldMagicianShotCandidates({
        units: [mag, inRange],
        terrain: createEmptyTerrain(),
        activePlayerId: 'player-1',
        remainingMoves: 1,
        getPlayerId
    });
    assert.equal(shortOnPips.length, 0);

    mag.heldShot = true;
    const alreadyHeld = moveAi.collectHoldMagicianShotCandidates({
        units: [mag, inRange],
        terrain: createEmptyTerrain(),
        activePlayerId: 'player-1',
        remainingMoves: 4,
        getPlayerId
    });
    assert.equal(alreadyHeld.length, 0);
});

test('playComputerMove reserves a Magician shot and undo releases it', async () => {
    const mag = createMagician('m1', 100, 300);
    const enemy = { ...createBlade('e1', 100, 200), playerId: 'player-2', rotation: Math.PI };
    const app = createAppHarness({
        state: {
            setupStage: 'game',
            mode: 'game',
            phase: 'move',
            activePlayerId: 'player-1',
            remainingMoves: 4,
            units: [mag, enemy],
            terrain: createEmptyTerrain(),
            homeEdgeByPlayerId: { 'player-1': 'bottom', 'player-2': 'top' }
        }
    });
    app.state.players['player-1'].controller = 'computer';
    app._skipControllerDelay = true;
    wireDraftValidation(app);
    app.resetControllerRuntime();

    const result = await app.playComputerMove();

    assert.equal(result, 'moved');
    assert.equal(mag.heldShot, true);
    assert.equal(mag.movedThisTurn, false);
    assert.equal(app.state.remainingMoves, 2);
    assert.equal(app.state.phase, 'move');
    assert.equal(app.getShootingDeclareCost(mag, false), 0);
    assert.equal(app.getComputerMoveArrows().length, 0);

    app.undoFinishedMove();
    assert.equal(mag.heldShot, false);
    assert.equal(app.state.remainingMoves, 4);
    app.resetControllerRuntime();
});

test('findBestAutoMoveAsync scores move candidates after form-up without melee preview crash', async () => {
    const { snapshot } = require('./fixtures/melee-preview-crash-save.json');
    const result = await moveAi.findBestAutoMoveAsync({
        units: snapshot.units,
        terrain: snapshot.terrain,
        activePlayerId: snapshot.activePlayerId,
        remainingMoves: snapshot.remainingMoves,
        getPlayerId: (unit) => unit.playerId,
        snapEnabled: snapshot.snapEnabled,
        reserveUnits: snapshot.reserveUnits || [],
        getHomeEdge: (playerId) => snapshot.homeEdgeByPlayerId[playerId]
    });

    assert.equal(result.cancelled, false);
});

test('findBestAutoMoveAsync wheels a Magician out of water when forward stays wet', async () => {
    const { snapshot } = require('./fixtures/stuck-move-save.json');
    const result = await moveAi.findBestAutoMoveAsync({
        units: snapshot.units,
        terrain: snapshot.terrain,
        activePlayerId: snapshot.activePlayerId,
        remainingMoves: snapshot.remainingMoves,
        getPlayerId: (unit) => unit.playerId,
        snapEnabled: snapshot.snapEnabled,
        reserveUnits: snapshot.reserveUnits || [],
        getHomeEdge: (playerId) => snapshot.homeEdgeByPlayerId[playerId]
    });

    assert.equal(result.cancelled, false);
    assert.ok(result.suggestion, 'expected a move suggestion');
    assert.equal(result.suggestion.unitIds.includes('unit-20'), true);
    const rules = require('../src/rules/index.js');
    const after = result.suggestion.afterUnits.find((unit) => unit.id === 'unit-20');
    assert.ok(after, 'expected trial position for unit-20');
    assert.equal(
        rules.sampleUnitTerrain(after, snapshot.terrain).has('water'),
        false,
        'expected unit-20 to leave water entirely'
    );
    assert.ok(
        result.suggestion.moveKind === 'sidestep-left'
            || result.suggestion.moveKind === 'sidestep-right'
            || result.suggestion.moveKind === 'wheel-left'
            || result.suggestion.moveKind === 'wheel-right',
        `expected lateral water escape, got ${result.suggestion.moveKind}`
    );
});

test('a blade steps up to a friendly front instead of sidestepping off the line', () => {
    const { snapshot } = require('./fixtures/stuck-move-save.json');
    const { collectExtendedMoveCandidates } = require('../src/ai/move-candidates.js');
    const { simulateMoveCandidate } = require('../src/ai/move-simulate.js');
    const context = {
        units: snapshot.units,
        terrain: snapshot.terrain,
        activePlayerId: snapshot.activePlayerId,
        remainingMoves: snapshot.remainingMoves,
        getPlayerId: (unit) => unit.playerId,
        snapEnabled: snapshot.snapEnabled,
        reserveUnits: snapshot.reserveUnits || [],
        getHomeEdge: (playerId) => snapshot.homeEdgeByPlayerId[playerId]
    };
    const forward = collectExtendedMoveCandidates(context).find((entry) => (
        entry.unitIds.length === 1
        && entry.unitIds[0] === 'unit-11'
        && entry.moveKind === 'forward'
        && entry.moveParam == null
    ));
    assert.ok(forward, 'expected a forward candidate for the blade');
    const scored = simulateMoveCandidate(context, forward, new Map());
    assert.ok(scored, 'expected the forward step to be legal');
    assert.ok(scored.breakdown.lineStep > 0, `expected a line-step bonus, got ${scored.breakdown.lineStep}`);
    assert.ok(scored.score >= moveAi.MIN_BENEFIT, `expected the step to clear the cutoff, got ${scored.score}`);
});

test('sidestep keeps the stuck bonus when a lone forward step stays weak', () => {
    const blade = createBlade('b1', 200, 320);
    const neighbor = createBlade('b2', 280, 320);
    const enemy = { ...createBlade('e1', 200, 40), playerId: 'player-2', rotation: Math.PI };
    const context = {
        units: [blade, neighbor, enemy],
        terrain: createEmptyTerrain(),
        activePlayerId: 'player-1',
        remainingMoves: 3,
        getPlayerId
    };
    const candidate = moveAi.collectExtendedMoveCandidates(context).find((entry) => (
        entry.unitIds[0] === 'b1' && entry.moveKind === 'sidestep-left'
    ));
    assert.ok(candidate, 'expected a sidestep candidate');
    const scored = moveAi.simulateMoveCandidate(context, candidate, new Map());
    assert.ok(scored, 'expected the sidestep to be legal');
    assert.ok(
        scored.breakdown.lateralReposition >= 0.4,
        `expected stuck-forward sidestep bonus, got lateral ${scored.breakdown.lateralReposition}`
    );
});

test('findBestAutoMoveAsync sidesteps Panda Knights out of water', async () => {
    const { snapshot } = require('./fixtures/stuck-move-save.json');
    const rules = require('../src/rules/index.js');
    const result = await moveAi.findBestAutoMoveAsync({
        units: snapshot.units,
        terrain: snapshot.terrain,
        activePlayerId: 'player-1',
        remainingMoves: 3,
        getPlayerId: (unit) => unit.playerId,
        snapEnabled: snapshot.snapEnabled,
        reserveUnits: snapshot.reserveUnits || [],
        getHomeEdge: (playerId) => snapshot.homeEdgeByPlayerId[playerId]
    });

    assert.equal(result.cancelled, false);
    assert.ok(result.suggestion, 'expected a move suggestion');
    assert.ok(
        result.suggestion.unitIds.includes('unit-7') || result.suggestion.unitIds.includes('unit-8'),
        'expected a knight to leave water first'
    );
    const movedId = result.suggestion.unitIds[0];
    const after = result.suggestion.afterUnits.find((unit) => unit.id === movedId);
    assert.equal(
        rules.sampleUnitTerrain(after, snapshot.terrain).has('water'),
        false,
        'expected knight to leave water entirely'
    );
    assert.ok(
        result.suggestion.moveKind.startsWith('sidestep'),
        `expected sidestep water escape, got ${result.suggestion.moveKind}`
    );
});

test('findBestAutoMoveAsync steps a blade up to the line when the rest have already moved', async () => {
    const { snapshot } = require('./fixtures/stuck-move-save.json');
    const units = snapshot.units.map((unit) => ({ ...unit }));
    units.forEach((unit) => {
        if (unit.playerId === 'player-2' && unit.id !== 'unit-11') {
            unit.movedThisTurn = true;
        }
    });
    const result = await moveAi.findBestAutoMoveAsync({
        units,
        terrain: snapshot.terrain,
        activePlayerId: 'player-2',
        remainingMoves: 1,
        getPlayerId: (unit) => unit.playerId,
        snapEnabled: snapshot.snapEnabled,
        reserveUnits: snapshot.reserveUnits || [],
        getHomeEdge: (playerId) => snapshot.homeEdgeByPlayerId[playerId]
    });

    assert.equal(result.cancelled, false);
    assert.ok(result.suggestion, 'expected a move suggestion');
    assert.equal(result.suggestion.unitIds[0], 'unit-11');
    assert.equal(result.suggestion.moveKind, 'forward');
    assert.ok(
        result.suggestion.breakdown.lineStep > 0,
        `expected the blade to close up on the line, got lineStep ${result.suggestion.breakdown.lineStep}`
    );
});

test('evaluation labels and ghosts cover every unit in a formation move', () => {
    const aiEvaluation = require('../src/ai-evaluation.js');
    const blades = createRankPair('a', 'b', 100, 200, 0);
    const label = moveAi.describeMoveEvaluationLabel({
        analysis: { type: 'rank' },
        unitIds: ['a', 'b'],
        moveKind: 'forward',
        distance: 50,
        afterUnits: blades
    });
    assert.equal(label, 'Blade ×2 · rank · forward 50 mm');

    const decorated = aiEvaluation.decorateEvaluationCandidates([{
        label,
        score: 1.2,
        elapsedMs: 4,
        moveKind: 'forward',
        distance: 50,
        unitIds: ['a', 'b'],
        afterUnits: blades
    }], 'a');
    assert.equal(decorated.length, 1);
    assert.deepEqual(decorated[0].afterUnits.map((unit) => unit.id), ['a', 'b']);

    const app = createAppHarness();
    app.state.aiEvaluationMode = true;
    app.state.moveEvaluation = { loading: false, candidates: decorated };
    const [marker] = app.getMoveEvaluationMarkers();
    const left = geometry.getUnitCenter(blades[0]);
    const right = geometry.getUnitCenter(blades[1]);
    assert.ok(Math.abs(marker.center.x - ((left.x + right.x) / 2)) < 0.01);
    assert.ok(Math.abs(marker.center.y - ((left.y + right.y) / 2)) < 0.01);
});
