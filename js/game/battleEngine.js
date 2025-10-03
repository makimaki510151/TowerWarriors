import { GameState } from './gameManager.js';
import { Utils } from '../utils.js';
import { SaveLoadManager } from './saveLoadManager.js'; // finalizePartyのためにインポートが必要

/**
 * BattleEngine: 戦闘の進行ロジックを管理
 */
export class BattleEngine {
    constructor(floor) {
        this.floor = floor;
        this.party = JSON.parse(JSON.stringify(GameState.party)); // 味方の状態をコピー
        this.enemies = window.EnemyData.getEnemiesForFloor(floor); // 敵の初期配置
        this.allUnits = [...this.party, ...this.enemies];
        this.turnOrder = [];
        this.currentTurnIndex = 0;
        this.isBattleActive = true;
        this.isPlayerTurn = false;
        this.currentUnit = null;
        this.callback = { onTurnStart: () => { }, onUpdate: () => { }, onWin: () => { }, onDefeat: () => { } };
        this.currentAction = { type: 'NONE', skillId: null, targetR: -1, targetC: -1 };
        this.hasMovedThisTurn = false; // ★ 移動済みフラグ
        this.hasAttackedThisTurn = false; // ★ 攻撃済みフラグ
    }

    // 戦闘開始
    start() {
        this.calculateTurnOrder();
        this.nextTurn();
    }

    // 行動順を計算 (速度順、同速はランダム)
    calculateTurnOrder() {
        // 生存ユニットのみ
        this.allUnits = [...this.party, ...this.enemies].filter(u => !u.isDead);

        // 速度でソート (降順)。同値はランダムで前後させる。
        this.turnOrder = this.allUnits.sort((a, b) => {
            if (a.stats.speed === b.stats.speed) {
                return Utils.getRandomInt(-1, 1); // 同速ランダム
            }
            return b.stats.speed - a.stats.speed;
        });

        this.currentTurnIndex = 0;
    }

    // 次のターンへ
    nextTurn() {
        // 勝敗判定
        if (this.checkWinCondition()) {
            this.isBattleActive = false;
            this.callback.onWin(this.party);
            return;
        }
        if (this.checkDefeatCondition()) {
            this.isBattleActive = false;
            this.callback.onDefeat(this.party);
            return;
        }

        if (this.currentTurnIndex >= this.turnOrder.length) {
            // 1ターン終了 -> 行動順再計算
            this.currentTurnIndex = 0;
            this.calculateTurnOrder();
        }

        this.currentUnit = this.turnOrder[this.currentTurnIndex];

        // 死亡ユニットはスキップ
        if (this.currentUnit.isDead) {
            this.currentTurnIndex++;
            this.nextTurn();
            return;
        }

        // SP回復
        this.currentUnit.stats.currentSP = Math.min(this.currentUnit.stats.maxSP, this.currentUnit.stats.currentSP + this.currentUnit.stats.spRegen);

        // ★ ターン開始時に行動フラグをリセット
        this.hasMovedThisTurn = false;
        this.hasAttackedThisTurn = false;

        this.isPlayerTurn = !this.currentUnit.isEnemy;
        this.callback.onTurnStart(this.currentUnit);

        // 敵のターン
        if (!this.isPlayerTurn) {
            // 敵の行動は非同期にし、UIを更新してから次のターンへ
            setTimeout(() => {
                this.enemyAction();
                // enemyAction内でendTurnが呼ばれる
            }, 1000);
        }
    }

    // 敵の行動ロジック (簡易AI)
    enemyAction() {
        const enemy = this.currentUnit;
        const availableSkills = enemy.skills.map(s => window.SkillData.SKILLS.find(data => data.id === s.id));
        const attackSkill = availableSkills.find(s => s.effect && s.effect.damage) || availableSkills[0];

        const liveAllies = this.party.filter(c => !c.isDead);
        if (liveAllies.length > 0 && attackSkill) {
            const target = liveAllies[Utils.getRandomInt(0, liveAllies.length - 1)];

            // スキル実行 (実行内でhasAttackedThisTurnがセットされる)
            this.executeSkill(enemy, attackSkill, target.position.row, target.position.col);
        }

        // ★ 敵のターンは、攻撃を行ったかに関わらず、必ずここでターンを終了させる
        this.endTurn();
    }

    // プレイヤーが移動を確定
    playerMove(newR, newC) {
        if (!this.isPlayerTurn || !this.currentUnit) return false;
        if (this.hasMovedThisTurn) {
            alert('今ターンは既に移動済みです。');
            return false;
        }

        // 簡易的な移動チェック (移動力1として、隣接マスまたは現在地)
        const oldR = this.currentUnit.position.row;
        const oldC = this.currentUnit.position.col;
        const moveLimit = this.currentUnit.stats.move;
        const distance = Math.abs(newR - oldR) + Math.abs(newC - oldC);

        if (distance > moveLimit) {
            alert('移動力が足りません。');
            return false;
        }

        // 既に誰かいるかチェック (味方ユニットのみ)
        const occupied = this.party.find(c => c.position.row === newR && c.position.col === newC);
        if (occupied && occupied.id !== this.currentUnit.id) {
            alert('そのマスには移動できません（味方がいます）。');
            return false;
        }

        this.currentUnit.position.row = newR;
        this.currentUnit.position.col = newC;
        this.hasMovedThisTurn = true; // ★ 移動フラグを立てる
        this.callback.onUpdate(); // UI更新

        // ★ 移動後にターンを終了しない
        return true;
    }

