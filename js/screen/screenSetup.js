import { Utils } from '../utils.js';
import { GameState } from '../game/gameManager.js';
import { SaveLoadManager } from '../game/saveLoadManager.js';

/**
 * ScreenSetup: 盤面設定画面の表示と操作
 */
export class ScreenSetup {
    constructor(callbacks) {
        this.callbacks = callbacks;
        this.container = Utils.createElement('div', ['screen', 'screen-setup'], '', { id: 'screen-setup' });
        this.currentSelectedCharId = GameState.selectedCharId;
        this.currentSelectedSkillId = null;
        this.draggedElement = null;
        this.dragStartX = 0;
        this.dragStartY = 0;
    }

    render() {
        this.container.innerHTML = '';
        const selectedChar = GameState.getCharacter(this.currentSelectedCharId);
        if (!selectedChar) {
            this.currentSelectedCharId = GameState.party[0].id;
        }

        // 1. ヘッダー
        const header = Utils.createElement('div', ['screen-header']);
        const backBtn = Utils.createElement('button', [], 'タイトルへ');
        backBtn.onclick = () => this.callbacks.toTitle();
        const startBtn = Utils.createElement('button', [], '戦闘へ');
        startBtn.onclick = () => {
            SaveLoadManager.saveGame(GameState); // 設定変更を保存
            this.callbacks.toBattle();
        };

        header.appendChild(Utils.createElement('div', ['header-left'], backBtn));
        header.appendChild(Utils.createElement('div', ['header-center'], '盤面設定'));
        header.appendChild(Utils.createElement('div', ['header-right'], startBtn));
        this.container.appendChild(header);

        // 2. コンテンツエリア
        const content = Utils.createElement('div', ['setup-content']);

        // 2-1. 左: 盤面UI (ドラッグ可能)
        const gridArea = Utils.createElement('div', ['setup-grid-area']);
        const directionLabel = Utils.createElement('div', ['setup-direction-label'], '↑ 敵陣方向 ↑');
        gridArea.appendChild(directionLabel);
        this.partyGrid = Utils.createGrid('setup-party-grid', GameState.party, 'party', (e, r, c) => this.handleGridClick(r, c));
        gridArea.appendChild(this.partyGrid);
        gridArea.innerHTML = '<h3>パーティー配置（ドラッグで移動）</h3>';
        const partyGrid = Utils.createGrid('setup-party-grid', GameState.party, 'party', (e, r, c) => this.handleGridClick(r, c));
        this.setupDragAndDrop(partyGrid);
        gridArea.appendChild(partyGrid);
        content.appendChild(gridArea);

        // 2-2. 右: 詳細エリア
        const detailArea = Utils.createElement('div', ['setup-char-detail-area']);
        const charDetail = Utils.createElement('div', ['setup-char-detail']);
        const skillDetail = Utils.createElement('div', ['setup-skill-detail']);

        this.renderCharDetail(charDetail, this.currentSelectedCharId);
        this.renderSkillDetail(skillDetail, this.currentSelectedSkillId);

        detailArea.appendChild(charDetail);
        detailArea.appendChild(skillDetail);
        content.appendChild(detailArea);

        this.container.appendChild(content);

        // 初回ロード時に選択状態を適用
        this.updateCharSelectionUI(this.currentSelectedCharId);

        return this.container;
    }

    // 詳細パネル描画/更新
    renderCharDetail(detailElement, charId) {
        detailElement.innerHTML = '';
        const char = GameState.getCharacter(charId);
        if (char) {
            const panel = Utils.createCharDetailPanel(char, true, this.currentSelectedSkillId);
            detailElement.appendChild(panel);

            // スキル選択イベントを追加
            panel.querySelectorAll('.skill-select-list li').forEach(li => {
                li.onclick = () => {
                    const skillId = li.dataset.skillId;
                    this.currentSelectedSkillId = skillId;
                    this.renderCharDetail(detailElement, charId); // 詳細パネルを再描画して選択状態を反映
                    this.renderSkillDetail(this.container.querySelector('.setup-skill-detail'), skillId);
                };
            });
        }
    }

    // スキル詳細パネル描画/更新
    renderSkillDetail(detailElement, skillId) {
        detailElement.innerHTML = '<h3>スキル詳細</h3>';
        if (skillId) {
            const skill = window.SkillData.SKILLS.find(s => s.id === skillId);
            const rangePattern = window.SkillData.RANGE_PATTERNS[skill.rangeType] || '000\n0C0\n000';

            detailElement.innerHTML += `
                <h4>${skill.name}</h4>
                <p><strong>コスト:</strong> ${skill.cost.value} ${skill.cost.type}</p>
                <p><strong>CT:</strong> ${skill.cooldown > 0 ? skill.cooldown : 'なし'}</p>
                <p><strong>参照:</strong> ${skill.refStat}</p>
                <p><strong>効果:</strong> ${skill.description}</p>
                
                <h4>範囲 (${skill.rangeType})</h4>
                <div class="skill-range-display">${rangePattern}</div>
                <p style="font-size:12px;">(C:使用者, 1:対象マス, 0:範囲外)</p>
            `;
        } else {
            detailElement.innerHTML += '<p>スキルを選択してください。</p>';
        }
    }

