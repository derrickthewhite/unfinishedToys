(function (root, factory) {
    if (typeof module !== 'undefined' && module.exports) {
        module.exports = factory(root);
        return;
    }
    root.HordesData = factory(root);
}(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
    const baseFootprints = (typeof module !== 'undefined' && module.exports)
        ? require('./base-footprints.js')
        : root.HordesBaseFootprints;
    const BOARD_SIZE = 600;
    const UNIT_WIDTH = 40;
    const MM_GRID = 40;
    const MM_PER_PACE = 0.25;
    const RANK_TOLERANCE = 8;
    const FILE_TOLERANCE = 8;
    const FORMATION_GAP_TOLERANCE = 10;
    const HANDLE_RADIUS = 9;
    const DRAG_THRESHOLD = 4;
    const PATH_SAMPLES = 24;
    const COLLISION_EPSILON = 0.15;
    const RANK_DRESS_MAX_TRAVEL = 10;
    const RANK_DRESS_ANGLE_TOLERANCE = 0.12;
    const RANK_DRESS_MAJORITY_FRACTION = 0.4;
    const FORM_UP_DISTANCE = 10;
    const ZONE_OF_CONTROL_SIZE = 40;
    const FORM_UP_SIDE_APPROACH_TOLERANCE = 2;
    const FORM_UP_SPLIT_ANGLE_DEGREES = 5; // this is not supposed to be 15 computer!
    const FORM_UP_SPLIT_ANGLE = FORM_UP_SPLIT_ANGLE_DEGREES * (Math.PI / 180);
    const FORM_UP_MAX_TURN_DEGREES = 15;
    const FORM_UP_MAX_TURN = FORM_UP_MAX_TURN_DEGREES * (Math.PI / 180);
    const SNAP_DISTANCE = 6;
    const SNAP_COLLISION_DISTANCE = 18;
    const SNAP_PARALLEL_ANGLE = Math.PI / 24;
    const SNAP_ANGLE_LIMIT_DEGREES = 10;
    const SNAP_ANGLE_LIMIT = SNAP_ANGLE_LIMIT_DEGREES * (Math.PI / 180);
    const SHOOTING_RANGE_PACES = 200;
    const SHOOTING_BOX_WIDTH = 120;
    const ROUGH_LOS_ALLOWANCE_PACES = 50;
    const RESERVE_COLUMNS = 6;
    const RESERVE_ROWS = 4;
    const RESERVE_SLOT_SIZE = 40;
    const RESERVE_SLOT_GAP = 4;
    const RESERVE_PADDING = 8;
    const RESERVE_BOARD_GAP = 24;
    const RESERVE_CAPACITY = 24;
    const RESERVE_RECYCLE_TYPES = Object.freeze(['Horde']);
    const LURKER_TYPES = Object.freeze(['Lurkers']);
    const LURKER_ISOLATION_PACES = 600;
    const LURKER_AMBUSH_ZONE_SCALE = 1.2;
    const GENERAL_COMMAND_PACES = 1200;
    const GENERAL_WOOD_COMMAND_PACES = 600;
    const RESERVE_ENEMY_CLEARANCE_PACES = 200;
    const MAGICIAN_MAX_RANGE_PACES = 600;
    const MAGICIAN_MOVE_COST = 2;
    const MAGICIAN_ATTACK_DECLARE_COST = 2;
    const ENSORCELLED_RETURN_MOVE_COST = 6;
    const MAGICIAN_ENSORCELLED_RETURN_PACES = 250;
    const ENSORCELLABLE_TYPES = Object.freeze(['Hero', 'Magician']);
    const BASE_MAX_WIDTH = 180;
    const BASE_MAX_DEPTH = 140;
    const BASE_FRONT_CLEARANCE = 120;
    const BASE_EDGE_CLEARANCE_PACES = 400;
    const BASE_EDGE_CLEARANCE = BASE_EDGE_CLEARANCE_PACES * MM_PER_PACE;
    const BASE_CONTACT_FUZZ = 2;

    const PLAYER_IDS = Object.freeze(['player-1', 'player-2']);
    const CONTROLLER_TYPES = Object.freeze(['local', 'computer', 'remote']);
    const RANDOM_IDENTITY = 'random';
    const COMPUTER_ACTION_DELAY_MS = 700;
    const ARMY_POINT_TARGET = 24;
    const FACTIONS = Object.freeze(['Panda', 'Undead', 'Goblin', 'Gunpowder', 'Dinosaurs']);
    const FACTION_ROSTERS = Object.freeze({
        Panda: Object.freeze(['Blade', 'Spear', 'Shooter', 'Artillery', 'Knights', 'Hero']),
        Undead: Object.freeze(['Blade', 'Spear', 'Warband', 'Horde', 'Riders', 'Magician']),
        Goblin: Object.freeze(['Spear', 'Heavy-Warband', 'Shooter', 'Horde', 'Riders']),
        Gunpowder: Object.freeze(['Blade', 'Shooter', 'Artillery', 'Riders']),
        Dinosaurs: Object.freeze(['Heavy-Spear', 'Beasts', 'Flyers', 'Behemoth', 'Lurkers'])
    });
    const TERRAIN_OFFER_KINDS = Object.freeze(['forest', 'swamp', 'water', 'impassable', 'road']);
    const TERRAIN_FEATURE_KINDS = Object.freeze(['forest', 'swamp', 'water', 'impassable']);
    const TERRAIN_COUNT_MAX = 8;
    const TERRAIN_SHAPES = Object.freeze(['blob', 'kidney', 'circle', 'half-circle', 'square', 'rectangle', 'oval', 'fat-l', 'horseshoe', 'cross', 'lightbulb']);
    const TERRAIN_SHAPE_LABELS = Object.freeze({
        blob: 'Blob',
        kidney: 'Kidney bean',
        circle: 'Circle',
        'half-circle': 'Half-circle',
        square: 'Square',
        rectangle: 'Long thin rectangle',
        oval: 'Oval',
        'fat-l': 'Fat L-shape',
        horseshoe: 'Horseshoe',
        cross: 'Fat stubby cross',
        lightbulb: 'Lightbulb'
    });
    const TERRAIN_SIZE_MULTIPLIERS = Object.freeze([0.5, 0.75, 1, 1.5]);
    const ROAD_ANGLES = Object.freeze([30, 45, 60, 90, 120, 135, 150]);
    const TERRAIN_ASSET_ROOT = 'assets/terrain';
    const TERRAIN_ASSET_WOBBLE = 0.24;

    const PLAYER_COLORS = Object.freeze({
        blue: {
            label: 'Blue',
            fill: '#5f8ecf',
            stroke: '#20456f',
            glow: 'rgba(56, 95, 154, 0.28)'
        },
        red: {
            label: 'Red',
            fill: '#cf665d',
            stroke: '#752924',
            glow: 'rgba(174, 62, 53, 0.26)'
        },
        green: {
            label: 'Green',
            fill: '#6f9d62',
            stroke: '#315b38',
            glow: 'rgba(70, 126, 76, 0.28)'
        },
        gold: {
            label: 'Gold',
            fill: '#c9a650',
            stroke: '#72531d',
            glow: 'rgba(181, 139, 38, 0.28)'
        },
        purple: {
            label: 'Purple',
            fill: '#8a6bb0',
            stroke: '#4a2f6e',
            glow: 'rgba(122, 78, 168, 0.28)'
        },
        orange: {
            label: 'Orange',
            fill: '#d4843c',
            stroke: '#7a3e12',
            glow: 'rgba(196, 108, 42, 0.28)'
        },
        teal: {
            label: 'Teal',
            fill: '#4f9a96',
            stroke: '#1f5452',
            glow: 'rgba(62, 140, 136, 0.28)'
        },
        white: {
            label: 'White',
            fill: '#e8e2d6',
            stroke: '#f7f3ea',
            glow: 'rgba(245, 239, 228, 0.34)'
        },
        black: {
            label: 'Black',
            fill: '#3a3632',
            stroke: '#141210',
            glow: 'rgba(20, 18, 16, 0.4)'
        },
        rose: {
            label: 'Rose',
            fill: '#c46b86',
            stroke: '#6e2d45',
            glow: 'rgba(176, 78, 108, 0.28)'
        },
        brown: {
            label: 'Brown',
            fill: '#8b5e3c',
            stroke: '#4a2e1c',
            glow: 'rgba(122, 78, 48, 0.28)'
        },
        silver: {
            label: 'Silver',
            fill: '#9aa3ad',
            stroke: '#3d444c',
            glow: 'rgba(90, 100, 110, 0.26)'
        }
    });

    const DEFAULT_PLAYERS = Object.freeze({
        'player-1': { id: 'player-1', colorId: 'blue', faction: 'Panda', controller: 'local' },
        'player-2': { id: 'player-2', colorId: 'red', faction: 'Undead', controller: 'computer' }
    });

    const RANDOM_PLAYER_COLOR = Object.freeze({
        label: 'Random',
        fill: '#9a9388',
        stroke: '#5c564e',
        glow: 'rgba(90, 86, 78, 0.24)'
    });

    function normalizeController(value) {
        if (value === 'computer' || value === 'remote') {
            return value;
        }
        return 'local';
    }

    // Retained until all rendering consumers use player color configuration.
    const COLORS = PLAYER_COLORS;

    const UNIT_TYPES = {
        Blade: { value: 2, depth: 20, troopClass: 'infantry', moves: { road: 400, good: 200, bad: 200, water: 100 }, strength: { infantry: 5, mounted: 3 }, combat: { ignoresBadGoingPenalty: false } },
        Spear: { value: 2, depth: 20, troopClass: 'infantry', moves: { road: 400, good: 200, bad: 200, water: 100 }, strength: { infantry: 4, mounted: 4 }, combat: { ignoresBadGoingPenalty: false } },
        'Heavy-Spear': { value: 3, depth: 30, troopClass: 'infantry', moves: { road: 400, good: 200, bad: 200, water: 100 }, strength: { infantry: 5, mounted: 5 }, combat: { ignoresBadGoingPenalty: false } },
        Warband: { value: 2, depth: 20, troopClass: 'infantry', moves: { road: 400, good: 200, bad: 200, water: 100 }, strength: { infantry: 3, mounted: 3 }, combat: { ignoresBadGoingPenalty: true } },
        'Heavy-Warband': { value: 3, depth: 30, troopClass: 'infantry', moves: { road: 400, good: 200, bad: 200, water: 100 }, strength: { infantry: 4, mounted: 4 }, combat: { ignoresBadGoingPenalty: true } },
        Shooter: {
            value: 2,
            depth: 20,
            troopClass: 'infantry',
            moves: { road: 400, good: 300, bad: 300, water: 100 },
            strength: { infantry: 3, mounted: 4 },
            ranged: { phase: 'shooting', range: SHOOTING_RANGE_PACES, width: SHOOTING_BOX_WIDTH },
            combat: { ignoresBadGoingPenalty: true }
        },
        Artillery: {
            value: 3,
            depth: 40,
            troopClass: 'infantry',
            moves: { road: 300, good: 200, bad: 0, water: 100 },
            strength: { infantry: 4, mounted: 4 },
            ranged: { phase: 'shooting', range: 500, width: SHOOTING_BOX_WIDTH, requiresOwnTurn: true, requiresStationary: true },
            combat: { ignoresBadGoingPenalty: false }
        },
        Horde: { value: 1, depth: 40, troopClass: 'infantry', moves: { road: 400, good: 200, bad: 200, water: 100 }, strength: { infantry: 2, mounted: 2 }, combat: { ignoresBadGoingPenalty: false } },
        Knights: { value: 2, depth: 30, troopClass: 'mounted', moves: { road: 400, good: 400, bad: 200, water: 100 }, strength: { infantry: 3, mounted: 4 }, combat: { ignoresBadGoingPenalty: false } },
        Riders: { value: 2, depth: 30, troopClass: 'mounted', moves: { road: 500, good: 500, bad: 200, water: 100 }, strength: { infantry: 3, mounted: 3 }, combat: { ignoresBadGoingPenalty: false } },
        Hero: { value: 4, depth: 40, troopClass: 'mounted', moves: { road: 500, good: 500, bad: 200, water: 100 }, strength: { infantry: 5, mounted: 5 }, combat: { ignoresBadGoingPenalty: false } },
        Magician: {
            value: 4,
            depth: 40,
            troopClass: 'mounted',
            moves: { road: 500, good: 500, bad: 200, water: 100 },
            strength: { infantry: 4, mounted: 4 },
            ranged: { phase: 'shooting', range: MAGICIAN_MAX_RANGE_PACES, magician: true, requiresOwnTurn: true },
            combat: { ignoresBadGoingPenalty: false, moveCost: MAGICIAN_MOVE_COST, attackDeclareCost: MAGICIAN_ATTACK_DECLARE_COST }
        },
        Beasts: { value: 2, depth: 30, troopClass: 'mounted', moves: { road: 400, good: 400, bad: 400, water: 100 }, strength: { infantry: 3, mounted: 4 }, combat: { ignoresBadGoingPenalty: true } },
        Flyers: { value: 2, depth: 30, troopClass: 'mounted', moves: { road: 1200, good: 1200, bad: 1200, water: 1200 }, strength: { infantry: 2, mounted: 2 }, combat: { ignoresBadGoingPenalty: false, moveCost: 2 }, movement: { ignoresTerrain: true, ignoresUnitsWhenUnengaged: true, disengageDistance: 20 } },
        Behemoth: { value: 4, depth: 40, troopClass: 'mounted', moves: { road: 400, good: 300, bad: 200, water: 100 }, strength: { infantry: 4, mounted: 5 }, combat: { ignoresBadGoingPenalty: false } },
        Lurkers: {
            value: 1,
            depth: 20,
            troopClass: 'infantry',
            moves: { road: 200, good: 200, bad: 200, water: 100 },
            strength: { infantry: 2, mounted: 2 },
            combat: { ignoresBadGoingPenalty: true },
            movement: { lurker: true, startsInReserve: true }
        },
        Base: {
            value: 0,
            depth: 100,
            troopClass: 'infantry',
            moves: { road: 0, good: 0, bad: 0, water: 0 },
            strength: { infantry: 6, mounted: 6 },
            combat: { ignoresBadGoingPenalty: false, stationary: true, lossEndsGame: true, unpurchasable: true }
        }
    };

    const AUTO_DEPLOY_MAX_RANK = 4;

    // Additive matchup bias on top of strength-difference scoring for attacker auto-deploy.
    const DEPLOYMENT_MATCHUP_BONUSES = Object.freeze({
        Blade: { Horde: 1, Warband: 1 },
        Spear: { Knights: 1, Riders: 1, Beasts: 1 },
        'Heavy-Spear': { Knights: 1, Riders: 1, Behemoth: 1 },
        Warband: { Spear: 1, 'Heavy-Spear': 1 },
        'Heavy-Warband': { Spear: 1, Blade: 1 },
        Shooter: { Knights: 1, Riders: 1, Flyers: 1 },
        Artillery: { Behemoth: 2, Knights: 1, Hero: 1 },
        Horde: {},
        Knights: { Shooter: 2, Horde: 2, Blade: 1, Warband: 1, Spear: -1 },
        Riders: { Shooter: 1, Artillery: 1, Horde: 1 },
        Hero: { Hero: 1, Behemoth: 1, Knights: 1 },
        Magician: { Hero: 1, Magician: 1 },
        Beasts: { Warband: 1, Horde: 1, Shooter: 1 },
        Flyers: { Artillery: 1, Shooter: 1, Horde: 1 },
        Behemoth: { Knights: 1, Spear: 1, Blade: 1, Artillery: -2 }
    });

    function getDeploymentMatchupScore(attackerType, defenderType) {
        const attacker = UNIT_TYPES[attackerType];
        const defender = UNIT_TYPES[defenderType];
        if (!attacker || !defender) {
            return 0;
        }
        const strengthEdge = attacker.strength[defender.troopClass] - defender.strength[attacker.troopClass];
        const bonus = DEPLOYMENT_MATCHUP_BONUSES[attackerType]?.[defenderType] || 0;
        return strengthEdge + bonus;
    }

    function pacesToMm(paces) {
        return paces * MM_PER_PACE;
    }

    function convertMovesToMm(moves) {
        return {
            road: pacesToMm(moves.road),
            good: pacesToMm(moves.good),
            bad: pacesToMm(moves.bad),
            water: pacesToMm(moves.water)
        };
    }

    function convertRangedToMm(ranged) {
        if (!ranged) {
            return null;
        }
        return {
            ...ranged,
            phase: ranged.phase,
            range: pacesToMm(ranged.range),
            width: ranged.width,
            requiresOwnTurn: Boolean(ranged.requiresOwnTurn),
            requiresStationary: Boolean(ranged.requiresStationary)
        };
    }


    const TERRAIN_STYLE = {
        good: { fill: '#cab88e', label: 'Good Going' },
        road: { fill: '#d8c59a', label: 'Road' },
        swamp: { fill: '#859a63', label: 'Swamp' },
        forest: { fill: '#54704d', label: 'Forest' },
        water: { fill: '#5e92b2', label: 'Water' },
        impassable: { fill: '#595661', label: 'Impassable' }
    };

    function createTerrainOffer(kind, id, random = Math.random, options = {}) {
        if (!TERRAIN_OFFER_KINDS.includes(kind)) {
            throw new Error('Unknown terrain offer kind: ' + kind);
        }
        if (kind === 'road') {
            const roll = random();
            const shape = roll < 1 / 3 ? 'straight' : roll < 2 / 3 ? 'bend' : 'fork';
            const angle = shape === 'straight'
                ? 0
                : ROAD_ANGLES[Math.floor(random() * ROAD_ANGLES.length)];
            return {
                id,
                kind,
                shape,
                angle,
                x: BOARD_SIZE / 2,
                y: BOARD_SIZE / 2,
                rotation: random() * Math.PI * 2,
                width: 20,
                fill: '#d7c28f'
            };
        }
        const allowedShapes = (options.allowedShapes || []).filter((shape) => TERRAIN_SHAPES.includes(shape));
        const shapes = allowedShapes.length > 0 ? allowedShapes : TERRAIN_SHAPES;
        const sizeMultiplier = TERRAIN_SIZE_MULTIPLIERS[Math.floor(random() * TERRAIN_SIZE_MULTIPLIERS.length)];
        return {
            id,
            kind,
            cx: BOARD_SIZE / 2,
            cy: BOARD_SIZE / 2,
            shape: shapes[Math.floor(random() * shapes.length)],
            sizeMultiplier,
            rx: (60 + Math.round(random() * 30)) * sizeMultiplier,
            ry: (53 + Math.round(random() * 25)) * sizeMultiplier,
            wobble: 0.2 + (random() * 0.14),
            rotation: 0
        };
    }

    function createDefaultTerrain() {
        return {
            roads: [
                { orientation: 'vertical', position: BOARD_SIZE / 2, width: 20, kind: 'road', fill: '#d7c28f' }
            ],
            features: [
                { kind: 'water', cx: 160, cy: 150, rx: 74, ry: 58, wobble: 0.24 },
                { kind: 'forest', cx: 448, cy: 154, rx: 70, ry: 62, wobble: 0.22 },
                { kind: 'impassable', cx: 456, cy: 438, rx: 68, ry: 56, wobble: 0.2 },
                { kind: 'swamp', cx: 160, cy: 438, rx: 80, ry: 60, wobble: 0.26 }
            ]
        };
    }

    function getBaseFootprint(faction) {
        return baseFootprints.getBaseFootprint(faction);
    }

    function baseHomeEdgePose(footprint) {
        const points = footprint?.points || [];
        let minX = Infinity;
        let maxX = -Infinity;
        let maxY = -Infinity;
        points.forEach((point) => {
            minX = Math.min(minX, point.x);
            maxX = Math.max(maxX, point.x);
            maxY = Math.max(maxY, point.y);
        });
        if (!Number.isFinite(minX)) {
            return { x: (BOARD_SIZE - (footprint?.width || 0)) / 2, y: BOARD_SIZE - (footprint?.depth || 0), rotation: 0 };
        }
        return {
            x: (BOARD_SIZE / 2) - ((minX + maxX) / 2),
            y: BOARD_SIZE - maxY,
            rotation: 0
        };
    }

    function isLurkerType(type) {
        return LURKER_TYPES.includes(type);
    }

    function isGeneralEligibleType(type) {
        return Boolean(type)
            && Boolean(UNIT_TYPES[type])
            && !UNIT_TYPES[type].combat?.unpurchasable
            && type !== 'Horde'
            && !isLurkerType(type)
            && type !== 'Base';
    }

    function getLurkerDeployCost(unit) {
        return 1 + Math.max(0, Number(unit?.lurkerDeployments) || 0);
    }

    function createUnit(type, playerId, faction, pose, allocateUnitId) {
        const template = UNIT_TYPES[type];
        if (!template) {
            throw new Error('Unknown unit type: ' + type);
        }
        const footprint = type === 'Base' ? getBaseFootprint(faction) : null;
        if (type === 'Base' && !footprint) {
            throw new Error('No base artwork for faction: ' + faction);
        }
        return {
            id: allocateUnitId(),
            type,
            playerId,
            faction,
            width: footprint ? footprint.width : UNIT_WIDTH,
            depth: footprint ? footprint.depth : template.depth,
            outline: footprint ? footprint.points.map((point) => ({ x: point.x, y: point.y })) : null,
            x: pose.x,
            y: pose.y,
            rotation: pose.rotation,
            movedThisTurn: false,
            troopClass: template.troopClass,
            moves: convertMovesToMm(template.moves),
            ranged: convertRangedToMm(template.ranged),
            movement: { ...(template.movement || {}) },
            value: template.value,
            strength: { ...template.strength },
            combat: { ...(template.combat || {}) },
            ...(isLurkerType(type) ? { lurkerDeployments: 0 } : {}),
            ...(type === 'Flyers' ? { grounded: false } : {}),
            isGeneral: Boolean(pose?.isGeneral)
        };
    }

    function createDefaultUnits(allocateUnitId) {
        const units = [];

        function pushUnit(type, playerId, x, y, rotation) {
            const player = DEFAULT_PLAYERS[playerId];
            units.push(createUnit(type, playerId, player.faction, { x, y, rotation }, allocateUnitId));
        }

        pushUnit('Blade', 'player-1', 140, 520, 0);
        pushUnit('Spear', 'player-1', 180, 520, 0);
        pushUnit('Shooter', 'player-1', 220, 520, 0);
        pushUnit('Riders', 'player-1', 260, 520, 0);
        pushUnit('Warband', 'player-1', 120, 475, 0);
        pushUnit('Horde', 'player-1', 120, 435, 0);
        pushUnit('Artillery', 'player-1', 180, 435, 0);

        pushUnit('Knights', 'player-2', 420, 90, Math.PI);
        pushUnit('Riders', 'player-2', 460, 90, Math.PI);
        pushUnit('Hero', 'player-2', 500, 90, Math.PI);
        pushUnit('Blade', 'player-2', 480, 115, Math.PI);
        pushUnit('Horde', 'player-2', 480, 155, Math.PI);
        return units;
    }

    return {
        BOARD_SIZE,
        UNIT_WIDTH,
        MM_GRID,
        MM_PER_PACE,
        RANK_TOLERANCE,
        FILE_TOLERANCE,
        FORMATION_GAP_TOLERANCE,
        HANDLE_RADIUS,
        DRAG_THRESHOLD,
        PATH_SAMPLES,
        COLLISION_EPSILON,
        RANK_DRESS_MAX_TRAVEL,
        RANK_DRESS_ANGLE_TOLERANCE,
        RANK_DRESS_MAJORITY_FRACTION,
        FORM_UP_DISTANCE,
        ZONE_OF_CONTROL_SIZE,
        FORM_UP_SIDE_APPROACH_TOLERANCE,
        FORM_UP_SPLIT_ANGLE_DEGREES,
        FORM_UP_SPLIT_ANGLE,
        FORM_UP_MAX_TURN_DEGREES,
        FORM_UP_MAX_TURN,
        SNAP_DISTANCE,
        SNAP_COLLISION_DISTANCE,
        SNAP_PARALLEL_ANGLE,
        SNAP_ANGLE_LIMIT_DEGREES,
        SNAP_ANGLE_LIMIT,
        SHOOTING_RANGE_PACES,
        SHOOTING_BOX_WIDTH,
        ROUGH_LOS_ALLOWANCE_PACES,
        RESERVE_COLUMNS,
        RESERVE_ROWS,
        RESERVE_SLOT_SIZE,
        RESERVE_SLOT_GAP,
        RESERVE_PADDING,
        RESERVE_BOARD_GAP,
        RESERVE_CAPACITY,
        RESERVE_RECYCLE_TYPES,
        LURKER_TYPES,
        LURKER_ISOLATION_PACES,
        LURKER_AMBUSH_ZONE_SCALE,
        GENERAL_COMMAND_PACES,
        GENERAL_WOOD_COMMAND_PACES,
        RESERVE_ENEMY_CLEARANCE_PACES,
        MAGICIAN_MAX_RANGE_PACES,
        MAGICIAN_MOVE_COST,
        MAGICIAN_ATTACK_DECLARE_COST,
        ENSORCELLED_RETURN_MOVE_COST,
        MAGICIAN_ENSORCELLED_RETURN_PACES,
        ENSORCELLABLE_TYPES,
        BASE_MAX_WIDTH,
        BASE_MAX_DEPTH,
        BASE_FRONT_CLEARANCE,
        BASE_EDGE_CLEARANCE_PACES,
        BASE_EDGE_CLEARANCE,
        BASE_CONTACT_FUZZ,
        ARMY_POINT_TARGET,
        FACTIONS,
        FACTION_ROSTERS,
        TERRAIN_OFFER_KINDS,
        TERRAIN_FEATURE_KINDS,
        TERRAIN_COUNT_MAX,
        TERRAIN_SHAPES,
        TERRAIN_SHAPE_LABELS,
        TERRAIN_SIZE_MULTIPLIERS,
        ROAD_ANGLES,
        TERRAIN_ASSET_ROOT,
        TERRAIN_ASSET_WOBBLE,
        PLAYER_IDS,
        CONTROLLER_TYPES,
        RANDOM_IDENTITY,
        COMPUTER_ACTION_DELAY_MS,
        PLAYER_COLORS,
        DEFAULT_PLAYERS,
        RANDOM_PLAYER_COLOR,
        normalizeController,
        COLORS,
        UNIT_TYPES,
        TERRAIN_STYLE,
        AUTO_DEPLOY_MAX_RANK,
        DEPLOYMENT_MATCHUP_BONUSES,
        getDeploymentMatchupScore,
        getBaseFootprint,
        baseHomeEdgePose,
        createTerrainOffer,
        pacesToMm,
        convertMovesToMm,
        convertRangedToMm,
        createUnit,
        isLurkerType,
        isGeneralEligibleType,
        getLurkerDeployCost,
        createDefaultTerrain,
        createDefaultUnits
    };
}));