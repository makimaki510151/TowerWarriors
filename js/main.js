import { Utils } from './utils.js';
import { GameState } from './game/gameManager.js';
import { ScreenTitle } from './screen/screenTitle.js';
import { ScreenSetup } from './screen/screenSetup.js';
import { ScreenBattle } from './screen/screenBattle.js';
import { ScreenSkill } from './screen/screenSkill.js';
import { ScreenDefeat } from './screen/screenDefeat.js';

// --- 画面遷移の定義 ---
const screenCallbacks = {
    // タイトル画面
    toTitle: () => {
        const screen = new ScreenTitle(screenCallbacks);
        loadScreen(screen.render(), 'screen-title');
    },
    // 盤面設定画面
    toSetup: () => {
        if (GameState.isGameOver()) {
            alert('ゲームオーバーです。リセットが必要です。');
            screenCallbacks.toTitle();
            return;
        }
        const screen = new ScreenSetup(screenCallbacks);
        loadScreen(screen.render(), 'screen-setup');
    },
    // 自動戦闘画面
    toBattle: () => {
        const screen = new ScreenBattle(screenCallbacks);
        loadScreen(screen.render(), 'screen-battle');
    },
    // スキル獲得画面
    toSkillGain: (finalParty) => {
        const screen = new ScreenSkill(screenCallbacks);
        screen.prepare(finalParty);
        loadScreen(screen.render(), 'screen-skill');
    },
    // 敗北時詳細表示画面
    toDefeat: (finalParty) => {
        const screen = new ScreenDefeat(screenCallbacks);
        screen.prepare(finalParty);
        loadScreen(screen.render(), 'screen-defeat');
    }
};

// 画面をコンテナにロードし、切り替え
function loadScreen(screenElement, screenId) {
    const container = document.getElementById('game-container');
    
    // 既存の画面を削除
    container.innerHTML = '';
    
    // 新しい画面を追加
    container.appendChild(screenElement);
    
    // 画面切り替え
    Utils.switchScreen(screenId);
}

// 初期化と起動
document.addEventListener('DOMContentLoaded', () => {
    // 最初にタイトル画面をロード
    screenCallbacks.toTitle();
});