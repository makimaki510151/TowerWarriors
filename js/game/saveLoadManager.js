import { GameState } from './gameManager.js';

/**
 * SaveLoadManager: ゲームデータの保存、ロード、リセットを管理
 */
export const SaveLoadManager = {
    SAVE_KEY: 'adventurer_game_data',

    // ゲームデータをlocalStorageに保存
    saveGame(gameState) {
        const data = JSON.stringify({
            party: gameState.party,
            currentFloor: gameState.currentFloor,
            selectedCharId: gameState.selectedCharId
        });
        localStorage.setItem(this.SAVE_KEY, data);
    },

    // ゲームデータをlocalStorageからロード
    loadGame() {
        const data = localStorage.getItem(this.SAVE_KEY);
        if (data) {
            try {
                return JSON.parse(data);
            } catch (e) {
                console.error("セーブデータのパースに失敗しました。", e);
                return null;
            }
        }
        return null;
    },

    // ゲームデータをBase64でエクスポート
    exportData(gameState) {
        const data = JSON.stringify({
            party: gameState.party,
            currentFloor: gameState.currentFloor,
            selectedCharId: gameState.selectedCharId
        });
        // 暗号化の代わりとしてBase64エンコード
        const encrypted = btoa(unescape(encodeURIComponent(data)));
        
        // ファイルダウンロード
        const filename = "adv_save_data.txt";
        const element = document.createElement('a');
        element.setAttribute('href', 'data:text/plain;charset=utf-8,' + encodeURIComponent(encrypted));
        element.setAttribute('download', filename);
        element.style.display = 'none';
        document.body.appendChild(element);
        element.click();
        document.body.removeChild(element);

        alert("ゲームデータをエクスポートしました！");
    },

    // Base64データをインポート
    importData(encryptedData) {
        try {
            // Base64デコード
            const decoded = decodeURIComponent(escape(atob(encryptedData)));
            const loadedState = JSON.parse(decoded);

            // データの健全性チェック (最低限の確認)
            if (loadedState && Array.isArray(loadedState.party) && loadedState.party.length === 3) {
                GameState.loadState(loadedState);
                this.saveGame(GameState); // ロードしたデータをlocalStorageにも保存
                alert("ゲームデータをインポートしました！");
                return true;
            } else {
                throw new Error("データ構造が不正です。");
            }
        } catch (e) {
            console.error("データのインポートに失敗しました。", e);
            alert("データのインポートに失敗しました。ファイルが破損しているか、不正なデータです。");
            return false;
        }
    },

    // ゲームデータを初期状態にリセット
    resetData() {
        localStorage.removeItem(this.SAVE_KEY);
        GameState.initialize();
        alert("ゲームデータがリセットされました。");
    }
};