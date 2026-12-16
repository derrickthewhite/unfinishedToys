const test = require('node:test');
const assert = require('node:assert/strict');

const rules = require('../src/rules/index.js');
const geometry = require('../src/geometry.js');
const data = require('../src/data.js');

function cloneUnit(unit) {
    return JSON.parse(JSON.stringify(unit));
}

function createUnit(type, playerId, x, y, rotation) {
    const template = data.UNIT_TYPES[type];
    return {
        id: `${type}-${playerId}-${x}-${y}`,
        type,
        playerId,
        width: data.UNIT_WIDTH,
        depth: template.depth,
        x,
        y,
        rotation,
        troopClass: template.troopClass,
        moves: data.convertMovesToMm(template.moves),
        strength: { ...template.strength },
        movement: { ...(template.movement || {}) },
        combat: { ...(template.combat || {}) },
        ranged: data.convertRangedToMm(template.ranged)
    };
}

test('movement allowance uses the worst terrain rather than always min-by-value', () => {
    const rider = {
        moves: { road: 125, good: 125, bad: 50, water: 25 }
    };

    assert.equal(rules.movementAllowanceForSeverity(rider, rules.TERRAIN_SEVERITY.road), 125);
    assert.equal(rules.movementAllowanceForSeverity(rider, rules.TERRAIN_SEVERITY.good), 125);
    assert.equal(rules.movementAllowanceForSeverity(rider, rules.TERRAIN_SEVERITY.swamp), 50);
});

test('bent roads count along each arm and legacy strips still count', () => {
    const bend = { shape: 'bend', angle: 90, x: 300, y: 300, rotation: 0, width: 20 };
    const arm = Math.PI / 4;
    const onArm = {
        x: 300 + (Math.cos(arm) * 80),
        y: 300 + (Math.sin(arm) * 80)
    };
    assert.equal(rules.getTerrainTypeAt(onArm, { roads: [bend], features: [] }), 'road');
    assert.equal(rules.getTerrainTypeAt({ x: 300, y: 460 }, { roads: [bend], features: [] }), 'good');
    assert.equal(rules.getTerrainTypeAt({ x: 100, y: 40 }, {
        roads: [{ orientation: 'vertical', position: 100, width: 20 }],
        features: []
    }), 'road');
    assert.equal(rules.getTerrainTypeAt({ x: 140, y: 40 }, {
        roads: [{ orientation: 'vertical', position: 100, width: 20 }],
        features: []
    }), 'good');
});

test('road presence overrides water and impassable terrain for movement speed sampling', () => {
    const terrainTypes = new Set(['road', 'water', 'impassable']);
    const rider = {
        moves: { road: 125, good: 80, bad: 50, water: 25 }
    };

    const severity = rules.severityFromTerrain(terrainTypes);

    assert.equal(severity, rules.TERRAIN_SEVERITY.road);
    assert.equal(rules.movementAllowanceForSeverity(rider, severity), 125);
});

test('road contact at any sampled point keeps road speed for the whole move', () => {
    const shooters = {
        id: 'u1',
        type: 'Shooter',
        playerId: 'player-1',
        width: 40,
        depth: 20,
        x: 260,
        y: 520,
        rotation: 0,
        moves: { road: 100, good: 75, bad: 75, water: 25 }
    };
    const riders = {
        id: 'u2',
        type: 'Riders',
        playerId: 'player-1',
        width: 40,
        depth: 30,
        x: 300,
        y: 520,
        rotation: 0,
        moves: { road: 125, good: 125, bad: 50, water: 25 }
    };
    const origin = {
        u1: cloneUnit(shooters),
        u2: cloneUnit(riders)
    };

    shooters.y -= 85;
    riders.y -= 85;

    const result = rules.validateDraftState({ unitIds: ['u1', 'u2'], origin, history: [] }, [shooters, riders], data.createDefaultTerrain());

    assert.equal(result.invalidIds.size, 0);
});

test('rotation distance validation uses traveled corner path, not straight-line displacement', () => {
    const unit = {
        id: 'u1',
        type: 'Test',
        playerId: 'player-1',
        width: 40,
        depth: 20,
        x: 100,
        y: 120,
        rotation: 0,
        moves: { road: 10, good: 7.5, bad: 5, water: 2.5 }
    };
    const origin = { u1: cloneUnit(unit) };
    const center = geometry.getUnitCenter(unit);
    Object.assign(unit, geometry.buildUnitFromCenter(unit, center, Math.PI / 2));

    const result = rules.validateDraftState({ unitIds: ['u1'], origin, history: [] }, [unit], data.createDefaultTerrain());
    assert.equal(result.invalidIds.has('u1'), true);
    assert.equal(result.reasonById.get('u1'), 'A corner moved farther than the terrain-limited allowance.');
    assert.deepEqual(result.labelsById.get('u1'), ['distance']);
    assert.ok(result.cornerViolations.length > 0);
    assert.equal(result.cornerViolations[0].unitId, 'u1');
});

test('reversing in place does not consume corner travel when left-right corners are interchangeable', () => {
    const unit = {
        id: 'u1',
        type: 'Blade',
        playerId: 'player-1',
        width: 40,
        depth: 20,
        x: 100,
        y: 120,
        rotation: 0,
        moves: { road: 5, good: 5, bad: 5, water: 5 }
    };
    const reversed = geometry.reverseUnitFacing(unit);
    const origin = { u1: cloneUnit(unit) };

    const result = rules.validateDraftState({ unitIds: ['u1'], origin, history: [] }, [reversed], data.createDefaultTerrain());
    assert.equal(result.invalidIds.size, 0);
});

test('single-unit rotation can pass through starting formation contact when the final position is legal', () => {
    const unit = {
        id: 'u1',
        type: 'Blade',
        playerId: 'player-1',
        width: 40,
        depth: 20,
        x: 100,
        y: 120,
        rotation: 0,
        moves: { road: 100, good: 100, bad: 100, water: 100 }
    };
    const neighbor = {
        id: 'u2',
        type: 'Blade',
        playerId: 'player-1',
        width: 40,
        depth: 20,
        x: 140,
        y: 120,
        rotation: 0,
        moves: { road: 100, good: 100, bad: 100, water: 100 }
    };
    const origin = { u1: cloneUnit(unit) };
    const center = geometry.getUnitCenter(unit);
    Object.assign(unit, geometry.buildUnitFromCenter(unit, center, Math.PI / 2));

    const blocked = rules.validateDraftState({ unitIds: ['u1'], origin, history: [] }, [unit, neighbor], data.createDefaultTerrain());
    const allowed = rules.validateDraftState({
        unitIds: ['u1'],
        origin,
        history: [],
        allowSingleRotationFormationEscape: true
    }, [unit, neighbor], data.createDefaultTerrain());

    assert.equal(blocked.invalidIds.has('u1'), true);
    assert.equal(allowed.invalidIds.size, 0);
});

test('single-unit rotation escape still rejects an illegal final collision', () => {
    const unit = {
        id: 'u1',
        type: 'Blade',
        playerId: 'player-1',
        width: 40,
        depth: 20,
        x: 100,
        y: 120,
        rotation: 0,
        moves: { road: 100, good: 100, bad: 100, water: 100 }
    };
    const neighbor = {
        id: 'u2',
        type: 'Blade',
        playerId: 'player-1',
        width: 40,
        depth: 20,
        x: 125,
        y: 120,
        rotation: 0,
        moves: { road: 100, good: 100, bad: 100, water: 100 }
    };
    const origin = { u1: cloneUnit(unit) };
    const center = geometry.getUnitCenter(unit);
    Object.assign(unit, geometry.buildUnitFromCenter(unit, center, Math.PI / 2));

    const result = rules.validateDraftState({
        unitIds: ['u1'],
        origin,
        history: [],
        allowSingleRotationFormationEscape: true
    }, [unit, neighbor], data.createDefaultTerrain());

    assert.equal(result.invalidIds.has('u1'), true);
    assert.equal(result.reasonById.get('u1'), 'Move collides with another unit.');
    assert.deepEqual(result.labelsById.get('u1'), ['collision']);
});

test('step checkpoints restart collision sampling without resetting total move distance', () => {
    const unit = {
        id: 'u1',
        type: 'Blade',
        playerId: 'player-1',
        width: 40,
        depth: 20,
        x: 145,
        y: 520,
        rotation: 0,
        moves: { road: 100, good: 50, bad: 50, water: 25 }
    };
    const original = { ...cloneUnit(unit), x: 100 };
    const stepped = { ...cloneUnit(unit), x: 140 };
    const blocker = {
        id: 'u2',
        type: 'Blade',
        playerId: 'player-2',
        width: 40,
        depth: 20,
        x: 95,
        y: 520,
        rotation: 0,
        moves: { road: 100, good: 50, bad: 50, water: 25 }
    };

    const result = rules.validateDraftState({
        unitIds: ['u1'],
        initialOrigin: { u1: original },
        validationOrigin: { u1: original },
        origin: { u1: stepped },
        history: []
    }, [unit, blocker], data.createDefaultTerrain());

    assert.equal(result.invalidIds.size, 0);
});

test('step checkpoints do not reset total movement allowance', () => {
    const unit = {
        id: 'u1',
        type: 'Blade',
        playerId: 'player-1',
        width: 40,
        depth: 20,
        x: 160,
        y: 520,
        rotation: 0,
        moves: { road: 100, good: 50, bad: 50, water: 25 }
    };
    const original = { ...cloneUnit(unit), x: 100 };
    const stepped = { ...cloneUnit(unit), x: 140 };

    const result = rules.validateDraftState({
        unitIds: ['u1'],
        initialOrigin: { u1: original },
        validationOrigin: { u1: original },
        origin: { u1: stepped },
        history: []
    }, [unit], data.createDefaultTerrain());

    assert.equal(result.invalidIds.has('u1'), true);
    assert.equal(result.reasonById.get('u1'), 'A corner moved farther than the terrain-limited allowance.');
});

test('default unit movement values are converted from paces to mm', () => {
    const units = data.createDefaultUnits(() => 'unit');
    const blade = units[0];
    const artillery = units.find((unit) => unit.type === 'Artillery');
    const hero = data.UNIT_TYPES.Hero;
    const riders = data.UNIT_TYPES.Riders;
    const terrain = data.createDefaultTerrain();

    assert.equal(blade.moves.road, 100);
    assert.equal(blade.moves.good, 50);
    assert.equal(blade.moves.water, 25);
    assert.ok(artillery);
    assert.equal(artillery.value, 3);
    assert.equal(artillery.depth, 40);
    assert.deepEqual(artillery.moves, { road: 75, good: 50, bad: 0, water: 25 });
    assert.deepEqual(artillery.strength, { infantry: 4, mounted: 4 });
    assert.deepEqual(artillery.ranged, { phase: 'shooting', range: 125, width: 120, requiresOwnTurn: true, requiresStationary: true });
    assert.equal(hero.depth, 40);
    assert.equal(hero.troopClass, 'mounted');
    assert.equal(riders.troopClass, 'mounted');
    assert.equal(data.UNIT_TYPES.Blade.troopClass, 'infantry');
    assert.equal(data.MM_GRID, 40);
    assert.equal(terrain.roads.length, 1);
    assert.equal(terrain.roads[0].orientation, 'vertical');
    assert.equal(terrain.roads[0].width, 20);
});

test('default seeded units include player one riders and do not overlap with updated depths', () => {
    const units = data.createDefaultUnits((() => {
        let id = 0;
        return () => `unit-${id += 1}`;
    })());
    const playerOneRiders = units.find((unit) => unit.playerId === 'player-1' && unit.type === 'Riders');

    assert.ok(playerOneRiders);

    for (let index = 0; index < units.length; index += 1) {
        for (let inner = index + 1; inner < units.length; inner += 1) {
            assert.equal(
                geometry.polygonsOverlap(geometry.getUnitCorners(units[index]), geometry.getUnitCorners(units[inner])),
                false,
                `${units[index].type} overlaps ${units[inner].type}`
            );
        }
    }
});

test('file movement does not report self-overlap when units remain in legal contact', () => {
    const lead = {
        id: 'u1',
        type: 'Blade',
        playerId: 'player-1',
        width: 40,
        depth: 20,
        x: 120,
        y: 260,
        rotation: 0,
        moves: { road: 400, good: 200, bad: 200, water: 100 }
    };
    const follower = {
        id: 'u2',
        type: 'Blade',
        playerId: 'player-1',
        width: 40,
        depth: 20,
        x: 120,
        y: 240,
        rotation: 0,
        moves: { road: 400, good: 200, bad: 200, water: 100 }
    };
    const origin = {
        u1: cloneUnit(lead),
        u2: cloneUnit(follower)
    };

    lead.y -= 30;
    follower.x = geometry.getUnitCorners(lead).backLeft.x;
    follower.y = geometry.getUnitCorners(lead).backLeft.y;

    const result = rules.validateDraftState({ unitIds: ['u1', 'u2'], origin, history: [] }, [lead, follower], data.createDefaultTerrain());
    assert.equal(result.invalidIds.size, 0);
});

test('movement-time angled rank contact shifts the still-moving element orthogonally to clear blockers', () => {
    const originUnits = [
        {
            id: 'b1',
            type: 'Blade',
            playerId: 'player-1',
            width: 40,
            depth: 20,
            x: 60,
            y: 360,
            rotation: 0,
            moves: { road: 100, good: 50, bad: 50, water: 25 }
        },
        {
            id: 'b2',
            type: 'Blade',
            playerId: 'player-1',
            width: 40,
            depth: 20,
            x: 100,
            y: 360,
            rotation: 0,
            moves: { road: 100, good: 50, bad: 50, water: 25 }
        }
    ];
    const projectedUnits = [
        { ...originUnits[0], x: 60, y: 240 },
        { ...originUnits[1], x: 100, y: 240 }
    ];
    const enemyUnits = [
        {
            id: 'r1',
            type: 'Blade',
            playerId: 'player-2',
            width: 40,
            depth: 20,
            x: 100,
            y: 220,
            rotation: Math.PI / 4,
            moves: { road: 100, good: 50, bad: 50, water: 25 }
        },
        {
            id: 'r2',
            type: 'Blade',
            playerId: 'player-2',
            width: 40,
            depth: 20,
            x: 128.2842712474619,
            y: 248.2842712474619,
            rotation: Math.PI / 4,
            moves: { road: 100, good: 50, bad: 50, water: 25 }
        }
    ];

    const result = rules.resolveAngledRankMoveContact(
        originUnits,
        projectedUnits,
        [...projectedUnits, ...enemyUnits],
        'blue',
        { roads: [], features: [] }
    );
    const movingBlue = result.units.find((unit) => unit.id === 'b1');
    const formedBlue = result.units.find((unit) => unit.id === 'b2');
    const shift = geometry.subtract({ x: movingBlue.x, y: movingBlue.y }, { x: projectedUnits[0].x, y: projectedUnits[0].y });
    const forward = geometry.getForwardVector(projectedUnits[0].rotation);
    const right = geometry.getRightVector(projectedUnits[0].rotation);

    assert.deepEqual(result.unitIds, ['b2']);
    assert.ok(Math.abs(geometry.dot(shift, forward)) < 0.01);
    assert.ok(Math.abs(geometry.dot(shift, right)) > 0.01);
    assert.equal(geometry.polygonsOverlap(geometry.getUnitCorners(movingBlue), geometry.getUnitCorners(formedBlue)), false);
    enemyUnits.forEach((enemyUnit) => {
        assert.equal(geometry.polygonsOverlap(geometry.getUnitCorners(movingBlue), geometry.getUnitCorners(enemyUnit)), false);
    });
});