    // キャラクターアイコンの選択状態を更新
    updateCharSelectionUI(charId) {
        document.querySelectorAll('#setup-party-grid .char-icon').forEach(icon => {
            icon.classList.remove('selected');
        });
        const selectedIcon = document.querySelector(`#setup-party-grid .char-icon[data-char-id="${charId}"]`);
        if (selectedIcon) {
            selectedIcon.classList.add('selected');
        }
    }

    // キャラアイコンクリック時の処理 (選択状態の更新)
    handleGridClick(r, c) {
        const cell = document.querySelector(`#setup-party-grid .grid-cell[data-row="${r}"][data-col="${c}"]`);
        const charIcon = cell ? cell.querySelector('.char-icon') : null;

        if (charIcon) {
            const charId = charIcon.dataset.charId;
            this.currentSelectedCharId = charId;
            GameState.setSelectedChar(charId);
            this.updateCharSelectionUI(charId);
            this.currentSelectedSkillId = null; // キャラが変わったらスキル詳細をリセット

            this.renderCharDetail(this.container.querySelector('.setup-char-detail'), charId);
            this.renderSkillDetail(this.container.querySelector('.setup-skill-detail'), null);
        }
    }

    // ドラッグ&ドロップのセットアップ
    setupDragAndDrop(grid) {
        grid.addEventListener('dragstart', (e) => {
            const target = e.target.closest('.char-icon');
            if (target && target.draggable) {
                this.draggedElement = target;
                e.dataTransfer.effectAllowed = 'move';
                e.dataTransfer.setData('text/plain', target.dataset.charId);
                setTimeout(() => target.style.opacity = '0.5', 0); // ドラッグ中の視覚効果

                // ドラッグ開始と同時に選択状態にする
                this.handleGridClick(parseInt(target.parentElement.dataset.row), parseInt(target.parentElement.dataset.col));
            }
        });

        grid.addEventListener('dragover', (e) => {
            e.preventDefault();
            const targetCell = e.target.closest('.grid-cell');
            if (targetCell) {
                targetCell.classList.add('drag-over');
            }
        });

        grid.addEventListener('dragleave', (e) => {
            const targetCell = e.target.closest('.grid-cell');
            if (targetCell) {
                targetCell.classList.remove('drag-over');
            }
        });

        grid.addEventListener('drop', (e) => {
            e.preventDefault();
            const targetCell = e.target.closest('.grid-cell');
            if (targetCell && this.draggedElement) {
                targetCell.classList.remove('drag-over');

                const dragR = parseInt(this.draggedElement.parentElement.dataset.row);
                const dragC = parseInt(this.draggedElement.parentElement.dataset.col);
                const dropR = parseInt(targetCell.dataset.row);
                const dropC = parseInt(targetCell.dataset.col);

                const dropTargetIcon = targetCell.querySelector('.char-icon');

                // 1. 位置の入れ替え
                if (dropTargetIcon) {
                    const dropTargetCell = this.draggedElement.parentElement;
                    dropTargetCell.appendChild(dropTargetIcon);
                    targetCell.appendChild(this.draggedElement);

                    // GameStateの更新 (2キャラ分)
                    const dragCharId = this.draggedElement.dataset.charId;
                    const dropCharId = dropTargetIcon.dataset.charId;
                    GameState.updateCharacterPosition(dragCharId, dropR, dropC);
                    GameState.updateCharacterPosition(dropCharId, dragR, dragC);
                }
                // 2. 空きマスへの移動
                else {
                    targetCell.appendChild(this.draggedElement);

                    // GameStateの更新 (1キャラ分)
                    const dragCharId = this.draggedElement.dataset.charId;
                    GameState.updateCharacterPosition(dragCharId, dropR, dropC);
                }
            }
            this.draggedElement.style.opacity = '1';
            this.draggedElement = null;
        });

        grid.addEventListener('dragend', () => {
            if (this.draggedElement) {
                this.draggedElement.style.opacity = '1';
                this.draggedElement = null;
            }
            document.querySelectorAll('.drag-over').forEach(cell => cell.classList.remove('drag-over'));
        });
    }
}