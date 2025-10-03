import { Utils } from '../utils.js';
import { GameState } from '../game/gameManager.js';
import { BattleEngine } from '../game/battleEngine.js';
import { SaveLoadManager } from '../game/saveLoadManager.js';

/**
 * ScreenBattle: 自動戦闘画面の表示と操作（改善版）
 */
export class ScreenBattle {
    constructor(callbacks) {
        this.callbacks = callbacks;
        this.container = Utils.createElement('div', ['screen', 'screen-battle'], '', { id: 'screen-battle' });
        this.engine = new BattleEngine(GameState.currentFloor);
        // 【修正】currentActionにskillオブジェクトを持たせる
        this.currentAction = { type: 'NONE', skillId: null, skill: null, targetR: -1, targetC: -1 }; 

        // コールバック設定
        this.engine.callback = {
            onTurnStart: (unit) => this.handleTurnStart(unit),
            onUpdate: () => this.updateUI(),
            onWin: (party) => this.handleBattleEnd(true, party),
            onDefeat: (party) => this.handleBattleEnd(false, party)
        };

        // 外部から参照するためnullで初期化
        this.enemyGrid = null;
        this.partyGrid = null;
        this.surrenderBtn = null;
        this.centerArea = null;
        this.rightArea = null;
        this.footerBand = null;
    }

    render() {
        this.container.innerHTML = '';

        // 1. ヘッダー
        const header = Utils.createElement('div', ['screen-header']);
        header.innerHTML = '<h2>戦闘画面</h2>';

        this.surrenderBtn = Utils.createElement('button', ['btn', 'battle-header-btn-defeat'], '自主敗北');
        this.surrenderBtn.onclick = () => {
            if (confirm('本当に敗北しますか？')) {
                this.engine.surrender();
            }
        };
        header.appendChild(this.surrenderBtn);
        this.container.appendChild(header);

        // 2. コンテンツラッパー (グリッドエリアと中央/右エリアを横並びにするための新しいコンテナ)
        const contentWrapper = Utils.createElement('div', ['battle-content-wrapper']);

        // 2-1. グリッドエリア (左側)
        const gridsArea = Utils.createElement('div', ['battle-grids-area']);
        // 【修正】renderGridはcreateGridのラッパーとしてイベントリスナーを設定するように変更
        this.enemyGrid = this.renderGrid(this.engine.enemies, 'enemy');
        const separator = Utils.createElement('div', ['battle-grid-separator']);
        this.partyGrid = this.renderGrid(this.engine.party, 'party');

        gridsArea.appendChild(this.enemyGrid);
        gridsArea.appendChild(separator);
        gridsArea.appendChild(this.partyGrid);
        contentWrapper.appendChild(gridsArea);

        // 2-2. 中央/右エリア (右側)
        const content = Utils.createElement('div', ['battle-content']);
        this.centerArea = Utils.createElement('div', ['battle-center-area']);
        this.rightArea = Utils.createElement('div', ['battle-right-area']);

        this.centerArea.innerHTML = '<h3>行動中のキャラクター</h3><div class="battle-current-char-detail detail-panel">戦闘開始を待っています...</div>';
        this.rightArea.innerHTML = '<h3>アクション</h3><div class="battle-action-area detail-panel"></div>';

        content.appendChild(this.centerArea);
        content.appendChild(this.rightArea);
        contentWrapper.appendChild(content);

        this.container.appendChild(contentWrapper);

        // 3. フッター (戦闘終了時用)
        this.footerBand = Utils.createElement('div', ['battle-footer-band']);
        this.container.appendChild(this.footerBand);

        // 4. 戦闘開始
        this.engine.start();
        
        // 5. 初回イベントリスナー設定
        this.addGridEventListeners();

        return this.container;
    }
    
    // グリッドを生成し、クリックイベントを設定するヘルパー関数
    renderGrid(units, type) {
        const gridContainer = Utils.createGrid(`battle-${type}-grid`, units, type, (e, r, c) => this.handleGridClick(r, c));
        // グリッドのIDを設定
        gridContainer.id = `battle-${type}-grid`; 
        return gridContainer;
    }
    