test('movement-time angled rank contact can shove a chain of neighboring units away from the formed unit', () => {
    const originUnits = [
        {
            id: 'b1',
            type: 'Blade',
            playerId: 'player-1',
            width: 40,
            depth: 20,
            x: 60,
            y: 360,
            rotation: 0,
            moves: { road: 100, good: 50, bad: 50, water: 25 }
        },
        {
            id: 'b2',
            type: 'Blade',
            playerId: 'player-1',
            width: 40,
            depth: 20,
            x: 100,
            y: 360,
            rotation: 0,
            moves: { road: 100, good: 50, bad: 50, water: 25 }
        },
        {
            id: 'b3',
            type: 'Blade',
            playerId: 'player-1',
            width: 40,
            depth: 20,
            x: 140,
            y: 360,
            rotation: 0,
            moves: { road: 100, good: 50, bad: 50, water: 25 }
        }
    ];
    const projectedUnits = [
        { ...originUnits[0], x: 60, y: 220 },
        { ...originUnits[1], x: 100, y: 220 },
        { ...originUnits[2], x: 140, y: 220 }
    ];
    const enemyUnits = [
        {
            id: 'r1',
            type: 'Blade',
            playerId: 'player-2',
            width: 40,
            depth: 20,
            x: 140,
            y: 200,
            rotation: Math.PI / 4,
            moves: { road: 100, good: 50, bad: 50, water: 25 }
        },
        {
            id: 'r2',
            type: 'Blade',
            playerId: 'player-2',
            width: 40,
            depth: 20,
            x: 168.2842712474619,
            y: 228.2842712474619,
            rotation: Math.PI / 4,
            moves: { road: 100, good: 50, bad: 50, water: 25 }
        }
    ];

    const result = rules.resolveAngledRankMoveContact(
        originUnits,
        projectedUnits,
        [...projectedUnits, ...enemyUnits],
        'blue',
        { roads: [], features: [] }
    );
    const firstBlue = result.units.find((unit) => unit.id === 'b1');
    const secondBlue = result.units.find((unit) => unit.id === 'b2');
    const formedBlue = result.units.find((unit) => unit.id === 'b3');

    assert.deepEqual(result.unitIds, ['b3']);
    assert.ok(firstBlue.x < projectedUnits[0].x);
    assert.ok(secondBlue.x < projectedUnits[1].x);
    assert.equal(geometry.polygonsOverlap(geometry.getUnitCorners(firstBlue), geometry.getUnitCorners(secondBlue)), false);
    assert.equal(geometry.polygonsOverlap(geometry.getUnitCorners(secondBlue), geometry.getUnitCorners(formedBlue)), false);
});

test('rank wheel pivot stays on the outermost unit even if that unit is slightly skewed', () => {
    const blade = {
        id: 'unit-1',
        type: 'Blade',
        playerId: 'player-1',
        width: 40,
        depth: 20,
        x: 168.41269204324092,
        y: 473.39485855648417,
        rotation: 0.3090206246232226
    };
    const spear = {
        id: 'unit-2',
        type: 'Spear',
        playerId: 'player-1',
        width: 40,
        depth: 20,
        x: 206.5179672443281,
        y: 485.5598904861342,
        rotation: 0.3090206246232226
    };
    const shooter = {
        id: 'unit-3',
        type: 'Shooter',
        playerId: 'player-1',
        width: 40,
        depth: 20,
        x: 244.6232424454153,
        y: 497.72492241578425,
        rotation: 0.3090206246232226
    };
    const riders = {
        id: 'unit-4',
        type: 'Riders',
        playerId: 'player-1',
        width: 40,
        depth: 30,
        x: 282.72851764650255,
        y: 509.88995434543426,
        rotation: 0.3090206246232226
    };
    const warband = {
        id: 'unit-5',
        type: 'Warband',
        playerId: 'player-1',
        width: 40,
        depth: 20,
        x: 129.27548535577557,
        y: 462.32462409557576,
        rotation: 0.2753778126723025
    };

    const analysis = rules.analyzeSelection([blade, spear, shooter, riders, warband]);
    const warbandCorners = geometry.cornersToPoints(geometry.getUnitCorners(warband)).map((point) => ({
        point,
        u: geometry.dot(point, analysis.right),
        v: geometry.dot(point, analysis.forward)
    }));
    const warbandFront = Math.max(...warbandCorners.map((entry) => entry.v));
    const expectedPivot = warbandCorners
        .filter((entry) => Math.abs(entry.v - warbandFront) <= 1.5)
        .reduce((best, current) => (current.u < best.u ? current : best)).point;

    assert.equal(analysis.type, 'rank');
    assert.equal(analysis.orderedIds[0], 'unit-5');
    assert.ok(geometry.distance(analysis.leftPivot, expectedPivot) < 0.001);
});

function getRankDressGap(leftUnit, rightUnit) {
    const leftCorners = geometry.getUnitCorners(leftUnit);
    const rightCorners = geometry.getUnitCorners(rightUnit);
    return geometry.distance(leftCorners.frontRight, rightCorners.frontLeft);
}

test('rank formation dress aligns a slightly skewed rank within the dress travel limit', () => {
    const terrain = data.createDefaultTerrain();
    const units = [
        {
            id: 'b1', type: 'Blade', playerId: 'player-1', width: 40, depth: 20,
            x: 100, y: 200, rotation: 0.05, moves: { road: 100, good: 50, bad: 50, water: 25 }
        },
        {
            id: 'b2', type: 'Blade', playerId: 'player-1', width: 40, depth: 20,
            x: 141, y: 202, rotation: -0.04, moves: { road: 100, good: 50, bad: 50, water: 25 }
        },
        {
            id: 'b3', type: 'Blade', playerId: 'player-1', width: 40, depth: 20,
            x: 182, y: 199, rotation: 0.03, moves: { road: 100, good: 50, bad: 50, water: 25 }
        }
    ];

    const result = rules.resolveRankFormationDress(units, ['b1', 'b2', 'b3'], 'player-1', terrain);
    const dressed = result.units.filter((unit) => ['b1', 'b2', 'b3'].includes(unit.id));
    const analysis = rules.analyzeSelection(dressed);

    assert.ok(result.movedUnitIds.length > 0);
    assert.equal(analysis.type, 'rank');
    assert.ok(getRankDressGap(dressed[0], dressed[1]) <= data.FORMATION_GAP_TOLERANCE + 0.01);
    assert.ok(getRankDressGap(dressed[1], dressed[2]) <= data.FORMATION_GAP_TOLERANCE + 0.01);
    dressed.forEach((unit, index) => {
        const origin = units[index];
        const corners = ['frontLeft', 'frontRight', 'backLeft', 'backRight'];
        const maxTravel = Math.max(...corners.map((name) => (
            geometry.distance(
                geometry.getUnitCorners(origin)[name],
                geometry.getUnitCorners(unit)[name]
            )
        )));
        assert.ok(maxTravel <= data.RANK_DRESS_MAX_TRAVEL + 0.01);
    });
});

test('rank formation dress uses the largest shared angle when it reaches forty percent', () => {
    const terrain = data.createDefaultTerrain();
    const units = [
        {
            id: 'b1', type: 'Blade', playerId: 'player-1', width: 40, depth: 20,
            x: 100, y: 200, rotation: 0.04, moves: { road: 100, good: 50, bad: 50, water: 25 }
        },
        {
            id: 'b2', type: 'Blade', playerId: 'player-1', width: 40, depth: 20,
            x: 140, y: 200, rotation: -0.03, moves: { road: 100, good: 50, bad: 50, water: 25 }
        },
        {
            id: 'b3', type: 'Blade', playerId: 'player-1', width: 40, depth: 20,
            x: 183, y: 200, rotation: 0.15, moves: { road: 100, good: 50, bad: 50, water: 25 }
        }
    ];

    const result = rules.resolveRankFormationDress(units, ['b1', 'b2', 'b3'], 'player-1', terrain);
    const dressed = result.units.filter((unit) => ['b1', 'b2', 'b3'].includes(unit.id));

    dressed.forEach((unit) => {
        assert.ok(Math.abs(unit.rotation) <= data.RANK_DRESS_ANGLE_TOLERANCE + 0.01);
    });
});

test('rank formation dress does not pass through enemies or non-rank units', () => {
    const terrain = data.createDefaultTerrain();
    const units = [
        {
            id: 'b1', type: 'Blade', playerId: 'player-1', width: 40, depth: 20,
            x: 100, y: 200, rotation: 0, moves: { road: 100, good: 50, bad: 50, water: 25 }
        },
        {
            id: 'b2', type: 'Blade', playerId: 'player-1', width: 40, depth: 20,
            x: 145, y: 205, rotation: 0, moves: { road: 100, good: 50, bad: 50, water: 25 }
        },
        {
            id: 'blocker', type: 'Blade', playerId: 'player-2', width: 40, depth: 20,
            x: 100, y: 222, rotation: 0, moves: { road: 100, good: 50, bad: 50, water: 25 }
        }
    ];

    const result = rules.resolveRankFormationDress(units, ['b1', 'b2'], 'player-1', terrain);
    const blockerOverlap = geometry.polygonsOverlap(
        geometry.getUnitCorners(result.units.find((unit) => unit.id === 'blocker')),
        geometry.getUnitCorners(result.units.find((unit) => unit.id === 'b1'))
    )
        || geometry.polygonsOverlap(
            geometry.getUnitCorners(result.units.find((unit) => unit.id === 'blocker')),
            geometry.getUnitCorners(result.units.find((unit) => unit.id === 'b2'))
        );

    assert.equal(blockerOverlap, false);
});

test('automatic form up translates a unit to enemy corner contact within the configured distance', () => {
    const blue = {
        id: 'b1',
        type: 'Blade',
        playerId: 'player-1',
        width: 40,
        depth: 20,
        x: 100,
        y: 228,
        rotation: 0,
        moves: { road: 100, good: 50, bad: 50, water: 25 }
    };
    const red = {
        id: 'r1',
        type: 'Blade',
        playerId: 'player-2',
        width: 40,
        depth: 20,
        x: 100,
        y: 220,
        rotation: Math.PI,
        moves: { road: 100, good: 50, bad: 50, water: 25 }
    };

    const result = rules.resolveAutomaticFormUp([blue, red], 'blue', data.createDefaultTerrain());
    const formedBlue = result.units.find((unit) => unit.id === 'b1');
    const blueCorners = geometry.getUnitCorners(formedBlue);
    const redCorners = geometry.getUnitCorners(red);

    assert.deepEqual(result.movedUnitIds, ['b1']);
    assert.equal(blueCorners.frontLeft.y, redCorners.frontLeft.y);
});

test('automatic form up closes a staggered front by matching corners', () => {
    const blue = {
        id: 'b1',
        type: 'Blade',
        playerId: 'player-1',
        width: 40,
        depth: 20,
        x: 100,
        y: 226,
        rotation: 0,
        moves: { road: 100, good: 50, bad: 50, water: 25 }
    };
    const red = {
        id: 'r1',
        type: 'Blade',
        playerId: 'player-2',
        width: 40,
        depth: 20,
        x: 118,
        y: 220,
        rotation: Math.PI,
        moves: { road: 100, good: 50, bad: 50, water: 25 }
    };

    const result = rules.resolveAutomaticFormUp([blue, red], 'blue', data.createDefaultTerrain());
    const formedBlue = result.units.find((unit) => unit.id === 'b1');
    const formedCorners = geometry.getUnitCorners(formedBlue);
    const redCorners = geometry.getUnitCorners(red);
    const matchedCorner = ['frontLeft', 'frontRight'].some((name) => (
        ['frontLeft', 'frontRight'].some((enemyName) => (
            geometry.distance(formedCorners[name], redCorners[enemyName]) <= data.COLLISION_EPSILON
        ))
    ));

    assert.deepEqual(result.movedUnitIds, ['b1']);
    assert.equal(formedBlue.rotation, 0);
    assert.notEqual(formedBlue.x, blue.x);
    assert.equal(formedCorners.frontLeft.y, redCorners.frontLeft.y);
    assert.ok(matchedCorner);
    assert.ok(geometry.unitsMinDistance(formedBlue, red) <= data.COLLISION_EPSILON + 0.05);
});

test('automatic form up does not close a full blade recoil gap', () => {
    const blue = {
        id: 'b1',
        type: 'Blade',
        playerId: 'player-1',
        width: 40,
        depth: 20,
        x: 100,
        y: 240,
        rotation: 0,
        moves: { road: 100, good: 50, bad: 50, water: 25 }
    };
    const red = {
        id: 'r1',
        type: 'Blade',
        playerId: 'player-2',
        width: 40,
        depth: 20,
        x: 100,
        y: 220,
        rotation: Math.PI,
        moves: { road: 100, good: 50, bad: 50, water: 25 }
    };

    const result = rules.resolveAutomaticFormUp([blue, red], 'blue', data.createDefaultTerrain());
    const formedBlue = result.units.find((unit) => unit.id === 'b1');

    assert.deepEqual(result.movedUnitIds, []);
    assert.equal(formedBlue.y, blue.y);
    assert.equal(formedBlue.rotation, blue.rotation);
});

test('describeSelection uses the unit type for a single selection', () => {
    const blade = {
        id: 'u1',
        type: 'Blade',
        playerId: 'player-1',
        width: 40,
        depth: 20,
        x: 100,
        y: 100,
        rotation: 0
    };

    const description = rules.describeSelection({ type: 'single', invalid: false, reason: '' }, [blade], null);

    assert.equal(description, '1 selected, Blade.');
});

test('automatic form up squares up a small angle without a quarter turn', () => {
    const blue = {
        id: 'b1',
        type: 'Blade',
        playerId: 'player-1',
        width: 40,
        depth: 20,
        x: 100,
        y: 228,
        rotation: 0.1,
        moves: { road: 100, good: 50, bad: 50, water: 25 }
    };
    const red = {
        id: 'r1',
        type: 'Blade',
        playerId: 'player-2',
        width: 40,
        depth: 20,
        x: 100,
        y: 220,
        rotation: Math.PI,
        moves: { road: 100, good: 50, bad: 50, water: 25 }
    };

    const result = rules.resolveAutomaticFormUp([blue, red], 'blue', data.createDefaultTerrain());
    const formedBlue = result.units.find((unit) => unit.id === 'b1');

    assert.deepEqual(result.movedUnitIds, ['b1']);
    assert.equal(formedBlue.rotation, 0);
    assert.ok(Math.abs(geometry.normalizeAngle(formedBlue.rotation - blue.rotation)) <= data.FORM_UP_MAX_TURN);
});

test('automatic form up does not make a quarter turn to reach contact', () => {
    const blade = (id, playerId, x, y, rotation) => ({
        id,
        type: 'Blade',
        playerId,
        width: 40,
        depth: 20,
        x,
        y,
        rotation,
        moves: { road: 100, good: 50, bad: 50, water: 25 }
    });
    const cases = [
        [blade('b1', 'player-1', 140, 280, Math.PI / 2), blade('r1', 'player-2', 185.66, 314.34, Math.PI)],
        [blade('b1', 'player-1', 60, 240, 0), blade('r1', 'player-2', 100, 220, 0)],
        [blade('b1', 'player-1', 60, 218, 0), blade('r1', 'player-2', 100, 220, 0)],
        [blade('b1', 'player-1', 132, 180, -3 * Math.PI / 4), blade('r1', 'player-2', 180, 200, -Math.PI)]
    ];

    cases.forEach((units) => {
        const result = rules.resolveAutomaticFormUp(units, 'blue', data.createDefaultTerrain());
        const formed = result.units.find((unit) => unit.id === 'b1');
        assert.deepEqual(result.movedUnitIds, []);
        assert.equal(formed.rotation, units[0].rotation);
    });
});

