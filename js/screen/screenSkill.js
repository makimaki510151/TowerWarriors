import { Utils } from '../utils.js';
import { GameState } from '../game/gameManager.js';
import { BattleEngine } from '../game/battleEngine.js';

/**
 * ScreenSkill: スキル獲得画面の表示と操作
 */
export class ScreenSkill {
    constructor(callbacks) {
        this.callbacks = callbacks;
        this.container = Utils.createElement('div', ['screen', 'screen-skill'], '', { id: 'screen-skill' });
        this.party = null; // 勝利時のパーティーデータを受け取る
        this.rewardSkills = [];
        this.assignmentMap = {}; // { skillId: charId, ... }
        this.maxAssignments = 3;
    }

    // 画面遷移時に呼び出される
    prepare(finalParty) {
        this.party = finalParty;
        this.assignmentMap = {};
        this.generateRewardSkills();
    }

    // 報酬スキルの生成 (仮: ランダムな3つのスキル)
    generateRewardSkills() {
        const allSkillIds = window.SkillData.SKILLS.map(s => s.id).filter(id => id !== 'S001'); // 通常攻撃は除く
        this.rewardSkills = [];
        for (let i = 0; i < 3; i++) {
            const randomId = allSkillIds[Utils.getRandomInt(0, allSkillIds.length - 1)];
            this.rewardSkills.push(window.SkillData.SKILLS.find(s => s.id === randomId));
        }
    }

    render() {
        if (!this.party || this.rewardSkills.length === 0) {
            this.callbacks.toTitle(); // データがない場合はタイトルへ戻る
            return this.container;
        }

        this.container.innerHTML = '';
        this.container.innerHTML = '<h1>スキル獲得</h1><h2>勝利報酬として、以下の3つのスキルを獲得しました。</h2><p>好きなキャラクターに割り当ててください（後から変更できません）。</p>';

        const rewardsContainer = Utils.createElement('div', ['skill-rewards-container']);
        this.rewardSkills.forEach(skill => {
            const card = Utils.createElement('div', ['skill-reward-card'], '', { 'data-skill-id': skill.id });
            card.innerHTML = `
                <h4>${skill.name}</h4>
                <p>${skill.description}</p>
                <p style="font-size: 12px; color: #888;">コスト:${skill.cost.value}, CT:${skill.cooldown}</p>
                <div class="assignment-status">
                    <span id="skill-assign-status-${skill.id}">未割り当て</span>
                </div>
            `;
            card.onclick = (e) => this.selectSkill(skill.id, card);
            rewardsContainer.appendChild(card);
        });
        this.container.appendChild(rewardsContainer);

        // キャラクター割り当てエリア
        const assignmentArea = Utils.createElement('div', ['char-assignment-area']);
        this.party.forEach(char => {
            const charDiv = Utils.createElement('div', ['char-assignment-item']);
            const charName = Utils.createElement('h3', [], char.name);
            const assignBtn = Utils.createElement('button', ['char-assign-btn'], '割り当て', { 'data-char-id': char.id });
            assignBtn.onclick = () => this.assignSkill(char.id, assignBtn);
            
            charDiv.appendChild(charName);
            charDiv.appendChild(assignBtn);
            assignmentArea.appendChild(charDiv);
        });
        this.container.appendChild(assignmentArea);
        
        // 確定ボタン
        this.confirmBtn = Utils.createElement('button', ['skill-confirm-btn'], '割り当てを確定して次へ進む');
        this.confirmBtn.disabled = true;
        this.confirmBtn.onclick = () => this.confirmAssignment();
        this.container.appendChild(this.confirmBtn);

        return this.container;
    }

    // スキル選択
    selectSkill(skillId, cardElement) {
        document.querySelectorAll('.skill-reward-card').forEach(card => card.classList.remove('selected-skill'));
        cardElement.classList.add('selected-skill');
        this.currentSelectedSkillId = skillId;
    }

    // キャラクターへスキルを割り当て
    assignSkill(charId, button) {
        if (!this.currentSelectedSkillId) {
            alert('先に獲得スキルを選択してください。');
            return;
        }

        const skillId = this.currentSelectedSkillId;
        const skillName = this.rewardSkills.find(s => s.id === skillId).name;
        const charName = this.party.find(c => c.id === charId).name;

        // 既に割り当てられていたら解除
        if (this.assignmentMap[skillId] === charId) {
            delete this.assignmentMap[skillId];
            button.classList.remove('assigned');
            button.textContent = '割り当て';
            document.getElementById(`skill-assign-status-${skillId}`).textContent = '未割り当て';
            this.checkAssignmentStatus();
            return;
        }

        // 他のキャラに割り当てられていたら上書き
        const existingCharId = Object.keys(this.assignmentMap).find(key => this.assignmentMap[key] === charId);
        if (existingCharId) {
            // スキル間の割り当て入れ替えはできないため、この操作は単に上書き
            // ここではシンプルに、他のキャラに割り当てられているスキルがあっても、
            // 選択中のスキルが未割り当てなら、新しいキャラに割り当てられるとする。
            // 逆に、選択中のスキルが既に割り当てられている場合は、その割り当てを解除してから新しい割り当てを行う。
        }

        // 新しい割り当て
        this.assignmentMap[skillId] = charId;
        button.classList.add('assigned');
        button.textContent = `${skillName}を割り当て済み`;
        document.getElementById(`skill-assign-status-${skillId}`).textContent = `→ ${charName}に割り当て`;

        this.checkAssignmentStatus();
    }

    // 確定ボタンの有効化チェック
    checkAssignmentStatus() {
        const assignedCount = Object.keys(this.assignmentMap).length;
        this.confirmBtn.disabled = assignedCount !== this.maxAssignments;
        
        // 全ボタンの表示を更新 (他のスキルが割り当てられた場合、ボタンの表示を元に戻す)
        document.querySelectorAll('.char-assign-btn').forEach(btn => {
            const charId = btn.dataset.charId;
            const skillId = Object.keys(this.assignmentMap).find(key => this.assignmentMap[key] === charId);
            
            if (skillId) {
                 const skillName = this.rewardSkills.find(s => s.id === skillId).name;
                 btn.classList.add('assigned');
                 btn.textContent = `${skillName}を割り当て済み`;
            } else {
                 btn.classList.remove('assigned');
                 btn.textContent = '割り当て';
            }
        });
    }

    // 割り当てを確定
    confirmAssignment() {
        if (Object.keys(this.assignmentMap).length !== this.maxAssignments) return;

        // 1. パーティーデータにスキルを反映
        Object.entries(this.assignmentMap).forEach(([skillId, charId]) => {
            const char = this.party.find(c => c.id === charId);
            const skill = char.skills.find(s => s.id === skillId);
            const skillData = window.SkillData.SKILLS.find(s => s.id === skillId);

            if (skill) {
                // 重複獲得
                skill.count++;
                
                // 成長項目を反映
                skillData.growth.forEach(g => {
                    char.stats[g.stat] = Math.round(char.stats[g.stat] * (1 + g.rate));
                });
            } else {
                // 新規獲得
                char.skills.push({ id: skillId, count: 1 });
            }
        });

        // 2. GameStateを更新し、セーブ
        // Note: BattleEngineインスタンスは使い捨てなので、直接GameManagerを更新
        GameState.party = this.party;
        GameState.currentFloor++; 
        SaveLoadManager.saveGame(GameState);

        // 3. 次の画面へ
        if (confirm('盤面設定画面に進みますか？\n[キャンセル]でタイトルへ戻ります。')) {
            this.callbacks.toSetup();
        } else {
            this.callbacks.toTitle();
        }
    }
}