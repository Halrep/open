// ワールド2「裏山と大渓谷」の4ダンジョン × 6部屋（全24部屋）データ定義
// すべてのダンジョンは最初から自由に入場可能（Lv.2技が必要な仕掛けはヒント表示）

export const WORLD2_DUNGEON_ORDER = ['bambooManor', 'waterfallCave', 'thunderTemple', 'windSpire'];

export const WORLD2_DUNGEONS = {
  // ============================================================
  // ⑤ 竹林のからくり屋敷（竹やぶの谷・真技：真・突進タックル Lv.2）
  // ============================================================
  bambooManor: {
    id: 'bambooManor',
    world: 'world2',
    name: '⑤ 竹林のからくり屋敷',
    subtitle: '時間制限スイッチと鉄岩の壁！真タックルを手に入れろ',
    badgeColor: '#10b981',
    crestId: 'crest_bamboo',
    skillId: 'tackle',
    skillLevel: 2,
    recLv: 18,
    floorA: 0x166534,
    floorB: 0x14532d,
    wallHex: 0x3f2e1e,
    skyColor: 0x0b2419,
    fogColor: 0x133827,
    sunColor: 0xd1fae5,
    sunIntensity: 1.08,
    rooms: [
      {
        index: 0,
        name: 'からくりの玄関',
        gridX: 0, gridY: 0,
        hint: 'ブロックを乗せ、制限時間内に2つの床スイッチを踏もう！',
        banner: '⑤ 竹林のからくり屋敷 — 時間制限スイッチを素早く踏め！',
        exitPortal: { x: 0, z: 7.8 },
        doors: { N: { to: 1, lockedBy: 'puzzle' } },
        pushBlocks: [{ id: 'bm0_b', x: -2.4, z: 2.5 }],
        pressurePlates: [{ id: 'bm0_p', x: 2.4, z: 2.5 }],
        resetPad: { x: -7.8, z: 5.5 },
        floorSwitches: [
          { id: 'bm0_fs1', x: -5.8, z: 1.5, timer: 10.5 },
          { id: 'bm0_fs2', x: 5.8, z: -3.5, timer: 10.5 },
        ],
        enemies: [
          { kind: 'bambooMantis', x: 4.5, z: -1.5 },
          { kind: 'bambooBeetle', x: -5.5, z: -4.0 },
        ],
        hintSigns: [{ x: 0, z: 3.8, text: '制限時間内に全部踏め!' }],
      },
      {
        index: 1,
        name: '転石と竹の回廊',
        gridX: 0, gridY: 1,
        hint: '転がる岩を避け、2つのブロックを光る床へ運ぼう',
        doors: { S: { to: 0 }, N: { to: 2, lockedBy: 'puzzle' } },
        pushBlocks: [
          { id: 'bm1_b1', x: -4.8, z: 2.6 },
          { id: 'bm1_b2', x: 4.8, z: 2.6 },
        ],
        pressurePlates: [
          { id: 'bm1_p1', x: -4.8, z: -3.8 },
          { id: 'bm1_p2', x: 4.8, z: -3.8 },
        ],
        resetPad: { x: -7.8, z: 6.0 },
        rollingBoulders: [
          { id: 'bm1_rb', x: -6.5, z: -0.5, minX: -8.5, maxX: 8.5, dirX: 1, speed: 5.2 },
        ],
        hidingSpots: [{ type: 'tallGrass', x: 0, z: 3.0, radius: 1.65 }],
        enemies: [
          { kind: 'bambooMantis', x: -3.2, z: -2.0 },
          { kind: 'bambooMantis', x: 3.2, z: -2.0 },
        ],
      },
      {
        index: 2,
        name: '剛力タックルの祭壇',
        gridX: 0, gridY: 2,
        hint: '祭壇で『💥真・突進タックル(Lv.2)』に覚醒し、鉄岩の壁を砕け！',
        banner: '🗿 覚醒祭壇！『💥真・突進タックル(Lv.2)』を手に入れよう！',
        doors: { S: { to: 1 }, N: { to: 3 } },
        skillAltar: { skillId: 'tackle', level: 2, x: 0, z: 1.8 },
        crackedWalls: [
          {
            id: 'bm_r2_nwall',
            x: 0, z: -7.1, w: 4.4, h: 2.5, d: 1.4,
            requiredSkillLevel: 2,
            requiredHint: '💥 鉄岩の壁！『真・突進タックル(Lv.2)』で粉砕せよ！',
          },
        ],
        solidWalls: [
          { minX: -11, maxX: -2.1, minZ: -7.8, maxZ: -6.4 },
          { minX: 2.1, maxX: 11, minZ: -7.8, maxZ: -6.4 },
        ],
        hintSigns: [{ x: 4.4, z: -4.8, text: '💥真タックルで鉄岩粉砕' }],
      },
      {
        index: 3,
        name: '双岩とオオカマキリの間',
        gridX: 0, gridY: 3,
        hint: '中ボス『オオカマキリ』を倒せ！（真タックルでガード粉砕）',
        banner: '⚔️ 中ボス『オオカマキリ』！💥真タックルの衝撃波で叩け！',
        doors: { S: { to: 2 }, N: { to: 4, lockedBy: 'midboss' } },
        rollingBoulders: [
          { id: 'bm3_rb1', x: -6.5, z: 3.0, minX: -8.5, maxX: 8.5, dirX: 1, speed: 5.5 },
          { id: 'bm3_rb2', x: 6.5, z: -3.2, minX: -8.5, maxX: 8.5, dirX: -1, speed: 5.8 },
        ],
        crackedWalls: [
          {
            id: 'bm_r3_side',
            x: 7.4, z: -0.2, w: 2.2, h: 2.3, d: 2.2,
            requiredSkillLevel: 2,
            requiredHint: '💥 真タックルで壊せる隠し鉄岩！',
            bonusBug: 'rainbowBeetle',
          },
        ],
        midBosses: [{ kind: 'giantMantis', x: 0, z: -0.2 }],
      },
      {
        index: 4,
        name: '竹林屋敷の祠',
        gridX: 0, gridY: 4,
        hint: '祠で回復＆セーブ！北はオオスズメバチ女王の間',
        doors: { S: { to: 3 }, N: { to: 5 } },
        saveShrine: { id: 'shrine_w2_d1', label: '竹林屋敷の祠', x: 0, z: 0 },
        enemies: [
          { kind: 'bambooBeetle', x: -5.5, z: -2.0 },
          { kind: 'riverShrimp', x: 5.5, z: -2.0 },
        ],
      },
      {
        index: 5,
        name: 'スズメバチ女王の巣',
        gridX: 0, gridY: 5,
        hint: '鉄針の殻を『💥真・突進タックル(Lv.2)』で粉砕せよ！',
        banner: '👑 ボス・オオスズメバチ女王！鉄針の殻は💥真タックルで砕け！',
        doors: { S: { to: 4, lockedBy: 'boss' } },
        bosses: [{ kind: 'bossHornetQueen', x: 0, z: -2.0 }],
      },
    ],
  },

  // ============================================================
  // ⑥ 滝裏の水洞窟（霧の渓流・真技：真・舌フック Lv.2）
  // ============================================================
  waterfallCave: {
    id: 'waterfallCave',
    world: 'world2',
    name: '⑥ 滝裏の水洞窟',
    subtitle: '消える記憶スイッチと大渓谷！真・舌フックを手に入れろ',
    badgeColor: '#0ea5e9',
    crestId: 'crest_stream',
    skillId: 'tongueHook',
    skillLevel: 2,
    recLv: 22,
    floorA: 0x0c4a6e,
    floorB: 0x075985,
    wallHex: 0x1e293b,
    skyColor: 0x082f49,
    fogColor: 0x0c4a6e,
    sunColor: 0xe0f2fe,
    sunIntensity: 1.06,
    rooms: [
      {
        index: 0,
        name: '記憶の苔の間',
        gridX: 0, gridY: 0,
        hint: '消える前に番号を覚えて 1→2→3→4 の順で踏もう！',
        banner: '⑥ 滝裏の水洞窟 — 数字が消える前に記憶して踏め！',
        exitPortal: { x: 0, z: 7.8 },
        doors: { N: { to: 1, lockedBy: 'puzzle' } },
        memoryFade: true,
        resetPad: { x: -7.8, z: 5.5 },
        mossSwitches: [
          { order: 1, x: -5.6, z: 1.6 },
          { order: 2, x: 5.6, z: -3.2 },
          { order: 3, x: -5.6, z: -3.2 },
          { order: 4, x: 5.6, z: 1.6 },
        ],
        hidingSpots: [{ type: 'rockCrevice', x: 0, z: -1.5, radius: 1.55 }],
        enemies: [{ kind: 'riverCrab', x: 0, z: -4.8 }],
        hintSigns: [{ x: 4.5, z: 5.2, text: 'やり直し床で再表示!' }],
      },
      {
        index: 1,
        name: '二段渓流の橋',
        gridX: 0, gridY: 1,
        hint: '2段の『舌フック』で川を越え、記憶スイッチを押そう',
        doors: { S: { to: 0 }, N: { to: 2, lockedBy: 'puzzle' } },
        memoryFade: true,
        resetPad: { x: -7.5, z: 5.5 },
        chasms: [
          { id: 'ch_wf1_s', minX: -11, maxX: 11, minZ: 1.4, maxZ: 3.8, kind: 'lava' },
          { id: 'ch_wf1_n', minX: -11, maxX: 11, minZ: -3.8, maxZ: -1.4, kind: 'lava' },
        ],
        grapplePosts: [
          { x: 0, z: 4.9, landX: 0, landZ: 5.8 },
          { x: 0, z: 0, landX: 0, landZ: 0 },
          { x: 0, z: -4.9, landX: 0, landZ: -5.8 },
        ],
        mossSwitches: [
          { order: 1, x: -6.2, z: -5.6 },
          { order: 2, x: 6.2, z: -5.6 },
          { order: 3, x: -3.2, z: -7.0 },
        ],
        enemies: [
          { kind: 'hornetScout', x: -5.5, z: 0 },
          { kind: 'hornetScout', x: 5.5, z: 0 },
        ],
        hintSigns: [{ x: 4.6, z: 5.0, text: '2回フックで北岸へ!' }],
      },
      {
        index: 2,
        name: '真舌フックの祭壇',
        gridX: 0, gridY: 2,
        hint: '祭壇で『👅真・舌フック(Lv.2)』に覚醒し、広い谷を越えろ！',
        banner: '🗿 覚醒祭壇！『👅真・舌フック(Lv.2)』を手に入れよう！',
        doors: { S: { to: 1 }, N: { to: 3 } },
        skillAltar: { skillId: 'tongueHook', level: 2, x: 0, z: 4.5 },
        chasms: [{ id: 'ch_wf2', minX: -11, maxX: 11, minZ: -3.5, maxZ: 2.5, kind: 'lava' }],
        grapplePosts: [
          { x: -4.5, z: 3.5, landX: -4.5, landZ: 4.6, requiresLv2: true },
          { x: 4.5, z: -4.5, landX: 4.5, landZ: -5.5, requiresLv2: true },
        ],
        hintSigns: [{ x: 4.5, z: 4.4, text: '金の柱はLv.2真舌フック!' }],
      },
      {
        index: 3,
        name: '大蟹の渦潮',
        gridX: 0, gridY: 3,
        hint: '中ボス『巨大サワガニ』を倒せ！北の鉄岩は⑤の真タックル！',
        banner: '⚔️ 中ボス『巨大サワガニ』！鉄甲羅は⑤の💥真タックルで砕け！',
        doors: { S: { to: 2 }, N: { to: 4, lockedBy: 'midboss' } },
        chasms: [{ id: 'ch_wf3', minX: -7.2, maxX: -3.8, minZ: -4.5, maxZ: 2.5, kind: 'lava' }],
        grapplePosts: [
          { x: -2.7, z: -1.0, landX: -1.9, landZ: -1.0 },
          { x: -8.3, z: -1.0, landX: -9.2, landZ: -1.0 },
        ],
        remoteLevers: [{ id: 'lv_wf3', x: -9.4, z: -3.2 }],
        crackedWalls: [
          {
            id: 'wf_r3_nwall',
            x: 0, z: -7.1, w: 4.4, h: 2.5, d: 1.4,
            requiredSkillLevel: 2,
            requiredHint: '💥 鉄岩の壁！⑤竹林の『真・突進タックル(Lv.2)』が必要！',
          },
        ],
        solidWalls: [
          { minX: -11, maxX: -2.1, minZ: -7.8, maxZ: -6.4 },
          { minX: 2.1, maxX: 11, minZ: -7.8, maxZ: -6.4 },
        ],
        midBosses: [{ kind: 'giantRiverCrab', x: 3.0, z: -1.8 }],
        hintSigns: [{ x: 4.8, z: -5.4, text: '要:⑤の💥真タックル' }],
      },
      {
        index: 4,
        name: '水洞窟の祠',
        gridX: 0, gridY: 4,
        hint: '祠で回復＆セーブ！北は大ヒキガエルの滝壺',
        doors: { S: { to: 3 }, N: { to: 5 } },
        saveShrine: { id: 'shrine_w2_d2', label: '水洞窟の祠', x: 0, z: 0 },
        enemies: [
          { kind: 'riverShrimp', x: -5.2, z: -2.0 },
          { kind: 'riverShrimp', x: 5.2, z: -2.0 },
        ],
      },
      {
        index: 5,
        name: '大ヒキガエルの滝壺',
        gridX: 0, gridY: 5,
        hint: '高い岩へ逃げたら『👅真・舌フック(Lv.2)』で引きずり下ろせ！',
        banner: '🐸 ボス・大ヒキガエル！高所へ跳んだら👅真・舌フック！',
        doors: { S: { to: 4, lockedBy: 'boss' } },
        grapplePosts: [
          { x: -6.8, z: 0, landX: -5.2, landZ: 0, requiresLv2: true },
          { x: 6.8, z: 0, landX: 5.2, landZ: 0, requiresLv2: true },
        ],
        bosses: [{ kind: 'bossGiantToad', x: 0, z: -2.2 }],
      },
    ],
  },

  // ============================================================
  // ⑦ 雷光の神殿（雷鳴の岩山・真技：真・太陽ビーム Lv.2）
  // ============================================================
  thunderTemple: {
    id: 'thunderTemple',
    world: 'world2',
    name: '⑦ 雷光の神殿',
    subtitle: '4つの鏡で2つの水晶を灯せ！落雷と大氷壁の神殿',
    badgeColor: '#eab308',
    crestId: 'crest_thunder',
    skillId: 'sunBeam',
    skillLevel: 2,
    recLv: 26,
    floorA: 0x334155,
    floorB: 0x1e293b,
    wallHex: 0x0f172a,
    skyColor: 0x1e293b,
    fogColor: 0x334155,
    sunColor: 0xfef08a,
    sunIntensity: 1.18,
    rooms: [
      {
        index: 0,
        name: '四鏡の雷廊',
        gridX: 0, gridY: 0,
        hint: '4つの鏡を攻撃で回し、1本の光で2つの水晶を同時に灯せ！',
        banner: '⑦ 雷光の神殿 — 落雷を避けつつ鏡を回して2水晶を灯せ！',
        exitPortal: { x: 0, z: 7.8 },
        doors: { N: { to: 1, lockedBy: 'puzzle' } },
        lightEmitters: [{ x: -9, z: 5, dir: 'E' }],
        mirrors: [
          { id: 'tm0_1', x: -2, z: 5, dir: 'backslash' },   // 正解: slash -> N
          { id: 'tm0_2', x: -2, z: -5, dir: 'backslash' },  // 正解: slash -> E (tc0_1通過)
          { id: 'tm0_3', x: 7, z: -5, dir: 'slash' },       // 正解: backslash -> S
          { id: 'tm0_4', x: 7, z: 2, dir: 'backslash' },    // 正解: slash -> W (tc0_2到達)
        ],
        sunCrystals: [
          { id: 'tc0_1', x: 2, z: -5 },
          { id: 'tc0_2', x: 2, z: 2 },
        ],
        roomLightning: { interval: 4.8, radius: 2.2, damage: 95 },
        enemies: [{ kind: 'viperScout', x: 4.2, z: -1.5 }],
        hintSigns: [{ x: -6.0, z: 6.4, text: '1本の光で2水晶へ!' }],
      },
      {
        index: 1,
        name: '雷溝の鏡室',
        gridX: 0, gridY: 1,
        hint: '⑥の『真・舌フック(Lv.2)』で谷を渡り、3鏡で2水晶を灯せ！',
        banner: '広い雷の谷！渡るには⑥の『👅真・舌フック(Lv.2)』が必要！',
        doors: { S: { to: 0 }, N: { to: 2, lockedBy: 'puzzle' } },
        chasms: [{ id: 'ch_tt1', minX: -11, maxX: 11, minZ: -2.6, maxZ: 2.6, kind: 'lava' }],
        grapplePosts: [
          { x: -4.5, z: 3.7, landX: -4.5, landZ: 4.8, requiresLv2: true },
          { x: 4.5, z: -3.7, landX: 4.5, landZ: -4.8, requiresLv2: true },
        ],
        lightEmitters: [{ x: -9, z: -4.5, dir: 'E' }],
        mirrors: [
          { id: 'tm1_1', x: -4, z: -4.5, dir: 'backslash' }, // 正解: slash -> N
          { id: 'tm1_2', x: -4, z: -7.2, dir: 'backslash' }, // 正解: slash -> E (tc1_1通過)
          { id: 'tm1_3', x: 7, z: -7.2, dir: 'slash' },      // 正解: backslash -> S (tc1_2到達)
        ],
        sunCrystals: [
          { id: 'tc1_1', x: 3.0, z: -7.2 },
          { id: 'tc1_2', x: 7, z: -4.5 },
        ],
        roomLightning: { interval: 5.0, radius: 2.2, damage: 100 },
        enemies: [
          { kind: 'viperScout', x: -6.0, z: 4.5 },
          { kind: 'viperScout', x: 5.5, z: 4.5 },
        ],
        hintSigns: [{ x: 4.8, z: 3.6, text: '要:⑥の真舌フック' }],
      },
      {
        index: 2,
        name: '極光の祭壇',
        gridX: 0, gridY: 2,
        hint: '祭壇で『☀️真・太陽ビーム(Lv.2)』に覚醒し、呪い水晶と大氷壁を貫け！',
        banner: '🗿 覚醒祭壇！『☀️真・太陽ビーム(Lv.2)』を手に入れよう！',
        doors: { S: { to: 1 }, N: { to: 3 } },
        skillAltar: { skillId: 'sunBeam', level: 2, x: 0, z: 2.2 },
        sunTiles: [{ x: 0, z: -0.6 }],
        sunCrystals: [
          { id: 'tc2_cursed', x: 0, z: -3.6, cursed: true, requiredSkillLevel: 2 },
        ],
        icePillars: [
          {
            id: 'bice_t2_n',
            x: 0, z: -6.9, w: 4.4, d: 1.5,
            requiredSkillLevel: 2,
            requiredHint: '❄️ 大氷壁！『☀️真・太陽ビーム(Lv.2)』で貫け！',
          },
        ],
        solidWalls: [
          { minX: -11, maxX: -2.1, minZ: -7.8, maxZ: -6.2 },
          { minX: 2.1, maxX: 11, minZ: -7.8, maxZ: -6.2 },
        ],
        hintSigns: [{ x: 4.4, z: -4.2, text: '☀️真ビームで一括貫通!' }],
      },
      {
        index: 3,
        name: 'マムシ大将の間',
        gridX: 0, gridY: 3,
        hint: '中ボスを倒し、真ビーム＆真タックルで北の道を開け！',
        banner: '⚔️ 中ボス『マムシの大将』！北には真タックル＆真ビームが必要',
        doors: { S: { to: 2 }, N: { to: 4, lockedBy: 'midboss' } },
        sunTiles: [{ x: -6.5, z: 3.0 }],
        sunCrystals: [
          { id: 'tc3_c1', x: -6.5, z: -2.5, cursed: true, requiredSkillLevel: 2 },
          { id: 'tc3_c2', x: 6.5, z: -2.5, cursed: true, requiredSkillLevel: 2 },
        ],
        icePillars: [
          {
            id: 'bice_t3_n',
            x: 0, z: -5.4, w: 4.4, d: 1.3,
            requiredSkillLevel: 2,
            requiredHint: '❄️ 大氷壁！『☀️真・太陽ビーム(Lv.2)』が必要！',
          },
        ],
        crackedWalls: [
          {
            id: 'tt_r3_nwall',
            x: 0, z: -7.1, w: 4.4, h: 2.5, d: 1.4,
            requiredSkillLevel: 2,
            requiredHint: '💥 鉄岩の壁！⑤竹林の『真・突進タックル(Lv.2)』が必要！',
          },
        ],
        solidWalls: [
          { minX: -11, maxX: -2.1, minZ: -7.8, maxZ: -6.4 },
          { minX: 2.1, maxX: 11, minZ: -7.8, maxZ: -6.4 },
        ],
        roomLightning: { interval: 5.2, radius: 2.2, damage: 105 },
        midBosses: [{ kind: 'viperCaptain', x: 1.2, z: -1.0 }],
        hintSigns: [{ x: 5.0, z: 3.5, text: '要:⑤真タックル+☀️真ビーム' }],
      },
      {
        index: 4,
        name: '雷光神殿の祠',
        gridX: 0, gridY: 4,
        hint: '祠で回復＆セーブ！北は黄金ヤマカガシの祭殿',
        doors: { S: { to: 3 }, N: { to: 5 } },
        saveShrine: { id: 'shrine_w2_d3', label: '雷光神殿の祠', x: 0, z: 0 },
        sunTiles: [{ x: -4.5, z: 2.5 }],
        enemies: [{ kind: 'thunderCicada', x: 5.2, z: -2.0 }],
      },
      {
        index: 5,
        name: '黄金大蛇の雷殿',
        gridX: 0, gridY: 5,
        hint: '雷の障壁は『☀️真・太陽ビーム(Lv.2)』で焼き切れ！',
        banner: '🐉 ボス・黄金ヤマカガシ！雷障壁は☀️真・太陽ビームで砕け！',
        doors: { S: { to: 4, lockedBy: 'boss' } },
        sunTiles: [
          { x: -6.5, z: 3.5 },
          { x: 6.5, z: 3.5 },
        ],
        roomLightning: { interval: 5.5, radius: 2.2, damage: 110 },
        bosses: [{ kind: 'bossGoldenSnake', x: 0, z: -2.2 }],
      },
    ],
  },

  // ============================================================
  // ⑧ 風の尖塔（大トンビの断崖・真技：真・脱皮ステルス Lv.2）
  // ============================================================
  windSpire: {
    id: 'windSpire',
    world: 'world2',
    name: '⑧ 風の尖塔',
    subtitle: '突風・回転レーザー・全4つの真技が試される最終迷宮！',
    badgeColor: '#f97316',
    crestId: 'crest_wind',
    skillId: 'moltStealth',
    skillLevel: 2,
    recLv: 30,
    floorA: 0x7c2d12,
    floorB: 0x451a03,
    wallHex: 0x1c1917,
    skyColor: 0x2a0f08,
    fogColor: 0x451a03,
    sunColor: 0xfdba74,
    sunIntensity: 1.08,
    rooms: [
      {
        index: 0,
        name: '強風の見張り室',
        gridX: 0, gridY: 0,
        hint: '横風と見張りを避け、制限時間内に2つのスイッチを踏め！',
        banner: '⑧ 風の尖塔 — 強風ゾーンと見張り光を抜けて北へ！',
        exitPortal: { x: 0, z: 7.8 },
        doors: { N: { to: 1, lockedBy: 'puzzle' } },
        watchers: [
          { x: -4.8, z: 1.8, range: 5.8, angle: 0.65, baseYaw: -Math.PI / 2, sweepAmp: 0.85, sweepSpeed: 1.3 },
          { x: 4.8, z: -3.2, range: 5.8, angle: 0.65, baseYaw: Math.PI / 2, sweepAmp: 0.85, sweepSpeed: 1.4 },
        ],
        windZones: [
          { minX: -11, maxX: 11, minZ: -1.5, maxZ: 1.5, forceX: 4.2, forceZ: 0 },
        ],
        hidingSpots: [
          { type: 'rockCrevice', x: -6.8, z: 4.0, radius: 1.55 },
          { type: 'rockCrevice', x: 6.8, z: 2.8, radius: 1.55 },
          { type: 'rockCrevice', x: -5.8, z: -4.2, radius: 1.55 },
        ],
        floorSwitches: [
          { id: 'ws0_fs1', x: -5.5, z: -5.8, timer: 12.0 },
          { id: 'ws0_fs2', x: 5.5, z: -5.8, timer: 12.0 },
        ],
        hintSigns: [{ x: 4.5, z: 5.2, text: '風と光をかわせ!' }],
      },
      {
        index: 1,
        name: '呪光と烈風の回廊',
        gridX: 0, gridY: 1,
        hint: '⑥の真・舌フックで渡り、⑦の真・太陽ビームで2つの呪い水晶を浄化！',
        banner: '要：⑥『👅真・舌フック』＆ ⑦『☀️真・太陽ビーム』',
        doors: { S: { to: 0 }, N: { to: 2, lockedBy: 'puzzle' } },
        chasms: [{ id: 'ch_ws1', minX: -11, maxX: 11, minZ: -1.4, maxZ: 3.2, kind: 'pit' }],
        grapplePosts: [
          { x: -5.0, z: 4.3, landX: -5.0, landZ: 5.4, requiresLv2: true },
          { x: 5.0, z: -2.5, landX: 5.0, landZ: -3.6, requiresLv2: true },
        ],
        sunTiles: [{ x: 0, z: -4.8 }],
        sunCrystals: [
          { id: 'wc1_1', x: -6.5, z: -5.2, cursed: true, requiredSkillLevel: 2 },
          { id: 'wc1_2', x: 6.5, z: -5.2, cursed: true, requiredSkillLevel: 2 },
        ],
        watchers: [
          { x: 0, z: -6.8, range: 5.2, angle: 0.65, baseYaw: 0, sweepAmp: 1.0, sweepSpeed: 1.3 },
        ],
        hidingSpots: [
          { type: 'rockCrevice', x: -4.0, z: -3.0, radius: 1.55 },
          { type: 'rockCrevice', x: 5.2, z: 4.4, radius: 1.55 },
        ],
        hintSigns: [{ x: -5.5, z: 6.4, text: '要:真舌フック+真ビーム' }],
      },
      {
        index: 2,
        name: '真脱皮の祭壇',
        gridX: 0, gridY: 2,
        hint: '『🌑真・脱皮ステルス(Lv.2)』で暴風・回転レーザー・強化柵を突破せよ！',
        banner: '🗿 最後の覚醒祭壇！『🌑真・脱皮ステルス(Lv.2)』を掴め！',
        doors: { S: { to: 1 }, N: { to: 3 } },
        skillAltar: { skillId: 'moltStealth', level: 2, x: 0, z: 4.2 },
        windZones: [
          { minX: -11, maxX: 11, minZ: -3.8, maxZ: 1.0, forceX: 0, forceZ: 11.5, requiresLv2Stealth: true },
        ],
        rotatingLasers: [
          { id: 'rl_ws2', x: 0, z: -1.5, length: 3.8, speed: 1.25, startAngle: 0, damage: 75 },
        ],
        lightBarriers: [
          {
            id: 'lb_w2_n',
            x: 0, z: -4.1, w: 22, d: 0.55,
            requiredSkillLevel: 2,
            requiredHint: '⚡ 強化レーザー柵！『🌑真・脱皮ステルス(Lv.2)』ですり抜けろ！',
          },
        ],
        hintSigns: [{ x: 4.8, z: 4.0, text: '🌑真脱皮で全部無効!' }],
      },
      {
        index: 3,
        name: '四真技の試練・ハヤブサの間',
        gridX: 0, gridY: 3,
        hint: '真技4つすべてを使い、ハヤブサ兄弟をたおそう！',
        banner: '⚔️ 中ボス・ハヤブサ兄弟×2！全4つの真技で突破せよ！',
        doors: { S: { to: 2 }, N: { to: 4, lockedBy: 'midboss' } },
        chasms: [{ id: 'ch_ws3', minX: -11, maxX: 11, minZ: 1.8, maxZ: 4.6, kind: 'pit' }],
        grapplePosts: [
          { x: -3.5, z: 5.6, landX: -3.5, landZ: 6.5, requiresLv2: true },
          { x: -3.5, z: 0.7, landX: -3.5, landZ: -0.3, requiresLv2: true },
        ],
        rotatingLasers: [
          { id: 'rl_ws3', x: 0, z: -1.8, length: 3.6, speed: 1.35, startAngle: 0.6, damage: 80 },
        ],
        lightBarriers: [
          {
            id: 'lb_w3_mid',
            x: 0, z: -4.2, w: 22, d: 0.5,
            requiredSkillLevel: 2,
            requiredHint: '⚡ 強化レーザー柵！『🌑真・脱皮ステルス(Lv.2)』ですり抜けろ！',
          },
        ],
        icePillars: [
          {
            id: 'bice_w3_n',
            x: 0, z: -5.6, w: 4.4, d: 1.2,
            requiredSkillLevel: 2,
            requiredHint: '❄️ 大氷壁！⑦『☀️真・太陽ビーム(Lv.2)』が必要！',
          },
        ],
        crackedWalls: [
          {
            id: 'ws_r3_nwall',
            x: 0, z: -7.1, w: 4.4, h: 2.5, d: 1.3,
            requiredSkillLevel: 2,
            requiredHint: '💥 鉄岩の壁！⑤『真・突進タックル(Lv.2)』が必要！',
          },
        ],
        solidWalls: [
          { minX: -11, maxX: -2.1, minZ: -7.8, maxZ: -6.4 },
          { minX: 2.1, maxX: 11, minZ: -7.8, maxZ: -6.4 },
        ],
        sunTiles: [{ x: 6.5, z: -1.5 }],
        sunCrystals: [{ id: 'wc3_1', x: -7.2, z: -2.2, cursed: true, requiredSkillLevel: 2 }],
        midBosses: [
          { kind: 'falconTwin', x: -3.0, z: -2.2 },
          { kind: 'falconTwin', x: 3.0, z: -2.2 },
        ],
        hintSigns: [{ x: 5.5, z: 5.8, text: '4つの真技すべてがカギ!' }],
      },
      {
        index: 4,
        name: '風の尖塔の祠',
        gridX: 0, gridY: 4,
        hint: '祠で回復＆セーブ！最上階にイヌワシ将軍が待つ',
        doors: { S: { to: 3 }, N: { to: 5 } },
        saveShrine: { id: 'shrine_w2_d4', label: '風の尖塔の祠', x: 0, z: 0 },
        sunTiles: [{ x: -4.5, z: 2.0 }],
        enemies: [{ kind: 'rainbowBeetle', x: 5.2, z: -2.0 }],
      },
      {
        index: 5,
        name: 'イヌワシ将軍の展望台',
        gridX: 0, gridY: 5,
        hint: '真・舌フック＆真・脱皮ステルスで嵐の将軍を撃破せよ！',
        banner: '🦅 ボス・イヌワシ将軍！嵐をすり抜けて風の紋章を奪え！',
        doors: { S: { to: 4, lockedBy: 'boss' } },
        sunTiles: [{ x: 0, z: 4.5 }],
        grapplePosts: [
          { x: -6.8, z: 0, landX: -5.0, landZ: 0, requiresLv2: true },
          { x: 6.8, z: 0, landX: 5.0, landZ: 0, requiresLv2: true },
        ],
        bosses: [{ kind: 'bossEagleGeneral', x: 0, z: -2.0 }],
      },
    ],
  },
};