test('automatic form up keeps mixed-depth front-aligned units in one formation group', () => {
    const blueRiders = {
        id: 'b4',
        type: 'Riders',
        playerId: 'player-1',
        width: 40,
        depth: 30,
        x: 367.27272727272725,
        y: 320.90909090909093,
        rotation: 0,
        moves: { road: 125, good: 125, bad: 50, water: 25 }
    };
    const blueHorde = {
        id: 'b6',
        type: 'Horde',
        playerId: 'player-1',
        width: 40,
        depth: 40,
        x: 407.27272727272725,
        y: 320.90909090909093,
        rotation: 0,
        moves: { road: 100, good: 50, bad: 50, water: 25 }
    };
    const blueWarband = {
        id: 'b5',
        type: 'Warband',
        playerId: 'player-1',
        width: 40,
        depth: 20,
        x: 447.27272727272725,
        y: 320.90909090909093,
        rotation: 0,
        moves: { road: 100, good: 50, bad: 50, water: 25 }
    };
    const redBlade = {
        id: 'r10',
        type: 'Blade',
        playerId: 'player-2',
        width: 40,
        depth: 20,
        x: 448.2549045788197,
        y: 311.5331540840229,
        rotation: Math.PI,
        moves: { road: 100, good: 50, bad: 50, water: 25 }
    };
    const redHorde = {
        id: 'r11',
        type: 'Horde',
        playerId: 'player-2',
        width: 40,
        depth: 40,
        x: 408.2549045788197,
        y: 311.5331540840229,
        rotation: Math.PI,
        moves: { road: 100, good: 50, bad: 50, water: 25 }
    };

    const result = rules.resolveAutomaticFormUp(
        [blueRiders, blueHorde, blueWarband, redBlade, redHorde],
        'blue',
        data.createDefaultTerrain()
    );

    assert.deepEqual(result.movedUnitIds.sort(), ['b4', 'b5', 'b6']);
    assert.notEqual(result.units.find((unit) => unit.id === 'b4').x, blueRiders.x);
    assert.notEqual(result.units.find((unit) => unit.id === 'b6').x, blueHorde.x);
});

test('automatic form up pairs interleaved opposing lines unit by unit', () => {
    const rotation = -0.09026803226928078;
    const opposingRotation = 3.0878314172698613;
    const pandaBlade = (id, x, y) => ({
        id,
        type: 'Blade',
        playerId: 'player-1',
        width: 40,
        depth: 20,
        x,
        y,
        rotation,
        moves: { road: 100, good: 50, bad: 50, water: 25 }
    });
    const undeadRider = (id, x, y) => ({
        id,
        type: 'Riders',
        playerId: 'player-2',
        width: 40,
        depth: 30,
        x,
        y,
        rotation: opposingRotation,
        moves: { road: 125, good: 125, bad: 50, water: 25 }
    });
    const units = [
        pandaBlade('b0', 58.15, 378.03),
        pandaBlade('b1', 97.99, 374.42),
        pandaBlade('b2', 137.83, 370.82),
        pandaBlade('b3', 177.66, 367.21),
        {
            id: 's1',
            type: 'Spear',
            playerId: 'player-1',
            width: 40,
            depth: 20,
            x: 217.50,
            y: 363.61,
            rotation,
            moves: { road: 100, good: 50, bad: 50, water: 25 }
        },
        undeadRider('r1', 97.78, 371.51),
        undeadRider('r2', 137.72, 369.36),
        undeadRider('r3', 177.66, 367.21),
        {
            id: 'b4',
            type: 'Blade',
            playerId: 'player-2',
            width: 40,
            depth: 20,
            x: 257.38,
            y: 360.05,
            rotation: 3.0609275625181858,
            moves: { road: 100, good: 50, bad: 50, water: 25 }
        },
        {
            id: 'b5',
            type: 'Blade',
            playerId: 'player-2',
            width: 40,
            depth: 20,
            x: 218.476,
            y: 375.234,
            rotation: 1.4901,
            moves: { road: 100, good: 50, bad: 50, water: 25 }
        }
    ];
    const terrain = { roads: [], features: [] };

    const pandaFormUp = rules.resolveAutomaticFormUp(units, 'player-1', terrain);
    const afterPanda = pandaFormUp.units;
    const undeadFormUp = rules.resolveAutomaticFormUp(afterPanda, 'player-2', terrain);

    assert.deepEqual(pandaFormUp.movedUnitIds.sort(), ['b0', 'b1', 'b2', 'b3', 's1']);
    assert.deepEqual(undeadFormUp.movedUnitIds, []);
    ['r1', 'r2', 'r3', 'b4', 'b5'].forEach((id) => {
        assert.ok(geometry.sameFootprint(
            units.find((unit) => unit.id === id),
            undeadFormUp.units.find((unit) => unit.id === id)
        ));
    });
    const formed = (id) => undeadFormUp.units.find((unit) => unit.id === id);
    const b3Turn = Math.abs(geometry.normalizeAngle(formed('b3').rotation - units.find((unit) => unit.id === 'b3').rotation));
    assert.ok(b3Turn <= data.FORM_UP_MAX_TURN);
    const melee = rules.detectMeleeCombats(undeadFormUp.units, terrain);
    assert.deepEqual(melee.combats.map((combat) => combat.id).sort(), ['b0::r1', 'b1::r2', 'b2::r3', 'b3::b4']);
});

test('automatic form up keeps rank-dressed units from sprinting past allies to distant enemy contact', () => {
    const rotation = -0.09078298637430393;
    const opposingRotation = 3.0609275625181858;
    const riderRotation = 3.0878314172698613;
    const pandaBlade = (id, x, y) => ({
        id,
        type: 'Blade',
        playerId: 'player-1',
        width: 40,
        depth: 20,
        x,
        y,
        rotation,
        moves: { road: 100, good: 50, bad: 50, water: 25 }
    });
    const units = [
        pandaBlade('b1', 57.94, 375.14),
        pandaBlade('b2', 97.89, 372.99),
        pandaBlade('b3', 137.83, 370.84),
        pandaBlade('b4', 178.86, 380.40),
        {
            id: 's1',
            type: 'Spear',
            playerId: 'player-1',
            width: 40,
            depth: 20,
            x: 217.82,
            y: 367.09,
            rotation,
            moves: { road: 100, good: 50, bad: 50, water: 25 }
        },
        {
            id: 'u13',
            type: 'Blade',
            playerId: 'player-2',
            width: 40,
            depth: 20,
            x: 257.65,
            y: 363.47,
            rotation: opposingRotation,
            moves: { road: 100, good: 50, bad: 50, water: 25 }
        },
        {
            id: 'u14',
            type: 'Blade',
            playerId: 'player-2',
            width: 40,
            depth: 20,
            x: 217.51,
            y: 363.27,
            rotation: opposingRotation,
            moves: { road: 100, good: 50, bad: 50, water: 25 }
        },
        {
            id: 'u18',
            type: 'Riders',
            playerId: 'player-2',
            width: 40,
            depth: 30,
            x: 177.66,
            y: 367.21,
            rotation: riderRotation,
            moves: { road: 125, good: 125, bad: 50, water: 25 }
        },
        {
            id: 'u19',
            type: 'Riders',
            playerId: 'player-2',
            width: 40,
            depth: 30,
            x: 136.22,
            y: 340.88,
            rotation: riderRotation,
            moves: { road: 125, good: 125, bad: 50, water: 25 }
        }
    ];
    const terrain = { roads: [], features: [] };
    const afterPanda = rules.resolveAutomaticFormUp(units, 'player-1', terrain).units;
    const undeadFormUp = rules.resolveAutomaticFormUp(afterPanda, 'player-2', terrain);
    const before18 = afterPanda.find((unit) => unit.id === 'u18');
    const after18 = undeadFormUp.units.find((unit) => unit.id === 'u18');
    const travel = geometry.distance(before18, after18);

    assert.ok(travel <= data.FORM_UP_DISTANCE + 1, `expected u18 to stay dressed with its ally, but it moved ${travel.toFixed(2)} mm`);
    assert.ok(undeadFormUp.movedUnitIds.includes('u14') || undeadFormUp.movedUnitIds.includes('u13'));
});

test('a zone of control is the 40 mm square in front of an element', () => {
    const enemy = {
        id: 'r1',
        type: 'Blade',
        playerId: 'player-2',
        width: 40,
        depth: 20,
        x: 100,
        y: 200,
        rotation: 0
    };
    const zone = geometry.zoneOfControlPolygon(enemy);
    const xs = zone.map((point) => point.x);
    const ys = zone.map((point) => point.y);

    assert.ok(Math.max(...xs) - Math.min(...xs) === data.ZONE_OF_CONTROL_SIZE);
    assert.ok(Math.max(...ys) - Math.min(...ys) === data.ZONE_OF_CONTROL_SIZE);
    assert.equal(Math.min(...ys), 200 - data.ZONE_OF_CONTROL_SIZE);
    assert.equal(Math.max(...ys), 200);
});

test('zone of control ignores a shared edge and restricts real overlap', () => {
    const moves = { road: 100, good: 50, bad: 50, water: 25 };
    const enemy = (id, x) => ({
        id,
        type: 'Blade',
        playerId: 'player-2',
        width: 40,
        depth: 20,
        x,
        y: 200,
        rotation: 0,
        moves
    });
    const friend = (id, x, y) => ({
        id,
        type: 'Blade',
        playerId: 'player-1',
        width: 40,
        depth: 20,
        x,
        y,
        rotation: 0,
        moves
    });
    const terrain = { roads: [], features: [] };
    const enemies = [enemy('r1', 100), enemy('r2', 140)];
    const edgeNeighbor = friend('b3', 180, 170);
    const slid = { ...edgeNeighbor, x: 190 };
    const edgeMove = rules.validateDraftState({
        unitIds: ['b3'],
        origin: { b3: edgeNeighbor },
        history: []
    }, [slid, ...enemies], terrain);
    assert.equal(edgeMove.invalidIds.size, 0);

    const inside = friend('b1', 100, 165);
    const sidestep = { ...inside, x: 120 };
    const sideMove = rules.validateDraftState({
        unitIds: ['b1'],
        origin: { b1: inside },
        history: []
    }, [sidestep, ...enemies], terrain);
    assert.ok(sideMove.invalidIds.has('b1'));

    const forward = { ...inside, y: 155 };
    const forwardMove = rules.validateDraftState({
        unitIds: ['b1'],
        origin: { b1: inside },
        history: []
    }, [forward, ...enemies], terrain);
    assert.equal(forwardMove.invalidIds.size, 0);
    assert.ok(geometry.unitsMinDistance(forward, enemies[0]) > 1);

    const back = { ...inside, y: 175 };
    const backMove = rules.validateDraftState({
        unitIds: ['b1'],
        origin: { b1: inside },
        history: []
    }, [back, ...enemies], terrain);
    assert.equal(backMove.invalidIds.size, 0);

    const outside = friend('b2', 50, 170);
    const intoZone = { ...outside, x: 70 };
    const entry = rules.validateDraftState({
        unitIds: ['b2'],
        origin: { b2: outside },
        history: []
    }, [intoZone, ...enemies], terrain);
    assert.ok(entry.invalidIds.has('b2'));

    const ahead = { ...friend('b4', 100, 140), rotation: Math.PI };
    const driveIn = { ...ahead, y: 170 };
    const drive = rules.validateDraftState({
        unitIds: ['b4'],
        origin: { b4: ahead },
        history: []
    }, [driveIn, ...enemies], terrain);
    assert.equal(drive.invalidIds.size, 0);

    const angled = { ...inside, rotation: Math.PI / 2 };
    const squared = { ...inside, rotation: Math.PI * 0.75 };
    const wheel = rules.validateDraftState({
        unitIds: ['b1'],
        origin: { b1: angled },
        history: []
    }, [squared, ...enemies], terrain);
    assert.equal(wheel.invalidIds.size, 0);
    const turnedAway = { ...inside, rotation: 0 };
    const badWheel = rules.validateDraftState({
        unitIds: ['b1'],
        origin: { b1: angled },
        history: []
    }, [turnedAway, ...enemies], terrain);
    assert.ok(badWheel.invalidIds.has('b1'));
});

test('shooters can target enemies whose nearest side lies inside the shooting box', () => {
    const shooter = {
        id: 's1',
        type: 'Shooter',
        playerId: 'player-1',
        troopClass: 'infantry',
        width: 40,
        depth: 20,
        x: 100,
        y: 220,
        rotation: 0,
        ranged: { phase: 'shooting', range: 50, width: 120 },
        moves: { road: 100, good: 75, bad: 75, water: 25 },
        strength: { infantry: 3, mounted: 4 },
        combat: { ignoresBadGoingPenalty: true }
    };
    const target = {
        id: 't1',
        type: 'Blade',
        playerId: 'player-2',
        troopClass: 'infantry',
        width: 40,
        depth: 20,
        x: 100,
        y: 170,
        rotation: Math.PI,
        moves: { road: 100, good: 50, bad: 50, water: 25 },
        strength: { infantry: 5, mounted: 3 },
        combat: { ignoresBadGoingPenalty: false }
    };

    assert.equal(rules.isValidShootingAttack(shooter, target, [shooter, target], data.createDefaultTerrain()), true);
});

test('artillery can shoot while stationary but not after moving', () => {
    const artillery = {
        id: 'a1',
        type: 'Artillery',
        playerId: 'player-1',
        troopClass: 'infantry',
        width: 40,
        depth: 40,
        x: 100,
        y: 220,
        rotation: 0,
        movedThisTurn: false,
        ranged: { phase: 'shooting', range: 125, width: 120, requiresOwnTurn: true, requiresStationary: true },
        moves: { road: 75, good: 50, bad: 0, water: 25 },
        strength: { infantry: 4, mounted: 4 },
        combat: { ignoresBadGoingPenalty: false }
    };
    const target = {
        id: 't1',
        type: 'Blade',
        playerId: 'player-2',
        troopClass: 'infantry',
        width: 40,
        depth: 20,
        x: 100,
        y: 100,
        rotation: Math.PI,
        moves: { road: 100, good: 50, bad: 50, water: 25 },
        strength: { infantry: 5, mounted: 3 },
        combat: { ignoresBadGoingPenalty: false }
    };
    const units = [artillery, target];
    const terrain = { roads: [], features: [] };

    assert.equal(rules.isValidShootingAttack(artillery, target, units, terrain, 'blue'), true);
    assert.deepEqual(rules.getValidShootingTargets(artillery, units, terrain, 'blue'), ['t1']);

    artillery.movedThisTurn = true;

    assert.equal(rules.canUnitShoot(artillery, 'blue'), false);
    assert.equal(rules.isValidShootingAttack(artillery, target, units, terrain, 'blue'), false);
    assert.deepEqual(rules.getValidShootingTargets(artillery, units, terrain, 'blue'), []);
    assert.equal(rules.resolveShooting(units, { a1: 't1' }, terrain, () => 6, 'blue').results.length, 0);
});

