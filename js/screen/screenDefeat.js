import { Utils } from '../utils.js';
import { GameState } from '../game/gameManager.js';
import { SaveLoadManager } from '../game/saveLoadManager.js';

/**
 * ScreenDefeat: 敗北時詳細表示画面の表示と操作
 */
export class ScreenDefeat {
    constructor(callbacks) {
        this.callbacks = callbacks;
        this.container = Utils.createElement('div', ['screen', 'screen-defeat'], '', { id: 'screen-defeat' });
        this.finalPartyData = null; // 敗北時のパーティーデータを受け取る
    }

    // 画面遷移時に呼び出される
    prepare(finalParty) {
        this.finalPartyData = finalParty;
        // 敗北データをGameManagerに反映 (isGameOverフラグを立てる)
        GameState.party = finalParty;
        SaveLoadManager.saveGame(GameState); // 敗北状態を保存
    }

    render() {
        this.container.innerHTML = '';

        if (!this.finalPartyData) {
            this.callbacks.toTitle();
            return this.container;
        }

        this.container.innerHTML = '<h1 class="defeat-message">ゲームオーバー</h1><h2>パーティーは塔の挑戦に敗北しました...</h2>';

        const infoArea = Utils.createElement('div', ['defeat-final-info']);
        
        // 1. 最終配置
        const partyDisplay = Utils.createElement('div', ['defeat-party-display']);
        partyDisplay.innerHTML = '<h3>最終配置</h3>';
        const partyGrid = Utils.createGrid('defeat-party-grid', this.finalPartyData, 'party');
        partyDisplay.appendChild(partyGrid);
        infoArea.appendChild(partyDisplay);

        // 2. キャラクター詳細
        const detailList = Utils.createElement('div', ['defeat-char-detail-list']);
        this.finalPartyData.forEach(char => {
            const charDetail = Utils.createElement('div', ['defeat-char-detail']);
            const panel = Utils.createCharDetailPanel(char);
            charDetail.appendChild(panel);
            detailList.appendChild(charDetail);
        });
        infoArea.appendChild(detailList);
        this.container.appendChild(infoArea);

        // 3. アクション
        const actions = Utils.createElement('div', ['defeat-actions']);
        
        const exportBtn = Utils.createElement('button', [], 'データ エクスポート');
        exportBtn.onclick = () => {
             // 敗北データのエクスポート
             SaveLoadManager.exportData(GameState);
        };
        
        const resetBtn = Utils.createElement('button', ['btn-large', 'btn-reset-data'], 'データ リセットしてタイトルへ');
        resetBtn.onclick = () => {
            if (confirm('本当にデータをリセットしますか？この敗北パーティーでは再挑戦できません。')) {
                SaveLoadManager.resetData();
                this.callbacks.toTitle();
            }
        };

        actions.appendChild(exportBtn);
        actions.appendChild(resetBtn);
        this.container.appendChild(actions);

        return this.container;
    }
}