(function (root, factory) {
    if (typeof module !== 'undefined' && module.exports) {
        module.exports = factory(
            require('../data.js'),
            require('../geometry.js'),
            require('./core.js'),
            require('./terrain.js')
        );
        return;
    }
    root.HordesRulesFormUp = factory(root.HordesData, root.HordesGeometry, root.HordesRulesCore, root.HordesRulesTerrain);
}(typeof globalThis !== 'undefined' ? globalThis : this, function (data, geometry, core, terrain) {
    const {
        normalizePlayerId,
        getPlayerId,
        getSideByName,
        sharesFormationContact,
        isStationaryUnit
    } = core;

    const {
        TERRAIN_SEVERITY,
        sampleUnitTerrain,
        severityFromTerrain
    } = terrain;

    const formUpReach = data.FORM_UP_DISTANCE + 0.5;
    const contactGap = data.COLLISION_EPSILON + 0.05;

    function resolveAutomaticFormUp(units, activePlayerId, terrain) {
        const normalizedActivePlayerId = normalizePlayerId(activePlayerId);
        const mutableUnits = units.map((unit) => ({ ...unit }));
        const activeUnits = mutableUnits.filter((unit) => getPlayerId(unit) === normalizedActivePlayerId && !isStationaryUnit(unit));
        const groups = buildFormationGroups(activeUnits);
        const movedUnitIds = [];

        groups.forEach((groupIds) => {
            const groupUnits = groupIds
                .map((unitId) => mutableUnits.find((unit) => unit.id === unitId))
                .filter(Boolean);
            const best = findBestFormUpCandidate(groupUnits, mutableUnits, normalizedActivePlayerId, terrain);
            if (!best) {
                return;
            }
            best.units.forEach((candidateUnit) => {
                const unit = mutableUnits.find((entry) => entry.id === candidateUnit.id);
                Object.assign(unit, candidateUnit);
            });
            best.unitIds.forEach((unitId) => {
                if (!movedUnitIds.includes(unitId)) {
                    movedUnitIds.push(unitId);
                }
            });
        });

        return {
            units: mutableUnits,
            movedUnitIds
        };
    }


    function buildFormationGroups(units) {
        const visited = new Set();
        const groups = [];

        units.forEach((unit) => {
            if (visited.has(unit.id)) {
                return;
            }
            const stack = [unit];
            const groupIds = [];
            visited.add(unit.id);

            while (stack.length > 0) {
                const current = stack.pop();
                groupIds.push(current.id);
                units.forEach((other) => {
                    if (visited.has(other.id) || other.id === current.id) {
                        return;
                    }
                    if (!sharesFormationContact(current, other)) {
                        return;
                    }
                    visited.add(other.id);
                    stack.push(other);
                });
            }

            groups.push(groupIds);
        });

        return groups;
    }


    function isBehindEnemyFrontLine(unit, enemyUnit) {
        const enemyForward = geometry.getForwardVector(enemyUnit.rotation);
        const enemyCorners = geometry.getUnitCorners(enemyUnit);
        const enemyFrontProjection = Math.max(
            geometry.dot(enemyCorners.frontLeft, enemyForward),
            geometry.dot(enemyCorners.frontRight, enemyForward)
        );
        const friendlyCorners = geometry.getUnitCorners(unit);
        return [friendlyCorners.frontLeft, friendlyCorners.frontRight]
            .every((corner) => geometry.dot(corner, enemyForward) <= enemyFrontProjection + data.FORM_UP_SIDE_APPROACH_TOLERANCE);
    }


    function alreadyFacingEnemyFront(unit, enemyUnit) {
        return areOpposingLines(unit.rotation, enemyUnit.rotation)
            && frontReach(unit, enemyUnit) <= contactGap;
    }


    function getFormUpOrientationOptions(unit, enemyUnit) {
        const options = [{
            kind: 'front',
            targetRotation: geometry.normalizeAngle(enemyUnit.rotation + Math.PI)
        }];

        if (isBehindEnemyFrontLine(unit, enemyUnit) && !alreadyFacingEnemyFront(unit, enemyUnit)) {
            options.push({
                kind: 'left',
                targetRotation: geometry.normalizeAngle(enemyUnit.rotation + (Math.PI / 2))
            });
            options.push({
                kind: 'right',
                targetRotation: geometry.normalizeAngle(enemyUnit.rotation - (Math.PI / 2))
            });
        }

        return options;
    }


    function getPreferredFormUpApproach(unit, enemyUnit) {
        const unitCenter = geometry.getUnitCenter(unit);
        const enemyCenter = geometry.getUnitCenter(enemyUnit);
        const offset = geometry.subtract(unitCenter, enemyCenter);
        const forwardOffset = geometry.dot(offset, geometry.getForwardVector(enemyUnit.rotation));
        const rightOffset = geometry.dot(offset, geometry.getRightVector(enemyUnit.rotation));

        if (Math.abs(rightOffset) > Math.abs(forwardOffset) + 1e-9) {
            return rightOffset >= 0 ? 'right' : 'left';
        }

        return 'front';
    }


    function getLineAngleDelta(leftRotation, rightRotation) {
        const delta = Math.abs(geometry.normalizeAngle(leftRotation - rightRotation));
        return Math.min(delta, Math.abs(Math.PI - delta));
    }


    function areOpposingLines(leftRotation, rightRotation) {
        const delta = Math.abs(geometry.normalizeAngle(leftRotation - rightRotation));
        return Math.abs(delta - Math.PI) <= data.FORM_UP_SPLIT_ANGLE;
    }


    function shouldUseSplitFormUp(groupRotation, enemyRotation) {
        return getLineAngleDelta(groupRotation, enemyRotation) > data.FORM_UP_SPLIT_ANGLE
            || areOpposingLines(groupRotation, enemyRotation);
    }


    function translateUnits(units, delta) {
        return units.map((unit) => ({
            ...unit,
            x: unit.x + delta.x,
            y: unit.y + delta.y
        }));
    }


    function isUnitLegalAtPosition(unit, blockers, terrainState) {
        if (severityFromTerrain(sampleUnitTerrain(unit, terrainState)) === TERRAIN_SEVERITY.impassable) {
            return false;
        }
        return blockers.every((otherUnit) => !geometry.unitsOverlap(unit, otherUnit));
    }


    function isLegalFormUpPosition(groupUnits, otherUnits, terrainState) {
        for (let index = 0; index < groupUnits.length; index += 1) {
            for (let inner = index + 1; inner < groupUnits.length; inner += 1) {
                if (geometry.unitsOverlap(groupUnits[index], groupUnits[inner])) {
                    return false;
                }
            }
            if (!isUnitLegalAtPosition(groupUnits[index], otherUnits, terrainState)) {
                return false;
            }
        }
        return true;
    }


    function closestPointOnSegment(point, start, end) {
        const dx = end.x - start.x;
        const dy = end.y - start.y;
        const lengthSq = (dx * dx) + (dy * dy);
        let t = 0;
        if (lengthSq > 1e-9) {
            t = (((point.x - start.x) * dx) + ((point.y - start.y) * dy)) / lengthSq;
            t = Math.max(0, Math.min(1, t));
        }
        const closest = { x: start.x + (dx * t), y: start.y + (dy * t) };
        return { point: closest, distance: geometry.distance(point, closest) };
    }


    function closestPointOnPolygon(point, polygon) {
        let bestPoint = polygon[0];
        let bestDistance = Infinity;
        for (let index = 0; index < polygon.length; index += 1) {
            const closest = closestPointOnSegment(point, polygon[index], polygon[(index + 1) % polygon.length]);
            if (closest.distance < bestDistance) {
                bestDistance = closest.distance;
                bestPoint = closest.point;
            }
        }
        return { point: bestPoint, distance: bestDistance };
    }


    function pointToPolygon(point, polygon) {
        if (geometry.pointInPolygon(point, polygon)) {
            return 0;
        }
        return closestPointOnPolygon(point, polygon).distance;
    }


    function frontReach(unit, enemy) {
        const polygon = geometry.getUnitFootprintPoints(enemy);
        const corners = geometry.getUnitCorners(unit);
        return Math.min(
            pointToPolygon(corners.frontLeft, polygon),
            pointToPolygon(corners.frontRight, polygon)
        );
    }


    function enemyIsInReach(group, enemy, reach) {
        return group.some((unit) => geometry.unitsOverlap(unit, enemy) || frontReach(unit, enemy) <= reach);
    }


    function countTouching(units, enemies) {
        return units.filter((unit) => enemies.some((enemy) => geometry.unitsMinDistance(unit, enemy) <= contactGap)).length;
    }


    function changedIds(before, after) {
        const ids = [];
        before.forEach((unit, index) => {
            if (!geometry.sameFootprint(unit, after[index])) {
                ids.push(unit.id);
            }
        });
        return ids;
    }


    function rotateGroupAroundPoint(units, pivot, delta) {
        return units.map((unit) => {
            const center = geometry.getUnitCenter(unit);
            const rotatedCenter = geometry.rotatePoint(center, pivot, delta);
            return geometry.buildUnitFromCenter(unit, rotatedCenter, geometry.normalizeAngle(unit.rotation + delta));
        });
    }


    function formUpTurnAllowed(currentRotation, targetRotation) {
        return Math.abs(geometry.normalizeAngle(targetRotation - currentRotation)) <= data.FORM_UP_MAX_TURN;
    }


    function placeGroup(units, pivotUnit, pivot, targetRotation, targetPoint) {
        const delta = geometry.normalizeAngle(targetRotation - pivotUnit.rotation);
        const rotated = rotateGroupAroundPoint(units, pivot, delta);
        return translateUnits(rotated, geometry.subtract(targetPoint, pivot));
    }


    function slideLimit(units) {
        const reach = Math.max(...units.map((unit) => Math.hypot(unit.width, unit.depth)));
        return data.FORM_UP_DISTANCE + reach;
    }


    function slideToContact(units, enemy, blockers, terrainState, forward, maxSlide) {
        const poseAt = (distance) => translateUnits(units, { x: forward.x * distance, y: forward.y * distance });
        const legal = (distance) => isLegalFormUpPosition(poseAt(distance), blockers.concat([enemy]), terrainState);
        let bestDistance = null;
        const low = legal(0) ? 0 : -maxSlide;
        let high = legal(0) ? maxSlide : 0;
        let cursor = low;
        for (let iteration = 0; iteration < 24; iteration += 1) {
            const mid = (cursor + high) / 2;
            if (legal(mid)) {
                bestDistance = mid;
                cursor = mid;
            } else {
                high = mid;
            }
        }
        if (bestDistance === null) {
            return null;
        }
        const posed = poseAt(bestDistance);
        const gap = Math.min(...posed.map((unit) => geometry.unitsMinDistance(unit, enemy)));
        if (gap > contactGap) {
            return null;
        }
        return { units: posed, slide: bestDistance };
    }


    function escapeSlide(group, pivotUnit, enemy, option, blockers, terrainState) {
        const corners = geometry.getUnitCorners(pivotUnit);
        const edge = getSideByName(enemy, option.kind);
        const frontCorners = [corners.frontLeft, corners.frontRight];
        const pivot = frontCorners.reduce((best, corner) => {
            const closest = closestPointOnSegment(corner, edge.start, edge.end);
            return !best || closest.distance < best.distance ? { corner, distance: closest.distance } : best;
        }, null);
        const delta = geometry.normalizeAngle(option.targetRotation - pivotUnit.rotation);
        const oriented = rotateGroupAroundPoint(group, pivot.corner, delta);
        const forward = geometry.getForwardVector(option.targetRotation);
        const slid = slideToContact(oriented, enemy, blockers, terrainState, forward, slideLimit(group));
        if (!slid) {
            return null;
        }
        return {
            units: slid.units,
            trigger: pivot.distance,
            translation: Math.abs(slid.slide)
        };
    }


    function poseOnEdge(group, pivotUnit, enemy, option, blockers, terrainState, reach) {
        const edge = getSideByName(enemy, option.kind);
        if (!edge || !formUpTurnAllowed(pivotUnit.rotation, option.targetRotation)) {
            return null;
        }
        const corners = geometry.getUnitCorners(pivotUnit);
        const sideFrontCorner = option.kind === 'right' ? edge.start : option.kind === 'left' ? edge.end : null;
        const targets = sideFrontCorner ? [sideFrontCorner] : [edge.start, edge.end];
        let best = null;
        const sideSnap = option.kind !== 'front';
        [corners.frontLeft, corners.frontRight].forEach((corner) => {
            const closest = closestPointOnSegment(corner, edge.start, edge.end);
            targets.forEach((targetPoint) => {
                const snapDistance = geometry.distance(corner, targetPoint);
                const inReach = sideSnap ? snapDistance <= reach : closest.distance <= reach;
                if (!inReach) {
                    return;
                }
                const units = placeGroup(group, pivotUnit, corner, option.targetRotation, targetPoint);
                if (!isLegalFormUpPosition(units, blockers.concat([enemy]), terrainState)) {
                    return;
                }
                if (countTouching(units, [enemy]) === 0) {
                    return;
                }
                if (!best
                    || snapDistance < best.translation - data.COLLISION_EPSILON
                    || (Math.abs(snapDistance - best.translation) <= data.COLLISION_EPSILON
                        && closest.distance < best.trigger - data.COLLISION_EPSILON)) {
                    best = {
                        units,
                        trigger: sideSnap ? snapDistance : closest.distance,
                        translation: snapDistance
                    };
                }
            });
        });
        if (best) {
            return best;
        }
        const overlapping = group.some((unit) => geometry.unitsOverlap(unit, enemy));
        if (!overlapping && reach !== Infinity) {
            return null;
        }
        return escapeSlide(group, pivotUnit, enemy, option, blockers, terrainState);
    }


    function poseToCandidate(group, pose, foes, extras) {
        if (!pose) {
            return null;
        }
        const unitIds = changedIds(group, pose.units);
        if (unitIds.length === 0) {
            return null;
        }
        const contactCount = countTouching(pose.units, foes);
        if (contactCount === 0) {
            return null;
        }
        return {
            approachPenalty: extras.approachPenalty,
            contactCount,
            keepsFormation: extras.keepsFormation,
            triggerDistance: pose.trigger,
            translationDistance: maxCenterTravel(group, pose.units),
            unitIds,
            units: pose.units
        };
    }


    function maxCenterTravel(before, after) {
        return Math.max(...before.map((unit, index) => geometry.distance(
            geometry.getUnitCenter(unit),
            geometry.getUnitCenter(after[index])
        )));
    }


    function getRankNeighbors(unit, groupUnits) {
        return groupUnits.filter((other) => other.id !== unit.id && sharesFormationContact(unit, other));
    }


    function isDressedWithRankNeighbor(unit, groupUnits) {
        const neighbors = getRankNeighbors(unit, groupUnits);
        if (neighbors.length === 0) {
            return false;
        }
        const unitCorners = geometry.getUnitCorners(unit);
        let best = Number.POSITIVE_INFINITY;
        neighbors.forEach((neighbor) => {
            const neighborCorners = geometry.getUnitCorners(neighbor);
            [
                [unitCorners.frontRight, neighborCorners.frontLeft],
                [unitCorners.frontLeft, neighborCorners.frontRight]
            ].forEach(([left, right]) => {
                best = Math.min(best, geometry.distance(left, right));
            });
        });
        return best <= data.FORMATION_GAP_TOLERANCE;
    }


    function frontCornerTravel(before, after) {
        return geometry.distance(before, after);
    }


    function dressedTravelAllowed(group, unit, posedUnit, trigger) {
        if (!isDressedWithRankNeighbor(unit, group)) {
            return true;
        }
        if (frontCornerTravel(unit, posedUnit) <= data.FORM_UP_DISTANCE + 0.5) {
            return true;
        }
        return trigger > data.COLLISION_EPSILON;
    }


    function withinDressedTravel(group, posedUnits, trigger) {
        return group.every((unit, index) => dressedTravelAllowed(group, unit, posedUnits[index], trigger));
    }


    function isBetter(next, current) {
        if (!current) {
            return true;
        }
        if (next.contactCount !== current.contactCount) {
            return next.contactCount > current.contactCount;
        }
        if (next.keepsFormation !== current.keepsFormation) {
            return next.keepsFormation;
        }
        if (next.approachPenalty !== current.approachPenalty) {
            return next.approachPenalty < current.approachPenalty;
        }
        if (Math.abs(next.translationDistance - current.translationDistance) > data.COLLISION_EPSILON) {
            return next.translationDistance < current.translationDistance;
        }
        return next.triggerDistance < current.triggerDistance - data.COLLISION_EPSILON;
    }


    function chooseBest(candidates) {
        return candidates.reduce((best, candidate) => (candidate && isBetter(candidate, best) ? candidate : best), null);
    }


    function groupCenter(units) {
        const centers = units.map((unit) => geometry.getUnitCenter(unit));
        return {
            x: centers.reduce((sum, center) => sum + center.x, 0) / centers.length,
            y: centers.reduce((sum, center) => sum + center.y, 0) / centers.length
        };
    }


    function outlineFacingRotation(from, enemy) {
        const closest = closestPointOnPolygon(from, geometry.getUnitFootprintPoints(enemy)).point;
        return Math.atan2(closest.x - from.x, -(closest.y - from.y));
    }


    function findOutlineGroupFormUp(groupUnits, enemy, blockers, terrainState) {
        let triggerDistance = Infinity;
        let triggerUnit = null;
        groupUnits.forEach((unit) => {
            const distance = frontReach(unit, enemy);
            if (distance < triggerDistance) {
                triggerDistance = distance;
                triggerUnit = unit;
            }
        });
        if (!triggerUnit || triggerDistance > formUpReach) {
            return null;
        }
        const targetRotation = outlineFacingRotation(groupCenter(groupUnits), enemy);
        const oriented = geometry.rotateUnitsAroundCenter(groupUnits, targetRotation);
        const forward = geometry.getForwardVector(targetRotation);
        const slid = slideToContact(oriented, enemy, blockers, terrainState, forward, slideLimit(groupUnits));
        if (!slid) {
            return null;
        }
        const movedIds = changedIds(groupUnits, slid.units);
        const contactCount = countTouching(slid.units, [enemy]);
        if (movedIds.length === 0 || contactCount === 0) {
            return null;
        }
        const formedTrigger = slid.units.find((unit) => unit.id === triggerUnit.id);
        return {
            approachPenalty: 0,
            contactCount,
            keepsFormation: true,
            triggerDistance,
            translationDistance: geometry.distance(geometry.getUnitCenter(triggerUnit), geometry.getUnitCenter(formedTrigger)),
            unitIds: movedIds,
            units: slid.units
        };
    }


    function rigidCandidates(group, enemy, foes, blockers, terrainState) {
        const candidates = [];
        group.forEach((pivotUnit) => {
            const preferred = getPreferredFormUpApproach(pivotUnit, enemy);
            getFormUpOrientationOptions(pivotUnit, enemy).forEach((option) => {
                const pose = poseOnEdge(group, pivotUnit, enemy, option, blockers, terrainState, formUpReach);
                if (!pose || !withinDressedTravel(group, pose.units, pose.trigger)) {
                    return;
                }
                const candidate = poseToCandidate(group, pose, foes, {
                    approachPenalty: option.kind === preferred ? 0 : 1,
                    keepsFormation: true
                });
                if (candidate) {
                    candidates.push(candidate);
                }
            });
        });
        return candidates;
    }


    function finishPartialGroup(group, placed, blockers, terrainState) {
        const resolvedById = new Map();
        group.forEach((unit) => {
            if (placed.has(unit.id)) {
                resolvedById.set(unit.id, placed.get(unit.id));
            }
        });
        let failed = false;
        group.forEach((unit) => {
            if (resolvedById.has(unit.id) || failed) {
                return;
            }
            const shifted = findMinimalOrthogonalShift(unit, blockers.concat(Array.from(resolvedById.values())), terrainState);
            if (!shifted) {
                failed = true;
                return;
            }
            resolvedById.set(unit.id, shifted);
        });
        if (failed || resolvedById.size !== group.length) {
            return null;
        }
        const units = group.map((unit) => resolvedById.get(unit.id));
        if (!isLegalFormUpPosition(units, blockers, terrainState)) {
            return null;
        }
        return units;
    }


    function splitCandidate(group, enemy, foes, blockers, terrainState, option) {
        const placed = new Map();
        const stats = [];
        group.forEach((unit) => {
            const pose = poseOnEdge(
                [unit],
                unit,
                enemy,
                option,
                blockers.concat(Array.from(placed.values())),
                terrainState,
                formUpReach
            );
            if (!pose || changedIds([unit], pose.units).length === 0) {
                return;
            }
            placed.set(unit.id, pose.units[0]);
            stats.push(pose);
        });
        if (placed.size === 0) {
            return null;
        }
        const units = finishPartialGroup(group, placed, blockers, terrainState);
        if (!units) {
            return null;
        }
        const reference = group.find((unit) => placed.has(unit.id));
        const preferred = getPreferredFormUpApproach(reference, enemy);
        return poseToCandidate(group, {
            units,
            trigger: Math.min(...stats.map((pose) => pose.trigger)),
            translation: Math.max(...stats.map((pose) => pose.translation))
        }, foes, {
            approachPenalty: option.kind === preferred ? 0 : 1,
            keepsFormation: false
        });
    }


    function splitCandidates(group, enemy, foes, blockers, terrainState) {
        const options = new Map();
        group.forEach((unit) => {
            getFormUpOrientationOptions(unit, enemy).forEach((option) => {
                options.set(option.kind, option);
            });
        });
        const candidates = [];
        options.forEach((option) => {
            const candidate = splitCandidate(group, enemy, foes, blockers, terrainState, option);
            if (candidate) {
                candidates.push(candidate);
            }
        });
        return candidates;
    }


    function perUnitOpposing(group, foes, blockers, terrainState) {
        const opposing = foes.filter((enemy) => (
            !geometry.hasOutline(enemy) && areOpposingLines(group[0].rotation, enemy.rotation)
        ));
        if (opposing.length === 0) {
            return null;
        }
        const placed = new Map();
        const stats = [];
        group.forEach((unit) => {
            let best = null;
            opposing.forEach((enemy) => {
                if (!enemyIsInReach([unit], enemy, formUpReach)) {
                    return;
                }
                const preferred = getPreferredFormUpApproach(unit, enemy);
                getFormUpOrientationOptions(unit, enemy).forEach((option) => {
                    const pose = poseOnEdge(
                        [unit],
                        unit,
                        enemy,
                        option,
                        blockers.concat(Array.from(placed.values())),
                        terrainState,
                        formUpReach
                    );
                    if (!pose || changedIds([unit], pose.units).length === 0) {
                        return;
                    }
                    if (!dressedTravelAllowed(group, unit, pose.units[0], pose.trigger)) {
                        return;
                    }
                    const approachPenalty = option.kind === preferred ? 0 : 1;
                    if (!best
                        || approachPenalty < best.approachPenalty
                        || (approachPenalty === best.approachPenalty && pose.translation < best.pose.translation - data.COLLISION_EPSILON)) {
                        best = { approachPenalty, pose };
                    }
                });
            });
            if (best) {
                placed.set(unit.id, best.pose.units[0]);
                stats.push(best.pose);
            }
        });
        if (placed.size === 0) {
            return null;
        }
        const units = finishPartialGroup(group, placed, blockers, terrainState);
        if (!units) {
            return null;
        }
        return poseToCandidate(group, {
            units,
            trigger: Math.min(...stats.map((pose) => pose.trigger)),
            translation: Math.max(...stats.map((pose) => pose.translation))
        }, foes, {
            approachPenalty: 0,
            keepsFormation: false
        });
    }


    function findBestFormUpCandidate(groupUnits, allUnits, activePlayerId, terrainState) {
        if (groupUnits.length === 0) {
            return null;
        }
        const enemyUnits = allUnits.filter((unit) => getPlayerId(unit) !== activePlayerId);
        const otherUnits = allUnits.filter((unit) => !groupUnits.some((groupUnit) => groupUnit.id === unit.id));
        const candidates = [];

        enemyUnits.forEach((enemy) => {
            if (geometry.hasOutline(enemy)) {
                const outline = findOutlineGroupFormUp(groupUnits, enemy, otherUnits, terrainState);
                if (outline) {
                    candidates.push(outline);
                }
                return;
            }
            if (!enemyIsInReach(groupUnits, enemy, formUpReach)) {
                return;
            }
            const angled = shouldUseSplitFormUp(groupUnits[0].rotation, enemy.rotation)
                && !areOpposingLines(groupUnits[0].rotation, enemy.rotation);
            const next = angled
                ? splitCandidates(groupUnits, enemy, enemyUnits, otherUnits, terrainState)
                : rigidCandidates(groupUnits, enemy, enemyUnits, otherUnits, terrainState);
            next.forEach((candidate) => candidates.push(candidate));
        });

        const perUnit = perUnitOpposing(groupUnits, enemyUnits, otherUnits, terrainState);
        if (perUnit) {
            candidates.push(perUnit);
        }
        return chooseBest(candidates);
    }


    function snapCollidingUnit(unit, enemy, option, blockers, terrainState) {
        if (geometry.hasOutline(enemy)) {
            const oriented = geometry.rotateUnitsAroundCenter([unit], outlineFacingRotation(geometry.getUnitCenter(unit), enemy));
            const forward = geometry.getForwardVector(oriented[0].rotation);
            const slid = slideToContact(oriented, enemy, blockers, terrainState, forward, slideLimit([unit]));
            if (!slid) {
                return null;
            }
            return {
                triggerDistance: frontReach(unit, enemy),
                translationDistance: geometry.distance(geometry.getUnitCenter(unit), geometry.getUnitCenter(slid.units[0])),
                unit: slid.units[0]
            };
        }
        const currentCorners = geometry.getUnitCorners(unit);
        const currentFront = [currentCorners.frontLeft, currentCorners.frontRight];
        const oriented = geometry.rotateUnitsAroundCenter([unit], option.targetRotation)[0];
        const orientedCorners = geometry.getUnitCorners(oriented);
        const orientedFront = [orientedCorners.frontLeft, orientedCorners.frontRight];
        const edge = getSideByName(enemy, option.kind);
        const targets = option.kind === 'front'
            ? geometry.cornersToPoints(geometry.getUnitCorners(enemy))
            : [edge.start, edge.end];
        let best = null;
        orientedFront.forEach((orientedPoint, index) => {
            targets.forEach((targetPoint) => {
                const triggerDistance = geometry.distance(currentFront[index], targetPoint);
                if (triggerDistance > formUpReach) {
                    return;
                }
                const shifted = {
                    ...oriented,
                    x: oriented.x + (targetPoint.x - orientedPoint.x),
                    y: oriented.y + (targetPoint.y - orientedPoint.y)
                };
                if (!isUnitLegalAtPosition(shifted, blockers, terrainState)) {
                    return;
                }
                const translationDistance = geometry.distance(orientedPoint, targetPoint);
                if (!best
                    || triggerDistance < best.triggerDistance - data.COLLISION_EPSILON
                    || (Math.abs(triggerDistance - best.triggerDistance) <= data.COLLISION_EPSILON
                        && translationDistance < best.translationDistance - data.COLLISION_EPSILON)) {
                    best = { unit: shifted, triggerDistance, translationDistance };
                }
            });
        });
        return best;
    }


    function findBestProjectedSingleUnitFormUpCandidate(unit, enemyUnits, blockers, terrainState) {
        let best = null;
        enemyUnits.forEach((enemyUnit) => {
            if (getLineAngleDelta(unit.rotation, enemyUnit.rotation) <= data.FORM_UP_SPLIT_ANGLE) {
                return;
            }
            if (!geometry.unitsOverlap(unit, enemyUnit)) {
                return;
            }
            const preferred = getPreferredFormUpApproach(unit, enemyUnit);
            getFormUpOrientationOptions(unit, enemyUnit).forEach((option) => {
                const pose = snapCollidingUnit(unit, enemyUnit, option, blockers, terrainState);
                if (!pose) {
                    return;
                }
                const approachPenalty = option.kind === preferred ? 0 : 1;
                if (!best
                    || approachPenalty < best.approachPenalty
                    || (approachPenalty === best.approachPenalty && (
                        pose.translationDistance < best.translationDistance - data.COLLISION_EPSILON
                        || (Math.abs(pose.translationDistance - best.translationDistance) <= data.COLLISION_EPSILON
                            && pose.triggerDistance < best.triggerDistance - data.COLLISION_EPSILON)
                    ))) {
                    best = {
                        approachPenalty,
                        triggerDistance: pose.triggerDistance,
                        translationDistance: pose.translationDistance,
                        unit: pose.unit
                    };
                }
            });
        });
        return best;
    }


    function getEligibleProjectedCollisionEnemies(unit, enemyUnits) {
        return enemyUnits.filter((enemyUnit) => (
            getLineAngleDelta(unit.rotation, enemyUnit.rotation) > data.FORM_UP_SPLIT_ANGLE
            && geometry.unitsOverlap(unit, enemyUnit)
        ));
    }


    function findProjectedCollisionPose(originUnit, projectedUnit, enemyUnits) {
        let previousT = 0;
        let collisionT = null;

        for (let step = 1; step <= data.PATH_SAMPLES; step += 1) {
            const t = step / data.PATH_SAMPLES;
            const sample = geometry.interpolateUnitPose(originUnit, projectedUnit, t);
            if (getEligibleProjectedCollisionEnemies(sample, enemyUnits).length > 0) {
                collisionT = t;
                break;
            }
            previousT = t;
        }

        if (collisionT === null) {
            return null;
        }

        let low = previousT;
        let high = collisionT;
        for (let iteration = 0; iteration < 12; iteration += 1) {
            const mid = (low + high) / 2;
            const sample = geometry.interpolateUnitPose(originUnit, projectedUnit, mid);
            if (getEligibleProjectedCollisionEnemies(sample, enemyUnits).length > 0) {
                high = mid;
            } else {
                low = mid;
            }
        }

        const collisionUnit = geometry.interpolateUnitPose(originUnit, projectedUnit, high);
        return {
            t: high,
            unit: collisionUnit,
            enemyUnits: getEligibleProjectedCollisionEnemies(collisionUnit, enemyUnits)
        };
    }


    function resolveAngledRankMoveContact(originUnits, projectedUnits, allUnits, activePlayerId, terrainState) {
        if (!originUnits || !projectedUnits || projectedUnits.length === 0) {
            return null;
        }
        const normalizedActivePlayerId = normalizePlayerId(activePlayerId);
        const projectedIds = new Set(projectedUnits.map((unit) => unit.id));
        const otherUnits = allUnits.filter((unit) => !projectedIds.has(unit.id));
        const enemyUnits = otherUnits.filter((unit) => getPlayerId(unit) !== normalizedActivePlayerId);
        const originById = new Map(originUnits.map((unit) => [unit.id, unit]));
        const orderedIds = getRankOrderIds(originUnits, originUnits[0].rotation);
        const collisionInfos = projectedUnits
            .map((projectedUnit) => {
                const originUnit = originById.get(projectedUnit.id);
                if (!originUnit) {
                    return null;
                }
                const collision = findProjectedCollisionPose(originUnit, projectedUnit, enemyUnits);
                if (!collision) {
                    return null;
                }
                return {
                    projectedUnit,
                    collisionT: collision.t,
                    collisionUnit: collision.unit,
                    enemyUnits: collision.enemyUnits
                };
            })
            .filter(Boolean)
            .sort((left, right) => left.collisionT - right.collisionT);

        if (collisionInfos.length === 0) {
            return null;
        }

        const collidingIds = new Set(collisionInfos.map((entry) => entry.projectedUnit.id));
        const resolvedById = new Map(
            projectedUnits
                .filter((projectedUnit) => !collidingIds.has(projectedUnit.id))
                .map((projectedUnit) => [projectedUnit.id, projectedUnit])
        );
        const formedUnitIds = [];

        collisionInfos.forEach((entry) => {
            const blockers = otherUnits.concat(Array.from(resolvedById.values()));
            const candidate = findBestProjectedSingleUnitFormUpCandidate(entry.collisionUnit, entry.enemyUnits, blockers, terrainState);
            if (candidate) {
                resolvedById.set(entry.projectedUnit.id, candidate.unit);
                formedUnitIds.push(entry.projectedUnit.id);
                return;
            }
            resolvedById.set(entry.projectedUnit.id, entry.projectedUnit);
        });

        projectedUnits.forEach((projectedUnit) => {
            if (!resolvedById.has(projectedUnit.id)) {
                resolvedById.set(projectedUnit.id, projectedUnit);
            }
        });

        const formedIdSet = new Set(formedUnitIds);
        orderedIds.forEach((unitId, index) => {
            if (!formedIdSet.has(unitId)) {
                return;
            }
            applyRankPushChain(orderedIds, index - 1, -1, formedIdSet, resolvedById, otherUnits, terrainState);
            applyRankPushChain(orderedIds, index + 1, 1, formedIdSet, resolvedById, otherUnits, terrainState);
        });

        return {
            unitIds: formedUnitIds,
            units: projectedUnits.map((projectedUnit) => resolvedById.get(projectedUnit.id) || projectedUnit)
        };
    }


    function findMinimalOrthogonalShift(unit, blockers, terrainState) {
        if (isUnitLegalAtPosition(unit, blockers, terrainState)) {
            return unit;
        }
        const right = geometry.getRightVector(unit.rotation);
        let best = null;

        [-1, 1].forEach((direction) => {
            let low = 0;
            let high = 0.5;
            let candidate = {
                ...unit,
                x: unit.x + (right.x * high * direction),
                y: unit.y + (right.y * high * direction)
            };

            while (high <= 200 && !isUnitLegalAtPosition(candidate, blockers, terrainState)) {
                low = high;
                high *= 2;
                candidate = {
                    ...unit,
                    x: unit.x + (right.x * high * direction),
                    y: unit.y + (right.y * high * direction)
                };
            }

            if (high > 200 || !isUnitLegalAtPosition(candidate, blockers, terrainState)) {
                return;
            }

            for (let iteration = 0; iteration < 12; iteration += 1) {
                const mid = (low + high) / 2;
                const probe = {
                    ...unit,
                    x: unit.x + (right.x * mid * direction),
                    y: unit.y + (right.y * mid * direction)
                };
                if (isUnitLegalAtPosition(probe, blockers, terrainState)) {
                    high = mid;
                    candidate = probe;
                } else {
                    low = mid;
                }
            }

            const distance = Math.abs(high);
            if (!best || distance < best.distance) {
                best = { unit: candidate, distance };
            }
        });

        return best ? best.unit : null;
    }


    function findDirectedOrthogonalShift(unit, blockers, terrainState, directionSign) {
        if (isUnitLegalAtPosition(unit, blockers, terrainState)) {
            return unit;
        }
        if (!directionSign) {
            return null;
        }
        const right = geometry.getRightVector(unit.rotation);
        let low = 0;
        let high = 0.5;
        let candidate = {
            ...unit,
            x: unit.x + (right.x * high * directionSign),
            y: unit.y + (right.y * high * directionSign)
        };

        while (high <= 200 && !isUnitLegalAtPosition(candidate, blockers, terrainState)) {
            low = high;
            high *= 2;
            candidate = {
                ...unit,
                x: unit.x + (right.x * high * directionSign),
                y: unit.y + (right.y * high * directionSign)
            };
        }

        if (high > 200 || !isUnitLegalAtPosition(candidate, blockers, terrainState)) {
            return null;
        }

        for (let iteration = 0; iteration < 12; iteration += 1) {
            const mid = (low + high) / 2;
            const probe = {
                ...unit,
                x: unit.x + (right.x * mid * directionSign),
                y: unit.y + (right.y * mid * directionSign)
            };
            if (isUnitLegalAtPosition(probe, blockers, terrainState)) {
                high = mid;
                candidate = probe;
            } else {
                low = mid;
            }
        }

        return candidate;
    }


    function getRankOrderIds(units, rotation) {
        const right = geometry.getRightVector(rotation);
        return [...units]
            .map((unit) => ({
                id: unit.id,
                projection: geometry.dot(geometry.getUnitCenter(unit), right)
            }))
            .sort((left, rightEntry) => left.projection - rightEntry.projection)
            .map((entry) => entry.id);
    }


    function applyRankPushChain(orderedIds, startIndex, direction, formedIdSet, resolvedById, otherUnits, terrainState) {
        const pushedIds = new Set();

        for (let index = startIndex; index >= 0 && index < orderedIds.length; index += direction) {
            const unitId = orderedIds[index];
            if (formedIdSet.has(unitId)) {
                break;
            }
            const unit = resolvedById.get(unitId);
            const shiftBlockers = otherUnits.concat(
                Array.from(resolvedById.entries())
                    .filter(([otherId]) => otherId !== unitId && (formedIdSet.has(otherId) || pushedIds.has(otherId)))
                    .map(([, otherUnit]) => otherUnit)
            );
            const shiftedUnit = findDirectedOrthogonalShift(unit, shiftBlockers, terrainState, direction);
            if (shiftedUnit) {
                resolvedById.set(unitId, shiftedUnit);
            }
            pushedIds.add(unitId);
        }
    }


    return {
        resolveAutomaticFormUp,
        resolveAngledRankMoveContact
    };
}));
