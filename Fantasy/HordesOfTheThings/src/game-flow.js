(function (root, factory) {
    if (typeof module !== 'undefined' && module.exports) {
        module.exports = factory(
            require('./geometry.js'),
            require('./rules/index.js')
        );
        return;
    }
    root.HordesGameFlow = factory(root.HordesGeometry, root.HordesRules);
}(typeof globalThis !== 'undefined' ? globalThis : this, function (geometry, rules) {
    class GameFlowMethods {
        stepSingleDraft() {
            const draft = this.state.draft;
            if (!draft || this.state.selectionAnalysis.type !== 'single' || this.isReserveDeployDraft()) {
                return;
            }
            this.evaluateDraft();
            if (draft.invalidIds.size > 0) {
                this.updateStatus('Step is only available for a valid single-unit draft.');
                return;
            }
            const checkpoint = geometry.snapshotPositions(draft.unitIds, this.state.units);
            draft.history.push(checkpoint);
            draft.origin = checkpoint;
            this.syncUiFromState();
            this.requestRender();
            this.updateStatus('Single-unit move stepped.');
        }

        getSelectedHoldUnit(unitId) {
            const unit = this.getUnitById(unitId)
                || (this.state.selectedIds.length === 1 ? this.getUnitById(this.state.selectedIds[0]) : null);
            if (!unit || !this.state.selectedIds.includes(unit.id)) {
                return null;
            }
            if (this.getUnitPlayerId(unit) !== this.state.activePlayerId) {
                return null;
            }
            return unit;
        }

        getShootingDeclareCost(unit, alreadyDeclared) {
            if (!unit || alreadyDeclared) {
                return 0;
            }
            if (unit.heldShot) {
                return 0;
            }
            return rules.getAttackDeclareCost(unit);
        }

        holdMagicianShot(unitId) {
            const unit = this.getSelectedHoldUnit(unitId);
            if (!unit || unit.type !== 'Magician' || this.state.mode !== 'game' || this.state.phase !== 'move') {
                return;
            }
            if (this.state.draft) {
                this.updateStatus('Finish or cancel the current move before reserving a shot.');
                return;
            }
            if (unit.heldShot) {
                return;
            }
            const cost = rules.getAttackDeclareCost(unit);
            if (this.state.remainingMoves < cost) {
                this.updateStatus(`Reserving a ${unit.type} shot requires ${cost} moves.`);
                return;
            }
            this.state.remainingMoves -= cost;
            unit.heldShot = true;
            this.syncUiFromState();
            this.requestRender();
            this.updateStatus(`Reserved ${cost} moves for ${unit.type} shooting.`);
        }

        releaseMagicianShot(unitId) {
            const unit = this.getSelectedHoldUnit(unitId);
            if (!unit || !unit.heldShot || this.state.mode !== 'game' || this.state.phase !== 'move') {
                return;
            }
            const cost = rules.getAttackDeclareCost(unit) || 2;
            unit.heldShot = false;
            this.state.remainingMoves += cost;
            this.syncUiFromState();
            this.requestRender();
            this.updateStatus(`Released the reserved ${unit.type} shot.`);
        }

        lockArtilleryInPlace(unitId) {
            const unit = this.getSelectedHoldUnit(unitId);
            if (!unit || unit.type !== 'Artillery' || this.state.mode !== 'game' || this.state.phase !== 'move') {
                return;
            }
            if (this.state.draft) {
                this.updateStatus('Finish or cancel the current move before locking artillery.');
                return;
            }
            unit.lockedInPlace = true;
            this.syncUiFromState();
            this.requestRender();
            this.updateStatus(`${unit.type} locked in place.`);
        }

        unlockArtilleryInPlace(unitId) {
            const unit = this.getSelectedHoldUnit(unitId);
            if (!unit || !unit.lockedInPlace || this.state.mode !== 'game' || this.state.phase !== 'move') {
                return;
            }
            unit.lockedInPlace = false;
            this.syncUiFromState();
            this.requestRender();
            this.updateStatus(`${unit.type} unlocked.`);
        }

        notifyController() {
            if (typeof this.scheduleControllerAction === 'function') {
                this.scheduleControllerAction();
            }
        }

        finishDraft() {
            const draft = this.state.draft;
            if (!draft) {
                return;
            }
            this.evaluateDraft();
            if (draft.invalidIds.size > 0) {
                this.updateStatus('Move is still illegal. Fix highlighted units or cancel the draft.');
                return;
            }
            let moveCost = 1;
            if (draft.kind === 'reserve-deploy') {
                moveCost = 1;
            } else if (draft.kind === 'lurker-ambush') {
                moveCost = this.getLurkerDeployCost(this.getUnitById(draft.unitIds[0]));
            } else if (draft.kind === 'ensorcelled-return') {
                moveCost = draft.returnCost || 0;
            } else {
                moveCost = rules.getDraftMoveCost(draft.unitIds, this.state.units, this.state.terrain);
            }
            const movedThisTurnBefore = {};
            draft.unitIds.forEach((unitId) => {
                const unit = this.getUnitById(unitId);
                movedThisTurnBefore[unitId] = Boolean(unit?.movedThisTurn);
            });
            if (!this.state.moveHistory) {
                this.state.moveHistory = [];
            }
            const positionsBefore = {};
            draft.unitIds.forEach((unitId) => {
                if (draft.initialOrigin[unitId]) {
                    positionsBefore[unitId] = { ...draft.initialOrigin[unitId] };
                }
            });
            this.state.moveHistory.push({
                unitIds: [...draft.unitIds],
                positionsBefore,
                movedThisTurnBefore,
                moveCost,
                kind: draft.kind || null,
                reserveRestore: draft.reserveRestore ? { ...draft.reserveRestore } : null
            });
            this.state.remainingMoves = Math.max(0, this.state.remainingMoves - moveCost);
            const reserveDeploy = draft.kind === 'reserve-deploy';
            const lurkerAmbush = draft.kind === 'lurker-ambush';
            const ensorcelledReturn = draft.kind === 'ensorcelled-return';
            draft.unitIds.forEach((unitId) => {
                const unit = this.getUnitById(unitId);
                const before = draft.initialOrigin[unitId];
                if (!unit) {
                    return;
                }
                if (reserveDeploy || lurkerAmbush || ensorcelledReturn) {
                    unit.movedThisTurn = true;
                    this.clearLossForUnit(unit.id);
                    delete unit.inReserve;
                    delete unit.reserveSlot;
                    if (lurkerAmbush) {
                        unit.lurkerDeployments = (unit.lurkerDeployments || 0) + 1;
                    }
                    if (ensorcelledReturn) {
                        delete unit.ensorcelledByUnitId;
                        delete unit.ensorcelledFrom;
                    }
                    return;
                }
                if (before && this.hasUnitMoved(before, unit)) {
                    unit.movedThisTurn = true;
                }
            });
            const moveAnalysis = this.state.selectionAnalysis;
            const movedRankUnitIds = [...draft.unitIds];
            const wasReserveDeploy = draft.kind === 'reserve-deploy';
            const wasLurkerAmbush = draft.kind === 'lurker-ambush';
            const wasEnsorcelledReturn = draft.kind === 'ensorcelled-return';
            this.state.draft = null;
            if (!wasReserveDeploy && !wasLurkerAmbush && !wasEnsorcelledReturn && moveAnalysis.type === 'rank') {
                const dressResult = rules.resolveRankFormationDress(
                    this.state.units,
                    movedRankUnitIds,
                    this.state.activePlayerId,
                    this.state.terrain
                );
                this.state.units = dressResult.units;
            }
            this.updateSelectionAnalysis();
            if (this.state.phase === 'move' && this.state.remainingMoves === 0 && !this.shouldHoldComputerMoveReview()) {
                this.beginFormUpPhase();
                return;
            }
            this.syncUiFromState();
            this.updateStatus('Move finished. Remaining moves: ' + this.state.remainingMoves + '.');
            this.notifyController();
        }

        shouldHoldComputerMoveReview() {
            return typeof this.canLocallyControl === 'function'
                && !this.canLocallyControl(this.state.activePlayerId);
        }

        hasLegalMoveRemaining() {
            if (this.state.phase !== 'move' || this.state.remainingMoves < 0) {
                return false;
            }
            const moves = this.state.remainingMoves;
            const playerId = this.state.activePlayerId;
            const boardUnits = (this.state.units || []).filter((unit) => (
                this.getUnitPlayerId(unit) === playerId
                && !unit.movedThisTurn
                && !unit.inReserve
                && !unit.combat?.stationary
            ));
            if (boardUnits.some((unit) => {
                const cost = rules.getDraftMoveCost([unit.id], this.state.units, this.state.terrain);
                return Number.isFinite(cost) && cost <= moves;
            })) {
                return true;
            }
            const reserveUnits = typeof this.getReserveUnits === 'function' ? this.getReserveUnits() : [];
            return reserveUnits.some((unit) => {
                if (this.getUnitPlayerId(unit) !== playerId) {
                    return false;
                }
                if (typeof this.isLurkerBlockedInReserve === 'function' && this.isLurkerBlockedInReserve(unit)) {
                    return false;
                }
                const cost = typeof this.unitMoveCost === 'function' ? this.unitMoveCost(unit) : 1;
                return Number.isFinite(cost) && cost <= moves;
            });
        }

        shouldShowEndMovePrompt() {
            return this.state.mode === 'game'
                && this.state.phase === 'move'
                && !this.state.victory
                && !this.state.computerMoveReview?.awaitingAck
                && !this.hasLegalMoveRemaining();
        }

        finishComputerMovePhase() {
            const review = this.state.computerMoveReview;
            if (review?.entries?.length && typeof this.hasLocalHuman === 'function' && this.hasLocalHuman()) {
                review.awaitingAck = true;
                this.updateStatus('Review the move, then click Acknowledge Move.');
                this.syncUiFromState();
                this.requestRender();
                return;
            }
            this.endMovePhase();
        }

        acknowledgeComputerMove() {
            this.state.computerMoveReview = null;
            this.endMovePhase();
        }

        endMovePhase() {
            if (this.state.mode !== 'game' || this.state.phase !== 'move') {
                return;
            }
            // Unused PIPs persist into shooting so Magicians can still declare attacks.
            this.cancelDraft(false);
            this.clearMoveTurnState();
            this.beginFormUpPhase();
        }

        clearMoveTurnState() {
            this.state.moveHistory = [];
            this.state.autoMoveGhost = null;
            this.state.computerMoveReview = null;
        }

        undoFinishedMove() {
            const entry = this.state.moveHistory?.pop();
            if (!entry) {
                this.updateStatus('No finished move to undo.');
                return;
            }
            if ((entry.kind === 'lurker-ambush' || entry.kind === 'reserve-deploy' || entry.kind === 'ensorcelled-return')
                && entry.reserveRestore
                && typeof this.restoreReserveDeploy === 'function') {
                this.restoreReserveDeploy({ reserveRestore: entry.reserveRestore });
            } else {
                geometry.restoreSnapshot(entry.positionsBefore, this.state.units);
                entry.unitIds.forEach((unitId) => {
                    const unit = this.getUnitById(unitId);
                    if (!unit) {
                        return;
                    }
                    unit.movedThisTurn = Boolean(entry.movedThisTurnBefore[unitId]);
                    if (entry.kind === 'lurker-ambush') {
                        unit.lurkerDeployments = Math.max(0, (unit.lurkerDeployments || 1) - 1);
                    }
                });
            }
            if (entry.kind === 'hold-magician-shot') {
                entry.unitIds.forEach((unitId) => {
                    const heldUnit = this.getUnitById(unitId);
                    if (heldUnit) {
                        heldUnit.heldShot = false;
                    }
                });
            }
            this.state.remainingMoves += entry.moveCost;
            if (this.state.autoMoveGhost && geometry.sameIdSet(this.state.autoMoveGhost.unitIds, entry.unitIds)) {
                this.state.autoMoveGhost = null;
            }
            this.state.selectedIds = [...entry.unitIds];
            this.updateSelectionAnalysis();
            this.syncUiFromState();
            this.requestRender();
            this.updateStatus('Last finished move undone.');
        }

        resetMovedFlags(playerId) {
            this.state.units.forEach((unit) => {
                if (!playerId || this.getUnitPlayerId(unit) === playerId) {
                    unit.movedThisTurn = false;
                    unit.attackedThisTurn = false;
                    unit.heldShot = false;
                    unit.lockedInPlace = false;
                }
            });
        }

        setPhase(phase) {
            if (this.state.phase !== phase) {
                this.state.phase = phase;
                if (phase === 'shooting') {
                    this.initializeShootingPhase();
                } else {
                    this.state.shooting = null;
                }
                if (phase === 'melee') {
                    this.initializeMeleePhase();
                } else {
                    this.state.melee = null;
                }
                if (phase !== 'shooting' && phase !== 'melee') {
                    this.state.combatResolution = null;
                }
                this.queuePhaseAnnouncement();
                return;
            }
            this.state.phase = phase;
        }

        getPhaseLabel(phase) {
            if (phase === 'form-up') {
                return 'Form Up Phase';
            }
            if (phase === 'shooting') {
                return 'Shooting Phase';
            }
            if (phase === 'melee') {
                return 'Melee Phase';
            }
            if (phase === 'move') {
                return 'Move Phase';
            }
            return phase ? `${phase} Phase` : '';
        }

        queuePhaseAnnouncement() {
            if (this.state.mode !== 'game' || this.state.setupStage !== 'game') {
                return;
            }
            this._pendingPhaseAnnouncement = {
                phase: this.state.phase,
                playerId: this.state.activePlayerId
            };
            if (this._phaseAnnouncementQueued) {
                return;
            }
            this._phaseAnnouncementQueued = true;
            const deliver = () => {
                this._phaseAnnouncementQueued = false;
                const pending = this._pendingPhaseAnnouncement;
                this._pendingPhaseAnnouncement = null;
                if (!pending || this.state.mode !== 'game' || this.state.setupStage !== 'game') {
                    return;
                }
                this.showPhaseBanner(pending.playerId, pending.phase);
            };
            if (typeof queueMicrotask === 'function') {
                queueMicrotask(deliver);
                return;
            }
            Promise.resolve().then(deliver);
        }

        phaseInkColor(colors) {
            const stroke = colors?.stroke || '#20456f';
            const hex = String(stroke).replace('#', '');
            if (!/^[0-9a-fA-F]{6}$/.test(hex)) {
                return stroke;
            }
            const red = parseInt(hex.slice(0, 2), 16);
            const green = parseInt(hex.slice(2, 4), 16);
            const blue = parseInt(hex.slice(4, 6), 16);
            const luminance = ((0.2126 * red) + (0.7152 * green) + (0.0722 * blue)) / 255;
            return luminance > 0.72 ? '#2a261f' : stroke;
        }

        showPhaseBanner(playerId, phase) {
            const banner = this.ui?.phaseBanner;
            if (!banner) {
                return;
            }
            const colors = this.getPlayerColors(playerId);
            const phaseLabel = this.getPhaseLabel(phase);
            const playerLabel = this.getPlayerSelectLabel(playerId);
            const token = `${playerId}:${phase}`;
            banner.hidden = false;
            if (banner.dataset) {
                banner.dataset.phaseToken = token;
            }
            const title = typeof banner.querySelector === 'function'
                ? banner.querySelector('.phase-banner-title')
                : null;
            const player = typeof banner.querySelector === 'function'
                ? banner.querySelector('.phase-banner-player')
                : null;
            if (title) {
                title.textContent = phaseLabel;
            }
            if (player) {
                player.textContent = playerLabel;
            }
            if (!title && !player) {
                banner.textContent = `${phaseLabel}\n${playerLabel}`;
            }
            if (banner.style && typeof banner.style.setProperty === 'function') {
                banner.style.setProperty('--phase-ink', this.phaseInkColor(colors));
            }
            if (banner.classList) {
                banner.classList.remove('is-showing');
                if (typeof banner.offsetWidth === 'number') {
                    void banner.offsetWidth;
                }
                banner.classList.add('is-showing');
            }
            if (this._phaseBannerTimer) {
                clearTimeout(this._phaseBannerTimer);
            }
            this._phaseBannerTimer = setTimeout(() => {
                if (banner.dataset && banner.dataset.phaseToken !== token) {
                    return;
                }
                banner.hidden = true;
                if (banner.classList) {
                    banner.classList.remove('is-showing');
                }
            }, 2400);
        }

        initializeShootingPhase() {
            this.state.units.forEach((unit) => {
                unit.attackedThisTurn = false;
            });
            this.state.shooting = {
                focusedAttackerId: null,
                validTargetIds: [],
                attacksByAttacker: {}
            };
            this.state.computerShotsDeclared = {
                'player-1': false,
                'player-2': false
            };
        }

        getShootingState() {
            if (!this.state.shooting) {
                this.initializeShootingPhase();
            }
            return this.state.shooting;
        }

        getMeleeActionOptions() {
            const melee = this.state.melee;
            if (!melee) {
                return {};
            }
            const entering = new Set(melee.enteringFlyerIds || []);
            return {
                skipFlyerIds: (melee.optionalFlyerIds || []).filter((unitId) => !entering.has(unitId)),
                strongholdFighterByBaseId: melee.strongholdFighterByBaseId || {}
            };
        }

        refreshMeleePhase() {
            const previous = this.state.melee || {};
            const declare = typeof rules.getMeleeDeclareInfo === 'function'
                ? rules.getMeleeDeclareInfo(this.state.units)
                : { optionalFlyerIds: [], baseAssaults: [] };
            const entering = new Set(previous.enteringFlyerIds || []);
            const strongholdFighterByBaseId = { ...(previous.strongholdFighterByBaseId || {}) };
            (declare.baseAssaults || []).forEach((assault) => {
                if (strongholdFighterByBaseId[assault.baseId] && assault.attackerIds.includes(strongholdFighterByBaseId[assault.baseId])) {
                    return;
                }
                const base = this.getUnitById(assault.baseId);
                const attackers = assault.attackerIds.map((unitId) => this.getUnitById(unitId)).filter(Boolean);
                const fighter = base && attackers.length && typeof rules.chooseStrongholdAttacker === 'function'
                    ? rules.chooseStrongholdAttacker(attackers, base)
                    : attackers[0];
                strongholdFighterByBaseId[assault.baseId] = fighter?.id || assault.attackerIds[0];
            });
            this.state.melee = {
                optionalFlyerIds: declare.optionalFlyerIds,
                enteringFlyerIds: declare.optionalFlyerIds.filter((unitId) => entering.has(unitId)),
                strongholdFighterByBaseId,
                baseAssaults: declare.baseAssaults,
                combats: [],
                combatants: [],
                participantIds: new Set()
            };
            const detected = rules.detectMeleeCombats(this.state.units, this.getMeleeActionOptions());
            this.state.melee.combats = detected.combats;
            this.state.melee.combatants = detected.combatants;
            this.state.melee.participantIds = detected.participantIds;
        }

        initializeMeleePhase() {
            this.state.melee = null;
            this.refreshMeleePhase();
        }

        toggleFlyerMeleeEntry(unitId) {
            if (this.state.mode !== 'game' || this.state.phase !== 'melee' || this.state.combatResolution) {
                return false;
            }
            const unit = this.getUnitById(unitId);
            if (!unit) {
                return false;
            }
            if (typeof this.canLocallyControl === 'function' && !this.canLocallyControl(this.getUnitPlayerId(unit))) {
                return false;
            }
            const melee = this.getMeleeState();
            if (!(melee.optionalFlyerIds || []).includes(unitId)) {
                return false;
            }
            const entering = new Set(melee.enteringFlyerIds || []);
            if (entering.has(unitId)) {
                entering.delete(unitId);
            } else {
                entering.add(unitId);
            }
            melee.enteringFlyerIds = [...entering];
            this.refreshMeleePhase();
            this.updateSelectionAnalysis();
            this.syncUiFromState();
            this.requestRender();
            const joined = (this.state.melee?.enteringFlyerIds || []).includes(unitId);
            this.updateStatus(joined ? 'Flyer will enter melee.' : 'Flyer stays aerial and out of melee.');
            return true;
        }

        chooseStrongholdFighter(unitId) {
            if (this.state.mode !== 'game' || this.state.phase !== 'melee' || this.state.combatResolution) {
                return false;
            }
            const unit = this.getUnitById(unitId);
            if (!unit) {
                return false;
            }
            if (typeof this.canLocallyControl === 'function' && !this.canLocallyControl(this.getUnitPlayerId(unit))) {
                return false;
            }
            const melee = this.getMeleeState();
            const assault = (melee.baseAssaults || []).find((entry) => entry.attackerIds.includes(unitId));
            if (!assault) {
                return false;
            }
            melee.strongholdFighterByBaseId = {
                ...(melee.strongholdFighterByBaseId || {}),
                [assault.baseId]: unitId
            };
            this.refreshMeleePhase();
            this.updateSelectionAnalysis();
            this.syncUiFromState();
            this.requestRender();
            this.updateStatus(`${unit?.type || 'Unit'} will fight the base.`);
            return true;
        }

        applyComputerMeleeActions() {
            const melee = this.getMeleeState();
            const isComputerOwned = (unit) => (
                unit && typeof this.isComputerPlayer === 'function' && this.isComputerPlayer(this.getUnitPlayerId(unit))
            );
            const entering = new Set(melee.enteringFlyerIds || []);
            (melee.optionalFlyerIds || []).forEach((unitId) => {
                if (isComputerOwned(this.getUnitById(unitId))) {
                    entering.add(unitId);
                }
            });
            melee.enteringFlyerIds = [...entering];
            (melee.baseAssaults || []).forEach((assault) => {
                const current = this.getUnitById((melee.strongholdFighterByBaseId || {})[assault.baseId]);
                if (current && typeof this.canLocallyControl === 'function' && this.canLocallyControl(this.getUnitPlayerId(current))) {
                    return;
                }
                const base = this.getUnitById(assault.baseId);
                const attackers = assault.attackerIds
                    .map((unitId) => this.getUnitById(unitId))
                    .filter((unit) => isComputerOwned(unit));
                if (!base || attackers.length === 0) {
                    return;
                }
                const fighter = typeof rules.chooseStrongholdAttacker === 'function'
                    ? rules.chooseStrongholdAttacker(attackers, base, () => Math.random())
                    : attackers[0];
                melee.strongholdFighterByBaseId = {
                    ...(melee.strongholdFighterByBaseId || {}),
                    [assault.baseId]: fighter.id
                };
            });
            this.refreshMeleePhase();
        }

        canDeclareShootingAttack(unit) {
            if (!unit || this.state.mode !== 'game') {
                return false;
            }
            const declareCost = this.getShootingDeclareCost(unit, false);
            if (declareCost > 0 && this.state.remainingMoves < declareCost) {
                return false;
            }
            return rules.canUnitShoot(unit, this.state.activePlayerId)
                && rules.getValidShootingTargets(unit, this.state.units, this.state.terrain, this.state.activePlayerId).length > 0;
        }

        hasAnyShootingAttacks() {
            return this.state.units.some((unit) => this.canDeclareShootingAttack(unit));
        }

        hasUndeclaredShootingAttacks() {
            return this.state.units.some((unit) => this.needsShootingDeclaration(unit));
        }

        hasUndeclaredLocalShootingAttacks() {
            return this.state.units.some((unit) => (
                this.needsShootingDeclaration(unit)
                && (typeof this.canLocallyControl !== 'function' || this.canLocallyControl(this.getUnitPlayerId(unit)))
            ));
        }

        getShootingAssignmentProgress() {
            const attacks = this.state.shooting?.attacksByAttacker || {};
            const assigned = Object.keys(attacks).length;
            const undeclared = this.state.units.filter((unit) => this.needsShootingDeclaration(unit)).length;
            return {
                assigned,
                total: assigned + undeclared
            };
        }

        advanceToNextTurn() {
            this.state.formUp = null;
            this.state.shooting = null;
            this.state.melee = null;
            this.state.combatResolution = null;
            this.state.selectedIds = [];
            if (this.state.victory || this.checkVictoryAtTurnEnd()) {
                this.syncUiFromState();
                return;
            }
            this.state.activePlayerId = this.getOpponentPlayerId(this.state.activePlayerId);
            this.state.remainingMoves = this.rollDie();
            this.clearMoveTurnState();
            this.resetMovedFlags(this.state.activePlayerId);
            this.setPhase('move');
            if (typeof this.captureLurkerOccupancy === 'function') {
                this.captureLurkerOccupancy();
            }
            if (typeof this.captureLocalTurnCheckpoint === 'function') {
                this.captureLocalTurnCheckpoint();
            }
            this.updateSelectionAnalysis();
            this.syncUiFromState();
            this.updateStatus(`Turn passes to ${this.getPlayerLabel(this.state.activePlayerId)}. ${this.state.remainingMoves} moves available.`);
            this.notifyController();
        }

        maybeAutoAdvanceCombatPhase() {
            if (this.isGameOver() || this.state.mode !== 'game' || this.state.combatResolution) {
                return false;
            }
            if (this.state.phase === 'shooting' && !this.hasAnyShootingAttacks()) {
                this.state.shooting = null;
                this.setPhase('melee');
                if (this.state.phase === 'melee' && this.getMeleeState().combats.length === 0) {
                    if (rules.findIsolatedLurkers(this.state.units, this.state.terrain).length > 0) {
                        this.resolveMeleePhase();
                        return false;
                    }
                    this.advanceToNextTurn();
                    return true;
                }
                this.syncUiFromState();
                this.updateStatus('No valid shooting attacks. Advancing to melee.');
                this.notifyController();
                return true;
            }
            if (this.state.phase === 'melee' && this.getMeleeState().combats.length === 0) {
                if (rules.findIsolatedLurkers(this.state.units, this.state.terrain).length > 0) {
                    this.resolveMeleePhase();
                    return false;
                }
                this.advanceToNextTurn();
                return true;
            }
            return false;
        }

        getMeleeState() {
            if (!this.state.melee) {
                this.initializeMeleePhase();
            }
            return this.state.melee;
        }

        getDeclaredTargetIds() {
            const attacks = this.state.shooting?.attacksByAttacker || {};
            return new Set(Object.values(attacks));
        }

        needsShootingDeclaration(unit) {
            if (this.state.mode !== 'game' || this.state.phase !== 'shooting' || this.state.combatResolution) {
                return false;
            }
            const attacks = this.state.shooting?.attacksByAttacker || {};
            return this.canDeclareShootingAttack(unit) && !attacks[unit.id];
        }

        isUnitShootingParticipant(unit) {
            if (this.state.mode !== 'game' || this.state.phase !== 'shooting') {
                return false;
            }
            if (this.state.combatResolution) {
                return this.state.combatResolution.participantIds.has(unit.id);
            }
            const attacks = this.state.shooting?.attacksByAttacker || {};
            const isAttacker = rules.canUnitShoot(unit, this.state.activePlayerId) && Boolean(attacks[unit.id]);
            const isTarget = Object.values(attacks).includes(unit.id);
            const isPendingTarget = (this.state.shooting?.validTargetIds || []).includes(unit.id);
            const canStillShoot = this.needsShootingDeclaration(unit);
            return isAttacker || isTarget || isPendingTarget || canStillShoot;
        }

        isUnitMeleeParticipant(unit) {
            if (this.state.mode !== 'game' || this.state.phase !== 'melee') {
                return false;
            }
            if (this.state.combatResolution) {
                return this.state.combatResolution.participantIds.has(unit.id);
            }
            return this.getMeleeState().participantIds.has(unit.id);
        }

        isUnitCombatParticipant(unit) {
            if (this.state.phase === 'shooting') {
                return this.isUnitShootingParticipant(unit);
            }
            if (this.state.phase === 'melee') {
                return this.isUnitMeleeParticipant(unit);
            }
            return false;
        }

        handleShootingClick(unit) {
            if (this.state.combatResolution) {
                return;
            }
            const shooting = this.getShootingState();
            if (!unit) {
                shooting.focusedAttackerId = null;
                shooting.validTargetIds = [];
                this.state.selectedIds = [];
                this.syncUiFromState();
                this.requestRender();
                return;
            }
            if (shooting.focusedAttackerId && shooting.validTargetIds.includes(unit.id)) {
                const attacker = this.getUnitById(shooting.focusedAttackerId);
                const alreadyDeclared = Boolean(shooting.attacksByAttacker[shooting.focusedAttackerId]);
                const declareCost = this.getShootingDeclareCost(attacker, alreadyDeclared);
                if (declareCost > 0 && this.state.remainingMoves < declareCost) {
                    this.updateStatus(`Declaring a ${attacker.type} attack requires ${declareCost} moves.`);
                    return;
                }
                shooting.attacksByAttacker[shooting.focusedAttackerId] = unit.id;
                if (declareCost > 0) {
                    this.state.remainingMoves = Math.max(0, this.state.remainingMoves - declareCost);
                }
                if (attacker) {
                    attacker.attackedThisTurn = true;
                }
                this.state.selectedIds = [shooting.focusedAttackerId];
                this.syncUiFromState();
                this.requestRender();
                this.updateStatus(alreadyDeclared ? 'Shooting target changed.' : 'Shooting attack declared.');
                return;
            }
            if (rules.isRangedUnit(unit)) {
                if (typeof this.canLocallyControl === 'function' && !this.canLocallyControl(this.getUnitPlayerId(unit))) {
                    this.updateStatus('Only you can declare shooting for your own units.');
                    return;
                }
                if (unit.ranged.requiresOwnTurn && this.getUnitPlayerId(unit) !== this.state.activePlayerId) {
                    this.updateStatus('Only the active side can declare shooting attacks.');
                    return;
                }
                const alreadyDeclared = Boolean(shooting.attacksByAttacker[unit.id]);
                if (!rules.canUnitShoot(unit, this.state.activePlayerId, { allowAlreadyAttacked: alreadyDeclared })) {
                    shooting.focusedAttackerId = null;
                    shooting.validTargetIds = [];
                    this.state.selectedIds = [];
                    this.syncUiFromState();
                    this.requestRender();
                    const status = rules.isMagicianUnit(unit) && unit.attackedThisTurn && !alreadyDeclared
                        ? `${unit.type} has already attacked this turn.`
                        : `${unit.type} cannot shoot after moving this turn.`;
                    this.updateStatus(status);
                    return;
                }
                const declareCost = this.getShootingDeclareCost(unit, alreadyDeclared);
                if (declareCost > 0 && this.state.remainingMoves < declareCost) {
                    this.updateStatus(`Declaring a ${unit.type} attack requires ${declareCost} moves.`);
                    return;
                }
                const validTargetIds = rules.getValidShootingTargets(
                    unit,
                    this.state.units,
                    this.state.terrain,
                    this.state.activePlayerId,
                    { allowAlreadyAttacked: alreadyDeclared }
                );
                if (validTargetIds.length === 0) {
                    shooting.focusedAttackerId = null;
                    shooting.validTargetIds = [];
                    this.state.selectedIds = [];
                    this.syncUiFromState();
                    this.requestRender();
                    this.updateStatus(`${unit.type} cannot shoot while engaged in melee.`);
                    return;
                }
                shooting.focusedAttackerId = unit.id;
                shooting.validTargetIds = validTargetIds;
                this.state.selectedIds = [unit.id];
                this.updateStatus(alreadyDeclared
                    ? `${unit.type} selected. Choose a new target.`
                    : `${unit.type} selected for shooting.`);
                return;
            }
            if (!shooting.focusedAttackerId) {
                return;
            }
            if (!shooting.validTargetIds.includes(unit.id)) {
                this.updateStatus('That target is not in the selected shooter\'s firing lane.');
                return;
            }
        }

        rollDie() {
            return 1 + Math.floor(Math.random() * 6);
        }

        recordLosses(destroyedUnits) {
            destroyedUnits.forEach((unit) => {
                const loss = {
                    id: unit.id,
                    type: unit.type,
                    value: unit.value
                };
                if (unit.isGeneral) {
                    loss.isGeneral = true;
                }
                this.state.losses[this.getUnitPlayerId(unit)].push(loss);
            });
        }

        buildCombatResolution(snapshot, result, phase) {
            const allIds = Object.keys(snapshot);
            const participantIds = new Set();
            const ghostSnapshot = {};
            const destroyedIds = new Set(result.destroyedUnits.map((unit) => unit.id));
            const ensorcelledIds = new Set((result.ensorcelledUnits || []).map((unit) => unit.id));
            const lurkerReturnedIds = new Set((result.lurkerReturnedUnits || []).map((unit) => unit.id));
            allIds.forEach((unitId) => {
                const before = snapshot[unitId];
                const live = result.units.find((unit) => unit.id === unitId)
                    || result.destroyedUnits.find((unit) => unit.id === unitId)
                    || (result.ensorcelledUnits || []).find((unit) => unit.id === unitId)
                    || (result.lurkerReturnedUnits || []).find((unit) => unit.id === unitId)
                    || null;
                if (destroyedIds.has(unitId)
                    || ensorcelledIds.has(unitId)
                    || lurkerReturnedIds.has(unitId)
                    || !live
                    || this.hasUnitMoved(before, live)) {
                    ghostSnapshot[unitId] = { ...before };
                    participantIds.add(unitId);
                }
            });
            result.results.forEach((entry) => {
                if (phase === 'shooting') {
                    participantIds.add(entry.primaryAttackerId);
                    participantIds.add(entry.defenderId);
                    entry.attackerIds.forEach((attackerId) => participantIds.add(attackerId));
                    return;
                }
                entry.leftUnitIds.forEach((unitId) => participantIds.add(unitId));
                entry.rightUnitIds.forEach((unitId) => participantIds.add(unitId));
            });
            return {
                phase,
                ghostSnapshot,
                destroyedIds,
                ensorcelledIds,
                lurkerReturnedIds,
                recycledUnits: (result.destroyedUnits || []).filter((unit) => this.isReserveRecycleType(unit)),
                ensorcelledUnits: result.ensorcelledUnits || [],
                lurkerReturnedUnits: result.lurkerReturnedUnits || [],
                movedUnitIds: Object.keys(ghostSnapshot),
                recoilDestructions: (result.recoilDestructions || []).filter((entry) => entry.kind !== 'flee'),
                attacksByAttacker: null,
                results: result.results.map((entry) => ({
                    ...entry,
                    attackerIds: entry.attackerIds ? [...entry.attackerIds] : undefined,
                    leftUnitIds: entry.leftUnitIds ? [...entry.leftUnitIds] : undefined,
                    rightUnitIds: entry.rightUnitIds ? [...entry.rightUnitIds] : undefined
                })),
                participantIds
            };
        }

        logCombatResults(result, phase) {
            const lurkerReturns = result.lurkerReturnedUnits || [];
            if (!result.results.length && lurkerReturns.length === 0) {
                console.info(`${phase} resolved with no combats.`);
                return;
            }
            console.groupCollapsed(`${phase} resolution: ${result.results.length} combats`);
            result.results.forEach((entry) => {
                if (phase === 'shooting') {
                    const attackerList = this.describeCombatUnits(result, entry.attackerIds);
                    const defender = this.describeCombatUnits(result, [entry.defenderId]);
                    console.log(
                        `${attackerList} vs ${defender}`
                        + ` | ${this.getCombatSideLabel(result, entry.primaryAttackerId)} roll ${entry.attackerRoll}`
                        + ` | ${this.getCombatSideLabel(result, entry.primaryAttackerId)} modifiers ${this.formatCombatModifiers(entry.attackerModifiers)}`
                        + ` | ${this.getCombatSideLabel(result, entry.defenderId)} roll ${entry.defenderRoll}`
                        + ` | ${this.getCombatSideLabel(result, entry.defenderId)} modifiers ${this.formatCombatModifiers(entry.defenderModifiers)}`
                        + ` | totals ${entry.attackerTotal} vs ${entry.defenderTotal}`
                        + ` | result ${entry.outcome}${entry.loserId ? ` (${this.describeCombatUnits(result, [entry.loserId])})` : ''}`
                        + `${entry.destructionRule ? ` | rule ${entry.destructionRule}` : ''}`
                    );
                    return;
                }
                const leftLabel = this.getCombatSideLabel(result, entry.leftPrimaryId);
                const rightLabel = this.getCombatSideLabel(result, entry.rightPrimaryId);
                console.log(
                    `${this.describeCombatUnits(result, entry.leftUnitIds)} vs ${this.describeCombatUnits(result, entry.rightUnitIds)}`
                    + ` | ${leftLabel} roll ${entry.leftRoll}`
                    + ` | ${leftLabel} modifiers ${this.formatCombatModifiers(entry.leftModifiers)}`
                    + ` | ${rightLabel} roll ${entry.rightRoll}`
                    + ` | ${rightLabel} modifiers ${this.formatCombatModifiers(entry.rightModifiers)}`
                    + ` | totals ${entry.leftTotal} vs ${entry.rightTotal}`
                    + ` | result ${entry.outcome}${entry.loserCombatantId ? ` (${this.describeCombatantById(result, entry.loserCombatantId)})` : ''}`
                    + `${entry.destructionRule ? ` | rule ${entry.destructionRule}` : ''}`
                );
            });
            (result.recoilDestructions || []).forEach((entry) => {
                console.log(`recoil destruction: ${this.describeCombatUnits(result, [entry.unitId])} | reason ${entry.reason}`);
            });
            (result.ensorcelledUnits || []).forEach((unit) => {
                const ensorceller = unit.ensorcelledByUnitId === null
                    ? 'self (rolled 1)'
                    : (this.getCombatUnit(result, unit.ensorcelledByUnitId)
                        ? this.describeCombatUnits(result, [unit.ensorcelledByUnitId])
                        : unit.ensorcelledByUnitId);
                console.log(`ensorcelled: ${this.describeCombatUnits(result, [unit.id])} | ensorcelled by ${ensorceller}`);
            });
            lurkerReturns.forEach((unit) => {
                const why = unit.lurkerReturnReason === 'isolation' ? 'isolated at 600 paces' : 'minor loss';
                console.log(`lurkers to reserve: ${this.describeCombatUnits(result, [unit.id])} | ${why}`);
            });
            console.groupEnd();
        }

        getCombatUnit(result, unitId) {
            return result.units.find((unit) => unit.id === unitId)
                || result.destroyedUnits.find((unit) => unit.id === unitId)
                || (result.ensorcelledUnits || []).find((unit) => unit.id === unitId)
                || (result.lurkerReturnedUnits || []).find((unit) => unit.id === unitId)
                || null;
        }

        getCombatSideLabel(result, unitId) {
            const unit = this.getCombatUnit(result, unitId);
            return unit ? this.getPlayerLabel(this.getUnitPlayerId(unit)) : 'unknown';
        }

        describeCombatUnits(result, unitIds) {
            return unitIds
                .map((unitId) => this.getCombatUnit(result, unitId))
                .filter(Boolean)
                .map((unit) => `${this.getPlayerLabel(this.getUnitPlayerId(unit))} ${unit.type} ${unit.id}`)
                .join(', ');
        }

        describeCombatantById(result, combatantId) {
            const entry = result.results.find((combatResult) => combatResult.leftCombatantId === combatantId || combatResult.rightCombatantId === combatantId);
            if (!entry) {
                return combatantId;
            }
            return entry.leftCombatantId === combatantId
                ? this.describeCombatUnits(result, entry.leftUnitIds)
                : this.describeCombatUnits(result, entry.rightUnitIds);
        }

        formatCombatModifiers(modifiers) {
            if (!modifiers || modifiers.length === 0) {
                return 'none';
            }
            return modifiers
                .map((modifier) => `${modifier.id} ${modifier.value >= 0 ? '+' : ''}${modifier.value}`)
                .join(', ');
        }

        skipShootingPhase() {
            this.state.shooting = null;
            this.state.selectedIds = [];
            this.setPhase('melee');
            if (this.maybeAutoAdvanceCombatPhase()) {
                return;
            }
            this.updateSelectionAnalysis();
            this.syncUiFromState();
            this.updateStatus('Shooting skipped. Melee phase: resolve all detected combats.');
            this.notifyController();
        }

        openSkipShootingConfirmation() {
            this.state.confirmation = 'skip-shooting';
            this.syncUiFromState();
        }

        resolveShootingPhase(options = {}) {
            if (this.state.mode !== 'game' || this.state.phase !== 'shooting') {
                return;
            }
            if (this.state.combatResolution) {
                return;
            }
            const shooting = this.getShootingState();
            if (this.hasUndeclaredLocalShootingAttacks() && !options.skipUndeclared) {
                this.openSkipShootingConfirmation();
                return;
            }
            this.state.confirmation = null;
            if (Object.keys(shooting.attacksByAttacker || {}).length === 0) {
                this.skipShootingPhase();
                return;
            }
            const snapshot = geometry.snapshotPositions(this.state.units.map((unit) => unit.id), this.state.units);
            const declaredAttacks = { ...(shooting.attacksByAttacker || {}) };
            const result = rules.resolveShooting(
                this.state.units,
                shooting.attacksByAttacker,
                this.state.terrain,
                () => this.rollDie(),
                this.state.activePlayerId
            );
            if (typeof this.recordAnalysisCombat === 'function') {
                this.recordAnalysisCombat('shooting', result);
            }
            this.state.units = result.units;
            this.recordLosses(result.destroyedUnits);
            this.state.combatResolution = this.buildCombatResolution(snapshot, result, 'shooting');
            this.state.combatResolution.attacksByAttacker = declaredAttacks;
            this.settleEnsorcelledUnits(result.ensorcelledUnits);
            this.settleLurkerReturns(result.lurkerReturnedUnits);
            this.logCombatResults(result, 'shooting');
            this.state.selectedIds = [];
            this.state.shooting = null;
            if (result.baseFellPlayerId && this.declareVictory(result.baseFellPlayerId, 'base-lost')) {
                this.notifyController();
                return;
            }
            this.updateSelectionAnalysis();
            this.syncUiFromState();
            const ensorcelledCount = (result.ensorcelledUnits || []).length;
            const lurkerCount = (result.lurkerReturnedUnits || []).length;
            const destroyedCount = result.destroyedUnits.length;
            const summary = [];
            if (destroyedCount > 0) {
                summary.push(`${destroyedCount} destroyed`);
            }
            if (ensorcelledCount > 0) {
                summary.push(`${ensorcelledCount} ensorcelled`);
            }
            if (lurkerCount > 0) {
                summary.push(`${lurkerCount} lurkers to reserve`);
            }
            this.updateStatus(`Shooting resolved${summary.length ? `: ${summary.join(', ')}` : ''}. Review the aftermath, then click Acknowledge Shooting.`);
            this.notifyController();
        }

        resolveMeleePhase() {
            if (this.state.mode !== 'game' || this.state.phase !== 'melee' || this.state.combatResolution) {
                return;
            }
            const snapshot = geometry.snapshotPositions(this.state.units.map((unit) => unit.id), this.state.units);
            if (typeof this.applyComputerMeleeActions === 'function') {
                this.applyComputerMeleeActions();
            }
            const meleeOptions = this.getMeleeActionOptions();
            const committedFlyerIds = new Set(this.state.melee?.enteringFlyerIds || []);
            const result = rules.resolveMelee(
                this.state.units,
                this.state.terrain,
                () => this.rollDie(),
                Math.random,
                meleeOptions
            );
            const postMelee = rules.detectMeleeCombats(result.units);
            (result.units || []).forEach((unit) => {
                if (unit.type !== 'Flyers') {
                    return;
                }
                const committed = committedFlyerIds.has(unit.id) || Boolean(unit.grounded);
                unit.grounded = committed && postMelee.participantIds.has(unit.id);
            });
            if (typeof this.recordAnalysisCombat === 'function') {
                this.recordAnalysisCombat('melee', result);
            }
            this.state.units = result.units;
            this.recordLosses(result.destroyedUnits);
            this.state.combatResolution = this.buildCombatResolution(snapshot, result, 'melee');
            this.settleEnsorcelledUnits(result.ensorcelledUnits);
            this.settleLurkerReturns(result.lurkerReturnedUnits);
            this.logCombatResults(result, 'melee');
            this.state.selectedIds = [];
            this.state.melee = null;
            if (result.baseFellPlayerId && this.declareVictory(result.baseFellPlayerId, 'base-lost')) {
                this.notifyController();
                return;
            }
            this.updateSelectionAnalysis();
            this.syncUiFromState();
            const lurkerCount = (result.lurkerReturnedUnits || []).length;
            const lurkerNote = lurkerCount > 0 ? `, ${lurkerCount} lurkers to reserve` : '';
            this.updateStatus(`Melee resolved: ${result.destroyedUnits.length} units destroyed${lurkerNote}. Review the aftermath, then click Acknowledge Melee.`);
            this.notifyController();
        }

        getLossSummary(side) {
            const losses = this.state.losses[side] || [];
            const reserveIds = new Set(this.getReserveUnits().map((unit) => unit.id));
            const points = losses.reduce((sum, unit) => sum + unit.value, 0);
            const title = losses.length === 0
                ? 'No losses.'
                : losses.map((unit) => {
                    const suffix = reserveIds.has(unit.id) ? ' in reserve' : '';
                    return `${unit.type} (${unit.value})${suffix}`;
                }).join('\n');
            return { points, title };
        }

        hasUnitMovedThisTurn(unit) {
            return Boolean(unit && unit.movedThisTurn);
        }

        getFormUpPreview() {
            if (this.state.autoMovePreview) {
                const preview = rules.resolveAutomaticFormUp(
                    this.state.autoMovePreview.afterUnits,
                    this.state.activePlayerId,
                    this.state.terrain
                );
                if (preview.movedUnitIds.length > 0) {
                    return preview;
                }
                return {
                    units: this.state.autoMovePreview.afterUnits,
                    movedUnitIds: [...this.state.autoMovePreview.unitIds]
                };
            }
            if (!this.state.showFormUpPreview) {
                return null;
            }
            if (this.state.mode === 'game' && this.state.phase !== 'move') {
                return null;
            }
            const result = rules.resolveAutomaticFormUp(this.state.units, this.state.activePlayerId, this.state.terrain);
            if (!result || result.movedUnitIds.length === 0) {
                return null;
            }
            return result;
        }

        beginFormUpPhase() {
            if (typeof this.captureEndMoveCheckpoint === 'function') {
                this.captureEndMoveCheckpoint();
            }
            this.clearMoveTurnState();
            const activeUnits = this.state.units.filter((unit) => this.getUnitPlayerId(unit) === this.state.activePlayerId);
            const activeIds = activeUnits.map((unit) => unit.id);
            const ghostSnapshot = geometry.snapshotPositions(activeIds, this.state.units);
            const result = rules.resolveAutomaticFormUp(this.state.units, this.state.activePlayerId, this.state.terrain);

            this.state.units = result.units;
            const movedUnitIds = new Set(result.movedUnitIds);
            this.state.units.forEach((unit) => {
                if (movedUnitIds.has(unit.id)) {
                    unit.movedThisTurn = true;
                }
            });
            if (result.movedUnitIds.length === 0) {
                this.state.formUp = null;
                this.setPhase('shooting');
                if (this.maybeAutoAdvanceCombatPhase()) {
                    this.notifyController();
                    return;
                }
                this.updateSelectionAnalysis();
                this.syncUiFromState();
                this.updateStatus('No units qualified to form up. Advancing to shooting.');
                this.notifyController();
                return;
            }
            this.setPhase('form-up');
            this.state.formUp = {
                ghostSnapshot,
                movedUnitIds: result.movedUnitIds
            };
            this.updateSelectionAnalysis();
            this.syncUiFromState();
            if (result.movedUnitIds.length > 0) {
                this.updateStatus('Form up applied automatically. Review the ghosted original positions, then click Acknowledge Forming Up.');
                this.notifyController();
                return;
            }
            this.updateStatus('No units qualified to form up. Click Acknowledge Forming Up to continue to shooting.');
            this.notifyController();
        }

        isLocalDefeat() {
            const victory = this.state.victory;
            if (!victory || typeof this.isLocalPlayer !== 'function') {
                return false;
            }
            const locals = ['player-1', 'player-2'].filter((playerId) => this.isLocalPlayer(playerId));
            return locals.length === 1 && locals[0] === victory.loserPlayerId;
        }

        acknowledgeButtonLabel() {
            if (this.state.victory && this.state.victoryModalDismissed) {
                return this.isLocalDefeat() ? 'Defeat' : 'Victory';
            }
            if (this.state.computerMoveReview?.awaitingAck) {
                return 'Acknowledge Move';
            }
            if (this.state.phase === 'form-up') {
                return 'Acknowledge Forming Up';
            }
            if (this.state.phase === 'melee' || this.state.combatResolution?.phase === 'melee') {
                return 'Acknowledge Melee';
            }
            return 'Acknowledge Shooting';
        }

        acknowledgePhase() {
            if (this.state.victory) {
                if (this.state.victoryModalDismissed) {
                    this.reopenVictoryModal();
                }
                return;
            }
            if (this.state.mode !== 'game') {
                return;
            }
            if (this.state.computerMoveReview?.awaitingAck) {
                this.acknowledgeComputerMove();
                return;
            }
            if (this.state.phase === 'form-up') {
                this.state.formUp = null;
                this.setPhase('shooting');
                if (this.maybeAutoAdvanceCombatPhase()) {
                    this.notifyController();
                    return;
                }
                this.syncUiFromState();
                this.updateStatus('Shooting phase: select a ranged unit, assign valid targets, then resolve shooting.');
                this.notifyController();
                return;
            }
            if (this.state.phase === 'shooting') {
                if (this.state.combatResolution) {
                    this.settleRecycledCasualties();
                    this.state.combatResolution = null;
                    this.setPhase('melee');
                    if (this.maybeAutoAdvanceCombatPhase()) {
                        this.notifyController();
                        return;
                    }
                    this.syncUiFromState();
                    this.updateStatus('Melee phase: resolve all detected combats.');
                    this.notifyController();
                    return;
                }
                this.setPhase('melee');
                if (this.maybeAutoAdvanceCombatPhase()) {
                    this.notifyController();
                    return;
                }
                this.syncUiFromState();
                this.updateStatus('Melee phase: resolve all detected combats.');
                this.notifyController();
                return;
            }
            if (this.state.phase === 'melee' && this.state.combatResolution) {
                this.settleRecycledCasualties();
                this.advanceToNextTurn();
            }
        }

        evaluateDraft() {
            if (!this.state.draft) {
                return;
            }
            if (this.state.draft.kind === 'reserve-deploy') {
                const unit = this.getUnitById(this.state.draft.unitIds[0]);
                const result = this.validateReserveDeploy(unit, this.state.units, this.state.terrain);
                this.state.draft.invalidIds = result.invalid ? new Set(this.state.draft.unitIds) : new Set();
                this.state.draft.reasonById = result.invalid
                    ? new Map([[this.state.draft.unitIds[0], result.reason]])
                    : new Map();
                this.syncUiFromState();
                return;
            }
            if (this.state.draft.kind === 'ensorcelled-return') {
                const unit = this.getUnitById(this.state.draft.unitIds[0]);
                const result = this.validateEnsorcelledReturn(unit, this.state.units, this.state.terrain);
                this.state.draft.invalidIds = result.invalid ? new Set(this.state.draft.unitIds) : new Set();
                this.state.draft.reasonById = result.invalid
                    ? new Map([[this.state.draft.unitIds[0], result.reason]])
                    : new Map();
                this.syncUiFromState();
                return;
            }
            if (this.state.draft.kind === 'lurker-ambush') {
                const unit = this.getUnitById(this.state.draft.unitIds[0]);
                const result = this.validateLurkerAmbush(unit, this.state.units, this.state.terrain);
                this.state.draft.invalidIds = result.invalid ? new Set(this.state.draft.unitIds) : new Set();
                this.state.draft.reasonById = result.invalid
                    ? new Map([[this.state.draft.unitIds[0], result.reason]])
                    : new Map();
                this.syncUiFromState();
                return;
            }
            const result = rules.validateDraftState(this.state.draft, this.state.units, this.state.terrain);
            this.state.draft.invalidIds = result.invalidIds;
            this.state.draft.reasonById = result.reasonById;
            this.state.draft.labelsById = result.labelsById;
            this.state.draft.cornerViolations = result.cornerViolations;
            this.syncUiFromState();
        }

        updateSelectionAnalysis() {
            this.state.selectionAnalysis = rules.analyzeSelection(this.getSelectedUnits());
            this.refreshAiEvaluationIfEnabled();
            this.syncUiFromState();
        }

    }

    function install(GameFlowPrototype) {
        const descriptors = Object.getOwnPropertyDescriptors(GameFlowMethods.prototype);
        delete descriptors.constructor;
        Object.defineProperties(GameFlowPrototype.prototype, descriptors);
    }

    return { install };
}));
