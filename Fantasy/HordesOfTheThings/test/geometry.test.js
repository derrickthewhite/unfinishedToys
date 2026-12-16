const test = require('node:test');
const assert = require('node:assert/strict');

const data = require('../src/data.js');
const geometry = require('../src/geometry.js');
const terrainCatalog = require('../assets/terrain/catalog.json');

test('interpolateUnitPose keeps the center fixed during pure rotation', () => {
    const origin = {
        id: 'u1',
        width: 40,
        depth: 20,
        x: 140,
        y: 520,
        rotation: 0
    };
    const center = geometry.getUnitCenter(origin);
    const current = geometry.buildUnitFromCenter(origin, center, Math.PI / 2);
    const halfway = geometry.interpolateUnitPose(origin, current, 0.5);

    assert.deepEqual(geometry.getUnitCenter(halfway), center);
    assert.equal(halfway.rotation, Math.PI / 4);
});

function armSeparation(road) {
    const angles = geometry.roadArmAngles(road);
    let best = 0;
    for (let left = 0; left < angles.length; left += 1) {
        for (let right = left + 1; right < angles.length; right += 1) {
            best = Math.max(best, Math.abs(geometry.normalizeAngle(angles[left] - angles[right])));
        }
    }
    return best;
}

test('bent and forked roads use the listed turn and split angles', () => {
    const bend = { shape: 'bend', angle: 90, x: 300, y: 300, rotation: 0.2, width: 20 };
    assert.ok(Math.abs(armSeparation(bend) - (Math.PI / 2)) < 1e-9);

    const gentle = { shape: 'bend', angle: 30, x: 300, y: 300, rotation: 1, width: 20 };
    assert.ok(Math.abs(armSeparation(gentle) - (150 * Math.PI / 180)) < 1e-9);

    const fork = { shape: 'fork', angle: 120, x: 200, y: 400, rotation: -0.4, width: 20 };
    const forkAngles = geometry.roadArmAngles(fork).slice().sort((left, right) => left - right);
    for (let index = 0; index < forkAngles.length; index += 1) {
        const current = forkAngles[index];
        const next = index + 1 < forkAngles.length ? forkAngles[index + 1] : forkAngles[0] + (Math.PI * 2);
        assert.ok(Math.abs((next - current) - (2 * Math.PI / 3)) < 1e-9);
    }
});

test('road ends stay off the board while the anchor can sit on any edge', () => {
    const shapes = [
        { shape: 'straight', angle: 0 },
        { shape: 'bend', angle: 30 },
        { shape: 'bend', angle: 150 },
        { shape: 'fork', angle: 45 },
        { shape: 'fork', angle: 135 }
    ];
    [0, data.BOARD_SIZE / 2, data.BOARD_SIZE].forEach((x) => {
        [0, data.BOARD_SIZE / 2, data.BOARD_SIZE].forEach((y) => {
            shapes.forEach((shape) => {
                for (let step = 0; step < 8; step += 1) {
                    const road = { ...shape, x, y, rotation: (step * Math.PI) / 4, width: 20 };
                    assert.equal(geometry.roadEndsStayOffBoard(road), true);
                    assert.equal(geometry.pointOnRoad(geometry.roadRotationHandle(road), road), false);
                }
            });
        });
    });
});

test('parallel roads stay clear and a crossing road overlaps', () => {
    const horizontal = { shape: 'straight', angle: 0, x: 300, y: 200, rotation: 0, width: 20 };
    const shifted = { shape: 'straight', angle: 0, x: 300, y: 360, rotation: 0, width: 20 };
    const crossing = { shape: 'straight', angle: 0, x: 300, y: 300, rotation: Math.PI / 2, width: 20 };

    assert.equal(geometry.roadsOverlap(horizontal, shifted), false);
    assert.equal(geometry.roadsOverlap(horizontal, crossing), true);
    assert.equal(geometry.pointOnRoad({ x: 120, y: 200 }, horizontal), true);
    assert.equal(geometry.pointOnRoad({ x: 120, y: 230 }, horizontal), false);
});

test('polygonsOverlap treats shared edges as contact, not overlap', () => {
    const left = { id: 'a', width: 40, depth: 20, x: 100, y: 200, rotation: 0 };
    const right = { id: 'b', width: 40, depth: 20, x: 140, y: 200, rotation: 0 };

    assert.equal(geometry.polygonsOverlap(geometry.getUnitCorners(left), geometry.getUnitCorners(right)), false);
});

test('minDistanceBetweenPolygons measures the gap between separated bases', () => {
    const left = { id: 'a', width: 40, depth: 40, x: 100, y: 200, rotation: 0 };
    const right = { id: 'b', width: 40, depth: 40, x: 190, y: 200, rotation: 0 };

    assert.equal(geometry.minDistanceBetweenPolygons(geometry.getUnitCorners(left), geometry.getUnitCorners(right)), 50);
    assert.equal(geometry.minDistanceBetweenPolygons(geometry.getUnitCorners(left), geometry.getUnitCorners(left)), 0);
});

test('reverseUnitFacing preserves the occupied rectangle while swapping facing', () => {
    const unit = { id: 'u1', width: 40, depth: 20, x: 100, y: 200, rotation: 0 };
    const reversed = geometry.reverseUnitFacing(unit);

    assert.equal(geometry.sameFootprint(unit, reversed), true);
    assert.equal(reversed.rotation, Math.PI);
});

