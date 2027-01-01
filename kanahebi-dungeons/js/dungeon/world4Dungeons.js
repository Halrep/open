// ワールド4「潮騒の磯とタイドプール」ダンジョン⑬〜⑯（PR2・PR3）× 各6部屋
// 潮汐水門・流砂・鏡貝リフレクターは dungeonEngine の
// tideGates / quicksandZones / mirrors(shell) で表現する。

export const WORLD4_DUNGEON_ORDER = ['hermitFortress', 'coralTideCorridor', 'pearlCavern', 'lighthouseSteps'];

export const WORLD4_DUNGEONS = {
  // ============================================================
  // ⑬ 砂浜のヤドカリ砦（流砂・極タックルで珊瑚壁と砦の殻を砕く）
  // ============================================================
  hermitFortress: {
    id: 'hermitFortress',
    world: 'world4',
    name: '⑬ 砂浜のヤドカリ砦',
    subtitle: '流砂を渡り、ひび割れ珊瑚壁と砦ヤドカリの殻を『💥極・突進タックル(Lv.3)』で砕け',
    badgeColor: '#f59e0b',
    crestId: 'crest_hermit',
    skillId: 'tackle',
    skillLevel: 3,
    recLv: 50,
    floorA: 0xfde68a,
    floorB: 0xfcd34d,
    wallHex: 0xb45309,
    skyColor: 0x7dd3fc,
    fogColor: 0xfde68a,
    sunColor: 0xfff7ed,
    sunIntensity: 1.25,
    rooms: [
      {
        index: 0,
        name: '流砂の入口',
        gridX: 0, gridY: 0,
        hint: '流砂に足を取られる！ブロック2つをスイッチへ押して扉を開けよう',
        banner: '⑬ 砂浜のヤドカリ砦 — 流砂を避けてブロックをスイッチへ！',
        exitPortal: { x: 0, z: 7.8 },
        doors: { N: { to: 1, lockedBy: 'puzzle' } },
        quicksandZones: [{ id: 'hf0_qs', x: 0, z: 0.5, radius: 3.4 }],
        pushBlocks: [
          { id: 'hf0_b1', x: -4.2, z: 3.2 },
          { id: 'hf0_b2', x: 4.2, z: 3.2 },
        ],
        pressurePlates: [
          { id: 'hf0_p1', x: -4.2, z: -3.2 },
          { id: 'hf0_p2', x: 4.2, z: -3.2 },
        ],
        resetPad: { x: -7.6, z: 6.0 },
        enemies: [
          { kind: 'sandCrab', x: 5.0, z: -4.5 },
          { kind: 'beachHopper', x: -5.5, z: 4.5 },
        ],
        hintSigns: [{ x: 0, z: 4.6, text: '流砂は足が遅くなる!' }],
      },
      {
        index: 1,
        name: 'ヤドカリ兵の回廊',
        gridX: 0, gridY: 1,
        hint: '奥のレバー2つを『👅舌フック』で引いて扉を開け！流砂の上は無理に歩くな',
        doors: { S: { to: 0 }, N: { to: 2, lockedBy: 'puzzle' } },
        quicksandZones: [
          { id: 'hf1_qs1', x: -3.6, z: 0, radius: 2.9 },
          { id: 'hf1_qs2', x: 3.6, z: 0, radius: 2.9 },
        ],
        remoteLevers: [
          { id: 'hf1_lv1', x: -6.2, z: -5.2 },
          { id: 'hf1_lv2', x: 6.2, z: -5.2 },
        ],
        grapplePosts: [
          { x: 0, z: -4.6, landX: 0, landZ: -3.4 },
          { x: 0, z: 4.6, landX: 0, landZ: 3.4 },
        ],
        enemies: [
          { kind: 'hermitCrab', x: -4.5, z: -3.5 },
          { kind: 'hermitCrab', x: 4.5, z: -3.5 },
          { kind: 'sandCrab', x: 0, z: 2.5 },
        ],
        hintSigns: [{ x: 0, z: 5.6, text: '👅レバー2つを引け!' }],
      },
      {
        index: 2,
        name: 'ひび割れ珊瑚壁',
        gridX: 0, gridY: 2,
        hint: '珊瑚壁は『💥極・突進タックル(Lv.3)』で粉砕！ウニのトゲに注意',
        banner: '🪸 ひび割れ珊瑚壁！『💥極・突進タックル(Lv.3)』で砕け！',
        doors: { S: { to: 1 }, N: { to: 3 } },
        solidWalls: [
          { minX: -11, maxX: -2.2, minZ: -0.8, maxZ: 0.8 },
          { minX: 2.2, maxX: 11, minZ: -0.8, maxZ: 0.8 },
        ],
        crackedWalls: [
          {
            id: 'hf2_coral', x: 0, z: 0, w: 4.4, h: 2.4, d: 1.5,
            requiredSkillLevel: 3,
            requiredHint: '🪸 ひび割れ珊瑚壁！『💥極・突進タックル(Lv.3)』で粉砕しろ！',
          },
        ],
        sunTiles: [{ x: 0, z: 4.2 }],
        enemies: [
          { kind: 'seaUrchin', x: -4.5, z: -3.8 },
          { kind: 'seaUrchin', x: 4.5, z: -3.8 },
          { kind: 'beachHopper', x: 5.5, z: 4.0 },
        ],
      },
      {
        index: 3,
        name: '大スナガニの砂場',
        gridX: 0, gridY: 3,
        hint: '中ボス『大スナガニ』！砂の鎧は『💥真・突進タックル(Lv.2)』以上で砕いてブレイク！',
        banner: '⚔️ 中ボス『大スナガニ』！砂鎧をタックルで砕け！',
        doors: { S: { to: 2 }, N: { to: 4, lockedBy: 'midboss' } },
        quicksandZones: [
          { id: 'hf3_qs1', x: -5.2, z: 1.5, radius: 2.6 },
          { id: 'hf3_qs2', x: 5.2, z: 1.5, radius: 2.6 },
        ],
        sunTiles: [{ x: 0, z: 3.2 }],
        midBosses: [{ kind: 'giantSandCrab', x: 0, z: -2.4 }],
      },
      {
        index: 4,
        name: '砦前の祠',
        gridX: 0, gridY: 4,
        hint: '祠でセーブ＆準備！北は砦ヤドカリの間',
        doors: { S: { to: 3 }, N: { to: 5 } },
        saveShrine: { id: 'shrine_w4_d1', label: 'ヤドカリ砦の祠', x: 0, z: 0 },
        enemies: [
          { kind: 'beachHopper', x: -5.0, z: 2.5 },
          { kind: 'sandCrab', x: 5.2, z: -2.5 },
        ],
      },
      {
        index: 5,
        name: '砦ヤドカリの玉座',
        gridX: 0, gridY: 5,
        hint: '砦の殻は通常攻撃無効！『💥極・突進タックル(Lv.3)』で砕いてブレイクし総攻撃！',
        banner: '👑 ボス・砦ヤドカリ！殻を『💥極タックル(Lv.3)』で砕け！',
        doors: { S: { to: 4, lockedBy: 'boss' } },
        quicksandZones: [
          { id: 'hf5_qs1', x: -6.0, z: 3.4, radius: 2.4 },
          { id: 'hf5_qs2', x: 6.0, z: 3.4, radius: 2.4 },
        ],
        grapplePosts: [
          { x: -6.8, z: -1.0, landX: -5.0, landZ: -1.0 },
          { x: 6.8, z: -1.0, landX: 5.0, landZ: -1.0 },
        ],
        sunTiles: [{ x: 0, z: 4.4 }],
        bosses: [{ kind: 'bossHermitFortress', x: 0, z: -2.2 }],
      },
    ],
  },

  // ============================================================
  // ⑭ サンゴの潮だまり回廊（潮汐水門・鏡貝リフレクター・墨バリア）
  // ============================================================
  coralTideCorridor: {
    id: 'coralTideCorridor',
    world: 'world4',
    name: '⑭ サンゴの潮だまり回廊',
    subtitle: '潮汐水門は潮の満ち引きで開閉！鏡貝で光を反射し、マダコ入道の墨バリアを焼き切れ',
    badgeColor: '#fb7185',
    crestId: 'crest_coral',
    skillId: 'sunBeam',
    skillLevel: 3,
    recLv: 54,
    floorA: 0x155e75,
    floorB: 0x0e7490,
    wallHex: 0x9f1239,
    skyColor: 0x67e8f9,
    fogColor: 0xa5f3fc,
    sunColor: 0xecfeff,
    sunIntensity: 1.15,
    rooms: [
      {
        index: 0,
        name: '潮汐水門の入口',
        gridX: 0, gridY: 0,
        hint: '水門は『🏖️引き潮』の間だけ開く！奥のサンゴ灯籠2つを光らせよう',
        banner: '⑭ サンゴの潮だまり回廊 — 引き潮で水門が開くぞ！',
        exitPortal: { x: 0, z: 7.8 },
        doors: { N: { to: 1, lockedBy: 'puzzle' } },
        tideGates: [
          { id: 'ct0_gate', x: 0, z: 0, w: 22, d: 0.9, opensAt: 'low' },
        ],
        sunCrystals: [
          { id: 'ct0_c1', x: -5.2, z: -3.6, litBySunBask: true },
          { id: 'ct0_c2', x: 5.2, z: -3.6, litBySunBask: true },
        ],
        sunTiles: [{ x: 0, z: 4.4 }],
        enemies: [
          { kind: 'starfishHunter', x: -4.0, z: -4.8 },
          { kind: 'beachHopper', x: 5.0, z: 4.2 },
        ],
        hintSigns: [{ x: 0, z: 3.2, text: '🏖️引き潮で水門オープン!' }],
      },
      {
        index: 1,
        name: '鏡貝リフレクターの間',
        gridX: 0, gridY: 1,
        hint: '鏡貝を攻撃で回し、光を反射させてサンゴ水晶2つを同時に灯せ！',
        banner: '🐚 鏡貝リフレクター！光を反射させて水晶を灯せ！',
        doors: { S: { to: 0 }, N: { to: 2, lockedBy: 'puzzle' } },
        lightEmitters: [{ x: -9, z: 4, dir: 'E' }],
        mirrors: [
          { id: 'ct1_m1', x: -2, z: 4, dir: 'backslash', shell: true },   // 正解: slash -> N
          { id: 'ct1_m2', x: -2, z: -4, dir: 'backslash', shell: true },  // 正解: slash -> E
        ],
        sunCrystals: [
          { id: 'ct1_c1', x: 1.5, z: -4 },
          { id: 'ct1_c2', x: 5.5, z: -4 },
        ],
        enemies: [
          { kind: 'starfishHunter', x: 4.5, z: 1.5 },
          { kind: 'seaUrchin', x: -5.5, z: -1.5 },
        ],
        hintSigns: [{ x: -6.0, z: 6.2, text: '鏡貝を回して光を曲げろ!' }],
      },
      {
        index: 2,
        name: '満ち潮の水門',
        gridX: 0, gridY: 2,
        hint: '今度の水門は『🌊満ち潮』で開く！安全な南側で潮を待とう',
        banner: '🌊 満ち潮の水門！満ち潮になるまで待て！',
        doors: { S: { to: 1 }, N: { to: 3 } },
        tideGates: [
          { id: 'ct2_gate', x: 0, z: 0, w: 22, d: 0.9, opensAt: 'high' },
        ],
        sunTiles: [{ x: 0, z: 4.4 }],
        hidingSpots: [{ type: 'rockCrevice', x: -5.4, z: 3.6, radius: 1.55 }],
        enemies: [
          { kind: 'starfishHunter', x: -4.2, z: -3.8 },
          { kind: 'seaUrchin', x: 4.2, z: -3.8 },
        ],
        hintSigns: [{ x: 0, z: 3.2, text: '🌊満ち潮で水門オープン!' }],
      },
      {
        index: 3,
        name: '大ウツボの巣穴',
        gridX: 0, gridY: 3,
        hint: '中ボス『大ウツボ』は巣穴に潜む！『👅舌フック』で引きずり出すか『🌑脱皮』の抜け殻でおびき出せ！',
        banner: '⚔️ 中ボス『大ウツボ』！フックか抜け殻で巣穴から引きずり出せ！',
        doors: { S: { to: 2 }, N: { to: 4, lockedBy: 'midboss' } },
        hidingSpots: [
          { type: 'rockCrevice', x: -5.6, z: 2.6, radius: 1.55 },
          { type: 'rockCrevice', x: 5.6, z: 2.6, radius: 1.55 },
        ],
        sunTiles: [{ x: 0, z: 3.4 }],
        midBosses: [{ kind: 'giantMoray', x: 0, z: -2.6 }],
      },
      {
        index: 4,
        name: 'サンゴの祠',
        gridX: 0, gridY: 4,
        hint: '祠でセーブ＆準備！北はマダコ入道の間',
        doors: { S: { to: 3 }, N: { to: 5 } },
        saveShrine: { id: 'shrine_w4_d2', label: '潮だまり回廊の祠', x: 0, z: 0 },
        enemies: [
          { kind: 'beachHopper', x: -5.0, z: 2.5 },
          { kind: 'starfishHunter', x: 5.2, z: -2.5 },
        ],
      },
      {
        index: 5,
        name: 'マダコ入道の潮だまり',
        gridX: 0, gridY: 5,
        hint: '墨バリアは通常攻撃無効！『☀️太陽ビーム』か鏡貝反射で焼き切り、満ち潮ではバリアが再生しない！',
        banner: '👑 ボス・マダコ入道！墨バリアを『☀️ビーム』で焼き切れ！',
        doors: { S: { to: 4, lockedBy: 'boss' } },
        mirrors: [
          { id: 'ct5_m1', x: -6.4, z: 0.5, dir: 'slash', shell: true },
          { id: 'ct5_m2', x: 6.4, z: 0.5, dir: 'backslash', shell: true },
        ],
        sunTiles: [{ x: 0, z: 4.4 }],
        bosses: [{ kind: 'bossOctopusMonk', x: 0, z: -2.2 }],
      },
    ],
  },
  // ============================================================
  // ⑮ 青の海食洞（真珠窟）（光橋・鏡貝・発光クラゲの群れ・真珠の甲殻）
  // ============================================================
  pearlCavern: {
    id: 'pearlCavern',
    world: 'world4',
    name: '⑮ 青の海食洞（真珠窟）',
    subtitle: '暗い海食洞に光を灯せ！発光クラゲの光の膜は『☀️真・太陽ビーム(Lv.2)』、大イセエビの甲殻は『💥極・突進タックル(Lv.3)』で砕け',
    badgeColor: '#38bdf8',
    crestId: 'crest_pearl',
    skillId: 'sunBeam',
    skillLevel: 3,
    recLv: 58,
    floorA: 0x0c2d48,
    floorB: 0x10486e,
    wallHex: 0x1e3a5f,
    skyColor: 0x082f49,
    fogColor: 0x0c4a6e,
    sunColor: 0xbae6fd,
    sunIntensity: 0.95,
    rooms: [
      {
        index: 0,
        name: '真珠窟の入口',
        gridX: 0, gridY: 0,
        hint: '真珠灯籠2つを『☀️ひなた』か『☀️太陽ビーム』で点灯させよう！',
        banner: '⑮ 青の海食洞（真珠窟） — 真珠灯籠に光を灯して扉を開け！',
        exitPortal: { x: 0, z: 7.8 },
        doors: { N: { to: 1, lockedBy: 'puzzle' } },
        sunCrystals: [
          { id: 'pc0_c1', x: -5.2, z: -1.5, litBySunBask: true },
          { id: 'pc0_c2', x: 5.2, z: -1.5, litBySunBask: true },
        ],
        sunTiles: [{ x: 0, z: 4.4 }],
        enemies: [
          { kind: 'starfishHunter', x: -4.0, z: 3.0 },
          { kind: 'seaUrchin', x: 4.5, z: -3.5 },
        ],
        hintSigns: [{ x: 0, z: 3.6, text: '☀️ひなた/ビームで灯籠点灯' }],
      },
      {
        index: 1,
        name: '海食洞の裂け目',
        gridX: 0, gridY: 1,
        hint: '真珠灯籠をすべて灯して、光の橋で海の裂け目を渡ろう！',
        doors: { S: { to: 0 }, N: { to: 2, lockedBy: 'puzzle' } },
        pitZones: [{ minX: -11, maxX: 11, minZ: -1.4, maxZ: 1.4, bridgeId: 'pc1_bridge' }],
        bridges: [{ id: 'pc1_bridge', minX: -2.0, maxX: 2.0, minZ: -1.6, maxZ: 1.6, unlockedBy: 'puzzle' }],
        sunCrystals: [
          { id: 'pc1_c1', x: -6.0, z: 4.0, litBySunBask: true },
          { id: 'pc1_c2', x: 6.0, z: 4.0, litBySunBask: true },
          { id: 'pc1_c3', x: 0, z: -4.8 },
        ],
        hidingSpots: [{ type: 'rockCrevice', x: -5.2, z: 5.4, radius: 1.55 }],
        enemies: [
          { kind: 'seaUrchin', x: -4.5, z: -4.5 },
          { kind: 'starfishHunter', x: 4.5, z: -4.5 },
        ],
      },
      {
        index: 2,
        name: '鏡貝の真珠回廊',
        gridX: 0, gridY: 2,
        hint: '鏡貝を攻撃で回し、光を反射させて真珠水晶2つを同時に灯せ！',
        banner: '🐚 鏡貝リフレクター！光を曲げて真珠水晶を灯せ！',
        doors: { S: { to: 1 }, N: { to: 3, lockedBy: 'puzzle' } },
        lightEmitters: [{ x: -9, z: -4, dir: 'E' }],
        mirrors: [
          { id: 'pc2_m1', x: -2, z: -4, dir: 'slash', shell: true },
          { id: 'pc2_m2', x: -2, z: 4, dir: 'slash', shell: true },
        ],
        sunCrystals: [
          { id: 'pc2_c1', x: 1.5, z: 4 },
          { id: 'pc2_c2', x: 5.5, z: 4 },
        ],
        enemies: [
          { kind: 'hermitCrab', x: 4.5, z: -1.5 },
          { kind: 'seaUrchin', x: -5.5, z: 1.5 },
        ],
        hintSigns: [{ x: -6.0, z: -6.2, text: '鏡貝を回して光を曲げろ!' }],
      },
      {
        index: 3,
        name: '発光クラゲの群れ',
        gridX: 0, gridY: 3,
        hint: '中ボス『発光クラゲ』×4！光の膜は『☀️真・太陽ビーム(Lv.2)』以上で焼き切ってから総攻撃！',
        banner: '⚔️ 中ボス『発光クラゲの群れ』！光の膜を『☀️真ビーム(Lv.2)』で焼き切れ！',
        doors: { S: { to: 2 }, N: { to: 4, lockedBy: 'midboss' } },
        hidingSpots: [
          { type: 'rockCrevice', x: -5.6, z: 2.6, radius: 1.55 },
          { type: 'rockCrevice', x: 5.6, z: 2.6, radius: 1.55 },
        ],
        sunTiles: [{ x: 0, z: 3.4 }],
        midBosses: [
          { kind: 'glowJelly', x: -3.6, z: -2.6 },
          { kind: 'glowJelly', x: 3.6, z: -2.6 },
          { kind: 'glowJelly', x: -3.6, z: 0.6 },
          { kind: 'glowJelly', x: 3.6, z: 0.6 },
        ],
      },
      {
        index: 4,
        name: '真珠の祠',
        gridX: 0, gridY: 4,
        hint: '祠でセーブ＆準備！北は大イセエビの間',
        doors: { S: { to: 3 }, N: { to: 5 } },
        saveShrine: { id: 'shrine_w4_d3', label: '真珠窟の祠', x: 0, z: 0 },
        enemies: [
          { kind: 'beachHopper', x: -5.0, z: 2.5 },
          { kind: 'starfishHunter', x: 5.2, z: -2.5 },
        ],
      },
      {
        index: 5,
        name: '大イセエビの真珠座',
        gridX: 0, gridY: 5,
        hint: '真珠色の甲殻は通常攻撃無効！『💥極・突進タックル(Lv.3)』で砕いてブレイクし総攻撃！',
        banner: '👑 ボス・大イセエビ！甲殻を『💥極タックル(Lv.3)』で砕け！',
        doors: { S: { to: 4, lockedBy: 'boss' } },
        mirrors: [
          { id: 'pc5_m1', x: -6.4, z: 0.5, dir: 'slash', shell: true },
          { id: 'pc5_m2', x: 6.4, z: 0.5, dir: 'backslash', shell: true },
        ],
        grapplePosts: [
          { x: -6.8, z: -1.0, landX: -5.0, landZ: -1.0 },
          { x: 6.8, z: -1.0, landX: 5.0, landZ: -1.0 },
        ],
        sunTiles: [{ x: 0, z: 4.4 }],
        bosses: [{ kind: 'bossSpinyLobster', x: 0, z: -2.2 }],
      },
    ],
  },

  // ============================================================
  // ⑯ 古灯台の石段（海風・灯台の回転光・大ウミネコ・シャコ拳）
  // ============================================================
  lighthouseSteps: {
    id: 'lighthouseSteps',
    world: 'world4',
    name: '⑯ 古灯台の石段',
    subtitle: '海風と灯台の回転光を抜けて登れ！大ウミネコは『👅舌フック』、大シャコ拳王の拳は『🌑脱皮』の抜け殻で受け止めろ',
    badgeColor: '#ef4444',
    crestId: 'crest_lighthouse',
    skillId: 'tongueHook',
    skillLevel: 3,
    recLv: 62,
    floorA: 0x94a3b8,
    floorB: 0x64748b,
    wallHex: 0x991b1b,
    skyColor: 0x7dd3fc,
    fogColor: 0xe0f2fe,
    sunColor: 0xfff7ed,
    sunIntensity: 1.3,
    rooms: [
      {
        index: 0,
        name: '石段の入口',
        gridX: 0, gridY: 0,
        hint: '横風に流されながら、制限時間内に2つの床スイッチを踏め！',
        banner: '⑯ 古灯台の石段 — 海風をかわしてスイッチを踏め！',
        exitPortal: { x: 0, z: 7.8 },
        doors: { N: { to: 1, lockedBy: 'puzzle' } },
        windZones: [
          { minX: -11, maxX: 11, minZ: -1.5, maxZ: 1.5, forceX: 4.2, forceZ: 0 },
        ],
        floorSwitches: [
          { id: 'ls0_fs1', x: -5.5, z: -4.2, timer: 12.0 },
          { id: 'ls0_fs2', x: 5.5, z: -4.2, timer: 12.0 },
        ],
        hidingSpots: [
          { type: 'rockCrevice', x: -6.8, z: 4.0, radius: 1.55 },
          { type: 'rockCrevice', x: 6.8, z: 2.8, radius: 1.55 },
        ],
        enemies: [
          { kind: 'sandCrab', x: 0, z: -4.5 },
          { kind: 'beachHopper', x: -6.0, z: 4.5 },
        ],
        hintSigns: [{ x: 4.5, z: 5.2, text: '風に流されるな!' }],
      },
      {
        index: 1,
        name: '灯台光の回廊',
        gridX: 0, gridY: 1,
        hint: '灯台の回転光をかわし、奥のレバー2つを『👅舌フック』で引いて扉を開け！',
        banner: '🗼 灯台の回転光！光をかわしてレバーを引け！',
        doors: { S: { to: 0 }, N: { to: 2, lockedBy: 'puzzle' } },
        rotatingLasers: [
          { id: 'rl_ls1', x: 0, z: -0.5, length: 4.2, speed: 1.15, startAngle: 0, damage: 85 },
        ],
        remoteLevers: [
          { id: 'ls1_lv1', x: -6.2, z: -5.2 },
          { id: 'ls1_lv2', x: 6.2, z: -5.2 },
        ],
        grapplePosts: [
          { x: -5.0, z: 4.6, landX: -5.0, landZ: 3.4 },
          { x: 5.0, z: 4.6, landX: 5.0, landZ: 3.4 },
        ],
        enemies: [
          { kind: 'hermitCrab', x: -4.5, z: -3.5 },
          { kind: 'hermitCrab', x: 4.5, z: -3.5 },
        ],
        hintSigns: [{ x: 0, z: 5.6, text: '👅レバー2つを引け!' }],
      },
      {
        index: 2,
        name: '海風の吹き抜け',
        gridX: 0, gridY: 2,
        hint: '向かい風は『🌑真・脱皮ステルス(Lv.2)』以上で無効化！見張り光にも注意',
        banner: '🌬️ 海風の吹き抜け！『🌑真・脱皮(Lv.2)』で風をすり抜けろ！',
        doors: { S: { to: 1 }, N: { to: 3 } },
        windZones: [
          { minX: -11, maxX: 11, minZ: -3.8, maxZ: 1.0, forceX: 0, forceZ: 11.5, requiresLv2Stealth: true },
        ],
        watchers: [
          { x: 0, z: -6.8, range: 5.2, angle: 0.65, baseYaw: Math.PI, sweepAmp: 1.0, sweepSpeed: 1.3 },
        ],
        hidingSpots: [
          { type: 'rockCrevice', x: -4.0, z: -3.0, radius: 1.55 },
          { type: 'rockCrevice', x: 5.2, z: 4.4, radius: 1.55 },
        ],
        sunTiles: [{ x: 0, z: 4.4 }],
        enemies: [
          { kind: 'starfishHunter', x: -4.2, z: -4.8 },
          { kind: 'seaUrchin', x: 4.2, z: -4.8 },
        ],
        hintSigns: [{ x: 0, z: 3.2, text: '🌑真脱皮で向かい風無効!' }],
      },
      {
        index: 3,
        name: '大ウミネコの巣',
        gridX: 0, gridY: 3,
        hint: '中ボス『大ウミネコ』は空を飛ぶ！『👅舌フック』で引きずり下ろしてブレイク！',
        banner: '⚔️ 中ボス『大ウミネコ』！『👅舌フック』で引きずり下ろせ！',
        doors: { S: { to: 2 }, N: { to: 4, lockedBy: 'midboss' } },
        windZones: [
          { minX: -11, maxX: 11, minZ: 2.2, maxZ: 4.2, forceX: -3.6, forceZ: 0 },
        ],
        grapplePosts: [
          { x: -6.8, z: -1.0, landX: -5.0, landZ: -1.0 },
          { x: 6.8, z: -1.0, landX: 5.0, landZ: -1.0 },
        ],
        sunTiles: [{ x: 0, z: 3.2 }],
        midBosses: [{ kind: 'giantSeagull', x: 0, z: -2.4 }],
      },
      {
        index: 4,
        name: '灯台の祠',
        gridX: 0, gridY: 4,
        hint: '祠でセーブ＆準備！北は大シャコ拳王の間',
        doors: { S: { to: 3 }, N: { to: 5 } },
        saveShrine: { id: 'shrine_w4_d4', label: '古灯台の祠', x: 0, z: 0 },
        enemies: [
          { kind: 'beachHopper', x: -5.0, z: 2.5 },
          { kind: 'sandCrab', x: 5.2, z: -2.5 },
        ],
      },
      {
        index: 5,
        name: '大シャコ拳王の頂上',
        gridX: 0, gridY: 5,
        hint: '拳の構えは通常攻撃無効！『🌑脱皮』の抜け殻に拳を受けさせてブレイクするか『💥真・突進タックル(Lv.2)』以上で崩せ！',
        banner: '👑 ボス・大シャコ拳王！抜け殻に拳を受けさせてブレイクしろ！',
        doors: { S: { to: 4, lockedBy: 'boss' } },
        rotatingLasers: [
          { id: 'rl_ls5', x: -6.4, z: -4.6, length: 3.4, speed: 1.05, startAngle: 0.6, damage: 90 },
          { id: 'rl_ls5b', x: 6.4, z: -4.6, length: 3.4, speed: -1.05, startAngle: 2.2, damage: 90 },
        ],
        sunTiles: [{ x: 0, z: 4.4 }],
        bosses: [{ kind: 'bossMantisShrimp', x: 0, z: -2.2 }],
      },
    ],
  },
};
