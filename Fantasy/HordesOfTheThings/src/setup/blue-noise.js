(function (root, factory) {
    if (typeof module !== 'undefined' && module.exports) {
        module.exports = factory();
        return;
    }
    root.HordesBlueNoise = factory();
}(typeof globalThis !== 'undefined' ? globalThis : this, function () {
    function mulberry32(seed) {
        let a = seed >>> 0;
        return function random() {
            a |= 0;
            a = (a + 0x6D2B79F5) | 0;
            let t = Math.imul(a ^ (a >>> 15), 1 | a);
            t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    }

    function computeDelaunay(points, width, height) {
        const margin = Math.max(width, height) * 10;
        const st = [
            [-margin, -margin],
            [width + (margin * 2), -margin],
            [width / 2, height + (margin * 2)]
        ];
        const allPts = points.concat(st);
        const n = points.length;

        const circumcircle = (p1, p2, p3) => {
            const ax = allPts[p1][0];
            const ay = allPts[p1][1];
            const bx = allPts[p2][0];
            const by = allPts[p2][1];
            const cx = allPts[p3][0];
            const cy = allPts[p3][1];
            const d = 2 * ((ax * (by - cy)) + (bx * (cy - ay)) + (cx * (ay - by)));
            if (Math.abs(d) < 1e-12) {
                return { x: 0, y: 0, rSq: Infinity };
            }
            const ux = (((ax * ax) + (ay * ay)) * (by - cy)
                + ((bx * bx) + (by * by)) * (cy - ay)
                + ((cx * cx) + (cy * cy)) * (ay - by)) / d;
            const uy = (((ax * ax) + (ay * ay)) * (cx - bx)
                + ((bx * bx) + (by * by)) * (ax - cx)
                + ((cx * cx) + (cy * cy)) * (bx - ax)) / d;
            const rSq = ((ax - ux) * (ax - ux)) + ((ay - uy) * (ay - uy));
            return { x: ux, y: uy, rSq };
        };

        let triangles = [{ a: n, b: n + 1, c: n + 2, cc: circumcircle(n, n + 1, n + 2) }];

        for (let i = 0; i < n; i += 1) {
            const px = allPts[i][0];
            const py = allPts[i][1];
            const badTriangles = [];
            const goodTriangles = [];
            triangles.forEach((t) => {
                const dx = px - t.cc.x;
                const dy = py - t.cc.y;
                if (((dx * dx) + (dy * dy)) <= t.cc.rSq) {
                    badTriangles.push(t);
                } else {
                    goodTriangles.push(t);
                }
            });
            const edges = [];
            badTriangles.forEach((t) => {
                edges.push([t.a, t.b], [t.b, t.c], [t.c, t.a]);
            });
            const polygon = [];
            for (let j = 0; j < edges.length; j += 1) {
                let shared = false;
                for (let k = 0; k < edges.length; k += 1) {
                    if (j === k) {
                        continue;
                    }
                    if ((edges[j][0] === edges[k][0] && edges[j][1] === edges[k][1])
                        || (edges[j][0] === edges[k][1] && edges[j][1] === edges[k][0])) {
                        shared = true;
                        break;
                    }
                }
                if (!shared) {
                    polygon.push(edges[j]);
                }
            }
            triangles = goodTriangles;
            polygon.forEach((edge) => {
                triangles.push({
                    a: edge[0],
                    b: edge[1],
                    c: i,
                    cc: circumcircle(edge[0], edge[1], i)
                });
            });
        }
        return triangles.filter((t) => t.a < n && t.b < n && t.c < n);
    }

    function getVoronoiCell(idx, points, triangles, width, height) {
        const p = points[idx];
        const incident = triangles.filter((t) => t.a === idx || t.b === idx || t.c === idx);
        if (incident.length < 3) {
            return null;
        }
        const poly = incident
            .map((t) => ({ x: t.cc.x, y: t.cc.y, angle: Math.atan2(t.cc.y - p[1], t.cc.x - p[0]) }))
            .sort((left, right) => left.angle - right.angle)
            .map((v) => [v.x, v.y]);
        const clipEdges = [
            { inside: (pt) => pt[0] >= 0, intersect: (a, b) => [0, a[1] + ((b[1] - a[1]) * (0 - a[0]) / (b[0] - a[0]))] },
            { inside: (pt) => pt[0] <= width, intersect: (a, b) => [width, a[1] + ((b[1] - a[1]) * (width - a[0]) / (b[0] - a[0]))] },
            { inside: (pt) => pt[1] >= 0, intersect: (a, b) => [a[0] + ((b[0] - a[0]) * (0 - a[1]) / (b[1] - a[1])), 0] },
            { inside: (pt) => pt[1] <= height, intersect: (a, b) => [a[0] + ((b[0] - a[0]) * (height - a[1]) / (b[1] - a[1])), height] }
        ];
        let output = poly;
        clipEdges.forEach((edge) => {
            const input = output;
            output = [];
            if (input.length === 0) {
                return;
            }
            let s = input[input.length - 1];
            input.forEach((e) => {
                if (edge.inside(e)) {
                    if (!edge.inside(s)) {
                        output.push(edge.intersect(s, e));
                    }
                    output.push(e);
                } else if (edge.inside(s)) {
                    output.push(edge.intersect(s, e));
                }
                s = e;
            });
        });
        return output;
    }

    function generateBlueNoiseGraph(options = {}) {
        const width = options.width || 600;
        const height = options.height || 400;
        const numNodes = options.numNodes || 65;
        const lloydIterations = options.lloydIterations || 8;
        const maxEdgeLength = options.maxEdgeLength || 110;
        const random = options.random || Math.random;
        const points = [];
        for (let i = 0; i < numNodes; i += 1) {
            points.push([
                (random() * (width - 40)) + 20,
                (random() * (height - 40)) + 20
            ]);
        }
        for (let iter = 0; iter < lloydIterations; iter += 1) {
            const tris = computeDelaunay(points, width, height);
            for (let i = 0; i < points.length; i += 1) {
                const polygon = getVoronoiCell(i, points, tris, width, height);
                if (!polygon || polygon.length < 3) {
                    continue;
                }
                let cx = 0;
                let cy = 0;
                let area = 0;
                for (let j = 0, k = polygon.length - 1; j < polygon.length; k = j, j += 1) {
                    const [x0, y0] = polygon[k];
                    const [x1, y1] = polygon[j];
                    const f = (x0 * y1) - (x1 * y0);
                    cx += (x0 + x1) * f;
                    cy += (y0 + y1) * f;
                    area += f;
                }
                area *= 0.5;
                if (Math.abs(area) > 1e-6) {
                    cx /= (6 * area);
                    cy /= (6 * area);
                    points[i] = [
                        Math.max(10, Math.min(width - 10, cx)),
                        Math.max(10, Math.min(height - 10, cy))
                    ];
                }
            }
        }
        const finalTriangles = computeDelaunay(points, width, height);
        const edgeSet = new Set();
        const edges = [];
        const maxEdgeSq = maxEdgeLength * maxEdgeLength;
        const distSq = (p1, p2) => {
            const dx = p1[0] - p2[0];
            const dy = p1[1] - p2[1];
            return (dx * dx) + (dy * dy);
        };
        finalTriangles.forEach((t) => {
            const pA = points[t.a];
            const pB = points[t.b];
            const pC = points[t.c];
            if (distSq(pA, pB) > maxEdgeSq || distSq(pB, pC) > maxEdgeSq || distSq(pC, pA) > maxEdgeSq) {
                return;
            }
            const addEdge = (a, b) => {
                const key = a < b ? `${a}-${b}` : `${b}-${a}`;
                if (!edgeSet.has(key)) {
                    edgeSet.add(key);
                    edges.push({ source: a, target: b });
                }
            };
            addEdge(t.a, t.b);
            addEdge(t.b, t.c);
            addEdge(t.c, t.a);
        });
        return {
            bounds: { width, height },
            nodes: points.map((p, id) => ({
                id,
                x: Math.round(p[0] * 100) / 100,
                y: Math.round(p[1] * 100) / 100
            })),
            edges
        };
    }

    return {
        mulberry32,
        generateBlueNoiseGraph
    };
}));
