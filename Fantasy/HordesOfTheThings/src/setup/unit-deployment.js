(function (root, factory) {
    if (typeof module !== 'undefined' && module.exports) {
        module.exports = factory(
            require('../data.js'),
            require('../geometry.js'),
            require('../rules/index.js')
        );
        return;
    }
    root.HordesUnitDeployment = factory(root.HordesData, root.HordesGeometry, root.HordesRules);
}(typeof globalThis !== 'undefined' ? globalThis : this, function (data, geometry, rules) {
    function install(Prototype) {
        Object.assign(Prototype.prototype, {
            getDeploymentSetup() {
                return this.state.setup?.deployment || null;
            },

            getDeploymentZone(playerId) {
                const deployment = this.getDeploymentSetup();
                if (!deployment) {
                    return null;
                }
                return deployment.zoneByPlayerId[playerId] || null;
            },

            getDeploymentPlayerTotal(playerId) {
                const draft = this.getArmyDraft(playerId);
                if (!draft || !draft.counts) {
                    return 0;
                }
                return Object.entries(draft.counts).reduce((sum, [type, count]) => {
                    if (data.isLurkerType(type)) {
                        return sum;
                    }
                    return sum + Math.max(0, Number(count) || 0);
                }, 0);
            },

            getDefaultDeploymentRotation(playerId) {
                const zone = this.getDeploymentZone(playerId);
                return zone === 'bottom' ? 0 : Math.PI;
            },

            initializeUnitDeployment() {
                const terrain = this.getTerrainSetup();
                if (!terrain) {
                    return null;
                }
                const defenderPlayerId = terrain.defenderPlayerId;
                const attackerPlayerId = this.getOpponentPlayerId(defenderPlayerId);
                const tray = [];
                data.PLAYER_IDS.forEach((playerId) => {
                    const draft = this.getArmyDraft(playerId);
                    const faction = this.getPlayer(playerId)?.faction;
                    if (typeof this.ensureArmyGeneral === 'function') {
                        this.ensureArmyGeneral(playerId);
                    }
                    const generalType = draft?.generalType;
                    Object.entries(draft?.counts || {}).forEach(([type, count]) => {
                        if (data.isLurkerType(type)) {
                            return;
                        }
                        for (let index = 0; index < (count || 0); index += 1) {
                            tray.push({
                                draftId: `${playerId}-${type}-${index + 1}`,
                                playerId,
                                type,
                                faction,
                                isGeneral: generalType === type && index === 0
                            });
                        }
                    });
                });
                this.state.setup.deployment = {
                    defenderPlayerId,
                    attackerPlayerId,
                    activePlayerId: defenderPlayerId,
                    zoneByPlayerId: {
                        [defenderPlayerId]: 'bottom',
                        [attackerPlayerId]: 'top'
                    },
                    tray,
                    selectedTrayId: null,
                    selectedUnitId: null,
                    deployedByPlayerId: {
                        'player-1': [],
                        'player-2': []
                    },
                    interaction: null
                };
                delete this.state.setupCameras?.deployment;
                this.state.units = [];
                this.spawnDefenderBase();
                this.state.selectedIds = [];
                this.state.draft = null;
                this.state.formUp = null;
                this.state.shooting = null;
                this.state.melee = null;
                this.state.combatResolution = null;
                this.state.losses = { 'player-1': [], 'player-2': [] };
                this.state.reserveUnits = [];
                this.state.editHistory = [];
                this.state.placingUnit = false;
                this.state.mode = 'edit';
                this.updateStatus(`${this.getPlayerLabel(defenderPlayerId)} deploys first in the bottom quarter. ${this.getPlayerLabel(attackerPlayerId)} will deploy in the top quarter.`);
                return this.state.setup.deployment;
            },

            bindUnitDeploymentUi() {
                if (this.ui.deploymentCanvas) {
                    this.ui.deploymentCanvas.addEventListener('pointerdown', (event) => this.onDeploymentPointerDown(event));
                    this.ui.deploymentCanvas.addEventListener('pointermove', (event) => this.onDeploymentPointerMove(event));
                    this.ui.deploymentCanvas.addEventListener('pointerup', (event) => this.onDeploymentPointerUp(event));
                    this.ui.deploymentCanvas.addEventListener('pointercancel', (event) => this.onDeploymentPointerUp(event));
                    this.ui.deploymentCanvas.addEventListener('contextmenu', (event) => event.preventDefault());
                    this.ui.deploymentCanvas.addEventListener('mousedown', (event) => {
                        if (event.button === 1) {
                            event.preventDefault();
                        }
                    });
                    this.ui.deploymentCanvas.addEventListener('auxclick', (event) => {
                        if (event.button === 1) {
                            event.preventDefault();
                        }
                    });
                    this.ui.deploymentCanvas.addEventListener('wheel', (event) => {
                        event.preventDefault();
                        this.zoomSetupAt(event, 'deployment', this.ui.deploymentCanvas);
                        this.renderUnitDeployment();
                    }, { passive: false });
                }
                window.addEventListener('pointermove', (event) => this.onDeploymentArmedPointerMove(event));
                if (this.ui.autoDeployButton) {
                    this.ui.autoDeployButton.addEventListener('click', () => this.autoDeployActiveArmy());
                }
                if (this.ui.flipDeploymentBoardButton) {
                    this.ui.flipDeploymentBoardButton.addEventListener('click', () => this.toggleBoardView());
                }
                if (this.ui.returnToTrayButton) {
                    this.ui.returnToTrayButton.addEventListener('click', () => this.returnSelectedUnitsToTray());
                }
                if (this.ui.finishDeploymentButton) {
                    this.ui.finishDeploymentButton.addEventListener('click', () => this.finishDeploymentTurn());
                }
                if (this.ui.deploymentSnapCheckbox) {
                    this.ui.deploymentSnapCheckbox.addEventListener('change', () => {
                        this.state.snapEnabled = this.ui.deploymentSnapCheckbox.checked;
                        this.updateStatus(`Snapping ${this.state.snapEnabled ? 'enabled' : 'disabled'} for deployment.`);
                    });
                }
            },

            withDeploymentView(fn) {
                const previousCanvas = this.canvas;
                const previousCamera = this.state.camera;
                this.canvas = this.ui.deploymentCanvas || previousCanvas;
                this.state.camera = this.getSetupCamera('deployment');
                try {
                    return fn();
                } finally {
                    this.canvas = previousCanvas;
                    this.state.camera = previousCamera;
                }
            },

            deploymentScreenToWorld(event) {
                return this.withDeploymentView(() => this.screenToWorld(event.clientX, event.clientY));
            },

            isEventOverElement(event, element) {
                if (!event || !element || typeof element.getBoundingClientRect !== 'function') {
                    return false;
                }
                const rect = element.getBoundingClientRect();
                const left = rect.left;
                const top = rect.top;
                const right = Number.isFinite(rect.right) ? rect.right : left + rect.width;
                const bottom = Number.isFinite(rect.bottom) ? rect.bottom : top + rect.height;
                if (!(right > left) || !(bottom > top)) {
                    return false;
                }
                return event.clientX >= left
                    && event.clientX <= right
                    && event.clientY >= top
                    && event.clientY <= bottom;
            },

            isEventOverDeploymentCanvas(event) {
                return this.isEventOverElement(event, this.ui.deploymentCanvas);
            },

            isEventOverDeploymentTray(event) {
                return this.isEventOverElement(event, this.ui.deploymentTray);
            },

            isUnitPlacementInZone(unit, playerId) {
                const bounds = this.getDeploymentZoneBounds(playerId);
                if (!bounds) {
                    return false;
                }
                const corners = Object.values(geometry.getUnitCorners(unit));
                return corners.every((corner) => (
                    corner.x >= 0
                    && corner.x <= data.BOARD_SIZE
                    && corner.y >= bounds.minY
                    && corner.y <= bounds.maxY
                ));
            },

            findDeploymentOverlap(candidateUnit, skipId) {
                return this.state.units.find((unit) => {
                    if (skipId && unit.id === skipId) {
                        return false;
                    }
                    return geometry.unitsOverlap(candidateUnit, unit);
                }) || null;
            },

            snapDeploymentUnits(units, movingUnitIds) {
                if (!this.state.snapEnabled || units.length === 0) {
                    return;
                }
                const movingIdSet = new Set(movingUnitIds);
                const stationaryUnits = this.state.units.filter((unit) => !movingIdSet.has(unit.id));
                const snapOffset = geometry.findFriendlySnapOffset(units, stationaryUnits);
                if (!snapOffset) {
                    return;
                }
                units.forEach((unit) => {
                    Object.assign(unit, geometry.applyFriendlySnap(unit, snapOffset));
                });
            },

            buildDeployedUnit(trayEntry, point, allocateUnitId = () => this.allocateUnitId()) {
                const unit = data.createUnit(
                    trayEntry.type,
                    trayEntry.playerId,
                    trayEntry.faction,
                    {
                        x: point.x - (data.UNIT_WIDTH / 2),
                        y: point.y + (data.UNIT_TYPES[trayEntry.type].depth / 2),
                        rotation: this.getDefaultDeploymentRotation(trayEntry.playerId)
                    },
                    allocateUnitId
                );
                unit.draftId = trayEntry.draftId;
                unit.isGeneral = Boolean(trayEntry.isGeneral);
                return unit;
            },

            areDeploymentUnitsLegal(units) {
                return (units || []).every((unit) => (
                    unit
                    && this.isUnitPlacementInZone(unit, this.getUnitPlayerId(unit))
                    && !this.findDeploymentOverlap(unit, unit.id)
                ));
            },

            restoreIllegalDeploymentPlacement(interaction) {
                if (this.state.setupStage !== 'unit-deployment' || !interaction?.dragBase || !interaction.draftIds) {
                    return false;
                }
                if (!['move-edit', 'rotate-single', 'rotate-rank'].includes(interaction.type)) {
                    return false;
                }
                const units = interaction.draftIds.map((unitId) => this.getUnitById(unitId)).filter(Boolean);
                if (units.length === 0 || this.areDeploymentUnitsLegal(units)) {
                    return false;
                }
                geometry.restoreSnapshot(interaction.dragBase, this.state.units);
                this.updateSelectionAnalysis();
                this.updateStatus('Invalid move: deployed units must stay on the board, inside the assigned quarter, and cannot overlap.');
                return true;
            },

            syncDeploymentSelection() {
                const deployment = this.getDeploymentSetup();
                if (!deployment) {
                    return;
                }
                deployment.selectedUnitId = this.state.selectedIds[0] || null;
                if (this.state.selectedIds.length > 0) {
                    deployment.selectedTrayId = null;
                }
            },

            buildTrayEntryFromUnit(unit) {
                return {
                    draftId: unit.draftId || `${unit.playerId}-${unit.type}-${unit.id}`,
                    playerId: this.getUnitPlayerId(unit),
                    type: unit.type,
                    faction: unit.faction,
                    isGeneral: Boolean(unit.isGeneral)
                };
            },

            spawnDefenderBase() {
                const base = this.getTerrainSetup()?.base;
                if (!base) {
                    return null;
                }
                if (!Number.isFinite(this.nextUnitId)) {
                    this.nextUnitId = 1;
                }
                const unit = data.createUnit('Base', base.playerId, base.faction, {
                    x: base.x,
                    y: base.y,
                    rotation: base.rotation || 0
                }, () => this.allocateUnitId());
                this.state.units.push(unit);
                return unit;
            },

            returnDeployedUnitsToTray(unitIds) {
                const deployment = this.getDeploymentSetup();
                if (!deployment || this.state.setupStage !== 'unit-deployment') {
                    return 0;
                }
                const activePlayerId = deployment.activePlayerId;
                const returnedIds = [];
                (unitIds || []).forEach((unitId) => {
                    const unit = this.getUnitById(unitId);
                    if (!unit || unit.combat?.stationary || this.getUnitPlayerId(unit) !== activePlayerId) {
                        return;
                    }
                    const trayEntry = this.buildTrayEntryFromUnit(unit);
                    if (!deployment.tray.some((entry) => entry.draftId === trayEntry.draftId)) {
                        deployment.tray.push(trayEntry);
                    }
                    returnedIds.push(unit.id);
                });
                if (returnedIds.length === 0) {
                    return 0;
                }
                const returnedIdSet = new Set(returnedIds);
                this.state.units = this.state.units.filter((unit) => !returnedIdSet.has(unit.id));
                deployment.deployedByPlayerId[activePlayerId] = (deployment.deployedByPlayerId[activePlayerId] || [])
                    .filter((unitId) => !returnedIdSet.has(unitId));
                this.state.selectedIds = this.state.selectedIds.filter((unitId) => !returnedIdSet.has(unitId));
                deployment.selectedUnitId = this.state.selectedIds[0] || null;
                this.updateSelectionAnalysis();
                this.syncUiFromState();
                this.updateStatus(returnedIds.length === 1
                    ? 'Returned 1 unit to the tray.'
                    : `Returned ${returnedIds.length} units to the tray.`);
                return returnedIds.length;
            },

            returnSelectedUnitsToTray() {
                return this.returnDeployedUnitsToTray([...this.state.selectedIds]);
            },

            canFinishDeploymentTurn() {
                const deployment = this.getDeploymentSetup();
                if (!deployment) {
                    return false;
                }
                const activePlayerId = deployment.activePlayerId;
                const expected = this.getDeploymentPlayerTotal(activePlayerId);
                const deployed = deployment.deployedByPlayerId[activePlayerId].length;
                if (deployed !== expected) {
                    return false;
                }
                return deployment.deployedByPlayerId[activePlayerId]
                    .map((unitId) => this.getUnitById(unitId))
                    .every((unit) => unit && this.isUnitPlacementInZone(unit, activePlayerId) && !this.findDeploymentOverlap(unit, unit.id));
            },

            selectDeploymentTrayUnit(draftId) {
                const deployment = this.getDeploymentSetup();
                if (!deployment || this.state.setupStage !== 'unit-deployment') {
                    return;
                }
                const trayEntry = deployment.tray.find((entry) => entry.draftId === draftId);
                if (!trayEntry || trayEntry.playerId !== deployment.activePlayerId) {
                    return;
                }
                deployment.selectedTrayId = trayEntry.draftId;
                deployment.selectedUnitId = null;
                this.state.selectedIds = [];
                this.updateSelectionAnalysis();
                this.syncDeploymentCursorToken();
                this.syncUiFromState();
            },

            onDeploymentArmedPointerMove(event) {
                if (this.state.setupStage !== 'unit-deployment') {
                    return;
                }
                const deployment = this.getDeploymentSetup();
                if (!deployment?.selectedTrayId) {
                    return;
                }
                this.syncDeploymentCursorToken(event.clientX, event.clientY);
            },

            syncDeploymentCursorToken(clientX, clientY) {
                const token = this.ui.deploymentCursorToken;
                if (!token) {
                    return;
                }
                if (Number.isFinite(clientX) && Number.isFinite(clientY)) {
                    this._deploymentCursorClient = { x: clientX, y: clientY };
                }
                const deployment = this.getDeploymentSetup();
                const trayEntry = deployment?.selectedTrayId
                    ? deployment.tray.find((entry) => entry.draftId === deployment.selectedTrayId)
                    : null;
                const armed = this.state.setupStage === 'unit-deployment'
                    && Boolean(trayEntry)
                    && trayEntry.playerId === deployment.activePlayerId
                    && (!this.isComputerPlayer || !this.isComputerPlayer(deployment.activePlayerId));
                const point = this._deploymentCursorClient;
                if (!armed || !point) {
                    token.hidden = true;
                    return;
                }
                const colors = this.getPlayerColors(trayEntry.playerId);
                const depth = data.UNIT_TYPES[trayEntry.type]?.depth || data.UNIT_WIDTH;
                token.hidden = false;
                token.style.left = `${point.x}px`;
                token.style.top = `${point.y}px`;
                if (typeof token.style.setProperty === 'function') {
                    token.style.setProperty('--player-fill', colors.fill);
                    token.style.setProperty('--player-stroke', colors.stroke);
                    token.style.setProperty('--unit-depth', String(depth));
                }
                const preview = typeof token.querySelector === 'function' ? token.querySelector('.deployment-unit-preview') : null;
                if (preview?.classList) {
                    preview.classList.toggle('is-general', Boolean(trayEntry.isGeneral));
                    if (trayEntry.isGeneral && !preview.querySelector('.general-star-marks')) {
                        preview.insertAdjacentHTML('beforeend', '<span class="general-star-marks" aria-hidden="true"><span></span><span></span><span></span><span></span></span>');
                    }
                }
                const img = typeof token.querySelector === 'function' ? token.querySelector('img') : null;
                if (img) {
                    const assetPath = this.getUnitAssetPath(trayEntry);
                    if (img.getAttribute('src') !== assetPath) {
                        img.src = assetPath;
                    }
                }
            },

            markDeploymentTraySelection(draftId) {
                const tray = this.ui.deploymentTray;
                if (!tray || typeof tray.querySelectorAll !== 'function') {
                    return;
                }
                tray.querySelectorAll('[data-deploy-draft]').forEach((button) => {
                    button.classList.toggle('is-selected', button.dataset.deployDraft === draftId);
                });
            },

            beginPlaceFromTray(event, draftId, source, captureTarget) {
                const deployment = this.getDeploymentSetup();
                if (!deployment) {
                    return;
                }
                const trayEntry = deployment.tray.find((entry) => entry.draftId === draftId);
                if (!trayEntry || trayEntry.playerId !== deployment.activePlayerId) {
                    return;
                }
                deployment.selectedTrayId = trayEntry.draftId;
                deployment.selectedUnitId = null;
                this.state.selectedIds = [];
                this.updateSelectionAnalysis();
                if (captureTarget && typeof captureTarget.setPointerCapture === 'function') {
                    try {
                        captureTarget.setPointerCapture(event.pointerId);
                    } catch (error) {
                        // Synthetic or already-released pointers cannot capture.
                    }
                }
                const targetRect = captureTarget && typeof captureTarget.getBoundingClientRect === 'function'
                    ? captureTarget.getBoundingClientRect()
                    : null;
                const clientX = Number.isFinite(event.clientX)
                    ? event.clientX
                    : (targetRect ? targetRect.left + (targetRect.width / 2) : null);
                const clientY = Number.isFinite(event.clientY)
                    ? event.clientY
                    : (targetRect ? targetRect.top + (targetRect.height / 2) : null);
                deployment.interaction = {
                    type: 'place-from-tray',
                    source,
                    pointerId: event.pointerId,
                    draftId: trayEntry.draftId,
                    point: this.deploymentScreenToWorld(event),
                    startClientX: Number.isFinite(event.clientX) ? event.clientX : clientX,
                    startClientY: Number.isFinite(event.clientY) ? event.clientY : clientY,
                    moved: false,
                    captureTarget: captureTarget || null
                };
                this.syncDeploymentCursorToken(clientX, clientY);
            },

            onDeploymentTrayPointerDown(event, draftId) {
                if (this.state.setupStage !== 'unit-deployment' || event.button !== 0) {
                    return;
                }
                event.preventDefault();
                this.beginPlaceFromTray(event, draftId, 'tray', event.currentTarget);
                this.markDeploymentTraySelection(draftId);
                this.paintUnitDeploymentCanvas();
                this.syncDeploymentHud();
                this.renderSelectionInfo();
            },

            onDeploymentPointerDown(event) {
                if (this.state.setupStage !== 'unit-deployment') {
                    return;
                }
                const deployment = this.getDeploymentSetup();
                if (!deployment) {
                    return;
                }
                if (event.button === 1 || event.button === 2) {
                    if (event.button === 1 && typeof event.preventDefault === 'function') {
                        event.preventDefault();
                    }
                    this.withDeploymentView(() => this.onPointerDown(event));
                    return;
                }
                if (deployment.selectedTrayId) {
                    this.beginPlaceFromTray(event, deployment.selectedTrayId, 'canvas', this.ui.deploymentCanvas);
                    this.paintUnitDeploymentCanvas();
                    return;
                }
                this.withDeploymentView(() => this.onPointerDown(event));
                this.syncDeploymentSelection();
            },

            onDeploymentPointerMove(event) {
                const deployment = this.getDeploymentSetup();
                const trayInteraction = deployment?.interaction;
                if (trayInteraction && trayInteraction.pointerId === event.pointerId && trayInteraction.type === 'place-from-tray') {
                    const dx = event.clientX - trayInteraction.startClientX;
                    const dy = event.clientY - trayInteraction.startClientY;
                    if (Math.abs(dx) > data.DRAG_THRESHOLD || Math.abs(dy) > data.DRAG_THRESHOLD) {
                        trayInteraction.moved = true;
                    }
                    trayInteraction.point = this.deploymentScreenToWorld(event);
                    this.syncDeploymentCursorToken(event.clientX, event.clientY);
                    this.paintUnitDeploymentCanvas();
                    return;
                }
                this.withDeploymentView(() => this.onPointerMove(event));
            },

            releaseDeploymentPointerCapture(event, captureTarget) {
                const target = captureTarget || this.ui.deploymentCanvas;
                if (target && typeof target.hasPointerCapture === 'function' && target.hasPointerCapture(event.pointerId)) {
                    target.releasePointerCapture(event.pointerId);
                }
            },

            finishPlaceFromTray(event) {
                const deployment = this.getDeploymentSetup();
                const interaction = deployment?.interaction;
                if (!interaction || interaction.type !== 'place-from-tray') {
                    return;
                }
                this.releaseDeploymentPointerCapture(event, interaction.captureTarget);
                deployment.interaction = null;
                if (interaction.source === 'tray' && !interaction.moved) {
                    this.updateStatus('Selected unit. Click the board to place it, or drag it onto the board.');
                    this.syncDeploymentCursorToken(event.clientX, event.clientY);
                    this.syncUiFromState();
                    return;
                }
                if (this.isEventOverDeploymentTray(event)) {
                    deployment.selectedTrayId = null;
                    this.updateStatus('Placement cancelled.');
                    this.syncDeploymentCursorToken(event.clientX, event.clientY);
                    this.syncUiFromState();
                    return;
                }
                if (!this.isEventOverDeploymentCanvas(event)) {
                    this.updateStatus('Selected unit. Click the board to place it, or drag it onto the board.');
                    this.syncDeploymentCursorToken(event.clientX, event.clientY);
                    this.syncUiFromState();
                    return;
                }
                const trayIndex = deployment.tray.findIndex((entry) => entry.draftId === interaction.draftId);
                const trayEntry = trayIndex >= 0 ? deployment.tray[trayIndex] : null;
                if (!trayEntry || trayEntry.playerId !== deployment.activePlayerId) {
                    this.updateStatus('Select one of your undeployed units first.');
                    this.syncDeploymentCursorToken(event.clientX, event.clientY);
                    this.syncUiFromState();
                    return;
                }
                const candidate = this.buildDeployedUnit(trayEntry, this.deploymentScreenToWorld(event));
                this.snapDeploymentUnits([candidate], [candidate.id]);
                if (!this.isUnitPlacementInZone(candidate, trayEntry.playerId)) {
                    this.updateStatus('Invalid deployment: every corner must remain on the board and inside your deployment quarter.');
                    this.syncDeploymentCursorToken(event.clientX, event.clientY);
                    this.syncUiFromState();
                    return;
                }
                if (this.findDeploymentOverlap(candidate, null)) {
                    this.updateStatus('Invalid deployment: units cannot overlap.');
                    this.syncDeploymentCursorToken(event.clientX, event.clientY);
                    this.syncUiFromState();
                    return;
                }
                this.state.units.push(candidate);
                deployment.tray.splice(trayIndex, 1);
                deployment.selectedTrayId = null;
                deployment.selectedUnitId = candidate.id;
                deployment.deployedByPlayerId[trayEntry.playerId].push(candidate.id);
                this.state.selectedIds = [candidate.id];
                this.updateSelectionAnalysis();
                this.updateStatus(`${this.getPlayerLabel(trayEntry.playerId)} deployed ${trayEntry.type}.`);
                this.syncDeploymentCursorToken(event.clientX, event.clientY);
                this.syncUiFromState();
            },

            onDeploymentPointerUp(event) {
                const deployment = this.getDeploymentSetup();
                if (deployment?.interaction?.pointerId === event.pointerId) {
                    this.finishPlaceFromTray(event);
                    return;
                }
                this.withDeploymentView(() => {
                    const interaction = this.state.interaction;
                    if (interaction && interaction.pointerId === event.pointerId && interaction.moved
                        && ['move-edit', 'rotate-single', 'rotate-rank'].includes(interaction.type)
                        && this.isEventOverDeploymentTray(event)) {
                        this.returnDeployedUnitsToTray(interaction.draftIds || [...this.state.selectedIds]);
                    } else {
                        this.restoreIllegalDeploymentPlacement(interaction);
                    }
                    this.onPointerUp(event);
                });
                this.syncDeploymentSelection();
            },

            finishDeploymentTurn() {
                const deployment = this.getDeploymentSetup();
                if (!deployment || this.state.setupStage !== 'unit-deployment') {
                    return;
                }
                if (!this.canFinishDeploymentTurn()) {
                    this.updateStatus('Finish is only available when all of your units are legally deployed in your assigned quarter.');
                    return;
                }
                if (deployment.activePlayerId === deployment.defenderPlayerId) {
                    deployment.activePlayerId = deployment.attackerPlayerId;
                    deployment.selectedTrayId = null;
                    deployment.selectedUnitId = null;
                    this.state.selectedIds = [];
                    this.updateSelectionAnalysis();
                    this.updateStatus(`${this.getPlayerLabel(deployment.attackerPlayerId)} now deploys in the top quarter.`);
                    this.syncUiFromState();
                    this.scheduleControllerAction();
                    return;
                }
                const firstPlayerId = deployment.defenderPlayerId;
                this.state.homeEdgeByPlayerId = { ...deployment.zoneByPlayerId };
                this.state.reserveUnits = [];
                this.spawnStartingLurkersToReserve();
                this.state.setupStage = 'game';
                this.state.mode = 'game';
                this.state.setup.deployment = null;
                this.state.activePlayerId = firstPlayerId;
                this.state.phase = 'move';
                this.state.remainingMoves = this.rollDie();
                this.state.selectedIds = [];
                this.state.draft = null;
                this.state.formUp = null;
                this.state.shooting = null;
                this.state.melee = null;
                this.state.combatResolution = null;
                this.state.losses = { 'player-1': [], 'player-2': [] };
                this.captureStartingArmyValues();
                if (typeof this.captureLurkerOccupancy === 'function') {
                    this.captureLurkerOccupancy({ initialize: true });
                }
                this.state.victory = null;
                this.state.victoryModalDismissed = false;
                this.state.editHistory = [];
                this.state.placingUnit = false;
                this.state.marquee = null;
                this.state.interaction = null;
                this.state.setup.confirmation = null;
                this.resetMovedFlags();
                this.updateSelectionAnalysis();
                this.syncUiFromState();
                this.requestRender();
                this.updateStatus(`Deployment complete. ${this.getPlayerLabel(firstPlayerId)} takes the first turn with ${this.state.remainingMoves} moves.`);
                if (typeof this.queuePhaseAnnouncement === 'function') {
                    this.queuePhaseAnnouncement();
                }
                if (typeof this.captureGameStartCheckpoint === 'function') {
                    this.captureGameStartCheckpoint();
                }
                if (typeof this.captureLocalTurnCheckpoint === 'function') {
                    this.captureLocalTurnCheckpoint();
                }
                this.scheduleControllerAction();
            },

            paintUnitDeploymentCanvas() {
                const deployment = this.getDeploymentSetup();
                if (!deployment || !this.ui.deploymentCanvas || !this.deploymentCtx) {
                    return;
                }
                const canvas = this.ui.deploymentCanvas;
                const ctx = this.deploymentCtx;
                this.renderSetupCanvas('deployment', canvas, ctx, () => {
                    const scale = this.getSetupCamera('deployment').scale;
                    this.drawBoard(ctx);
                    this.drawTerrain(ctx);

                    const attackerBounds = this.getDeploymentZoneBounds(deployment.attackerPlayerId);
                    const defenderBounds = this.getDeploymentZoneBounds(deployment.defenderPlayerId);
                    ctx.save();
                    ctx.fillStyle = 'rgba(71, 101, 143, 0.2)';
                    ctx.fillRect(0, attackerBounds.minY, data.BOARD_SIZE, attackerBounds.maxY - attackerBounds.minY);
                    ctx.fillStyle = 'rgba(143, 82, 71, 0.2)';
                    ctx.fillRect(0, defenderBounds.minY, data.BOARD_SIZE, defenderBounds.maxY - defenderBounds.minY);
                    ctx.strokeStyle = 'rgba(51, 43, 38, 0.45)';
                    ctx.lineWidth = 2 / scale;
                    ctx.beginPath();
                    ctx.moveTo(0, attackerBounds.maxY);
                    ctx.lineTo(data.BOARD_SIZE, attackerBounds.maxY);
                    ctx.moveTo(0, defenderBounds.minY);
                    ctx.lineTo(data.BOARD_SIZE, defenderBounds.minY);
                    ctx.stroke();
                    ctx.restore();

                    this.state.units.forEach((unit) => {
                        const selected = this.state.selectedIds.includes(unit.id);
                        const invalid = selected && !unit.combat?.stationary && !this.areDeploymentUnitsLegal([unit]);
                        this.drawUnitBase(ctx, unit, {
                            selected,
                            invalid,
                            highlighted: false,
                            needsShootingDeclaration: false,
                            ghost: false
                        });
                    });
                    this.drawSelectionHandles(ctx);
                    if (this.state.marquee) {
                        this.drawMarquee(ctx);
                    }
                });
            },

            syncDeploymentHud() {
                const deployment = this.getDeploymentSetup();
                if (!deployment) {
                    return;
                }
                const activePlayerId = deployment.activePlayerId;
                const zone = deployment.zoneByPlayerId[activePlayerId];
                const expected = this.getDeploymentPlayerTotal(activePlayerId);
                const deployedCount = deployment.deployedByPlayerId[activePlayerId].length;
                if (this.ui.deploymentActivePlayer) {
                    this.ui.deploymentActivePlayer.textContent = `${this.getPlayerLabel(activePlayerId)} deploying (${zone === 'bottom' ? 'bottom quarter' : 'top quarter'})`;
                }
                if (this.ui.deploymentProgress) {
                    this.ui.deploymentProgress.textContent = `${deployedCount} / ${expected} units deployed`;
                }
                if (this.ui.deploymentStatus) {
                    this.ui.deploymentStatus.textContent = 'Every deployed unit must stay on the board, fully inside its assigned quarter, and cannot overlap any other deployed unit.';
                }
                if (this.ui.finishDeploymentButton) {
                    this.ui.finishDeploymentButton.hidden = typeof this.isComputerPlayer === 'function'
                        && this.isComputerPlayer(activePlayerId);
                    this.ui.finishDeploymentButton.disabled = !this.canFinishDeploymentTurn();
                }
                if (this.ui.autoDeployButton) {
                    this.ui.autoDeployButton.hidden = typeof this.isComputerPlayer === 'function'
                        && this.isComputerPlayer(activePlayerId);
                    this.ui.autoDeployButton.disabled = false;
                }
                if (this.ui.returnToTrayButton) {
                    this.ui.returnToTrayButton.hidden = typeof this.isComputerPlayer === 'function'
                        && this.isComputerPlayer(activePlayerId);
                    const selectedCount = this.getSelectedUnits()
                        .filter((unit) => this.getUnitPlayerId(unit) === activePlayerId).length;
                    this.ui.returnToTrayButton.disabled = selectedCount === 0;
                }
                if (this.ui.deploymentSnapCheckbox) {
                    this.ui.deploymentSnapCheckbox.checked = this.state.snapEnabled;
                }
            },

            syncDeploymentTray() {
                const deployment = this.getDeploymentSetup();
                if (!deployment || !this.ui.deploymentTray) {
                    return;
                }
                if (deployment.interaction || this.state.interaction) {
                    return;
                }
                const activePlayerId = deployment.activePlayerId;
                const trayEntries = this.sortDeploymentTrayEntries(
                    deployment.tray.filter((entry) => entry.playerId === activePlayerId)
                );
                this.ui.deploymentTray.innerHTML = trayEntries.length === 0
                    ? '<p class="deployment-empty">All units deployed for this player.</p>'
                    : trayEntries.map((entry) => {
                        const colors = this.getPlayerColors(entry.playerId);
                        const assetPath = this.getUnitAssetPath(entry);
                        const depth = data.UNIT_TYPES[entry.type]?.depth || data.UNIT_WIDTH;
                        return (`
                            <button type="button" class="deployment-tray-item${deployment.selectedTrayId === entry.draftId ? ' is-selected' : ''}${entry.isGeneral ? ' is-general' : ''}" data-deploy-draft="${entry.draftId}" draggable="false" style="--player-fill: ${colors.fill}; --player-stroke: ${colors.stroke}; --unit-depth: ${depth};">
                                <span class="deployment-unit-preview${entry.isGeneral ? ' is-general' : ''}">
                                    <img src="${assetPath}" alt="" aria-hidden="true" draggable="false">
                                    ${entry.isGeneral ? '<span class="general-star-marks" aria-hidden="true"><span></span><span></span><span></span><span></span></span>' : ''}
                                </span>
                                <span class="deployment-tray-name">${entry.type}${entry.isGeneral ? ' ★' : ''}</span>
                            </button>
                        `);
                    }).join('');
                this.ui.deploymentTray.querySelectorAll('[data-deploy-draft]').forEach((button) => {
                    button.addEventListener('pointerdown', (event) => this.onDeploymentTrayPointerDown(event, button.dataset.deployDraft));
                    button.addEventListener('pointermove', (event) => this.onDeploymentPointerMove(event));
                    button.addEventListener('pointerup', (event) => this.onDeploymentPointerUp(event));
                    button.addEventListener('pointercancel', (event) => this.onDeploymentPointerUp(event));
                });
            },

            renderUnitDeployment() {
                this.paintUnitDeploymentCanvas();
                this.syncDeploymentHud();
                this.syncDeploymentTray();
                this.syncDeploymentCursorToken();
            }
        });
    }

    return { install };
}));