// 共通ユーティリティ関数
export const Utils = {
    // DOM要素を作成するヘルパー
    createElement(tag, classes = [], content = '', attributes = {}) {
        const element = document.createElement(tag);
        if (classes.length > 0) {
            element.className = classes.join(' ');
        }
        if (typeof content === 'string') {
            element.innerHTML = content;
        } else if (content instanceof Node) {
            element.appendChild(content);
        }
        for (const key in attributes) {
            element.setAttribute(key, attributes[key]);
        }
        return element;
    },

    // 画面を切り替える
    switchScreen(newScreenId) {
        const container = document.getElementById('game-container');
        Array.from(container.children).forEach(screen => {
            screen.classList.remove('active-screen');
            if (screen.id === newScreenId) {
                screen.classList.add('active-screen');
            }
        });
    },

    // キャラクター詳細パネルを生成
    createCharDetailPanel(char, isSetupScreen = false, selectedSkillId = null) {
        const panel = Utils.createElement('div', ['detail-panel', 'char-detail']);
        panel.innerHTML = `<h3>${char.name}</h3>`;

        // ステータス表示
        const statsList = Utils.createElement('div', ['stat-list']);
        const statsToDisplay = ['maxHP', 'currentHP', 'maxSP', 'currentSP', 'spRegen', 'pAtk', 'pDef', 'mAtk', 'mDef', 'support', 'speed', 'move'];
        const statNamesJp = {
            maxHP: '最大HP', currentHP: '現在HP', maxSP: '最大SP', currentSP: '現在SP', spRegen: 'SP回復力',
            pAtk: '物理攻撃力', pDef: '物理防御', mAtk: '魔法攻撃力', mDef: '魔法防御',
            support: '支援力', speed: '速度', move: '移動力'
        };

        statsToDisplay.forEach(statKey => {
            if (char.isEnemy && statKey !== 'currentHP' && statKey !== 'maxHP') {
                statsList.innerHTML += `<div><span>${statNamesJp[statKey]}</span><span>???</span></div>`;
            } else if (statKey === 'currentHP' || statKey === 'currentSP') {
                const maxKey = statKey.replace('current', 'max');
                statsList.innerHTML += `<div><span>${statNamesJp[statKey]}</span><span>${char.stats[statKey]} / ${char.stats[maxKey]}</span></div>`;
            } else {
                statsList.innerHTML += `<div><span>${statNamesJp[statKey]}</span><span>${char.stats[statKey]}</span></div>`;
            }
        });

        panel.appendChild(statsList);

        // スキルリスト
        const skillArea = Utils.createElement('div', ['skill-area']);
        skillArea.innerHTML = '<h4>獲得スキル</h4>';

        const skillList = Utils.createElement('ul', isSetupScreen ? ['skill-select-list'] : ['skill-list']);

        char.skills.forEach(charSkill => {
            const skillData = window.SkillData.SKILLS.find(s => s.id === charSkill.id);
            const skillItem = Utils.createElement('li', [], `${skillData.name} (${charSkill.count} 重複)`);

            if (isSetupScreen) {
                skillItem.dataset.skillId = charSkill.id;
                if (charSkill.id === selectedSkillId) {
                    skillItem.classList.add('active');
                }
            }

            skillList.appendChild(skillItem);
        });

        skillArea.appendChild(skillList);
        panel.appendChild(skillArea);

        return panel;
    },

    // 3x3盤面グリッドUIを生成
    createGrid(id, chars, type = 'party', cellClickHandler = () => { }) {
        const grid = Utils.createElement('div', [`${type}-grid-container`, 'grid-container'], '', { id: id });

        for (let r = 0; r < 3; r++) {
            for (let c = 0; c < 3; c++) {
                const cell = Utils.createElement('div', ['grid-cell'], '', { 'data-row': r, 'data-col': c });
                cell.onclick = (e) => cellClickHandler(e, r, c);

                const char = chars.find(ch => ch.position.row === r && ch.position.col === c);
                if (char) {
                    const charIcon = Utils.createElement('div', ['char-icon'], char.name.slice(-1), {
                        draggable: type === 'party',
                        'data-char-id': char.id
                    });
                    if (char.isDead) charIcon.style.opacity = '0.3';
                    if (char.isEnemy) charIcon.style.backgroundColor = '#c0392b';

                    cell.appendChild(charIcon);
                }
                grid.appendChild(cell);
            }
        }
        return grid;
    },

    // 乱数生成
    getRandomInt(min, max) {
        return Math.floor(Math.random() * (max - min + 1)) + min;
    },

    /**
    * スキルのタイプに基づいて、攻撃範囲に含まれる全てのマスを取得する
    * @param {object} startPos - 始点 {row, col}
    * @param {object} skillData - スキルデータ
    * @param {boolean} isEnemy - 敵が使用しているか (攻撃方向を決定)
    * @returns {Array<{row: number, col: number}>} - 範囲に含まれるマス
    */
    getSkillRangeCells(startPos, skillData, isEnemy = false) {
        const range = skillData.range;
        const cells = [];
        const dir = isEnemy ? 1 : -1; // 敵は下向き (+1)、味方は上向き (-1)

        switch (range.type) {
            case 'LINE':
                // 敵陣方向へ直線
                for (let i = 1; i <= range.maxRange; i++) {
                    const r = startPos.row + i * dir;
                    if (r >= 0 && r < 3) {
                        cells.push({ row: r, col: startPos.col });
                    }
                }
                break;
            case 'ADJACENT':
                // 上下左右1マス
                const adj = [
                    { r: startPos.row - 1, c: startPos.col },
                    { r: startPos.row + 1, c: startPos.col },
                    { r: startPos.row, c: startPos.col - 1 },
                    { r: startPos.row, c: startPos.col + 1 }
                ];
                for (const pos of adj) {
                    if (pos.r >= 0 && pos.r < 3 && pos.c >= 0 && pos.c < 3) {
                        cells.push(pos);
                    }
                }
                break;
            // 必要に応じて他の範囲タイプ (AOE, CROSS, etc.) を追加
        }

        return cells;
    },

    // ★★★ ここに calculateDamage を追加します ★★★
    /**
     * ダメージ量を計算する
     * @param {object} user - スキル使用者
     * @param {object} targetUnit - ターゲットユニット
     * @param {object} skillData - スキルデータ
     * @returns {number} 計算されたダメージ量
     */
    calculateDamage(user, targetUnit, skillData) {
        // ダメージ効果がない場合は0を返す
        if (!skillData.effect || !skillData.effect.damage) {
            return 0;
        }

        const { ratio, attribute } = skillData.effect.damage;

        // 参照ステータス (pAtkまたはmAtk) を決定
        const isPhysical = attribute === 'physical';
        const attackerStat = isPhysical ? user.stats.pAtk : user.stats.mAtk;
        const defenderStat = isPhysical ? targetUnit.stats.pDef : targetUnit.stats.mDef;

        // ダメージ計算式
        // (攻撃ステータス * 倍率) - (防御ステータス * 軽減率)
        // 軽減率: Math.max(0.2, (1 - (defenderStat / (defenderStat + 50))))
        let damage = (attackerStat * ratio) - (defenderStat * Math.max(0.2, (1 - (defenderStat / (defenderStat + 50)))));

        // 最低1ダメージを保証し、整数化
        damage = Math.max(1, Math.floor(damage));

        return damage;
    }
};