test('findFriendlySnapOffset snaps parallel friendly units into side alignment', () => {
    const stationary = { id: 's1', playerId: 'player-1', width: 40, depth: 20, x: 100, y: 200, rotation: 0 };
    const moving = { id: 'm1', playerId: 'player-1', width: 40, depth: 20, x: 145, y: 200, rotation: 0 };

    const offset = geometry.findFriendlySnapOffset([moving], [stationary]);

    assert.deepEqual(offset, { x: -5, y: 0, angle: 0 });
});

test('findFriendlySnapOffset snaps colliding friendly units to nearest corner contact more aggressively', () => {
    const stationary = { id: 's1', playerId: 'player-1', width: 40, depth: 20, x: 100, y: 200, rotation: 0 };
    const moving = { id: 'm1', playerId: 'player-1', width: 40, depth: 20, x: 136, y: 183, rotation: 0 };

    const offset = geometry.findFriendlySnapOffset([moving], [stationary]);

    assert.deepEqual(offset, { x: 4, y: -3, angle: 0 });
});

test('findFriendlySnapOffset squares a nearby friendly by up to 10 degrees', () => {
    const stationary = { id: 's1', playerId: 'player-1', width: 40, depth: 20, x: 100, y: 200, rotation: 0 };
    const aligned = { id: 'm1', playerId: 'player-1', width: 40, depth: 20, x: 140, y: 200, rotation: 0 };
    const moving = geometry.buildUnitFromCenter(aligned, geometry.getUnitCenter(aligned), 8 * Math.PI / 180);

    const snap = geometry.findFriendlySnapOffset([moving], [stationary]);
    const snapped = geometry.applyFriendlySnap(moving, snap);

    assert.ok(Math.abs(snap.angle + (8 * Math.PI / 180)) < 0.02);
    assert.ok(Math.abs(geometry.normalizeAngle(snapped.rotation)) < 0.02);
    assert.equal(geometry.unitsOverlap(snapped, stationary), false);
    assert.ok(geometry.unitsMinDistance(snapped, stationary) < 0.5);
});

test('findFriendlySnapOffset does not rotate a friendly more than 10 degrees', () => {
    const stationary = { id: 's1', playerId: 'player-1', width: 40, depth: 20, x: 100, y: 200, rotation: 0 };
    const aligned = { id: 'm1', playerId: 'player-1', width: 40, depth: 20, x: 146, y: 200, rotation: 0 };
    const moving = geometry.buildUnitFromCenter(aligned, geometry.getUnitCenter(aligned), 15 * Math.PI / 180);

    const snap = geometry.findFriendlySnapOffset([moving], [stationary]);

    assert.ok(!snap || Math.abs(snap.angle) < 1e-6);
});

test('pointInBlob respects the feature rotation', () => {
    const feature = { cx: 100, cy: 100, rx: 50, ry: 20, wobble: 0, rotation: Math.PI / 2 };

    assert.equal(geometry.pointInBlob({ x: 100, y: 140 }, feature), true);
    assert.equal(geometry.pointInBlob({ x: 140, y: 100 }, feature), false);

    feature.rotation = 0;
    assert.equal(geometry.pointInBlob({ x: 140, y: 100 }, feature), true);
    assert.equal(geometry.pointInBlob({ x: 100, y: 140 }, feature), false);
});

test('terrain wobble keeps the feature center inside a still-recognizable outline', () => {
    const feature = { cx: 100, cy: 100, rx: 50, ry: 40, wobble: 0.24, shape: 'square', rotation: 0 };

    assert.equal(geometry.pointInBlob({ x: 100, y: 100 }, feature), true);
    assert.equal(geometry.pointInBlob({ x: 100, y: 170 }, feature), false);
});

test('terrain assets store original and waved outlines for every shape', () => {
    data.TERRAIN_SHAPES.forEach((shape) => {
        assert.ok((terrainCatalog.original[shape] || []).length >= 3, shape);
        assert.ok((terrainCatalog.waved[shape] || []).length >= 3, shape);
    });
    assert.equal(terrainCatalog.original['fat-l'].length, 6);
    assert.ok(terrainCatalog.waved['fat-l'].length > terrainCatalog.original['fat-l'].length);
});

test('applyTerrainOutlineWave remains available for uploaded terrain blocks', () => {
    const local = geometry.getTerrainShapeLocalPoints('fat-l');
    const waved = geometry.applyTerrainOutlineWave(
        { cx: 0, cy: 0, rx: 80, ry: 80, rotation: 0, wobble: 0.24, shape: 'fat-l' },
        local.map((point) => ({ x: point.x * 80, y: point.y * 80 }))
    );

    assert.equal(local.length, 6);
    assert.ok(waved.length > local.length);
});

test('blob keeps its radial identity wave before the shared edge wave', () => {
    const blob = geometry.getTerrainShapeLocalPoints('blob', 48, { wobble: 0.24 });
    const circle = geometry.getTerrainShapeLocalPoints('circle', 48);
    const blobRadii = blob.map((point) => Math.hypot(point.x, point.y));
    const circleRadii = circle.map((point) => Math.hypot(point.x, point.y));

    assert.ok(Math.max(...blobRadii) - Math.min(...blobRadii) > 0.15);
    assert.ok(Math.max(...circleRadii) - Math.min(...circleRadii) < 0.001);
});

test('lightbulb stem is narrower and longer than the bulb', () => {
    const points = geometry.getTerrainShapeLocalPoints('lightbulb');
    const stem = points.filter((point) => point.y > 0.35);
    const bulb = points.filter((point) => point.y < 0);
    const stemWidth = Math.max(...stem.map((point) => Math.abs(point.x)));
    const bulbWidth = Math.max(...bulb.map((point) => Math.abs(point.x)));

    assert.ok(stemWidth < bulbWidth * 0.75);
    assert.ok(Math.max(...points.map((point) => point.y)) > 0.9);
});