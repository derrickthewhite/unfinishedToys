(function (root) {
    function readCompetitionReplay() {
        const hash = root.location && root.location.hash || '';
        const prefix = '#competition=';
        if (!hash.startsWith(prefix)) {
            return null;
        }
        try {
            const replay = JSON.parse(decodeURIComponent(hash.slice(prefix.length)));
            if (!replay || !replay.seed || !replay.home || !replay.away) {
                return null;
            }
            return replay;
        } catch (error) {
            return null;
        }
    }

    root.addEventListener('DOMContentLoaded', function () {
        root.hordesPrototype = new root.HordesPrototypeApp.HordesPrototype();
        const replay = readCompetitionReplay();
        if (replay && typeof root.hordesPrototype.beginCompetitionReplay === 'function') {
            root.hordesPrototype.beginCompetitionReplay(replay);
        }
    });
}(typeof globalThis !== 'undefined' ? globalThis : this));