test('shooters can shoot after moving', () => {
    const shooter = {
        id: 's1',
        type: 'Shooter',
        playerId: 'player-1',
        troopClass: 'infantry',
        width: 40,
        depth: 20,
        x: 100,
        y: 220,
        rotation: 0,
        movedThisTurn: true,
        ranged: { phase: 'shooting', range: 50, width: 120, requiresOwnTurn: false, requiresStationary: false },
        moves: { road: 100, good: 75, bad: 75, water: 25 },
        strength: { infantry: 3, mounted: 4 },
        combat: { ignoresBadGoingPenalty: true }
    };
    const target = {
        id: 't1',
        type: 'Blade',
        playerId: 'player-2',
        troopClass: 'infantry',
        width: 40,
        depth: 20,
        x: 100,
        y: 170,
        rotation: Math.PI,
        moves: { road: 100, good: 50, bad: 50, water: 25 },
        strength: { infantry: 5, mounted: 3 },
        combat: { ignoresBadGoingPenalty: false }
    };

    assert.equal(rules.isValidShootingAttack(shooter, target, [shooter, target], { roads: [], features: [] }, 'blue'), true);
});

test('shooters with enemy front contact cannot make ranged attacks', () => {
    const shooter = {
        id: 's1',
        type: 'Shooter',
        playerId: 'player-1',
        troopClass: 'infantry',
        width: 40,
        depth: 20,
        x: 328.2549045788197,
        y: 311.5331540840229,
        rotation: 0,
        ranged: { phase: 'shooting', range: 50, width: 120 },
        moves: { road: 100, good: 75, bad: 75, water: 25 },
        strength: { infantry: 3, mounted: 4 },
        combat: { ignoresBadGoingPenalty: true }
    };
    const enemyInMelee = {
        id: 'e1',
        type: 'Riders',
        playerId: 'player-2',
        troopClass: 'mounted',
        width: 40,
        depth: 30,
        x: 328.2549045788197,
        y: 311.5331540840229,
        rotation: Math.PI,
        moves: { road: 125, good: 125, bad: 50, water: 25 },
        strength: { infantry: 3, mounted: 3 },
        combat: { ignoresBadGoingPenalty: false }
    };
    const target = {
        id: 't1',
        type: 'Blade',
        playerId: 'player-2',
        troopClass: 'infantry',
        width: 40,
        depth: 20,
        x: 448.2549045788197,
        y: 311.5331540840229,
        rotation: Math.PI,
        moves: { road: 100, good: 50, bad: 50, water: 25 },
        strength: { infantry: 5, mounted: 3 },
        combat: { ignoresBadGoingPenalty: false }
    };

    assert.equal(rules.detectMeleeCombats([shooter, enemyInMelee]).combats.length, 0);
    assert.equal(rules.isValidShootingAttack(shooter, target, [shooter, enemyInMelee, target], data.createDefaultTerrain()), false);
    assert.deepEqual(rules.getValidShootingTargets(shooter, [shooter, enemyInMelee, target], data.createDefaultTerrain()), []);
});

test('getRangedArea stays attached to the shooter front edge', () => {
    const shooter = {
        id: 's1',
        type: 'Shooter',
        playerId: 'player-1',
        troopClass: 'infantry',
        width: 40,
        depth: 20,
        x: 100,
        y: 220,
        rotation: 0,
        ranged: { phase: 'shooting', range: 50, width: 120 },
        moves: { road: 100, good: 75, bad: 75, water: 25 },
        strength: { infantry: 3, mounted: 4 },
        combat: { ignoresBadGoingPenalty: true }
    };

    const area = rules.getRangedArea(shooter);

    assert.equal(area.kind, 'box');
    assert.deepEqual(area.nearLeft, { x: 60, y: 220 });
    assert.deepEqual(area.nearRight, { x: 180, y: 220 });
    assert.deepEqual(area.farLeft, { x: 60, y: 170 });
    assert.deepEqual(area.farRight, { x: 180, y: 170 });
});

test('other units block shooting line of sight', () => {
    const shooter = {
        id: 's1',
        type: 'Shooter',
        playerId: 'player-1',
        troopClass: 'infantry',
        width: 40,
        depth: 20,
        x: 100,
        y: 220,
        rotation: 0,
        ranged: { phase: 'shooting', range: 50, width: 120 },
        moves: { road: 100, good: 75, bad: 75, water: 25 },
        strength: { infantry: 3, mounted: 4 },
        combat: { ignoresBadGoingPenalty: true }
    };
    const blocker = {
        id: 'b1',
        type: 'Blade',
        playerId: 'player-1',
        troopClass: 'infantry',
        width: 40,
        depth: 20,
        x: 100,
        y: 198,
        rotation: 0,
        moves: { road: 100, good: 50, bad: 50, water: 25 },
        strength: { infantry: 5, mounted: 3 },
        combat: { ignoresBadGoingPenalty: false }
    };
    const target = {
        id: 't1',
        type: 'Blade',
        playerId: 'player-2',
        troopClass: 'infantry',
        width: 40,
        depth: 20,
        x: 100,
        y: 170,
        rotation: Math.PI,
        moves: { road: 100, good: 50, bad: 50, water: 25 },
        strength: { infantry: 5, mounted: 3 },
        combat: { ignoresBadGoingPenalty: false }
    };

    assert.equal(rules.isValidShootingAttack(shooter, target, [shooter, blocker, target], data.createDefaultTerrain()), false);
});

test('rough ground blocks shooting unless it is shallow near an endpoint', () => {
    const shooter = {
        id: 's1',
        type: 'Shooter',
        playerId: 'player-1',
        troopClass: 'infantry',
        width: 40,
        depth: 20,
        x: 100,
        y: 220,
        rotation: 0,
        ranged: { phase: 'shooting', range: 50, width: 120 },
        moves: { road: 100, good: 75, bad: 75, water: 25 },
        strength: { infantry: 3, mounted: 4 },
        combat: { ignoresBadGoingPenalty: true }
    };
    const target = {
        id: 't1',
        type: 'Blade',
        playerId: 'player-2',
        troopClass: 'infantry',
        width: 40,
        depth: 20,
        x: 100,
        y: 170,
        rotation: Math.PI,
        moves: { road: 100, good: 50, bad: 50, water: 25 },
        strength: { infantry: 5, mounted: 3 },
        combat: { ignoresBadGoingPenalty: false }
    };
    const blockedTerrain = {
        roads: [],
        features: [{ kind: 'forest', cx: 100, cy: 194, rx: 12, ry: 12, wobble: 0 }]
    };
    const shallowTerrain = {
        roads: [],
        features: [{ kind: 'forest', cx: 100, cy: 212, rx: 12, ry: 12, wobble: 0 }]
    };

    assert.equal(rules.isValidShootingAttack(shooter, target, [shooter, target], blockedTerrain), false);
    assert.equal(rules.isValidShootingAttack(shooter, target, [shooter, target], shallowTerrain), true);
});

test('resolveShooting applies multiple-shooter defender penalty and bad-going combat penalty', () => {
    const shooterOne = {
        id: 's1',
        type: 'Shooter',
        playerId: 'player-1',
        troopClass: 'infantry',
        width: 40,
        depth: 20,
        x: 100,
        y: 220,
        rotation: 0,
        ranged: { phase: 'shooting', range: 50, width: 120 },
        moves: { road: 100, good: 75, bad: 75, water: 25 },
        strength: { infantry: 3, mounted: 4 },
        combat: { ignoresBadGoingPenalty: true }
    };
    const shooterTwo = {
        ...cloneUnit(shooterOne),
        id: 's2',
        x: 60
    };
    const defender = {
        id: 'd1',
        type: 'Blade',
        playerId: 'player-2',
        troopClass: 'infantry',
        width: 40,
        depth: 20,
        x: 100,
        y: 170,
        rotation: Math.PI,
        moves: { road: 100, good: 50, bad: 50, water: 25 },
        strength: { infantry: 5, mounted: 3 },
        combat: { ignoresBadGoingPenalty: false }
    };
    const terrain = {
        roads: [],
        features: [{ kind: 'swamp', cx: 100, cy: 170, rx: 28, ry: 6, wobble: 0 }]
    };
    const rolls = [2, 2];
    const result = rules.resolveShooting(
        [shooterOne, shooterTwo, defender],
        { s1: 'd1', s2: 'd1' },
        terrain,
        () => rolls.shift()
    );

    assert.equal(result.results.length, 1);
    assert.deepEqual(result.results[0].defenderModifiers.map((modifier) => modifier.id), ['bad-going', 'multiple-shooters']);
    assert.equal(result.results[0].defenderTotal, 2 + 5 - 2 - 1);
});

test('a target shot at in a wood gains +2 and swamp does not', () => {
    const shooter = {
        id: 'shooter',
        type: 'Shooter',
        playerId: 'player-1',
        troopClass: 'infantry',
        width: 40,
        depth: 20,
        x: 100,
        y: 220,
        rotation: 0,
        ranged: { phase: 'shooting', range: 80, width: 120 },
        moves: { road: 100, good: 75, bad: 75, water: 25 },
        strength: { infantry: 3, mounted: 4 },
        combat: { ignoresBadGoingPenalty: true }
    };
    const target = {
        ...cloneUnit(shooter),
        id: 'target',
        playerId: 'player-2',
        y: 170,
        rotation: Math.PI
    };
    const woods = { roads: [], features: [{ kind: 'forest', cx: 100, cy: 160, rx: 28, ry: 8, wobble: 0 }] };
    const swamp = { roads: [], features: [{ kind: 'swamp', cx: 100, cy: 160, rx: 28, ry: 8, wobble: 0 }] };
    const inWoods = rules.resolveShooting([shooter, target], { shooter: 'target' }, woods, () => 3, 'player-1');
    const inSwamp = rules.resolveShooting([shooter, target], { shooter: 'target' }, swamp, () => 3, 'player-1');

    assert.deepEqual(inWoods.results[0].defenderModifiers.map((modifier) => modifier.id), ['shot-in-cover']);
    assert.equal(inWoods.results[0].defenderModifiers[0].value, 2);
    assert.equal(inWoods.results[0].defenderModifiers[0].terrainKind, 'forest');
    assert.equal(inWoods.results[0].defenderTotal, 3 + 3 + 2);
    assert.equal(inSwamp.results[0].defenderModifiers.some((modifier) => modifier.id === 'shot-in-cover' || modifier.id === 'bad-going'), false);
});

test('two units shooting each other resolve as one exchange', () => {
    const blue = {
        id: 'blue',
        type: 'Shooter',
        playerId: 'player-1',
        troopClass: 'infantry',
        width: 40,
        depth: 20,
        x: 100,
        y: 220,
        rotation: 0,
        ranged: { phase: 'shooting', range: 80, width: 120 },
        moves: { road: 100, good: 75, bad: 75, water: 25 },
        strength: { infantry: 3, mounted: 4 },
        combat: { ignoresBadGoingPenalty: true }
    };
    const red = {
        id: 'red',
        type: 'Shooter',
        playerId: 'player-2',
        troopClass: 'infantry',
        width: 40,
        depth: 20,
        x: 100,
        y: 170,
        rotation: Math.PI,
        ranged: { phase: 'shooting', range: 80, width: 120 },
        moves: { road: 100, good: 75, bad: 75, water: 25 },
        strength: { infantry: 3, mounted: 4 },
        combat: { ignoresBadGoingPenalty: true }
    };
    const rolls = [];
    const result = rules.resolveShooting(
        [blue, red],
        { blue: 'red', red: 'blue' },
        { roads: [], features: [] },
        () => {
            rolls.push(rolls.length === 0 ? 6 : 1);
            return rolls[rolls.length - 1];
        },
        'player-1'
    );

    assert.equal(result.results.length, 1);
    assert.equal(rolls.length, 2);
    assert.equal(result.results[0].loserId, 'red');
    assert.equal(result.results[0].outcome, 'destroy');
});

test('resolveShooting destroys a recoiling defender that would recoil into water', () => {
    const shooter = {
        id: 's1',
        type: 'Shooter',
        playerId: 'player-1',
        troopClass: 'infantry',
        width: 40,
        depth: 20,
        x: 100,
        y: 220,
        rotation: 0,
        ranged: { phase: 'shooting', range: 50, width: 120 },
        moves: { road: 100, good: 75, bad: 75, water: 25 },
        strength: { infantry: 3, mounted: 4 },
        combat: { ignoresBadGoingPenalty: true }
    };
    const defender = {
        id: 'd1',
        type: 'Blade',
        playerId: 'player-2',
        troopClass: 'infantry',
        width: 40,
        depth: 20,
        x: 100,
        y: 170,
        rotation: Math.PI,
        moves: { road: 100, good: 50, bad: 50, water: 25 },
        strength: { infantry: 5, mounted: 3 },
        combat: { ignoresBadGoingPenalty: false }
    };
    const terrain = {
        roads: [],
        features: [{ kind: 'water', cx: 100, cy: 146, rx: 18, ry: 18, wobble: 0 }]
    };
    const rolls = [6, 1];
    const result = rules.resolveShooting([shooter, defender], { s1: 'd1' }, terrain, () => rolls.shift());

    assert.equal(result.destroyedUnits.some((unit) => unit.id === 'd1'), true);
    assert.equal(result.units.some((unit) => unit.id === 'd1'), false);
    assert.deepEqual(result.recoilDestructions, [{ unitId: 'd1', kind: 'recoil', reason: 'recoil path enters water' }]);
});

test('resolveRecoil ignores enemy corner contact on the rear edge', () => {
    const recoilingUnit = {
        id: 'b1',
        type: 'Spear',
        playerId: 'player-1',
        troopClass: 'infantry',
        width: 40,
        depth: 20,
        x: 100,
        y: 220,
        rotation: 0,
        moves: { road: 100, good: 50, bad: 50, water: 25 },
        strength: { infantry: 4, mounted: 4 },
        combat: { ignoresBadGoingPenalty: false }
    };
    const enemyCornerTouch = {
        id: 'r1',
        type: 'Blade',
        playerId: 'player-2',
        troopClass: 'infantry',
        width: 40,
        depth: 20,
        x: 60,
        y: 240,
        rotation: 0,
        moves: { road: 100, good: 50, bad: 50, water: 25 },
        strength: { infantry: 5, mounted: 3 },
        combat: { ignoresBadGoingPenalty: false }
    };

    const result = rules.resolveRecoil('b1', [recoilingUnit, enemyCornerTouch], data.createDefaultTerrain());

    assert.deepEqual(result.destroyedIds, []);
    assert.deepEqual(result.destructionReasons, {});
    assert.equal(result.units.find((unit) => unit.id === 'b1').y, 240);
});

test('resolveRecoil ignores a tiny rear-edge sliver contact', () => {
    const recoilingUnit = {
        id: 'b1',
        type: 'Spear',
        playerId: 'player-1',
        troopClass: 'infantry',
        width: 40,
        depth: 20,
        x: 100,
        y: 220,
        rotation: 0,
        moves: { road: 100, good: 50, bad: 50, water: 25 },
        strength: { infantry: 4, mounted: 4 },
        combat: { ignoresBadGoingPenalty: false }
    };
    const enemySliver = {
        id: 'r1',
        type: 'Blade',
        playerId: 'player-2',
        troopClass: 'infantry',
        width: 40,
        depth: 20,
        x: 60.05,
        y: 240,
        rotation: 0,
        moves: { road: 100, good: 50, bad: 50, water: 25 },
        strength: { infantry: 5, mounted: 3 },
        combat: { ignoresBadGoingPenalty: false }
    };

    const result = rules.resolveRecoil('b1', [recoilingUnit, enemySliver], data.createDefaultTerrain());

    assert.deepEqual(result.destroyedIds, []);
    assert.deepEqual(result.destructionReasons, {});
    assert.equal(result.units.find((unit) => unit.id === 'b1').y, 240);
});

