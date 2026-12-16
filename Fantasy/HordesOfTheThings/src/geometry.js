(function (root, factory) {
    if (typeof module !== 'undefined' && module.exports) {
        module.exports = factory(require('./data.js'));
        return;
    }
    root.HordesGeometry = factory(root.HordesData);
}(typeof globalThis !== 'undefined' ? globalThis : this, function (data) {
    function add(left, right) {
        return { x: left.x + right.x, y: left.y + right.y };
    }

    function subtract(left, right) {
        return { x: left.x - right.x, y: left.y - right.y };
    }

    function scaleVector(vector, scale) {
        return { x: vector.x * scale, y: vector.y * scale };
    }

    function dot(left, right) {
        return left.x * right.x + left.y * right.y;
    }

    function distance(left, right) {
        return Math.hypot(left.x - right.x, left.y - right.y);
    }

    function normalize(vector) {
        const magnitude = Math.hypot(vector.x, vector.y) || 1;
        return { x: vector.x / magnitude, y: vector.y / magnitude };
    }

    function clamp(value, min, max) {
        return Math.min(max, Math.max(min, value));
    }

    function lerp(start, end, t) {
        return start + (end - start) * t;
    }

    function lerpPoint(start, end, t) {
        return {
            x: lerp(start.x, end.x, t),
            y: lerp(start.y, end.y, t)
        };
    }

    function cross(left, right) {
        return (left.x * right.y) - (left.y * right.x);
    }

    function orientation(a, b, c) {
        const value = cross(subtract(b, a), subtract(c, a));
        if (Math.abs(value) <= 0.0001) {
            return 0;
        }
        return value > 0 ? 1 : -1;
    }

    function onSegment(a, point, b) {
        return point.x >= Math.min(a.x, b.x) - 0.0001
            && point.x <= Math.max(a.x, b.x) + 0.0001
            && point.y >= Math.min(a.y, b.y) - 0.0001
            && point.y <= Math.max(a.y, b.y) + 0.0001;
    }

    function segmentsIntersect(a1, a2, b1, b2) {
        const o1 = orientation(a1, a2, b1);
        const o2 = orientation(a1, a2, b2);
        const o3 = orientation(b1, b2, a1);
        const o4 = orientation(b1, b2, a2);
        if (o1 !== o2 && o3 !== o4) {
            return true;
        }
        if (o1 === 0 && onSegment(a1, b1, a2)) {
            return true;
        }
        if (o2 === 0 && onSegment(a1, b2, a2)) {
            return true;
        }
        if (o3 === 0 && onSegment(b1, a1, b2)) {
            return true;
        }
        if (o4 === 0 && onSegment(b1, a2, b2)) {
            return true;
        }
        return false;
    }

    function sharedSegmentLength(a1, a2, b1, b2) {
        if (orientation(a1, a2, b1) !== 0 || orientation(a1, a2, b2) !== 0) {
            return 0;
        }
        const axis = normalize(subtract(a2, a1));
        const aStart = dot(a1, axis);
        const aEnd = dot(a2, axis);
        const bStart = dot(b1, axis);
        const bEnd = dot(b2, axis);
        const overlapStart = Math.max(Math.min(aStart, aEnd), Math.min(bStart, bEnd));
        const overlapEnd = Math.min(Math.max(aStart, aEnd), Math.max(bStart, bEnd));
        return Math.max(0, overlapEnd - overlapStart);
    }

    function segmentIntersectsPolygon(start, end, polygon) {
        if (pointInPolygon(start, polygon) || pointInPolygon(end, polygon)) {
            return true;
        }
        const points = coercePolygonPoints(polygon);
        for (let index = 0; index < points.length; index += 1) {
            const next = points[(index + 1) % points.length];
            if (segmentsIntersect(start, end, points[index], next)) {
                return true;
            }
        }
        return false;
    }

    function normalizeAngle(angle) {
        let value = angle;
        while (value <= -Math.PI) {
            value += Math.PI * 2;
        }
        while (value > Math.PI) {
            value -= Math.PI * 2;
        }
        return value;
    }

    function lerpAngle(start, end, t) {
        const delta = normalizeAngle(end - start);
        return normalizeAngle(start + delta * t);
    }

    function midpoint(left, right) {
        return { x: (left.x + right.x) / 2, y: (left.y + right.y) / 2 };
    }

    function rotatePoint(point, pivot, angle) {
        const dx = point.x - pivot.x;
        const dy = point.y - pivot.y;
        const cos = Math.cos(angle);
        const sin = Math.sin(angle);
        return {
            x: pivot.x + (dx * cos) - (dy * sin),
            y: pivot.y + (dx * sin) + (dy * cos)
        };
    }

    function angleBetween(from, to) {
        return Math.atan2(to.y - from.y, to.x - from.x);
    }

    function getForwardVector(rotation) {
        return { x: Math.sin(rotation), y: -Math.cos(rotation) };
    }

    function getRightVector(rotation) {
        return { x: Math.cos(rotation), y: Math.sin(rotation) };
    }

    function getUnitCorners(unit) {
        const forward = getForwardVector(unit.rotation);
        const right = getRightVector(unit.rotation);
        const frontLeft = { x: unit.x, y: unit.y };
        const frontRight = add(frontLeft, scaleVector(right, unit.width));
        const backLeft = add(frontLeft, scaleVector(forward, -unit.depth));
        const backRight = add(frontRight, scaleVector(forward, -unit.depth));
        return { frontLeft, frontRight, backRight, backLeft };
    }

    function cornersToPoints(corners) {
        return [corners.frontLeft, corners.frontRight, corners.backRight, corners.backLeft];
    }

    function zoneOfControlPolygon(unit) {
        const size = data.ZONE_OF_CONTROL_SIZE;
        const forward = getForwardVector(unit.rotation);
        const right = getRightVector(unit.rotation);
        const corners = getUnitCorners(unit);
        const mid = midpoint(corners.frontLeft, corners.frontRight);
        const rearLeft = add(mid, scaleVector(right, -size / 2));
        const rearRight = add(mid, scaleVector(right, size / 2));
        return [
            rearLeft,
            rearRight,
            add(rearRight, scaleVector(forward, size)),
            add(rearLeft, scaleVector(forward, size))
        ];
    }


    function getUnitCenter(unit) {
        const corners = getUnitCorners(unit);
        return {
            x: (corners.frontLeft.x + corners.backRight.x) / 2,
            y: (corners.frontLeft.y + corners.backRight.y) / 2
        };
    }

    function hasOutline(unit) {
        return Array.isArray(unit?.outline) && unit.outline.length >= 3;
    }

    function getUnitFootprintPoints(unit) {
        if (!hasOutline(unit)) {
            return cornersToPoints(getUnitCorners(unit));
        }
        const forward = getForwardVector(unit.rotation || 0);
        const right = getRightVector(unit.rotation || 0);
        const origin = { x: unit.x, y: unit.y };
        return unit.outline.map((point) => add(
            add(origin, scaleVector(right, point.x)),
            scaleVector(forward, -point.y)
        ));
    }

    function coercePolygonPoints(polygon) {
        if (Array.isArray(polygon)) {
            return polygon;
        }
        return cornersToPoints(polygon);
    }

    function segmentDistance(a1, a2, b1, b2) {
        if (segmentsIntersect(a1, a2, b1, b2)) {
            return 0;
        }
        return Math.min(
            distancePointToSegment(a1, b1, b2),
            distancePointToSegment(a2, b1, b2),
            distancePointToSegment(b1, a1, a2),
            distancePointToSegment(b2, a1, a2)
        );
    }

    function pointPolygonDistance(point, points) {
        if (pointInPolygon(point, points)) {
            return 0;
        }
        let min = Infinity;
        for (let index = 0; index < points.length; index += 1) {
            min = Math.min(min, distancePointToSegment(point, points[index], points[(index + 1) % points.length]));
        }
        return min;
    }

    function segmentNearPolygon(start, end, points, epsilon) {
        if (pointInPolygon(start, points) || pointInPolygon(end, points)) {
            return true;
        }
        for (let index = 0; index < points.length; index += 1) {
            if (segmentDistance(start, end, points[index], points[(index + 1) % points.length]) <= epsilon) {
                return true;
            }
        }
        return false;
    }

    function classifyOutlineEdge(unit, worldPoint) {
        const center = getUnitCenter(unit);
        const delta = subtract(worldPoint, center);
        const forward = dot(delta, getForwardVector(unit.rotation || 0));
        const right = dot(delta, getRightVector(unit.rotation || 0));
        if (Math.abs(forward) >= Math.abs(right)) {
            return forward >= 0 ? 'front' : 'back';
        }
        return right >= 0 ? 'right' : 'left';
    }

    function segmentMeaningfullyNearPolygon(start, end, points, epsilon) {
        const length = Math.hypot(end.x - start.x, end.y - start.y);
        if (length <= epsilon) {
            return pointPolygonDistance(lerpPoint(start, end, 0.5), points) <= epsilon;
        }
        const inset = Math.min(1, length * 0.25);
        const usable = length - (inset * 2);
        const samples = Math.max(3, Math.ceil(usable / 4));
        for (let step = 0; step <= samples; step += 1) {
            const distance = inset + ((usable * step) / samples);
            const point = lerpPoint(start, end, distance / length);
            if (pointPolygonDistance(point, points) <= epsilon) {
                return true;
            }
        }
        return false;
    }

    function outlineEdgeName(unit, start, end) {
        const dx = end.x - start.x;
        const dy = end.y - start.y;
        const length = Math.hypot(dx, dy);
        if (length < 0.001) {
            return classifyOutlineEdge(unit, start);
        }
        let normalX = -dy / length;
        let normalY = dx / length;
        const midpoint = { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 };
        if (pointInPolygon({ x: midpoint.x + (normalX * 0.4), y: midpoint.y + (normalY * 0.4) }, getUnitFootprintPoints(unit))) {
            normalX = -normalX;
            normalY = -normalY;
        }
        const forward = getForwardVector(unit.rotation || 0);
        const right = getRightVector(unit.rotation || 0);
        const ahead = (normalX * forward.x) + (normalY * forward.y);
        const sideways = (normalX * right.x) + (normalY * right.y);
        if (Math.abs(ahead) >= Math.abs(sideways)) {
            return ahead >= 0 ? 'front' : 'back';
        }
        return sideways >= 0 ? 'right' : 'left';
    }

    function outlineIsRectangular(unit) {
        const points = unit?.outline;
        if (!Array.isArray(points) || points.length !== 4) {
            return false;
        }
        for (let index = 0; index < points.length; index += 1) {
            const start = points[index];
            const end = points[(index + 1) % points.length];
            if (Math.min(Math.abs(end.x - start.x), Math.abs(end.y - start.y)) > 1) {
                return false;
            }
        }
        return true;
    }

    function combatContactEpsilon(unit, other) {
        const curvedBase = [unit, other].some((candidate) => (
            candidate?.type === 'Base' && hasOutline(candidate) && !outlineIsRectangular(candidate)
        ));
        return curvedBase ? data.BASE_CONTACT_FUZZ : data.COLLISION_EPSILON;
    }

    function unitTouchEdges(unit, other) {
        const epsilon = combatContactEpsilon(unit, other);
        const otherPoints = getUnitFootprintPoints(other);
        const edges = new Set();
        if (!hasOutline(unit)) {
            const corners = getUnitCorners(unit);
            [
                ['front', corners.frontLeft, corners.frontRight],
                ['right', corners.frontRight, corners.backRight],
                ['back', corners.backRight, corners.backLeft],
                ['left', corners.backLeft, corners.frontLeft]
            ].forEach(([name, start, end]) => {
                if (segmentMeaningfullyNearPolygon(start, end, otherPoints, epsilon)) {
                    edges.add(name);
                }
            });
            return [...edges];
        }
        const points = getUnitFootprintPoints(unit);
        for (let index = 0; index < points.length; index += 1) {
            const start = points[index];
            const end = points[(index + 1) % points.length];
            if (segmentMeaningfullyNearPolygon(start, end, otherPoints, epsilon)) {
                edges.add(outlineEdgeName(unit, start, end));
            }
        }
        return [...edges];
    }

    function unitsOverlap(left, right) {
        return polygonsOverlap(getUnitFootprintPoints(left), getUnitFootprintPoints(right));
    }

    function unitsMinDistance(left, right) {
        return minDistanceBetweenPolygons(getUnitFootprintPoints(left), getUnitFootprintPoints(right));
    }

    function translateUnitOntoBoard(unit, boardSize) {
        const limit = boardSize || data.BOARD_SIZE;
        const points = getUnitFootprintPoints(unit);
        if (points.length === 0) {
            return unit;
        }
        let minX = Infinity;
        let maxX = -Infinity;
        let minY = Infinity;
        let maxY = -Infinity;
        points.forEach((point) => {
            minX = Math.min(minX, point.x);
            maxX = Math.max(maxX, point.x);
            minY = Math.min(minY, point.y);
            maxY = Math.max(maxY, point.y);
        });
        let dx = 0;
        let dy = 0;
        if (minX < 0) {
            dx = -minX;
        }
        if (maxX + dx > limit) {
            dx += limit - (maxX + dx);
        }
        if (minY < 0) {
            dy = -minY;
        }
        if (maxY + dy > limit) {
            dy += limit - (maxY + dy);
        }
        if (Math.abs(dx) < 0.001 && Math.abs(dy) < 0.001) {
            return unit;
        }
        return { ...unit, x: unit.x + dx, y: unit.y + dy };
    }

    function footprintInsideBoard(unit, boardSize) {
        const limit = boardSize || data.BOARD_SIZE;
        return getUnitFootprintPoints(unit).every((point) => (
            point.x >= -0.05
            && point.y >= -0.05
            && point.x <= limit + 0.05
            && point.y <= limit + 0.05
        ));
    }

    function defendedEdgeCenter() {
        return { x: data.BOARD_SIZE / 2, y: data.BOARD_SIZE };
    }

    function baseClearanceFromDefendedEdge(unit) {
        return pointPolygonDistance(defendedEdgeCenter(), getUnitFootprintPoints(unit));
    }

    function baseMeetsEdgeClearance(unit) {
        return baseClearanceFromDefendedEdge(unit) <= data.BASE_EDGE_CLEARANCE + 0.05;
    }

    function positionBaseOnHomeEdge(unit) {
        const fitted = translateUnitOntoBoard(unit);
        if (baseMeetsEdgeClearance(fitted)) {
            return fitted;
        }
        const direction = Math.sign((data.BOARD_SIZE / 2) - fitted.x) || -1;
        for (let step = 1; step <= data.BOARD_SIZE; step += 1) {
            const candidate = translateUnitOntoBoard({ ...fitted, x: fitted.x + (direction * step) });
            if (baseMeetsEdgeClearance(candidate) && footprintInsideBoard(candidate)) {
                return candidate;
            }
        }
        return fitted;
    }

    function buildUnitFromCenter(unit, center, rotation) {
        const right = getRightVector(rotation);
        const forward = getForwardVector(rotation);
        const frontLeft = add(add(center, scaleVector(right, -unit.width / 2)), scaleVector(forward, unit.depth / 2));
        return {
            ...unit,
            x: frontLeft.x,
            y: frontLeft.y,
            rotation
        };
    }

    function reverseUnitFacing(unit) {
        const corners = getUnitCorners(unit);
        return {
            ...unit,
            x: corners.backRight.x,
            y: corners.backRight.y,
            rotation: normalizeAngle(unit.rotation + Math.PI)
        };
    }

    function rotateUnitsAroundCenter(units, targetRotation) {
        if (units.length === 0) {
            return [];
        }
        const centers = units.map((unit) => getUnitCenter(unit));
        const formationCenter = {
            x: average(centers.map((center) => center.x)),
            y: average(centers.map((center) => center.y))
        };
        const rotationDelta = normalizeAngle(targetRotation - units[0].rotation);
        return units.map((unit) => {
            const unitCenter = getUnitCenter(unit);
            const rotatedCenter = rotatePoint(unitCenter, formationCenter, rotationDelta);
            return buildUnitFromCenter(unit, rotatedCenter, normalizeAngle(unit.rotation + rotationDelta));
        });
    }

    function pairTravelDistances(previousPair, currentPair) {
        const direct = [
            distance(previousPair[0], currentPair[0]),
            distance(previousPair[1], currentPair[1])
        ];
        const swapped = [
            distance(previousPair[0], currentPair[1]),
            distance(previousPair[1], currentPair[0])
        ];
        const directWorst = Math.max(...direct);
        const swappedWorst = Math.max(...swapped);
        return swappedWorst < directWorst ? swapped : direct;
    }

    function sameFootprint(leftUnit, rightUnit, epsilon) {
        const threshold = epsilon || 0.05;
        const leftPoints = cornersToPoints(getUnitCorners(leftUnit));
        const rightPoints = cornersToPoints(getUnitCorners(rightUnit));
        return leftPoints.every((leftPoint) => rightPoints.some((rightPoint) => distance(leftPoint, rightPoint) <= threshold))
            && rightPoints.every((rightPoint) => leftPoints.some((leftPoint) => distance(leftPoint, rightPoint) <= threshold));
    }

    function interpolateUnitPose(origin, current, t) {
        const originCenter = getUnitCenter(origin);
        const currentCenter = getUnitCenter(current);
        const center = {
            x: lerp(originCenter.x, currentCenter.x, t),
            y: lerp(originCenter.y, currentCenter.y, t)
        };
        const rotation = lerpAngle(origin.rotation, current.rotation, t);
        return buildUnitFromCenter(current, center, rotation);
    }

    function tracePolygon(ctx, corners) {
        ctx.moveTo(corners.frontLeft.x, corners.frontLeft.y);
        ctx.lineTo(corners.frontRight.x, corners.frontRight.y);
        ctx.lineTo(corners.backRight.x, corners.backRight.y);
        ctx.lineTo(corners.backLeft.x, corners.backLeft.y);
        ctx.closePath();
    }

    function tracePointPolygon(ctx, points) {
        if (!points || points.length === 0) {
            return;
        }
        ctx.moveTo(points[0].x, points[0].y);
        for (let index = 1; index < points.length; index += 1) {
            ctx.lineTo(points[index].x, points[index].y);
        }
        ctx.closePath();
    }

    function pointInPolygon(point, corners) {
        const polygon = coercePolygonPoints(corners);
        let inside = false;
        for (let index = 0, previous = polygon.length - 1; index < polygon.length; previous = index, index += 1) {
            const current = polygon[index];
            const prior = polygon[previous];
            const intersects = ((current.y > point.y) !== (prior.y > point.y))
                && (point.x < ((prior.x - current.x) * (point.y - current.y)) / ((prior.y - current.y) + Number.EPSILON) + current.x);
            if (intersects) {
                inside = !inside;
            }
        }
        return inside;
    }

    function polygonInsideRect(corners, rect) {
        return cornersToPoints(corners).every((point) => point.x >= rect.left && point.x <= rect.right && point.y >= rect.top && point.y <= rect.bottom);
    }

    function projectPolygon(points, axis) {
        const values = points.map((point) => dot(point, axis));
        return { min: Math.min(...values), max: Math.max(...values) };
    }

    function distancePointToSegment(point, start, end) {
        const edge = subtract(end, start);
        const lengthSq = edge.x * edge.x + edge.y * edge.y;
        if (lengthSq <= 1e-8) {
            return distance(point, start);
        }
        const t = clamp(dot(subtract(point, start), edge) / lengthSq, 0, 1);
        return distance(point, add(start, scaleVector(edge, t)));
    }

    function minDistanceBetweenPolygons(aCorners, bCorners) {
        if (polygonsOverlap(aCorners, bCorners)) {
            return 0;
        }
        const polygons = [coercePolygonPoints(aCorners), coercePolygonPoints(bCorners)];
        let min = Infinity;
        polygons.forEach((source, sourceIndex) => {
            const target = polygons[1 - sourceIndex];
            source.forEach((point) => {
                for (let index = 0; index < target.length; index += 1) {
                    min = Math.min(min, distancePointToSegment(point, target[index], target[(index + 1) % target.length]));
                }
            });
        });
        return min;
    }

    function polygonsOverlap(aCorners, bCorners) {
        const polygons = [coercePolygonPoints(aCorners), coercePolygonPoints(bCorners)];
        for (const polygon of polygons) {
            for (let index = 0; index < polygon.length; index += 1) {
                const current = polygon[index];
                const next = polygon[(index + 1) % polygon.length];
                const edge = subtract(next, current);
                const axis = normalize({ x: -edge.y, y: edge.x });
                const projectionA = projectPolygon(polygons[0], axis);
                const projectionB = projectPolygon(polygons[1], axis);
                if (projectionA.max <= projectionB.min + data.COLLISION_EPSILON || projectionB.max <= projectionA.min + data.COLLISION_EPSILON) {
                    return false;
                }
            }
        }
        return true;
    }

    function normalizeRect(start, end) {
        const left = Math.min(start.x, end.x);
        const right = Math.max(start.x, end.x);
        const top = Math.min(start.y, end.y);
        const bottom = Math.max(start.y, end.y);
        return { left, top, right, bottom, width: right - left, height: bottom - top };
    }

    function roundClosedPolygon(points, radius) {
        if (points.length < 3 || radius <= 0) {
            return points;
        }
        const rounded = [];
        const count = points.length;
        for (let index = 0; index < count; index += 1) {
            const previous = points[(index + count - 1) % count];
            const current = points[index];
            const next = points[(index + 1) % count];
            const toPrevious = subtract(previous, current);
            const toNext = subtract(next, current);
            const previousLength = Math.hypot(toPrevious.x, toPrevious.y);
            const nextLength = Math.hypot(toNext.x, toNext.y);
            if (previousLength < 0.5 || nextLength < 0.5) {
                rounded.push(current);
                continue;
            }
            const cut = Math.min(radius, previousLength * 0.42, nextLength * 0.42);
            if (cut < 1) {
                rounded.push(current);
                continue;
            }
            const start = add(current, scaleVector(toPrevious, cut / previousLength));
            const end = add(current, scaleVector(toNext, cut / nextLength));
            const steps = Math.max(2, Math.round(cut / 8));
            for (let step = 0; step <= steps; step += 1) {
                const t = step / steps;
                const inverse = 1 - t;
                rounded.push({
                    x: (inverse * inverse * start.x) + (2 * inverse * t * current.x) + (t * t * end.x),
                    y: (inverse * inverse * start.y) + (2 * inverse * t * current.y) + (t * t * end.y)
                });
            }
        }
        return rounded;
    }

    function polygonSignedArea(points) {
        let area = 0;
        for (let index = 0; index < points.length; index += 1) {
            const current = points[index];
            const next = points[(index + 1) % points.length];
            area += (current.x * next.y) - (next.x * current.y);
        }
        return area / 2;
    }

    function subdivideClosedPolygon(points, maxEdge = 8) {
        if (points.length < 3) {
            return points;
        }
        const subdivided = [];
        for (let index = 0; index < points.length; index += 1) {
            const current = points[index];
            const next = points[(index + 1) % points.length];
            subdivided.push(current);
            const span = distance(current, next);
            const splits = Math.floor(span / maxEdge);
            for (let step = 1; step < splits; step += 1) {
                const t = step / splits;
                subdivided.push({
                    x: current.x + ((next.x - current.x) * t),
                    y: current.y + ((next.y - current.y) * t)
                });
            }
        }
        return subdivided;
    }

    function waveClosedPolygon(points, amplitude, phase = 0) {
        if (points.length < 8 || amplitude <= 0) {
            return points;
        }
        const count = points.length;
        const ccw = polygonSignedArea(points) >= 0;
        let perimeter = 0;
        const edgeLengths = [];
        for (let index = 0; index < count; index += 1) {
            const length = distance(points[index], points[(index + 1) % count]);
            edgeLengths.push(length);
            perimeter += length;
        }
        if (perimeter < 1) {
            return points;
        }
        let traveled = 0;
        return points.map((current, index) => {
            const previous = points[(index + count - 1) % count];
            const next = points[(index + 1) % count];
            const tangent = { x: next.x - previous.x, y: next.y - previous.y };
            const tangentLength = Math.hypot(tangent.x, tangent.y) || 1;
            const normal = ccw
                ? { x: tangent.y / tangentLength, y: -tangent.x / tangentLength }
                : { x: -tangent.y / tangentLength, y: tangent.x / tangentLength };
            const t = traveled / perimeter;
            traveled += edgeLengths[index];
            const offset = amplitude * (
                Math.sin((t * Math.PI * 18) + phase)
                + (0.4 * Math.sin((t * Math.PI * 30) + (phase * 1.7)))
                + (0.18 * Math.sin((t * Math.PI * 46) + (phase * 0.6)))
            );
            return add(current, scaleVector(normal, offset));
        });
    }

    let terrainCatalog = null;
    let terrainCatalogResolved = false;

    function setTerrainCatalog(catalog) {
        terrainCatalog = catalog || null;
        terrainCatalogResolved = true;
        return terrainCatalog;
    }

    function getTerrainCatalog() {
        tryLoadTerrainCatalogSync();
        return terrainCatalog;
    }

    function tryLoadTerrainCatalogSync() {
        if (terrainCatalogResolved) {
            return terrainCatalog;
        }
        if (typeof require === 'function' && typeof module !== 'undefined' && module.exports) {
            try {
                terrainCatalog = require('../assets/terrain/catalog.json');
            } catch (error) {
                terrainCatalog = null;
            }
        }
        terrainCatalogResolved = true;
        return terrainCatalog;
    }

    function loadTerrainCatalog() {
        tryLoadTerrainCatalogSync();
        if (terrainCatalog || typeof fetch !== 'function' || typeof window === 'undefined') {
            return Promise.resolve(terrainCatalog);
        }
        return fetch('assets/terrain/catalog.json')
            .then((response) => response.ok ? response.json() : null)
            .then((catalog) => setTerrainCatalog(catalog))
            .catch(() => setTerrainCatalog(null));
    }

    function catalogPointsForShape(shape, variant) {
        const raw = terrainCatalog?.[variant]?.[shape];
        if (!Array.isArray(raw) || raw.length < 3) {
            return null;
        }
        return raw.map(([x, y]) => ({ x, y }));
    }

    function getTerrainShapeLocalPoints(shape, pointCount = 48, options = {}) {
        const points = [];
        const addPoint = (x, y) => points.push({ x, y });
        const wobble = options.wobble || 0;
        if (shape === 'fat-l') {
            [[-1, -1], [-0.2, -1], [-0.2, 0.2], [1, 0.2], [1, 1], [-1, 1]].forEach(([x, y]) => addPoint(x, y));
            return points;
        }
        if (shape === 'cross') {
            [[-0.35, -1], [0.35, -1], [0.35, -0.35], [1, -0.35], [1, 0.35], [0.35, 0.35], [0.35, 1], [-0.35, 1], [-0.35, 0.35], [-1, 0.35], [-1, -0.35], [-0.35, -0.35]].forEach(([x, y]) => addPoint(x, y));
            return points;
        }
        if (shape === 'horseshoe') {
            [[-1, -1], [1, -1], [1, 0.55], [0.55, 1], [0.28, 0.58], [0.28, -0.48], [-0.28, -0.48], [-0.28, 0.58], [-0.55, 1], [-1, 0.55]].forEach(([x, y]) => addPoint(x, y));
            return points;
        }
        for (let index = 0; index < pointCount; index += 1) {
            const theta = (index / pointCount) * Math.PI * 2;
            let x = Math.cos(theta);
            let y = Math.sin(theta);
            if (shape === 'blob') {
                const radius = 1 + Math.sin(theta * 3) * wobble + Math.cos(theta * 5) * wobble * 0.45;
                x *= radius;
                y *= radius;
            } else if (shape === 'kidney') {
                x = Math.cos(theta) * (0.78 + (0.3 * Math.sin(theta)));
            } else if (shape === 'half-circle') {
                y = Math.max(-0.45, y);
            } else if (shape === 'square') {
                const scale = 1 / Math.max(Math.abs(x), Math.abs(y));
                x *= scale;
                y *= scale;
            } else if (shape === 'rectangle') {
                const scale = 1 / Math.max(Math.abs(x), Math.abs(y));
                x *= scale * 1.7;
                y *= scale * 0.38;
            } else if (shape === 'oval') {
                x *= 1.45;
                y *= 0.68;
            } else if (shape === 'lightbulb') {
                const top = Math.max(0, -y);
                x *= 0.50 + (top * 0.62);
                y = y < 0 ? y * 1.12 : y * 0.82 + 0.18;
            }
            addPoint(x, y);
        }
        return points;
    }

    function finishTerrainOutline(feature, points) {
        const scale = Math.min(feature.rx || 0, feature.ry || 0);
        const filleted = points.length <= 16
            ? roundClosedPolygon(points, scale * 0.22)
            : points;
        const targetEdge = Math.max(6, (Math.PI * (scale || 40)) / 32);
        const dense = subdivideClosedPolygon(filleted, targetEdge);
        const amplitude = scale * (feature.wobble || 0) * 0.12;
        const phase = (feature.wobble || 0) * 8;
        return waveClosedPolygon(dense, amplitude, phase);
    }

    function applyTerrainOutlineWave(feature, points) {
        return finishTerrainOutline(feature, points);
    }

    function transformTerrainLocalPoints(feature, localPoints) {
        const rotation = feature.rotation || 0;
        const cos = Math.cos(rotation);
        const sin = Math.sin(rotation);
        return localPoints.map((point) => ({
            x: feature.cx + (point.x * feature.rx * cos) - (point.y * feature.ry * sin),
            y: feature.cy + (point.x * feature.rx * sin) + (point.y * feature.ry * cos)
        }));
    }

    const terrainOutlineCache = new WeakMap();

    function terrainOutlineKey(feature, pointCount) {
        return [
            feature.shape || 'blob',
            pointCount,
            feature.cx,
            feature.cy,
            feature.rx,
            feature.ry,
            feature.rotation || 0,
            feature.wobble || 0
        ].join('|');
    }

    function getTerrainFeatureOutline(feature, pointCount = 48) {
        const key = terrainOutlineKey(feature, pointCount);
        const cached = terrainOutlineCache.get(feature);
        if (cached && cached.key === key) {
            return cached;
        }
        tryLoadTerrainCatalogSync();
        const shape = feature.shape || 'blob';
        const localPoints = shape === 'blob'
            ? getTerrainShapeLocalPoints('blob', pointCount, { wobble: feature.wobble || 0 })
            : (catalogPointsForShape(shape, 'original') || getTerrainShapeLocalPoints(shape, pointCount));
        const points = applyTerrainOutlineWave(feature, transformTerrainLocalPoints(feature, localPoints));
        let minX = Infinity;
        let minY = Infinity;
        let maxX = -Infinity;
        let maxY = -Infinity;
        points.forEach((outlinePoint) => {
            minX = Math.min(minX, outlinePoint.x);
            minY = Math.min(minY, outlinePoint.y);
            maxX = Math.max(maxX, outlinePoint.x);
            maxY = Math.max(maxY, outlinePoint.y);
        });
        const outline = { key, points, minX, minY, maxX, maxY };
        terrainOutlineCache.set(feature, outline);
        return outline;
    }

    function getTerrainFeaturePoints(feature, pointCount = 48) {
        return getTerrainFeatureOutline(feature, pointCount).points;
    }

    function pointInBlob(point, feature) {
        const outline = getTerrainFeatureOutline(feature);
        if (point.x < outline.minX || point.x > outline.maxX || point.y < outline.minY || point.y > outline.maxY) {
            return false;
        }
        const points = outline.points;
        let inside = false;
        for (let index = 0, previous = points.length - 1; index < points.length; previous = index, index += 1) {
            const current = points[index];
            const prior = points[previous];
            if (((current.y > point.y) !== (prior.y > point.y))
                && point.x < ((prior.x - current.x) * (point.y - current.y)) / ((prior.y - current.y) + Number.EPSILON) + current.x) {
                inside = !inside;
            }
        }
        return inside;
    }

    function drawBlob(ctx, feature) {
        const points = getTerrainFeaturePoints(feature);
        points.forEach((point, index) => {
            if (index === 0) {
                ctx.moveTo(point.x, point.y);
            } else {
                ctx.lineTo(point.x, point.y);
            }
        });
        ctx.closePath();
    }

    function snapshotPositions(unitIds, units) {
        const snapshot = {};
        unitIds.forEach((unitId) => {
            const unit = units.find((entry) => entry.id === unitId);
            if (unit) {
                snapshot[unitId] = { ...unit };
            }
        });
        return snapshot;
    }

    function restoreSnapshot(snapshot, units) {
        units.forEach((unit) => {
            const saved = snapshot[unit.id];
            if (saved) {
                Object.assign(unit, saved);
            }
        });
    }

    function sameIdSet(left, right) {
        if (!left || !right || left.length !== right.length) {
            return false;
        }
        const leftSorted = [...left].sort();
        const rightSorted = [...right].sort();
        return leftSorted.every((value, index) => value === rightSorted[index]);
    }

    function average(values) {
        return values.reduce((sum, value) => sum + value, 0) / values.length;
    }

    function isContiguous(localized, axisKey, size, tolerance) {
        const ordered = [...localized].sort((left, right) => left[axisKey] - right[axisKey]);
        for (let index = 1; index < ordered.length; index += 1) {
            const gap = Math.abs((ordered[index][axisKey] - ordered[index - 1][axisKey]) - size);
            if (gap > tolerance) {
                return false;
            }
        }
        return true;
    }

    function intervalsOverlapOrClose(leftStart, leftEnd, rightStart, rightEnd, tolerance) {
        return Math.min(leftEnd, rightEnd) >= Math.max(leftStart, rightStart) - tolerance;
    }

    function anyFriendlyCollision(movingUnits, stationaryUnits) {
        return movingUnits.some((movingUnit) => stationaryUnits.some((stationaryUnit) => unitsOverlap(movingUnit, stationaryUnit)));
    }

    function averageAngle(angles) {
        if (!angles || angles.length === 0) {
            return 0;
        }
        const sum = angles.reduce((totals, angle) => ({
            x: totals.x + Math.cos(angle),
            y: totals.y + Math.sin(angle)
        }), { x: 0, y: 0 });
        return Math.atan2(sum.y, sum.x);
    }

    function rotateUnitsAboutOwnCenters(units, delta) {
        if (Math.abs(delta) <= 1e-8) {
            return units;
        }
        return units.map((unit) => buildUnitFromCenter(
            unit,
            getUnitCenter(unit),
            normalizeAngle(unit.rotation + delta)
        ));
    }

    function collectSnapCandidates(movingUnits, stationaryUnits, threshold) {
        const candidates = [];
        movingUnits.forEach((movingUnit) => {
            const movingCorners = getUnitCorners(movingUnit);
            const movingPoints = cornersToPoints(movingCorners);

            stationaryUnits.forEach((stationaryUnit) => {
                if (hasOutline(stationaryUnit)) {
                    return;
                }
                const stationaryCorners = getUnitCorners(stationaryUnit);
                const stationaryPoints = cornersToPoints(stationaryCorners);

                movingPoints.forEach((movingPoint) => {
                    stationaryPoints.forEach((stationaryPoint) => {
                        const offset = subtract(stationaryPoint, movingPoint);
                        const magnitude = Math.hypot(offset.x, offset.y);
                        if (magnitude > 0.01 && magnitude <= threshold) {
                            candidates.push({ offset, magnitude, kind: 'corner' });
                        }
                    });
                });

                const angleDelta = Math.abs(normalizeAngle(movingUnit.rotation - stationaryUnit.rotation));
                if (angleDelta > data.SNAP_PARALLEL_ANGLE) {
                    return;
                }

                const right = getRightVector(stationaryUnit.rotation);
                const forward = getForwardVector(stationaryUnit.rotation);
                const relative = subtract({ x: movingUnit.x, y: movingUnit.y }, { x: stationaryUnit.x, y: stationaryUnit.y });
                const movingLeft = dot(relative, right);
                const movingRight = movingLeft + movingUnit.width;
                const movingFront = dot(relative, forward);
                const movingBack = movingFront + movingUnit.depth;

                if (intervalsOverlapOrClose(movingFront, movingBack, 0, stationaryUnit.depth, threshold)) {
                    [0, stationaryUnit.width].forEach((stationaryEdge) => {
                        [movingLeft, movingRight].forEach((movingEdge) => {
                            const amount = stationaryEdge - movingEdge;
                            if (Math.abs(amount) > 0.01 && Math.abs(amount) <= threshold) {
                                const offset = scaleVector(right, amount);
                                candidates.push({ offset, magnitude: Math.abs(amount), kind: 'side' });
                            }
                        });
                    });
                }

                if (intervalsOverlapOrClose(movingLeft, movingRight, 0, stationaryUnit.width, threshold)) {
                    [0, stationaryUnit.depth].forEach((stationaryEdge) => {
                        [movingFront, movingBack].forEach((movingEdge) => {
                            const amount = stationaryEdge - movingEdge;
                            if (Math.abs(amount) > 0.01 && Math.abs(amount) <= threshold) {
                                const offset = scaleVector(forward, amount);
                                candidates.push({ offset, magnitude: Math.abs(amount), kind: 'side' });
                            }
                        });
                    });
                }
            });
        });
        return candidates;
    }

    function pickSnapCandidate(candidates, movingUnits, stationaryUnits, colliding) {
        if (candidates.length === 0) {
            return null;
        }
        let bestResolved = null;
        let bestAny = null;
        candidates.forEach((candidate) => {
            const shiftedUnits = movingUnits.map((unit) => ({
                ...unit,
                x: unit.x + candidate.offset.x,
                y: unit.y + candidate.offset.y
            }));
            const resolvesCollision = !anyFriendlyCollision(shiftedUnits, stationaryUnits);
            const scored = {
                offset: candidate.offset,
                magnitude: candidate.magnitude,
                kind: candidate.kind,
                resolvesCollision
            };
            if (!bestAny || scored.magnitude < bestAny.magnitude) {
                bestAny = scored;
            }
            if (resolvesCollision && (!bestResolved
                || (colliding && bestResolved.kind !== 'corner' && scored.kind === 'corner')
                || (bestResolved.kind === scored.kind && scored.magnitude < bestResolved.magnitude))) {
                bestResolved = scored;
            }
        });
        if (colliding) {
            return bestResolved || bestAny;
        }
        return bestAny;
    }

    function sideGapAligned(movingUnit, stationaryUnit, threshold) {
        const angleDelta = Math.abs(normalizeAngle(movingUnit.rotation - stationaryUnit.rotation));
        if (angleDelta > 0.02) {
            return false;
        }
        const right = getRightVector(stationaryUnit.rotation);
        const forward = getForwardVector(stationaryUnit.rotation);
        const relative = subtract({ x: movingUnit.x, y: movingUnit.y }, { x: stationaryUnit.x, y: stationaryUnit.y });
        const movingLeft = dot(relative, right);
        const movingRight = movingLeft + movingUnit.width;
        const movingFront = dot(relative, forward);
        const movingBack = movingFront + movingUnit.depth;
        const edgeGaps = [];
        if (intervalsOverlapOrClose(movingFront, movingBack, 0, stationaryUnit.depth, threshold)) {
            [0, stationaryUnit.width].forEach((stationaryEdge) => {
                [movingLeft, movingRight].forEach((movingEdge) => {
                    edgeGaps.push(Math.abs(stationaryEdge - movingEdge));
                });
            });
        }
        if (intervalsOverlapOrClose(movingLeft, movingRight, 0, stationaryUnit.width, threshold)) {
            [0, stationaryUnit.depth].forEach((stationaryEdge) => {
                [movingFront, movingBack].forEach((movingEdge) => {
                    edgeGaps.push(Math.abs(stationaryEdge - movingEdge));
                });
            });
        }
        return edgeGaps.some((gap) => gap <= 0.05);
    }

    function findSnapRotationDelta(movingUnits, stationaryUnits, threshold) {
        const groupAngle = averageAngle(movingUnits.map((unit) => unit.rotation));
        let bestDelta = 0;
        let bestMagnitude = Infinity;
        movingUnits.forEach((movingUnit) => {
            stationaryUnits.forEach((stationaryUnit) => {
                if (hasOutline(stationaryUnit)) {
                    return;
                }
                if (unitsMinDistance(movingUnit, stationaryUnit) > threshold) {
                    return;
                }
                const delta = normalizeAngle(stationaryUnit.rotation - groupAngle);
                const magnitude = Math.abs(delta);
                if (magnitude <= 1e-4 || magnitude > data.SNAP_ANGLE_LIMIT) {
                    return;
                }
                if (magnitude < bestMagnitude) {
                    bestMagnitude = magnitude;
                    bestDelta = delta;
                }
            });
        });
        return bestDelta;
    }

    function snapResult(offset, angle) {
        return {
            x: offset.x,
            y: offset.y,
            angle: angle || 0
        };
    }

    function findFriendlySnapOffset(movingUnits, stationaryUnits) {
        if (!movingUnits || movingUnits.length === 0 || !stationaryUnits || stationaryUnits.length === 0) {
            return null;
        }
        const colliding = anyFriendlyCollision(movingUnits, stationaryUnits);
        const threshold = colliding ? data.SNAP_COLLISION_DISTANCE : data.SNAP_DISTANCE;
        const delta = findSnapRotationDelta(movingUnits, stationaryUnits, threshold);
        const rotatedUnits = rotateUnitsAboutOwnCenters(movingUnits, delta);
        const rotatedPick = Math.abs(delta) > 1e-8
            ? pickSnapCandidate(collectSnapCandidates(rotatedUnits, stationaryUnits, threshold), rotatedUnits, stationaryUnits, colliding)
            : null;
        const plainPick = pickSnapCandidate(
            collectSnapCandidates(movingUnits, stationaryUnits, threshold),
            movingUnits,
            stationaryUnits,
            colliding
        );

        const rotatedAligned = Math.abs(delta) > 1e-8
            && !anyFriendlyCollision(rotatedUnits, stationaryUnits)
            && rotatedUnits.some((unit) => stationaryUnits.some((stationaryUnit) => (
                !hasOutline(stationaryUnit) && sideGapAligned(unit, stationaryUnit, threshold)
            )));
        if (rotatedAligned && !rotatedPick) {
            return snapResult({ x: 0, y: 0 }, delta);
        }
        if (rotatedPick?.resolvesCollision) {
            return snapResult(rotatedPick.offset, delta);
        }
        if (plainPick?.resolvesCollision) {
            return snapResult(plainPick.offset, 0);
        }
        if (rotatedPick) {
            return snapResult(rotatedPick.offset, delta);
        }
        if (plainPick) {
            return snapResult(plainPick.offset, 0);
        }
        return null;
    }

    const ROAD_ARM_LENGTH = Math.hypot(data.BOARD_SIZE, data.BOARD_SIZE) + 24;

    function roadAnchor(road) {
        if (road.shape) {
            return { x: road.x, y: road.y };
        }
        if (road.orientation === 'horizontal') {
            return { x: data.BOARD_SIZE / 2, y: road.position };
        }
        return { x: road.position, y: data.BOARD_SIZE / 2 };
    }

    // Bend `angle` is the turn away from straight, so 90 is a right-angle corner.
    // Fork `angle` is the split between the two branches. The stem leaves opposite that opening.
    function roadArmAngles(road) {
        if (!road.shape) {
            return road.orientation === 'horizontal' ? [0, Math.PI] : [-Math.PI / 2, Math.PI / 2];
        }
        const rotation = road.rotation || 0;
        if (road.shape === 'bend') {
            const interior = Math.PI - ((road.angle || 0) * Math.PI / 180);
            return [rotation - (interior / 2), rotation + (interior / 2)];
        }
        if (road.shape === 'fork') {
            const split = (road.angle || 0) * Math.PI / 180;
            return [rotation + Math.PI, rotation - (split / 2), rotation + (split / 2)];
        }
        return [rotation, rotation + Math.PI];
    }

    function roadCenterlineSegments(road) {
        if (!road.shape) {
            if (road.orientation === 'horizontal') {
                const y = road.position;
                return [{ start: { x: 0, y }, end: { x: data.BOARD_SIZE, y } }];
            }
            const x = road.position;
            return [{ start: { x, y: 0 }, end: { x, y: data.BOARD_SIZE } }];
        }
        const anchor = roadAnchor(road);
        return roadArmAngles(road).map((angle) => ({
            start: anchor,
            end: {
                x: anchor.x + (Math.cos(angle) * ROAD_ARM_LENGTH),
                y: anchor.y + (Math.sin(angle) * ROAD_ARM_LENGTH)
            }
        }));
    }

    function pointOnRoad(point, road) {
        const halfWidth = (road.width || 20) / 2;
        return roadCenterlineSegments(road).some((segment) => (
            distancePointToSegment(point, segment.start, segment.end) <= halfWidth + 1e-6
        ));
    }

    function roadCenterlineSamples(road, spacing = 8) {
        const samples = [];
        roadCenterlineSegments(road).forEach((segment) => {
            const length = distance(segment.start, segment.end);
            const steps = Math.max(1, Math.ceil(length / spacing));
            for (let step = 0; step <= steps; step += 1) {
                samples.push(lerpPoint(segment.start, segment.end, step / steps));
            }
        });
        return samples;
    }

    function roadsOverlap(left, right) {
        const limit = ((left.width || 20) + (right.width || 20)) / 2;
        const leftSegments = roadCenterlineSegments(left);
        const rightSegments = roadCenterlineSegments(right);
        return leftSegments.some((leftSegment) => rightSegments.some((rightSegment) => (
            segmentDistance(leftSegment.start, leftSegment.end, rightSegment.start, rightSegment.end) <= limit
        )));
    }

    function roadHitsFeature(road, feature) {
        if (getTerrainFeaturePoints(feature).some((point) => pointOnRoad(point, road))) {
            return true;
        }
        return roadCenterlineSamples(road).some((point) => pointInBlob(point, feature));
    }

    function roadHitsPolygon(road, polygon) {
        const points = coercePolygonPoints(polygon);
        if (points.some((point) => pointOnRoad(point, road))) {
            return true;
        }
        return roadCenterlineSamples(road).some((point) => pointInPolygon(point, points));
    }

    function traceRoad(ctx, road) {
        roadCenterlineSegments(road).forEach((segment) => {
            ctx.moveTo(segment.start.x, segment.start.y);
            ctx.lineTo(segment.end.x, segment.end.y);
        });
    }

    function roadRotationHandle(road) {
        const anchor = roadAnchor(road);
        const tau = Math.PI * 2;
        const arms = roadArmAngles(road).map((angle) => {
            let value = angle % tau;
            if (value < 0) {
                value += tau;
            }
            return value;
        }).sort((left, right) => left - right);
        let bestGap = -1;
        let bestAngle = arms[0] || 0;
        for (let index = 0; index < arms.length; index += 1) {
            const current = arms[index];
            const next = index + 1 < arms.length ? arms[index + 1] : arms[0] + tau;
            const gap = next - current;
            if (gap > bestGap) {
                bestGap = gap;
                bestAngle = current + (gap / 2);
            }
        }
        const reach = 40;
        return {
            x: anchor.x + (Math.cos(bestAngle) * reach),
            y: anchor.y + (Math.sin(bestAngle) * reach)
        };
    }

    function pointStrictlyOutsideBoard(point) {
        return point.x < 0 || point.y < 0 || point.x > data.BOARD_SIZE || point.y > data.BOARD_SIZE;
    }

    function roadEndsStayOffBoard(road) {
        if (!road.shape) {
            return false;
        }
        return roadCenterlineSegments(road).every((segment) => pointStrictlyOutsideBoard(segment.end));
    }

    function applyFriendlySnap(unit, snap) {
        if (!unit || !snap) {
            return unit;
        }
        const angle = snap.angle || 0;
        const rotated = Math.abs(angle) > 1e-8
            ? buildUnitFromCenter(unit, getUnitCenter(unit), normalizeAngle(unit.rotation + angle))
            : unit;
        return {
            ...rotated,
            x: rotated.x + (snap.x || 0),
            y: rotated.y + (snap.y || 0)
        };
    }

    return {
        add,
        subtract,
        scaleVector,
        dot,
        distance,
        normalize,
        clamp,
        lerp,
        lerpPoint,
        cross,
        orientation,
        onSegment,
        segmentsIntersect,
        sharedSegmentLength,
        segmentIntersectsPolygon,
        normalizeAngle,
        lerpAngle,
        midpoint,
        rotatePoint,
        angleBetween,
        getForwardVector,
        getRightVector,
        getUnitCorners,
        zoneOfControlPolygon,
        cornersToPoints,
        getUnitCenter,
        buildUnitFromCenter,
        reverseUnitFacing,
        rotateUnitsAroundCenter,
        pairTravelDistances,
        sameFootprint,
        interpolateUnitPose,
        tracePolygon,
        tracePointPolygon,
        hasOutline,
        getUnitFootprintPoints,
        unitTouchEdges,
        unitsOverlap,
        unitsMinDistance,
        translateUnitOntoBoard,
        footprintInsideBoard,
        baseClearanceFromDefendedEdge,
        baseMeetsEdgeClearance,
        positionBaseOnHomeEdge,
        pointInPolygon,
        polygonInsideRect,
        polygonsOverlap,
        distancePointToSegment,
        minDistanceBetweenPolygons,
        normalizeRect,
        pointInBlob,
        roadAnchor,
        roadArmAngles,
        roadCenterlineSegments,
        pointOnRoad,
        roadsOverlap,
        roadHitsFeature,
        roadHitsPolygon,
        traceRoad,
        roadRotationHandle,
        roadEndsStayOffBoard,
        getTerrainShapeLocalPoints,
        applyTerrainOutlineWave,
        getTerrainFeaturePoints,
        setTerrainCatalog,
        getTerrainCatalog,
        loadTerrainCatalog,
        drawBlob,
        snapshotPositions,
        restoreSnapshot,
        sameIdSet,
        average,
        isContiguous,
        findFriendlySnapOffset,
        applyFriendlySnap
    };
}));