    // グリッドセルにイベントリスナーを追加/再追加する
    addGridEventListeners() {
        const grids = [this.partyGrid, this.enemyGrid];
        grids.forEach(grid => {
            if (!grid) return;
            grid.querySelectorAll('.grid-cell').forEach(cell => {
                
                // 既存のイベントをクリア（UIアップデート時の重複登録を防ぐため）
                cell.onmouseover = null;
                cell.onmouseout = null;
                cell.onclick = null; 

                // クリックイベントの再設定
                const r = parseInt(cell.dataset.row);
                const c = parseInt(cell.dataset.col);
                cell.onclick = () => this.handleGridClick(r, c);


                // マウスオーバーでスキル影響範囲をプレビュー
                cell.onmouseover = (e) => {
                    if (this.currentAction.type === 'SKILL_TARGET' && this.engine.isPlayerTurn) {
                        const r = parseInt(e.currentTarget.dataset.row);
                        const c = parseInt(e.currentTarget.dataset.col);
                        this.previewSkillImpact(r, c);
                    }
                };
                
                // マウスアウトでプレビューをクリア。確定ターゲットがあれば再表示。
                cell.onmouseout = () => {
                    if (this.currentAction.type === 'SKILL_TARGET') {
                        this.clearImpactHighlight();
                        // 確定ターゲットがある場合、その範囲を固定表示する
                        if (this.currentAction.targetR !== -1) {
                            this.previewSkillImpact(this.currentAction.targetR, this.currentAction.targetC);
                        }
                    }
                };
            });
        });
    }


    // --- UI更新系 ---
    updateUI() {
        // DOMから既存の要素を参照
        const existingEnemyGrid = document.getElementById('battle-enemy-grid');
        const existingPartyGrid = document.getElementById('battle-party-grid');

        // 新しいグリッド要素を作成
        const newEnemyGrid = this.renderGrid(this.engine.enemies, 'enemy');
        const newPartyGrid = this.renderGrid(this.engine.party, 'party');

        // 既存の要素を置き換え
        if (existingEnemyGrid) existingEnemyGrid.replaceWith(newEnemyGrid);
        if (existingPartyGrid) existingPartyGrid.replaceWith(newPartyGrid);

        // インスタンス内の参照を更新
        this.enemyGrid = newEnemyGrid;
        this.partyGrid = newPartyGrid;

        // 中央パネルを更新
        this.updateCenterPanel(this.engine.currentUnit);

        // 右パネルを更新
        this.updateRightPanel();

        // ターン開始時に、プレイヤーユニットの場合、アクションをリセット
        // 【重要修正】SKILL_SELECTモード中にリセットされないよう条件を追加
        if (this.engine.isPlayerTurn && 
            this.currentAction.type !== 'MOVE' && 
            this.currentAction.type !== 'SKILL_TARGET' &&
            this.currentAction.type !== 'SKILL_SELECT' // ★ ここを修正
        ) {
            this.resetAction();
        }

        // 移動範囲・スキル範囲をハイライト
        this.updateGridHighlights(); 
        
        // 【再重要】グリッドを置き換えたため、イベントリスナーを再設定する
        this.addGridEventListeners();
    }
    
    updateCenterPanel(unit) {
        const detailPanel = this.centerArea.querySelector('.battle-current-char-detail');
        if (!unit) {
            detailPanel.innerHTML = '戦闘終了...';
            return;
        }

        if (unit.isEnemy) {
            detailPanel.innerHTML = `<h3>${unit.name} (敵) の行動中</h3>`;
            const enemyDetail = Utils.createCharDetailPanel(unit);
            detailPanel.appendChild(enemyDetail);
        } else {
            detailPanel.innerHTML = `<h3>${unit.name} の行動中</h3>`;
            const playerDetail = Utils.createCharDetailPanel(unit);
            detailPanel.appendChild(playerDetail);

            // スキル選択リストのイベントリスナー設定
            playerDetail.querySelectorAll('.skill-select-list li').forEach(li => {
                li.onclick = () => this.selectSkill(li.dataset.skillId);
            });

            const endTurnBtn = Utils.createElement('button', ['btn', 'action-btn'], '行動終了 (スキルなし)');
            endTurnBtn.onclick = () => this.engine.endTurn();
            detailPanel.appendChild(endTurnBtn);
        }
    }

