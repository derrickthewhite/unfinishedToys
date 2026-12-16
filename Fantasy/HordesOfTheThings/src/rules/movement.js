(function (root, factory) {
    if (typeof module !== 'undefined' && module.exports) {
        module.exports = factory(
            require('../data.js'),
            require('../geometry.js'),
            require('./core.js'),
            require('./terrain.js'),
            require('./melee.js')
        );
        return;
    }
    root.HordesRulesMovement = factory(root.HordesData, root.HordesGeometry, root.HordesRulesCore, root.HordesRulesTerrain, root.HordesRulesMelee);
}(typeof globalThis !== 'undefined' ? globalThis : this, function (data, geometry, core, terrain, melee) {
    const {
        getPlayerId,
        sharesFormationContact
    } = core;

    const {
        TERRAIN_SEVERITY,
        sampleUnitTerrain,
        severityFromTerrain,
        combineMoveSeverity,
        movementAllowanceForSeverity,
        isUnitInBadGoing,
        distanceToNearestBadGoing,
        getTerrainTypeAt
    } = terrain;

    const {
        detectMeleeCombats
    } = melee;
    const CORNER_TRAVEL_NAMES = ['frontLeft', 'frontRight', 'backLeft', 'backRight'];


    function getRankPivot(unit, forward, right, side) {
        const corners = geometry.cornersToPoints(geometry.getUnitCorners(unit)).map((point) => ({
            point,
            u: geometry.dot(point, right),
            v: geometry.dot(point, forward)
        }));
        const frontV = Math.max(...corners.map((entry) => entry.v));
        const frontCorners = corners.filter((entry) => Math.abs(entry.v - frontV) <= 1.5);
        return frontCorners.reduce((best, current) => {
            if (!best) {
                return current;
            }
            if (side === 'left') {
                return current.u < best.u ? current : best;
            }
            return current.u > best.u ? current : best;
        }, null).point;
    }


    function analyzeSelection(units) {
        if (units.length === 0) {
            return { type: 'none', invalid: false, reason: '' };
        }
        if (units.length === 1) {
            return {
                type: 'single',
                invalid: false,
                reason: '',
                forward: geometry.getForwardVector(units[0].rotation),
                right: geometry.getRightVector(units[0].rotation)
            };
        }
        const playerId = getPlayerId(units[0]);
        if (units.some((unit) => getPlayerId(unit) !== playerId)) {
            return { type: 'invalid', invalid: true, reason: 'Selection mixes players.' };
        }
        const baseRotation = units[0].rotation;
        if (units.some((unit) => Math.abs(geometry.normalizeAngle(unit.rotation - baseRotation)) > 0.12)) {
            return { type: 'invalid', invalid: true, reason: 'Selection does not share a facing.' };
        }
        const forward = geometry.getForwardVector(baseRotation);
        const right = geometry.getRightVector(baseRotation);
        const centers = units.map((unit) => ({ unit, center: geometry.getUnitCenter(unit) }));
        const anchor = centers[0].center;
        const localized = centers.map(({ unit, center }) => {
            const delta = geometry.subtract(center, anchor);
            return {
                unit,
                u: geometry.dot(delta, right),
                v: geometry.dot(delta, forward)
            };
        });
        const meanU = geometry.average(localized.map((entry) => entry.u));
        const meanV = geometry.average(localized.map((entry) => entry.v));
        const rankAligned = localized.every((entry) => Math.abs(entry.v - meanV) <= data.RANK_TOLERANCE);
        const fileAligned = localized.every((entry) => Math.abs(entry.u - meanU) <= data.FILE_TOLERANCE);
        function rankAnalysisFromFront(frontLocalized) {
            const sorted = [...frontLocalized].sort((left, rightEntry) => left.u - rightEntry.u);
            const leftUnit = sorted[0].unit;
            const rightUnit = sorted[sorted.length - 1].unit;
            const leftPivot = getRankPivot(leftUnit, forward, right, 'left');
            const rightPivot = getRankPivot(rightUnit, forward, right, 'right');
            return {
                type: 'rank',
                invalid: false,
                reason: '',
                forward,
                right,
                orderedIds: sorted.map((entry) => entry.unit.id),
                leftPivot,
                rightPivot,
                leftHandle: geometry.midpoint(leftPivot, geometry.add(leftPivot, geometry.scaleVector(right, 12))),
                rightHandle: geometry.midpoint(rightPivot, geometry.add(rightPivot, geometry.scaleVector(right, -12))),
                leftOutward: geometry.scaleVector(right, -1),
                rightOutward: right
            };
        }

        if (rankAligned && geometry.isContiguous(localized, 'u', units[0].width, data.FORMATION_GAP_TOLERANCE)) {
            return rankAnalysisFromFront(localized);
        }
        const maxV = Math.max(...localized.map((entry) => entry.v));
        const frontLocalized = localized.filter((entry) => Math.abs(entry.v - maxV) <= data.RANK_TOLERANCE);
        if (frontLocalized.length >= 2 && geometry.isContiguous(frontLocalized, 'u', units[0].width, data.FORMATION_GAP_TOLERANCE)) {
            const frontUnits = frontLocalized.map((entry) => entry.unit);
            const stacked = typeof melee.collectStackedSupports === 'function'
                ? melee.collectStackedSupports(frontUnits, units)
                : [];
            const accounted = new Set([
                ...frontUnits.map((unit) => unit.id),
                ...stacked.map((unit) => unit.id)
            ]);
            if (units.every((unit) => accounted.has(unit.id))) {
                return rankAnalysisFromFront(frontLocalized);
            }
        }
        if (fileAligned && geometry.isContiguous(localized, 'v', units[0].depth, data.FORMATION_GAP_TOLERANCE)) {
            const sorted = [...localized].sort((left, rightEntry) => rightEntry.v - left.v);
            return {
                type: 'file',
                invalid: false,
                reason: '',
                forward,
                right,
                leadId: sorted[0].unit.id,
                orderedIds: sorted.map((entry) => entry.unit.id)
            };
        }
        return { type: 'invalid', invalid: true, reason: 'Selection is not a legal rank or file formation.' };
    }


    const BACKWARD_ESCAPE_LATERAL = 2;
    const BACKWARD_ESCAPE_ANGLE = 2 * Math.PI / 180;
    const BACKWARD_ESCAPE_LIMIT = 400;


    function footprintSamplePoints(unit) {
        const corners = geometry.getUnitCorners(unit);
        const center = geometry.getUnitCenter(unit);
        if (geometry.hasOutline(unit)) {
            return geometry.getUnitFootprintPoints(unit).concat([center]);
        }
        return [
            corners.frontLeft,
            corners.frontRight,
            corners.backLeft,
            corners.backRight,
            center,
            geometry.midpoint(corners.frontLeft, corners.frontRight),
            geometry.midpoint(corners.backLeft, corners.backRight)
        ];
    }


    function impassableFeatureIndexes(unit, board) {
        const indexes = new Set();
        const features = board?.features || [];
        if (!board || features.length === 0) {
            return indexes;
        }
        footprintSamplePoints(unit).forEach((point) => {
            if (getTerrainTypeAt(point, board) !== 'impassable') {
                return;
            }
            features.forEach((feature, index) => {
                if (feature.kind === 'impassable' && geometry.pointInBlob(point, feature)) {
                    indexes.add(index);
                }
            });
        });
        return indexes;
    }


    function translateBackward(unit, distance) {
        const backward = geometry.scaleVector(geometry.getForwardVector(unit.rotation), -distance);
        return {
            ...unit,
            x: unit.x + backward.x,
            y: unit.y + backward.y
        };
    }


    function sharesOriginalCollision(unit, featureIndexes, blockers, board) {
        if (featureIndexes.size > 0) {
            const touched = impassableFeatureIndexes(unit, board);
            for (const index of touched) {
                if (featureIndexes.has(index)) {
                    return true;
                }
            }
        }
        return blockers.some((blocker) => geometry.unitsOverlap(unit, blocker));
    }


    function backwardClearance(origin, isBlocked) {
        if (!isBlocked(origin)) {
            return 0;
        }
        if (isBlocked(translateBackward(origin, BACKWARD_ESCAPE_LIMIT))) {
            return Infinity;
        }
        let low = 0;
        let high = BACKWARD_ESCAPE_LIMIT;
        for (let step = 0; step < 14; step += 1) {
            const mid = (low + high) / 2;
            if (isBlocked(translateBackward(origin, mid))) {
                low = mid;
            } else {
                high = mid;
            }
        }
        return high;
    }


    function backwardMotion(origin, sample) {
        const forward = geometry.getForwardVector(origin.rotation);
        const right = geometry.getRightVector(origin.rotation);
        const delta = geometry.subtract(geometry.getUnitCenter(sample), geometry.getUnitCenter(origin));
        return {
            rearward: -geometry.dot(delta, forward),
            lateral: Math.abs(geometry.dot(delta, right)),
            angle: Math.abs(geometry.normalizeAngle((sample.rotation || 0) - (origin.rotation || 0)))
        };
    }


    function isBackwardEscapeSample(origin, sample, minRearward) {
        const motion = backwardMotion(origin, sample);
        return motion.rearward >= minRearward
            && motion.lateral <= BACKWARD_ESCAPE_LATERAL
            && motion.angle <= BACKWARD_ESCAPE_ANGLE;
    }


    function buildBackwardEscapes(selectedUnits, otherUnits, pathOrigin, board, engagedFlyerIds) {
        const escapes = new Map();
        selectedUnits.forEach((unit) => {
            if (unit.movement?.ignoresTerrain || unit.movement?.ignoresUnitsWhenUnengaged) {
                return;
            }
            const origin = pathOrigin[unit.id] || unit;
            const featureIndexes = impassableFeatureIndexes(origin, board);
            const blockers = otherUnits.filter((other) => {
                const otherIsUnengagedFlyer = other.movement?.ignoresUnitsWhenUnengaged && !engagedFlyerIds.has(other.id);
                if (otherIsUnengagedFlyer) {
                    return false;
                }
                return geometry.unitsOverlap(origin, other);
            });
            if (featureIndexes.size === 0 && blockers.length === 0) {
                return;
            }
            const clearance = backwardClearance(origin, (candidate) => (
                sharesOriginalCollision(candidate, featureIndexes, blockers, board)
            ));
            escapes.set(unit.id, {
                origin,
                featureIndexes,
                blockerIds: new Set(blockers.map((blocker) => blocker.id)),
                clearance
            });
        });
        return escapes;
    }


    function describeStuckMove(escape, finalUnit) {
        if (isBackwardEscapeSample(escape.origin, finalUnit, 0.5)) {
            return 'Moving backward does not leave the collision.';
        }
        return 'Overlapping units may only move backward out of the collision.';
    }


    function zoneOwnersFor(unit, units) {
        const playerId = getPlayerId(unit);
        return units.filter((other) => (
            other.id !== unit.id
            && !other.inReserve
            && getPlayerId(other) !== playerId
            && Number.isFinite(other.width)
            && Number.isFinite(other.depth)
        ));
    }


    function overlapsZone(unit, enemy) {
        return geometry.polygonsOverlap(
            geometry.getUnitFootprintPoints(unit),
            geometry.zoneOfControlPolygon(enemy)
        );
    }


    function moveAxis(origin, sample) {
        const delta = geometry.subtract(geometry.getUnitCenter(sample), geometry.getUnitCenter(origin));
        const forward = geometry.getForwardVector(origin.rotation);
        const right = geometry.getRightVector(origin.rotation);
        return {
            forward: geometry.dot(delta, forward),
            lateral: Math.abs(geometry.dot(delta, right)),
            rotation: Math.abs(geometry.normalizeAngle(sample.rotation - origin.rotation))
        };
    }


    function isStraightForward(origin, sample) {
        const axis = moveAxis(origin, sample);
        return axis.rotation <= 0.02 && axis.lateral <= 1.25 && axis.forward >= -0.5;
    }


    function isStraightBack(origin, sample) {
        const axis = moveAxis(origin, sample);
        return axis.rotation <= 0.02 && axis.lateral <= 1.25 && axis.forward <= 0.5;
    }


    function alignmentError(unit, enemy) {
        return Math.abs(geometry.normalizeAngle(unit.rotation - (enemy.rotation + Math.PI)));
    }


    function isAligningWheel(origin, sample, enemy) {
        const rotation = Math.abs(geometry.normalizeAngle(sample.rotation - origin.rotation));
        if (rotation <= 0.02) {
            return false;
        }
        return alignmentError(sample, enemy) < alignmentError(origin, enemy) - 0.01;
    }


    function inContact(unit, enemy) {
        return geometry.unitsMinDistance(unit, enemy) <= data.COLLISION_EPSILON + 0.05;
    }


    const MOVE_LABEL_ORDER = ['collision', 'distance', 'zone of control', 'flank contact', 'formation', 'lurker'];
    const FLANK_CORNER_MATCH = 1;


    function labelForReason(reason) {
        if (!reason) {
            return null;
        }
        if (reason.includes('zone of control') || reason.includes('Flyer')) {
            return 'zone of control';
        }
        if (reason.includes('Formation overlaps')) {
            return 'formation';
        }
        if (reason.includes('Lurker')) {
            return 'lurker';
        }
        if (reason.includes('allowance')) {
            return 'distance';
        }
        if (reason.includes('flank') || reason.includes('rear')) {
            return 'flank contact';
        }
        if (
            reason.includes('collid')
            || reason.includes('impassable')
            || reason.includes('Overlapping')
            || reason.includes('collision')
        ) {
            return 'collision';
        }
        return null;
    }


    function addMoveLabel(labelsById, unitId, label) {
        if (!label) {
            return;
        }
        if (!labelsById.has(unitId)) {
            labelsById.set(unitId, new Set());
        }
        labelsById.get(unitId).add(label);
    }


    function orderedMoveLabels(labels) {
        return MOVE_LABEL_ORDER.filter((label) => labels.has(label));
    }


    function frontEdgeNear(unit, start, end) {
        const corners = geometry.getUnitCorners(unit);
        const edgeStart = corners.frontLeft;
        const edgeEnd = corners.frontRight;
        const length = geometry.distance(edgeStart, edgeEnd);
        if (length <= data.COLLISION_EPSILON) {
            return geometry.distancePointToSegment(edgeStart, start, end) <= data.COLLISION_EPSILON;
        }
        const inset = Math.min(1, length * 0.25);
        const usable = length - (inset * 2);
        const samples = Math.max(3, Math.ceil(usable / 4));
        for (let step = 0; step <= samples; step += 1) {
            const point = geometry.lerpPoint(edgeStart, edgeEnd, (inset + ((usable * step) / samples)) / length);
            if (geometry.distancePointToSegment(point, start, end) <= data.COLLISION_EPSILON) {
                return true;
            }
        }
        return false;
    }


    function frontCornerMeets(unit, point) {
        const corners = geometry.getUnitCorners(unit);
        return geometry.distance(corners.frontLeft, point) <= FLANK_CORNER_MATCH
            || geometry.distance(corners.frontRight, point) <= FLANK_CORNER_MATCH;
    }


    function wholeFrontBehindRear(unit, enemy) {
        const forward = geometry.getForwardVector(enemy.rotation);
        const rear = geometry.getUnitCorners(enemy);
        const rearMid = geometry.midpoint(rear.backLeft, rear.backRight);
        const corners = geometry.getUnitCorners(unit);
        return [corners.frontLeft, corners.frontRight].every((corner) => (
            geometry.dot(geometry.subtract(corner, rearMid), forward) <= FLANK_CORNER_MATCH
        ));
    }


    function skipsFlankContact(unit, engagedFlyerIds) {
        return Boolean(unit?.movement?.ignoresUnitsWhenUnengaged && !engagedFlyerIds.has(unit.id));
    }


    function illegalFlankOrRearContact(unit, enemy) {
        if (!unit || !enemy || unit.id === enemy.id || unit.type === 'Base' || enemy.type === 'Base') {
            return false;
        }
        if (geometry.hasOutline(unit) || geometry.hasOutline(enemy) || getPlayerId(unit) === getPlayerId(enemy)) {
            return false;
        }
        const enemyCorners = geometry.getUnitCorners(enemy);
        const onLeft = frontEdgeNear(unit, enemyCorners.backLeft, enemyCorners.frontLeft);
        const onRight = frontEdgeNear(unit, enemyCorners.frontRight, enemyCorners.backRight);
        if (onLeft || onRight) {
            const meetsLeft = !onLeft || frontCornerMeets(unit, enemyCorners.frontLeft);
            const meetsRight = !onRight || frontCornerMeets(unit, enemyCorners.frontRight);
            return !(meetsLeft && meetsRight);
        }
        if (frontEdgeNear(unit, enemyCorners.backLeft, enemyCorners.backRight)) {
            return !wholeFrontBehindRear(unit, enemy);
        }
        return false;
    }


    function applyFlankContact(selectedUnits, units, stationaryIds, engagedFlyerIds, invalidIds, reasonById, labelsById) {
        selectedUnits.forEach((unit) => {
            if (stationaryIds.has(unit.id) || skipsFlankContact(unit, engagedFlyerIds)) {
                return;
            }
            const illegal = units.some((other) => (
                !skipsFlankContact(other, engagedFlyerIds) && illegalFlankOrRearContact(unit, other)
            ));
            if (illegal) {
                setInvalid(invalidIds, reasonById, labelsById, unit.id, 'Flank or rear contact is not in a legal position.');
            }
        });
    }


    function applyZoneOfControl(selectedUnits, finalUnits, pathOrigin, stationaryIds, engagedFlyerIds, invalidIds, reasonById, labelsById) {
        selectedUnits.forEach((unit) => {
            if (stationaryIds.has(unit.id)) {
                return;
            }
            if (unit.movement?.ignoresUnitsWhenUnengaged && !engagedFlyerIds.has(unit.id)) {
                return;
            }
            const origin = pathOrigin[unit.id] || unit;
            const owners = zoneOwnersFor(unit, finalUnits);
            owners.forEach((enemy) => {
                const enemyIsUnengagedFlyer = enemy.movement?.ignoresUnitsWhenUnengaged && !engagedFlyerIds.has(enemy.id);
                if (enemyIsUnengagedFlyer) {
                    return;
                }
                const startedInside = overlapsZone(origin, enemy);
                let crossed = startedInside;
                if (!crossed) {
                    for (let step = 1; step <= data.PATH_SAMPLES; step += 1) {
                        const sample = geometry.interpolateUnitPose(origin, unit, step / data.PATH_SAMPLES);
                        if (overlapsZone(sample, enemy)) {
                            crossed = true;
                            break;
                        }
                    }
                }
                if (!crossed) {
                    return;
                }
                const forward = isStraightForward(origin, unit);
                const back = isStraightBack(origin, unit);
                const wheel = isAligningWheel(origin, unit, enemy);
                if (startedInside) {
                    if (forward || back || wheel) {
                        return;
                    }
                    setInvalid(invalidIds, reasonById, labelsById, unit.id, 'Inside a zone of control, move straight forward, straight back, or wheel into alignment.');
                    return;
                }
                if (forward || wheel || inContact(unit, enemy)) {
                    return;
                }
                setInvalid(invalidIds, reasonById, labelsById, unit.id, 'Enter a zone of control by moving straight forward, wheeling into alignment, or moving into contact.');
            });
        });
    }


    function validateDraftState(draft, units, terrain) {
        const invalidIds = new Set();
        const reasonById = new Map();
        const labelSets = new Map();
        const cornerViolations = [];
        if (!draft) {
            return { invalidIds, reasonById, labelsById: new Map(), cornerViolations };
        }
        const pathOrigin = draft.origin || draft.initialOrigin;
        const validationOrigin = draft.validationOrigin || draft.initialOrigin || draft.origin;
        const selectedUnits = draft.unitIds.map((unitId) => units.find((unit) => unit.id === unitId)).filter(Boolean);
        const otherUnits = units.filter((unit) => !draft.unitIds.includes(unit.id));
        const startingUnits = units.map((unit) => validationOrigin[unit.id] || unit);
        const startingMelee = detectMeleeCombats(startingUnits);
        const engagedFlyerIds = new Set(startingUnits
            .filter((unit) => unit.movement?.ignoresUnitsWhenUnengaged && startingMelee.participantIds.has(unit.id))
            .map((unit) => unit.id));
        const worstSeverityById = new Map();
        const travelById = new Map();
        const pathCollisionExemptions = new Map();
        const flyerWithdrawalReached = new Set();
        const stationaryIds = new Set(selectedUnits
            .filter((unit) => geometry.sameFootprint(pathOrigin[unit.id], unit))
            .map((unit) => unit.id));
        const escapeById = buildBackwardEscapes(selectedUnits, otherUnits, pathOrigin, terrain, engagedFlyerIds);
        const escapingIds = new Set();
        escapeById.forEach((escape, unitId) => {
            const finalUnit = selectedUnits.find((unit) => unit.id === unitId);
            if (!finalUnit || !Number.isFinite(escape.clearance)) {
                return;
            }
            if (isBackwardEscapeSample(escape.origin, finalUnit, 0.5)) {
                escapingIds.add(unitId);
            }
        });
        let previousSamples = buildSampleMap(selectedUnits, pathOrigin, 0, stationaryIds);
        let previousTravelSamples = buildSampleMap(selectedUnits, validationOrigin, 0, stationaryIds);

        if (draft.allowSingleRotationFormationEscape && selectedUnits.length === 1) {
            const selectedUnit = selectedUnits[0];
            const pathStartUnit = pathOrigin[selectedUnit.id] || validationOrigin[selectedUnit.id] || selectedUnit;
            pathCollisionExemptions.set(
                selectedUnit.id,
                new Set(
                    otherUnits
                        .filter((otherUnit) => sharesFormationContact(pathStartUnit, otherUnit))
                        .map((otherUnit) => otherUnit.id)
                )
            );
        }

        selectedUnits.forEach((unit) => {
            worstSeverityById.set(unit.id, null);
            travelById.set(unit.id, [0, 0, 0, 0]);
        });

        (draft.history || []).forEach((snapshot) => {
            engagedFlyerIds.forEach((unitId) => {
                const checkpoint = snapshot[unitId];
                const origin = validationOrigin[unitId];
                if (!checkpoint || !origin) {
                    return;
                }
                const displacement = geometry.subtract(geometry.getUnitCenter(checkpoint), geometry.getUnitCenter(origin));
                const rearwardDistance = -geometry.dot(displacement, geometry.getForwardVector(origin.rotation));
                const flyer = startingUnits.find((unit) => unit.id === unitId);
                if (rearwardDistance >= flyer.movement.disengageDistance) {
                    flyerWithdrawalReached.add(unitId);
                }
            });
        });

        for (let step = 0; step <= data.PATH_SAMPLES; step += 1) {
            const t = step / data.PATH_SAMPLES;
            const currentSamples = buildSampleMap(selectedUnits, pathOrigin, t, stationaryIds);
            const currentTravelSamples = buildSampleMap(selectedUnits, validationOrigin, t, stationaryIds);
            selectedUnits.forEach((unit) => {
                const sample = currentSamples.get(unit.id);
                const ignoresTerrain = Boolean(unit.movement?.ignoresTerrain);
                const escape = escapeById.get(unit.id);
                const motion = escape ? backwardMotion(escape.origin, sample) : null;
                const onEscapePath = Boolean(
                    escape
                    && escapingIds.has(unit.id)
                    && isBackwardEscapeSample(escape.origin, sample, -0.25)
                    && motion.rearward <= escape.clearance + 1
                );
                const sampleTerrain = ignoresTerrain ? new Set(['good']) : sampleUnitTerrain(sample, terrain);
                let severity = severityFromTerrain(sampleTerrain);
                if (!ignoresTerrain && severity === TERRAIN_SEVERITY.impassable) {
                    const touched = impassableFeatureIndexes(sample, terrain);
                    const originalOnly = Boolean(
                        escape
                        && touched.size > 0
                        && [...touched].every((index) => escape.featureIndexes.has(index))
                    );
                    if (onEscapePath && originalOnly) {
                        const reduced = new Set(sampleTerrain);
                        reduced.delete('impassable');
                        if (reduced.size === 0) {
                            reduced.add('good');
                        }
                        severity = severityFromTerrain(reduced);
                    } else if (escape && originalOnly) {
                        setInvalid(invalidIds, reasonById, labelSets, unit.id, describeStuckMove(escape, unit));
                    } else {
                        setInvalid(invalidIds, reasonById, labelSets, unit.id, 'Path enters impassable terrain.');
                    }
                }
                worstSeverityById.set(unit.id, combineMoveSeverity(worstSeverityById.get(unit.id), severity));
                if (data.isLurkerType(unit.type)) {
                    const originUnit = validationOrigin[unit.id] || pathOrigin[unit.id] || unit;
                    if (isUnitInBadGoing(originUnit, terrain) && !sampleTerrain.has('forest') && !sampleTerrain.has('swamp')) {
                        setInvalid(invalidIds, reasonById, labelSets, unit.id, 'Lurkers may not leave bad going.');
                    }
                }
                if (engagedFlyerIds.has(unit.id)) {
                    const originCenter = geometry.getUnitCenter(validationOrigin[unit.id]);
                    const displacement = geometry.subtract(geometry.getUnitCenter(sample), originCenter);
                    const rearwardDistance = -geometry.dot(displacement, geometry.getForwardVector(validationOrigin[unit.id].rotation));
                    if (rearwardDistance >= unit.movement.disengageDistance) {
                        flyerWithdrawalReached.add(unit.id);
                    }
                }
                otherUnits.forEach((otherUnit) => {
                    if (t < 1 && pathCollisionExemptions.get(unit.id)?.has(otherUnit.id)) {
                        return;
                    }
                    const unitIsUnengagedFlyer = unit.movement?.ignoresUnitsWhenUnengaged && !engagedFlyerIds.has(unit.id);
                    const otherIsUnengagedFlyer = otherUnit.movement?.ignoresUnitsWhenUnengaged && !engagedFlyerIds.has(otherUnit.id);
                    if (unitIsUnengagedFlyer || otherIsUnengagedFlyer) {
                        return;
                    }
                    if (geometry.unitsOverlap(sample, otherUnit)) {
                        const originalBlocker = Boolean(escape?.blockerIds.has(otherUnit.id));
                        if (onEscapePath && originalBlocker) {
                            return;
                        }
                        if (escape && originalBlocker && !draft.allowSingleRotationFormationEscape) {
                            setInvalid(invalidIds, reasonById, labelSets, unit.id, describeStuckMove(escape, unit));
                            return;
                        }
                        setInvalid(invalidIds, reasonById, labelSets, unit.id, 'Move collides with another unit.');
                    }
                });
            });

            if (step > 0) {
                selectedUnits.forEach((unit) => {
                    const previous = previousTravelSamples.get(unit.id);
                    const current = currentTravelSamples.get(unit.id);
                    if (geometry.sameFootprint(previous, current)) {
                        return;
                    }
                    const previousCorners = geometry.getUnitCorners(previous);
                    const currentCorners = geometry.getUnitCorners(current);
                    const totals = travelById.get(unit.id);
                    const frontDistances = geometry.pairTravelDistances(
                        [previousCorners.frontLeft, previousCorners.frontRight],
                        [currentCorners.frontLeft, currentCorners.frontRight]
                    );
                    const backDistances = geometry.pairTravelDistances(
                        [previousCorners.backLeft, previousCorners.backRight],
                        [currentCorners.backLeft, currentCorners.backRight]
                    );
                    totals[0] += frontDistances[0];
                    totals[1] += frontDistances[1];
                    totals[2] += backDistances[0];
                    totals[3] += backDistances[1];
                });
            }

            previousSamples = currentSamples;
            previousTravelSamples = currentTravelSamples;
        }

        for (let index = 0; index < selectedUnits.length; index += 1) {
            for (let inner = index + 1; inner < selectedUnits.length; inner += 1) {
                const left = selectedUnits[index];
                const right = selectedUnits[inner];
                const leftIsUnengagedFlyer = left.movement?.ignoresUnitsWhenUnengaged && !engagedFlyerIds.has(left.id);
                const rightIsUnengagedFlyer = right.movement?.ignoresUnitsWhenUnengaged && !engagedFlyerIds.has(right.id);
                if (leftIsUnengagedFlyer || rightIsUnengagedFlyer) {
                    continue;
                }
                if (geometry.unitsOverlap(selectedUnits[index], selectedUnits[inner])) {
                    setInvalid(invalidIds, reasonById, labelSets, selectedUnits[index].id, 'Formation overlaps itself.');
                    setInvalid(invalidIds, reasonById, labelSets, selectedUnits[inner].id, 'Formation overlaps itself.');
                }
            }
        }

        if (draft.useFinalCornerDisplacement) {
            selectedUnits.forEach((unit) => {
                const originUnit = validationOrigin[unit.id];
                const centerDistance = geometry.distance(geometry.getUnitCenter(originUnit), geometry.getUnitCenter(unit));
                travelById.set(unit.id, [
                    centerDistance,
                    centerDistance,
                    centerDistance,
                    centerDistance
                ]);
            });
        }

        selectedUnits.forEach((unit) => {
            if (engagedFlyerIds.has(unit.id) && !flyerWithdrawalReached.has(unit.id)) {
                addMoveLabel(labelSets, unit.id, 'zone of control');
                invalidIds.add(unit.id);
                reasonById.set(unit.id, 'An engaged Flyer must first move 20 mm backward.');
            }
            if (data.isLurkerType(unit.type)) {
                const originUnit = validationOrigin[unit.id] || pathOrigin[unit.id] || unit;
                const startedInBadGoing = isUnitInBadGoing(originUnit, terrain);
                if (startedInBadGoing && !isUnitInBadGoing(unit, terrain)) {
                    setInvalid(invalidIds, reasonById, labelSets, unit.id, 'Lurkers may not leave bad going.');
                } else if (!startedInBadGoing && !geometry.sameFootprint(originUnit, unit)) {
                    const startDistance = distanceToNearestBadGoing(originUnit, terrain);
                    const endDistance = distanceToNearestBadGoing(unit, terrain);
                    if (!(endDistance < startDistance - 0.5)) {
                        setInvalid(invalidIds, reasonById, labelSets, unit.id, 'Lurkers outside bad going must move toward the nearest forest or swamp.');
                    }
                }
            }
            const allowance = movementAllowanceForSeverity(unit, worstSeverityById.get(unit.id));
            const travels = travelById.get(unit.id);
            const maxCornerTravel = Math.max(...travels);
            if (maxCornerTravel > allowance + 0.5) {
                setInvalid(invalidIds, reasonById, labelSets, unit.id, 'A corner moved farther than the terrain-limited allowance.');
                const originCorners = geometry.getUnitCorners(validationOrigin[unit.id]);
                const currentCorners = geometry.getUnitCorners(unit);
                CORNER_TRAVEL_NAMES.forEach((cornerName, index) => {
                    if (travels[index] > allowance + 0.5) {
                        cornerViolations.push({
                            unitId: unit.id,
                            corner: cornerName,
                            from: originCorners[cornerName],
                            to: currentCorners[cornerName]
                        });
                    }
                });
            }
        });

        applyZoneOfControl(selectedUnits, units, pathOrigin, stationaryIds, engagedFlyerIds, invalidIds, reasonById, labelSets);
        applyFlankContact(selectedUnits, units, stationaryIds, engagedFlyerIds, invalidIds, reasonById, labelSets);
        const labelsById = new Map();
        labelSets.forEach((labels, unitId) => {
            labelsById.set(unitId, orderedMoveLabels(labels));
        });

        return { invalidIds, reasonById, labelsById, cornerViolations };
    }


    function buildSampleMap(selectedUnits, originSnapshot, t, stationaryIds) {
        const samples = new Map();
        selectedUnits.forEach((unit) => {
            if (stationaryIds && stationaryIds.has(unit.id)) {
                samples.set(unit.id, originSnapshot[unit.id]);
                return;
            }
            samples.set(unit.id, geometry.interpolateUnitPose(originSnapshot[unit.id], unit, t));
        });
        return samples;
    }


    function setInvalid(invalidIds, reasonById, labelsById, unitId, reason) {
        addMoveLabel(labelsById, unitId, labelForReason(reason));
        if (!invalidIds.has(unitId)) {
            invalidIds.add(unitId);
            reasonById.set(unitId, reason);
        }
    }


    function illegalMoveLabels(draft, unitId) {
        if (!draft || !unitId) {
            return [];
        }
        const stored = draft.labelsById && draft.labelsById.get(unitId);
        if (stored && stored.length > 0) {
            return stored;
        }
        if (draft.invalidIds && draft.invalidIds.has(unitId)) {
            const label = labelForReason(draft.reasonById && draft.reasonById.get(unitId));
            return label ? [label] : [];
        }
        return [];
    }


    function describeSelection(analysis, units, draft) {
        if (units.length === 0) {
            return 'No units selected.';
        }
        const typeLabel = units.length === 1
            ? units[0].type
            : analysis.type === 'invalid'
                ? analysis.reason
                : analysis.type;
        if (draft && draft.invalidIds.size > 0) {
            const reasons = Array.from(draft.reasonById.values()).filter(Boolean);
            return `${units.length} selected, ${typeLabel}. Illegal: ${reasons[0]}`;
        }
        return `${units.length} selected, ${typeLabel}.`;
    }


    return {
        analyzeSelection,
        validateDraftState,
        describeSelection,
        illegalMoveLabels
    };
}));
