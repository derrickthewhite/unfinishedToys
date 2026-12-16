(function (root, factory) {
    if (typeof module !== 'undefined' && module.exports) {
        module.exports = factory(
            require('./data.js'),
            require('./geometry.js'),
            require('./rules/index.js'),
            require('./history.js'),
            require('./setup/terrain-placement.js'),
            require('./setup/army-builder.js'),
            require('./setup/modes.js'),
            require('./persistence.js'),
            require('./setup/game-settings.js'),
            require('./board/input.js'),
            require('./board/interaction.js'),
            require('./board/render.js'),
            require('./game-flow.js'),
            require('./reserve.js'),
            require('./lurkers.js'),
            require('./setup/camera.js'),
            require('./setup/unit-deployment.js'),
            require('./ai/deploy.js'),
            require('./ai/move.js'),
            require('./ai/shooting.js'),
            require('./ai-evaluation.js'),
            require('./ai/analysis-ui.js'),
            require('./controller.js'),
            require('./selection-panel.js'),
            require('./victory.js')
        );
        return;
    }
    root.HordesPrototypeApp = factory(root.HordesData, root.HordesGeometry, root.HordesRules, root.HordesHistory, root.HordesTerrainPlacement, root.HordesArmyBuilder, root.HordesGameModes, root.HordesPersistence, root.HordesGameSettings, root.HordesBoardInput, root.HordesBoardInteraction, root.HordesBoardRender, root.HordesGameFlow, root.HordesReserve, root.HordesLurkers, root.HordesSetupCamera, root.HordesUnitDeployment, root.HordesAi, root.HordesMoveAi, root.HordesShootingAi, root.HordesAiEvaluation, root.HordesAiAnalysis, root.HordesController, root.HordesSelectionPanel, root.HordesVictory);
}(typeof globalThis !== 'undefined' ? globalThis : this, function (data, geometry, rules, history, terrainPlacement, armyBuilder, gameModes, persistence, gameSettings, boardInput, boardInteraction, boardRender, gameFlow, reserve, lurkers, setupCamera, unitDeployment, ai, moveAi, shootingAi, aiEvaluation, aiAnalysis, controller, selectionPanel, victory) {
    class HordesPrototype {
        constructor() {
            this.canvas = document.getElementById('boardCanvas');
            this.ctx = this.canvas.getContext('2d');
            this.ui = this.captureUi();
            this.terrainCtx = this.ui.terrainCanvas.getContext('2d');
            this.deploymentCtx = this.ui.deploymentCanvas ? this.ui.deploymentCanvas.getContext('2d') : null;
            this.unitAssetCache = new Map();
            this.nextUnitId = 1;
            this.state = this.createInitialState();
            this.resetControllerRuntime();
            this.renderQueued = false;
            this.bindUi();
            this.bindCanvas();
            this.resizeCanvas();
            this.syncUiFromState();
            this.requestRender();
            if (geometry.loadTerrainCatalog) {
                geometry.loadTerrainCatalog().then((catalog) => {
                    if (catalog) {
                        this.requestRender();
                    }
                });
            }
            if (typeof this.loadFactionArtConfigs === 'function') {
                this.loadFactionArtConfigs();
            }
        }

        captureUi() {
            return {
                modeGroup: document.getElementById('modeGroup'),
                editModeSettingsButton: document.getElementById('editModeSettingsButton'),
                editModeSettingsHint: document.getElementById('editModeSettingsHint'),
                gameModeButton: document.getElementById('gameModeButton'),
                aiEvaluationButton: document.getElementById('aiEvaluationButton'),
                aiEvaluationSettingsHint: document.getElementById('aiEvaluationSettingsHint'),
                turnGroup: document.querySelector('.turn-group'),
                editGroup: document.querySelector('.edit-group'),
                actionGroup: document.querySelector('.action-group'),
                gameBar: document.querySelector('.game-bar'),
                boardShell: document.querySelector('.board-shell'),
                helpBar: document.querySelector('.help-bar'),
                setupShell: document.getElementById('setupShell'),
                modeSelect: document.getElementById('modeSelect'),
                modeTileGrid: document.getElementById('modeTileGrid'),
                modeStub: document.getElementById('modeStub'),
                modeStubTitle: document.getElementById('modeStubTitle'),
                modeStubBody: document.getElementById('modeStubBody'),
                modeStubBackButton: document.getElementById('modeStubBackButton'),
                aiAnalysis: document.getElementById('aiAnalysis'),
                aiAnalysisBody: document.getElementById('aiAnalysisBody'),
                aiAnalysisBackButton: document.getElementById('aiAnalysisBackButton'),
                sandboxCampaign: document.getElementById('sandboxCampaign'),
                sandboxCanvas: document.getElementById('sandboxCanvas'),
                sandboxSeasonLabel: document.getElementById('sandboxSeasonLabel'),
                sandboxStatus: document.getElementById('sandboxStatus'),
                sandboxRecruit: document.getElementById('sandboxRecruit'),
                sandboxEndSeasonButton: document.getElementById('sandboxEndSeasonButton'),
                sandboxBackButton: document.getElementById('sandboxBackButton'),
                armyBuilder: document.getElementById('armyBuilder'),
                backToModeSelectButton: document.getElementById('backToModeSelectButton'),
                armyColumns: document.getElementById('armyColumns'),
                armyIdentityHint: document.getElementById('armyIdentityHint'),
                defenderChoiceSelect: document.getElementById('defenderChoiceSelect'),
                competitionSeedLabel: document.getElementById('competitionSeedLabel'),
                competitionSeedInput: document.getElementById('competitionSeedInput'),
                acceptArmiesButton: document.getElementById('acceptArmiesButton'),
                setupPending: document.getElementById('setupPending'),
                setupPendingText: document.getElementById('setupPendingText'),
                terrainPlacement: document.getElementById('terrainPlacement'),
                terrainCanvas: document.getElementById('terrainCanvas'),
                terrainCountInput: document.getElementById('terrainCountInput'),
                terrainProgress: document.getElementById('terrainProgress'),
                terrainDefender: document.getElementById('terrainDefender'),
                terrainOffers: document.getElementById('terrainOffers'),
                autoPlaceTerrainButton: document.getElementById('autoPlaceTerrainButton'),
                confirmTerrainButton: document.getElementById('confirmTerrainButton'),
                deploymentScreen: document.getElementById('deploymentScreen'),
                deploymentCanvas: document.getElementById('deploymentCanvas'),
                deploymentActivePlayer: document.getElementById('deploymentActivePlayer'),
                deploymentProgress: document.getElementById('deploymentProgress'),
                deploymentStatus: document.getElementById('deploymentStatus'),
                deploymentSnapCheckbox: document.getElementById('deploymentSnapCheckbox'),
                deploymentSelectionHost: document.getElementById('deploymentSelectionHost'),
                deploymentTray: document.getElementById('deploymentTray'),
                autoDeployButton: document.getElementById('autoDeployButton'),
                returnToTrayButton: document.getElementById('returnToTrayButton'),
                finishDeploymentButton: document.getElementById('finishDeploymentButton'),
                flipDeploymentBoardButton: document.getElementById('flipDeploymentBoardButton'),
                deploymentCursorToken: document.getElementById('deploymentCursorToken'),
                confirmationModal: document.getElementById('confirmationModal'),
                confirmationBackdrop: document.getElementById('confirmationBackdrop'),
                confirmationTitle: document.getElementById('confirmationTitle'),
                confirmationText: document.getElementById('confirmationText'),
                cancelConfirmationButton: document.getElementById('cancelConfirmationButton'),
                confirmSetupButton: document.getElementById('confirmSetupButton'),
                activePlayerSelect: document.getElementById('activePlayerSelect'),
                remainingMovesInput: document.getElementById('remainingMovesInput'),
                phaseSelect: document.getElementById('phaseSelect'),
                newUnitTypeSelect: document.getElementById('newUnitTypeSelect'),
                placementPlayerSelect: document.getElementById('placementPlayerSelect'),
                placeUnitButton: document.getElementById('placeUnitButton'),
                deleteUnitButton: document.getElementById('deleteUnitButton'),
                destroyUnitButton: document.getElementById('destroyUnitButton'),
                finishMoveButton: document.getElementById('finishMoveButton'),
                autoMoveButton: document.getElementById('autoMoveButton'),
                autoMoveModal: document.getElementById('autoMoveModal'),
                autoMoveTitle: document.getElementById('autoMoveTitle'),
                autoMoveProgressText: document.getElementById('autoMoveProgressText'),
                cancelAutoMoveButton: document.getElementById('cancelAutoMoveButton'),
                acknowledgeAutoMoveButton: document.getElementById('acknowledgeAutoMoveButton'),
                pauseControllerButton: document.getElementById('pauseControllerButton'),
                gamePauseControllerButton: document.getElementById('gamePauseControllerButton'),
                flipBoardButton: document.getElementById('flipBoardButton'),
                controllerHud: document.getElementById('controllerHud'),
                controllerThinkingText: document.getElementById('controllerThinkingText'),
                gameThinkingText: document.getElementById('gameThinkingText'),
                gameBar: document.querySelector('.game-bar'),
                endMovePhaseButton: document.getElementById('endMovePhaseButton'),
                endMovePhasePrompt: document.getElementById('endMovePhasePrompt'),
                stepMoveButton: document.getElementById('stepMoveButton'),
                snapCheckbox: document.getElementById('snapCheckbox'),
                snapLabel: document.getElementById('snapLabel'),
                formUpPreviewCheckbox: document.getElementById('formUpPreviewCheckbox'),
                formUpPreviewLabel: document.getElementById('formUpPreviewLabel'),
                zoneOfControlCheckbox: document.getElementById('zoneOfControlCheckbox'),
                zoneOfControlLabel: document.getElementById('zoneOfControlLabel'),
                cornerRotationCheckbox: document.getElementById('cornerRotationCheckbox'),
                cornerRotationLabel: document.getElementById('cornerRotationLabel'),
                rangedAreaCheckbox: document.getElementById('rangedAreaCheckbox'),
                rangedAreaLabel: document.getElementById('rangedAreaLabel'),
                generalReachCheckbox: document.getElementById('generalReachCheckbox'),
                generalReachLabel: document.getElementById('generalReachLabel'),
                moveErrorsCheckbox: document.getElementById('moveErrorsCheckbox'),
                moveErrorsLabel: document.getElementById('moveErrorsLabel'),
                battleStatsCheckbox: document.getElementById('battleStatsCheckbox'),
                battleStatsLabel: document.getElementById('battleStatsLabel'),
                statusCheckbox: document.getElementById('statusCheckbox'),
                statusLabel: document.getElementById('statusLabel'),
                statusGroup: document.getElementById('statusGroup'),
                resolveShootingButton: document.getElementById('resolveShootingButton'),
                cancelMoveButton: document.getElementById('cancelMoveButton'),
                undoMoveButton: document.getElementById('undoMoveButton'),
                acknowledgedButton: document.getElementById('acknowledgedButton'),
                phaseBanner: document.getElementById('phaseBanner'),
                storageButton: document.getElementById('storageButton'),
                storageModal: document.getElementById('storageModal'),
                storageBackdrop: document.getElementById('storageBackdrop'),
                closeStorageButton: document.getElementById('closeStorageButton'),
                storageNameInput: document.getElementById('storageNameInput'),
                saveStorageButton: document.getElementById('saveStorageButton'),
                storageList: document.getElementById('storageList'),
                newGameButton: document.getElementById('newGameButton'),
                exportJsonButton: document.getElementById('exportJsonButton'),
                openGameSettingsButton: document.getElementById('openGameSettingsButton'),
                gameSettingsModal: document.getElementById('gameSettingsModal'),
                gameSettingsBackdrop: document.getElementById('gameSettingsBackdrop'),
                closeGameSettingsButton: document.getElementById('closeGameSettingsButton'),
                limitFactionRostersCheckbox: document.getElementById('limitFactionRostersCheckbox'),
                checkpointGameStartButton: document.getElementById('checkpointGameStartButton'),
                checkpointGameStartHint: document.getElementById('checkpointGameStartHint'),
                checkpointLastTurnButton: document.getElementById('checkpointLastTurnButton'),
                checkpointLastTurnHint: document.getElementById('checkpointLastTurnHint'),
                checkpointEndMoveButton: document.getElementById('checkpointEndMoveButton'),
                checkpointEndMoveHint: document.getElementById('checkpointEndMoveHint'),
                terrainSettingsList: document.getElementById('terrainSettingsList'),
                playerOneLosses: document.getElementById('playerOneLosses'),
                playerTwoLosses: document.getElementById('playerTwoLosses'),
                statusText: document.getElementById('statusText'),
                selectionText: document.getElementById('selectionText'),
                selectionPanel: document.getElementById('selectionPanel'),
                selectionPanelPortrait: document.getElementById('selectionPanelPortrait'),
                selectionPanelAsset: document.getElementById('selectionPanelAsset'),
                selectionPanelGraphic: document.getElementById('selectionPanelGraphic'),
                selectionPanelEyebrow: document.getElementById('selectionPanelEyebrow'),
                selectionPanelTitle: document.getElementById('selectionPanelTitle'),
                selectionPanelAp: document.getElementById('selectionPanelAp'),
                selectionPanelHint: document.getElementById('selectionPanelHint'),
                selectionPanelStats: document.getElementById('selectionPanelStats'),
                victoryModal: document.getElementById('victoryModal'),
                victoryBackdrop: document.getElementById('victoryBackdrop'),
                victoryTitle: document.getElementById('victoryTitle'),
                victorySubtitle: document.getElementById('victorySubtitle'),
                victoryReason: document.getElementById('victoryReason'),
                victoryWinnerSide: document.getElementById('victoryWinnerSide'),
                victoryLoserSide: document.getElementById('victoryLoserSide'),
                reviewVictoryButton: document.getElementById('reviewVictoryButton'),
                victoryContinueButton: document.getElementById('victoryContinueButton'),
                victoryNewGameButton: document.getElementById('victoryNewGameButton'),
                aiMoveOverlay: document.getElementById('aiMoveOverlay'),
                aiMoveOverlayTitle: document.getElementById('aiMoveOverlayTitle'),
                aiMoveOverlayBar: document.getElementById('aiMoveOverlayBar'),
                aiMoveOverlayDetail: document.getElementById('aiMoveOverlayDetail'),
                aiMoveOverlayPercent: document.getElementById('aiMoveOverlayPercent'),
                aiMoveOverlayPauseButton: document.getElementById('aiMoveOverlayPauseButton')
            };
        }

        createInitialState() {
            return {
                setupStage: 'mode-select',
                setup: {
                    armies: this.createArmyDrafts(),
                    confirmation: null,
                    terrain: null,
                    deployment: null,
                    defenderChoice: 'coin-flip',
                    gameMode: null,
                    gauntlet: null,
                    sandbox: null,
                    sandboxBattle: null,
                    stub: null
                },
                setupCameras: {},
                mode: 'edit',
                placingUnit: false,
                placementType: 'Blade',
                players: this.createDefaultPlayers(),
                placementPlayerId: 'player-1',
                activePlayerId: 'player-1',
                remainingMoves: 4,
                phase: 'move',
                terrain: { roads: [], features: [] },
                units: [],
                selectedIds: [],
                selectionAnalysis: { type: 'none', invalid: false, reason: '' },
                draft: null,
                formUp: null,
                shooting: null,
                melee: null,
                combatResolution: null,
                confirmation: null,
                storageModalOpen: false,
                gameSettingsModalOpen: false,
                snapEnabled: true,
                showFormUpPreview: false,
                showZoneOfControl: false,
                singleRotationMode: 'center',
                showRangedArea: false,
                showGeneralReach: false,
                showMoveErrors: false,
                showBattleStats: false,
                showStatus: false,
                aiEvaluationMode: false,
                moveEvaluation: null,
                selectedBattleId: null,
                losses: { 'player-1': [], 'player-2': [] },
                startingArmyValueByPlayerId: null,
                victory: null,
                victoryModalDismissed: false,
                reserveUnits: [],
                lurkerLastOccupancy: {},
                lurkerStartOccupancy: {},
                homeEdgeByPlayerId: this.getDefaultHomeEdges(),
                editHistory: [],
                moveHistory: [],
                autoMoveGhost: null,
                computerMoveReview: null,
                autoMoveModalOpen: false,
                autoMoveInProgress: false,
                autoMoveAwaitingAck: false,
                boardViewFlipped: false,
                boardViewFlipLocked: false,
                controllerPaused: false,
                controllerThinking: null,
                computerShotsDeclared: null,
                marquee: null,
                interaction: null,
                camera: {
                    x: data.BOARD_SIZE / 2,
                    y: data.BOARD_SIZE / 2,
                    scale: 1.1,
                    minScale: 0.6,
                    maxScale: 10
                },
                status: 'Choose a kind of game.'
            };
        }

        allocateUnitId() {
            const id = 'unit-' + this.nextUnitId;
            this.nextUnitId += 1;
            return id;
        }

        createDefaultPlayers() {
            return Object.fromEntries(data.PLAYER_IDS.map((playerId) => [playerId, { ...data.DEFAULT_PLAYERS[playerId] }]));
        }

        createArmyDrafts() {
            return Object.fromEntries(data.PLAYER_IDS.map((playerId) => [playerId, { counts: {}, random: false, generalType: null }]));
        }

        isSetupActive() {
            return Boolean(this.state.setupStage && this.state.setupStage !== 'game');
        }

        openArmyConfirmation() {
            if (!this.canAcceptArmies()) {
                return;
            }
            this.state.setup.confirmation = 'armies';
            this.syncUiFromState();
        }

        closeSetupConfirmation() {
            this.state.confirmation = null;
            if (this.state.setup) {
                this.state.setup.confirmation = null;
            }
            this.syncUiFromState();
        }

        confirmTerrainPlacement() {
            if (!this.isTerrainReady()) {
                return;
            }
            this.state.setup.confirmation = null;
            this.state.setupStage = 'unit-deployment';
            this.initializeUnitDeployment();
            this.scheduleControllerAction();
        }

        confirmSetupStage() {
            if (this.state.confirmation === 'skip-shooting') {
                this.state.confirmation = null;
                this.resolveShootingPhase({ skipUndeclared: true });
                this.scheduleControllerAction();
                return;
            }
            if (this.state.setup?.confirmation === 'new-game') {
                this.startNewGame();
                return;
            }
            if (this.state.setup.confirmation !== 'armies' || !this.canAcceptArmies()) {
                if (this.state.setup.confirmation !== 'terrain' || !this.isTerrainReady()) {
                    return;
                }
                this.confirmTerrainPlacement();
                return;
            }
            if (typeof this.installCompetitionRandom === 'function') {
                this.installCompetitionRandom();
            }
            if (typeof this.settleCompetitionReplay === 'function') {
                this.settleCompetitionReplay();
            }
            this.resolveRandomArmySetup();
            if (typeof this.snapshotGauntletPlayer === 'function') {
                this.snapshotGauntletPlayer();
            }
            this.state.setup.confirmation = null;
            this.initializeTerrainPlacement();
            this.state.setupStage = 'terrain-placement';
            this.updateStatus(`${this.getPlayerLabel(this.getTerrainSetup().defenderPlayerId)} is the defender and places the base and terrain first.`);
            this.scheduleControllerAction();
        }

        openTerrainConfirmation() {
            if (!this.isTerrainReady()) {
                return;
            }
            this.state.setup.confirmation = 'terrain';
            this.syncUiFromState();
        }

        getUnitPlayerId(unit) {
            if (unit?.playerId) {
                return unit.playerId;
            }
            return unit?.side === 'red' ? 'player-2' : unit?.side === 'blue' ? 'player-1' : null;
        }

        getPlayer(playerId) {
            const normalizedPlayerId = playerId === 'red' ? 'player-2' : playerId === 'blue' ? 'player-1' : playerId;
            return this.state.players?.[normalizedPlayerId] || data.DEFAULT_PLAYERS[normalizedPlayerId] || null;
        }

        getPlayerColors(playerId) {
            const colorId = this.getPlayer(playerId)?.colorId;
            if (colorId === data.RANDOM_IDENTITY || !data.PLAYER_COLORS[colorId]) {
                return colorId === data.RANDOM_IDENTITY ? data.RANDOM_PLAYER_COLOR : data.PLAYER_COLORS.blue;
            }
            return data.PLAYER_COLORS[colorId];
        }

        getPlayerLabel(playerId) {
            return this.getPlayerColors(playerId).label;
        }

        getPlayerSelectLabel(playerId) {
            return this.getArmyIdentity(playerId).label;
        }

        syncPlayerSelect(select, selectedPlayerId) {
            if (!select) {
                return;
            }
            data.PLAYER_IDS.forEach((playerId, index) => {
                const option = select.options?.[index];
                if (!option) {
                    return;
                }
                option.value = playerId;
                option.textContent = this.getPlayerSelectLabel(playerId);
            });
            select.value = selectedPlayerId;
        }

        syncLossPill(element, playerId) {
            if (!element) {
                return;
            }
            const summary = this.getLossSummary(playerId);
            const colors = this.getPlayerColors(playerId);
            element.textContent = `${this.getPlayerSelectLabel(playerId)} lost: ${summary.points}`;
            element.title = summary.title;
            if (typeof element.style?.setProperty === 'function') {
                element.style.setProperty('--player-fill', colors.fill);
                element.style.setProperty('--player-stroke', colors.stroke);
            }
        }

        getOpponentPlayerId(playerId) {
            return data.PLAYER_IDS.find((candidate) => candidate !== playerId) || null;
        }

        getBoardViewFocusPlayerId() {
            return this.getSoleLocalPlayerId() || 'player-1';
        }

        getBoardViewFocusEdge() {
            const playerId = this.getBoardViewFocusPlayerId();
            if (this.state.setupStage === 'unit-deployment' && typeof this.getDeploymentZone === 'function') {
                return this.getDeploymentZone(playerId) || this.getHomeEdge(playerId);
            }
            return this.getHomeEdge(playerId);
        }

        shouldDefaultBoardFlip() {
            return this.getBoardViewFocusEdge() === 'top';
        }

        isBoardViewFlipped() {
            if (this.state.boardViewFlipLocked) {
                return Boolean(this.state.boardViewFlipped);
            }
            return this.shouldDefaultBoardFlip();
        }

        getBoardViewBottomPlayerId() {
            const wantEdge = this.isBoardViewFlipped() ? 'top' : 'bottom';
            return data.PLAYER_IDS.find((playerId) => this.getHomeEdge(playerId) === wantEdge) || 'player-1';
        }

        toggleBoardView() {
            const next = !this.isBoardViewFlipped();
            this.remapCameraForBoardFlip(this.state.camera);
            this.remapCameraForBoardFlip(this.state.setupCameras?.deployment);
            this.state.boardViewFlipLocked = true;
            this.state.boardViewFlipped = next;
            this.syncUiFromState();
            this.requestRender();
        }

        bindUi() {
            this.populateUnitTypes();
            window.addEventListener('resize', () => this.resizeCanvas());
            window.addEventListener('keydown', (event) => this.onKeyDown(event));
            this.ui.gameModeButton.addEventListener('click', () => this.setMode('game'));
            if (this.ui.aiEvaluationButton) {
                this.ui.aiEvaluationButton.addEventListener('click', () => this.toggleAiEvaluationMode());
            }
            if (this.ui.editModeSettingsButton) {
                this.ui.editModeSettingsButton.addEventListener('click', () => {
                    this.setMode('edit');
                    this.closeGameSettingsModal(false);
                    this.closeStorageModal(false);
                });
            }
            this.ui.acceptArmiesButton.addEventListener('click', () => this.openArmyConfirmation());
            if (this.ui.backToModeSelectButton) {
                this.ui.backToModeSelectButton.addEventListener('click', () => this.returnToModeSelect());
            }
            if (this.ui.modeStubBackButton) {
                this.ui.modeStubBackButton.addEventListener('click', () => this.returnToModeSelect());
            }
            if (this.ui.aiAnalysisBackButton) {
                this.ui.aiAnalysisBackButton.addEventListener('click', () => this.returnToModeSelect());
            }
            if (this.ui.sandboxBackButton) {
                this.ui.sandboxBackButton.addEventListener('click', () => this.returnToModeSelect());
            }
            if (this.ui.sandboxEndSeasonButton) {
                this.ui.sandboxEndSeasonButton.addEventListener('click', () => this.endSandboxSeason());
            }
            if (this.ui.sandboxCanvas) {
                this.ui.sandboxCanvas.addEventListener('click', (event) => this.handleSandboxPointer(event));
            }
            if (this.ui.defenderChoiceSelect) {
                this.ui.defenderChoiceSelect.addEventListener('change', () => this.setDefenderChoice(this.ui.defenderChoiceSelect.value));
            }
            if (this.ui.competitionSeedInput) {
                this.ui.competitionSeedInput.addEventListener('change', () => {
                    this.setCompetitionSeed(this.ui.competitionSeedInput.value);
                    this.ui.competitionSeedInput.value = String(this.state.setup?.competitionSeed || '');
                });
            }
            if (this.ui.flipBoardButton) {
                this.ui.flipBoardButton.addEventListener('click', () => this.toggleBoardView());
            }
            this.ui.cancelConfirmationButton.addEventListener('click', () => this.closeSetupConfirmation());
            this.ui.confirmationBackdrop.addEventListener('click', () => this.closeSetupConfirmation());
            this.ui.confirmSetupButton.addEventListener('click', () => this.confirmSetupStage());
            if (this.ui.reviewVictoryButton) {
                this.ui.reviewVictoryButton.addEventListener('click', () => this.dismissVictoryModal());
            }
            if (this.ui.victoryBackdrop) {
                this.ui.victoryBackdrop.addEventListener('click', () => this.dismissVictoryModal());
            }
            if (this.ui.victoryContinueButton) {
                this.ui.victoryContinueButton.addEventListener('click', () => {
                    if (this.state.setup?.sandboxBattle) {
                        this.returnToSandboxFromBattle();
                        return;
                    }
                    this.continueGauntlet();
                });
            }
            if (this.ui.victoryNewGameButton) {
                this.ui.victoryNewGameButton.addEventListener('click', () => this.startNewGame());
            }
            this.ui.terrainCountInput.addEventListener('change', () => this.setTerrainCount(this.ui.terrainCountInput.value));
            this.ui.autoPlaceTerrainButton.addEventListener('click', () => this.autoPlaceTerrain());
            this.ui.confirmTerrainButton.addEventListener('click', () => this.openTerrainConfirmation());
            this.bindUnitDeploymentUi();
            this.ui.activePlayerSelect.addEventListener('change', () => {
                this.state.activePlayerId = this.ui.activePlayerSelect.value;
                this.resetMovedFlags(this.state.activePlayerId);
                this.cancelDraft(false);
                this.updateSelectionAnalysis();
                this.updateStatus(this.state.mode === 'edit' ? 'Edit mode: active player updated.' : 'Game mode: active player updated.');
            });
            this.ui.remainingMovesInput.addEventListener('change', () => {
                this.state.remainingMoves = geometry.clamp(Number(this.ui.remainingMovesInput.value) || 0, 0, 9);
                this.refreshAiEvaluationIfEnabled();
                this.syncUiFromState();
                this.requestRender();
            });
            this.ui.phaseSelect.addEventListener('change', () => {
                this.cancelDraft(false);
                this.setPhase(this.ui.phaseSelect.value);
                this.updateSelectionAnalysis();
                this.syncUiFromState();
                this.updateStatus('Phase set to ' + this.state.phase + '.');
            });
            this.ui.newUnitTypeSelect.addEventListener('change', () => {
                this.state.placementType = this.ui.newUnitTypeSelect.value;
            });
            this.ui.placementPlayerSelect.addEventListener('change', () => {
                this.state.placementPlayerId = this.ui.placementPlayerSelect.value;
            });
            this.ui.placeUnitButton.addEventListener('click', () => {
                this.state.placingUnit = !this.state.placingUnit;
                this.updateStatus(this.state.placingUnit ? 'Click the board to place a new ' + this.state.placementType + '.' : 'Placement cancelled.');
                this.syncUiFromState();
            });
            this.ui.deleteUnitButton.addEventListener('click', () => {
                this.removeSelectedUnits({ countAsLoss: false });
            });
            this.ui.destroyUnitButton.addEventListener('click', () => {
                this.removeSelectedUnits({ countAsLoss: true });
            });
            this.ui.finishMoveButton.addEventListener('click', () => this.finishDraft());
            if (this.ui.autoMoveButton) {
                this.ui.autoMoveButton.addEventListener('click', () => {
                    void this.autoMove();
                });
            }
            if (this.ui.cancelAutoMoveButton) {
                this.ui.cancelAutoMoveButton.addEventListener('click', () => this.cancelAutoMoveSearch());
            }
            if (this.ui.acknowledgeAutoMoveButton) {
                this.ui.acknowledgeAutoMoveButton.addEventListener('click', () => this.acknowledgeAutoMoveModal());
            }
            if (this.ui.pauseControllerButton) {
                this.ui.pauseControllerButton.addEventListener('click', () => this.toggleControllerPaused());
            }
            if (this.ui.gamePauseControllerButton) {
                this.ui.gamePauseControllerButton.addEventListener('click', () => this.toggleControllerPaused());
            }
            if (this.ui.aiMoveOverlayPauseButton) {
                this.ui.aiMoveOverlayPauseButton.addEventListener('click', () => this.toggleControllerPaused());
            }
            this.ui.endMovePhaseButton.addEventListener('click', () => this.endMovePhase());
            if (this.ui.endMovePhasePrompt) {
                this.ui.endMovePhasePrompt.addEventListener('click', () => this.endMovePhase());
            }
            this.ui.stepMoveButton.addEventListener('click', () => this.stepSingleDraft());
            this.ui.snapCheckbox.addEventListener('change', () => {
                this.state.snapEnabled = this.ui.snapCheckbox.checked;
                this.updateStatus(`Snapping ${this.state.snapEnabled ? 'enabled' : 'disabled'}.`);
            });
            this.ui.formUpPreviewCheckbox.addEventListener('change', () => {
                this.state.showFormUpPreview = this.ui.formUpPreviewCheckbox.checked;
                this.syncUiFromState();
                this.requestRender();
                this.updateStatus(`Form-up preview ${this.state.showFormUpPreview ? 'enabled' : 'disabled'}.`);
            });
            if (this.ui.zoneOfControlCheckbox) {
                this.ui.zoneOfControlCheckbox.addEventListener('change', () => {
                    this.state.showZoneOfControl = this.ui.zoneOfControlCheckbox.checked;
                    this.syncUiFromState();
                    this.requestRender();
                    this.updateStatus(`Zones of control ${this.state.showZoneOfControl ? 'shown' : 'hidden'}.`);
                });
            }
            this.ui.cornerRotationCheckbox.addEventListener('change', () => {
                this.state.singleRotationMode = this.ui.cornerRotationCheckbox.checked ? 'front-corner' : 'center';
                this.updateStatus(`Single-unit rotation mode: ${this.state.singleRotationMode === 'front-corner' ? 'front corner' : 'center'}.`);
            });
            this.ui.rangedAreaCheckbox.addEventListener('change', () => {
                this.state.showRangedArea = this.ui.rangedAreaCheckbox.checked;
                this.requestRender();
            });
            if (this.ui.generalReachCheckbox) {
                this.ui.generalReachCheckbox.addEventListener('change', () => {
                    this.state.showGeneralReach = this.ui.generalReachCheckbox.checked;
                    this.requestRender();
                });
            }
            this.ui.moveErrorsCheckbox.addEventListener('change', () => {
                this.state.showMoveErrors = this.ui.moveErrorsCheckbox.checked;
                this.requestRender();
            });
            this.ui.battleStatsCheckbox.addEventListener('change', () => {
                this.state.showBattleStats = this.ui.battleStatsCheckbox.checked;
                if (!this.state.showBattleStats) {
                    this.state.selectedBattleId = null;
                    this.syncUiFromState();
                }
                this.requestRender();
            });
            this.ui.statusCheckbox.addEventListener('change', () => {
                this.state.showStatus = this.ui.statusCheckbox.checked;
                this.syncUiFromState();
            });
            this.ui.resolveShootingButton.addEventListener('click', () => {
                if (this.state.phase === 'melee') {
                    this.resolveMeleePhase();
                    return;
                }
                this.resolveShootingPhase();
            });
            this.ui.storageButton.addEventListener('click', () => this.openStorageModal());
            this.ui.closeStorageButton.addEventListener('click', () => this.closeStorageModal());
            this.ui.storageBackdrop.addEventListener('click', () => this.closeStorageModal());
            this.ui.saveStorageButton.addEventListener('click', () => this.saveCurrentGame());
            this.ui.newGameButton.addEventListener('click', () => this.openNewGameConfirmation());
            if (this.ui.exportJsonButton) {
                this.ui.exportJsonButton.addEventListener('click', () => this.exportGameJson());
            }
            this.ui.openGameSettingsButton.addEventListener('click', () => this.openGameSettingsModal());
            this.ui.closeGameSettingsButton.addEventListener('click', () => this.closeGameSettingsModal());
            this.ui.gameSettingsBackdrop.addEventListener('click', () => this.closeGameSettingsModal());
            this.ui.limitFactionRostersCheckbox.addEventListener('change', () => {
                this.setLimitFactionRosters(this.ui.limitFactionRostersCheckbox.checked);
            });
            if (this.ui.checkpointGameStartButton) {
                this.ui.checkpointGameStartButton.addEventListener('click', () => this.loadCheckpoint('gameStart'));
            }
            if (this.ui.checkpointLastTurnButton) {
                this.ui.checkpointLastTurnButton.addEventListener('click', () => this.loadCheckpoint('lastTurn'));
            }
            if (this.ui.checkpointEndMoveButton) {
                this.ui.checkpointEndMoveButton.addEventListener('click', () => this.loadCheckpoint('endMove'));
            }
            this.ui.cancelMoveButton.addEventListener('click', () => this.cancelDraft(true));
            this.ui.acknowledgedButton.addEventListener('click', () => this.acknowledgePhase());
            this.ui.undoMoveButton.addEventListener('click', () => {
                if (this.state.mode === 'edit') {
                    this.undoEditStep();
                    return;
                }
                if (this.state.draft) {
                    this.undoDraftStep();
                    return;
                }
                this.undoFinishedMove();
            });
        }

        onKeyDown(event) {
            if (this.isTypingTarget(event.target)) {
                return;
            }
            if (event.key === 'Escape' && this.state.victory && !this.state.victoryModalDismissed) {
                event.preventDefault();
                this.dismissVictoryModal();
                return;
            }
            if (event.key === 'Escape' && (this.state.confirmation || this.state.setup?.confirmation)) {
                event.preventDefault();
                this.closeSetupConfirmation();
                return;
            }
            if (event.key === 'Escape' && this.state.gameSettingsModalOpen) {
                event.preventDefault();
                this.closeGameSettingsModal();
                return;
            }
            if (event.key === 'Escape' && this.state.autoMoveModalOpen) {
                event.preventDefault();
                if (this.state.autoMoveAwaitingAck) {
                    this.acknowledgeAutoMoveModal();
                } else {
                    this.cancelAutoMoveSearch();
                }
                return;
            }
            if (event.key === 'Escape' && this.state.storageModalOpen) {
                event.preventDefault();
                this.closeStorageModal();
                return;
            }
            if ((event.key === 'Delete' || event.key === 'Backspace') && this.state.setupStage === 'unit-deployment') {
                if (!this.state.storageModalOpen && !this.state.gameSettingsModalOpen && !this.state.setup?.confirmation) {
                    event.preventDefault();
                    this.returnSelectedUnitsToTray();
                }
                return;
            }
            if ((event.key === 'Delete' || event.key === 'Backspace') && this.state.mode === 'edit' && this.state.setupStage !== 'unit-deployment') {
                if (!this.state.storageModalOpen && !this.state.gameSettingsModalOpen && !this.state.setup?.confirmation) {
                    event.preventDefault();
                    this.removeSelectedUnits({ countAsLoss: event.shiftKey });
                }
                return;
            }
            if ((event.ctrlKey || event.metaKey) && !event.shiftKey && event.key.toLowerCase() === 'z') {
                event.preventDefault();
                if (this.state.mode === 'edit') {
                    this.undoEditStep();
                    return;
                }
                if (this.state.draft) {
                    this.undoDraftStep();
                    return;
                }
                this.undoFinishedMove();
                return;
            }
            if (event.code === 'Space') {
                if (this.state.mode === 'game' && this.state.phase === 'move' && this.state.draft) {
                    event.preventDefault();
                    this.finishDraft();
                }
                return;
            }
            if (!event.ctrlKey && !event.metaKey && !event.altKey && event.key.toLowerCase() === 'u') {
                if (this.state.mode === 'game' && this.state.phase === 'move' && this.state.draft) {
                    event.preventDefault();
                    this.cancelDraft(true);
                }
                return;
            }
            if (!event.ctrlKey && !event.metaKey && !event.altKey && event.key.toLowerCase() === 'n') {
                event.preventDefault();
                this.state.snapEnabled = !this.state.snapEnabled;
                this.updateStatus(`Snapping ${this.state.snapEnabled ? 'enabled' : 'disabled'}.`);
                return;
            }
            if (!event.ctrlKey && !event.metaKey && !event.altKey && event.key.toLowerCase() === 'p') {
                event.preventDefault();
                this.state.showFormUpPreview = !this.state.showFormUpPreview;
                this.syncUiFromState();
                this.requestRender();
                this.updateStatus(`Form-up preview ${this.state.showFormUpPreview ? 'enabled' : 'disabled'}.`);
                return;
            }
            if (!event.ctrlKey && !event.metaKey && !event.altKey && event.key.toLowerCase() === 'r') {
                event.preventDefault();
                this.state.singleRotationMode = this.state.singleRotationMode === 'front-corner' ? 'center' : 'front-corner';
                this.updateStatus(`Single-unit rotation mode: ${this.state.singleRotationMode === 'front-corner' ? 'front corner' : 'center'}.`);
                return;
            }
            if (!event.ctrlKey && !event.metaKey && !event.altKey && event.key.toLowerCase() === 's') {
                if (this.state.mode === 'game' && this.state.phase === 'move' && this.state.draft) {
                    event.preventDefault();
                    this.stepSingleDraft();
                }
                return;
            }

            const nudgeDistance = data.pacesToMm(50);
            let delta = null;
            if (event.key === 'ArrowUp') {
                delta = { x: 0, y: -nudgeDistance };
            } else if (event.key === 'ArrowDown') {
                delta = { x: 0, y: nudgeDistance };
            } else if (event.key === 'ArrowLeft') {
                delta = { x: -nudgeDistance, y: 0 };
            } else if (event.key === 'ArrowRight') {
                delta = { x: nudgeDistance, y: 0 };
            }
            if (!delta) {
                return;
            }
            if (!this.nudgeSelection(delta)) {
                return;
            }
            event.preventDefault();
        }

        isTypingTarget(target) {
            if (!target || !(target instanceof HTMLElement)) {
                return false;
            }
            const tagName = target.tagName;
            return tagName === 'INPUT' || tagName === 'SELECT' || tagName === 'TEXTAREA' || target.isContentEditable;
        }

        populateUnitTypes() {
            Object.keys(data.UNIT_TYPES).filter((name) => !data.UNIT_TYPES[name].combat?.unpurchasable).forEach((name) => {
                const option = document.createElement('option');
                option.value = name;
                option.textContent = name;
                this.ui.newUnitTypeSelect.appendChild(option);
            });
        }

        setMode(mode) {
            if (this.state.mode === mode) {
                return;
            }
            this.state.mode = mode;
            this.state.placingUnit = false;
            this.cancelDraft(false);
            if (mode !== 'game') {
                this.state.formUp = null;
            }
            this.state.selectedIds = this.state.selectedIds.filter((unitId) => Boolean(this.getUnitById(unitId)));
            if (mode === 'game') {
                if (!this.state.startingArmyValueByPlayerId) {
                    this.captureStartingArmyValues();
                }
                this.updateStatus('Game mode: select units on the active side and draft a move.');
            } else {
                this.updateStatus('Edit mode: place, drag, marquee-select, or rotate units.');
            }
            this.updateSelectionAnalysis();
            this.syncUiFromState();
            this.requestRender();
            this.scheduleControllerAction();
        }

        resizeCanvas() {
            const changed = this.syncCanvasResolution();
            if (!changed) {
                this.requestRender();
            }
            if (this.state.setupStage === 'sandbox' && typeof this.renderSandboxCampaign === 'function') {
                this.renderSandboxCampaign();
            }
        }

        syncCanvasResolution() {
            const cssWidth = Math.max(1, this.canvas.clientWidth || 0);
            const cssHeight = Math.max(1, this.canvas.clientHeight || 0);
            const pixelRatio = (typeof window !== 'undefined' && window.devicePixelRatio) || 1;
            const displayWidth = Math.max(1, Math.round(cssWidth * pixelRatio));
            const displayHeight = Math.max(1, Math.round(cssHeight * pixelRatio));
            const resized = this.canvas.width !== displayWidth || this.canvas.height !== displayHeight;
            if (resized) {
                this.canvas.width = displayWidth;
                this.canvas.height = displayHeight;
            }
            this.ctx.setTransform(displayWidth / cssWidth, 0, 0, displayHeight / cssHeight, 0, 0);
            if (resized) {
                this.requestRender();
            }
            return resized;
        }

        getUnitById(unitId) {
            return this.state.units.find((unit) => unit.id === unitId)
                || this.getReserveUnits().find((unit) => unit.id === unitId)
                || null;
        }

        getSelectedUnits() {
            return this.state.selectedIds.map((unitId) => this.getUnitById(unitId)).filter(Boolean);
        }

        updateStatus(message) {
            this.state.status = message;
            this.syncUiFromState();
            this.requestRender();
        }

        getSingleSelectedUnit() {
            if (this.state.selectedIds.length !== 1) {
                return null;
            }
            return this.getUnitById(this.state.selectedIds[0]) || null;
        }

        syncUiFromState() {
            const setupActive = this.isSetupActive();
            const boardSetup = this.state.setupStage === 'terrain-placement' || this.state.setupStage === 'unit-deployment';
            if (this.ui.gameBar) this.ui.gameBar.hidden = setupActive;
            if (this.ui.boardShell) this.ui.boardShell.hidden = setupActive;
            if (this.ui.helpBar) this.ui.helpBar.hidden = setupActive;
            if (this.ui.setupShell) {
                this.ui.setupShell.hidden = !setupActive;
                this.ui.setupShell.classList?.toggle('is-board-setup', boardSetup);
                this.ui.setupShell.classList?.toggle('is-campaign-setup', this.state.setupStage === 'sandbox');
            }
            if (this.ui.modeSelect) this.ui.modeSelect.hidden = this.state.setupStage !== 'mode-select';
            if (this.ui.modeStub) this.ui.modeStub.hidden = this.state.setupStage !== 'mode-stub';
            if (this.ui.aiAnalysis) this.ui.aiAnalysis.hidden = this.state.setupStage !== 'ai-analysis';
            if (this.state.setupStage === 'ai-analysis' && typeof this.renderAiAnalysis === 'function') {
                this.renderAiAnalysis();
            }
            if (this.ui.sandboxCampaign) this.ui.sandboxCampaign.hidden = this.state.setupStage !== 'sandbox';
            if (this.ui.armyBuilder) this.ui.armyBuilder.hidden = this.state.setupStage !== 'army-builder';
            if (this.ui.terrainPlacement) this.ui.terrainPlacement.hidden = this.state.setupStage !== 'terrain-placement';
            if (this.ui.deploymentScreen) this.ui.deploymentScreen.hidden = this.state.setupStage !== 'unit-deployment';
            this.hostSelectionPanel();
            const confirmation = this.state.confirmation || this.state.setup?.confirmation;
            if (this.ui.confirmationModal) this.ui.confirmationModal.hidden = !confirmation;
            if (confirmation === 'skip-shooting') {
                if (this.ui.confirmationTitle) this.ui.confirmationTitle.textContent = 'Skip Remaining Shots';
                if (this.ui.confirmationText) this.ui.confirmationText.textContent = 'Some units can still shoot. Resolve now and skip the rest?';
                if (this.ui.confirmSetupButton) this.ui.confirmSetupButton.textContent = 'Skip and Resolve';
                if (this.ui.cancelConfirmationButton) this.ui.cancelConfirmationButton.textContent = 'Keep Shooting';
            } else if (confirmation === 'new-game') {
                if (this.ui.confirmationTitle) this.ui.confirmationTitle.textContent = 'Start New Game';
                if (this.ui.confirmationText) this.ui.confirmationText.textContent = 'Unsaved progress will be lost.';
                if (this.ui.confirmSetupButton) this.ui.confirmSetupButton.textContent = 'New Game';
                if (this.ui.cancelConfirmationButton) this.ui.cancelConfirmationButton.textContent = 'Cancel';
            } else if (confirmation === 'terrain') {
                if (this.ui.confirmationTitle) this.ui.confirmationTitle.textContent = 'Confirm Terrain';
                if (this.ui.confirmationText) this.ui.confirmationText.textContent = 'The terrain board will be locked and the game will proceed to unit deployment.';
                if (this.ui.confirmSetupButton) this.ui.confirmSetupButton.textContent = 'Begin Deployment';
                if (this.ui.cancelConfirmationButton) this.ui.cancelConfirmationButton.textContent = 'Keep Editing';
            } else {
                if (this.ui.confirmationTitle) this.ui.confirmationTitle.textContent = 'Confirm Armies';
                if (this.ui.confirmationText) this.ui.confirmationText.textContent = 'Both 24 AP armies will be locked and terrain placement will begin.';
                if (this.ui.confirmSetupButton) this.ui.confirmSetupButton.textContent = 'Continue';
                if (this.ui.cancelConfirmationButton) this.ui.cancelConfirmationButton.textContent = 'Keep Editing';
            }
            if (this.state.setupStage === 'mode-select' && typeof this.renderModeSelect === 'function') {
                this.renderModeSelect();
            }
            if (this.state.setupStage === 'mode-stub' && typeof this.renderModeStub === 'function') {
                this.renderModeStub();
            }
            if (this.state.setupStage === 'sandbox' && typeof this.renderSandboxCampaign === 'function') {
                this.renderSandboxCampaign();
            }
            if (this.state.setupStage === 'army-builder') {
                this.renderArmyBuilder();
                const showSeed = this.state.setup?.gameMode === 'ai-competition';
                if (this.ui.competitionSeedLabel) {
                    this.ui.competitionSeedLabel.hidden = !showSeed;
                }
                const seedFocused = typeof document !== 'undefined' && document.activeElement === this.ui.competitionSeedInput;
                if (this.ui.competitionSeedInput && showSeed && !seedFocused) {
                    this.ui.competitionSeedInput.value = String(this.state.setup.competitionSeed || '');
                }
                const identityConflict = this.getArmyIdentityConflict();
                if (this.ui.acceptArmiesButton) this.ui.acceptArmiesButton.disabled = !this.canAcceptArmies();
                if (this.ui.armyIdentityHint) {
                    this.ui.armyIdentityHint.hidden = !identityConflict;
                    this.ui.armyIdentityHint.textContent = identityConflict || '';
                }
            }
            if (this.state.setupStage === 'terrain-placement') {
                this.renderTerrainPlacement();
            }
            if (this.state.setupStage === 'unit-deployment') {
                this.renderUnitDeployment();
            } else if (typeof this.syncDeploymentCursorToken === 'function') {
                this.syncDeploymentCursorToken();
            }
            if (this.ui.modeGroup) {
                this.ui.modeGroup.hidden = this.state.mode !== 'edit';
            }
            if (this.ui.editModeSettingsButton) {
                this.ui.editModeSettingsButton.hidden = this.state.mode === 'edit';
            }
            if (this.ui.editModeSettingsHint) {
                this.ui.editModeSettingsHint.hidden = this.state.mode !== 'edit';
            }
            if (this.ui.gameModeButton) {
                this.ui.gameModeButton.classList.toggle('is-active', this.state.mode === 'edit');
            }
            if (this.ui.aiEvaluationButton) {
                this.ui.aiEvaluationButton.textContent = this.state.aiEvaluationMode
                    ? 'Disable AI Evaluation'
                    : 'AI Evaluation';
                this.ui.aiEvaluationButton.classList.toggle('is-active', this.state.aiEvaluationMode);
                this.ui.aiEvaluationButton.disabled = this.state.setupStage !== 'game';
            }
            if (this.ui.aiEvaluationSettingsHint) {
                this.ui.aiEvaluationSettingsHint.hidden = !this.state.aiEvaluationMode;
            }
            this.ui.editGroup.hidden = this.state.mode !== 'edit';
            this.ui.actionGroup.hidden = false;
            this.syncPlayerSelect(this.ui.activePlayerSelect, this.state.activePlayerId);
            this.ui.remainingMovesInput.value = String(this.state.remainingMoves);
            this.ui.phaseSelect.value = this.state.phase;
            this.ui.newUnitTypeSelect.value = this.state.placementType;
            this.syncPlayerSelect(this.ui.placementPlayerSelect, this.state.placementPlayerId);
            this.ui.placeUnitButton.textContent = this.state.placingUnit ? 'Cancel Placement' : 'Place Unit';
            this.ui.placeUnitButton.disabled = this.state.mode !== 'edit';
            this.ui.newUnitTypeSelect.disabled = this.state.mode !== 'edit';
            this.ui.placementPlayerSelect.disabled = this.state.mode !== 'edit';
            const canRemoveSelection = this.state.mode === 'edit' && this.state.selectedIds.length > 0;
            this.ui.deleteUnitButton.disabled = this.state.mode !== 'edit' || this.state.selectedIds.length === 0;
            this.ui.destroyUnitButton.disabled = this.state.mode !== 'edit' || this.state.selectedIds.length === 0;
            this.ui.deleteUnitButton.hidden = this.state.mode !== 'edit';
            this.ui.destroyUnitButton.hidden = this.state.mode !== 'edit';
            this.ui.activePlayerSelect.disabled = this.state.mode !== 'edit';
            this.ui.remainingMovesInput.disabled = this.state.mode !== 'edit';
            this.ui.phaseSelect.disabled = this.state.mode !== 'edit';
            const localActive = this.canLocallyControl(this.state.activePlayerId);
            this.ui.finishMoveButton.hidden = this.state.mode !== 'game' || this.state.phase !== 'move' || !localActive;
            if (this.ui.autoMoveButton) {
                this.ui.autoMoveButton.hidden = this.state.mode !== 'game' || this.state.phase !== 'move' || !localActive;
            }
            this.ui.endMovePhaseButton.hidden = this.state.mode !== 'game' || this.state.phase !== 'move' || !localActive;
            this.ui.stepMoveButton.hidden = this.state.mode !== 'game' || this.state.phase !== 'move' || !localActive;
            this.ui.snapLabel.hidden = false;
            this.ui.formUpPreviewLabel.hidden = false;
            if (this.ui.zoneOfControlLabel) {
                this.ui.zoneOfControlLabel.hidden = false;
            }
            this.ui.cornerRotationLabel.hidden = false;
            this.ui.rangedAreaLabel.hidden = false;
            if (this.ui.generalReachLabel) {
                this.ui.generalReachLabel.hidden = false;
            }
            this.ui.moveErrorsLabel.hidden = false;
            this.ui.battleStatsLabel.hidden = false;
            this.ui.statusLabel.hidden = false;
            const showShootingResolve = this.state.mode === 'game'
                && this.state.phase === 'shooting'
                && !this.state.combatResolution
                && this.hasLocalHuman();
            const showMeleeResolve = this.state.mode === 'game'
                && this.state.phase === 'melee'
                && !this.state.combatResolution
                && localActive
                && this.getMeleeState().combats.length > 0;
            if (this.ui.endMovePhasePrompt) {
                this.ui.endMovePhasePrompt.hidden = !this.shouldShowEndMovePrompt();
                this.ui.endMovePhasePrompt.disabled = false;
            }
            this.ui.resolveShootingButton.hidden = !showShootingResolve && !showMeleeResolve;
            this.ui.cancelMoveButton.hidden = this.state.mode !== 'game' || this.state.phase !== 'move' || !localActive;
            const showVictoryReturn = Boolean(this.state.victory && this.state.victoryModalDismissed);
            const showComputerMoveAck = this.state.mode === 'game'
                && this.state.phase === 'move'
                && Boolean(this.state.computerMoveReview?.awaitingAck)
                && this.hasLocalHuman();
            this.ui.acknowledgedButton.hidden = !showVictoryReturn && !showComputerMoveAck && (
                this.state.mode !== 'game'
                || this.isComputerMatch()
                || (
                    !(this.state.phase === 'form-up' && localActive)
                    && !this.state.combatResolution
                )
            );
            this.ui.undoMoveButton.hidden = this.state.mode === 'game' && (this.state.phase !== 'move' || !localActive);
            this.ui.finishMoveButton.disabled = this.state.mode !== 'game' || this.state.phase !== 'move' || !this.state.draft;
            if (this.ui.autoMoveButton) {
                this.ui.autoMoveButton.disabled = this.state.mode !== 'game'
                    || this.state.phase !== 'move'
                    || this.state.remainingMoves <= 0
                    || this.state.autoMoveInProgress;
            }
            if (this.ui.autoMoveModal) {
                this.ui.autoMoveModal.hidden = !this.state.autoMoveModalOpen;
            }
            if (this.ui.cancelAutoMoveButton) {
                this.ui.cancelAutoMoveButton.hidden = !this.state.autoMoveModalOpen
                    || this.state.autoMoveAwaitingAck;
            }
            if (this.ui.acknowledgeAutoMoveButton) {
                this.ui.acknowledgeAutoMoveButton.hidden = !this.state.autoMoveAwaitingAck;
            }
            this.ui.endMovePhaseButton.disabled = this.state.mode !== 'game' || this.state.phase !== 'move';
            this.ui.stepMoveButton.disabled = this.state.mode !== 'game'
                || this.state.phase !== 'move'
                || !this.state.draft
                || this.state.draft.kind === 'reserve-deploy'
                || this.state.selectionAnalysis.type !== 'single'
                || this.state.draft.invalidIds.size > 0;
            this.ui.snapCheckbox.checked = this.state.snapEnabled;
            this.ui.formUpPreviewCheckbox.checked = this.state.showFormUpPreview;
            if (this.ui.zoneOfControlCheckbox) {
                this.ui.zoneOfControlCheckbox.checked = Boolean(this.state.showZoneOfControl);
            }
            this.ui.cornerRotationCheckbox.checked = this.state.singleRotationMode === 'front-corner';
            this.ui.rangedAreaCheckbox.checked = this.state.showRangedArea;
            if (this.ui.generalReachCheckbox) {
                this.ui.generalReachCheckbox.checked = this.state.showGeneralReach;
            }
            this.ui.moveErrorsCheckbox.checked = this.state.showMoveErrors;
            this.ui.battleStatsCheckbox.checked = this.state.showBattleStats;
            this.ui.statusCheckbox.checked = this.state.showStatus !== false;
            this.ui.statusGroup.hidden = this.state.showStatus === false;
            if (this.state.phase === 'melee') {
                this.ui.resolveShootingButton.textContent = 'Resolve Melee';
            } else {
                const progress = this.getShootingAssignmentProgress();
                this.ui.resolveShootingButton.textContent = `Resolve Shooting ${progress.assigned}/${progress.total}`;
            }
            this.ui.resolveShootingButton.disabled = this.state.mode !== 'game'
                || (this.state.phase !== 'shooting' && this.state.phase !== 'melee')
                || Boolean(this.state.combatResolution)
                || (this.state.phase === 'melee' && this.getMeleeState().combats.length === 0);
            this.ui.cancelMoveButton.disabled = this.state.mode !== 'game' || this.state.phase !== 'move' || !this.state.draft;
            this.ui.undoMoveButton.disabled = this.state.mode === 'edit'
                ? this.state.editHistory.length === 0
                : (!this.state.draft && (!this.state.moveHistory || this.state.moveHistory.length === 0));
            this.ui.acknowledgedButton.textContent = this.acknowledgeButtonLabel();
            this.ui.acknowledgedButton.disabled = showVictoryReturn || showComputerMoveAck
                ? false
                : (this.state.mode !== 'game' || (this.state.phase !== 'form-up' && !this.state.combatResolution));
            this.ui.storageModal.hidden = !this.state.storageModalOpen;
            if (this.ui.gameSettingsModal) this.ui.gameSettingsModal.hidden = !this.state.gameSettingsModalOpen;
            if (this.ui.saveStorageButton) this.ui.saveStorageButton.disabled = false;
            this.syncLossPill(this.ui.playerOneLosses, 'player-1');
            this.syncLossPill(this.ui.playerTwoLosses, 'player-2');
            this.ui.statusText.textContent = this.state.status;
            this.renderSelectionInfo();
            const evalStatus = aiEvaluation.formatEvaluationStatus(this.state, this.getAiEvaluationFocusUnit?.());
            if (evalStatus && this.state.aiEvaluationMode && this.ui.selectionText) {
                this.ui.selectionText.textContent = evalStatus;
            }
            this.renderVictoryModal();
            this.syncControllerHud();
            if (this.ui.gameBar?.classList && typeof this.isComputerMatch === 'function') {
                this.ui.gameBar.classList.toggle('is-computer-match', this.isComputerMatch());
            }
            const gameOver = this.isGameOver();
            if (gameOver) {
                this.ui.finishMoveButton.disabled = true;
                if (this.ui.autoMoveButton) {
                    this.ui.autoMoveButton.disabled = true;
                }
                this.ui.endMovePhaseButton.disabled = true;
                this.ui.stepMoveButton.disabled = true;
                this.ui.resolveShootingButton.disabled = true;
                if (this.ui.endMovePhasePrompt) {
                    this.ui.endMovePhasePrompt.disabled = true;
                }
                this.ui.cancelMoveButton.disabled = true;
                this.ui.undoMoveButton.disabled = true;
                this.ui.acknowledgedButton.disabled = !showVictoryReturn;
                this.ui.deleteUnitButton.disabled = true;
                this.ui.destroyUnitButton.disabled = true;
            } else if (canRemoveSelection) {
                this.ui.deleteUnitButton.disabled = false;
                this.ui.destroyUnitButton.disabled = false;
            }
        }

    }

    terrainPlacement.install(HordesPrototype);
    armyBuilder.install(HordesPrototype);
    gameModes.install(HordesPrototype);
    persistence.install(HordesPrototype);
    gameSettings.install(HordesPrototype);
    boardInput.install(HordesPrototype);
    boardInteraction.install(HordesPrototype);
    boardRender.install(HordesPrototype);
    gameFlow.install(HordesPrototype);
    reserve.install(HordesPrototype);
    lurkers.install(HordesPrototype);
    setupCamera.install(HordesPrototype);
    unitDeployment.install(HordesPrototype);
    ai.install(HordesPrototype);
    moveAi.install(HordesPrototype);
    aiEvaluation.install(HordesPrototype);
    aiAnalysis.install(HordesPrototype);
    shootingAi.install(HordesPrototype);
    controller.install(HordesPrototype);
    selectionPanel.install(HordesPrototype);
    victory.install(HordesPrototype);
    return { HordesPrototype };
}));