    updateRightPanel() {
        if (!this.rightArea) return;

        const actionArea = this.rightArea.querySelector('.battle-action-area');
        actionArea.innerHTML = '';

        if (!this.engine.isPlayerTurn || !this.engine.currentUnit) {
            actionArea.innerHTML = '<div class="waiting-message">待機中...</div>';
            return;
        }

        const unit = this.engine.currentUnit;

        if (this.currentAction.type === 'MOVE') {
            actionArea.innerHTML = `
                <div class="action-mode-header">
                    <h4>移動モード</h4>
                    <p class="instruction-text">移動先のマスをクリックしてください。</p>
                </div>
                <div class="action-buttons">
                    <button class="action-btn cancel-btn" id="move-cancel-btn">キャンセル</button>
                </div>
            `;
            document.getElementById('move-cancel-btn').onclick = () => this.resetAction();

        } else if (this.currentAction.type === 'SKILL_TARGET') {
            const skill = this.currentAction.skill;
            actionArea.innerHTML = `
                <div class="action-mode-header">
                    <h4>スキル: ${skill.name}</h4>
                    <p class="instruction-text highlight-text">有効な**ターゲットユニット**にマウスを合わせ、影響範囲を確認してください。</p>
                </div>
                <div class="action-buttons">
                    <button class="action-btn cancel-btn" id="skill-cancel-btn">キャンセル</button>
                </div>
            `;
            document.getElementById('skill-cancel-btn').onclick = () => this.resetAction();

        } else if (this.currentAction.type === 'SKILL_SELECT') {
            const skill = this.currentAction.skill;
            actionArea.innerHTML = `
                <div class="action-mode-header">
                    <h4>スキル: ${skill.name}</h4>
                </div>
                <div class="skill-detail-info">
                    <p><strong>コスト:</strong> ${skill.cost.value} ${skill.cost.type}</p>
                    <p class="skill-description">${skill.description}</p>
                </div>
                <div class="action-buttons">
                    <button class="action-btn primary-btn" id="skill-use-btn">スキル使用</button>
                    <button class="action-btn cancel-btn" id="skill-cancel-btn">キャンセル</button>
                </div>
            `;
            document.getElementById("skill-use-btn").onclick = () => this.enterSkillTargetingMode(skill);
            document.getElementById("skill-cancel-btn").onclick = () => this.resetAction();

        } else {
            const actionHeader = Utils.createElement('div', ['action-selection-header']);
            actionHeader.innerHTML = '<h4>行動を選択してください</h4>';
            actionArea.appendChild(actionHeader);

            const moveSection = Utils.createElement('div', ['action-section']);
            const moveBtn = Utils.createElement('button', ['action-btn', 'move-btn'], '移動');
            moveBtn.disabled = this.engine.hasMovedThisTurn || this.engine.hasAttackedThisTurn;
            moveBtn.onclick = () => this.handleActionSelect('MOVE');
            if (moveBtn.disabled) {
                moveBtn.title = '既に移動済みまたは攻撃済みです';
            }
            moveSection.appendChild(moveBtn);
            actionArea.appendChild(moveSection);

            const skillSection = Utils.createElement('div', ['action-section']);
            const skillHeader = Utils.createElement('h5', [], 'スキル一覧:');
            skillSection.appendChild(skillHeader);
            const skillsContainer = Utils.createElement('div', ['skills-container']);
            
            unit.skills.forEach(charSkill => {
                const skillData = window.SkillData.SKILLS.find(s => s.id === charSkill.id);
                if (!skillData) return;
                const skillBtn = Utils.createElement('button', ['action-btn', 'skill-btn'],
                    `${skillData.name} (${skillData.cost.value} ${skillData.cost.type})`
                );
                skillBtn.disabled = this.engine.hasAttackedThisTurn || unit.stats.currentSP < skillData.cost.value;
                if (skillBtn.disabled) {
                    if (this.engine.hasAttackedThisTurn) {
                        skillBtn.title = '既に攻撃済みです';
                    } else {
                        skillBtn.title = 'SP不足です';
                    }
                }
                skillBtn.onclick = () => this.handleSkillSelect(skillData.id);
                
                skillsContainer.appendChild(skillBtn);
            });
            skillSection.appendChild(skillsContainer);
            actionArea.appendChild(skillSection);

            const waitSection = Utils.createElement('div', ['action-section']);
            const waitBtn = Utils.createElement('button', ['action-btn', 'wait-btn'], '待機（ターン終了）');
            waitBtn.onclick = () => {
                if (!this.engine.hasMovedThisTurn && !this.engine.hasAttackedThisTurn) {
                    if (!confirm('行動せずにターンを終了しますか？')) return;
                }
                this.resetAction();
                this.engine.endTurn();
            };
            waitSection.appendChild(waitBtn);
            actionArea.appendChild(waitSection);
        }
    }

