// スキルデータ
window.SkillData = {
    // 範囲の図解表示用（0:範囲外, 1:対象マス, C:中心）
    RANGE_PATTERNS: {
        SINGLE: '000\n0C0\n000',
        FRONT_LINE: '111\n0C0\n000',
        HEAL_ADJACENT: '010\n1C1\n010',
        ATTACK_COLUMN: '100\n1C0\n100' // 仮の例
    },

    SKILLS: [
        {
            id: 'S001',
            name: '通常攻撃',
            description: '前方の敵単体に物理ダメージを与えます。',
            targetType: 'ENEMY',
            refStat: 'pAtk',
            cost: { type: 'SP', value: 0 },
            cooldown: 0,
            range: {
                type: 'LINE',          // 範囲タイプ: 直線
                maxRange: 3,           // 最大射程 (マス)
                targetType: 'UNIT',    // ターゲットの種類: ユニット (敵味方問わず)
                stopsOnHit: true,      // ★ ヒット時に停止するかどうか (S001の最重要プロパティ)
                maxHits: 1,            // 最大ヒット数 (stopsOnHit=true のため常に1)
            },
            effect: {
                damage: { ratio: 1.0, attribute: 'physical' }
            },
            growth: [{ stat: 'pAtk', rate: 0.05 }] // pAtkが5%成長
        },
        {
            id: 'S002',
            name: '応急手当',
            description: '自分を含む味方単体を支援力に応じて回復します。',
            targetType: 'ALLY',
            refStat: 'support',
            cost: { type: 'SP', value: 15 },
            cooldown: 0,
            range: {
                type: 'ADJACENT',      // 範囲タイプ: 上下左右1マス
                targetType: 'UNIT',
                stopsOnHit: false,
                maxHits: 1,
            },
            effect: {
                heal: { ratio: 0.8 }
            },
            growth: [{ stat: 'support', rate: 0.05 }]
        },
        {
            id: 'S003',
            name: '魔力放出',
            description: '前方の敵一列に魔法ダメージを与えます。',
            targetType: 'ENEMY',
            refStat: 'mAtk',
            cost: { type: 'SP', value: 25 },
            cooldown: 1, // CT 1ターン
            range: {
                type: 'LINE',
                maxRange: 3,
                targetType: 'UNIT',
                stopsOnHit: false,     // ★ ヒットしても停止しない
                maxHits: 3,            // 最大ヒット数3
            },
            effect: {
                damage: { ratio: 1.5, attribute: 'magic' }
            },
            growth: [{ stat: 'mAtk', rate: 0.07 }]
        }
        // ... 他のスキルは省略
    ]
};