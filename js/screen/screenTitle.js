import { Utils } from '../utils.js';
import { GameState } from '../game/gameManager.js';
import { SaveLoadManager } from '../game/saveLoadManager.js';

/**
 * ScreenTitle: タイトル画面の表示と操作
 */
export class ScreenTitle {
    constructor(callbacks) {
        this.callbacks = callbacks;
        this.container = Utils.createElement('div', ['screen', 'screen-title'], '', { id: 'screen-title' });
        this.currentSelectedCharId = GameState.selectedCharId;
    }

    render() {
        this.container.innerHTML = '';
        const selectedChar = GameState.getCharacter(this.currentSelectedCharId);
        if (!selectedChar) {
            this.currentSelectedCharId = GameState.party[0].id;
        }

        // 1. タイトルとサブタイトル
        const header = Utils.createElement('div', ['title-header']);
        header.innerHTML = '<h1>塔の上の冒険者（仮）</h1><h2>~ターン制戦略タワーディフェンス~</h2>';
        this.container.appendChild(header);

        const content = Utils.createElement('div', ['title-content']);

        // 2. 左: 盤面UI
        const partyDisplay = Utils.createElement('div', ['title-party-display']);
        partyDisplay.innerHTML = '<h3>現在のパーティー配置</h3>';
        const partyGrid = Utils.createGrid('title-party-grid', GameState.party, 'party', (e, r, c) => this.handleCharClick(e));
        partyDisplay.appendChild(partyGrid);
        content.appendChild(partyDisplay);

        // 3. 中央: ボタン群
        const actions = Utils.createElement('div', ['title-actions']);
        
        const towerButton = Utils.createElement('button', ['btn-large'], GameState.isGameOver() ? 'ゲームオーバー (リセット必須)' : '塔に登る');
        towerButton.disabled = GameState.isGameOver();
        towerButton.onclick = () => {
            if (!GameState.isGameOver()) {
                this.callbacks.toSetup();
            }
        };

        const exportButton = Utils.createElement('button', [], 'データ エクスポート');
        exportButton.onclick = () => SaveLoadManager.exportData(GameState);

        const importButton = Utils.createElement('button', [], 'データ インポート');
        importButton.onclick = () => {
            const input = Utils.createElement('input', [], '', { type: 'file', accept: '.txt' });
            input.onchange = (e) => {
                const file = e.target.files[0];
                if (file) {
                    const reader = new FileReader();
                    reader.onload = (event) => {
                        const success = SaveLoadManager.importData(event.target.result);
                        if (success) this.render(); // 成功したら画面を再描画
                    };
                    reader.readAsText(file);
                }
            };
            input.click();
        };

        const resetButton = Utils.createElement('button', [], 'データ リセット');
        resetButton.onclick = () => {
            if (confirm('本当にゲームデータをリセットしますか？この操作は元に戻せません。')) {
                SaveLoadManager.resetData();
                this.render(); // リセット後、画面を再描画
            }
        };

        actions.appendChild(towerButton);
        actions.appendChild(exportButton);
        actions.appendChild(importButton);
        actions.appendChild(resetButton);
        content.appendChild(actions);

        // 4. 右: キャラクター詳細
        const detailArea = Utils.createElement('div', ['title-char-detail']);
        this.renderCharDetail(detailArea, this.currentSelectedCharId);
        content.appendChild(detailArea);

        this.container.appendChild(content);

        // 初回ロード時に選択状態を適用
        this.updateCharSelectionUI(this.currentSelectedCharId);
        
        return this.container;
    }

    // キャラクター詳細パネルの描画/更新
    renderCharDetail(detailArea, charId) {
        detailArea.innerHTML = '';
        const char = GameState.getCharacter(charId);
        if (char) {
            const panel = Utils.createCharDetailPanel(char);
            detailArea.appendChild(panel);
        }
    }

    // キャラクターアイコンの選択状態を更新
    updateCharSelectionUI(charId) {
        // 全てのアイコンの選択状態をリセット
        document.querySelectorAll('#title-party-grid .char-icon').forEach(icon => {
            icon.classList.remove('selected');
        });
        // 選択されたキャラのアイコンに'selected'クラスを追加
        const selectedIcon = document.querySelector(`#title-party-grid .char-icon[data-char-id="${charId}"]`);
        if (selectedIcon) {
            selectedIcon.classList.add('selected');
        }
    }

    // キャラクターアイコンクリック時の処理
    handleCharClick(e) {
        const charIcon = e.target.closest('.char-icon');
        if (charIcon) {
            const charId = charIcon.dataset.charId;
            this.currentSelectedCharId = charId;
            GameState.setSelectedChar(charId); // GameStateも更新
            this.renderCharDetail(this.container.querySelector('.title-char-detail'), charId);
            this.updateCharSelectionUI(charId);
        }
    }
}