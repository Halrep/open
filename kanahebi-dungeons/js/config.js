// 親子でここを書き換えると、カナヘビの強さや虫・天敵のバランスを自由に改造できます！
export const GAME_CONFIG = {
  // フィールド設定
  worldHalfSize: 36,
  cameraOffset: { x: 0, y: 13.5, z: 11.5 },

  // 主人公（ニホンカナヘビ）の初期ステータス
  baseMaxHP: 100,
  baseAttack: 16,
  baseDefense: 2,
  baseMoveSpeed: 6.4,
  baseAttackRange: 2.7,
  baseMagnetRadius: 4.5,

  // アクション・スキルのクールタイム（秒）
  attackCooldown: 0.30,
  comboResetTime: 1.15,
  dodgeCooldown: 2.2,
  dodgeDuration: 0.28,
  dodgeSpeedMultiplier: 2.45,

  // スキル1: しっぽムチ
  tailWhipCooldown: 5.0,
  tailWhipRange: 4.3,
  tailWhipDamageMultiplier: 1.9,

  // スキル2: ひなたぼっこ
  sunBaskCooldown: 11.0,
  sunBaskDuration: 5.5,

  // スキル3: しっぽ切り
  tailDropCooldown: 14.0,
  tailDropDecoyDuration: 4.5,
  tailRegrowDuration: 7.0,

  // 回復ポーション
  potionMaxCharge: 3,
  potionHealRatio: 0.45,

  xpRequired(level) {
    return 35 + (level - 1) * 30 + (level - 1) * (level - 1) * 8;
  },

  evolutionStage(level) {
    if (level < 3) {
      return { tier: 1, title: 'あかちゃんカナヘビ', scale: 0.90, auraColor: null };
    }
    if (level < 5) {
      return { tier: 2, title: 'わかものカナヘビ', scale: 1.08, auraColor: 0x7ed957 };
    }
    if (level < 8) {
      return { tier: 3, title: 'ぬしカナヘビ', scale: 1.26, auraColor: 0x38bdf8 };
    }
    return { tier: 4, title: 'おうごん龍カナヘビ', scale: 1.45, auraColor: 0xfacc15 };
  },
};

export const BIOMES = {
  meadow: {
    id: 'meadow',
    name: 'はじまりの草むら',
    subtitle: 'ダンゴムシやアリがいっぱい！',
    badgeColor: '#22c55e',
  },
  stumpWoods: {
    id: 'stumpWoods',
    name: '切り株の森',
    subtitle: 'バッタやクモがかくれているぞ',
    badgeColor: '#65a30d',
  },
  sunRocks: {
    id: 'sunRocks',
    name: '日向ぼっこ岩場',
    subtitle: 'ムカデやシマヘビに気をつけろ！',
    badgeColor: '#d97706',
  },
  crowTerritory: {
    id: 'crowTerritory',
    name: 'カラスのなわばり',
    subtitle: 'ボス『大カラス』のすみか',
    badgeColor: '#dc2626',
  },
};

export const CREATURE_SPECS = {
  // 餌（食べるとHP回復＆経験値）
  ant: {
    kind: 'ant',
    name: 'クロアリ',
    isPrey: true,
    isBoss: false,
    maxHP: 14,
    attack: 0,
    speed: 2.8,
    xp: 12,
    heal: 8,
    radius: 0.45,
    aggroRadius: 4.5,
    attackRange: 0,
    usesTelegraph: false,
  },
  pillbug: {
    kind: 'pillbug',
    name: 'ダンゴムシ',
    isPrey: true,
    isBoss: false,
    maxHP: 22,
    attack: 0,
    speed: 1.6,
    xp: 18,
    heal: 14,
    radius: 0.55,
    aggroRadius: 4.2,
    attackRange: 0,
    usesTelegraph: false,
  },
  grasshopper: {
    kind: 'grasshopper',
    name: 'トノサマバッタ',
    isPrey: true,
    isBoss: false,
    maxHP: 30,
    attack: 0,
    speed: 3.6,
    xp: 28,
    heal: 20,
    radius: 0.65,
    aggroRadius: 5.0,
    attackRange: 0,
    usesTelegraph: false,
  },
  goldenBeetle: {
    kind: 'goldenBeetle',
    name: '黄金カナブン',
    isPrey: true,
    isBoss: false,
    maxHP: 36,
    attack: 0,
    speed: 4.1,
    xp: 65,
    heal: 35,
    radius: 0.65,
    aggroRadius: 5.2,
    attackRange: 0,
    usesTelegraph: false,
  },

  // 天敵（攻撃してくる！）
  spider: {
    kind: 'spider',
    name: 'ジョロウグモ',
    isPrey: false,
    isBoss: false,
    maxHP: 55,
    attack: 11,
    speed: 3.4,
    xp: 36,
    heal: 0,
    radius: 0.95,
    aggroRadius: 8.5,
    attackRange: 1.9,
    usesTelegraph: false,
  },
  centipede: {
    kind: 'centipede',
    name: 'オオムカデ',
    isPrey: false,
    isBoss: false,
    maxHP: 85,
    attack: 16,
    speed: 3.1,
    xp: 55,
    heal: 0,
    radius: 1.05,
    aggroRadius: 9.5,
    attackRange: 2.1,
    usesTelegraph: false,
  },
  snake: {
    kind: 'snake',
    name: 'シマヘビ',
    isPrey: false,
    isBoss: false,
    maxHP: 150,
    attack: 24,
    speed: 3.8,
    xp: 110,
    heal: 0,
    radius: 1.25,
    aggroRadius: 11.0,
    attackRange: 3.2,
    usesTelegraph: true,
  },
  bossCrow: {
    kind: 'bossCrow',
    name: 'ボス・大カラス',
    isPrey: false,
    isBoss: true,
    maxHP: 420,
    attack: 32,
    speed: 4.2,
    xp: 300,
    heal: 0,
    radius: 2.0,
    aggroRadius: 14.5,
    attackRange: 4.6,
    usesTelegraph: true,
  },
};

export const ENCHANTMENTS = [
  {
    id: 'sharpFangs',
    title: 'するどいキバ',
    desc: 'かみつき攻撃力 +25%',
    icon: '⚡',
    accent: '#f97316',
  },
  {
    id: 'whipTail',
    title: 'きょうかシッポ',
    desc: 'しっぽムチの威力＆範囲が大きくUP！',
    icon: '🌀',
    accent: '#38bdf8',
  },
  {
    id: 'swiftLegs',
    title: 'すばしっこい足',
    desc: '移動スピード +15%・回避が軽快に！',
    icon: '💨',
    accent: '#4ade80',
  },
  {
    id: 'toughScales',
    title: 'かたいウロコ',
    desc: '最大HP +30・受けるダメージ -2',
    icon: '🛡️',
    accent: '#a78bfa',
  },
  {
    id: 'bigAppetite',
    title: 'くいしんぼう',
    desc: '餌のHP回復量UP・経験値の吸引範囲UP',
    icon: '🍃',
    accent: '#84cc16',
  },
  {
    id: 'sunBlessing',
    title: 'たいようの恵み',
    desc: '全スキルの待ち時間が20%短くなる！',
    icon: '☀️',
    accent: '#facc15',
  },
  {
    id: 'criticalBite',
    title: 'きゅうしょ噛み',
    desc: '会心の一撃の確率が大幅UP（約2倍ダメージ！）',
    icon: '✨',
    accent: '#fb7185',
  },
];
