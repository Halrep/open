// ワールド3「月影の樹海」のダンジョンデータ定義（⑨ほたるの洞・⑩毒キノコ沼）
// ※ ⑪古木の迷路・⑫月の祭壇は PR 3 で追加

export const WORLD3_DUNGEON_ORDER = ['fireflyGrotto', 'toxicSwamp'];

export const WORLD3_DUNGEONS = {
  // ============================================================
  // ⑨ ほたるの洞（ほたるの茂み・極技：極・太陽ビーム Lv.3）
  // ============================================================
  fireflyGrotto: {
    id: 'fireflyGrotto',
    world: 'world3',
    name: '⑨ ほたるの洞',
    subtitle: 'ほたる灯籠に光を灯し、闇を払う『極・太陽ビーム(Lv.3)』を手に入れろ',
    badgeColor: '#a3e635',
    crestId: 'crest_firefly',
    skillId: 'sunBeam',
    skillLevel: 3,
    recLv: 34,
    floorA: 0x1a2e05,
    floorB: 0x14532d,
    wallHex: 0x1e1b4b,
    skyColor: 0x0f172a,
    fogColor: 0x1e1b4b,
    sunColor: 0xd9f99d,
    sunIntensity: 0.85,
    rooms: [
      {
        index: 0,
        name: 'ほたるの入口',
        gridX: 0, gridY: 0,
        hint: '2つのほたる灯籠を『☀️ひなた』か『☀️太陽ビーム』で点灯させよう！',
        banner: '⑨ ほたるの洞 — ほたる灯籠に光を灯して扉を開け！',
        exitPortal: { x: 0, z: 7.8 },
        doors: { N: { to: 1, lockedBy: 'puzzle' } },
        sunCrystals: [
          { id: 'fg0_c1', x: -5.2, z: -1.5, litBySunBask: true },
          { id: 'fg0_c2', x: 5.2, z: -1.5, litBySunBask: true },
        ],
        enemies: [
          { kind: 'glowBug', x: -4.0, z: 3.0 },
          { kind: 'nightMoth', x: 4.5, z: -3.5 },
        ],
        hintSigns: [{ x: 0, z: 3.6, text: '☀️ひなた/ビームで灯籠点灯' }],
      },
      {
        index: 1,
        name: '光橋の空洞',
        gridX: 0, gridY: 1,
        hint: 'ほたる灯籠をすべて灯して、光の橋で深い谷を渡ろう！',
        doors: { S: { to: 0 }, N: { to: 2, lockedBy: 'puzzle' } },
        pitZones: [{ minX: -11, maxX: 11, minZ: -1.4, maxZ: 1.4, bridgeId: 'fg1_bridge' }],
        bridges: [{ id: 'fg1_bridge', minX: -2.0, maxX: 2.0, minZ: -1.6, maxZ: 1.6, unlockedBy: 'puzzle' }],
        sunCrystals: [
          { id: 'fg1_c1', x: -6.0, z: 4.0, litBySunBask: true },
          { id: 'fg1_c2', x: 6.0, z: 4.0, litBySunBask: true },
          { id: 'fg1_c3', x: 0, z: -4.8 },
        ],
        hidingSpots: [{ type: 'tallGrass', x: -5.2, z: 5.4, radius: 1.65 }],
        enemies: [
          { kind: 'nightMoth', x: -4.5, z: -4.5 },
          { kind: 'nightMoth', x: 4.5, z: -4.5 },
        ],
      },
      {
        index: 2,
        name: '極光の祭壇',
        gridX: 0, gridY: 2,
        hint: '祭壇で『☀️極・太陽ビーム(Lv.3)』に覚醒し、闇氷の壁を焼き切れ！',
        banner: '🌙 極覚醒祭壇！『☀️極・太陽ビーム(Lv.3)』を手に入れよう！',
        doors: { S: { to: 1 }, N: { to: 3 } },
        skillAltar: { skillId: 'sunBeam', level: 3, x: 0, z: 2.2 },
        icePillars: [
          {
            id: 'fg_r2_ice',
            x: 0, z: -6.8, w: 4.4, h: 2.8, d: 1.5,
            requiredSkillLevel: 3,
            requiredHint: '❄️ 月影の闇氷壁！『☀️極・太陽ビーム(Lv.3)』で焼き切れ！',
          },
        ],
        solidWalls: [
          { minX: -11, maxX: -2.2, minZ: -7.6, maxZ: -6.0 },
          { minX: 2.2, maxX: 11, minZ: -7.6, maxZ: -6.0 },
        ],
        hintSigns: [{ x: 4.6, z: -4.4, text: '☀️極ビームで闇氷破壊' }],
      },
      {
        index: 3,
        name: 'ランタンガの間',
        gridX: 0, gridY: 3,
        hint: '中ボス『ランタンガ』を倒せ！姿を消したら『☀️ひなた』か『☀️極ビーム』で暴け！',
        banner: '⚔️ 中ボス『ランタンガ』！闇に隠れたら光で炙り出せ！',
        doors: { S: { to: 2 }, N: { to: 4, lockedBy: 'midboss' } },
        sunTiles: [{ x: -5.5, z: 2.5, r: 2.1 }, { x: 5.5, z: 2.5, r: 2.1 }],
        midBosses: [{ kind: 'lanternMoth', x: 0, z: -2.2 }],
      },
      {
        index: 4,
        name: 'ほたる洞の祠',
        gridX: 0, gridY: 4,
        hint: '祠でセーブ＆準備！北は大ヨルガの巣',
        doors: { S: { to: 3 }, N: { to: 5 } },
        saveShrine: { id: 'shrine_w3_d1', label: 'ほたる洞の祠', x: 0, z: 0 },
        enemies: [
          { kind: 'glowBug', x: -5.5, z: -2.0 },
          { kind: 'glowBug', x: 5.5, z: -2.0 },
        ],
      },
      {
        index: 5,
        name: '大ヨルガの灯火座',
        gridX: 0, gridY: 5,
        hint: '闇のベール中は無効！『☀️極・太陽ビーム』か『☀️ひなた』で暴き、隙を『💥タックル』で撃墜！',
        banner: '👑 ボス・大ヨルガ！闇のベールを光で破り、『💥タックル』で叩き落とせ！',
        doors: { S: { to: 4, lockedBy: 'boss' } },
        sunTiles: [{ x: 0, z: 2.5, r: 2.2 }],
        bosses: [{ kind: 'bossGreatMoth', x: 0, z: -2.2 }],
      },
    ],
  },

  // ============================================================
  // ⑩ 毒キノコ沼（毒キノコ沼・極技：極・突進タックル Lv.3）
  // ============================================================
  toxicSwamp: {
    id: 'toxicSwamp',
    world: 'world3',
    name: '⑩ 毒キノコ沼',
    subtitle: '胞子霧と高台キノコを越え、『極・突進タックル(Lv.3)』を習得せよ',
    badgeColor: '#c084fc',
    crestId: 'crest_mushroom',
    skillId: 'tackle',
    skillLevel: 3,
    recLv: 38,
    floorA: 0x3b0764,
    floorB: 0x4c1d95,
    wallHex: 0x2e1065,
    skyColor: 0x1e093b,
    fogColor: 0x3b0764,
    sunColor: 0xe9d5ff,
    sunIntensity: 0.86,
    rooms: [
      {
        index: 0,
        name: '胞子霧の玄関',
        gridX: 0, gridY: 0,
        hint: '胞子の風を『🌑脱皮ステルス』で抜け、2つの床スイッチを素早く踏め！',
        banner: '⑩ 毒キノコ沼 — 胞子風をかわしてスイッチを踏め！',
        exitPortal: { x: 0, z: 7.8 },
        doors: { N: { to: 1, lockedBy: 'puzzle' } },
        windZones: [
          { minX: -9, maxX: 9, minZ: -1.8, maxZ: 1.8, forceX: 9.5, forceZ: 0, requiresLv2Stealth: true },
        ],
        floorSwitches: [
          { id: 'ts0_fs1', x: -5.5, z: -4.2, timer: 11.0 },
          { id: 'ts0_fs2', x: 5.5, z: -4.2, timer: 11.0 },
        ],
        enemies: [
          { kind: 'swampToad', x: 0, z: -4.5 },
          { kind: 'glowBug', x: -6.0, z: 4.5 },
        ],
        hintSigns: [{ x: 0, z: 4.2, text: '🌑脱皮で胞子風を無効化' }],
      },
      {
        index: 1,
        name: 'キノコ足場の沼',
        gridX: 0, gridY: 1,
        hint: '『👅舌フック』で高台キノコへ飛び移り、奥のレバーを引け！',
        doors: { S: { to: 0 }, N: { to: 2, lockedBy: 'puzzle' } },
        pitZones: [{ minX: -11, maxX: 11, minZ: -2.2, maxZ: 2.2, bridgeId: 'ts1_bridge' }],
        bridges: [{ id: 'ts1_bridge', minX: -2.2, maxX: 2.2, minZ: -2.4, maxZ: 2.4, unlockedBy: 'puzzle' }],
        grapplePosts: [
          { id: 'ts1_gp1', x: -5.2, z: -3.8, landX: -5.2, landZ: -4.2 },
          { id: 'ts1_gp2', x: 5.2, z: 4.2, landX: 5.2, landZ: 4.6 },
        ],
        remoteLevers: [
          { id: 'ts1_lv1', x: 5.8, z: -5.2 },
        ],
        enemies: [
          { kind: 'swampToad', x: 0, z: -5.0 },
          { kind: 'nightSpider', x: -5.2, z: -5.2 },
        ],
      },
      {
        index: 2,
        name: '極突進の祭壇',
        gridX: 0, gridY: 2,
        hint: '祭壇で『💥極・突進タックル(Lv.3)』に覚醒し、毒晶の壁を粉砕せよ！',
        banner: '🌙 極覚醒祭壇！『💥極・突進タックル(Lv.3)』を手に入れよう！',
        doors: { S: { to: 1 }, N: { to: 3 } },
        skillAltar: { skillId: 'tackle', level: 3, x: 0, z: 2.2 },
        crackedWalls: [
          {
            id: 'ts_r2_nwall',
            x: 0, z: -7.0, w: 4.4, h: 2.6, d: 1.5,
            requiredSkillLevel: 3,
            requiredHint: '💥 毒晶の巨壁！『極・突進タックル(Lv.3)』で粉砕せよ！',
          },
        ],
        solidWalls: [
          { minX: -11, maxX: -2.2, minZ: -7.8, maxZ: -6.2 },
          { minX: 2.2, maxX: 11, minZ: -7.8, maxZ: -6.2 },
        ],
        hintSigns: [{ x: 4.5, z: -4.6, text: '💥極タックルで毒壁＆毒霧粉砕' }],
      },
      {
        index: 3,
        name: 'ホウシガエルの沼地',
        gridX: 0, gridY: 3,
        hint: '中ボス『ホウシガエル』を倒せ！毒鎧は『💥極・突進タックル』で砕け！',
        banner: '⚔️ 中ボス『ホウシガエル』！💥極タックルの衝撃波で毒霧ごと吹き飛ばせ！',
        doors: { S: { to: 2 }, N: { to: 4, lockedBy: 'midboss' } },
        rollingBoulders: [
          { id: 'ts3_rb', x: -6.5, z: 2.2, minX: -8.5, maxX: 8.5, dirX: 1, speed: 5.5 },
        ],
        midBosses: [{ kind: 'sporeToad', x: 0, z: -1.8 }],
      },
      {
        index: 4,
        name: '毒キノコ沼の祠',
        gridX: 0, gridY: 4,
        hint: '祠でセーブ＆準備！北は毒沼の大ガエルのねぐら',
        doors: { S: { to: 3 }, N: { to: 5 } },
        saveShrine: { id: 'shrine_w3_d2', label: '毒キノコ沼の祠', x: 0, z: 0 },
        enemies: [
          { kind: 'glowBug', x: -5.5, z: -2.0 },
          { kind: 'glowBug', x: 5.5, z: -2.0 },
        ],
      },
      {
        index: 5,
        name: '毒沼の大ガエルのねぐら',
        gridX: 0, gridY: 5,
        hint: '膨張した毒鎧は通常無効！『💥極・突進タックル(Lv.3)』で砕き、胞子霧も吹き消せ！',
        banner: '👑 ボス・毒沼の大ガエル！💥極タックルで毒鎧と胞子霧を吹き飛ばせ！',
        doors: { S: { to: 4, lockedBy: 'boss' } },
        bosses: [{ kind: 'bossVenomToad', x: 0, z: -2.0 }],
      },
    ],
  },
};
