(function (root, factory) {
    if (typeof module !== 'undefined' && module.exports) {
        module.exports = factory(
            require('../data.js'),
            require('./move.js'),
            require('./analysis-stats.js'),
            require('../setup/blue-noise.js')
        );
        return;
    }
    root.HordesAnalysisGame = factory(root.HordesData, root.HordesMoveAi, root.HordesAnalysisStats, root.HordesBlueNoise);
}(typeof globalThis !== 'undefined' ? globalThis : this, function (data, moveAi, stats, blueNoise) {
    function dummyCtx() {
        const ctx = new Proxy({}, {
            get() {
                return () => ctx;
            }
        });
        return ctx;
    }

    function dummyNode() {
        const node = {
            hidden: true,
            textContent: '',
            innerHTML: '',
            value: '',
            disabled: false,
            checked: false,
            style: { setProperty() {} },
            classList: {
                toggle() {},
                add() {},
                remove() {},
                contains() { return false; }
            },
            dataset: {},
            options: [],
            children: [],
            addEventListener() {},
            removeEventListener() {},
            appendChild(child) { return child; },
            append() {},
            querySelector() { return dummyNode(); },
            querySelectorAll() { return []; },
            getContext() { return dummyCtx(); },
            getBoundingClientRect() { return { left: 0, top: 0, width: 600, height: 600 }; },
            setPointerCapture() {},
            hasPointerCapture() { return false; },
            releasePointerCapture() {},
            width: 600,
            height: 600,
            clientWidth: 600,
            clientHeight: 600
        };
        return node;
    }

    function dummyUi() {
        const nodes = {};
        return new Proxy(nodes, {
            get(target, key) {
                if (key === 'then') {
                    return undefined;
                }
                if (!Object.prototype.hasOwnProperty.call(target, key)) {
                    target[key] = dummyNode();
                }
                return target[key];
            }
        });
    }

    function createHeadless(Prototype) {
        const app = Object.create(Prototype.prototype);
        app.ui = dummyUi();
        app.canvas = app.ui.boardCanvas;
        app.ctx = dummyCtx();
        app.terrainCtx = dummyCtx();
        app.deploymentCtx = dummyCtx();
        app.unitAssetCache = new Map();
        app.nextUnitId = 1;
        app.state = Prototype.prototype.createInitialState.call(app);
        app.resetControllerRuntime();
        app._skipControllerDelay = true;
        app._analysisMoveLog = [];
        app._analysisCombatLog = { kills: [], assists: [], losses: [] };
        app._analysisBounds = 0;
        app.syncUiFromState = () => {};
        app.requestRender = () => {};
        app.render = () => {};
        app.renderTerrainPlacement = () => {};
        app.renderUnitDeployment = () => {};
        app.updateStatus = () => {};
        app.setComputerThinking = () => {};
        app.clearComputerThinking = () => {};
        app.scheduleControllerAction = () => {};
        app.notifyController = () => {};
        app.syncControllerHud = () => {};
        app.syncAiMoveOverlay = () => {};
        app.hostSelectionPanel = () => {};
        app.recordAnalysisCombat = function recordAnalysisCombat(phase, result) {
            const notes = stats.classifyCombat(phase, result, this.state.units);
            this._analysisCombatLog.kills.push(...notes.kills);
            this._analysisCombatLog.assists.push(...notes.assists);
            this._analysisCombatLog.losses.push(...stats.lossRecords(result));
        };
        app.captureAnalysisMove = function captureAnalysisMove(suggestion) {
            return stats.captureMove(suggestion, this.state.units, this.state.terrain);
        };
        return app;
    }

    function apLostByPlayer(app) {
        const totals = { 'player-1': 0, 'player-2': 0 };
        (app._analysisCombatLog?.losses || []).forEach((loss) => {
            if (Object.prototype.hasOwnProperty.call(totals, loss.playerId)) {
                totals[loss.playerId] += loss.value || 0;
            }
        });
        return totals;
    }

    function armyForPlayer(job, playerId) {
        if (playerId === 'player-1') {
            return job.defender.id;
        }
        if (playerId === 'player-2') {
            return job.attacker.id;
        }
        return null;
    }

    function withArmy(records, job) {
        return (records || []).map((record) => ({
            ...record,
            armyId: armyForPlayer(job, record.playerId)
        }));
    }

    function buildReport(app, job, extra = {}) {
        const victory = app.state.victory;
        const unfinished = Boolean(app._analysisUnfinished) || !victory;
        return {
            seed: job.seed,
            defenderArmyId: job.defender.id,
            attackerArmyId: job.attacker.id,
            winnerArmyId: unfinished ? null : armyForPlayer(job, victory.winnerPlayerId),
            loserArmyId: unfinished ? null : armyForPlayer(job, victory.loserPlayerId),
            victory: unfinished ? null : (victory.reasonId || 'casualty-lead'),
            unfinished,
            bounds: app._analysisBounds || 0,
            reached: app.state.setupStage,
            unitCount: (app.state.units || []).length,
            moves: app._analysisMoveLog || [],
            kills: withArmy(app._analysisCombatLog?.kills, job),
            assists: withArmy(app._analysisCombatLog?.assists, job),
            losses: withArmy(app._analysisCombatLog?.losses, job),
            apLost: (app._analysisCombatLog?.losses || []).reduce((sum, loss) => sum + (loss.value || 0), 0),
            ...extra
        };
    }

    function installArmies(app, job) {
        data.PLAYER_IDS.forEach((playerId) => {
            const army = playerId === 'player-1' ? job.defender : job.attacker;
            app.state.players[playerId] = {
                id: playerId,
                colorId: playerId === 'player-1' ? 'blue' : 'red',
                faction: army.faction,
                controller: 'computer'
            };
            app.getArmyDraft(playerId).counts = { ...army.counts };
            app.getArmyDraft(playerId).generalType = army.generalType || null;
            app.getArmyDraft(playerId).random = false;
        });
        app.state.setup.defenderChoice = 'player-1';
        app.state.setup.gameMode = 'ai-analysis';
        app.state.setup.confirmation = 'armies';
        app.state.mode = 'edit';
    }

    function settleSides(job, random) {
        if (job.defender && job.attacker) {
            return job;
        }
        const defender = random() < 0.5 ? job.home : job.away;
        const attacker = defender === job.home ? job.away : job.home;
        return { ...job, defender, attacker };
    }

    async function run(Prototype, job, options = {}) {
        const random = blueNoise.mulberry32((job.seed || 1) >>> 0);
        const settled = settleSides(job, random);
        const previousRandom = Math.random;
        Math.random = random;
        const app = createHeadless(Prototype);
        try {
            installArmies(app, settled);
            if (!app.canAcceptArmies()) {
                return buildReport(app, settled, {
                    unfinished: true,
                    error: 'The armies were not legal 24 AP lists.'
                });
            }
            app.confirmSetupStage();
            const limit = job.boundLimit || stats.ANALYSIS_BOUND_LIMIT;
            const advance = app.advanceToNextTurn.bind(app);
            app.advanceToNextTurn = function boundedAdvance() {
                app._analysisBounds += 1;
                if (app._analysisBounds >= limit) {
                    app._analysisUnfinished = true;
                    return;
                }
                return advance();
            };
            let stalls = 0;
            let steps = 0;
            while (!app.isGameOver() && !app._analysisUnfinished && !options.shouldStop?.() && steps < 8000) {
                if (options.stopAt === 'game-start' && app.state.setupStage === 'game') {
                    break;
                }
                const decision = app.getPendingControllerDecision();
                if (!decision) {
                    stalls += 1;
                    if (stalls > 8) {
                        return buildReport(app, settled, {
                            unfinished: true,
                            error: 'The game stopped before a victory.'
                        });
                    }
                    continue;
                }
                stalls = 0;
                steps += 1;
                const actor = decision.playerId === 'player-1' ? settled.defender : settled.attacker;
                const losses = apLostByPlayer(app);
                options.onProgress?.({
                    stage: app.state.setupStage,
                    phase: decision.kind,
                    bound: app.state.setupStage === 'game' ? (app._analysisBounds || 0) + 1 : 0,
                    turn: actor ? `${decision.playerId === 'player-1' ? 'Blue' : 'Red'} · ${actor.id}` : '',
                    defenderId: settled.defender.id,
                    attackerId: settled.attacker.id,
                    defenderAp: losses['player-1'],
                    attackerAp: losses['player-2']
                });
                await app.performComputerDecision(decision);
                if (options.onStep) {
                    await options.onStep();
                }
            }
            if (options.shouldStop?.()) {
                return buildReport(app, settled, { unfinished: true, cancelled: true });
            }
            return buildReport(app, settled);
        } catch (error) {
            return buildReport(app, settled, {
                unfinished: true,
                error: String(error && error.stack ? error.stack : error)
            });
        } finally {
            Math.random = previousRandom;
        }
    }

    function reviveContext(raw) {
        return {
            units: raw.units,
            terrain: raw.terrain,
            activePlayerId: raw.activePlayerId,
            remainingMoves: raw.remainingMoves,
            snapEnabled: raw.snapEnabled !== false,
            reserveUnits: raw.reserveUnits || [],
            getPlayerId: (unit) => unit.playerId,
            getHomeEdge: (playerId) => raw.homeEdgeByPlayerId?.[playerId] || null
        };
    }

    function scoreCandidates(rawContext, candidates) {
        const context = reviveContext(rawContext);
        const forwardCache = new Map();
        return (candidates || [])
            .map((candidate) => moveAi.simulateMoveCandidate(context, candidate, forwardCache))
            .filter(Boolean);
    }

    return {
        createHeadless,
        run,
        scoreCandidates
    };
}));
