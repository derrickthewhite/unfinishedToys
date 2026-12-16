(function (root, factory) {
    if (typeof module !== 'undefined' && module.exports) {
        module.exports = factory(require('../data.js'), require('../rules/index.js'));
        return;
    }
    root.HordesAnalysisStats = factory(root.HordesData, root.HordesRules);
}(typeof globalThis !== 'undefined' ? globalThis : this, function (data, rules) {
    const POSITIONAL_ASSIST_IDS = new Set(['flank-attacked', 'rear-attacked', 'overlapped']);
    const ANALYSIS_BOUND_LIMIT = 80;

    function emptyTypeCounts() {
        return {};
    }

    function addCount(bucket, key, amount = 1) {
        if (!key) {
            return;
        }
        bucket[key] = (bucket[key] || 0) + amount;
    }

    function goingBucket(kind) {
        if (kind === 'water') {
            return 'water';
        }
        if (kind === 'forest' || kind === 'swamp' || kind === 'impassable') {
            return 'bad';
        }
        return 'good';
    }

    function worstGoing(units, unitIds, terrain) {
        const rank = { good: 0, bad: 1, water: 2 };
        let bucket = 'good';
        (unitIds || []).forEach((unitId) => {
            const unit = (units || []).find((entry) => entry.id === unitId);
            if (!unit) {
                return;
            }
            rules.sampleUnitTerrain(unit, terrain).forEach((kind) => {
                const next = goingBucket(kind);
                if (rank[next] > rank[bucket]) {
                    bucket = next;
                }
            });
        });
        return bucket;
    }

    function captureMove(suggestion, units, terrain) {
        const unitIds = suggestion.unitIds || [];
        const types = {};
        unitIds.forEach((unitId) => {
            const unit = (units || []).find((entry) => entry.id === unitId);
            if (unit?.type) {
                addCount(types, unit.type, 1);
            }
        });
        return {
            moveKind: suggestion.moveKind || 'forward',
            terrain: worstGoing(units, unitIds, terrain),
            types
        };
    }

    function unitRecord(unit) {
        if (!unit) {
            return null;
        }
        return {
            id: unit.id,
            type: unit.type,
            isGeneral: Boolean(unit.isGeneral),
            value: unit.value || 0,
            playerId: unit.playerId || null
        };
    }

    function lookupUnit(catalog, unitId) {
        return catalog.get(unitId) || null;
    }

    function buildCatalog(units, result) {
        const catalog = new Map();
        (units || []).forEach((unit) => catalog.set(unit.id, unit));
        (result?.destroyedUnits || []).forEach((unit) => catalog.set(unit.id, unit));
        (result?.units || []).forEach((unit) => {
            if (!catalog.has(unit.id)) {
                catalog.set(unit.id, unit);
            }
        });
        return catalog;
    }

    function assistSources(modifiers) {
        const sources = [];
        (modifiers || []).forEach((modifier) => {
            if (!POSITIONAL_ASSIST_IDS.has(modifier.id)) {
                return;
            }
            (modifier.sources || []).forEach((source) => {
                if (source?.unitId) {
                    sources.push({ unitId: source.unitId, via: modifier.id });
                }
            });
        });
        return sources;
    }

    function pushKill(kills, catalog, killerId, victimId, killType) {
        const killer = unitRecord(lookupUnit(catalog, killerId));
        const victim = unitRecord(lookupUnit(catalog, victimId));
        if (!killer || !victim) {
            return;
        }
        kills.push({
            killType,
            killerType: killer.type,
            killerIsGeneral: killer.isGeneral,
            victimType: victim.type,
            victimIsGeneral: victim.isGeneral,
            playerId: killer.playerId
        });
    }

    function pushAssists(assists, catalog, killerId, victimId, modifiers) {
        const seen = new Set();
        assistSources(modifiers).forEach((source) => {
            if (!source.unitId || source.unitId === killerId || seen.has(source.unitId)) {
                return;
            }
            seen.add(source.unitId);
            const helper = unitRecord(lookupUnit(catalog, source.unitId));
            const victim = unitRecord(lookupUnit(catalog, victimId));
            if (!helper || !victim) {
                return;
            }
            assists.push({
                via: source.via,
                helperType: helper.type,
                helperIsGeneral: helper.isGeneral,
                victimType: victim.type,
                playerId: helper.playerId
            });
        });
    }

    function classifyMelee(result, units) {
        const catalog = buildCatalog(units, result);
        const kills = [];
        const assists = [];
        const recoilIds = new Set((result.recoilDestructions || [])
            .filter((entry) => entry.kind === 'recoil')
            .map((entry) => entry.unitId));
        (result.results || []).forEach((fight) => {
            if (!fight || fight.leftTotal === fight.rightTotal || !fight.loserCombatantId) {
                return;
            }
            const leftWon = fight.leftTotal > fight.rightTotal;
            const killerId = leftWon ? fight.leftPrimaryId : fight.rightPrimaryId;
            const loserIds = leftWon ? fight.rightUnitIds : fight.leftUnitIds;
            const loserModifiers = leftWon ? fight.rightModifiers : fight.leftModifiers;
            const doubled = Math.max(fight.leftTotal, fight.rightTotal) >= Math.min(fight.leftTotal, fight.rightTotal) * 2;
            (loserIds || []).forEach((victimId) => {
                const quickOrDouble = fight.outcome === 'destroy' || fight.outcome === 'base-fall';
                if (quickOrDouble && !recoilIds.has(victimId)) {
                    pushKill(kills, catalog, killerId, victimId, doubled ? 'double' : 'quick');
                    pushAssists(assists, catalog, killerId, victimId, loserModifiers);
                    return;
                }
                if (recoilIds.has(victimId)) {
                    pushKill(kills, catalog, killerId, victimId, 'recoil');
                    pushAssists(assists, catalog, killerId, victimId, loserModifiers);
                }
            });
        });
        return { kills, assists };
    }

    function classifyShooting(result, units) {
        const catalog = buildCatalog(units, result);
        const kills = [];
        const assists = [];
        const recoilIds = new Set((result.recoilDestructions || [])
            .filter((entry) => entry.kind === 'recoil')
            .map((entry) => entry.unitId));
        (result.results || []).forEach((fight) => {
            if (!fight?.loserId || !fight.winnerId) {
                return;
            }
            const doubled = Math.max(fight.attackerTotal, fight.defenderTotal) >= Math.min(fight.attackerTotal, fight.defenderTotal) * 2;
            const attackerWon = fight.winnerId === fight.primaryAttackerId;
            const loserModifiers = attackerWon ? fight.defenderModifiers : fight.attackerModifiers;
            const victimId = fight.loserId;
            if ((fight.outcome === 'destroy' || fight.outcome === 'base-fall') && !recoilIds.has(victimId)) {
                pushKill(kills, catalog, fight.winnerId, victimId, doubled ? 'double' : 'quick');
                pushAssists(assists, catalog, fight.winnerId, victimId, loserModifiers);
            } else if (recoilIds.has(victimId)) {
                pushKill(kills, catalog, fight.winnerId, victimId, 'recoil');
                pushAssists(assists, catalog, fight.winnerId, victimId, loserModifiers);
            }
        });
        return { kills, assists };
    }

    function classifyCombat(phase, result, units) {
        if (phase === 'shooting') {
            return classifyShooting(result, units);
        }
        return classifyMelee(result, units);
    }

    function lossRecords(result) {
        return (result?.destroyedUnits || []).map((unit) => unitRecord(unit)).filter(Boolean);
    }

    function rollLegalArmy(faction, random, limitRosters = true) {
        const roster = limitRosters ? (data.FACTION_ROSTERS[faction] || []) : Object.keys(data.UNIT_TYPES);
        const templates = roster
            .filter((type) => data.UNIT_TYPES[type] && !data.UNIT_TYPES[type].combat?.unpurchasable && type !== 'Base')
            .map((type) => [type, data.UNIT_TYPES[type]]);
        let counts = {};
        for (let attempt = 0; attempt < 40; attempt += 1) {
            counts = {};
            let remaining = data.ARMY_POINT_TARGET;
            let stuck = false;
            while (remaining > 0) {
                const eligible = templates.filter(([, unit]) => unit.value <= remaining);
                if (eligible.length === 0) {
                    stuck = true;
                    break;
                }
                const [type, unit] = eligible[Math.floor(random() * eligible.length)];
                counts[type] = (counts[type] || 0) + 1;
                remaining -= unit.value;
            }
            if (!stuck && remaining === 0) {
                const hasGeneral = Object.keys(counts).some((type) => data.isGeneralEligibleType(type));
                if (hasGeneral) {
                    break;
                }
            }
        }
        if (!Object.keys(counts).some((type) => data.isGeneralEligibleType(type))) {
            const general = templates.find(([type]) => data.isGeneralEligibleType(type));
            if (general) {
                const [generalType, generalUnit] = general;
                counts[generalType] = (counts[generalType] || 0) + 1;
                let debt = generalUnit.value;
                const donors = Object.keys(counts).filter((type) => type !== generalType);
                while (debt > 0 && donors.length) {
                    const donor = donors[donors.length - 1];
                    const donorValue = data.UNIT_TYPES[donor].value;
                    if ((counts[donor] || 0) > 0 && donorValue <= debt) {
                        counts[donor] -= 1;
                        debt -= donorValue;
                        if (counts[donor] === 0) {
                            delete counts[donor];
                        }
                    } else {
                        donors.pop();
                    }
                }
            }
        }
        const bag = [];
        Object.entries(counts).forEach(([type, count]) => {
            if (!data.isGeneralEligibleType(type)) {
                return;
            }
            for (let index = 0; index < count; index += 1) {
                bag.push(type);
            }
        });
        return {
            faction,
            counts,
            generalType: bag.length ? bag[Math.floor(random() * bag.length)] : null,
            points: Object.entries(counts).reduce((sum, [type, count]) => sum + (data.UNIT_TYPES[type]?.value || 0) * count, 0)
        };
    }

    function rollFactionArmies(factions, armiesPerFaction, random, limitRosters = true) {
        const armies = [];
        factions.forEach((faction) => {
            for (let index = 0; index < armiesPerFaction; index += 1) {
                const rolled = rollLegalArmy(faction, random, limitRosters);
                armies.push({
                    id: `${faction}-${index + 1}`,
                    ...rolled
                });
            }
        });
        return armies;
    }

    function takeSeed(random, used) {
        let salt = 0;
        let seed = 0;
        do {
            salt += 1;
            seed = (Math.floor((random() + salt) * 0x7ffffffe) + 1) >>> 0;
        } while (!seed || used.has(seed));
        used.add(seed);
        return seed;
    }

    function buildPairings(armies, random) {
        const games = [];
        const usedSeeds = new Set();
        for (let left = 0; left < armies.length; left += 1) {
            for (let right = left + 1; right < armies.length; right += 1) {
                games.push({
                    homeId: armies[left].id,
                    awayId: armies[right].id,
                    seed: takeSeed(random, usedSeeds)
                });
            }
        }
        return games;
    }

    function pairingKey(leftId, rightId) {
        return leftId < rightId ? `${leftId}|${rightId}` : `${rightId}|${leftId}`;
    }

    function shuffleIds(ids, random) {
        const order = ids.slice();
        for (let index = order.length - 1; index > 0; index -= 1) {
            const swap = Math.floor(random() * (index + 1));
            const held = order[index];
            order[index] = order[swap];
            order[swap] = held;
        }
        return order;
    }

    function circleRounds(ids) {
        const teams = ids.slice();
        if (teams.length % 2 === 1) {
            teams.push(null);
        }
        const rounds = [];
        const half = teams.length / 2;
        for (let round = 0; round < teams.length - 1; round += 1) {
            const pairs = [];
            for (let index = 0; index < half; index += 1) {
                const leftId = teams[index];
                const rightId = teams[teams.length - 1 - index];
                if (leftId && rightId) {
                    pairs.push([leftId, rightId]);
                }
            }
            rounds.push(pairs);
            const fixed = teams[0];
            const rotating = teams.slice(1);
            rotating.unshift(rotating.pop());
            teams.splice(0, teams.length, fixed, ...rotating);
        }
        return rounds;
    }

    function buildLimitedPairings(armies, gamesPerArmy, random) {
        const ids = armies.map((army) => army.id);
        const limit = Math.max(1, Math.min(Math.max(ids.length - 1, 1), Math.floor(Number(gamesPerArmy) || 1)));
        const played = new Map(ids.map((id) => [id, 0]));
        const used = new Set();
        const chosen = [];
        const addPair = (leftId, rightId) => {
            const key = pairingKey(leftId, rightId);
            if (!leftId || !rightId || used.has(key) || played.get(leftId) >= limit || played.get(rightId) >= limit) {
                return false;
            }
            used.add(key);
            played.set(leftId, played.get(leftId) + 1);
            played.set(rightId, played.get(rightId) + 1);
            chosen.push([leftId, rightId]);
            return true;
        };
        const rounds = circleRounds(shuffleIds(ids, random));
        const start = rounds.length ? Math.floor(random() * rounds.length) : 0;
        const ordered = rounds.slice(start).concat(rounds.slice(0, start));
        ordered.forEach((round) => {
            round.forEach(([leftId, rightId]) => addPair(leftId, rightId));
        });
        let progressed = true;
        while (progressed) {
            progressed = false;
            ids.filter((id) => played.get(id) < limit).forEach((id) => {
                const options = ids.filter((otherId) => (
                    otherId !== id
                    && played.get(otherId) < limit
                    && !used.has(pairingKey(id, otherId))
                ));
                if (!options.length) {
                    return;
                }
                const otherId = options[Math.floor(random() * options.length)];
                if (addPair(id, otherId)) {
                    progressed = true;
                }
            });
        }
        const usedSeeds = new Set();
        return chosen.map(([homeId, awayId]) => ({
            homeId,
            awayId,
            seed: takeSeed(random, usedSeeds)
        }));
    }

    function blankMoveTotals() {
        return { good: {}, bad: {}, water: {} };
    }

    function addMove(totals, move) {
        const terrainTotals = totals[move.terrain] || totals.good;
        const kindTotals = terrainTotals[move.moveKind] || {};
        Object.entries(move.types || {}).forEach(([type, count]) => {
            addCount(kindTotals, type, count);
        });
        addCount(kindTotals, '_orders', 1);
        terrainTotals[move.moveKind] = kindTotals;
    }

    function addKeyed(target, key, record) {
        const bucket = target[key] || { count: 0, generals: 0 };
        bucket.count += 1;
        if (record.killerIsGeneral || record.helperIsGeneral || record.isGeneral) {
            bucket.generals += 1;
        }
        target[key] = bucket;
    }

    function summarizeBattles(armies, battles) {
        const byId = Object.fromEntries(armies.map((army) => [army.id, {
            ...army,
            wins: 0,
            losses: 0,
            unfinished: 0,
            games: 0,
            turns: 0
        }]));
        const totals = {
            games: battles.length,
            wins: {},
            moves: blankMoveTotals(),
            kills: { double: {}, quick: {}, recoil: {} },
            assists: {},
            losses: {},
            apLost: 0,
            victories: {},
            unfinished: 0,
            gameLength: { games: 0, min: 0, max: 0, total: 0, average: 0 }
        };
        const lengths = [];
        battles.forEach((battle) => {
            const winner = byId[battle.winnerArmyId];
            const loser = byId[battle.loserArmyId];
            if (battle.unfinished || !battle.winnerArmyId) {
                totals.unfinished += 1;
                if (byId[battle.defenderArmyId]) {
                    byId[battle.defenderArmyId].unfinished += 1;
                }
                if (byId[battle.attackerArmyId]) {
                    byId[battle.attackerArmyId].unfinished += 1;
                }
            } else {
                if (winner) {
                    winner.wins += 1;
                }
                if (loser) {
                    loser.losses += 1;
                }
                addCount(totals.victories, battle.victory || 'unknown', 1);
            }
            (battle.moves || []).forEach((move) => addMove(totals.moves, move));
            (battle.kills || []).forEach((kill) => {
                const bucket = totals.kills[kill.killType] || totals.kills.quick;
                addCount(bucket, kill.killerType, 1);
                if (kill.killerIsGeneral) {
                    addCount(bucket, `${kill.killerType} general`, 1);
                }
            });
            (battle.assists || []).forEach((assist) => {
                const key = `${assist.helperType} · ${assist.via}`;
                addCount(totals.assists, key, 1);
            });
            (battle.losses || []).forEach((loss) => {
                addCount(totals.losses, loss.type, 1);
                if (loss.isGeneral) {
                    addCount(totals.losses, `${loss.type} general`, 1);
                }
                totals.apLost += loss.value || 0;
            });
            if (Number.isFinite(battle.bounds)) {
                lengths.push(battle.bounds);
                [battle.defenderArmyId, battle.attackerArmyId].forEach((armyId) => {
                    if (!byId[armyId]) {
                        return;
                    }
                    byId[armyId].games += 1;
                    byId[armyId].turns += battle.bounds;
                });
            }
        });
        if (lengths.length) {
            const total = lengths.reduce((sum, length) => sum + length, 0);
            totals.gameLength = {
                games: lengths.length,
                min: Math.min(...lengths),
                max: Math.max(...lengths),
                total,
                average: total / lengths.length
            };
        }
        Object.values(byId).forEach((army) => {
            army.averageTurns = army.games ? army.turns / army.games : 0;
        });
        return {
            armies: Object.values(byId),
            totals
        };
    }

    return {
        ANALYSIS_BOUND_LIMIT,
        worstGoing,
        captureMove,
        classifyCombat,
        lossRecords,
        rollLegalArmy,
        rollFactionArmies,
        buildPairings,
        buildLimitedPairings,
        summarizeBattles,
        emptyTypeCounts
    };
}));
