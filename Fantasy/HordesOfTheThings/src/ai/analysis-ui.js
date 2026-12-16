(function (root, factory) {
    if (typeof module !== 'undefined' && module.exports) {
        module.exports = factory(
            require('../data.js'),
            require('../setup/blue-noise.js'),
            require('./analysis-stats.js'),
            require('./analysis-game.js'),
            require('./task-pool.js')
        );
        return;
    }
    root.HordesAiAnalysis = factory(
        root.HordesData,
        root.HordesBlueNoise,
        root.HordesAnalysisStats,
        root.HordesAnalysisGame,
        root.HordesTaskPool
    );
}(typeof globalThis !== 'undefined' ? globalThis : this, function (data, blueNoise, stats, analysisGame, taskPool) {
    const PHASE_LABELS = {
        'place-terrain': 'placing terrain',
        'confirm-terrain': 'confirming terrain',
        deploy: 'deploying',
        move: 'moving',
        'ack-computer-move': 'moving',
        'ack-form-up': 'forming up',
        'declare-shots': 'declaring shots',
        'resolve-shooting': 'shooting',
        'resolve-melee': 'melee',
        'ack-combat': 'resolving combat'
    };

    function formatRemaining(ms) {
        const minutes = Math.max(1, Math.round(ms / 60000));
        if (minutes < 90) {
            return `about ${minutes} min left`;
        }
        const hours = Math.floor(minutes / 60);
        const rest = minutes % 60;
        return rest ? `about ${hours}h ${rest}m left` : `about ${hours}h left`;
    }

    function formatElapsed(ms) {
        const totalSeconds = Math.max(0, Math.floor(ms / 1000));
        const hours = Math.floor(totalSeconds / 3600);
        const minutes = Math.floor((totalSeconds % 3600) / 60);
        const seconds = totalSeconds % 60;
        if (hours) {
            return `${hours}h ${minutes}m ${seconds}s`;
        }
        if (minutes) {
            return `${minutes}m ${seconds}s`;
        }
        return `${seconds}s`;
    }

    function elapsedMs(analysis) {
        if (analysis.status === 'running' && analysis.startedAt) {
            return Date.now() - analysis.startedAt;
        }
        return analysis.elapsedMs || 0;
    }

    function clockText(analysis) {
        if (!analysis.startedAt && !analysis.elapsedMs) {
            return '';
        }
        const label = analysis.status === 'running' ? 'so far' : 'total';
        return `${formatElapsed(elapsedMs(analysis))} ${label}`;
    }

    function plannedGamesLabel(analysis) {
        const count = analysis.armies.length;
        if (analysis.matchMode === 'random') {
            const gamesEach = Math.max(1, Math.min(Math.max(count - 1, 1), Number(analysis.gamesPerArmy) || 1));
            return `${count} armies · ${gamesEach} games each · ${Math.floor(count * gamesEach / 2)} games`;
        }
        return `${count} armies · ${count * (count - 1) / 2} games`;
    }

    function armyList(army) {
        return {
            id: army.id,
            faction: army.faction,
            generalType: army.generalType || null,
            counts: { ...(army.counts || {}) },
            points: army.points
        };
    }

    function downloadJson(filename, payload) {
        if (typeof document === 'undefined') {
            return;
        }
        const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(link.href);
    }

    function estimateRemaining(analysis) {
        const progress = analysis.progress || {};
        const elapsed = Date.now() - (analysis.startedAt || Date.now());
        const activeRows = Object.values(progress.active || {}).filter((row) => Number(row.bound) > 0);
        const activeBounds = activeRows.reduce((sum, row) => sum + Number(row.bound), 0);
        const done = (progress.finishedBounds || 0) + activeBounds;
        if (elapsed < 20000 || done < 1) {
            return 'estimating time';
        }
        const finished = progress.current || 0;
        const observed = finished > 0
            ? progress.finishedBounds / finished
            : activeBounds / activeRows.length;
        const left = Math.max(0, (progress.total * Math.max(observed, 1)) - done);
        return formatRemaining((elapsed / done) * left);
    }

    function threadStatus(pool) {
        if (typeof location !== 'undefined' && location.protocol === 'file:') {
            return 'one thread, because this page was opened as a file';
        }
        if (pool && pool.healthy && pool.size) {
            return `${pool.size} games at a time`;
        }
        const reason = typeof taskPool.lastPoolError === 'function' ? taskPool.lastPoolError() : '';
        return reason ? `one thread (${reason})` : 'one thread';
    }

    function turnPhrase(phase) {
        if (phase === 'move' || phase === 'ack-computer-move') {
            return 'to move';
        }
        if (phase === 'deploy') {
            return 'deploying';
        }
        if (phase === 'place-terrain' || phase === 'confirm-terrain') {
            return 'placing terrain';
        }
        if (phase === 'ack-form-up') {
            return 'forming up';
        }
        if (phase === 'declare-shots' || phase === 'resolve-shooting') {
            return 'shooting';
        }
        if (phase === 'resolve-melee' || phase === 'ack-combat') {
            return 'in combat';
        }
        return PHASE_LABELS[phase] || 'playing';
    }

    function formatLiveRow(row) {
        if (!row.turn) {
            return `${row.label} · ${row.detail || 'starting'}`;
        }
        return [
            row.label,
            `${row.turn} ${turnPhrase(row.phase)}`,
            row.bound ? `bound ${row.bound}` : '',
            row.seed ? `seed ${row.seed}` : '',
            `${row.defenderId} ${row.defenderAp || 0} AP lost`,
            `${row.attackerId} ${row.attackerAp || 0} AP lost`
        ].filter(Boolean).join(' · ');
    }

    function paintLiveProgress(host, analysis) {
        const progress = analysis.progress || { current: 0, total: 0, active: {} };
        const label = host.querySelector('[data-analysis-progress]');
        const bar = host.querySelector('[data-analysis-bar]');
        const meter = host.querySelector('[data-analysis-meter]');
        const active = host.querySelector('[data-analysis-active]');
        const clock = host.querySelector('[data-analysis-clock]');
        if (clock) {
            clock.textContent = clockText(analysis);
        }
        if (label && analysis.status === 'running') {
            const threadNote = analysis.threadNote ? ` · ${analysis.threadNote}` : '';
            label.textContent = `${progress.current} of ${progress.total} games finished · ${estimateRemaining(analysis)}${threadNote}`;
        }
        if (bar) {
            const fraction = progress.total ? progress.current / progress.total : 0;
            bar.style.width = `${Math.max(0, Math.min(100, fraction * 100))}%`;
        }
        if (meter) {
            meter.setAttribute('aria-valuenow', String(progress.current || 0));
            meter.setAttribute('aria-valuemax', String(progress.total || 0));
        }
        if (active) {
            const rows = Object.values(progress.active || {});
            active.innerHTML = rows.length
                ? rows.map((row) => `<li>${formatLiveRow(row)}</li>`).join('')
                : '<li>Waiting for the next game</li>';
        }
    }

    function dataTable(headers, records, numericColumns) {
        const numeric = new Set(numericColumns || []);
        const head = headers.map((header, index) => `<th${numeric.has(index) ? ' class="num"' : ''}>${header}</th>`).join('');
        const body = records.length
            ? records.map((cells) => `<tr>${cells.map((cell, index) => `<td${numeric.has(index) ? ' class="num"' : ''}>${cell}</td>`).join('')}</tr>`).join('')
            : `<tr><td colspan="${headers.length}">None</td></tr>`;
        return `<table class="analysis-table"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`;
    }

    function countRecords(map) {
        return Object.entries(map || {})
            .filter(([key]) => key !== '_orders')
            .sort((left, right) => right[1] - left[1] || left[0].localeCompare(right[0]));
    }

    function moveRecords(moves) {
        const records = [];
        ['good', 'bad', 'water'].forEach((terrain) => {
            Object.entries(moves?.[terrain] || {}).forEach(([kind, counts]) => {
                const units = countRecords(counts);
                if (!units.length) {
                    records.push([terrain, kind, 'orders', counts._orders || 0]);
                    return;
                }
                units.forEach(([type, count]) => {
                    records.push([terrain, kind, type, count]);
                });
            });
        });
        return records;
    }

    function renderAnalysisResults(report) {
        const totals = report.totals || {};
        const length = totals.gameLength || {};
        const gamesBySeed = new Map((report.games || []).map((game) => [game.seed, game]));
        const average = Math.round((length.average || 0) * 10) / 10;
        const sections = [
            ['Records', dataTable(
                ['Army', 'General', 'Wins', 'Losses', 'Unfinished', 'Games', 'Win %', 'Avg turns'],
                [...(report.armies || [])]
                    .sort((left, right) => {
                        const leftRate = left.games ? left.wins / left.games : 0;
                        const rightRate = right.games ? right.wins / right.games : 0;
                        return rightRate - leftRate || right.wins - left.wins || left.id.localeCompare(right.id);
                    })
                    .map((army) => [
                        army.id,
                        army.generalType || 'none',
                        army.wins,
                        army.losses,
                        army.unfinished,
                        army.games,
                        army.games ? Math.round(1000 * army.wins / army.games) / 10 : 0,
                        Math.round((army.averageTurns || 0) * 10) / 10
                    ]),
                [2, 3, 4, 5, 6, 7]
            )],
            ['Totals', dataTable(
                ['Stat', 'Value'],
                [
                    ['Games', totals.games || 0],
                    ['Unfinished games', totals.unfinished || 0],
                    ['AP lost', totals.apLost || 0],
                    ['Shortest game', length.min || 0],
                    ['Average game', average],
                    ['Longest game', length.max || 0],
                    ['Player turns', length.total || 0]
                ],
                [1]
            )],
            ['Victories', dataTable(['Condition', 'Games'], countRecords(totals.victories), [1])],
            ['Moves', dataTable(['Going', 'Move', 'Unit', 'Count'], moveRecords(totals.moves), [3])],
            ['Doubles', dataTable(['Unit', 'Count'], countRecords(totals.kills?.double), [1])],
            ['Quick kills', dataTable(['Unit', 'Count'], countRecords(totals.kills?.quick), [1])],
            ['Bad recoils', dataTable(['Unit', 'Count'], countRecords(totals.kills?.recoil), [1])],
            ['Assists', dataTable(['Unit', 'Count'], countRecords(totals.assists), [1])],
            ['Losses', dataTable(['Unit', 'Count'], countRecords(totals.losses), [1])],
            ['Battles', `<div class="analysis-scroll">${dataTable(
                ['Seed', 'Home', 'Away', 'Defender', 'Winner', 'Turns', 'Victory', 'AP lost', 'Play', 'List'],
                (report.battles || []).map((battle) => {
                    const game = gamesBySeed.get(battle.seed) || {};
                    const canReplay = game.homeArmyId && game.awayArmyId;
                    return [
                        battle.seed,
                        game.homeArmyId || '',
                        game.awayArmyId || '',
                        battle.defenderArmyId || '',
                        battle.winnerArmyId || '',
                        battle.bounds,
                        battle.unfinished ? 'unfinished' : (battle.victory || ''),
                        battle.apLost,
                        canReplay ? `<button type="button" data-analysis-replay="${battle.seed}">Play</button>` : '',
                        battle.winnerArmyId
                            ? `<button type="button" data-analysis-winner="${battle.seed}">Winner</button>`
                            : ''
                    ];
                }),
                [0, 5, 7]
            )}</div>`]
        ];
        return `<div class="analysis-results">${sections.map(([title, table]) => `<h2>${title}</h2>${table}`).join('')}</div>`;
    }

    function install(Prototype) {
        Object.assign(Prototype.prototype, {
            beginAiAnalysis() {
                if (!this.state.setup) {
                    this.state.setup = { armies: this.createArmyDrafts() };
                }
                this.state.setupStage = 'ai-analysis';
                this.state.setup.analysis = {
                    armiesPerFaction: 5,
                    matchMode: 'all',
                    gamesPerArmy: 5,
                    armySeed: Math.floor(Math.random() * 1000000000) || 1,
                    armies: [],
                    status: 'review',
                    progress: { current: 0, total: 0 },
                    report: null,
                    error: null,
                    usingWorkers: false,
                    renderKey: 0
                };
                this.rerollAnalysisArmies();
                this.updateStatus('AI analysis. Review the armies, then run the games.');
                if (this.ui?.aiAnalysis) {
                    this.syncUiFromState();
                }
            },

            stopAnalysisClock() {
                if (this._analysisClock) {
                    clearInterval(this._analysisClock);
                    this._analysisClock = null;
                }
            },

            rerollAnalysisArmies() {
                const analysis = this.state.setup?.analysis;
                if (!analysis || analysis.status === 'running') {
                    return;
                }
                this.stopAnalysisClock();
                analysis.startedAt = null;
                analysis.elapsedMs = 0;
                analysis.armySeed = (analysis.armySeed + 1) >>> 0 || 1;
                const random = blueNoise.mulberry32(analysis.armySeed);
                const limitRosters = typeof this.areFactionRostersLimited !== 'function' || this.areFactionRostersLimited();
                const perFaction = Math.max(1, Math.min(12, Number(analysis.armiesPerFaction) || 5));
                analysis.armiesPerFaction = perFaction;
                analysis.armies = stats.rollFactionArmies(data.FACTIONS, perFaction, random, limitRosters);
                analysis.report = null;
                analysis.error = null;
                analysis.status = 'review';
                analysis.renderKey += 1;
                if (this.ui?.aiAnalysis) {
                    this.syncUiFromState();
                }
            },

            cancelAnalysisRun() {
                this._analysisCancel = true;
                taskPool.resetTaskPool();
            },

            downloadAnalysisReport() {
                const analysis = this.state.setup?.analysis;
                const payload = analysis?.report || (analysis?.armies?.length ? {
                    armySeed: analysis.armySeed,
                    armiesPerFaction: analysis.armiesPerFaction,
                    matchMode: analysis.matchMode,
                    gamesPerArmy: analysis.gamesPerArmy,
                    armies: analysis.armies
                } : null);
                if (!payload) {
                    return;
                }
                downloadJson('hordes-ai-analysis.json', payload);
            },

            analysisArmyById(armyId) {
                const analysis = this.state.setup?.analysis;
                const armies = analysis?.report?.armies || analysis?.armies || [];
                return armies.find((army) => army.id === armyId) || null;
            },

            downloadWinningArmy(seed) {
                const battle = (this.state.setup?.analysis?.report?.battles || []).find((entry) => entry.seed === seed);
                const army = battle?.winnerArmyId ? this.analysisArmyById(battle.winnerArmyId) : null;
                if (!army) {
                    return;
                }
                downloadJson(`hordes-army-${army.id}.json`, armyList(army));
            },

            openAnalysisReplay(seed) {
                const report = this.state.setup?.analysis?.report;
                const game = (report?.games || []).find((entry) => entry.seed === seed);
                const home = game ? this.analysisArmyById(game.homeArmyId) : null;
                const away = game ? this.analysisArmyById(game.awayArmyId) : null;
                if (!home || !away || typeof window === 'undefined') {
                    return;
                }
                const payload = {
                    seed,
                    home: armyList(home),
                    away: armyList(away)
                };
                const url = new URL(window.location.href);
                url.hash = `competition=${encodeURIComponent(JSON.stringify(payload))}`;
                window.open(url.toString(), '_blank');
            },

            async startAnalysisRun() {
                const analysis = this.state.setup?.analysis;
                if (!analysis || analysis.status === 'running' || analysis.armies.length < 2) {
                    return;
                }
                const byId = new Map(analysis.armies.map((army) => [army.id, army]));
                const gamesEach = Math.max(1, Math.min(analysis.armies.length - 1, Number(analysis.gamesPerArmy) || 5));
                analysis.gamesPerArmy = gamesEach;
                const pairings = analysis.matchMode === 'random'
                    ? stats.buildLimitedPairings(analysis.armies, gamesEach, Math.random)
                    : stats.buildPairings(analysis.armies, Math.random);
                const games = pairings.map((game) => ({
                    seed: game.seed,
                    home: byId.get(game.homeId),
                    away: byId.get(game.awayId),
                    boundLimit: stats.ANALYSIS_BOUND_LIMIT
                }));
                analysis.status = 'running';
                analysis.error = null;
                analysis.startedAt = Date.now();
                analysis.elapsedMs = 0;
                this.stopAnalysisClock();
                this._analysisClock = setInterval(() => {
                    const host = this.ui?.aiAnalysisBody;
                    const current = this.state.setup?.analysis;
                    if (!host || !current || current.status !== 'running') {
                        this.stopAnalysisClock();
                        return;
                    }
                    paintLiveProgress(host, current);
                }, 1000);
                analysis.threadNote = 'starting threads';
                analysis.progress = { current: 0, total: games.length, active: {}, finishedBounds: 0 };
                analysis.renderKey += 1;
                this._analysisCancel = false;
                this.syncUiFromState();
                const pool = await taskPool.prepareTaskPool();
                analysis.usingWorkers = Boolean(pool && pool.healthy);
                analysis.threadNote = threadStatus(pool);
                this.renderAiAnalysis();
                const battles = new Array(games.length);
                const yieldStep = () => new Promise((resolve) => setTimeout(resolve, 0));
                let mainChain = Promise.resolve();
                const runOnMain = (game, onProgress) => {
                    const run = mainChain.then(() => analysisGame.run(this.constructor, game, {
                        onStep: yieldStep,
                        onProgress,
                        shouldStop: () => this._analysisCancel
                    }));
                    mainChain = run.then(() => {}, () => {});
                    return run;
                };
                let cursor = 0;
                const takeNext = async () => {
                    while (cursor < games.length && !this._analysisCancel) {
                        const index = cursor;
                        cursor += 1;
                        const game = games[index];
                        const onProgress = (info) => {
                            const slot = analysis.progress.active[index];
                            if (!slot) {
                                return;
                            }
                            slot.phase = info.phase;
                            slot.bound = info.bound || 0;
                            slot.turn = info.turn || '';
                            slot.defenderId = info.defenderId || slot.defenderId;
                            slot.attackerId = info.attackerId || slot.attackerId;
                            slot.defenderAp = info.defenderAp || 0;
                            slot.attackerAp = info.attackerAp || 0;
                            this.renderAiAnalysis();
                        };
                        analysis.progress.active[index] = {
                            label: `${game.home.id} vs ${game.away.id}`,
                            detail: 'starting',
                            defenderId: game.home.id,
                            attackerId: game.away.id,
                            defenderAp: 0,
                            attackerAp: 0,
                            bound: 0,
                            seed: game.seed
                        };
                        this.renderAiAnalysis();
                        let battle = null;
                        try {
                            if (pool && pool.healthy) {
                                try {
                                    battle = await pool.runGame(game, onProgress);
                                } catch (error) {
                                    if (this._analysisCancel) {
                                        battle = { cancelled: true };
                                    } else if (!pool.healthy) {
                                        analysis.usingWorkers = false;
                                        analysis.threadNote = threadStatus(null);
                                    }
                                }
                            }
                            if (!battle) {
                                battle = await runOnMain(game, onProgress);
                            }
                        } finally {
                            delete analysis.progress.active[index];
                        }
                        if (battle?.cancelled) {
                            this.renderAiAnalysis();
                            return;
                        }
                        battles[index] = battle;
                        analysis.progress.finishedBounds += battle.bounds || 0;
                        analysis.progress.current = battles.filter(Boolean).length;
                        this.renderAiAnalysis();
                    }
                };
                const concurrency = pool && pool.healthy ? pool.size : 1;
                await Promise.all(Array.from({ length: Math.min(concurrency, games.length) }, () => takeNext()));
                this.stopAnalysisClock();
                analysis.elapsedMs = Date.now() - analysis.startedAt;
                if (this._analysisCancel) {
                    analysis.status = 'cancelled';
                } else if (analysis.status === 'running') {
                    analysis.status = 'done';
                }
                const finishedBattles = battles.filter(Boolean);
                const summary = stats.summarizeBattles(analysis.armies, finishedBattles);
                analysis.report = {
                    armySeed: analysis.armySeed,
                    armiesPerFaction: analysis.armiesPerFaction,
                    matchMode: analysis.matchMode,
                    gamesPerArmy: analysis.matchMode === 'random' ? analysis.gamesPerArmy : null,
                    boundLimit: stats.ANALYSIS_BOUND_LIMIT,
                    usingWorkers: analysis.usingWorkers,
                    games: games.map((game) => ({
                        seed: game.seed,
                        homeArmyId: game.home.id,
                        awayArmyId: game.away.id
                    })),
                    armies: summary.armies,
                    totals: summary.totals,
                    battles: finishedBattles
                };
                analysis.renderKey += 1;
                this.updateStatus(analysis.status === 'cancelled'
                    ? 'AI analysis cancelled.'
                    : `AI analysis finished ${finishedBattles.length} games.`);
                this.syncUiFromState();
            },

            renderAiAnalysis() {
                const host = this.ui?.aiAnalysisBody;
                const analysis = this.state.setup?.analysis;
                if (!host || !analysis) {
                    return;
                }
                const progress = host.querySelector('[data-analysis-progress]');
                if (host.dataset.renderKey === String(analysis.renderKey) && progress) {
                    paintLiveProgress(host, analysis);
                    return;
                }
                host.dataset.renderKey = String(analysis.renderKey);
                const roster = dataTable(
                    ['Army', 'General', 'Force'],
                    analysis.armies.map((army) => [army.id, army.generalType || 'none', Object.entries(army.counts || {}).map(([type, count]) => `${type} ${count}`).join(', ')])
                );
                const report = analysis.report;
                const results = report ? renderAnalysisResults(report) : '';
                const running = analysis.status === 'running';
                const clock = clockText(analysis);
                host.innerHTML = `
                    ${clock ? `<p class="analysis-clock" data-analysis-clock>${clock}</p>` : '<p class="analysis-clock" data-analysis-clock hidden></p>'}
                    <div class="analysis-controls">
                        <label>Armies per faction
                            <input data-analysis-count type="number" min="1" max="12" value="${analysis.armiesPerFaction}"${running ? ' disabled' : ''}>
                        </label>
                        <label>Matches
                            <select data-analysis-matches${running ? ' disabled' : ''}>
                                <option value="all"${analysis.matchMode === 'random' ? '' : ' selected'}>Every army</option>
                                <option value="random"${analysis.matchMode === 'random' ? ' selected' : ''}>Random games</option>
                            </select>
                        </label>
                        <label data-analysis-games-label${analysis.matchMode === 'random' ? '' : ' hidden'}>Games per army
                            <input data-analysis-games type="number" min="1" max="${Math.max(analysis.armies.length - 1, 1)}" value="${analysis.gamesPerArmy}"${running ? ' disabled' : ''}>
                        </label>
                        <button type="button" data-analysis-action="reroll"${running ? ' disabled' : ''}>Reroll armies</button>
                        <button type="button" data-analysis-action="run"${running ? ' disabled' : ''}>Run games</button>
                        <button type="button" data-analysis-action="cancel"${running ? '' : ' disabled'}>Cancel</button>
                        <button type="button" data-analysis-action="download"${analysis.armies.length ? '' : ' disabled'}>Download JSON</button>
                    </div>
                    <p data-analysis-progress>${running
                        ? `${analysis.progress.current} of ${analysis.progress.total} games finished · ${estimateRemaining(analysis)}${analysis.threadNote ? ` · ${analysis.threadNote}` : ''}`
                        : plannedGamesLabel(analysis)}</p>
                    ${running ? `
                        <div class="analysis-meter" data-analysis-meter role="progressbar" aria-valuemin="0" aria-valuemax="${analysis.progress.total}" aria-valuenow="${analysis.progress.current}">
                            <span data-analysis-bar></span>
                        </div>
                        <ul class="analysis-active" data-analysis-active></ul>
                    ` : ''}
                    <p class="analysis-note">The armies are rolled once and then stay fixed. Every army pairs each list with every other list. Random games gives each army that many matches, against opponents drawn at random. When the count cannot come out even, one army plays one game fewer. Each game has its own seed, saved with the battle, which chooses the defender, the terrain, and the dice. Play opens that battle in a new AI Competition tab. Winner saves the winning list as JSON. The board stays on this screen. A game still going after ${stats.ANALYSIS_BOUND_LIMIT} player turns, with no victory, is left unfinished. Open this page from a local server if the run says it is on one thread.</p>
                    ${analysis.error ? `<p>${analysis.error}</p>` : ''}
                    <div class="analysis-scroll">${roster}</div>
                    ${results}
                `;
                const countInput = host.querySelector('[data-analysis-count]');
                countInput?.addEventListener('change', () => {
                    analysis.armiesPerFaction = Math.max(1, Math.min(12, Number(countInput.value) || 5));
                    this.rerollAnalysisArmies();
                });
                host.querySelector('[data-analysis-matches]')?.addEventListener('change', (event) => {
                    analysis.matchMode = event.target.value === 'random' ? 'random' : 'all';
                    analysis.renderKey += 1;
                    this.renderAiAnalysis();
                });
                host.querySelector('[data-analysis-games]')?.addEventListener('change', (event) => {
                    const cap = Math.max(analysis.armies.length - 1, 1);
                    analysis.gamesPerArmy = Math.max(1, Math.min(cap, Number(event.target.value) || 1));
                    analysis.renderKey += 1;
                    this.renderAiAnalysis();
                });
                host.querySelectorAll('[data-analysis-action]').forEach((button) => {
                    button.addEventListener('click', () => {
                        const action = button.dataset.analysisAction;
                        if (action === 'reroll') {
                            this.rerollAnalysisArmies();
                        } else if (action === 'run') {
                            void this.startAnalysisRun();
                        } else if (action === 'cancel') {
                            this.cancelAnalysisRun();
                        } else if (action === 'download') {
                            this.downloadAnalysisReport();
                        }
                    });
                });
                host.querySelectorAll('[data-analysis-replay]').forEach((button) => {
                    button.addEventListener('click', () => {
                        this.openAnalysisReplay(Number(button.dataset.analysisReplay));
                    });
                });
                host.querySelectorAll('[data-analysis-winner]').forEach((button) => {
                    button.addEventListener('click', () => {
                        this.downloadWinningArmy(Number(button.dataset.analysisWinner));
                    });
                });
            }
        });
    }

    return { install };
}));
