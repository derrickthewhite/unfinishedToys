(function (root, factory) {
    if (typeof module !== 'undefined' && module.exports) {
        module.exports = factory(
            require('./data.js'),
            require('./geometry.js'),
            require('./rules/index.js')
        );
        return;
    }
    root.HordesLurkers = factory(root.HordesData, root.HordesGeometry, root.HordesRules);
}(typeof globalThis !== 'undefined' ? globalThis : this, function (data, geometry, rules) {
    function cloneLurker(unit) {
        return {
            ...unit,
            moves: unit.moves ? { ...unit.moves } : undefined,
            strength: unit.strength ? { ...unit.strength } : undefined,
            ranged: unit.ranged ? { ...unit.ranged } : null,
            movement: unit.movement ? { ...unit.movement } : {},
            combat: unit.combat ? { ...unit.combat } : {}
        };
    }

    function getLandingBoxCorners(box) {
        const right = geometry.getRightVector(box.rotation);
        const forward = geometry.getForwardVector(box.rotation);
        const center = { x: box.cx, y: box.cy };
        const alongFront = geometry.scaleVector(right, box.width / 2);
        const alongFacing = geometry.scaleVector(forward, box.depth / 2);
        return {
            frontLeft: geometry.add(center, geometry.add(geometry.scaleVector(alongFront, -1), alongFacing)),
            frontRight: geometry.add(center, geometry.add(alongFront, alongFacing)),
            backRight: geometry.add(center, geometry.add(alongFront, geometry.scaleVector(alongFacing, -1))),
            backLeft: geometry.add(center, geometry.add(geometry.scaleVector(alongFront, -1), geometry.scaleVector(alongFacing, -1)))
        };
    }

    function buildLurkerLandingBox(lurker, enemy) {
        const width = lurker.width * data.LURKER_AMBUSH_ZONE_SCALE;
        const depth = lurker.depth * data.LURKER_AMBUSH_ZONE_SCALE;
        const corners = geometry.getUnitCorners(enemy);
        const frontMid = geometry.midpoint(corners.frontLeft, corners.frontRight);
        const center = geometry.add(
            frontMid,
            geometry.scaleVector(geometry.getForwardVector(enemy.rotation), depth / 2)
        );
        return {
            enemyId: enemy.id,
            cx: center.x,
            cy: center.y,
            width,
            depth,
            rotation: enemy.rotation
        };
    }

    function pointInLandingBox(point, box) {
        return geometry.pointInPolygon(point, getLandingBoxCorners(box));
    }

    function install(Prototype) {
        Object.assign(Prototype.prototype, {
            isLurkerUnit(unit) {
                return data.isLurkerType(unit?.type);
            },

            getLurkerDeployCost(unit) {
                return data.getLurkerDeployCost(unit);
            },

            isLurkerAmbushDraft() {
                return this.state.draft?.kind === 'lurker-ambush';
            },

            isFreeReservePlacementDraft() {
                return this.isEnsorcelledLocalReturnDraft() || this.isLurkerAmbushDraft();
            },

            captureLurkerOccupancy(options = {}) {
                const current = rules.collectLurkerOccupancy(this.state.units, this.state.terrain);
                if (options.initialize) {
                    this.state.lurkerStartOccupancy = current;
                    this.state.lurkerLastOccupancy = current;
                    return;
                }
                this.state.lurkerLastOccupancy = this.state.lurkerStartOccupancy || current;
                this.state.lurkerStartOccupancy = current;
            },

            getLurkerLastOccupancy() {
                return this.state.lurkerLastOccupancy || this.state.lurkerStartOccupancy || {};
            },

            isEligibleLurkerAmbushTarget(enemy, lurker, units, terrain, occupancy) {
                if (!enemy || !lurker || enemy.playerId === lurker.playerId || enemy.type === 'Base') {
                    return false;
                }
                const featureKey = rules.getUnitLurkFeatureKey(enemy, terrain);
                if (!featureKey) {
                    return false;
                }
                if ((occupancy || {})[enemy.id] === featureKey) {
                    return false;
                }
                const others = (units || this.state.units || []).filter((unit) => unit.id !== lurker.id);
                const melee = rules.detectMeleeCombats(others, terrain);
                return !melee.participantIds?.has(enemy.id);
            },

            getEligibleLurkerAmbushTargets(lurker) {
                if (!this.isLurkerUnit(lurker)) {
                    return [];
                }
                const occupancy = this.getLurkerLastOccupancy();
                const units = this.state.units || [];
                const terrain = this.state.terrain;
                return units.filter((enemy) => this.isEligibleLurkerAmbushTarget(enemy, lurker, units, terrain, occupancy));
            },

            getLurkerLandingBoxes(lurker) {
                const focus = lurker || this.getLurkerAmbushFocusUnit();
                if (!focus) {
                    return [];
                }
                return this.getEligibleLurkerAmbushTargets(focus).map((enemy) => {
                    const box = buildLurkerLandingBox(focus, enemy);
                    return { ...box, corners: getLandingBoxCorners(box) };
                });
            },

            isPointInLurkerLandingZone(point, lurker) {
                if (!point) {
                    return false;
                }
                return this.getLurkerLandingBoxes(lurker).some((box) => pointInLandingBox(point, box));
            },

            hasLurkerAmbushPlacement(unit) {
                return this.getEligibleLurkerAmbushTargets(unit).length > 0;
            },

            isLurkerBlockedInReserve(unit) {
                if (!this.isLurkerUnit(unit)) {
                    return false;
                }
                const inReserve = Boolean(unit.inReserve) || this.isUnitInReserve(unit.id);
                return inReserve && !this.hasLurkerAmbushPlacement(unit);
            },

            getLurkerAmbushFocusUnit() {
                if (this.state.draft?.kind === 'lurker-ambush') {
                    return this.getUnitById(this.state.draft.unitIds[0]);
                }
                if (this.state.mode !== 'game' || this.state.phase !== 'move') {
                    return null;
                }
                const selected = this.getSelectedUnits();
                if (selected.length !== 1 || !this.isLurkerUnit(selected[0]) || !this.isUnitInReserve(selected[0].id)) {
                    return null;
                }
                if (this.getUnitPlayerId(selected[0]) !== this.state.activePlayerId) {
                    return null;
                }
                return selected[0];
            },

            getLurkerAmbushStartPose(lurker) {
                const box = this.getLurkerLandingBoxes(lurker)[0];
                if (!box) {
                    return null;
                }
                const posed = geometry.buildUnitFromCenter(
                    lurker,
                    { x: box.cx, y: box.cy },
                    geometry.normalizeAngle(box.rotation + Math.PI)
                );
                delete posed.inReserve;
                delete posed.reserveSlot;
                return posed;
            },

            validateLurkerAmbush(unit, units, terrain) {
                if (!unit) {
                    return { invalid: true, reason: 'No lurker to place.' };
                }
                if (!geometry.footprintInsideBoard(unit, data.BOARD_SIZE)) {
                    return { invalid: true, reason: 'Lurker ambush must stay on the board.' };
                }
                const boardUnits = units || this.state.units;
                const others = (boardUnits || []).filter((other) => other.id !== unit.id);
                if (others.some((other) => geometry.unitsOverlap(unit, other))) {
                    return { invalid: true, reason: 'Lurker ambush overlaps another unit.' };
                }
                const terrainTypes = rules.sampleUnitTerrain(unit, terrain || this.state.terrain);
                if (terrainTypes.has('impassable')) {
                    return { invalid: true, reason: 'Lurker ambush cannot occupy impassable terrain.' };
                }
                if (!rules.isUnitInBadGoing(unit, terrain || this.state.terrain)) {
                    return { invalid: true, reason: 'Lurker ambush must stay in forest or swamp.' };
                }
                if (!this.isPointInLurkerLandingZone(geometry.getUnitCenter(unit), unit)) {
                    return { invalid: true, reason: 'Place the Lurkers in a highlighted zone in front of an enemy that entered forest or swamp this turn.' };
                }
                return { invalid: false, reason: '' };
            },

            beginLurkerAmbush(unit, pose) {
                if (!unit || !this.isLurkerUnit(unit) || !this.isUnitInReserve(unit.id)) {
                    return false;
                }
                if (this.state.mode !== 'game' || this.state.phase !== 'move') {
                    this.updateStatus('Lurkers can only ambush during the move phase.');
                    return false;
                }
                if (this.getUnitPlayerId(unit) !== this.state.activePlayerId) {
                    this.updateStatus('Only the active side can deploy Lurkers.');
                    return false;
                }
                const cost = this.getLurkerDeployCost(unit);
                if (this.state.remainingMoves < cost) {
                    this.updateStatus(`Deploying these Lurkers requires ${cost} moves.`);
                    return false;
                }
                if (!this.hasLurkerAmbushPlacement(unit)) {
                    this.updateStatus('No eligible ambush. An enemy must have entered forest or swamp since last turn.');
                    return false;
                }
                if (this.state.draft) {
                    this.cancelDraft(false);
                }
                const reserved = this.getReserveUnits().find((entry) => entry.id === unit.id);
                if (!reserved) {
                    return false;
                }
                const restore = cloneLurker(reserved);
                this.state.reserveUnits = this.getReserveUnits().filter((entry) => entry.id !== unit.id);
                const live = cloneLurker(reserved);
                delete live.inReserve;
                delete live.reserveSlot;
                const startPose = pose && Number.isFinite(pose.x)
                    ? pose
                    : this.getLurkerAmbushStartPose(live);
                if (startPose) {
                    live.x = startPose.x;
                    live.y = startPose.y;
                    live.rotation = startPose.rotation;
                }
                this.state.units = [...(this.state.units || []).filter((entry) => entry.id !== live.id), live];
                this.state.selectedIds = [live.id];
                this.state.draft = {
                    kind: 'lurker-ambush',
                    unitIds: [live.id],
                    reserveRestore: restore,
                    initialOrigin: geometry.snapshotPositions([live.id], [restore]),
                    validationOrigin: geometry.snapshotPositions([live.id], this.state.units),
                    origin: geometry.snapshotPositions([live.id], this.state.units),
                    allowSingleRotationFormationEscape: false,
                    history: [],
                    invalidIds: new Set(),
                    reasonById: new Map()
                };
                this.updateSelectionAnalysis();
                this.evaluateDraft();
                this.updateStatus(`Ambush with ${live.type}. Place them in a highlighted zone in front of an eligible enemy. Placement costs ${cost} move${cost === 1 ? '' : 's'}.`);
                return true;
            },

            spawnStartingLurkersToReserve() {
                const reserved = [];
                data.PLAYER_IDS.forEach((playerId) => {
                    const draft = this.getArmyDraft?.(playerId);
                    const faction = this.getPlayer(playerId)?.faction;
                    Object.entries(draft?.counts || {}).forEach(([type, count]) => {
                        if (!data.isLurkerType(type)) {
                            return;
                        }
                        for (let index = 0; index < (count || 0); index += 1) {
                            const unit = data.createUnit(type, playerId, faction, { x: 0, y: 0, rotation: 0 }, () => this.allocateUnitId());
                            this.sendUnitToReserve(unit);
                            reserved.push(unit.id);
                        }
                    });
                });
                return reserved;
            },

            settleLurkerReturns(units) {
                (units || []).forEach((unit) => {
                    if (!unit || this.isUnitInReserve(unit.id)) {
                        return;
                    }
                    const returning = cloneLurker(unit);
                    if (unit.lurkerReturnReason === 'isolation') {
                        returning.lurkerDeployments = (returning.lurkerDeployments || 0) + 1;
                    }
                    this.sendUnitToReserve(returning);
                });
            }
        });
    }

    return { install };
}));
