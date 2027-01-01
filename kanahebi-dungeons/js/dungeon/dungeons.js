// 全16ダンジョン × 6部屋のデータ統合モジュール（W1 + W2 + W3 + W4⑬〜⑯）
// すべてのダンジョンは最初から自由に入場可能（必要なスペシャル技がなければヒントを表示）
import { WORLD2_DUNGEONS, WORLD2_DUNGEON_ORDER } from './world2Dungeons.js';
import { WORLD3_DUNGEONS, WORLD3_DUNGEON_ORDER } from './world3Dungeons.js';
import { WORLD4_DUNGEONS, WORLD4_DUNGEON_ORDER } from './world4Dungeons.js';

export const WORLD1_DUNGEON_ORDER = ['antLabyrinth', 'rottingCavern', 'lavaCavern', 'crowTower'];
export { WORLD2_DUNGEON_ORDER, WORLD3_DUNGEON_ORDER, WORLD4_DUNGEON_ORDER };
export const DUNGEON_ORDER = [...WORLD1_DUNGEON_ORDER, ...WORLD2_DUNGEON_ORDER, ...WORLD3_DUNGEON_ORDER, ...WORLD4_DUNGEON_ORDER];

export const WORLD1_DUNGEONS = {
  // ============================================================
  // ① アリの地下迷宮（はじまりの草むら・技：突進タックル）
  // ============================================================
  antLabyrinth: {
    id: 'antLabyrinth',
    world: 'world1',
    name: '① アリの地下迷宮',
    subtitle: '小石を押して道を開き、土壁を砕く技を手に入れよう',
    badgeColor: '#22c55e',
    crestId: 'crest_meadow',
    skillId: 'tackle',
    recLv: 3,
    floorA: 0x92400e,
    floorB: 0x78350f,
    wallHex: 0x573b26,
    skyColor: 0x2b1d12,
    fogColor: 0x3b2616,
    sunColor: 0xffedd5,
    sunIntensity: 1.08,
    rooms: [
      {
        index: 0,
        name: '入口の広間',
        gridX: 0, gridY: 0,
        hint: 'ブロックを押して光る床に乗せよう',
        banner: '① アリの地下迷宮 — 小石ブロックをスイッチへ押そう！',
        exitPortal: { x: 0, z: 7.8 },
        doors: { N: { to: 1, lockedBy: 'puzzle' } },
        pushBlocks: [{ id: 'b0', x: -3.0, z: 1.5 }],
        pressurePlates: [{ id: 'p0', x: 3.0, z: 1.5 }],
        resetPad: { x: -7.2, z: 5.5 },
        enemies: [{ kind: 'ant', x: 4.5, z: -3.5 }],
        hintSigns: [{ x: 0, z: 3.8, text: '押してスイッチへ!' }],
      },
      {
        index: 1,
        name: '小石の回廊',
        gridX: 0, gridY: 1,
        hint: '2つのブロックをスイッチへ（草むらで隠れられる）',
        doors: { S: { to: 0 }, N: { to: 2, lockedBy: 'puzzle' } },
        pushBlocks: [
          { id: 'b1', x: -4.2, z: 2.0 },
          { id: 'b2', x: 4.2, z: 2.0 },
        ],
        pressurePlates: [
          { id: 'p1', x: -4.2, z: -3.5 },
          { id: 'p2', x: 4.2, z: -3.5 },
        ],
        resetPad: { x: -7.8, z: 6.0 },
        hidingSpots: [{ type: 'tallGrass', x: 0, z: 1.5, radius: 1.65 }],
        enemies: [
          { kind: 'soldierAnt', x: -3.0, z: -1.0 },
          { kind: 'soldierAnt', x: 3.0, z: -1.0 },
        ],
      },
      {
        index: 2,
        name: '突進の祭壇',
        gridX: 0, gridY: 2,
        hint: '祭壇で『💥突進タックル』を覚え、北の土壁を壊そう',
        banner: '🗿 祭壇がある！近づいてスペシャル技を手に入れよう！',
        doors: { S: { to: 1 }, N: { to: 3 } },
        skillAltar: { skillId: 'tackle', x: 0, z: 1.5 },
        crackedWalls: [
          { id: 'ant_r2_nwall', x: 0, z: -7.1, w: 4.4, h: 2.4, d: 1.4, requiredHint: '💥 突進タックルで土壁を壊そう！' },
        ],
        solidWalls: [
          { minX: -11, maxX: -2.1, minZ: -7.8, maxZ: -6.4 },
          { minX: 2.1, maxX: 11, minZ: -7.8, maxZ: -6.4 },
        ],
        hintSigns: [{ x: 4.2, z: -4.8, text: '💥タックル(F)で壁破壊' }],
      },
      {
        index: 3,
        name: '転石と隊長の部屋',
        gridX: 0, gridY: 3,
        hint: '中ボス『兵隊アリ隊長』をたおせ！（タックルでガード破壊）',
        banner: '⚔️ 中ボス『兵隊アリ隊長』！💥タックルで正面ガードを崩せ！',
        doors: { S: { to: 2 }, N: { to: 4, lockedBy: 'midboss' } },
        rollingBoulders: [
          { id: 'rb1', x: -6.5, z: 2.5, minX: -8.5, maxX: 8.5, dirX: 1, speed: 4.2 },
        ],
        crackedWalls: [
          { id: 'ant_r3_side', x: 7.4, z: -3.8, w: 2.2, h: 2.2, d: 2.2, requiredHint: '💥 タックルで壊せる隠し岩！', bonusBug: 'goldenBeetle' },
        ],
        midBosses: [{ kind: 'antCaptain', x: 0, z: -1.8 }],
      },
      {
        index: 4,
        name: '地下の祠',
        gridX: 0, gridY: 4,
        hint: '祠で回復＆セーブ！準備できたら北の女王アリへ',
        doors: { S: { to: 3 }, N: { to: 5 } },
        saveShrine: { id: 'shrine_d1', label: 'アリの迷宮の祠', x: 0, z: 0 },
        enemies: [
          { kind: 'pillbug', x: -5.5, z: -2.0 },
          { kind: 'grasshopper', x: 5.5, z: -2.0 },
        ],
      },
      {
        index: 5,
        name: '女王アリの玉座',
        gridX: 0, gridY: 5,
        hint: '硬い甲殻は通常攻撃無効！『💥タックル』か岩をぶつけて砕け！',
        banner: '👑 ボス・女王アリ！硬い甲殻は『💥タックル』か岩をぶつけて砕け！',
        doors: { S: { to: 4, lockedBy: 'boss' } },
        rollingBoulders: [
          { id: 'qa_rb', x: -6.5, z: 0.6, minX: -8.5, maxX: 8.5, dirX: 1, speed: 4.6 },
        ],
        bosses: [{ kind: 'bossQueenAnt', x: 0, z: -2.0 }],
      },
    ],
  },

  // ============================================================
  // ② 朽ち木の洞窟（切り株の森・技：舌フック）
  // ============================================================
  rottingCavern: {
    id: 'rottingCavern',
    name: '② 朽ち木の洞窟',
    subtitle: '光る苔の謎と深い穴。舌フックを使いこなそう',
    badgeColor: '#84cc16',
    crestId: 'crest_woods',
    skillId: 'tongueHook',
    recLv: 7,
    floorA: 0x365314,
    floorB: 0x3f6212,
    wallHex: 0x451a03,
    skyColor: 0x132a13,
    fogColor: 0x1e3a1e,
    sunColor: 0xecfccb,
    sunIntensity: 1.05,
    rooms: [
      {
        index: 0,
        name: '光る苔の玄関',
        gridX: 0, gridY: 0,
        hint: '隠された順番を探して3つの苔スイッチをすべて光らせよう（ハズレは赤！）',
        banner: '② 朽ち木の洞窟 — 正しい順番を探して苔スイッチを踏め！',
        exitPortal: { x: 0, z: 7.8 },
        doors: { N: { to: 1, lockedBy: 'puzzle' } },
        mossSwitches: [
          { order: 1, x: -4.8, z: 1.5 },
          { order: 2, x: 0, z: -3.2 },
          { order: 3, x: 4.8, z: 1.5 },
        ],
        hidingSpots: [{ type: 'hollowLog', x: -6.8, z: -3.8, radius: 1.55 }],
        enemies: [{ kind: 'spider', x: 5.5, z: -4.0 }],
      },
      {
        index: 1,
        name: '苔むす迷い部屋',
        gridX: 0, gridY: 1,
        hint: '隠された順番を探して4つの苔スイッチをすべて光らせよう（ハズレは赤！）',
        doors: { S: { to: 0 }, N: { to: 2, lockedBy: 'puzzle' } },
        mossSwitches: [
          { order: 1, x: -6.5, z: -4.2 },
          { order: 2, x: 6.5, z: 2.2 },
          { order: 3, x: -6.5, z: 2.2 },
          { order: 4, x: 6.5, z: -4.2 },
        ],
        hidingSpots: [
          { type: 'hollowLog', x: 0, z: 2.8, radius: 1.55 },
          { type: 'tallGrass', x: 0, z: -3.2, radius: 1.65 },
        ],
        enemies: [
          { kind: 'spider', x: -3.2, z: -0.5 },
          { kind: 'spider', x: 3.2, z: -0.5 },
        ],
      },
      {
        index: 2,
        name: '舌フックの祭壇',
        gridX: 0, gridY: 2,
        hint: '祭壇で『👅舌フック』を覚え、北のフック柱へ飛ぼう',
        banner: '🗿 祭壇で『👅舌フック』を手に入れよう！',
        doors: { S: { to: 1 }, N: { to: 3 } },
        skillAltar: { skillId: 'tongueHook', x: 0, z: 4.0 },
        chasms: [{ id: 'ch_w2', minX: -11, maxX: 11, minZ: -1.5, maxZ: 1.5, kind: 'pit' }],
        grapplePosts: [
          { x: 0, z: 2.6, landX: 0, landZ: 3.6 },
          { x: 0, z: -2.6, landX: 0, landZ: -3.6 },
        ],
        hintSigns: [{ x: 4.0, z: 3.4, text: '👅舌フック(F)で対岸へ!' }],
      },
      {
        index: 3,
        name: '毒グモの裂け目',
        gridX: 0, gridY: 3,
        hint: 'レバーを舌フックで引き、北の土壁はタックルで壊せ！',
        banner: '⚔️ 中ボス『毒グモ』！北の土壁には①の『💥タックル』が必要',
        doors: { S: { to: 2 }, N: { to: 4, lockedBy: 'midboss' } },
        chasms: [{ id: 'ch_w3', minX: -7.2, maxX: -3.8, minZ: -4.5, maxZ: 2.5, kind: 'pit' }],
        grapplePosts: [
          { x: -2.7, z: -1.0, landX: -1.9, landZ: -1.0 },
          { x: -8.3, z: -1.0, landX: -9.2, landZ: -1.0 },
        ],
        remoteLevers: [{ id: 'lv_w3', x: -9.4, z: -3.2 }],
        crackedWalls: [
          { id: 'rot_r3_nwall', x: 0, z: -7.1, w: 4.4, h: 2.4, d: 1.4, requiredHint: '土壁！『💥突進タックル』が必要（草むらのダンジョン）' },
        ],
        solidWalls: [
          { minX: -11, maxX: -2.1, minZ: -7.8, maxZ: -6.4 },
          { minX: 2.1, maxX: 11, minZ: -7.8, maxZ: -6.4 },
        ],
        hintSigns: [{ x: 4.8, z: -5.4, text: '要:①の💥タックル' }],
        midBosses: [{ kind: 'venomSpider', x: 3.0, z: -1.8 }],
      },
      {
        index: 4,
        name: '朽ち木の祠',
        gridX: 0, gridY: 4,
        hint: '祠で回復＆セーブ！北は大ジョロウグモの巣',
        doors: { S: { to: 3 }, N: { to: 5 } },
        saveShrine: { id: 'shrine_d2', label: '朽ち木の洞窟の祠', x: 0, z: 0 },
        enemies: [
          { kind: 'grasshopper', x: -5.0, z: -2.0 },
          { kind: 'pillbug', x: 5.0, z: -2.0 },
        ],
      },
      {
        index: 5,
        name: '大クモの巣窟',
        gridX: 0, gridY: 5,
        hint: 'ボスが高所へ上がったら『👅舌フック』で引きずり下ろせ！',
        banner: '🕸️ ボス・大ジョロウグモ！上に逃げたら『👅舌フック』！',
        doors: { S: { to: 4, lockedBy: 'boss' } },
        grapplePosts: [
          { x: -6.8, z: 0, landX: -5.2, landZ: 0 },
          { x: 6.8, z: 0, landX: 5.2, landZ: 0 },
        ],
        bosses: [{ kind: 'bossGreatSpider', x: 0, z: -2.2 }],
      },
    ],
  },

  // ============================================================
  // ③ 日だまりの溶岩窟（日向ぼっこ岩場・技：太陽ビーム）
  // ============================================================
  lavaCavern: {
    id: 'lavaCavern',
    name: '③ 日だまりの溶岩窟',
    subtitle: '鏡で日光を導き、太陽ビームで氷と闇を貫け！',
    badgeColor: '#f97316',
    crestId: 'crest_sun',
    skillId: 'sunBeam',
    recLv: 11,
    floorA: 0x7c2d12,
    floorB: 0x5c200b,
    wallHex: 0x3b1d1d,
    skyColor: 0x2a0f08,
    fogColor: 0x431407,
    sunColor: 0xffedd5,
    sunIntensity: 1.25,
    rooms: [
      {
        index: 0,
        name: '鏡の回廊',
        gridX: 0, gridY: 0,
        hint: '攻撃(Space)で鏡を回し、光を右上の水晶へ当てよう！',
        banner: '③ 日だまりの溶岩窟 — 鏡を攻撃して光線を水晶へ導け！',
        exitPortal: { x: 0, z: 7.8 },
        doors: { N: { to: 1, lockedBy: 'puzzle' } },
        lightEmitters: [{ x: -8, z: 4, dir: 'E' }],
        mirrors: [
          { id: 'lm0_1', x: 0, z: 4, dir: 'backslash' },   // 正解: 'slash'
          { id: 'lm0_2', x: 0, z: -4, dir: 'backslash' },  // 正解: 'slash'
        ],
        sunCrystals: [{ id: 'lc0_1', x: 8, z: -4 }],
        hintSigns: [{ x: -3.5, z: 6.2, text: '鏡を攻撃で回転!' }],
      },
      {
        index: 1,
        name: '溶岩の割れ目',
        gridX: 0, gridY: 1,
        hint: '『👅舌フック』で溶岩を越え、奥の鏡を回そう',
        banner: '溶岩の割れ目！越えるには②森の『👅舌フック』が必要！',
        doors: { S: { to: 0 }, N: { to: 2, lockedBy: 'puzzle' } },
        chasms: [{ id: 'ch_l1', minX: -11, maxX: 11, minZ: -1.5, maxZ: 1.5, kind: 'lava' }],
        grapplePosts: [
          { x: 0, z: 2.7, landX: 0, landZ: 3.8 },
          { x: 0, z: -2.7, landX: 0, landZ: -3.8 },
        ],
        lightEmitters: [{ x: -8, z: -3.2, dir: 'E' }],
        mirrors: [
          { id: 'lm1_1', x: -2, z: -3.2, dir: 'backslash' }, // 正解: 'slash' -> N
          { id: 'lm1_2', x: -2, z: -6.2, dir: 'backslash' }, // 正解: 'slash' -> E
        ],
        sunCrystals: [{ id: 'lc1_1', x: 8, z: -6.2 }],
        enemies: [
          { kind: 'centipede', x: -5.5, z: 4.5 },
          { kind: 'centipede', x: 5.5, z: 4.5 },
        ],
        hintSigns: [{ x: 4.6, z: 2.8, text: '要:②の👅舌フック' }],
      },
      {
        index: 2,
        name: '太陽の祭壇',
        gridX: 0, gridY: 2,
        hint: '祭壇で『☀️太陽ビーム』を覚え、北の氷柱を溶かそう',
        banner: '🗿 祭壇で『☀️太陽ビーム』を手に入れよう！',
        doors: { S: { to: 1 }, N: { to: 3 } },
        skillAltar: { skillId: 'sunBeam', x: 0, z: 1.8 },
        sunTiles: [{ x: 0, z: -1.5 }],
        icePillars: [
          { id: 'ice_l2_n', x: 0, z: -7.0, w: 4.4, d: 1.4, requiredHint: '❄️ 氷柱！『☀️太陽ビーム』で溶かそう' },
        ],
        solidWalls: [
          { minX: -11, maxX: -2.1, minZ: -7.7, maxZ: -6.3 },
          { minX: 2.1, maxX: 11, minZ: -7.7, maxZ: -6.3 },
        ],
        hintSigns: [{ x: 4.2, z: -4.2, text: '☀️ビーム(F)で氷溶解' }],
      },
      {
        index: 3,
        name: '灼熱ムカデの間',
        gridX: 0, gridY: 3,
        hint: '中ボスを倒し、タックル＆太陽ビームで北の道を開こう',
        banner: '⚔️ 中ボス『溶岩ムカデ』！北には💥タックル＆☀️太陽ビームが必要',
        doors: { S: { to: 2 }, N: { to: 4, lockedBy: 'midboss' } },
        sunTiles: [{ x: -6.5, z: 3.0 }],
        sunCrystals: [{ id: 'lc3_1', x: -7.5, z: -3.5 }],
        crackedWalls: [
          { id: 'lava_r3_nwall', x: 0, z: -7.0, w: 4.4, h: 2.4, d: 1.4, requiredHint: '土壁！『💥突進タックル』が必要（草むらのダンジョン）' },
        ],
        icePillars: [
          { id: 'ice_l3_n', x: 0, z: -5.4, w: 4.4, d: 1.3, requiredHint: '❄️ 氷柱！『☀️太陽ビーム』で溶かそう' },
          { id: 'ice_l3_side', x: 6.5, z: -3.5, w: 2.2, d: 1.8, requiredHint: '❄️ 『☀️太陽ビーム』で溶かせる氷' },
        ],
        solidWalls: [
          { minX: -11, maxX: -2.1, minZ: -7.7, maxZ: -6.3 },
          { minX: 2.1, maxX: 11, minZ: -7.7, maxZ: -6.3 },
        ],
        midBosses: [{ kind: 'lavaCentipede', x: 1.5, z: -1.2 }],
        hintSigns: [{ x: 5.0, z: 3.5, text: '要:①タックル+☀️ビーム' }],
      },
      {
        index: 4,
        name: '陽だまりの祠',
        gridX: 0, gridY: 4,
        hint: '祠で回復＆セーブ！北はアオダイショウの巣',
        doors: { S: { to: 3 }, N: { to: 5 } },
        saveShrine: { id: 'shrine_d3', label: '溶岩窟の祠', x: 0, z: 0 },
        sunTiles: [{ x: -4.5, z: 2.5 }],
        enemies: [{ kind: 'goldenBeetle', x: 5.2, z: -2.0 }],
      },
      {
        index: 5,
        name: '大蛇の溶岩殿',
        gridX: 0, gridY: 5,
        hint: '潜ったら『☀️太陽ビーム』で引きずり出してひるませろ！',
        banner: '🐍 ボス・アオダイショウ！潜った瞬間に『☀️太陽ビーム』！',
        doors: { S: { to: 4, lockedBy: 'boss' } },
        sunTiles: [
          { x: -6.5, z: 3.5 },
          { x: 6.5, z: 3.5 },
        ],
        bosses: [{ kind: 'bossBlueSnake', x: 0, z: -2.2 }],
      },
    ],
  },

  // ============================================================
  // ④ カラスの塔（カラスのなわばり・技：脱皮ステルス）
  // ============================================================
  crowTower: {
    id: 'crowTower',
    name: '④ カラスの塔',
    subtitle: '見張りの目をかいくぐり、全4技を駆使して頂上を目指せ！',
    badgeColor: '#a855f7',
    crestId: 'crest_crow',
    skillId: 'moltStealth',
    recLv: 14,
    floorA: 0x3b0764,
    floorB: 0x2e1065,
    wallHex: 0x1e1b4b,
    skyColor: 0x140b2e,
    fogColor: 0x2e1065,
    sunColor: 0xe9d5ff,
    sunIntensity: 1.0,
    rooms: [
      {
        index: 0,
        name: '見張りのエントランス',
        gridX: 0, gridY: 0,
        hint: '岩のすき間に隠れて見張りを避け、北の床スイッチを踏もう',
        banner: '④ カラスの塔 — 隠れ場所で見張りの光をかわして進め！',
        exitPortal: { x: 0, z: 7.8 },
        doors: { N: { to: 1, lockedBy: 'puzzle' } },
        watchers: [
          { x: -4.2, z: 1.0, range: 5.8, angle: 0.65, baseYaw: -Math.PI / 2, sweepAmp: 0.85, sweepSpeed: 1.15 },
          { x: 4.2, z: -3.2, range: 5.8, angle: 0.65, baseYaw: Math.PI / 2, sweepAmp: 0.85, sweepSpeed: 1.25 },
        ],
        hidingSpots: [
          { type: 'rockCrevice', x: -6.5, z: 4.0, radius: 1.55 },
          { type: 'rockCrevice', x: 6.5, z: 0.5, radius: 1.55 },
          { type: 'rockCrevice', x: -5.5, z: -4.5, radius: 1.55 },
        ],
        floorSwitches: [{ id: 'fs_c0', x: 0, z: -5.2 }],
        hintSigns: [{ x: 4.5, z: 5.0, text: '岩陰で隠れて北へ!' }],
      },
      {
        index: 1,
        name: '天空の回廊',
        gridX: 0, gridY: 1,
        hint: '『👅舌フック』で渡り、『☀️太陽ビーム』で水晶を光らせろ！',
        banner: '要：②森の『👅舌フック』＆ ③岩場の『☀️太陽ビーム』',
        doors: { S: { to: 0 }, N: { to: 2, lockedBy: 'puzzle' } },
        chasms: [{ id: 'ch_c1', minX: -11, maxX: 11, minZ: -1.5, maxZ: 1.5, kind: 'pit' }],
        grapplePosts: [
          { x: 0, z: 2.7, landX: 0, landZ: 3.8 },
          { x: 0, z: -2.7, landX: 0, landZ: -3.8 },
        ],
        sunTiles: [{ x: -5.5, z: -4.2 }],
        sunCrystals: [{ id: 'cc1_1', x: 6.8, z: -4.2 }],
        watchers: [
          { x: 0, z: -5.6, range: 5.5, angle: 0.62, baseYaw: Math.PI, sweepAmp: 1.0, sweepSpeed: 1.2 },
        ],
        hidingSpots: [
          { type: 'rockCrevice', x: -6.2, z: -2.8, radius: 1.55 },
          { type: 'rockCrevice', x: 5.0, z: 4.2, radius: 1.55 },
        ],
        hintSigns: [{ x: -5.0, z: 3.0, text: '要:👅舌フック+☀️ビーム' }],
      },
      {
        index: 2,
        name: '脱皮の祭壇',
        gridX: 0, gridY: 2,
        hint: '祭壇で『🌑脱皮ステルス』を覚え、光の柵をすり抜けろ！',
        banner: '🗿 祭壇で最後の技『🌑脱皮ステルス』を手に入れよう！',
        doors: { S: { to: 1 }, N: { to: 3 } },
        skillAltar: { skillId: 'moltStealth', x: 0, z: 1.8 },
        lightBarriers: [
          { id: 'lb_c2_n', x: 0, z: -3.6, w: 22, d: 0.55, requiredHint: '⚡ 光の柵！『🌑脱皮ステルス』ですり抜けろ！' },
        ],
        hintSigns: [{ x: 4.8, z: -4.0, text: '🌑脱皮(F)ですり抜け!' }],
      },
      {
        index: 3,
        name: '四技の試練・番兵の間',
        gridX: 0, gridY: 3,
        hint: '4技すべてを使い、カラス番兵2羽をたおそう！',
        banner: '⚔️ 中ボス・カラス番兵×2！全4技で試練を突破せよ！',
        doors: { S: { to: 2 }, N: { to: 4, lockedBy: 'midboss' } },
        chasms: [{ id: 'ch_c3', minX: -11, maxX: 11, minZ: 1.5, maxZ: 4.0, kind: 'pit' }],
        grapplePosts: [
          { x: -3.5, z: 5.1, landX: -3.5, landZ: 6.2 },
          { x: -3.5, z: 0.4, landX: -3.5, landZ: -0.6 },
        ],
        lightBarriers: [
          { id: 'lb_c3_mid', x: 0, z: -4.3, w: 22, d: 0.5, requiredHint: '光の柵！『🌑脱皮ステルス』ですり抜けろ' },
        ],
        icePillars: [
          { id: 'ice_c3_n', x: 0, z: -5.6, w: 4.4, d: 1.2, requiredHint: '❄️ 氷柱！『☀️太陽ビーム』が必要（岩場のダンジョン）' },
        ],
        crackedWalls: [
          { id: 'crow_r3_nwall', x: 0, z: -7.1, w: 4.4, h: 2.4, d: 1.3, requiredHint: '土壁！『💥突進タックル』が必要（草むらのダンジョン）' },
        ],
        solidWalls: [
          { minX: -11, maxX: -2.1, minZ: -7.8, maxZ: -6.4 },
          { minX: 2.1, maxX: 11, minZ: -7.8, maxZ: -6.4 },
        ],
        sunTiles: [{ x: 6.5, z: -1.5 }],
        sunCrystals: [{ id: 'cc3_1', x: -7.2, z: -2.2 }],
        midBosses: [
          { kind: 'crowSentinel', x: -2.8, z: -2.5 },
          { kind: 'crowSentinel', x: 2.8, z: -2.5 },
        ],
        hintSigns: [{ x: 5.5, z: 5.6, text: '4つの技すべてがカギ!' }],
      },
      {
        index: 4,
        name: '塔頂の祠',
        gridX: 0, gridY: 4,
        hint: '祠で回復＆セーブ！最上階に双子カラスが待つ',
        doors: { S: { to: 3 }, N: { to: 5 } },
        saveShrine: { id: 'shrine_d4', label: 'カラスの塔の祠', x: 0, z: 0 },
        sunTiles: [{ x: -4.5, z: 2.0 }],
        enemies: [{ kind: 'goldenBeetle', x: 5.2, z: -2.0 }],
      },
      {
        index: 5,
        name: '双子カラスの展望台',
        gridX: 0, gridY: 5,
        hint: 'ボス『双子カラス』をたおし、最後の闇の紋章を奪え！',
        banner: '🐦‍⬛ ボス・双子カラス！舌フックと脱皮ステルスで挑め！',
        doors: { S: { to: 4, lockedBy: 'boss' } },
        sunTiles: [{ x: 0, z: 4.5 }],
        grapplePosts: [
          { x: -6.8, z: 0, landX: -5.0, landZ: 0 },
          { x: 6.8, z: 0, landX: 5.0, landZ: 0 },
        ],
        bosses: [
          { kind: 'bossTwinCrow', x: -3.5, z: -2.0, twinRole: 'swoop' },
          { kind: 'bossTwinCrow', x: 3.5, z: -2.0, twinRole: 'hover' },
        ],
      },
    ],
  },
};

WORLD1_DUNGEONS.rottingCavern.world = 'world1';
WORLD1_DUNGEONS.lavaCavern.world = 'world1';
WORLD1_DUNGEONS.crowTower.world = 'world1';

export const DUNGEONS = {
  ...WORLD1_DUNGEONS,
  ...WORLD2_DUNGEONS,
  ...WORLD3_DUNGEONS,
  ...WORLD4_DUNGEONS,
};