    // 移動ボタンクリック時に呼ばれるアクション選択メソッド
    handleActionSelect(type) {
        if (type === 'MOVE') {
            this.currentAction.type = 'MOVE';
        }
        this.updateRightPanel();
        this.updateGridHighlights();
    }


    // グリッドのハイライト (移動/ターゲット)
    updateGridHighlights() {
        // 全マスからハイライトとインパクトを削除
        document.querySelectorAll('.grid-cell').forEach(cell => {
            cell.classList.remove('move-target', 'skill-target', 'skill-impact');
        });

        if (!this.engine.isPlayerTurn || !this.engine.currentUnit) return;

        const unit = this.engine.currentUnit;
        const move = unit.stats.move;
        const currentR = unit.position.row;
        const currentC = unit.position.col;

        // 移動範囲のハイライト (MOVEモードの場合)
        if (this.currentAction.type === 'MOVE') {
             for (let i = -move; i <= move; i++) {
                for (let j = -move; j <= move; j++) {
                    if (Math.abs(i) + Math.abs(j) <= move) {
                        const targetR = currentR + i;
                        const targetC = currentC + j;
                        // 3x3盤面内であること、かつ味方ユニットがいないこと
                        if (targetR >= 0 && targetR < 3 && targetC >= 0 && targetC < 3) {
                            const occupied = this.engine.party.find(p => p.position.row === targetR && p.position.col === targetC);
                            if (!occupied || occupied.id === unit.id) {
                                // 【修正】partyGridがnullでないことを確認
                                if (this.partyGrid) {
                                    const cell = this.partyGrid.querySelector(`.grid-cell[data-row="${targetR}"][data-col="${targetC}"]`);
                                    if (cell) cell.classList.add('move-target');
                                }
                            }
                        }
                    }
                }
            }
        }

        // スキルターゲットのハイライト (SKILL_TARGETモードの場合)
        if (this.currentAction.type === 'SKILL_TARGET') {
            const skill = this.currentAction.skill;
            if (!skill) return;

            // 1. ターゲット可能なユニットマスをハイライト
            const targetUnits = skill.targetType === 'ENEMY' ? this.engine.enemies : this.engine.party;
            const targetGrid = skill.targetType === 'ENEMY' ? this.enemyGrid : this.partyGrid;

            targetUnits.filter(u => !u.isDead).forEach(targetUnit => {
                // 【課題: 射程判定が未実装】暫定的に、生存しているターゲットタイプに合致するユニットのマスをハイライト
                if (targetGrid) {
                    const cell = targetGrid.querySelector(`.grid-cell[data-row="${targetUnit.position.row}"][data-col="${targetUnit.position.col}"]`);
                    if (cell) cell.classList.add('skill-target');
                }
            });
            
            // 2. 確定ターゲット選択後のインパクト範囲の固定表示
            if (this.currentAction.targetR !== -1) {
                 this.previewSkillImpact(this.currentAction.targetR, this.currentAction.targetC); // 確定ターゲットの範囲を固定表示
            }
        }
    }
    
    // 影響範囲のハイライトをクリア
    clearImpactHighlight() {
        document.querySelectorAll('.grid-cell').forEach(cell => {
            cell.classList.remove('skill-impact');
        });
    }

    // スキル影響範囲のプレビュー
    previewSkillImpact(r, c) {
        this.clearImpactHighlight();
        
        const skill = this.currentAction.skill;
        if (!skill) return;
        
        // 1. マウスオーバー/クリックされたマスに有効なターゲットユニットがいるか確認
        const clickedUnit = [...this.engine.party, ...this.engine.enemies].find(u => u.position.row === r && u.position.col === c);

        const isTargetable = clickedUnit && !clickedUnit.isDead &&
            ((skill.targetType === 'ENEMY' && clickedUnit.isEnemy) || (skill.targetType === 'ALLY' && !clickedUnit.isEnemy));

        if (isTargetable) {
            // 有効なターゲットユニットがいた場合、その位置を発動起点として範囲を計算しハイライト
            const unit = this.engine.currentUnit;
            const isEnemy = unit.isEnemy;
            
            // ターゲット位置を発動起点として、Utilsから影響マスを取得
            const impactCells = Utils.getSkillRangeCells({ row: r, col: c }, skill, isEnemy);
            
            impactCells.forEach(pos => {
                // スキルの targetType に基づいて、ハイライトするグリッドを選択
                const targetGridId = skill.targetType === 'ENEMY' ? 'battle-enemy-grid' : 'battle-party-grid';
                const gridToHighlight = document.getElementById(targetGridId); // DOMから取得
                if (!gridToHighlight) return;
                
                const cell = gridToHighlight.querySelector(`.grid-cell[data-row="${pos.row}"][data-col="${pos.col}"]`);
                if (cell) cell.classList.add('skill-impact');
            });
        }
    }
    