test('resolveRecoil still destroys on real rear-edge contact', () => {
    const recoilingUnit = {
        id: 'b1',
        type: 'Spear',
        playerId: 'player-1',
        troopClass: 'infantry',
        width: 40,
        depth: 20,
        x: 100,
        y: 220,
        rotation: 0,
        moves: { road: 100, good: 50, bad: 50, water: 25 },
        strength: { infantry: 4, mounted: 4 },
        combat: { ignoresBadGoingPenalty: false }
    };
    const rearEnemy = {
        id: 'r1',
        type: 'Blade',
        playerId: 'player-2',
        troopClass: 'infantry',
        width: 40,
        depth: 20,
        x: 80,
        y: 240,
        rotation: 0,
        moves: { road: 100, good: 50, bad: 50, water: 25 },
        strength: { infantry: 5, mounted: 3 },
        combat: { ignoresBadGoingPenalty: false }
    };

    const result = rules.resolveRecoil('b1', [recoilingUnit, rearEnemy], data.createDefaultTerrain());

    assert.deepEqual(result.destroyedIds, ['b1']);
    assert.equal(result.destructionReasons.b1, 'recoil is blocked by rear or side enemy contact');
});

test('resolveRecoil only chains through rear file support, not rank neighbors', () => {
    const frontSpear = {
        id: 'b1',
        type: 'Spear',
        playerId: 'player-1',
        troopClass: 'infantry',
        width: 40,
        depth: 20,
        x: 100,
        y: 220,
        rotation: 0,
        moves: { road: 100, good: 50, bad: 50, water: 25 },
        strength: { infantry: 4, mounted: 4 },
        combat: { ignoresBadGoingPenalty: false }
    };
    const rearSupport = {
        ...cloneUnit(frontSpear),
        id: 'b2',
        x: 100,
        y: 240
    };
    const rankNeighbor = {
        ...cloneUnit(frontSpear),
        id: 'b3',
        x: 140,
        y: 220
    };

    const result = rules.resolveRecoil(
        'b1',
        [frontSpear, rearSupport, rankNeighbor],
        data.createDefaultTerrain()
    );

    assert.deepEqual(result.destroyedIds, []);
    assert.deepEqual(result.destructionReasons, {});
    assert.equal(result.units.find((unit) => unit.id === 'b1').y, 240);
    assert.equal(result.units.find((unit) => unit.id === 'b2').y, 260);
    assert.equal(result.units.find((unit) => unit.id === 'b3').y, 220);
});

test('resolveRecoil destroys a unit that recoils off the board edge', () => {
    const recoilingUnit = {
        id: 'b1',
        type: 'Spear',
        playerId: 'player-1',
        troopClass: 'infantry',
        width: 40,
        depth: 20,
        x: 100,
        y: data.BOARD_SIZE - 5,
        rotation: 0,
        moves: { road: 100, good: 50, bad: 50, water: 25 },
        strength: { infantry: 4, mounted: 4 },
        combat: { ignoresBadGoingPenalty: false }
    };

    const result = rules.resolveRecoil('b1', [recoilingUnit], data.createDefaultTerrain());

    assert.deepEqual(result.destroyedIds, ['b1']);
    assert.equal(result.destructionReasons.b1, 'recoil carries unit off the board');
});

test('resolveShooting does not make the shooting attacker lose the exchange', () => {
    const shooter = {
        id: 's1',
        type: 'Shooter',
        playerId: 'player-1',
        troopClass: 'infantry',
        width: 40,
        depth: 20,
        x: 100,
        y: 220,
        rotation: 0,
        ranged: { phase: 'shooting', range: 50, width: 120 },
        moves: { road: 100, good: 75, bad: 75, water: 25 },
        strength: { infantry: 3, mounted: 4 },
        combat: { ignoresBadGoingPenalty: true }
    };
    const defender = {
        id: 'd1',
        type: 'Knights',
        playerId: 'player-2',
        troopClass: 'mounted',
        width: 40,
        depth: 30,
        x: 100,
        y: 170,
        rotation: Math.PI,
        moves: { road: 200, good: 100, bad: 50, water: 25 },
        strength: { infantry: 5, mounted: 4 },
        combat: { ignoresBadGoingPenalty: false }
    };
    const result = rules.resolveShooting([shooter, defender], { s1: 'd1' }, data.createDefaultTerrain(), (() => {
        const rolls = [1, 6];
        return () => rolls.shift();
    })());

    assert.equal(result.results[0].loserId, null);
    assert.equal(result.results[0].outcome, 'no-effect');
    assert.equal(result.results[0].destructionRule, null);
    assert.equal(result.destroyedUnits.some((unit) => unit.id === 's1'), false);
    assert.equal(result.units.some((unit) => unit.id === 's1'), true);
    assert.equal(result.units.find((unit) => unit.id === 's1').y, 220);
});

test('artillery destroys a Hero on a minor win in shooting or melee', () => {
    const artillery = createUnit('Artillery', 'red', 140, 220, Math.PI);
    const hero = createUnit('Hero', 'blue', 100, 220, 0);
    const terrain = { roads: [], features: [] };

    assert.equal(rules.getMinorLossResolution(artillery, hero, 'shooting', terrain).outcome, 'destroy');
    assert.equal(rules.getMinorLossResolution(artillery, hero, 'melee', terrain).outcome, 'destroy');
    assert.equal(rules.getMinorLossResolution(createUnit('Blade', 'red', 140, 220, Math.PI), hero, 'melee', terrain).outcome, 'recoil');
});

test('artillery is destroyed on a minor melee loss', () => {
    const winner = {
        type: 'Blade',
        troopClass: 'infantry'
    };
    const artillery = {
        type: 'Artillery',
        troopClass: 'infantry',
        width: 40,
        depth: 40,
        x: 100,
        y: 220,
        rotation: 0
    };

    const resolution = rules.getMinorLossResolution(winner, artillery, 'melee', { roads: [], features: [] });

    assert.deepEqual(resolution, {
        outcome: 'destroy',
        destructionRule: 'Artillery is destroyed when it loses melee.'
    });
});

test('detectMeleeCombats finds front-to-front enemy contacts', () => {
    const blue = {
        id: 'b1',
        type: 'Blade',
        playerId: 'player-1',
        troopClass: 'infantry',
        width: 40,
        depth: 20,
        x: 100,
        y: 220,
        rotation: 0,
        moves: { road: 100, good: 50, bad: 50, water: 25 },
        strength: { infantry: 5, mounted: 3 },
        combat: { ignoresBadGoingPenalty: false }
    };
    const red = {
        id: 'r1',
        type: 'Blade',
        playerId: 'player-2',
        troopClass: 'infantry',
        width: 40,
        depth: 20,
        x: 140,
        y: 220,
        rotation: Math.PI,
        moves: { road: 100, good: 50, bad: 50, water: 25 },
        strength: { infantry: 5, mounted: 3 },
        combat: { ignoresBadGoingPenalty: false }
    };

    const result = rules.detectMeleeCombats([blue, red]);

    assert.equal(result.combats.length, 1);
    assert.equal(result.combats[0].edgesOnLeft.includes('front'), true);
    assert.equal(result.combats[0].edgesOnRight.includes('front'), true);
});

test('detectMeleeCombats groups file-stacked spears as one combatant', () => {
    const frontSpear = {
        id: 'b1',
        type: 'Spear',
        playerId: 'player-1',
        troopClass: 'infantry',
        width: 40,
        depth: 20,
        x: 100,
        y: 220,
        rotation: 0,
        moves: { road: 100, good: 50, bad: 50, water: 25 },
        strength: { infantry: 4, mounted: 4 },
        combat: { ignoresBadGoingPenalty: false }
    };
    const rearSpear = {
        ...cloneUnit(frontSpear),
        id: 'b2',
        x: 100,
        y: 240
    };
    const red = {
        id: 'r1',
        type: 'Blade',
        playerId: 'player-2',
        troopClass: 'infantry',
        width: 40,
        depth: 20,
        x: 140,
        y: 220,
        rotation: Math.PI,
        moves: { road: 100, good: 50, bad: 50, water: 25 },
        strength: { infantry: 5, mounted: 3 },
        combat: { ignoresBadGoingPenalty: false }
    };

    const result = rules.detectMeleeCombats([frontSpear, rearSpear, red]);

    assert.equal(result.combatants.some((combatant) => combatant.unitIds.length === 2), true);
    assert.equal(result.combats.length, 1);
});

test('detectMeleeCombats does not group rank-adjacent spears into one combatant', () => {
    const leftSpear = {
        id: 'b1',
        type: 'Spear',
        playerId: 'player-1',
        troopClass: 'infantry',
        width: 40,
        depth: 20,
        x: 100,
        y: 220,
        rotation: 0,
        moves: { road: 100, good: 50, bad: 50, water: 25 },
        strength: { infantry: 4, mounted: 4 },
        combat: { ignoresBadGoingPenalty: false }
    };
    const rightSpear = {
        ...cloneUnit(leftSpear),
        id: 'b2',
        x: 140,
        y: 220
    };
    const red = {
        id: 'r1',
        type: 'Blade',
        playerId: 'player-2',
        troopClass: 'infantry',
        width: 40,
        depth: 20,
        x: 180,
        y: 220,
        rotation: Math.PI,
        moves: { road: 100, good: 50, bad: 50, water: 25 },
        strength: { infantry: 5, mounted: 3 },
        combat: { ignoresBadGoingPenalty: false }
    };

    const result = rules.detectMeleeCombats([leftSpear, rightSpear, red]);
    assert.equal(result.combatants.some((combatant) => combatant.unitIds.length === 2), false);
});

test('detectMeleeCombats ignores corner-only contact even when the touched unit is already fighting', () => {
    const blueFront = {
        id: 'b1',
        type: 'Blade',
        playerId: 'player-1',
        troopClass: 'infantry',
        width: 40,
        depth: 20,
        x: 100,
        y: 220,
        rotation: 0,
        moves: { road: 100, good: 50, bad: 50, water: 25 },
        strength: { infantry: 5, mounted: 3 },
        combat: { ignoresBadGoingPenalty: false }
    };
    const blueCorner = {
        ...cloneUnit(blueFront),
        id: 'b2',
        x: 20,
        y: 220
    };
    const red = {
        id: 'r1',
        type: 'Blade',
        playerId: 'player-2',
        troopClass: 'infantry',
        width: 40,
        depth: 20,
        x: 140,
        y: 220,
        rotation: Math.PI,
        moves: { road: 100, good: 50, bad: 50, water: 25 },
        strength: { infantry: 5, mounted: 3 },
        combat: { ignoresBadGoingPenalty: false }
    };

    const result = rules.detectMeleeCombats([blueFront, blueCorner, red]);

    assert.equal(result.combats.length, 1);
    assert.equal(result.combats[0].leftUnitIds.includes('b1') || result.combats[0].rightUnitIds.includes('b1'), true);
    assert.equal(result.participantIds.has('b2'), false);
});

test('detectMeleeCombats ignores enemies that only touch side-to-side', () => {
    const blue = {
        id: 'b1',
        type: 'Blade',
        playerId: 'player-1',
        troopClass: 'infantry',
        width: 40,
        depth: 20,
        x: 100,
        y: 220,
        rotation: 0,
        moves: { road: 100, good: 50, bad: 50, water: 25 },
        strength: { infantry: 5, mounted: 3 },
        combat: { ignoresBadGoingPenalty: false }
    };
    const red = {
        id: 'r1',
        type: 'Blade',
        playerId: 'player-2',
        troopClass: 'infantry',
        width: 40,
        depth: 20,
        x: 140,
        y: 220,
        rotation: 0,
        moves: { road: 100, good: 50, bad: 50, water: 25 },
        strength: { infantry: 5, mounted: 3 },
        combat: { ignoresBadGoingPenalty: false }
    };

    const result = rules.detectMeleeCombats([blue, red]);

    assert.equal(result.combats.length, 0);
    assert.equal(result.participantIds.has('b1'), false);
    assert.equal(result.participantIds.has('r1'), false);
});

test('previewMeleeCombats reports factors and modifier sources without rolling dice', () => {
    const blue = {
        id: 'b1',
        type: 'Spear',
        playerId: 'player-1',
        troopClass: 'infantry',
        width: 40,
        depth: 20,
        x: 100,
        y: 220,
        rotation: 0,
        moves: { road: 100, good: 50, bad: 50, water: 25 },
        strength: { infantry: 4, mounted: 4 },
        combat: { ignoresBadGoingPenalty: false }
    };
    const support = {
        ...blue,
        id: 'b2',
        x: 100,
        y: 240
    };
    const red = {
        id: 'r1',
        type: 'Blade',
        playerId: 'player-2',
        troopClass: 'infantry',
        width: 40,
        depth: 20,
        x: 140,
        y: 220,
        rotation: Math.PI,
        moves: { road: 100, good: 50, bad: 50, water: 25 },
        strength: { infantry: 5, mounted: 3 },
        combat: { ignoresBadGoingPenalty: false }
    };

    const previews = rules.previewMeleeCombats([blue, support, red], data.createDefaultTerrain());
    assert.equal(previews.length, 1);
    assert.equal(previews[0].left.playerId, 'player-1');
    assert.equal(previews[0].left.factor, 5);
    assert.equal(previews[0].right.factor, 5);
    assert.equal(previews[0].left.modifiers.some((modifier) => modifier.id === 'stacked'), true);
    assert.match(rules.describeCombatModifier(previews[0].left.modifiers[0]), /Supporting element/);
});

test('flank and rear contact allows a matched front corner, a lined-up rear, and side-to-side', () => {
    const terrain = { roads: [], features: [] };
    const enemy = createUnit('Blade', 'player-2', 100, 200, 0);
    const slide = (unit, from, to) => {
        const origin = cloneUnit(unit);
        origin.x = from.x;
        origin.y = from.y;
        origin.rotation = from.rotation;
        unit.x = to.x;
        unit.y = to.y;
        unit.rotation = to.rotation;
        return rules.validateDraftState({
            unitIds: [unit.id],
            origin: { [unit.id]: origin },
            validationOrigin: { [unit.id]: origin },
            history: []
        }, [unit, enemy], terrain);
    };
    const flanker = createUnit('Blade', 'player-1', 150, 240, -Math.PI / 2);
    const legalFlank = slide(
        flanker,
        { x: 150, y: 240, rotation: -Math.PI / 2 },
        { x: 140, y: 240, rotation: -Math.PI / 2 }
    );
    const shifted = createUnit('Blade', 'player-1', 150, 250, -Math.PI / 2);
    const illegalFlank = slide(
        shifted,
        { x: 150, y: 250, rotation: -Math.PI / 2 },
        { x: 140, y: 250, rotation: -Math.PI / 2 }
    );
    const beside = createUnit('Blade', 'player-1', 180, 200, 0);
    const sideBySide = slide(
        beside,
        { x: 180, y: 200, rotation: 0 },
        { x: 140, y: 200, rotation: 0 }
    );
    const rear = createUnit('Blade', 'player-1', 100, 250, 0);
    const legalRear = slide(
        rear,
        { x: 100, y: 250, rotation: 0 },
        { x: 100, y: 220, rotation: 0 }
    );
    const crossedRear = createUnit('Blade', 'player-1', 110, 250, -0.09);
    const illegalRear = slide(
        crossedRear,
        { x: 110, y: 250, rotation: -0.09 },
        { x: 110, y: 220, rotation: -0.09 }
    );

    assert.equal(legalFlank.invalidIds.size, 0);
    assert.equal(sideBySide.invalidIds.size, 0);
    assert.equal(legalRear.invalidIds.size, 0);
    assert.deepEqual(illegalFlank.labelsById.get(shifted.id), ['flank contact']);
    assert.deepEqual(illegalRear.labelsById.get(crossedRear.id), ['collision', 'flank contact']);
});

