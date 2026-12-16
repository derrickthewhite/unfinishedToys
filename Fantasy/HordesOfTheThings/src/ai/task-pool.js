(function (root, factory) {
    if (typeof module !== 'undefined' && module.exports) {
        module.exports = factory();
        return;
    }
    root.HordesTaskPool = factory();
}(typeof globalThis !== 'undefined' ? globalThis : this, function () {
    const SCORE_CHUNK = 4;

    let lastPoolError = '';

    function reportedCores() {
        return typeof navigator !== 'undefined' && Number.isFinite(navigator.hardwareConcurrency)
            ? navigator.hardwareConcurrency
            : 1;
    }

    function workerCount() {
        if (typeof Worker === 'undefined') {
            return 0;
        }
        const cores = reportedCores();
        if (cores < 2) {
            return 0;
        }
        return Math.max(1, Math.min(cores - 1, 12));
    }

    function scriptUrl() {
        if (typeof document !== 'undefined' && document.baseURI) {
            try {
                return new URL('src/ai/analysis-worker.js', document.baseURI).href;
            } catch (error) {
                lastPoolError = String(error && error.message ? error.message : error);
            }
        }
        return 'src/ai/analysis-worker.js';
    }

    function createTaskPool(scriptUrl) {
        const count = workerCount();
        if (!count) {
            if (reportedCores() < 2) {
                lastPoolError = 'The browser reported one core';
            }
            return null;
        }
        const workers = [];
        try {
            for (let index = 0; index < count; index += 1) {
                workers.push(new Worker(scriptUrl));
            }
        } catch (error) {
            lastPoolError = String(error && error.message ? error.message : error);
            workers.forEach((worker) => worker.terminate());
            return null;
        }
        const pool = {
            size: workers.length,
            healthy: true,
            fail(error) {
                pool.healthy = false;
                pool.lastError = String(error && error.message ? error.message : error || 'worker failed');
                workers.forEach((worker) => {
                    try {
                        worker.terminate();
                    } catch (terminateError) {
                        pool.lastError = String(terminateError && terminateError.message ? terminateError.message : terminateError);
                    }
                });
            },
            stop() {
                pool.healthy = false;
                pool.lastError = 'cancelled';
                workers.forEach((worker) => {
                    try {
                        worker.terminate();
                    } catch (terminateError) {
                        pool.lastError = String(terminateError && terminateError.message ? terminateError.message : terminateError);
                    }
                });
                queues.forEach((queue) => {
                    queue.splice(0).forEach((entry) => {
                        if (!entry.settled) {
                            entry.settled = true;
                            entry.reject(new Error('cancelled'));
                        }
                    });
                });
            }
        };
        let cursor = 0;
        const queues = workers.map(() => []);
        workers.forEach((worker, index) => {
            worker.onmessage = (event) => {
                const pending = queues[index][0];
                if (!pending || pending.settled || pending.id !== event.data?.id) {
                    return;
                }
                if (event.data.progress) {
                    pending.onProgress?.(event.data.progress);
                    return;
                }
                queues[index].shift();
                pending.settled = true;
                if (event.data.ok) {
                    pending.resolve(event.data.result);
                } else {
                    pending.reject(new Error(event.data.error || 'worker failed'));
                }
                const next = queues[index][0];
                if (next) {
                    worker.postMessage(next.message);
                }
            };
            worker.onerror = (event) => {
                const message = event?.message || 'A worker stopped';
                pool.lastError = message;
                lastPoolError = message;
                const pending = queues[index].shift();
                if (pending && !pending.settled) {
                    pending.settled = true;
                    pending.reject(new Error(message));
                }
                queues[index].splice(0).forEach((entry) => {
                    if (!entry.settled) {
                        entry.settled = true;
                        entry.reject(new Error(message));
                    }
                });
                try {
                    worker.terminate();
                } catch (terminateError) {
                    lastPoolError = String(terminateError && terminateError.message ? terminateError.message : terminateError);
                }
                workers[index] = null;
                if (!workers.some(Boolean)) {
                    pool.healthy = false;
                }
            };
        });

        function nextLiveIndex() {
            const live = [];
            workers.forEach((worker, index) => {
                if (worker) {
                    live.push(index);
                }
            });
            if (!live.length) {
                pool.healthy = false;
                return -1;
            }
            const index = live[cursor % live.length];
            cursor += 1;
            return index;
        }

        function dispatch(message, onProgress) {
            if (!pool.healthy) {
                return Promise.reject(new Error(pool.lastError || lastPoolError || 'workers unavailable'));
            }
            const index = nextLiveIndex();
            if (index < 0) {
                return Promise.reject(new Error(pool.lastError || lastPoolError || 'workers unavailable'));
            }
            const id = `${Date.now()}-${cursor}`;
            return new Promise((resolve, reject) => {
                const entry = { id, message: { ...message, id }, resolve, reject, onProgress };
                queues[index].push(entry);
                if (queues[index].length === 1) {
                    workers[index].postMessage(entry.message);
                }
            });
        }

        pool.runGame = (job, onProgress) => dispatch({ type: 'run-game', job }, onProgress);
        pool.ping = () => new Promise((resolve, reject) => {
            const timer = setTimeout(() => {
                reject(new Error(pool.lastError || lastPoolError || 'The worker did not start'));
            }, 15000);
            dispatch({ type: 'ping' }).then((value) => {
                clearTimeout(timer);
                resolve(value);
            }, (error) => {
                clearTimeout(timer);
                reject(error);
            });
        });
        pool.scoreCandidates = async (context, candidates) => {
            if (!candidates.length) {
                return [];
            }
            const chunks = [];
            for (let index = 0; index < candidates.length; index += SCORE_CHUNK) {
                chunks.push(candidates.slice(index, index + SCORE_CHUNK));
            }
            const scored = await Promise.all(chunks.map((chunk) => dispatch({
                type: 'score-candidates',
                context,
                candidates: chunk
            })));
            return scored.flat();
        };
        return pool;
    }

    let poolState = { tried: false, pool: null };

    function getTaskPool() {
        if (typeof globalThis !== 'undefined' && globalThis.hordesDisableTaskPool) {
            return null;
        }
        if (poolState.tried) {
            return poolState.pool && poolState.pool.healthy ? poolState.pool : null;
        }
        poolState.tried = true;
        const pool = createTaskPool(scriptUrl());
        poolState.pool = pool;
        if (typeof globalThis !== 'undefined') {
            globalThis.hordesTaskPool = pool;
        }
        return pool;
    }

    function prepareTaskPool() {
        const pool = getTaskPool();
        if (!pool || typeof pool.ping !== 'function') {
            return Promise.resolve(null);
        }
        return pool.ping().then(() => pool).catch((error) => {
            lastPoolError = String(error && error.message ? error.message : error);
            if (typeof pool.stop === 'function') {
                pool.stop();
            }
            poolState = { tried: true, pool: null };
            if (typeof globalThis !== 'undefined') {
                globalThis.hordesTaskPool = null;
            }
            return null;
        });
    }

    function resetTaskPool() {
        if (poolState.pool && typeof poolState.pool.stop === 'function') {
            poolState.pool.stop();
        }
        poolState = { tried: false, pool: null };
        if (typeof globalThis !== 'undefined') {
            globalThis.hordesTaskPool = null;
        }
    }

    return {
        workerCount,
        createTaskPool,
        getTaskPool,
        prepareTaskPool,
        resetTaskPool,
        lastPoolError() {
            return lastPoolError;
        }
    };
}));