    // --- イベントハンドラ系 ---
    handleTurnStart(unit) {
        this.resetAction();
        console.log(`--- ${unit.name}のターン ---`);
        this.updateUI();

        if (unit.isEnemy) {
            // 敵ターンはenemyAction()で自動進行
        } else {
            // プレイヤーはまずNONEモードからアクションを選択
            this.currentAction.type = 'NONE';
            this.updateUI();
        }
    }

    // グリッドクリック (移動先 or スキルターゲット)
    handleGridClick(r, c) {
        if (!this.engine.isPlayerTurn || !this.engine.currentUnit) return;

        if (this.currentAction.type === 'MOVE') {
            if (this.engine.playerMove(r, c)) {
                this.currentAction.type = 'NONE';
                this.updateUI();
            }
        } else if (this.currentAction.type === 'SKILL_TARGET') {
            const unit = this.engine.currentUnit;
            const skill = this.currentAction.skill;

            // 1. クリックされたマスに有効なターゲットユニットがいるか確認
            const clickedUnit = [...this.engine.party, ...this.engine.enemies].find(u => u.position.row === r && u.position.col === c);

            const isTargetable = clickedUnit && !clickedUnit.isDead &&
                ((skill.targetType === 'ENEMY' && clickedUnit.isEnemy) || (skill.targetType === 'ALLY' && !clickedUnit.isEnemy));

            // 2. ターゲットとして有効な場合、アクションを更新してハイライトを更新
            if (isTargetable) {
                this.currentAction.targetR = r; // ターゲット位置を保存
                this.currentAction.targetC = c;
                this.updateGridHighlights(); // 確定ターゲットのインパクト範囲を固定表示

                // 3. スキル使用の確認と実行
                if (confirm(`${skill.name}を(${r}, ${c})のターゲットに使用しますか？`)) {
                    if (this.engine.executeSkill(unit, skill, r, c)) {
                        this.currentAction.type = 'NONE'; // 実行成功時にアクションモードを終了
                        this.engine.endTurn();
                    }
                }

            } else {
                alert('無効なターゲットです。有効なターゲットユニットがいるマスをクリックしてください。');
                this.currentAction.targetR = -1; 
                this.currentAction.targetC = -1;
                this.updateGridHighlights();
            }
        }
    }


    // スキル一覧ボタンから呼ばれるメソッド
    handleSkillSelect(skillId) {
        this.currentAction = {
            type: 'SKILL_SELECT',
            skillId: skillId,
            skill: window.SkillData.SKILLS.find(s => s.id === skillId),
            targetR: -1,
            targetC: -1,
        };
        this.updateUI();
    }
    
    // 中央パネルのリストから呼ばれるメソッド (handleSkillSelectにリダイレクト)
    selectSkill(skillId) {
        this.handleSkillSelect(skillId);
    }

    // スキル使用確定 -> ターゲット選択モードへ
    enterSkillTargetingMode(skill) {
        this.currentAction.type = 'SKILL_TARGET';
        this.currentAction.skill = skill;
        this.currentAction.targetR = -1; // ターゲット位置をリセット
        this.currentAction.targetC = -1;
        this.updateUI();
    }

    // 行動のリセット
    resetAction() {
        this.currentAction = { type: 'NONE', skillId: null, skill: null, targetR: -1, targetC: -1 };
        this.updateRightPanel();
        this.updateGridHighlights();
    }


    // 戦闘終了
    handleBattleEnd(isWin, finalParty) {
        this.surrenderBtn.style.display = 'none';

        const resultText = isWin ? '戦闘勝利！' : 'パーティー敗北...';
        const buttonText = isWin ? '報酬を受け取る' : '敗北詳細へ';

        const nextButton = Utils.createElement('button', ['btn-large'], buttonText);
        nextButton.onclick = () => {
            if (isWin) {
                this.callbacks.toSkillGain(finalParty);
            } else {
                this.callbacks.toDefeat(finalParty);
            }
        };

        this.footerBand.innerHTML = `<h3>${resultText}</h3>`;
        this.footerBand.appendChild(nextButton);
        this.footerBand.style.display = 'flex';
    }
}