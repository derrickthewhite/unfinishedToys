importScripts(
    '../base-footprints.js',
    '../data.js',
    '../geometry.js',
    '../rules/core.js',
    '../rules/terrain.js',
    '../rules/recoil.js',
    '../rules/melee.js',
    '../rules/shooting.js',
    '../rules/form-up.js',
    '../rules/movement.js',
    '../rules/rank-dress.js',
    '../rules/index.js',
    '../history.js',
    '../formation.js',
    '../setup/terrain-placement.js',
    '../setup/army-builder.js',
    '../setup/blue-noise.js',
    '../setup/modes.js',
    '../persistence.js',
    '../setup/game-settings.js',
    '../board/input.js',
    '../board/camera.js',
    '../board/pointer.js',
    '../board/handles.js',
    '../board/draft.js',
    '../board/interaction.js',
    '../board/render.js',
    '../game-flow.js',
    '../reserve.js',
    '../lurkers.js',
    '../setup/camera.js',
    '../setup/unit-deployment.js',
    '../ai/deploy.js',
    '../ai/move-score.js',
    '../ai/move-candidates.js',
    '../ai/move-simulate.js',
    '../ai/move-apply.js',
    '../ai/move.js',
    '../ai/shooting.js',
    '../ai-evaluation.js',
    '../controller.js',
    '../selection-panel.js',
    '../victory.js',
    'analysis-stats.js',
    'analysis-game.js',
    'task-pool.js',
    'analysis-ui.js',
    '../app.js'
);

self.hordesDisableTaskPool = true;

self.onmessage = async (event) => {
    const message = event.data || {};
    try {
        let result = null;
        if (message.type === 'ping') {
            result = true;
        } else if (message.type === 'run-game') {
            result = await self.HordesAnalysisGame.run(self.HordesPrototypeApp.HordesPrototype, message.job, {
                onProgress(info) {
                    self.postMessage({ id: message.id, progress: info });
                }
            });
        } else if (message.type === 'score-candidates') {
            result = self.HordesAnalysisGame.scoreCandidates(message.context, message.candidates);
        } else {
            throw new Error(`Unknown analysis task: ${message.type || 'missing'}`);
        }
        self.postMessage({ id: message.id, ok: true, result });
    } catch (error) {
        self.postMessage({
            id: message.id,
            ok: false,
            error: String(error && error.stack ? error.stack : error)
        });
    }
};
