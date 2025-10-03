import { Utils } from '../utils.js';
import { SaveLoadManager } from './saveLoadManager.js';

/**
 * GameState: ゲームの状態を管理するシングルトン
 */
export const GameState = {
    // 初期ステータス（共通）
    INITIAL_STATS: {
        maxHP: 100, currentHP: 100, maxSP: 50, currentSP: 50, spRegen: 5,
        pAtk: 10, pDef: 10, mAtk: 10, mDef: 10, support: 10, speed: 10, move: 1
    },

    party: [],          // 味方キャラクターデータ (3体)
    currentFloor: 1,    // 塔の現在の階層
    selectedCharId: null, // 現在選択中のキャラクターID

    // 初期化 (リセット含む)
    initialize() {
        this.party = [
            this.createInitialCharacter('A', 2, 0),
            this.createInitialCharacter('B', 2, 1),
            this.createInitialCharacter('C', 2, 2)
        ];
        this.currentFloor = 1;
        this.selectedCharId = this.party[0].id;
        SaveLoadManager.saveGame(this); // 初期データを保存
    },

    // 初期キャラクター生成ヘルパー
    createInitialCharacter(suffix, r, c) {
        const stats = JSON.parse(JSON.stringify(this.INITIAL_STATS));
        return {
            id: `char-${suffix}`,
            name: `冒険者${suffix}`,
            position: { row: r, col: c },
            stats: stats,
            skills: [{ id: 'S001', count: 1 }], // 初期スキル
            buffs: [],
            isDead: false,
            isEnemy: false
        };
    },

    // 特定のキャラクターを取得
    getCharacter(id) {
        return this.party.find(c => c.id === id);
    },

    // 盤面を更新
    updateCharacterPosition(charId, newR, newC) {
        const char = this.getCharacter(charId);
        if (char) {
            char.position.row = newR;
            char.position.col = newC;
            SaveLoadManager.saveGame(this);
        }
    },

    // 選択中のキャラIDを更新
    setSelectedChar(id) {
        this.selectedCharId = id;
    },

    // ロードされたデータで状態を上書き
    loadState(loadedState) {
        // ロード時に必要なプロパティだけを上書き
        this.party = loadedState.party;
        this.currentFloor = loadedState.currentFloor;
        this.selectedCharId = loadedState.selectedCharId || this.party[0].id;

        // キャラクターオブジェクトに関数が含まれないように注意 (JSONからの復元)
        this.party.forEach(char => {
            // isEnemyフラグがなければ味方と判断
            if (typeof char.isEnemy === 'undefined') char.isEnemy = false;
        });

        // 敗北済みデータはロードしても戦闘には進めない
        if (this.isGameOver()) {
            console.log("敗北データのため、タイトル画面からゲームリセットが必要です。");
        }
    },

    // ゲームオーバー判定
    isGameOver() {
        return this.party.every(char => char.isDead);
    }
};

// 初期ロードまたは初期化
const initialLoad = SaveLoadManager.loadGame();
if (initialLoad) {
    GameState.loadState(initialLoad);
    console.log("ゲームデータをロードしました。");
} else {
    GameState.initialize();
    console.log("新規ゲームを開始しました。");
}