    // スキルを実行
    executeSkill(user, skillData, targetR, targetC) {
        if (user.stats.currentSP < skillData.cost.value) {
            alert('SPが足りません。');
            return false;
        }
        // ★ 攻撃済みでも、敵の行動の場合はそのまま続行できるように user.isEnemy でチェック
        if (!user.isEnemy && this.hasAttackedThisTurn) {
            alert('今ターンは既に攻撃済みです。');
            return false;
        }

        user.stats.currentSP -= skillData.cost.value;

        const skillRangeCells = Utils.getSkillRangeCells(user.position, skillData, user.isEnemy);
        const allUnits = [...this.party, ...this.enemies];
        const hitUnits = []; // ★ ヒットしたユニットを格納する配列
        let hits = 0;

        // 1. スキルが当たるユニットの特定
        for (const cell of skillRangeCells) {
            // そのマスにいるユニットを取得 (敵味方問わず)
            const targetUnit = allUnits.find(u =>
                !u.isDead && u.position.row === cell.row && u.position.col === cell.col
            );

            if (targetUnit) {
                hitUnits.push(targetUnit); // ★ ヒットユニットを追加

                hits++;

                // S001 のロジック: ヒット時に停止し、それ以上奥のマスは判定しない
                if (skillData.range.stopsOnHit) {
                    break;
                }

                // S003 のロジック: 最大ヒット数に達したら停止
                if (skillData.range.maxHits && hits >= skillData.range.maxHits) {
                    break;
                }
            }
        }

        const refStatValue = user.stats[skillData.refStat] || 0;
        const deadUnits = [];

        // 2. ヒットした全てのユニットに対してダメージ/回復を適用
        for (const targetUnit of hitUnits) {
            // --- 効果処理 ---
            if (skillData.effect.damage) {
                // ダメージ計算と適用
                const damage = Utils.calculateDamage(user, targetUnit, skillData); // Utils.calculateDamageを再利用
                targetUnit.stats.currentHP -= damage;
                console.log(`${user.name}が${targetUnit.name}に${damage}ダメージ！`);
            } else if (skillData.effect.heal) {
                // 回復計算と適用
                const { ratio } = skillData.effect.heal;
                const healAmount = Math.floor(refStatValue * ratio);
                targetUnit.stats.currentHP = Math.min(targetUnit.stats.maxHP, targetUnit.stats.currentHP + healAmount);
                console.log(`${user.name}が${targetUnit.name}を${healAmount}回復！`);
            }
            // ---

            // 3. ユニットの死亡判定
            if (targetUnit.stats.currentHP <= 0) {
                targetUnit.isDead = true;
                targetUnit.stats.currentHP = 0;
                deadUnits.push(targetUnit);
                console.log(`${targetUnit.name}は戦闘不能になりました。`);
            }
        }

        // 4. 死亡ユニットの処理（リストから除外）
        if (deadUnits.length > 0) {
            // 死亡ユニットを除外し、ユニットリストを更新
            this.allUnits = this.allUnits.filter(u => !u.isDead);
            this.turnOrder = this.turnOrder.filter(u => !u.isDead);

            // 味方が死亡した場合、即座に敗北判定へ
            if (deadUnits.some(u => !u.isEnemy)) {
                if (this.checkDefeatCondition()) {
                    this.isBattleActive = false;
                    this.callback.onDefeat(this.party);
                    this.callback.onUpdate(); // UI更新
                    return true;
                }
            }
        }

        // ★ 攻撃済みフラグを立て、ターン終了へ
        this.hasAttackedThisTurn = true;
        this.callback.onUpdate();
        //this.endTurn(); // ★ 攻撃完了でターン終了を強制

        return true;
    }

    // プレイヤーが行動を終了
    endTurn() {
        this.currentTurnIndex++;
        this.nextTurn();
    }

    // 勝利条件チェック
    checkWinCondition() {
        return this.enemies.every(e => e.isDead);
    }

    // 敗北条件チェック
    checkDefeatCondition() {
        return this.party.every(p => p.isDead);
    }

    // 戦闘から撤退（自主敗北）
    surrender() {
        this.isBattleActive = false;
        this.party.forEach(p => p.isDead = true); // 全員死亡判定
        this.callback.onDefeat(this.party);
    }

    // スキル獲得後のパーティーデータ反映
    finalizeParty(updatedParty) {
        GameState.party = updatedParty; // GameManagerに更新されたスキル付きのデータを反映
        GameState.currentFloor++; // 次の階層へ
        // 戦闘勝利後の状態をセーブ
        SaveLoadManager.saveGame(GameState);
    }
}