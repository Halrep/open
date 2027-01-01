// ワールド4「潮騒の磯とタイドプール」ダンジョン⑬⑭（PR2）× 各6部屋
// ⑮⑯はPR3で追加予定。潮汐水門・流砂・鏡貝リフレクターは dungeonEngine の
// tideGates / quicksandZones / mirrors(shell) で表現する。

export const WORLD4_DUNGEON_ORDER = ['hermitFortress', 'coralTideCorridor'];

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
};
