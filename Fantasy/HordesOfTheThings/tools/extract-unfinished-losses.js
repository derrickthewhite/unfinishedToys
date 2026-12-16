const fs = require('fs');

const source = process.argv[2] || 'C:/Users/derri/Downloads/hordes-ai-analysis.json';
const destination = process.argv[3] || source.replace(/\.json$/i, '.unfinished-losses.json');

function sideRecord(losses) {
    const byType = {};
    losses.forEach((loss) => {
        const key = loss.isGeneral ? `${loss.type} general` : loss.type;
        byType[key] = (byType[key] || 0) + 1;
    });
    return {
        count: losses.length,
        ap: losses.reduce((sum, loss) => sum + (loss.value || 0), 0),
        byType,
        units: losses.map((loss) => ({
            type: loss.type,
            value: loss.value || 0,
            isGeneral: Boolean(loss.isGeneral)
        }))
    };
}

function lossesFor(battle, armyId, playerId) {
    return (battle.losses || []).filter((loss) => (
        loss.armyId ? loss.armyId === armyId : loss.playerId === playerId
    ));
}

const report = JSON.parse(fs.readFileSync(source, 'utf8'));
const games = (report.battles || [])
    .filter((battle) => battle.unfinished)
    .map((battle) => ({
        seed: battle.seed,
        bounds: battle.bounds,
        defender: battle.defenderArmyId,
        attacker: battle.attackerArmyId,
        defenderLosses: sideRecord(lossesFor(battle, battle.defenderArmyId, 'player-1')),
        attackerLosses: sideRecord(lossesFor(battle, battle.attackerArmyId, 'player-2'))
    }));

fs.writeFileSync(destination, JSON.stringify({
    source,
    unfinished: games.length,
    games
}, null, 2));

console.log(`${games.length} unfinished games`);
console.log('seed\tdefender\tdefender AP\tattacker\tattacker AP');
games.forEach((game) => {
    console.log([
        game.seed,
        game.defender,
        game.defenderLosses.ap,
        game.attacker,
        game.attackerLosses.ap
    ].join('\t'));
});
console.log(`Wrote ${destination}`);