test('resolveMelee leaves a side-to-side pair unturned because it is not a combat', () => {
    const blue = {
        id: 'b1',
        type: 'Blade',
        playerId: 'player-1',
        troopClass: 'infantry',
        width: 40,
        depth: 20,
        x: 100,
        y: 220,
        rotation: 0,
        moves: { road: 100, good: 50, bad: 50, water: 25 },
        strength: { infantry: 5, mounted: 3 },
        combat: { ignoresBadGoingPenalty: false }
    };
    const red = {
        id: 'r1',
        type: 'Blade',
        playerId: 'player-2',
        troopClass: 'infantry',
        width: 40,
        depth: 20,
        x: 140,
        y: 220,
        rotation: 0,
        moves: { road: 100, good: 50, bad: 50, water: 25 },
        strength: { infantry: 5, mounted: 3 },
        combat: { ignoresBadGoingPenalty: false }
    };

    const result = rules.resolveMelee([blue, red], data.createDefaultTerrain(), () => 3);
    const resolvedBlue = result.units.find((unit) => unit.id === 'b1');
    const resolvedRed = result.units.find((unit) => unit.id === 'r1');

    assert.equal(result.results.length, 0);
    assert.equal(resolvedBlue.x, blue.x);
    assert.equal(resolvedBlue.y, blue.y);
    assert.equal(resolvedBlue.rotation, blue.rotation);
    assert.equal(resolvedRed.x, red.x);
    assert.equal(resolvedRed.y, red.y);
    assert.equal(resolvedRed.rotation, red.rotation);
});

test('a flank turn keeps the flank penalty and only moves the flanked unit', () => {
    const attacker = {
        id: 'atk',
        type: 'Blade',
        playerId: 'player-1',
        troopClass: 'infantry',
        width: 40,
        depth: 20,
        x: 100,
        y: 200,
        rotation: Math.PI / 2,
        strength: { infantry: 5, mounted: 3 },
        combat: {}
    };
    const flanked = {
        id: 'def',
        type: 'Hero',
        playerId: 'player-2',
        troopClass: 'mounted',
        width: 40,
        depth: 40,
        x: 100,
        y: 200,
        rotation: 0,
        strength: { infantry: 5, mounted: 5 },
        combat: {}
    };
    const terrain = { roads: [], features: [] };
    const rolls = [5, 4];
    let rollIndex = 0;
    const result = rules.resolveMelee([attacker, flanked], terrain, () => rolls[rollIndex++]);
    const resolvedAttacker = result.units.find((unit) => unit.id === 'atk');
    const resolvedFlanked = result.units.find((unit) => unit.id === 'def');
    const previews = rules.previewMeleeCombats([attacker, flanked], terrain);
    const flankedSide = previews[0].left.primaryId === 'def' ? previews[0].left : previews[0].right;
    const attackerSide = previews[0].left.primaryId === 'atk' ? previews[0].left : previews[0].right;

    assert.equal(resolvedAttacker.x, attacker.x);
    assert.equal(resolvedAttacker.y, attacker.y);
    assert.equal(resolvedAttacker.rotation, attacker.rotation);
    assert.ok(Math.abs(geometry.normalizeAngle(resolvedFlanked.rotation + (Math.PI / 2))) < 0.001);
    assert.equal(frontsMatch(resolvedAttacker, resolvedFlanked), true);
    assert.equal(flankedSide.modifiers.some((modifier) => modifier.id === 'flank-attacked' && modifier.value === -1), true);
    assert.equal(attackerSide.modifiers.some((modifier) => modifier.id === 'flank-attacked'), false);
});

test('a rear turn keeps the rear penalty', () => {
    const attacker = {
        id: 'atk',
        type: 'Blade',
        playerId: 'player-1',
        troopClass: 'infantry',
        width: 40,
        depth: 20,
        x: 100,
        y: 220,
        rotation: 0,
        strength: { infantry: 5, mounted: 3 },
        combat: {}
    };
    const flanked = {
        id: 'def',
        type: 'Blade',
        playerId: 'player-2',
        troopClass: 'infantry',
        width: 40,
        depth: 20,
        x: 100,
        y: 200,
        rotation: 0,
        strength: { infantry: 5, mounted: 3 },
        combat: {}
    };
    const terrain = { roads: [], features: [] };
    const previews = rules.previewMeleeCombats([attacker, flanked], terrain);
    const flankedSide = previews[0].left.primaryId === 'def' ? previews[0].left : previews[0].right;
    const result = rules.resolveMelee([attacker, flanked], terrain, () => 4);
    const resolvedAttacker = result.units.find((unit) => unit.id === 'atk');

    assert.equal(resolvedAttacker.x, attacker.x);
    assert.equal(resolvedAttacker.y, attacker.y);
    assert.equal(resolvedAttacker.rotation, attacker.rotation);
    assert.equal(flankedSide.modifiers.some((modifier) => modifier.id === 'rear-attacked' && modifier.value === -1), true);
});

test('a back-corner flank turns only the flanked unit and keeps the right angle', () => {
    const contactor = {
        id: 'contact',
        type: 'Blade',
        playerId: 'player-1',
        troopClass: 'infantry',
        width: 40,
        depth: 30,
        x: 100,
        y: 200,
        rotation: 0,
        strength: { infantry: 5, mounted: 3 },
        combat: {}
    };
    const flanked = {
        id: 'flanked',
        type: 'Blade',
        playerId: 'player-2',
        troopClass: 'infantry',
        width: 40,
        depth: 20,
        x: 120,
        y: 200,
        rotation: Math.PI / 2,
        strength: { infantry: 5, mounted: 3 },
        combat: {}
    };
    const terrain = { roads: [], features: [] };
    const rolls = [4, 5];
    let rollIndex = 0;
    const result = rules.resolveMelee([contactor, flanked], terrain, () => rolls[rollIndex++]);
    const resolvedContactor = result.units.find((unit) => unit.id === 'contact');
    const resolvedFlanked = result.units.find((unit) => unit.id === 'flanked');

    assert.equal(resolvedContactor.x, contactor.x);
    assert.equal(resolvedContactor.y, contactor.y);
    assert.equal(resolvedContactor.rotation, contactor.rotation);
    assert.ok(Math.abs(geometry.normalizeAngle(resolvedFlanked.rotation - Math.PI)) < 0.001);
    assert.equal(frontsMatch(resolvedContactor, resolvedFlanked), true);
    assert.equal(geometry.unitsOverlap(resolvedContactor, resolvedFlanked), false);
});

test('a mutual corner contact keeps both units put', () => {
    const left = {
        id: 'left',
        type: 'Blade',
        playerId: 'player-1',
        troopClass: 'infantry',
        width: 40,
        depth: 20,
        x: 60,
        y: 200,
        rotation: 0,
        strength: { infantry: 5, mounted: 3 },
        combat: {}
    };
    const right = {
        id: 'right',
        type: 'Blade',
        playerId: 'player-2',
        troopClass: 'infantry',
        width: 40,
        depth: 30,
        x: 100,
        y: 200,
        rotation: Math.PI / 2,
        strength: { infantry: 5, mounted: 3 },
        combat: {}
    };
    const terrain = { roads: [], features: [] };
    const result = rules.resolveMelee([left, right], terrain, () => 4);
    const resolvedLeft = result.units.find((unit) => unit.id === 'left');
    const resolvedRight = result.units.find((unit) => unit.id === 'right');

    assert.equal(resolvedLeft.x, left.x);
    assert.equal(resolvedLeft.y, left.y);
    assert.equal(resolvedLeft.rotation, left.rotation);
    assert.equal(resolvedRight.x, right.x);
    assert.equal(resolvedRight.y, right.y);
    assert.equal(resolvedRight.rotation, right.rotation);
});

function frontsMatch(left, right) {
    const leftCorners = geometry.getUnitCorners(left);
    const rightCorners = geometry.getUnitCorners(right);
    const sameDirection = geometry.distance(leftCorners.frontLeft, rightCorners.frontLeft) < 0.05
        && geometry.distance(leftCorners.frontRight, rightCorners.frontRight) < 0.05;
    const swapped = geometry.distance(leftCorners.frontLeft, rightCorners.frontRight) < 0.05
        && geometry.distance(leftCorners.frontRight, rightCorners.frontLeft) < 0.05;
    return sameDirection || swapped;
}

test('a side-contacted unit turns onto the enemy front and does all the sliding', () => {
    const hero = {
        id: 'hero',
        type: 'Hero',
        playerId: 'player-1',
        troopClass: 'mounted',
        width: 40,
        depth: 40,
        x: 223,
        y: 313,
        rotation: Math.PI,
        moves: { road: 125, good: 125, bad: 50, water: 25 },
        strength: { infantry: 5, mounted: 5 },
        combat: { ignoresBadGoingPenalty: false }
    };
    const riders = {
        id: 'riders',
        type: 'Riders',
        playerId: 'player-2',
        troopClass: 'mounted',
        width: 40,
        depth: 30,
        x: 223,
        y: 313,
        rotation: Math.PI / 2,
        moves: { road: 125, good: 125, bad: 50, water: 25 },
        strength: { infantry: 3, mounted: 5 },
        combat: { ignoresBadGoingPenalty: false }
    };

    const rolls = [3, 4];
    let rollIndex = 0;
    const result = rules.resolveMelee([hero, riders], { roads: [], features: [] }, () => rolls[rollIndex++]);
    const resolvedHero = result.units.find((unit) => unit.id === 'hero');
    const resolvedRiders = result.units.find((unit) => unit.id === 'riders');

    assert.equal(resolvedHero.x, hero.x);
    assert.equal(resolvedHero.y, hero.y);
    assert.equal(resolvedHero.rotation, hero.rotation);
    assert.ok(Math.abs(geometry.normalizeAngle(resolvedRiders.rotation)) < 0.001);
    assert.equal(frontsMatch(resolvedHero, resolvedRiders), true);
    assert.equal(result.results[0].rightModifiers.some((modifier) => modifier.id === 'flank-attacked'), true);
});

test('a full-depth unit hit on the side still does all the moving to match fronts', () => {
    const hero = {
        id: 'hero',
        type: 'Hero',
        playerId: 'player-1',
        troopClass: 'mounted',
        width: 40,
        depth: 40,
        x: 100,
        y: 200,
        rotation: 0,
        moves: { road: 125, good: 125, bad: 50, water: 25 },
        strength: { infantry: 5, mounted: 5 },
        combat: { ignoresBadGoingPenalty: false }
    };
    const blade = {
        id: 'blade',
        type: 'Blade',
        playerId: 'player-2',
        troopClass: 'infantry',
        width: 40,
        depth: 20,
        x: 100,
        y: 200,
        rotation: Math.PI / 2,
        moves: { road: 100, good: 50, bad: 50, water: 25 },
        strength: { infantry: 5, mounted: 5 },
        combat: { ignoresBadGoingPenalty: false }
    };

    const rolls = [4, 3];
    let rollIndex = 0;
    const result = rules.resolveMelee([hero, blade], { roads: [], features: [] }, () => rolls[rollIndex++]);
    const resolvedHero = result.units.find((unit) => unit.id === 'hero');
    const resolvedBlade = result.units.find((unit) => unit.id === 'blade');

    assert.equal(resolvedBlade.x, blade.x);
    assert.equal(resolvedBlade.y, blade.y);
    assert.equal(resolvedBlade.rotation, blade.rotation);
    assert.ok(Math.abs(geometry.normalizeAngle(resolvedHero.rotation + (Math.PI / 2))) < 0.001);
    assert.equal(frontsMatch(resolvedHero, resolvedBlade), true);
    assert.equal(result.results[0].leftModifiers.some((modifier) => modifier.id === 'flank-attacked'), true);
});

test('two units touching one enemy make one attack led by the frontal unit', () => {
    const riders = {
        id: 'riders',
        type: 'Riders',
        playerId: 'player-2',
        troopClass: 'mounted',
        width: 40,
        depth: 30,
        x: 223,
        y: 313,
        rotation: Math.PI / 2,
        moves: { road: 125, good: 125, bad: 50, water: 25 },
        strength: { infantry: 3, mounted: 3 },
        combat: { ignoresBadGoingPenalty: false }
    };
    const hero = {
        id: 'hero',
        type: 'Hero',
        playerId: 'player-1',
        troopClass: 'mounted',
        width: 40,
        depth: 40,
        x: 223,
        y: 313,
        rotation: Math.PI,
        moves: { road: 125, good: 125, bad: 50, water: 25 },
        strength: { infantry: 5, mounted: 5 },
        combat: { ignoresBadGoingPenalty: false }
    };
    const blade = {
        id: 'blade',
        type: 'Blade',
        playerId: 'player-1',
        troopClass: 'infantry',
        width: 40,
        depth: 20,
        x: 223,
        y: 353,
        rotation: -Math.PI / 2,
        moves: { road: 100, good: 50, bad: 50, water: 25 },
        strength: { infantry: 5, mounted: 3 },
        combat: { ignoresBadGoingPenalty: false }
    };

    const previews = rules.previewMeleeCombats([riders, hero, blade], { roads: [], features: [] });

    assert.equal(previews.length, 1);
    const fighterIds = [previews[0].left.primaryId, previews[0].right.primaryId];
    assert.equal(fighterIds.includes('blade'), true);
    assert.equal(fighterIds.includes('riders'), true);
    assert.equal(fighterIds.includes('hero'), false);
    const ridersSide = previews[0].left.primaryId === 'riders' ? previews[0].left : previews[0].right;
    assert.equal(ridersSide.modifiers.some((modifier) => modifier.id === 'flank-attacked'), true);
    assert.equal(ridersSide.modifiers.some((modifier) => modifier.id === 'overlapped'), false);
    const flank = ridersSide.modifiers.find((modifier) => modifier.id === 'flank-attacked');
    assert.deepEqual(flank.sources, [{ unitId: 'hero', value: -1 }]);
});

test('resolveMelee applies stacked and flank modifiers', () => {
    const frontSpear = {
        id: 'b1',
        type: 'Spear',
        playerId: 'player-1',
        troopClass: 'infantry',
        width: 40,
        depth: 20,
        x: 100,
        y: 220,
        rotation: 0,
        moves: { road: 100, good: 50, bad: 50, water: 25 },
        strength: { infantry: 4, mounted: 4 },
        combat: { ignoresBadGoingPenalty: false }
    };
    const rearSpear = {
        ...cloneUnit(frontSpear),
        id: 'b2',
        x: 100,
        y: 240
    };
    const red = {
        id: 'r1',
        type: 'Blade',
        playerId: 'player-2',
        troopClass: 'infantry',
        width: 40,
        depth: 20,
        x: 140,
        y: 220,
        rotation: Math.PI,
        moves: { road: 100, good: 50, bad: 50, water: 25 },
        strength: { infantry: 5, mounted: 3 },
        combat: { ignoresBadGoingPenalty: false }
    };
    const redFlanker = {
        ...cloneUnit(red),
        id: 'r2',
        x: 100,
        y: 220,
        rotation: Math.PI / 2
    };

    const result = rules.resolveMelee([frontSpear, rearSpear, red, redFlanker], data.createDefaultTerrain(), () => 3);

    assert.equal(result.results.length, 1);
    const combat = result.results[0];
    const spearModifiers = combat.leftUnitIds.includes('b1') ? combat.leftModifiers : combat.rightModifiers;
    const fighterIds = [combat.leftPrimaryId, combat.rightPrimaryId];
    assert.equal(fighterIds.includes('r1'), true);
    assert.equal(fighterIds.includes('r2'), false);
    assert.equal([...combat.leftUnitIds, ...combat.rightUnitIds].includes('r2'), true);
    assert.equal(spearModifiers.some((modifier) => modifier.id === 'stacked'), true);
    assert.equal(spearModifiers.some((modifier) => modifier.id === 'flank-attacked'), true);
});

