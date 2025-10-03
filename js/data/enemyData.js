// 敵データ
window.EnemyData = {
    // 塔のフロアごとの設定
    FLOOR_ENEMIES: [
        {
            floor: 1,
            name: 'ゴブリン部隊',
            enemies: [
                { id: 'E001', name: 'ゴブリンA', stats: { maxHP: 50, currentHP: 50, maxSP: 10, currentSP: 10, spRegen: 5, pAtk: 15, pDef: 5, mAtk: 5, mDef: 5, support: 5, speed: 10, move: 1 }, skills: [{ id: 'S001', count: 1 }], position: { row: 0, col: 0 }, isDead: false, isEnemy: true },
                { id: 'E002', name: 'ゴブリンB', stats: { maxHP: 50, currentHP: 50, maxSP: 10, currentSP: 10, spRegen: 5, pAtk: 15, pDef: 5, mAtk: 5, mDef: 5, support: 5, speed: 8, move: 1 }, skills: [{ id: 'S001', count: 1 }], position: { row: 0, col: 1 }, isDead: false, isEnemy: true },
                { id: 'E003', name: 'ゴブリンC', stats: { maxHP: 60, currentHP: 60, maxSP: 10, currentSP: 10, spRegen: 5, pAtk: 10, pDef: 10, mAtk: 5, mDef: 5, support: 5, speed: 12, move: 1 }, skills: [{ id: 'S001', count: 1 }], position: { row: 0, col: 2 }, isDead: false, isEnemy: true }
            ]
        },
        // ... 他のフロア
    ],

    getEnemiesForFloor(floor) {
        const data = this.FLOOR_ENEMIES.find(f => f.floor === floor);
        // ディープコピーして返す
        return data ? JSON.parse(JSON.stringify(data.enemies)) : null;
    }
};