test('resolveMelee applies overlap modifier for an idle enemy on the fighter flank', () => {
    const blue = {
        id: 'b1',
        type: 'Horde',
        playerId: 'player-1',
        troopClass: 'infantry',
        width: 40,
        depth: 40,
        x: 100,
        y: 240,
        rotation: 0,
        moves: { road: 100, good: 50, bad: 50, water: 25 },
        strength: { infantry: 2, mounted: 2 },
        combat: { ignoresBadGoingPenalty: false }
    };
    const redFront = {
        id: 'r1',
        type: 'Horde',
        playerId: 'player-2',
        troopClass: 'infantry',
        width: 40,
        depth: 40,
        x: 140,
        y: 240,
        rotation: Math.PI,
        moves: { road: 100, good: 50, bad: 50, water: 25 },
        strength: { infantry: 2, mounted: 2 },
        combat: { ignoresBadGoingPenalty: false }
    };
    const redOverlap = {
        id: 'r2',
        type: 'Horde',
        playerId: 'player-2',
        troopClass: 'infantry',
        width: 40,
        depth: 40,
        x: 140,
        y: 240,
        rotation: 0,
        moves: { road: 100, good: 50, bad: 50, water: 25 },
        strength: { infantry: 2, mounted: 2 },
        combat: { ignoresBadGoingPenalty: false }
    };

    const result = rules.resolveMelee([blue, redFront, redOverlap], data.createDefaultTerrain(), () => 3);
    const combat = result.results.find((entry) => entry.leftPrimaryId === 'b1' || entry.rightPrimaryId === 'b1');

    assert.ok(combat);
    const blueModifiers = combat.leftPrimaryId === 'b1' ? combat.leftModifiers : combat.rightModifiers;
    assert.equal(blueModifiers.some((modifier) => modifier.id === 'overlapped' && modifier.value === -1), true);
});

test('a rank that extends past an enemy overlaps that enemy', () => {
    const hero = {
        id: 'hero',
        type: 'Hero',
        playerId: 'player-1',
        troopClass: 'mounted',
        width: 40,
        depth: 40,
        x: 100,
        y: 200,
        rotation: 0,
        strength: { infantry: 5, mounted: 5 },
        combat: {}
    };
    const beast = {
        id: 'beast',
        type: 'Beasts',
        playerId: 'player-2',
        troopClass: 'mounted',
        width: 40,
        depth: 30,
        x: 140,
        y: 200,
        rotation: Math.PI,
        strength: { infantry: 3, mounted: 4 },
        combat: { ignoresBadGoingPenalty: true }
    };
    const spearTemplate = {
        id: 'spear',
        type: 'Heavy-Spear',
        playerId: 'player-2',
        troopClass: 'infantry',
        width: 40,
        depth: 30,
        x: 180,
        y: 200,
        rotation: Math.PI,
        strength: { infantry: 5, mounted: 5 },
        combat: {}
    };
    const heroOverlap = (spear) => {
        const previews = rules.previewMeleeCombats([hero, beast, spear], { roads: [], features: [] });
        const heroSide = previews[0].left.primaryId === 'hero' ? previews[0].left : previews[0].right;
        return heroSide.modifiers.find((modifier) => modifier.id === 'overlapped');
    };

    const flush = heroOverlap(spearTemplate);
    const gapped = heroOverlap({ ...spearTemplate, x: 186 });
    const stepped = heroOverlap({ ...spearTemplate, y: 192 });
    const detected = rules.detectMeleeCombats([hero, beast, spearTemplate]);

    assert.equal(detected.combats.length, 1);
    assert.equal(detected.participantIds.has('spear'), false);
    assert.equal(flush.value, -1);
    assert.deepEqual(flush.sources, [{ unitId: 'spear', value: -1 }]);
    assert.equal(gapped.value, -1);
    assert.equal(stepped.value, -1);
});

test('a rank only overlaps the enemy end units, and only once', () => {
    function blade(id, playerId, x, rotation) {
        return {
            id,
            type: 'Blade',
            playerId,
            troopClass: 'infantry',
            width: 40,
            depth: 20,
            x,
            y: 220,
            rotation,
            moves: { road: 100, good: 50, bad: 50, water: 25 },
            strength: { infantry: 5, mounted: 3 },
            combat: {}
        };
    }
    const line = [
        blade('n1', 'player-2', 140, Math.PI),
        blade('n2', 'player-2', 180, Math.PI),
        blade('n3', 'player-2', 220, Math.PI),
        blade('n4', 'player-2', 260, Math.PI),
        blade('n5', 'player-2', 300, Math.PI)
    ];
    const a = blade('a', 'player-1', 140, 0);
    const b = blade('b', 'player-1', 180, 0);
    const c = blade('c', 'player-1', 220, 0);
    const previews = rules.previewMeleeCombats([...line, a, b, c], { roads: [], features: [] });
    const sideFor = (unitId) => {
        const preview = previews.find((entry) => entry.left.primaryId === unitId || entry.right.primaryId === unitId);
        return preview.left.primaryId === unitId ? preview.left : preview.right;
    };
    const overlapOf = (unitId) => sideFor(unitId).modifiers.find((modifier) => modifier.id === 'overlapped');
    const flankOf = (unitId) => sideFor(unitId).modifiers.find((modifier) => modifier.id === 'flank-attacked');

    assert.equal(overlapOf('a')?.value, -1);
    assert.equal(overlapOf('c')?.value, -1);
    assert.equal(overlapOf('b'), undefined);
    assert.equal(flankOf('a'), undefined);
    assert.equal(flankOf('b'), undefined);
    assert.equal(flankOf('c'), undefined);
});

test('flank and overlap on the same side count as a single -1', () => {
    const riders = {
        id: 'riders',
        type: 'Riders',
        playerId: 'player-2',
        troopClass: 'mounted',
        width: 40,
        depth: 30,
        x: 223,
        y: 313,
        rotation: Math.PI / 2,
        moves: { road: 125, good: 125, bad: 50, water: 25 },
        strength: { infantry: 3, mounted: 3 },
        combat: {}
    };
    const hero = {
        id: 'hero',
        type: 'Hero',
        playerId: 'player-1',
        troopClass: 'mounted',
        width: 40,
        depth: 40,
        x: 223,
        y: 313,
        rotation: Math.PI,
        moves: { road: 125, good: 125, bad: 50, water: 25 },
        strength: { infantry: 5, mounted: 5 },
        combat: {}
    };
    const blade = {
        id: 'blade',
        type: 'Blade',
        playerId: 'player-1',
        troopClass: 'infantry',
        width: 40,
        depth: 20,
        x: 223,
        y: 353,
        rotation: -Math.PI / 2,
        moves: { road: 100, good: 50, bad: 50, water: 25 },
        strength: { infantry: 5, mounted: 3 },
        combat: {}
    };
    const overlap = {
        id: 'overlap',
        type: 'Horde',
        playerId: 'player-1',
        troopClass: 'infantry',
        width: 40,
        depth: 40,
        x: 183,
        y: 313,
        rotation: Math.PI,
        moves: { road: 100, good: 50, bad: 50, water: 25 },
        strength: { infantry: 2, mounted: 2 },
        combat: {}
    };
    const previews = rules.previewMeleeCombats([riders, hero, blade, overlap], { roads: [], features: [] });
    const ridersSide = previews[0].left.primaryId === 'riders' ? previews[0].left : previews[0].right;
    const flank = ridersSide.modifiers.find((modifier) => modifier.id === 'flank-attacked');
    const overlapped = ridersSide.modifiers.find((modifier) => modifier.id === 'overlapped');
    assert.equal(Boolean(flank), true);
    assert.equal(flank.value, -1);
    assert.equal(overlapped, undefined);
});

test('stacked spears behind a rank still count as a rank formation', () => {
    const left = createUnit('Spear', 'player-1', 100, 220, 0);
    const right = createUnit('Spear', 'player-1', 140, 220, 0);
    const stacked = createUnit('Spear', 'player-1', 100, 240, 0);
    const analysis = rules.analyzeSelection([left, right, stacked]);
    assert.equal(analysis.type, 'rank');
    assert.deepEqual(analysis.orderedIds, [left.id, right.id]);
    const file = rules.analyzeSelection([left, stacked]);
    assert.equal(file.type, 'file');
});

test('a unit shot from behind turns around to face the shooter', () => {
    const shooter = {
        id: 's1',
        type: 'Shooter',
        playerId: 'player-1',
        troopClass: 'infantry',
        width: 40,
        depth: 20,
        x: 100,
        y: 220,
        rotation: 0,
        ranged: { phase: 'shooting', range: 50, width: 120 },
        moves: { road: 100, good: 75, bad: 75, water: 25 },
        strength: { infantry: 3, mounted: 4 },
        combat: { ignoresBadGoingPenalty: true }
    };
    const target = {
        id: 't1',
        type: 'Blade',
        playerId: 'player-2',
        troopClass: 'infantry',
        width: 40,
        depth: 20,
        x: 100,
        y: 170,
        rotation: 0,
        moves: { road: 100, good: 50, bad: 50, water: 25 },
        strength: { infantry: 5, mounted: 3 },
        combat: {}
    };
    assert.equal(rules.isValidShootingAttack(shooter, target, [shooter, target], { roads: [], features: [] }), true);
    const result = rules.resolveShooting([shooter, target], { s1: 't1' }, { roads: [], features: [] }, () => 3);
    const faced = result.units.find((unit) => unit.id === 't1') || result.destroyedUnits.find((unit) => unit.id === 't1');
    assert.equal(result.results[0].turnedToFace, true);
    if (faced && result.destroyedUnits.every((unit) => unit.id !== 't1')) {
        assert.ok(Math.abs(geometry.normalizeAngle(faced.rotation - Math.PI)) < 0.001);
    }
});

test('aerial flyers can be kept out of a melee they would otherwise join', () => {
    const flyer = createUnit('Flyers', 'player-1', 100, 220, 0);
    const enemy = createUnit('Blade', 'player-2', 140, 220, Math.PI);
    const all = rules.detectMeleeCombats([flyer, enemy]);
    const declare = rules.getMeleeDeclareInfo([flyer, enemy]);
    const skipped = rules.detectMeleeCombats([flyer, enemy], { skipFlyerIds: [flyer.id] });
    assert.equal(all.participantIds.has(flyer.id), true);
    assert.equal(declare.optionalFlyerIds.includes(flyer.id), true);
    assert.equal(skipped.participantIds.has(flyer.id), false);
    assert.equal(skipped.combats.length, 0);
});

test('new unit templates use the requested stats and special profiles', () => {
    assert.deepEqual(data.UNIT_TYPES.Beasts, {
        value: 2,
        depth: 30,
        troopClass: 'mounted',
        moves: { road: 400, good: 400, bad: 400, water: 100 },
        strength: { infantry: 3, mounted: 4 },
        combat: { ignoresBadGoingPenalty: true }
    });
    assert.equal(data.UNIT_TYPES.Flyers.moves.good, 1200);
    assert.equal(data.UNIT_TYPES.Flyers.depth, 30);
    assert.equal(data.UNIT_TYPES.Flyers.movement.ignoresTerrain, true);
    assert.equal(data.UNIT_TYPES.Flyers.combat.moveCost, 2);
    assert.equal(data.UNIT_TYPES.Behemoth.value, 4);
    assert.deepEqual(data.UNIT_TYPES.Behemoth.strength, { infantry: 4, mounted: 5 });
    assert.deepEqual(data.UNIT_TYPES['Heavy-Spear'].strength, { infantry: 5, mounted: 5 });
    assert.deepEqual(data.UNIT_TYPES['Heavy-Warband'].strength, { infantry: 4, mounted: 4 });
});

test('heavy spear and heavy warband inherit combat loss rules without stacking', () => {
    const heavySpear = createUnit('Heavy-Spear', 'blue', 100, 220, 0);
    const adjacentHeavySpear = createUnit('Heavy-Spear', 'blue', 140, 220, 0);
    const heavyWarband = createUnit('Heavy-Warband', 'red', 180, 220, Math.PI);
    const melee = rules.detectMeleeCombats([heavySpear, adjacentHeavySpear, heavyWarband]);
    const heavySpearCombatants = melee.combatants.filter((combatant) => combatant.type === 'Heavy-Spear');

    assert.equal(heavySpearCombatants.every((combatant) => combatant.unitIds.length === 1), true);
    assert.equal(rules.getMinorLossResolution(heavyWarband, heavySpear, 'melee', { roads: [], features: [] }).outcome, 'destroy');
    assert.equal(rules.getMinorLossResolution(createUnit('Knights', 'red', 0, 0, 0), heavySpear, 'melee', { roads: [], features: [] }).outcome, 'destroy');
});

test('quick-kill summaries follow the combat table', () => {
    const magician = rules.getTypeQuickKillInfo('Magician');
    const heroKill = magician.kills.find((entry) => entry.label === 'Hero');
    assert.equal(heroKill.note, 'ensorcelled, not destroyed');
    assert.equal(magician.killed.find((entry) => entry.label === 'Hero').note, 'in melee');

    const beasts = rules.getTypeQuickKillInfo('Beasts');
    assert.ok(beasts.killed.some((entry) => entry.label === 'Mounted' && entry.note.includes('good going')));

    const warband = rules.getTypeQuickKillInfo('Warband');
    assert.ok(warband.killed.some((entry) => entry.label === 'Behemoth' && entry.note.includes('melee')));
    assert.ok(rules.getTypeQuickKillInfo('Behemoth').kills.some((entry) => entry.label === 'Warband'));

    const hero = rules.getTypeQuickKillInfo('Hero');
    assert.ok(hero.killed.some((entry) => entry.label === 'Artillery'));
    const bladeKilled = rules.getTypeQuickKillInfo('Blade').killed.filter((entry) => entry.label === 'Warband');
    assert.equal(bladeKilled.length, 1);
    assert.equal(bladeKilled[0].note, '');

    const flyers = rules.getTypeQuickKillInfo('Flyers');
    assert.ok(flyers.killed.some((entry) => entry.label === 'Hero' && entry.note === 'when doubled'));
});

test('Beasts ignore bad-going combat penalties and are not destroyed by mounted in bad going', () => {
    const beasts = createUnit('Beasts', 'blue', 100, 220, 0);
    const swamp = { roads: [], features: [{ kind: 'swamp', cx: 100, cy: 220, rx: 30, ry: 30, wobble: 0 }] };
    const open = { roads: [], features: [] };
    const knights = createUnit('Knights', 'red', 140, 220, Math.PI);
    const modifiers = rules.getCombatModifiers({ phase: 'melee', role: 'attacker', unit: beasts, opponent: createUnit('Blade', 'red', 140, 220, Math.PI), terrain: swamp });

    assert.equal(modifiers.some((modifier) => modifier.id === 'bad-going'), false);
    assert.equal(rules.getMinorLossResolution(knights, beasts, 'melee', swamp).outcome, 'recoil');
    assert.equal(rules.getMinorLossResolution(knights, beasts, 'melee', open).outcome, 'destroy');
    assert.equal(rules.getMinorLossResolution(knights, beasts, 'shooting', swamp).outcome, 'recoil');
});

test('a unit standing in bad going takes the terrain penalty once', () => {
    const terrain = { roads: [], features: [{ kind: 'swamp', cx: 120, cy: 220, rx: 90, ry: 40, wobble: 0 }] };
    const knights = createUnit('Knights', 'blue', 100, 220, 0);
    const blade = createUnit('Blade', 'red', 140, 220, Math.PI);
    const both = rules.getCombatModifiers({
        phase: 'melee',
        role: 'attacker',
        unit: knights,
        opponent: blade,
        terrain
    });

    assert.deepEqual(both.map((modifier) => modifier.id), ['bad-going']);
    assert.equal(both[0].terrainKind, 'swamp');

    const clearKnights = createUnit('Knights', 'blue', 100, 40, 0);
    const mountedOnly = rules.getCombatModifiers({
        phase: 'melee',
        role: 'attacker',
        unit: clearKnights,
        opponent: blade,
        terrain
    });
    assert.deepEqual(mountedOnly.map((modifier) => modifier.id), ['mounted-into-bad-going']);
    assert.equal(mountedOnly[0].terrainKind, 'swamp');
});

test('unengaged Flyers ignore terrain and all unit collisions during movement', () => {
    const flyer = createUnit('Flyers', 'blue', 100, 220, 0);
    const blocker = createUnit('Blade', 'red', 100, 150, Math.PI);
    const origin = { [flyer.id]: cloneUnit(flyer) };
    flyer.y = 70;
    const terrain = { roads: [], features: [{ kind: 'impassable', cx: 100, cy: 140, rx: 45, ry: 60, wobble: 0 }] };

    const flyerMove = rules.validateDraftState({ unitIds: [flyer.id], origin, history: [] }, [flyer, blocker], terrain);
    const blade = createUnit('Blade', 'blue', 60, 220, 0);
    const stationaryFlyer = createUnit('Flyers', 'red', 100, 220, Math.PI);
    const bladeOrigin = { [blade.id]: cloneUnit(blade) };
    blade.y = 240;
    const bladeMove = rules.validateDraftState({ unitIds: [blade.id], origin: bladeOrigin, history: [] }, [blade, stationaryFlyer], { roads: [], features: [] });

    assert.equal(flyerMove.invalidIds.size, 0);
    assert.equal(bladeMove.invalidIds.size, 0);
});

test('engaged Flyers must withdraw 20 mm before continuing their move', () => {
    const flyer = createUnit('Flyers', 'blue', 100, 220, 0);
    const enemy = createUnit('Blade', 'red', 140, 220, Math.PI);
    const origin = { [flyer.id]: cloneUnit(flyer) };
    flyer.y = 190;
    const forwardMove = rules.validateDraftState({ unitIds: [flyer.id], origin, validationOrigin: origin, history: [] }, [flyer, enemy], { roads: [], features: [] });

    flyer.y = 250;
    const withdrawal = cloneUnit(flyer);
    const backwardMove = rules.validateDraftState({ unitIds: [flyer.id], origin, validationOrigin: origin, history: [] }, [flyer, enemy], { roads: [], features: [] });
    flyer.y = 240;
    const continuedMove = rules.validateDraftState({
        unitIds: [flyer.id],
        origin: { [flyer.id]: withdrawal },
        validationOrigin: origin,
        history: [{ [flyer.id]: withdrawal }]
    }, [flyer, enemy], { roads: [], features: [] });

    assert.equal(forwardMove.reasonById.get(flyer.id), 'An engaged Flyer must first move 20 mm backward.');
    assert.equal(backwardMove.invalidIds.size, 0);
    assert.equal(continuedMove.invalidIds.size, 0);
});

test('Flyers recoil and do not flee after a minor loss in shooting or melee', () => {
    const terrain = { roads: [], features: [] };
    const artillery = createUnit('Artillery', 'blue', 100, 220, 0);
    const shootingFlyer = createUnit('Flyers', 'red', 100, 170, Math.PI);
    const shootingRolls = [1, 1];
    const shooting = rules.resolveShooting(
        [artillery, shootingFlyer],
        { [artillery.id]: shootingFlyer.id },
        terrain,
        () => shootingRolls.shift(),
        'blue'
    );
    const meleeFlyer = createUnit('Flyers', 'blue', 100, 220, 0);
    const blade = createUnit('Blade', 'red', 140, 220, Math.PI);
    const meleeRolls = [1, 1];
    const melee = rules.resolveMelee([meleeFlyer, blade], terrain, () => meleeRolls.shift());

    assert.equal(shooting.results[0].outcome, 'recoil');
    assert.equal(shooting.units.find((unit) => unit.id === shootingFlyer.id).y, 140);
    assert.equal(melee.results[0].outcome, 'recoil');
    assert.equal(melee.units.find((unit) => unit.id === meleeFlyer.id).y, 250);
});

test('Flyers are destroyed only by a double from a Hero, Magician, Flyers, or Shooters', () => {
    const terrain = { roads: [], features: [] };
    const flyer = createUnit('Flyers', 'blue', 100, 220, 0);
    ['Hero', 'Magician', 'Flyers', 'Shooter'].forEach((type) => {
        const winner = createUnit(type, 'red', 140, 220, Math.PI);
        assert.equal(rules.resolveCombatLoss(winner, flyer, 'melee', terrain, false).outcome, 'recoil');
        assert.equal(rules.resolveCombatLoss(winner, flyer, 'shooting', terrain, true).outcome, 'destroy');
    });
    ['Blade', 'Artillery', 'Knights', 'Behemoth'].forEach((type) => {
        const winner = createUnit(type, 'red', 140, 220, Math.PI);
        assert.equal(rules.resolveCombatLoss(winner, flyer, 'melee', terrain, false).outcome, 'recoil');
        assert.equal(rules.resolveCombatLoss(winner, flyer, 'melee', terrain, true).outcome, 'flee');
    });

    const blade = createUnit('Blade', 'red', 140, 220, Math.PI);
    const doubledByBlade = rules.resolveMelee([flyer, blade], terrain, (info) => (info.leftPrimaryId === flyer.id
        ? (info.role === 'left' ? 1 : 6)
        : (info.role === 'left' ? 6 : 1)));
    const hero = createUnit('Hero', 'red', 140, 220, Math.PI);
    const doubledByHero = rules.resolveMelee([createUnit('Flyers', 'blue', 100, 220, 0), hero], terrain, () => 1);

    assert.equal(doubledByBlade.results[0].outcome, 'flee');
    assert.equal(doubledByBlade.units.find((unit) => unit.id === flyer.id).y, 400);
    assert.equal(doubledByHero.results[0].outcome, 'destroy');
    assert.equal(doubledByHero.units.some((unit) => unit.type === 'Flyers'), false);
});

test('Behemoths flee from Artillery by the shallowest legal heading', () => {
    const behemoth = createUnit('Behemoth', 'blue', 100, 220, 0);
    const direct = rules.resolveFlee(behemoth.id, [behemoth], { roads: [], features: [] });
    const detourTerrain = {
        roads: [],
        features: [{ kind: 'water', cx: 100, cy: 330, rx: 25, ry: 25, wobble: 0 }]
    };
    const detour = rules.resolveFlee(behemoth.id, [behemoth], detourTerrain);
    const blockedTerrain = {
        roads: [],
        features: [{ kind: 'water', cx: 100, cy: 300, rx: 1000, ry: 1000, wobble: 0 }]
    };
    const blocked = rules.resolveFlee(behemoth.id, [behemoth], blockedTerrain);

    assert.equal(direct.units[0].y, 370);
    assert.notEqual(detour.units[0].x, 100);
    assert.deepEqual(blocked.destroyedIds, [behemoth.id]);
});

test('Behemoth flee does not treat a road as safe over forbidden terrain', () => {
    const behemoth = createUnit('Behemoth', 'blue', 100, 220, 0);
    const terrain = {
        roads: [{ orientation: 'vertical', position: 100, width: 40 }],
        features: [{ kind: 'water', cx: 100, cy: 330, rx: 25, ry: 25, wobble: 0 }]
    };
    const result = rules.resolveFlee(behemoth.id, [behemoth], terrain);

    assert.notEqual(result.units[0].x, 100);
});

test('Behemoths flee only when Artillery wins the combat', () => {
    const terrain = { roads: [], features: [] };
    const behemoth = createUnit('Behemoth', 'blue', 100, 220, 0);
    const artillery = createUnit('Artillery', 'red', 140, 220, Math.PI);
    const rolls = [1, 2];
    const melee = rules.resolveMelee([behemoth, artillery], terrain, () => rolls.shift());

    assert.equal(melee.results[0].outcome, 'flee');
    assert.equal(melee.units.find((unit) => unit.id === behemoth.id).y, 410);
    assert.equal(rules.getMinorLossResolution(createUnit('Blade', 'red', 140, 220, Math.PI), behemoth, 'melee', terrain).outcome, 'recoil');
});

test('Knights destroy Warbands on a minor win in good going', () => {
    const open = { roads: [], features: [] };
    const swamp = { roads: [], features: [{ kind: 'swamp', cx: 100, cy: 220, rx: 30, ry: 30, wobble: 0 }] };
    const knights = createUnit('Knights', 'red', 140, 220, Math.PI);
    const warband = createUnit('Warband', 'blue', 100, 220, 0);
    const heavyWarband = createUnit('Heavy-Warband', 'blue', 100, 220, 0);

    assert.equal(rules.getMinorLossResolution(knights, warband, 'melee', open).outcome, 'destroy');
    assert.equal(rules.getMinorLossResolution(knights, heavyWarband, 'melee', open).outcome, 'destroy');
    assert.equal(rules.getMinorLossResolution(knights, warband, 'melee', swamp).outcome, 'recoil');
    assert.equal(rules.getMinorLossResolution(knights, heavyWarband, 'melee', swamp).outcome, 'recoil');

    const knightKills = rules.getTypeQuickKillInfo('Knights').kills;
    assert.ok(knightKills.some((entry) => entry.label === 'Warband' && entry.note.includes('good going')));
    assert.ok(knightKills.some((entry) => entry.label === 'Heavy-Warband' && entry.note.includes('good going')));
    assert.ok(rules.getTypeQuickKillInfo('Warband').killed.some((entry) => entry.label === 'Knights'));
    assert.ok(rules.getTypeQuickKillInfo('Heavy-Warband').killed.some((entry) => entry.label === 'Knights'));
});

test('Behemoths destroy Warbands on a minor melee win', () => {
    const terrain = { roads: [], features: [] };
    const behemoth = createUnit('Behemoth', 'red', 140, 220, Math.PI);
    const warband = createUnit('Warband', 'blue', 100, 220, 0);
    const heavyWarband = createUnit('Heavy-Warband', 'blue', 100, 220, 0);

    assert.equal(rules.getMinorLossResolution(behemoth, warband, 'melee', terrain).outcome, 'destroy');
    assert.equal(rules.getMinorLossResolution(behemoth, heavyWarband, 'melee', terrain).outcome, 'destroy');
    assert.equal(rules.getMinorLossResolution(behemoth, warband, 'shooting', terrain).outcome, 'recoil');
    assert.equal(rules.getMinorLossResolution(createUnit('Blade', 'red', 140, 220, Math.PI), warband, 'melee', terrain).outcome, 'recoil');
});

test('a unit overlapping impassable or another unit may only move backward out', () => {
    const open = { roads: [], features: [] };
    const rock = {
        roads: [],
        features: [{ kind: 'impassable', shape: 'circle', cx: 120, cy: 170, rx: 50, ry: 50, wobble: 0, rotation: 0 }]
    };
    const buried = createUnit('Blade', 'blue', 100, 200, 0);
    const buriedOrigin = { [buried.id]: cloneUnit(buried) };
    const forward = cloneUnit(buried);
    forward.y -= 12;
    const backward = cloneUnit(buried);
    backward.y += 30;
    const sideways = cloneUnit(buried);
    sideways.x += 16;

    const stuck = rules.validateDraftState({ unitIds: [buried.id], origin: buriedOrigin, history: [] }, [buried], rock);
    const backedOut = rules.validateDraftState({ unitIds: [backward.id], origin: buriedOrigin, history: [] }, [backward], rock);
    const droveIn = rules.validateDraftState({ unitIds: [forward.id], origin: buriedOrigin, history: [] }, [forward], rock);
    const slid = rules.validateDraftState({ unitIds: [sideways.id], origin: buriedOrigin, history: [] }, [sideways], rock);

    assert.equal(stuck.invalidIds.has(buried.id), true);
    assert.equal(backedOut.invalidIds.size, 0);
    assert.equal(droveIn.reasonById.get(forward.id), 'Overlapping units may only move backward out of the collision.');
    assert.equal(slid.reasonById.get(sideways.id), 'Overlapping units may only move backward out of the collision.');

    const blocker = createUnit('Spear', 'red', 140, 210, Math.PI);
    const overlapped = createUnit('Blade', 'blue', 100, 200, 0);
    const overlapOrigin = { [overlapped.id]: cloneUnit(overlapped) };
    const clear = cloneUnit(overlapped);
    clear.y += 20;
    const deeper = cloneUnit(overlapped);
    deeper.y -= 8;
    const overlapBack = rules.validateDraftState({
        unitIds: [clear.id],
        origin: overlapOrigin,
        history: []
    }, [clear, blocker], open);
    const overlapForward = rules.validateDraftState({
        unitIds: [deeper.id],
        origin: overlapOrigin,
        history: []
    }, [deeper, blocker], open);

    assert.equal(geometry.unitsOverlap(overlapOrigin[overlapped.id], blocker), true);
    assert.equal(overlapBack.invalidIds.size, 0);
    assert.equal(overlapForward.reasonById.get(deeper.id), 'Overlapping units may only move backward out of the collision.');

    const flyer = createUnit('Flyers', 'blue', 100, 200, 0);
    const flyerOrigin = { [flyer.id]: cloneUnit(flyer) };
    flyer.y -= 20;
    const flyerMove = rules.validateDraftState({ unitIds: [flyer.id], origin: flyerOrigin, history: [] }, [flyer], rock);
    assert.equal(flyerMove.invalidIds.size, 0);
});

test('backing further into an overlap stays illegal', () => {
    const wall = {
        roads: [],
        features: [{ kind: 'impassable', shape: 'circle', cx: 120, cy: 700, rx: 80, ry: 600, wobble: 0, rotation: 0 }]
    };
    const unit = createUnit('Blade', 'blue', 100, 200, 0);
    const origin = { [unit.id]: cloneUnit(unit) };
    unit.y += 20;

    const result = rules.validateDraftState({ unitIds: [unit.id], origin, history: [] }, [unit], wall);

    assert.equal(result.invalidIds.has(unit.id), true);
});

test('Flyers cost 2 PIPs to move', () => {
    const flyer = createUnit('Flyers', 'blue', 100, 220, 0);
    assert.equal(rules.getMoveCost(flyer), 2);
    assert.equal(rules.getDraftMoveCost([flyer.id], [flyer]), 2);
});