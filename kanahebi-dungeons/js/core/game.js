import * as THREE from '../../vendor/three.module.js';
import {
  GAME_CONFIG,
  DIFFICULTIES,
  HERO_SKINS,
  SPECIAL_SKILLS,
  SPECIAL_SKILL_ORDER,
  CRESTS,
  CREST_ORDER,
  WORLD2_CRESTS,
  WORLD2_CREST_ORDER,
  WORLD3_CRESTS,
  WORLD3_CREST_ORDER,
  WORLD4_CREST_ORDER,
  ALL_CRESTS,
  BIOMES,
  WORLD2_BIOMES,
  WORLD3_BIOMES,
  CREATURE_SPECS,
  ENCHANTMENTS,
  getLoopTheme,
  getLoopScaling,
  synergyUnlocked,
  tideResonanceMults,
  SYNERGY_CRESTS,
} from '../config.js';
import { soundEngine } from '../sound.js';
import {
  buildKanahebiRig,
  buildBlockHeroRig,
  buildTailDecoy,
  buildScarecrowDecoy,
  buildCreatureRig,
  buildXPOrb,
  buildTelegraphRing,
  buildSlashRing,
  buildTargetRing,
  buildCompassArrow,
  buildAmbientMote,
  buildSunCrystal,
  buildCursedCrystal,
  disposeObject,
  makeBox,
} from '../voxels.js';
import { buildOverworld, getBiomeAt } from '../world/overworld.js';
import { buildWorld2Overworld, getWorld2BiomeAt } from '../world/world2.js';
import { buildWorld3Overworld, getWorld3BiomeAt, MOON_CYCLE } from '../world/world3.js';
import { buildWorld4Overworld, getWorld4BiomeAt, TIDE_CYCLE } from '../world/world4.js';
import { buildWorldBossArena, BOSS_ARENA_CONFIGS } from '../world/bossArena.js';
import { findActiveHidingSpot, isPlayerStealthHidden } from '../world/hiding.js';
import { updateStealthEnemyAI, isBackstabHit } from '../combat/stealthAI.js';
import * as skillsMod from '../combat/skills.js';
import * as bossesMod from '../combat/bosses.js';
import * as dungeonsMod from '../dungeon/dungeons.js';
import * as dungeonEngineMod from '../dungeon/dungeonEngine.js';
import {
  loadMeta,
  saveMeta,
  saveGameSlot,
  loadGameSlot,
  getSaveSummaries,
  createEmptyDungeonProgress,
} from './save.js';

function lerpAngle(a, b, t) {
  let diff = ((b - a) % (Math.PI * 2));
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

export const OVERWORLD_DEFEATED_BOSS_SPOTS = {
  world1: [
    { dungeonId: 'antLabyrinth', crestId: 'crest_meadow', x: -22, z: 6, spawns: [{ kind: 'bossQueenAnt' }] },
    { dungeonId: 'rottingCavern', crestId: 'crest_woods', x: -21, z: -14, spawns: [{ kind: 'bossGreatSpider' }] },
    { dungeonId: 'lavaCavern', crestId: 'crest_sun', x: 22, z: 16, spawns: [{ kind: 'bossBlueSnake' }] },
    { dungeonId: 'crowTower', crestId: 'crest_crow', x: 2, z: -22, spawns: [
      { kind: 'bossTwinCrow', twinRole: 'swoop', dx: -2.2 },
      { kind: 'bossTwinCrow', twinRole: 'hover', dx: 2.2 },
    ] },
  ],
  world2: [
    { dungeonId: 'bambooManor', crestId: 'crest_bamboo', x: -22, z: 6, spawns: [{ kind: 'bossHornetQueen' }] },
    { dungeonId: 'waterfallCave', crestId: 'crest_stream', x: -21, z: -14, spawns: [{ kind: 'bossGiantToad' }] },
    { dungeonId: 'thunderTemple', crestId: 'crest_thunder', x: 22, z: 16, spawns: [{ kind: 'bossGoldenSnake' }] },
    { dungeonId: 'windSpire', crestId: 'crest_wind', x: 2, z: -22, spawns: [{ kind: 'bossEagleGeneral' }] },
  ],
  world3: [
    { dungeonId: 'fireflyGrotto', crestId: 'crest_firefly', x: -22, z: 6, spawns: [{ kind: 'bossGreatMoth' }] },
    { dungeonId: 'toxicSwamp', crestId: 'crest_mushroom', x: -21, z: -14, spawns: [{ kind: 'bossVenomToad' }] },
    { dungeonId: 'elderMaze', crestId: 'crest_elder', x: 22, z: 16, spawns: [{ kind: 'bossMoonSpider' }] },
    { dungeonId: 'moonAltar', crestId: 'crest_moon', x: 2, z: -22, spawns: [{ kind: 'bossShadowOwl' }] },
  ],
};

export class KanahebiGame {
  constructor(canvas, callbacks) {
    this.canvas = canvas;
    this.callbacks = callbacks;
    this.meta = loadMeta();
    this.selectedDifficulty = 'normal';
    this.selectedHeroSkin = this.meta.heroSkin === 'swordsman' ? 'swordsman' : 'kanahebi';
    this.cameraZoomOffset = 0;
    this.justClearedDungeonBoss = null;

    // 拡張モジュール接続（ダンジョン・スペシャル技・ボスAI）
    this.extensions = {
      dungeons: dungeonsMod,
      dungeonEngine: dungeonEngineMod,
      skills: skillsMod,
      bosses: bossesMod,
    };

    // Three.js シーン・レンダラー・カメラ
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(BIOMES.meadow.skyColor);
    this.scene.fog = new THREE.Fog(BIOMES.meadow.fogColor, 28, 62);
    this.targetSkyColor = new THREE.Color(BIOMES.meadow.skyColor);
    this.targetFogColor = new THREE.Color(BIOMES.meadow.fogColor);
    this.targetSunColor = new THREE.Color(BIOMES.meadow.sunColor);

    this.camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.5, 130);
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    // ライティング
    this.ambientLight = new THREE.AmbientLight(0xfffbeb, 0.78);
    this.scene.add(this.ambientLight);

    this.sunLight = new THREE.DirectionalLight(BIOMES.meadow.sunColor, BIOMES.meadow.sunIntensity);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 75;
    const d = 22;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // オーバーワールド構築（ワールド1・2・3・4）
    this.overworlds = {
      world1: buildOverworld(),
      world2: buildWorld2Overworld(),
      world3: buildWorld3Overworld(),
      world4: buildWorld4Overworld(),
    };
    this.overworlds.world2.root.visible = false;
    this.overworlds.world3.root.visible = false;
    this.overworlds.world4.root.visible = false;
    this.scene.add(this.overworlds.world1.root);
    this.scene.add(this.overworlds.world2.root);
    this.scene.add(this.overworlds.world3.root);
    this.scene.add(this.overworlds.world4.root);
    this.currentWorldId = 'world1';
    this.overworld = this.overworlds.world1;

    // 現在アクティブなマップ参照
    this.mapMode = 'overworld'; // 'overworld' | 'dungeon' | 'bossArena'
    this.currentDungeonId = null;
    this.currentRoomIndex = 0;
    this.dungeonCtx = null;
    this.bossArenaCtx = null;

    this.obstacles = this.overworld.obstacles;
    this.aabbObstacles = [];
    this.sunSlabs = this.overworld.sunSlabs;
    this.sunTiles = [];
    this.pond = this.overworld.pond;
    this.hidingSpots = this.overworld.hidingSpots;
    this.saveShrines = this.overworld.saveShrines;
    this.spawnPoint = this.overworld.spawnPoint;
    this.bossArenaCenter = this.overworld.bossArenaCenter;

    this.dynamicRoot = new THREE.Group();
    this.scene.add(this.dynamicRoot);

    // 主人公モデル＆インジケーター（カナヘビ / ブロック剣士）
    this.playerRig = this.selectedHeroSkin === 'swordsman' ? buildBlockHeroRig() : buildKanahebiRig();
    this.dynamicRoot.add(this.playerRig.root);

    this.targetRing = buildTargetRing();
    this.scene.add(this.targetRing);

    this.compassArrow = buildCompassArrow();
    this.scene.add(this.compassArrow);

    // 浮遊する環境パーティクル
    this.ambientMotes = [];
    for (let i = 0; i < 18; i++) {
      const mesh = buildAmbientMote();
      this.scene.add(mesh);
      this.ambientMotes.push({
        mesh,
        ox: (Math.random() * 2 - 1) * 14,
        oz: (Math.random() * 2 - 1) * 14,
        y: 0.7 + Math.random() * 2.6,
        phase: Math.random() * Math.PI * 2,
        speed: 0.7 + Math.random() * 0.9,
      });
    }

    // ゲーム状態
    this.phase = 'title';
    this.state = this.createInitialState(this.selectedDifficulty);
    this.playerPos = { x: this.spawnPoint.x, z: this.spawnPoint.z };
    this.playerY = 0;
    this.playerFacing = 0.4;
    this.moveInput = { x: 0, z: 0 };
    this.animClock = 0;
    this.playElapsed = 0;

    // タイマー群
    this.timers = {
      attackCd: 0,
      comboReset: 0,
      biteAnim: 0,
      spinAnim: 0,
      dodgeCd: 0,
      dodgeActive: 0,
      invuln: 0,
      tailWhipCd: 0,
      sunBaskCd: 0,
      sunBaskActive: 0,
      sunBaskTick: 0,
      lingeringLight: 0,
      sunSlabTick: 0,
      waterBoost: 0,
      splashCd: 0,
      tailDropCd: 0,
      tailRegrow: 0,
      specialCd: 0,
      specialCds: { tackle: 0, tongueHook: 0, sunBeam: 0, moltStealth: 0 },
      tackleActive: 0,
      moltStealth: 0,
      hiddenBreak: 0,
      portalCooldown: 0,
      shrineCooldown: 0,
      respawn: 0,
      hudSync: 0,
      hitStop: 0,
      victoryDelay: 0,
      bossSlowMo: 0,
      transitionLock: 0,
      sealHintCd: 0,
      slowTimer: 0,
      worldHazardCd: 4.0,
      windGustCd: 6.0,
      synergyHookWindow: 0,
      sunBaskGrace: 0,
      afterimageDodge: 0,
    };
    this.dodgeDir = { x: 0, z: -1 };
    this.tackleDir = { x: 0, z: -1 };
    this.tackleHitSet = new Set();
    this.tackleShockwaveDone = false;
    this.tackleLevel = 1;
    this.grappleState = null;
    this.cameraShake = 0;

    // 動的エンティティ
    this.creatures = [];
    this.drops = [];
    this.effects = [];
    this.hazards = [];
    this.bossCrystals = [];
    this.activeDecoy = null;
    this.moltHusk = null;
    this.bossIntroShown = false;
    this.finalBossSpawned = false;
    this.activeShrineId = null;

    this.overworlds.world1.updateBossSeal(this.state.crests);
    this.overworlds.world1.updateWorldGate(this.state.world2Unlocked);
    this.overworlds.world2.updateBossSeal(this.state.world2Crests);
    this.overworlds.world2.updateWorld3Gate(this.state.world3Unlocked);
    this.overworlds.world3.updateBossSeal(this.state.world3Crests);
    this.overworlds.world3.updateWorld4Gate(this.state.world4Unlocked);
    this.overworlds.world4.updateBossSeal(this.state.world4Crests);
    this.moonClock = 0;
    this.tideClock = 0;
    this.playerRig.root.position.set(this.playerPos.x, 0, this.playerPos.z);
    this.populateTitleCreatures();
    this.updateCameraImmediate();

    window.addEventListener('resize', () => this.onResize());
    if (typeof window !== 'undefined') {
      window.__kanahebiGame = this;
    }

    this.callbacks.onStateChange(this.state);
    this.lastTime = performance.now();
    this.loop = this.loop.bind(this);
    requestAnimationFrame(this.loop);
  }

  get currentDifficulty() {
    return DIFFICULTIES[this.state?.difficulty || this.selectedDifficulty] || DIFFICULTIES.normal;
  }

  getSkillLevel(skillId) {
    const raw = this.state?.skillLevels?.[skillId] || 0;
    if (raw > 0) return raw;
    return this.state?.unlockedSkills?.includes(skillId) ? 1 : 0;
  }

  getBiomeAtPos(x, z, worldId = this.currentWorldId) {
    if (worldId === 'world4') return getWorld4BiomeAt(x, z);
    if (worldId === 'world3') return getWorld3BiomeAt(x, z);
    return worldId === 'world2' ? getWorld2BiomeAt(x, z) : getBiomeAt(x, z);
  }

  getCurrentCrestOrder(worldId = this.currentWorldId) {
    if (worldId === 'world4') return WORLD4_CREST_ORDER;
    if (worldId === 'world3') return WORLD3_CREST_ORDER;
    return worldId === 'world2' ? WORLD2_CREST_ORDER : CREST_ORDER;
  }

  getCurrentCrests(worldId = this.currentWorldId) {
    if (worldId === 'world4') return this.state?.world4Crests || [];
    if (worldId === 'world3') return this.state?.world3Crests || [];
    return worldId === 'world2' ? (this.state?.world2Crests || []) : (this.state?.crests || []);
  }

  isWorldUnlocked(worldId) {
    if (worldId === 'world4') return !!this.state.world4Unlocked;
    if (worldId === 'world3') return !!this.state.world3Unlocked;
    if (worldId === 'world2') return !!this.state.world2Unlocked;
    return true;
  }

  isFinalDefeatedIn(worldId = this.currentWorldId) {
    if (worldId === 'world4') return !!this.state.world4FinalBossDefeated;
    if (worldId === 'world3') return !!this.state.world3FinalBossDefeated;
    if (worldId === 'world2') return !!this.state.world2FinalBossDefeated;
    return !!this.state.finalBossDefeated;
  }

  fieldBgmFor(worldId = this.currentWorldId) {
    if (worldId === 'world4') return 'world4Field';
    if (worldId === 'world3') return 'world3Field';
    return worldId === 'world2' ? 'world2Field' : 'field';
  }

  dungeonBgmFor() {
    return this.dungeonCtx?.dungeon?.world === 'world4' ? 'world4Dungeon' : 'dungeon';
  }

  isNewMoon() {
    return this.currentWorldId === 'world3' && this.state?.moonPhase === 'new';
  }

  isHighTide() {
    return this.currentWorldId === 'world4' && this.state?.tidePhase === 'high';
  }

  createInitialState(difficultyId = 'normal') {
    const cost = GAME_CONFIG.scaleUpgradeCost(0);
    return {
      phase: 'title',
      difficulty: DIFFICULTIES[difficultyId] ? difficultyId : 'normal',
      heroSkin: this.selectedHeroSkin || 'kanahebi',
      worldId: 'world1',
      world2Unlocked: false,
      world2FinalBossDefeated: false,
      world3Unlocked: false,
      world3FinalBossDefeated: false,
      world4Unlocked: false,
      world4FinalBossDefeated: false,
      loopLevel: 0,
      loopThemeName: '',
      loopThemeAccent: null,
      moonPhase: 'full',
      tidePhase: 'low',
      lastVictoryWorld: 'world1',
      hp: GAME_CONFIG.baseMaxHP,
      maxHP: GAME_CONFIG.baseMaxHP,
      level: 1,
      xp: 0,
      xpToNext: GAME_CONFIG.xpRequired(1),
      scales: 0,
      scaleUpgradeCount: 0,
      scaleUpgradeCost: cost,
      canScaleUpgrade: false,
      levelUpReason: 'level',
      eatenBugs: 0,
      defeatedEnemies: 0,
      evolution: GAME_CONFIG.evolutionStage(1),
      isSunBasking: false,
      onSunSlab: false,
      onSunTile: false,
      isWaterBoosted: false,
      isTailDropped: false,
      inHidingSpot: false,
      isHidden: false,
      isMoltStealth: false,
      comboStep: 0,
      dodgeCdRatio: 0,
      tailWhipCdRatio: 0,
      sunBaskCdRatio: 0,
      tailDropCdRatio: 0,
      specialCdRatio: 0,
      dodgeCdLeft: 0,
      tailWhipCdLeft: 0,
      sunBaskCdLeft: 0,
      tailDropCdLeft: 0,
      specialCdLeft: 0,
      specialCds: {
        tackle: { ratio: 0, left: 0 },
        tongueHook: { ratio: 0, left: 0 },
        sunBeam: { ratio: 0, left: 0 },
        moltStealth: { ratio: 0, left: 0 },
      },
      unlockedSkills: [],
      skillLevels: { tackle: 0, tongueHook: 0, sunBeam: 0, moltStealth: 0 },
      activeSkill: null,
      crests: [],
      world2Crests: [],
      world3Crests: [],
      world4Crests: [],
      healedShrines: [],
      dungeonProgress: createEmptyDungeonProgress(),
      mapMode: 'overworld',
      currentDungeonId: null,
      currentDungeonName: null,
      currentRoomIndex: 0,
      finalBossDefeated: false,
      lastShrine: {
        worldId: 'world1',
        mode: 'overworld',
        dungeonId: null,
        roomIndex: 0,
        x: -12,
        z: 22,
        label: '草むらの祠',
      },
      respawnInfo: null,
      canManualSave: true,
      potionCharge: 1,
      potionMaxCharge: GAME_CONFIG.potionMaxCharge,
      enchantRanks: {},
      levelUpChoices: [],
      currentArea: BIOMES.meadow,
      questText: '虫を食べて成長しよう！',
      questProgress: '0 / 5',
      bossVisible: false,
      bossEnraged: false,
      bossPhase: 1,
      bossName: CREATURE_SPECS.bossCrowKing.name,
      bossHP: CREATURE_SPECS.bossCrowKing.maxHP,
      bossMaxHP: CREATURE_SPECS.bossCrowKing.maxHP,
      playSeconds: 0,
      isNewRecord: false,
      records: { ...this.meta },
      saveSummaries: getSaveSummaries(),
      stats: {
        attack: GAME_CONFIG.baseAttack,
        defense: GAME_CONFIG.baseDefense,
        speed: GAME_CONFIG.baseMoveSpeed,
        critPct: 8,
      },
      minimap: this.createMinimapPayload(),
    };
  }

  createMinimapPayload() {
    const half = GAME_CONFIG.worldHalfSize;
    const ow = this.overworld;
    const crestOrder = this.getCurrentCrestOrder();
    const ownedCrests = this.getCurrentCrests();
    return {
      mode: 'overworld',
      worldId: this.currentWorldId,
      minimapColors: ow.minimapColors,
      playerX: (this.playerPos ? this.playerPos.x : this.spawnPoint.x) / half,
      playerZ: (this.playerPos ? this.playerPos.z : this.spawnPoint.z) / half,
      playerFacing: this.playerFacing || 0,
      splitX: 4 / half,
      splitZ: -4 / half,
      pond: {
        x: ow.pond.x / half,
        z: ow.pond.z / half,
        w: (ow.pond.halfW * 2) / half,
        h: (ow.pond.halfD * 2) / half,
      },
      sunSlabs: ow.sunSlabs.map((s) => ({ x: s.x / half, z: s.z / half })),
      hidingSpots: ow.hidingSpots.map((h) => ({ x: h.x / half, z: h.z / half, type: h.type })),
      shrines: ow.saveShrines.map((s) => ({ x: s.x / half, z: s.z / half })),
      portals: [...ow.dungeonPortals, ...(ow.sealedEntrances || []).filter((p) => p.sealed)].map((p) => ({
        x: p.x / half,
        z: p.z / half,
        color: `#${p.color.toString(16).padStart(6, '0')}`,
        cleared: ownedCrests.includes(p.crestId) || false,
      })),
      worldGate: ow.worldGate ? {
        x: ow.worldGate.x / half,
        z: ow.worldGate.z / half,
        visible: !!ow.worldGate.active,
        targetWorld: ow.worldGate.targetWorld,
      } : null,
      extraGates: (ow.extraGates || []).map((g) => ({
        x: g.x / half,
        z: g.z / half,
        visible: !!g.active,
        targetWorld: g.targetWorld,
      })),
      bossArena: {
        x: ow.bossArenaCenter.x / half,
        z: ow.bossArenaCenter.z / half,
        sealed: ownedCrests.length < crestOrder.length,
      },
      dots: [],
    };
  }

  onResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  setDifficulty(diffId) {
    if (!DIFFICULTIES[diffId]) return;
    this.selectedDifficulty = diffId;
    this.state.difficulty = diffId;
    soundEngine.play('uiClick');
    this.callbacks.onStateChange(this.state);
  }

  setHeroSkin(skinId, opts = {}) {
    if (!HERO_SKINS[skinId]) return;
    const changed = this.selectedHeroSkin !== skinId || this.playerRig?.kind !== skinId;
    this.selectedHeroSkin = skinId;
    this.meta.heroSkin = skinId;
    saveMeta(this.meta);
    if (this.state) {
      this.state.heroSkin = skinId;
    }

    if (changed) {
      if (this.playerRig?.root) {
        this.dynamicRoot.remove(this.playerRig.root);
        disposeObject(this.playerRig.root);
      }
      this.playerRig = skinId === 'swordsman' ? buildBlockHeroRig() : buildKanahebiRig();
      this.dynamicRoot.add(this.playerRig.root);
      this.playerRig.root.position.set(this.playerPos.x, (this.state?.onSunSlab ? 0.48 : 0) + (this.playerY || 0), this.playerPos.z);
      this.playerRig.root.rotation.set(0, this.playerFacing || 0, 0);
      if (this.state?.evolution) this.playerRig.applyEvolution(this.state.evolution);
      this.playerRig.setTailHidden(!!this.state?.isTailDropped);
      if (this.state?.isMoltStealth) {
        this.playerRig.setOpacity(0.28, 0xa855f7);
      } else if (this.state?.isHidden) {
        this.playerRig.setOpacity(0.42, 0x166534);
      } else {
        this.playerRig.setOpacity(1, null);
      }
    }

    const skin = HERO_SKINS[skinId];
    if (!opts.silent) {
      if (this.phase === 'playing' || this.phase === 'paused') {
        soundEngine.play('skillUpgrade');
        this.spawnSlashEffect(3.4, skinId === 'swordsman' ? 0x38bdf8 : 0x4ade80, this.playerPos.x, this.playerPos.z);
        this.spawnVoxelBurst(this.playerPos.x, this.playerPos.z, skinId === 'swordsman' ? 0x38bdf8 : 0x86efac, 14);
        this.callbacks.onBanner(`${skin.icon} 主人公を『${skin.name}』にチェンジした！`);
      } else {
        soundEngine.play('uiClick');
      }
    }
    this.callbacks.onStateChange(this.state);
  }

  toggleHeroSkin() {
    const next = this.selectedHeroSkin === 'swordsman' ? 'kanahebi' : 'swordsman';
    this.setHeroSkin(next);
  }

  clearDynamicEntities() {
    for (const c of this.creatures) {
      this.dynamicRoot.remove(c.rig.root);
      disposeObject(c.rig.root);
      if (c.telegraphMesh) {
        this.dynamicRoot.remove(c.telegraphMesh);
        disposeObject(c.telegraphMesh);
      }
    }
    this.creatures = [];

    for (const d of this.drops) {
      this.dynamicRoot.remove(d.mesh);
      disposeObject(d.mesh);
    }
    this.drops = [];

    for (const e of this.effects) {
      this.dynamicRoot.remove(e.mesh);
      disposeObject(e.mesh);
    }
    this.effects = [];

    for (const h of this.hazards) {
      this.dynamicRoot.remove(h.mesh);
      disposeObject(h.mesh);
    }
    this.hazards = [];
    this.clearBossCrystals();

    if (this.activeDecoy) {
      this.dynamicRoot.remove(this.activeDecoy.mesh);
      disposeObject(this.activeDecoy.mesh);
      this.activeDecoy = null;
    }
    if (this.moltHusk) {
      this.dynamicRoot.remove(this.moltHusk.mesh);
      disposeObject(this.moltHusk.mesh);
      this.moltHusk = null;
    }
    this.grappleState = null;
  }

  resetTimers() {
    Object.keys(this.timers).forEach((k) => {
      if (k === 'specialCds') {
        this.timers.specialCds = { tackle: 0, tongueHook: 0, sunBeam: 0, moltStealth: 0 };
      } else {
        this.timers[k] = 0;
      }
    });
    this.timers.worldHazardCd = 4.0;
    this.timers.windGustCd = 5.5;
  }

  spawnBossCrystal(x, z, opts = {}) {
    const cursed = !!opts.cursed;
    const built = cursed ? buildCursedCrystal() : buildSunCrystal();
    if (!cursed && built.mat) {
      built.mat.color.setHex(0xa855f7);
      built.mat.emissive.setHex(0x6b21a8);
      built.mat.emissiveIntensity = 1.0;
    }
    built.root.position.set(x, 0, z);
    this.dynamicRoot.add(built.root);
    const cr = {
      x,
      z,
      radius: 0.95,
      cursed,
      root: built.root,
      gem: built.gem,
      phase: Math.random() * Math.PI * 2,
    };
    this.bossCrystals.push(cr);
    this.spawnSlashEffect(2.4, cursed ? 0xf43f5e : 0xa855f7, x, z);
    return cr;
  }

  clearBossCrystals() {
    for (const cr of this.bossCrystals || []) {
      this.dynamicRoot.remove(cr.root);
      disposeObject(cr.root);
    }
    this.bossCrystals = [];
  }

  updateBossCrystals(dt) {
    for (const cr of this.bossCrystals || []) {
      if (cr.gem) {
        cr.gem.rotation.y += dt * 2.4;
        cr.gem.position.y = (cr.cursed ? 1.35 : 1.25) + Math.sin(this.animClock * 4 + cr.phase) * 0.16;
      }
    }
  }

  populateTitleCreatures() {
    this.clearDynamicEntities();
    this.spawnCreature('ant', -16, 13, 5);
    this.spawnCreature('ant', -11, 14, 5);
    this.spawnCreature('pillbug', -15, 19, 5);
    this.spawnCreature('pillbug', -10, 17, 4);
    this.spawnCreature('grasshopper', -17, 17, 5);
    this.spawnCreature('goldenBeetle', -12, 12, 4);
  }

  // ============================================================
  // ゲーム開始・ロード・セーブ・復帰・タイトルへ
  // ============================================================
  setActiveWorld(worldId) {
    const wid = ['world2', 'world3', 'world4'].includes(worldId) ? worldId : 'world1';
    this.currentWorldId = wid;
    this.state.worldId = wid;
    this.overworld = this.overworlds[wid];
    this.overworlds.world1.root.visible = wid === 'world1';
    this.overworlds.world2.root.visible = wid === 'world2';
    this.overworlds.world3.root.visible = wid === 'world3';
    this.overworlds.world4.root.visible = wid === 'world4';
    this.spawnPoint = this.overworld.spawnPoint;
    this.bossArenaCenter = this.overworld.bossArenaCenter;
    this.bindOverworldRefs();
    this.overworlds.world1.updateBossSeal(this.state.crests);
    this.overworlds.world1.updateWorldGate(this.state.world2Unlocked);
    this.overworlds.world2.updateBossSeal(this.state.world2Crests);
    this.overworlds.world2.updateWorld3Gate(this.state.world3Unlocked);
    this.overworlds.world3.updateBossSeal(this.state.world3Crests);
    this.overworlds.world3.updateWorld4Gate(this.state.world4Unlocked);
    this.overworlds.world4.updateBossSeal(this.state.world4Crests);
    this.syncMoonVisual();
    this.syncTideVisual();
  }

  syncMoonVisual() {
    const isFull = this.state?.moonPhase !== 'new';
    const ow3 = this.overworlds?.world3;
    if (ow3 && ow3.updateMoonPhase) {
      ow3.updateMoonPhase(isFull);
    }
    if (this.bossArenaCtx?.updateMoonPhase) {
      this.bossArenaCtx.updateMoonPhase(isFull);
    }
  }

  updateMoonPhase(dt) {
    if (this.currentWorldId !== 'world3') return;
    this.moonClock = (this.moonClock || 0) + dt;
    const cycle = MOON_CYCLE.fullSeconds + MOON_CYCLE.newSeconds;
    const t = this.moonClock % cycle;
    const next = t < MOON_CYCLE.fullSeconds ? 'full' : 'new';
    if (next !== this.state.moonPhase) {
      this.state.moonPhase = next;
      this.syncMoonVisual();
      this.callbacks.onBanner(next === 'full'
        ? '🌕 満月！月光が森を照らし、満月の扉・月の仕掛けが反応する！'
        : '🌑 新月… 静かな闇が訪れ、新月の扉・極脱皮の力が強まる！');
      this.callbacks.onStateChange(this.state);
    }
  }

  syncTideVisual() {
    const ow4 = this.overworlds?.world4;
    if (!ow4 || !ow4.updateTideVisual) return;
    if (this.bossArenaCtx?.updateTideVisual) {
      const cyc = TIDE_CYCLE.lowSeconds + TIDE_CYCLE.highSeconds;
      const tt = (this.tideClock || 0) % cyc;
      this.bossArenaCtx.updateTideVisual(tt < TIDE_CYCLE.lowSeconds ? 0 : 1);
    }
    const cycle = TIDE_CYCLE.lowSeconds + TIDE_CYCLE.highSeconds;
    const t = (this.tideClock || 0) % cycle;
    // 切り替わり前後2秒でなめらかに水位を上下させる
    let level;
    if (t < TIDE_CYCLE.lowSeconds - 2) level = 0;
    else if (t < TIDE_CYCLE.lowSeconds) level = (t - (TIDE_CYCLE.lowSeconds - 2)) / 2;
    else if (t < cycle - 2) level = 1;
    else level = 1 - (t - (cycle - 2)) / 2;
    ow4.updateTideVisual(level);
  }

  updateTidePhase(dt) {
    if (this.currentWorldId !== 'world4') return;
    // 大イワガニ王 第4形態『潮汐の嵐』では潮汐が2倍速になる
    const storm = this.mapMode === 'bossArena'
      && this.creatures.some((c) => c.spec.kind === 'bossRockCrabKing' && c.bossPhase >= 4);
    this.tideClock = (this.tideClock || 0) + dt * (storm ? 2 : 1);
    const cycle = TIDE_CYCLE.lowSeconds + TIDE_CYCLE.highSeconds;
    const t = this.tideClock % cycle;
    const next = t < TIDE_CYCLE.lowSeconds ? 'low' : 'high';
    this.syncTideVisual();
    if (next !== this.state.tidePhase) {
      this.state.tidePhase = next;
      if (this.mapMode !== 'bossArena') {
        this.callbacks.onBanner(next === 'high'
          ? '🌊 満ち潮！浮きブイが浮上し、大波に気をつけろ！'
          : '🏖️ 引き潮！海底の岩道と宝箱があらわれた！');
      }
      this.callbacks.onStateChange(this.state);
    }
  }

  switchWorld(targetWorldId, opts = {}) {
    const wid = ['world2', 'world3', 'world4'].includes(targetWorldId) ? targetWorldId : 'world1';
    if (wid === 'world2' && !this.state.world2Unlocked) {
      this.callbacks.onBanner('🔒 ワールド1の最終ボス『大カラス王』をたおすと解放されます');
      return false;
    }
    if (wid === 'world3' && !this.state.world3Unlocked) {
      this.callbacks.onBanner('🔒 ワールド2の最終ボス『大トンビ王』をたおすと解放されます');
      return false;
    }
    if (wid === 'world4' && !this.state.world4Unlocked) {
      this.callbacks.onBanner('🔒 ワールド3の最終ボス『大フクロウ王』をたおすと解放されます');
      return false;
    }
    if (this.timers.transitionLock > 0 && !opts.force) return false;
    const prevWorldId = this.currentWorldId;
    this.timers.transitionLock = 0.65;
    if (this.callbacks.onFade) this.callbacks.onFade(true);
    soundEngine.play('worldWarp');

    const doSwitch = () => {
      this.clearDungeonScene();
      this.clearBossArenaScene();
      this.clearDynamicEntities();
      this.mapMode = 'overworld';
      this.currentDungeonId = null;
      this.currentRoomIndex = 0;
      this.state.mapMode = 'overworld';
      this.state.currentDungeonId = null;
      this.state.currentDungeonName = null;
      this.bossIntroShown = false;
      this.finalBossSpawned = false;
      this.setActiveWorld(wid);

      let sp = { x: -14, z: 16 };
      if (wid === 'world1' && opts.toGate) sp = { x: 17.5, z: -25.5 };
      if (wid === 'world2' && opts.toGate && prevWorldId === 'world3') sp = { x: -3, z: -27.5 };
      if (wid === 'world3' && opts.toGate && prevWorldId === 'world4') sp = { x: -3, z: -27.5 };
      if (wid === 'world3') {
        this.state.moonPhase = 'full';
        this.moonClock = 0;
        this.syncMoonVisual();
      }
      if (wid === 'world4') {
        this.state.tidePhase = 'low';
        this.tideClock = 0;
        this.syncTideVisual();
      }
      this.playerPos = { x: sp.x, z: sp.z };
      this.playerY = 0;
      this.playerFacing = 0;
      this.playerRig.root.position.set(sp.x, 0, sp.z);
      this.playerRig.root.rotation.y = 0;
      this.timers.portalCooldown = 1.6;
      this.timers.shrineCooldown = 1.0;
      this.timers.worldHazardCd = 4.0;
      this.timers.windGustCd = 5.5;

      // ワールド遷移時は到着ワールドの基準祠を更新
      if (wid === 'world4') {
        this.state.lastShrine = {
          worldId: 'world4',
          mode: 'overworld',
          dungeonId: null,
          roomIndex: 0,
          x: -12,
          z: 22,
          label: '砂浜の祠',
        };
      } else if (wid === 'world3') {
        this.state.lastShrine = {
          worldId: 'world3',
          mode: 'overworld',
          dungeonId: null,
          roomIndex: 0,
          x: -12,
          z: 22,
          label: 'ほたるの祠',
        };
      } else if (wid === 'world2') {
        this.state.lastShrine = {
          worldId: 'world2',
          mode: 'overworld',
          dungeonId: null,
          roomIndex: 0,
          x: -12,
          z: 22,
          label: '竹やぶの祠',
        };
      } else {
        this.state.lastShrine = {
          worldId: 'world1',
          mode: 'overworld',
          dungeonId: null,
          roomIndex: 0,
          x: -12,
          z: 22,
          label: '草むらの祠',
        };
      }

      this.populateInitialCreatures();
      const area = this.getBiomeAtPos(sp.x, sp.z, wid);
      this.state.currentArea = area;
      this.applyAtmosphereImmediate(area);
      this.updateCameraImmediate();
      soundEngine.setBgmMode(this.fieldBgmFor(wid));
      this.updateQuestDisplay();
      this.syncStateStats();
      this.syncMinimap();
      this.saveAuto();
      this.callbacks.onBanner(wid === 'world4'
        ? '🌊 ワールド4『潮騒の磯とタイドプール』へようこそ！潮の満ち引きを味方につけろ！'
        : (wid === 'world3'
          ? '🌙 ワールド3『月影の樹海』へようこそ！満月と新月を味方につけろ！'
          : (wid === 'world2'
          ? '⛰️ ワールド2『裏山と大渓谷』へようこそ！目指せ・大トンビ王！'
            : '🏡 ワールド1『はじまりの庭』へ戻った！')));
      this.callbacks.onStateChange(this.state);
      if (this.callbacks.onFade) this.callbacks.onFade(false);
    };

    if (opts.immediate) {
      doSwitch();
    } else {
      setTimeout(doSwitch, 180);
    }
    return true;
  }

  switchWorldFromPause() {
    if (!this.state.world2Unlocked || this.isBossFightActive()) return;
    const order = ['world1', 'world2', 'world3', 'world4'].filter((w) => this.isWorldUnlocked(w));
    const idx = order.indexOf(this.currentWorldId);
    const target = order[(idx + 1) % order.length];
    this.resumeGame();
    this.switchWorld(target);
  }

  enterWorld2FromVictory() {
    this.state.world2Unlocked = true;
    this.overworlds.world1.updateWorldGate(true);
    this.state.hp = this.state.maxHP;
    this.phase = 'playing';
    this.state.phase = 'playing';
    this.lastTime = performance.now();
    this.switchWorld('world2', { immediate: true, force: true });
  }

  enterWorld3FromVictory() {
    this.state.world3Unlocked = true;
    this.overworlds.world2.updateWorld3Gate(true);
    this.state.hp = this.state.maxHP;
    this.phase = 'playing';
    this.state.phase = 'playing';
    this.lastTime = performance.now();
    this.switchWorld('world3', { immediate: true, force: true });
  }

  enterWorld4FromVictory() {
    this.state.world4Unlocked = true;
    this.overworlds.world3.updateWorld4Gate(true);
    this.state.hp = this.state.maxHP;
    this.phase = 'playing';
    this.state.phase = 'playing';
    this.lastTime = performance.now();
    this.switchWorld('world4', { immediate: true, force: true });
  }

  applyLoopCanvasFilter() {
    const theme = getLoopTheme(this.state?.loopLevel || 0);
    if (this.renderer?.domElement) {
      this.renderer.domElement.style.filter = theme ? theme.cssFilter : '';
    }
    this.state.loopThemeName = theme ? theme.name : '';
    this.state.loopThemeAccent = theme ? theme.accent : null;
  }

  enterNextLoop() {
    const nextLoop = (this.state.loopLevel || 0) + 1;
    const theme = getLoopTheme(nextLoop);
    this.clearDungeonScene();
    this.clearBossArenaScene();
    this.clearDynamicEntities();
    this.resetTimers();

    this.state.loopLevel = nextLoop;
    this.meta.bestLoopLevel = Math.max(this.meta.bestLoopLevel || 0, nextLoop);
    saveMeta(this.meta);
    this.state.records = { ...this.meta, encyclopedia: { ...this.meta.encyclopedia } };

    // 成長・技Lv・エンチャント・図鑑を引き継ぎ、紋章・ダンジョン・ボス撃破をリセット
    this.state.crests = [];
    this.state.world2Crests = [];
    this.state.world3Crests = [];
    this.state.world4Crests = [];
    this.state.finalBossDefeated = false;
    this.state.world2FinalBossDefeated = false;
    this.state.world3FinalBossDefeated = false;
    this.state.world4FinalBossDefeated = false;
    this.state.world2Unlocked = false;
    this.state.world3Unlocked = false;
    this.state.world4Unlocked = false;
    this.state.dungeonProgress = createEmptyDungeonProgress();
    this.state.healedShrines = [];
    this.state.hp = this.state.maxHP;
    this.state.potionCharge = this.state.potionMaxCharge;
    this.overworlds.world1?.updateWorldGate?.(false);
    this.overworlds.world2?.updateWorld3Gate?.(false);
    this.overworlds.world3?.updateWorld4Gate?.(false);

    this.mapMode = 'overworld';
    this.currentDungeonId = null;
    this.currentRoomIndex = 0;
    this.state.mapMode = 'overworld';
    this.state.currentDungeonId = null;
    this.state.currentDungeonName = null;
    this.setActiveWorld('world1');
    this.bossIntroShown = false;
    this.finalBossSpawned = false;
    this.activeShrineId = 'shrine_meadow';

    this.playerPos = { x: this.spawnPoint.x, z: this.spawnPoint.z };
    this.playerY = 0;
    this.playerFacing = 0.4;
    this.moveInput = { x: 0, z: 0 };
    this.playerRig.visual.visible = true;
    this.playerRig.setOpacity(1, null);
    this.playerRig.root.position.set(this.playerPos.x, 0, this.playerPos.z);
    this.playerRig.root.rotation.set(0, this.playerFacing, 0);

    this.applyLoopCanvasFilter();
    this.phase = 'playing';
    this.state.phase = 'playing';
    this.lastTime = performance.now();
    this.applyAtmosphereImmediate(BIOMES.meadow);
    this.updateCameraImmediate();
    this.populateInitialCreatures();
    this.updateQuestDisplay();
    this.syncStateStats();
    this.syncMinimap();
    this.saveAuto();
    soundEngine.play('worldWarp');
    soundEngine.setBgmMode('field');
    if (this.callbacks.onCinematic) {
      this.callbacks.onCinematic({
        theme: 'enter',
        kicker: `LOOP +${nextLoop}`,
        icon: '🔁',
        title: `異界ループ +${nextLoop}『${theme.name}』`,
        sub: '強敵・異界ギミックが解放！',
        accent: theme.accent,
        durationMs: 2100,
      });
    }
    this.callbacks.onBanner(`🔁 異界ループ +${nextLoop}『${theme.name}』へ突入！敵・報酬がパワーアップ＆上限解放！`);
    this.callbacks.onStateChange(this.state);
  }

  startNewGame(difficultyId = this.selectedDifficulty) {
    soundEngine.unlock();
    this.selectedDifficulty = DIFFICULTIES[difficultyId] ? difficultyId : 'normal';
    this.clearDungeonScene();
    this.clearBossArenaScene();
    this.clearDynamicEntities();

    this.state = this.createInitialState(this.selectedDifficulty);
    this.applyLoopCanvasFilter();
    this.state.phase = 'playing';
    this.phase = 'playing';
    this.mapMode = 'overworld';
    this.currentDungeonId = null;
    this.currentRoomIndex = 0;
    this.setActiveWorld('world1');
    this.playElapsed = 0;
    this.bossIntroShown = false;
    this.finalBossSpawned = false;
    this.activeShrineId = 'shrine_meadow';

    this.playerPos = { x: this.spawnPoint.x, z: this.spawnPoint.z };
    this.playerY = 0;
    this.playerFacing = 0.4;
    this.moveInput = { x: 0, z: 0 };
    this.resetTimers();

    this.playerRig.visual.visible = true;
    this.playerRig.setOpacity(1, null);
    this.playerRig.applyEvolution(this.state.evolution);
    this.playerRig.setTailHidden(false);
    this.playerRig.root.position.set(this.playerPos.x, 0, this.playerPos.z);
    this.playerRig.root.rotation.set(0, this.playerFacing, 0);
    this.targetRing.visible = false;
    this.compassArrow.visible = false;
    this.applyAtmosphereImmediate(BIOMES.meadow);
    this.updateCameraImmediate();

    this.populateInitialCreatures();
    this.updateQuestDisplay();
    this.syncStateStats();
    this.syncMinimap();
    this.saveAuto();
    soundEngine.setBgmMode('field');
    const diff = this.currentDifficulty;
    this.callbacks.onBanner(`${diff.icon} 難易度：${diff.name} — はじまりの草むら`);
    this.callbacks.onStateChange(this.state);
  }

  buildSaveSnapshot() {
    const inBossArena = this.mapMode === 'bossArena';
    const altarExit = this.overworld?.bossArenaPortal?.exitPos || { x: 16.5, z: -11.0 };
    const locLabel = inBossArena
      ? 'ボス祭壇前'
      : (this.mapMode === 'dungeon'
        ? (this.state.currentDungeonName || 'ダンジョン')
        : this.state.currentArea.name);
    return {
      difficulty: this.state.difficulty,
      playSeconds: Math.floor(this.playElapsed),
      level: this.state.level,
      xp: this.state.xp,
      maxHP: this.state.maxHP,
      hp: Math.max(1, this.state.hp),
      scales: this.state.scales,
      scaleUpgradeCount: this.state.scaleUpgradeCount,
      potionCharge: this.state.potionCharge,
      eatenBugs: this.state.eatenBugs,
      defeatedEnemies: this.state.defeatedEnemies,
      enchantRanks: { ...this.state.enchantRanks },
      unlockedSkills: [...this.state.unlockedSkills],
      skillLevels: { ...this.state.skillLevels },
      activeSkill: this.state.activeSkill,
      crests: [...this.state.crests],
      world2Crests: [...this.state.world2Crests],
      world3Crests: [...this.state.world3Crests],
      world4Crests: [...this.state.world4Crests],
      healedShrines: [...(this.state.healedShrines || [])],
      worldId: this.currentWorldId,
      world2Unlocked: !!this.state.world2Unlocked,
      world2FinalBossDefeated: !!this.state.world2FinalBossDefeated,
      world3Unlocked: !!this.state.world3Unlocked,
      world3FinalBossDefeated: !!this.state.world3FinalBossDefeated,
      world4Unlocked: !!this.state.world4Unlocked,
      world4FinalBossDefeated: !!this.state.world4FinalBossDefeated,
      loopLevel: Math.max(0, Math.floor(this.state.loopLevel || 0)),
      dungeonProgress: this.state.dungeonProgress,
      location: {
        worldId: this.currentWorldId,
        mode: inBossArena ? 'overworld' : this.mapMode,
        dungeonId: inBossArena ? null : this.currentDungeonId,
        roomIndex: inBossArena ? 0 : this.currentRoomIndex,
        x: inBossArena ? altarExit.x : this.playerPos.x,
        z: inBossArena ? altarExit.z : this.playerPos.z,
        label: locLabel,
      },
      lastShrine: { ...this.state.lastShrine },
      finalBossDefeated: !!this.state.finalBossDefeated,
    };
  }

  saveAuto() {
    saveGameSlot('auto', this.buildSaveSnapshot());
    this.state.saveSummaries = getSaveSummaries();
  }

  saveManual() {
    if (this.isBossFightActive()) {
      this.callbacks.onBanner('⚠️ ボス戦中はセーブできません');
      return false;
    }
    const ok = saveGameSlot('manual', this.buildSaveSnapshot());
    this.state.saveSummaries = getSaveSummaries();
    if (ok) {
      soundEngine.play('shrine');
      this.callbacks.onBanner('💾 手動セーブしました！');
    } else {
      this.callbacks.onBanner('⚠️ セーブに失敗しました');
    }
    this.callbacks.onStateChange(this.state);
    return ok;
  }

  loadFromSlot(slotType = 'auto') {
    const data = loadGameSlot(slotType);
    if (!data) {
      this.callbacks.onBanner('⚠️ セーブデータが見つかりません');
      return false;
    }
    soundEngine.unlock();
    this.clearDungeonScene();
    this.clearBossArenaScene();
    this.clearDynamicEntities();

    this.selectedDifficulty = DIFFICULTIES[data.difficulty] ? data.difficulty : 'normal';
    this.state = this.createInitialState(this.selectedDifficulty);
    this.state.phase = 'playing';
    this.phase = 'playing';
    this.playElapsed = data.playSeconds || 0;
    this.state.playSeconds = Math.floor(this.playElapsed);
    this.state.level = data.level;
    this.state.xp = data.xp;
    this.state.xpToNext = GAME_CONFIG.xpRequired(data.level);
    this.state.maxHP = data.maxHP;
    this.state.hp = Math.min(data.maxHP, Math.max(1, data.hp));
    this.state.scales = data.scales;
    this.state.scaleUpgradeCount = data.scaleUpgradeCount;
    this.state.potionCharge = data.potionCharge;
    this.state.eatenBugs = data.eatenBugs;
    this.state.defeatedEnemies = data.defeatedEnemies;
    this.state.enchantRanks = { ...data.enchantRanks };
    this.state.unlockedSkills = [...data.unlockedSkills];
    this.state.skillLevels = { tackle: 0, tongueHook: 0, sunBeam: 0, moltStealth: 0, ...(data.skillLevels || {}) };
    this.state.activeSkill = data.activeSkill && this.state.unlockedSkills.includes(data.activeSkill)
      ? data.activeSkill
      : (this.state.unlockedSkills[0] || null);
    this.state.crests = [...data.crests];
    this.state.world2Crests = Array.isArray(data.world2Crests) ? [...data.world2Crests] : [];
    this.state.world3Crests = Array.isArray(data.world3Crests) ? [...data.world3Crests] : [];
    this.state.world4Crests = Array.isArray(data.world4Crests) ? [...data.world4Crests] : [];
    this.state.healedShrines = Array.isArray(data.healedShrines) ? [...data.healedShrines] : [];
    this.state.world2Unlocked = !!(data.world2Unlocked || data.finalBossDefeated);
    this.state.world2FinalBossDefeated = !!data.world2FinalBossDefeated;
    this.state.world3Unlocked = !!(data.world3Unlocked || data.world2FinalBossDefeated);
    this.state.world3FinalBossDefeated = !!data.world3FinalBossDefeated;
    this.state.world4Unlocked = !!(data.world4Unlocked || data.world3FinalBossDefeated);
    this.state.world4FinalBossDefeated = !!data.world4FinalBossDefeated;
    this.state.loopLevel = Math.max(0, Math.floor(data.loopLevel || 0));
    this.applyLoopCanvasFilter();
    this.state.dungeonProgress = data.dungeonProgress;
    this.state.lastShrine = { ...data.lastShrine };
    this.state.finalBossDefeated = !!data.finalBossDefeated;
    this.state.evolution = GAME_CONFIG.evolutionStage(this.state.level);

    this.resetTimers();
    this.bossIntroShown = false;
    this.finalBossSpawned = false;
    this.moveInput = { x: 0, z: 0 };

    const loc = data.location || { worldId: 'world1', mode: 'overworld', x: -12, z: 22 };
    const wantWorld = ['world2', 'world3', 'world4'].includes(loc.worldId) ? loc.worldId : (['world2', 'world3', 'world4'].includes(data.worldId) ? data.worldId : 'world1');
    const loadWorldId = this.isWorldUnlocked(wantWorld) ? wantWorld : 'world1';
    this.setActiveWorld(loadWorldId);

    this.playerRig.visual.visible = true;
    this.playerRig.setOpacity(1, null);
    this.playerRig.applyEvolution(this.state.evolution);
    this.playerRig.setTailHidden(false);

    if (loc.mode === 'dungeon' && loc.dungeonId && this.extensions.dungeonEngine) {
      const d = this.extensions.dungeons.DUNGEONS[loc.dungeonId];
      if (d?.world) this.setActiveWorld(d.world);
      this.overworlds.world1.root.visible = false;
      this.overworlds.world2.root.visible = false;
      this.overworlds.world3.root.visible = false;
      this.overworlds.world4.root.visible = false;
      this.enterDungeonRoomImmediate(loc.dungeonId, loc.roomIndex || 0, loc.x, loc.z);
    } else {
      this.mapMode = 'overworld';
      this.currentDungeonId = null;
      this.currentRoomIndex = 0;
      this.state.mapMode = 'overworld';
      this.state.currentDungeonId = null;
      this.state.currentDungeonName = null;
      this.playerPos = { x: loc.x ?? -12, z: loc.z ?? 22 };
      this.playerY = 0;
      this.playerRig.root.position.set(this.playerPos.x, 0, this.playerPos.z);
      this.populateInitialCreatures();
      const area = this.getBiomeAtPos(this.playerPos.x, this.playerPos.z);
      this.state.currentArea = area;
      this.applyAtmosphereImmediate(area);
      this.updateCameraImmediate();
      soundEngine.setBgmMode(this.fieldBgmFor());
    }

    this.updateQuestDisplay();
    this.syncStateStats();
    this.syncMinimap();
    const wTag = this.currentWorldId === 'world4' ? 'W4 ' : (this.currentWorldId === 'world3' ? 'W3 ' : (this.currentWorldId === 'world2' ? 'W2 ' : ''));
    const cCount = this.getCurrentCrests().length;
    this.callbacks.onBanner(`📂 冒険を再開！（${wTag}Lv.${this.state.level} / 紋章 ${cCount}/4）`);
    this.callbacks.onStateChange(this.state);
    return true;
  }

  respawnAtLastShrine() {
    const sh = this.state.lastShrine || { worldId: 'world1', mode: 'overworld', x: -12, z: 22, label: '草むらの祠' };
    this.clearDungeonScene();
    this.clearBossArenaScene();
    this.clearDynamicEntities();
    this.resetTimers();
    this.moveInput = { x: 0, z: 0 };

    this.state.hp = this.state.maxHP;
    this.state.isSunBasking = false;
    this.state.isMoltStealth = false;
    this.state.isTailDropped = false;
    this.state.respawnInfo = null;
    this.playerRig.setTailHidden(false);
    this.playerRig.setOpacity(1, null);
    this.playerRig.visual.visible = true;
    this.phase = 'playing';
    this.state.phase = 'playing';
    this.bossIntroShown = false;
    this.finalBossSpawned = false;

    const targetWorld = ['world2', 'world3', 'world4'].includes(sh.worldId) && this.isWorldUnlocked(sh.worldId) ? sh.worldId : 'world1';
    this.setActiveWorld(targetWorld);

    if (sh.mode === 'dungeon' && sh.dungeonId && this.extensions.dungeonEngine) {
      const d = this.extensions.dungeons.DUNGEONS[sh.dungeonId];
      if (d?.world) this.setActiveWorld(d.world);
      this.overworlds.world1.root.visible = false;
      this.overworlds.world2.root.visible = false;
      this.overworlds.world3.root.visible = false;
      this.overworlds.world4.root.visible = false;
      this.enterDungeonRoomImmediate(sh.dungeonId, sh.roomIndex || 0, sh.x, sh.z);
    } else {
      this.mapMode = 'overworld';
      this.currentDungeonId = null;
      this.currentRoomIndex = 0;
      this.state.mapMode = 'overworld';
      this.state.currentDungeonId = null;
      this.state.currentDungeonName = null;
      this.playerPos = { x: sh.x, z: sh.z + 1.9 };
      this.playerY = 0;
      this.playerRig.root.position.set(this.playerPos.x, 0, this.playerPos.z);
      this.populateInitialCreatures();
      const area = this.getBiomeAtPos(this.playerPos.x, this.playerPos.z);
      this.state.currentArea = area;
      this.applyAtmosphereImmediate(area);
      this.updateCameraImmediate();
      soundEngine.setBgmMode(this.fieldBgmFor());
    }

    this.saveAuto();
    this.updateQuestDisplay();
    this.syncStateStats();
    this.syncMinimap();
    soundEngine.play('shrine');
    this.callbacks.onBanner(`🪨 ${sh.label} から復活しました`);
    this.callbacks.onStateChange(this.state);
  }

  returnToTitle() {
    this.clearDungeonScene();
    this.clearBossArenaScene();
    this.clearDynamicEntities();
    this.mapMode = 'overworld';
    this.currentDungeonId = null;
    this.currentRoomIndex = 0;
    this.state = this.createInitialState(this.selectedDifficulty);
    this.state.phase = 'title';
    this.phase = 'title';
    this.setActiveWorld('world1');
    this.playerPos = { x: this.spawnPoint.x, z: this.spawnPoint.z };
    this.playerY = 0;
    this.playerRig.setOpacity(1, null);
    this.playerRig.visual.visible = true;
    this.playerRig.root.position.set(this.playerPos.x, 0, this.playerPos.z);
    this.targetRing.visible = false;
    this.compassArrow.visible = false;
    this.applyAtmosphereImmediate(BIOMES.meadow);
    this.populateTitleCreatures();
    this.updateCameraImmediate();
    soundEngine.setBgmMode('none');
    this.callbacks.onStateChange(this.state);
  }

  bindOverworldRefs() {
    this.obstacles = this.overworld.obstacles;
    this.aabbObstacles = [];
    this.sunSlabs = this.overworld.sunSlabs;
    this.sunTiles = [];
    this.pond = this.overworld.pond;
    this.hidingSpots = this.overworld.hidingSpots;
    this.saveShrines = this.overworld.saveShrines;
  }

  clearDungeonScene() {
    if (this.dungeonCtx && this.dungeonCtx.root) {
      this.scene.remove(this.dungeonCtx.root);
      disposeObject(this.dungeonCtx.root);
    }
    this.dungeonCtx = null;
  }

  clearBossArenaScene() {
    if (this.bossArenaCtx && this.bossArenaCtx.root) {
      this.scene.remove(this.bossArenaCtx.root);
      disposeObject(this.bossArenaCtx.root);
    }
    this.bossArenaCtx = null;
  }

  getActiveBossArenaCenter() {
    return this.mapMode === 'bossArena' && this.bossArenaCtx
      ? this.bossArenaCtx.center
      : this.overworld?.bossArenaCenter;
  }

  isBossFightActive() {
    if (this.state.bossVisible) return true;
    if ((this.mapMode === 'dungeon' || this.mapMode === 'bossArena') && this.creatures.some((c) => c.spec.isBoss)) return true;
    return false;
  }

  togglePause() {
    if (this.phase === 'playing') {
      this.phase = 'paused';
      this.state.phase = 'paused';
      this.state.canManualSave = !this.isBossFightActive();
      this.moveInput = { x: 0, z: 0 };
      this.syncStateStats();
      soundEngine.play('uiClick');
      this.callbacks.onStateChange(this.state);
    } else if (this.phase === 'paused') {
      this.resumeGame();
    }
  }

  resumeGame() {
    if (this.phase !== 'paused') return;
    this.phase = 'playing';
    this.state.phase = 'playing';
    this.lastTime = performance.now();
    soundEngine.play('uiClick');
    this.callbacks.onStateChange(this.state);
  }

  continueEndless() {
    this.phase = 'playing';
    this.state.phase = 'playing';
    this.lastTime = performance.now();
    if (this.mapMode === 'bossArena') {
      this.exitWorldBossArena({ immediate: true, skipCinematic: true });
    }
    const isW3 = this.currentWorldId === 'world3';
    const isW2 = this.currentWorldId === 'world2';
    soundEngine.setBgmMode(this.fieldBgmFor());
    this.callbacks.onBanner(isW3
      ? '🌙 月影の樹海の冒険をつづけよう！'
      : (isW2
        ? '🦅 天空覇王として大渓谷の冒険をつづけよう！北の青いゲートからW3『月影の樹海』へ！'
        : '👑 王者として探索をつづけよう！北東の黄金ゲートからW2へ！'));
    this.spawnCreature((isW2 || isW3) ? 'rainbowBeetle' : 'goldenBeetle', -12, 12, 8);
    this.spawnCreature((isW2 || isW3) ? 'rainbowBeetle' : 'goldenBeetle', 16, 16, 8);
    this.callbacks.onStateChange(this.state);
  }

  // ============================================================
  // ダンジョン遷移（Milestone 2の dungeonEngine と連携）
  // ============================================================
  enterDungeon(dungeonId) {
    if (!this.extensions.dungeonEngine || this.timers.transitionLock > 0) return;
    const dungeon = this.extensions.dungeons?.DUNGEONS?.[dungeonId];
    const portalColor = dungeon?.badgeColor ? parseInt(dungeon.badgeColor.replace('#', ''), 16) : 0xa855f7;
    this.timers.transitionLock = 1.05;
    this.cameraZoomOffset = -3.8;
    soundEngine.play('worldWarp');
    soundEngine.play('doorOpen');
    this.spawnSlashEffect(4.2, portalColor, this.playerPos.x, this.playerPos.z);
    this.spawnVoxelBurst(this.playerPos.x, this.playerPos.z, portalColor, 20);
    if (this.callbacks.onCinematic) {
      this.callbacks.onCinematic({
        theme: 'enter',
        kicker: 'DUNGEON ENTRY',
        icon: '🌀',
        title: dungeon?.name || 'ダンジョン突入',
        sub: dungeon?.subtitle || '奥に潜むボスを討伐せよ！',
        accent: dungeon?.badgeColor || '#a855f7',
        durationMs: 1450,
      });
    }
    setTimeout(() => {
      if (this.callbacks.onFade) this.callbacks.onFade(true, 'portal');
    }, 240);
    const spawnZ = Number((5.0 * (GAME_CONFIG.dungeonRoomScale || 1)).toFixed(2));
    setTimeout(() => {
      this.enterDungeonRoomImmediate(dungeonId, 0, 0, spawnZ);
      this.cameraZoomOffset = 2.6;
      this.spawnSlashEffect(3.8, portalColor, 0, spawnZ);
      this.spawnVoxelBurst(0, spawnZ, portalColor, 14);
      this.saveAuto();
      if (this.callbacks.onFade) this.callbacks.onFade(false);
    }, 440);
  }

  enterDungeonRoom(roomIndex, fromDir) {
    if (!this.extensions.dungeonEngine || !this.currentDungeonId || this.timers.transitionLock > 0) return;
    this.timers.transitionLock = 0.45;
    if (this.callbacks.onFade) this.callbacks.onFade(true);
    const hw = GAME_CONFIG.dungeonRoomHalfW;
    const hd = GAME_CONFIG.dungeonRoomHalfD;
    const spawnMap = {
      S: { x: 0, z: hd - 2.8, facing: 0 },
      N: { x: 0, z: -(hd - 2.8), facing: Math.PI },
      E: { x: hw - 2.8, z: 0, facing: Math.PI / 2 },
      W: { x: -(hw - 2.8), z: 0, facing: -Math.PI / 2 },
    };
    const sp = spawnMap[fromDir] || spawnMap.S;
    soundEngine.play('doorOpen');
    setTimeout(() => {
      this.enterDungeonRoomImmediate(this.currentDungeonId, roomIndex, sp.x, sp.z, sp.facing);
      if (this.callbacks.onFade) this.callbacks.onFade(false);
    }, 140);
  }

  enterDungeonRoomImmediate(dungeonId, roomIndex, px, pz, facing = 0) {
    const engine = this.extensions.dungeonEngine;
    if (!engine) return;
    this.clearDungeonScene();
    this.clearBossArenaScene();
    this.clearDynamicEntities();
    this.overworlds.world1.root.visible = false;
    this.overworlds.world2.root.visible = false;
    this.overworlds.world3.root.visible = false;
    this.overworlds.world4.root.visible = false;
    this.compassArrow.visible = false;

    this.mapMode = 'dungeon';
    this.currentDungeonId = dungeonId;
    this.currentRoomIndex = roomIndex;
    this.state.mapMode = 'dungeon';
    this.state.currentDungeonId = dungeonId;
    this.state.currentRoomIndex = roomIndex;

    const ctx = engine.buildRoom(this, dungeonId, roomIndex);
    if (ctx.dungeon.world && ctx.dungeon.world !== this.currentWorldId) {
      this.currentWorldId = ctx.dungeon.world;
      this.state.worldId = ctx.dungeon.world;
      this.overworld = this.overworlds[ctx.dungeon.world];
    }
    this.dungeonCtx = ctx;
    this.scene.add(ctx.root);

    this.state.currentDungeonName = ctx.dungeon.name;
    this.state.currentArea = {
      id: dungeonId,
      name: `${ctx.dungeon.name} - ${ctx.room.name}`,
      subtitle: ctx.room.hint || ctx.dungeon.subtitle,
      badgeColor: ctx.dungeon.badgeColor,
      skyColor: ctx.dungeon.skyColor,
      fogColor: ctx.dungeon.fogColor,
      sunColor: ctx.dungeon.sunColor,
      sunIntensity: ctx.dungeon.sunIntensity,
    };

    this.obstacles = ctx.obstacles;
    this.aabbObstacles = ctx.aabbObstacles;
    this.sunSlabs = [];
    this.sunTiles = ctx.sunTiles;
    this.pond = null;
    this.hidingSpots = ctx.hidingSpots;
    this.saveShrines = ctx.saveShrines;

    // 既存セーブが沼・谷ゾーンの上に重なっていた場合は安全な岸へ退避
    const spawnR = 0.65;
    const limZ = GAME_CONFIG.dungeonRoomHalfD - 1.2;
    for (const b of this.aabbObstacles) {
      if (!b.active || b.kind !== 'chasm') continue;
      if (px + spawnR > b.minX && px - spawnR < b.maxX && pz + spawnR > b.minZ && pz - spawnR < b.maxZ) {
        const midZ = (b.minZ + b.maxZ) * 0.5;
        pz = pz >= midZ ? b.maxZ + 0.85 : b.minZ - 0.85;
        pz = Math.max(-limZ, Math.min(limZ, pz));
      }
    }

    // 訪問記録
    const prog = this.state.dungeonProgress[dungeonId];
    if (prog && !prog.visitedRooms.includes(roomIndex)) {
      prog.visitedRooms.push(roomIndex);
    }

    this.playerPos = { x: px, z: pz };
    this.playerY = 0;
    this.playerFacing = facing;
    this.playerRig.root.position.set(px, 0, pz);
    this.playerRig.root.rotation.y = facing;
    this.timers.portalCooldown = 0.8;
    this.timers.shrineCooldown = 1.0;

    this.applyAtmosphereImmediate(this.state.currentArea);
    this.updateCameraImmediate();

    const hasBoss = this.creatures.some((c) => c.spec.isBoss);
    soundEngine.setBgmMode(hasBoss ? 'boss' : this.dungeonBgmFor());
    if (ctx.room.banner) {
      this.callbacks.onBanner(ctx.room.banner);
    }
    this.updateQuestDisplay();
    this.syncStateStats();
    this.syncMinimap();
    this.callbacks.onStateChange(this.state);
  }

  exitDungeon() {
    if (this.mapMode !== 'dungeon' || this.timers.transitionLock > 0) return;
    this.timers.transitionLock = 0.95;
    const portal = this.overworld.dungeonPortals.find((p) => p.dungeonId === this.currentDungeonId);
    const ex = portal ? portal.exitPos.x : this.spawnPoint.x;
    const ez = portal ? portal.exitPos.z : this.spawnPoint.z;
    const clearedBoss = this.justClearedDungeonBoss;
    this.justClearedDungeonBoss = null;
    this.cameraZoomOffset = 3.6;
    soundEngine.play('worldWarp');
    soundEngine.play('shrine');
    this.spawnSlashEffect(4.6, 0xfacc15, this.playerPos.x, this.playerPos.z);
    this.spawnVoxelBurst(this.playerPos.x, this.playerPos.z, 0xfde047, 22);
    if (this.callbacks.onFade) this.callbacks.onFade(true, 'light');
    setTimeout(() => {
      this.clearDungeonScene();
      this.clearDynamicEntities();
      this.mapMode = 'overworld';
      this.currentDungeonId = null;
      this.currentRoomIndex = 0;
      this.state.mapMode = 'overworld';
      this.state.currentDungeonId = null;
      this.state.currentDungeonName = null;
      this.setActiveWorld(this.currentWorldId);

      this.playerPos = { x: ex, z: ez };
      this.playerY = 0;
      this.playerRig.root.position.set(ex, 0, ez);
      this.timers.portalCooldown = 1.4;
      this.timers.worldHazardCd = 4.0;
      this.timers.windGustCd = 5.5;
      this.populateInitialCreatures();
      const area = this.getBiomeAtPos(ex, ez);
      this.state.currentArea = area;
      this.applyAtmosphereImmediate(area);
      this.updateCameraImmediate();
      this.cameraZoomOffset = 4.0;
      this.spawnSlashEffect(4.6, 0xfef08a, ex, ez);
      this.spawnVoxelBurst(ex, ez, 0xfacc15, 22);
      this.saveAuto();
      soundEngine.setBgmMode(this.fieldBgmFor());
      this.updateQuestDisplay();
      this.syncStateStats();
      this.syncMinimap();
      this.callbacks.onStateChange(this.state);
      if (this.callbacks.onFade) this.callbacks.onFade(false);

      const worldIcon = this.currentWorldId === 'world4' ? '🌊' : (this.currentWorldId === 'world3' ? '🌙' : (this.currentWorldId === 'world2' ? '⛰️' : '🏡'));
      const worldTitle = this.currentWorldId === 'world4'
        ? 'W4 潮騒の磯とタイドプール'
        : (this.currentWorldId === 'world3'
          ? 'W3 月影の樹海'
          : (this.currentWorldId === 'world2' ? 'W2 裏山と大渓谷' : 'W1 はじまりの庭'));
      const sub = clearedBoss
        ? `⚔️ 撃破した『${clearedBoss.icon || ''}${clearedBoss.name}』がワールドにも現れた！`
        : `${area.name} へ帰還した！`;
      if (this.callbacks.onCinematic) {
        this.callbacks.onCinematic({
          theme: 'return',
          kicker: 'RETURN TO WORLD',
          icon: worldIcon,
          title: worldTitle,
          sub,
          accent: area.badgeColor || '#4ade80',
          durationMs: 1700,
        });
      }
      if (clearedBoss) {
        this.callbacks.onBanner(`⚔️ 撃破した『${clearedBoss.icon || ''}${clearedBoss.name}』がワールドにも現れた！いつでも再戦できるぞ！`);
      }
    }, 320);
  }

  exitDungeonFromPause() {
    if (this.mapMode === 'bossArena') {
      this.resumeGame();
      this.exitWorldBossArena();
      return;
    }
    if (this.mapMode !== 'dungeon' || this.isBossFightActive()) return;
    this.resumeGame();
    this.exitDungeon();
  }

  // ============================================================
  // ワールド最終ボス専用アリーナ遷移（乱入ゼロ・完全タイマン決戦）
  // ============================================================
  enterWorldBossArena(worldId = this.currentWorldId) {
    if (this.timers.transitionLock > 0) return;
    const wid = ['world2', 'world3', 'world4'].includes(worldId) ? worldId : 'world1';
    const cfg = BOSS_ARENA_CONFIGS[wid] || BOSS_ARENA_CONFIGS.world1;
    const isRematch = this.isFinalDefeatedIn(wid);
    const portalColor = parseInt(cfg.accent.replace('#', ''), 16) || 0xa855f7;
    this.timers.transitionLock = 1.05;
    this.cameraZoomOffset = -4.2;
    soundEngine.play('worldWarp');
    soundEngine.play('bossWarning');
    this.spawnSlashEffect(4.6, portalColor, this.playerPos.x, this.playerPos.z);
    this.spawnVoxelBurst(this.playerPos.x, this.playerPos.z, portalColor, 22);
    if (this.callbacks.onCinematic) {
      this.callbacks.onCinematic({
        theme: 'boss',
        kicker: isRematch ? 'REMATCH ARENA' : 'FINAL BOSS ARENA',
        icon: cfg.icon,
        title: cfg.name,
        sub: cfg.subtitle,
        accent: cfg.accent,
        durationMs: 1650,
      });
    }
    setTimeout(() => {
      if (this.callbacks.onFade) this.callbacks.onFade(true, 'portal');
    }, 240);
    setTimeout(() => {
      this.enterWorldBossArenaImmediate(wid);
      this.cameraZoomOffset = 3.2;
      const sp = this.bossArenaCtx?.playerSpawn || { x: 0, z: 15.5 };
      this.spawnSlashEffect(4.0, portalColor, sp.x, sp.z);
      this.spawnVoxelBurst(sp.x, sp.z, portalColor, 16);
      if (this.callbacks.onFade) this.callbacks.onFade(false);
    }, 440);
  }

  enterWorldBossArenaImmediate(worldId = this.currentWorldId) {
    const wid = ['world2', 'world3', 'world4'].includes(worldId) ? worldId : 'world1';
    const cfg = BOSS_ARENA_CONFIGS[wid] || BOSS_ARENA_CONFIGS.world1;
    const isRematch = this.isFinalDefeatedIn(wid);

    this.clearDungeonScene();
    this.clearBossArenaScene();
    this.clearDynamicEntities();
    this.overworlds.world1.root.visible = false;
    this.overworlds.world2.root.visible = false;
    this.overworlds.world3.root.visible = false;
    this.overworlds.world4.root.visible = false;
    this.compassArrow.visible = false;

    if (wid !== this.currentWorldId) {
      this.currentWorldId = wid;
      this.state.worldId = wid;
      this.overworld = this.overworlds[wid];
    }

    const ctx = buildWorldBossArena(wid);
    this.bossArenaCtx = ctx;
    this.scene.add(ctx.root);

    this.mapMode = 'bossArena';
    this.currentDungeonId = null;
    this.currentRoomIndex = 0;
    this.state.mapMode = 'bossArena';
    this.state.currentDungeonId = null;
    this.state.currentDungeonName = cfg.name;
    this.state.currentArea = {
      id: `bossArena_${wid}`,
      name: cfg.name,
      subtitle: cfg.subtitle,
      badgeColor: cfg.badgeColor,
      skyColor: cfg.skyColor,
      fogColor: cfg.fogColor,
      sunColor: cfg.sunColor,
      sunIntensity: cfg.sunIntensity,
    };

    this.obstacles = ctx.obstacles;
    this.aabbObstacles = [];
    this.sunSlabs = ctx.sunSlabs;
    this.sunTiles = [];
    this.pond = null;
    this.hidingSpots = [];
    this.saveShrines = [];

    this.playerPos = { x: ctx.playerSpawn.x, z: ctx.playerSpawn.z };
    this.playerY = 0;
    this.playerFacing = 0;
    this.moveInput = { x: 0, z: 0 };
    this.playerRig.root.position.set(ctx.playerSpawn.x, 0, ctx.playerSpawn.z);
    this.playerRig.root.rotation.set(0, 0, 0);
    this.timers.portalCooldown = 1.6;
    this.bossIntroShown = true;

    this.applyAtmosphereImmediate(this.state.currentArea);
    this.syncMoonVisual();
    this.updateCameraImmediate();

    this.spawnCreature(cfg.bossKind, ctx.bossSpawn.x, ctx.bossSpawn.z, 0.2, {
      isOverworldRematch: isRematch,
    });
    soundEngine.setBgmMode('boss');
    this.callbacks.onBanner(
      wid === 'world4'
        ? '🦀 最終ボス『大イワガニ王』との1対1決戦！連携覚醒と潮汐を味方につけろ！'
        : (wid === 'world3'
        ? '🦉 最終ボス『大フクロウ王』との1対1決戦！光と月影、全4つの技を総動員しろ！'
        : (wid === 'world2'
          ? '🦅 最終ボス『大トンビ王』との1対1決戦！真覚醒した4つの技で挑め！'
          : '👑 最終ボス『大カラス王』との1対1決戦！4つの技と石柱を総動員しろ！'))
    );
    this.updateQuestDisplay();
    this.updateDungeonBossHud();
    this.syncStateStats();
    this.syncMinimap();
    this.callbacks.onStateChange(this.state);
  }

  exitWorldBossArena(opts = {}) {
    if (this.mapMode !== 'bossArena') return;
    if (this.timers.transitionLock > 0 && !opts.immediate) return;

    const exitPos = this.overworld?.bossArenaPortal?.exitPos || { x: 16.5, z: -11.0 };
    const defeatedBoss = this.creatures.every((c) => !c.spec.isFinalBoss);

    const doExit = () => {
      this.clearBossArenaScene();
      this.clearDynamicEntities();
      this.mapMode = 'overworld';
      this.currentDungeonId = null;
      this.currentRoomIndex = 0;
      this.state.mapMode = 'overworld';
      this.state.currentDungeonId = null;
      this.state.currentDungeonName = null;
      this.state.bossVisible = false;
      this.state.bossEnraged = false;
      this.setActiveWorld(this.currentWorldId);

      this.playerPos = { x: exitPos.x, z: exitPos.z };
      this.playerY = 0;
      this.playerRig.root.position.set(exitPos.x, 0, exitPos.z);
      this.timers.portalCooldown = 1.6;
      this.timers.worldHazardCd = 4.0;
      this.timers.windGustCd = 5.5;
      this.populateInitialCreatures();
      const area = this.getBiomeAtPos(exitPos.x, exitPos.z);
      this.state.currentArea = area;
      this.applyAtmosphereImmediate(area);
      this.updateCameraImmediate();
      this.cameraZoomOffset = opts.immediate ? 0 : 4.0;
      if (!opts.immediate) {
        this.spawnSlashEffect(4.6, 0xfef08a, exitPos.x, exitPos.z);
        this.spawnVoxelBurst(exitPos.x, exitPos.z, 0xfacc15, 22);
      }
      this.saveAuto();
      soundEngine.setBgmMode(this.fieldBgmFor());
      this.updateQuestDisplay();
      this.syncStateStats();
      this.syncMinimap();
      this.callbacks.onStateChange(this.state);
      if (!opts.immediate && this.callbacks.onFade) this.callbacks.onFade(false);

      if (!opts.skipCinematic && this.callbacks.onCinematic) {
        const worldIcon = this.currentWorldId === 'world4' ? '🌊' : (this.currentWorldId === 'world3' ? '🌙' : (this.currentWorldId === 'world2' ? '⛰️' : '🏡'));
        const worldTitle = this.currentWorldId === 'world4'
          ? 'W4 潮騒の磯とタイドプール'
          : (this.currentWorldId === 'world3'
            ? 'W3 月影の樹海'
            : (this.currentWorldId === 'world2' ? 'W2 裏山と大渓谷' : 'W1 はじまりの庭'));
        const sub = defeatedBoss
          ? '🏆 決戦アリーナを制して帰還！祭壇からいつでも再戦できる！'
          : `${area.name} へ帰還した！態勢を整えて再挑戦しよう！`;
        this.callbacks.onCinematic({
          theme: 'return',
          kicker: 'RETURN TO WORLD',
          icon: worldIcon,
          title: worldTitle,
          sub,
          accent: area.badgeColor || '#4ade80',
          durationMs: 1700,
        });
      }
    };

    if (opts.immediate) {
      doExit();
      return;
    }

    this.timers.transitionLock = 0.95;
    this.cameraZoomOffset = 3.6;
    soundEngine.play('worldWarp');
    soundEngine.play('shrine');
    this.spawnSlashEffect(4.6, 0xfacc15, this.playerPos.x, this.playerPos.z);
    this.spawnVoxelBurst(this.playerPos.x, this.playerPos.z, 0xfde047, 22);
    if (this.callbacks.onFade) this.callbacks.onFade(true, 'light');
    setTimeout(doExit, 320);
  }

  // ============================================================
  // 初期スポーン
  // ============================================================
  populateInitialCreatures() {
    if (this.currentWorldId === 'world4') {
      // 白い砂浜と流木ビーチ（SW）
      for (let i = 0; i < 6; i++) this.spawnCreature('beachHopper', -16, 16, 12);
      for (let i = 0; i < 3; i++) this.spawnCreature('sandCrab', -18, 12, 10);
      for (let i = 0; i < 2; i++) this.spawnCreature('hermitCrab', -24, 18, 6);
      this.spawnCreature('rainbowBeetle', -24, 10, 5);

      // カラフルなタイドプール（NW）
      for (let i = 0; i < 4; i++) this.spawnCreature('beachHopper', -16, -16, 12);
      for (let i = 0; i < 3; i++) this.spawnCreature('starfishHunter', -16, -16, 11);
      for (let i = 0; i < 2; i++) this.spawnCreature('seaUrchin', -20, -22, 7);

      // 波しぶきの黒磯岬（SE）
      for (let i = 0; i < 3; i++) this.spawnCreature('beachHopper', 18, 16, 10);
      for (let i = 0; i < 3; i++) this.spawnCreature('seaUrchin', 18, 16, 10);
      for (let i = 0; i < 2; i++) this.spawnCreature('sandCrab', 22, 22, 8);
      this.spawnCreature('rainbowBeetle', 24, 20, 5);

      // 古びた赤灯台の断崖（NE）
      this.spawnCreature('hermitCrab', 12, -14, 4);
      this.spawnCreature('starfishHunter', 28, -10, 4);
      this.spawnCreature('seaUrchin', 20, -28, 4);
      this.spawnCreature('sandCrab', 16, -26, 4);

      this.spawnDefeatedFieldBosses();
      this.spawnLoopOverworldMix();
      return;
    }

    if (this.currentWorldId === 'world3') {
      // ほたるの茂み（SW）
      for (let i = 0; i < 6; i++) this.spawnCreature('glowBug', -16, 16, 12);
      for (let i = 0; i < 3; i++) this.spawnCreature('nightMoth', -18, 12, 10);
      for (let i = 0; i < 2; i++) this.spawnCreature('hornetScout', -24, 18, 6);
      this.spawnCreature('rainbowBeetle', -24, 10, 5);

      // 毒キノコ沼（NW）
      for (let i = 0; i < 3; i++) this.spawnCreature('glowBug', -16, -16, 12);
      for (let i = 0; i < 3; i++) this.spawnCreature('swampToad', -16, -16, 11);
      for (let i = 0; i < 2; i++) this.spawnCreature('nightSpider', -20, -22, 7);

      // 古木の森（SE）
      for (let i = 0; i < 3; i++) this.spawnCreature('glowBug', 18, 16, 10);
      for (let i = 0; i < 3; i++) this.spawnCreature('nightSpider', 18, 16, 10);
      for (let i = 0; i < 2; i++) this.spawnCreature('nightMoth', 22, 22, 8);
      this.spawnCreature('rainbowBeetle', 24, 20, 5);

      // 月の祭壇（NE）
      this.spawnCreature('nightMoth', 12, -14, 4);
      this.spawnCreature('swampToad', 28, -10, 4);
      this.spawnCreature('nightSpider', 20, -28, 4);
      this.spawnCreature('falconGuard', 16, -26, 4);

      if (this.state.world3Crests.length >= WORLD3_CREST_ORDER.length && !this.state.world3FinalBossDefeated) {
        this.spawnFinalBossIfReady();
      }
      this.spawnDefeatedFieldBosses();
      this.spawnLoopOverworldMix();
      return;
    }

    if (this.currentWorldId === 'world2') {
      // 竹やぶの谷（SW）
      for (let i = 0; i < 5; i++) this.spawnCreature('bambooBeetle', -16, 16, 12);
      for (let i = 0; i < 2; i++) this.spawnCreature('riverShrimp', -20, 18, 9);
      for (let i = 0; i < 3; i++) this.spawnCreature('bambooMantis', -18, 12, 10);
      for (let i = 0; i < 2; i++) this.spawnCreature('hornetScout', -24, 18, 6);
      this.spawnCreature('rainbowBeetle', -24, 10, 5);

      // 霧の渓流（NW）
      for (let i = 0; i < 4; i++) this.spawnCreature('riverShrimp', -16, -16, 12);
      for (let i = 0; i < 2; i++) this.spawnCreature('bambooBeetle', -16, -16, 12);
      for (let i = 0; i < 4; i++) this.spawnCreature('riverCrab', -16, -16, 11);
      for (let i = 0; i < 2; i++) this.spawnCreature('hornetScout', -20, -22, 7);

      // 雷鳴の岩山（SE）
      for (let i = 0; i < 4; i++) this.spawnCreature('thunderCicada', 18, 16, 10);
      this.spawnCreature('rainbowBeetle', 24, 20, 5);
      for (let i = 0; i < 4; i++) this.spawnCreature('viperScout', 18, 16, 10);
      for (let i = 0; i < 2; i++) this.spawnCreature('riverCrab', 22, 22, 8);

      // 大トンビの断崖（NE）
      this.spawnCreature('falconGuard', 12, -14, 4);
      this.spawnCreature('falconGuard', 28, -10, 4);
      this.spawnCreature('falconGuard', 20, -28, 4);
      this.spawnCreature('viperScout', 16, -26, 4);
      this.spawnCreature('viperScout', 26, -24, 4);

      if (this.state.world2Crests.length >= WORLD2_CREST_ORDER.length && !this.state.world2FinalBossDefeated) {
        this.spawnFinalBossIfReady();
      }
      this.spawnDefeatedFieldBosses();
      this.spawnLoopOverworldMix();
      return;
    }

    // はじまりの草むら
    for (let i = 0; i < 5; i++) this.spawnCreature('ant', -16, 16, 12);
    for (let i = 0; i < 4; i++) this.spawnCreature('pillbug', -15, 16, 12);
    for (let i = 0; i < 2; i++) this.spawnCreature('grasshopper', -10, 10, 9);
    this.spawnCreature('soldierAnt', -24, 18, 4);
    this.spawnCreature('soldierAnt', -14, 8, 4);
    this.spawnCreature('goldenBeetle', -24, 10, 5);

    // 切り株の森
    for (let i = 0; i < 4; i++) this.spawnCreature('grasshopper', -16, -16, 12);
    for (let i = 0; i < 2; i++) this.spawnCreature('pillbug', -16, -16, 12);
    for (let i = 0; i < 4; i++) this.spawnCreature('spider', -16, -16, 11);
    for (let i = 0; i < 2; i++) this.spawnCreature('centipede', -20, -22, 7);

    // 日向ぼっこ岩場
    for (let i = 0; i < 3; i++) this.spawnCreature('grasshopper', 18, 16, 10);
    this.spawnCreature('goldenBeetle', 24, 20, 5);
    for (let i = 0; i < 3; i++) this.spawnCreature('centipede', 16, 16, 10);
    for (let i = 0; i < 3; i++) this.spawnCreature('snake', 22, 18, 8);

    // カラスのなわばり
    this.spawnCreature('crowScout', 12, -14, 4);
    this.spawnCreature('crowScout', 28, -10, 4);
    this.spawnCreature('snake', 16, -26, 4);

    // 4紋章が揃っている＆未撃破なら最終ボスを出現させる
    if (this.state.crests.length >= CREST_ORDER.length && !this.state.finalBossDefeated) {
      this.spawnFinalBossIfReady();
    }
    this.spawnDefeatedFieldBosses();
    this.spawnLoopOverworldMix();
  }

  spawnLoopOverworldMix() {
    const sc = getLoopScaling(this.state?.loopLevel || 0);
    if (sc.extraOverworldSpawns <= 0) return;
    const mixPool = this.currentWorldId === 'world4'
      ? ['nightSpider', 'swampToad', 'falconGuard', 'viperScout', 'hornetScout', 'riverCrab']
      : (this.currentWorldId === 'world3'
      ? ['soldierAnt', 'spider', 'bambooMantis', 'riverCrab', 'viperScout', 'hornetScout']
      : (this.currentWorldId === 'world2'
        ? ['nightSpider', 'nightMoth', 'swampToad', 'crowScout', 'snake', 'soldierAnt']
          : ['bambooMantis', 'riverCrab', 'hornetScout', 'nightSpider', 'nightMoth', 'swampToad']));
    const zones = [
      [-18, -16],
      [18, 16],
      [18, -18],
      [-20, 14],
    ];
    for (let i = 0; i < sc.extraOverworldSpawns; i++) {
      const kind = mixPool[(i + sc.loopLevel) % mixPool.length];
      const [zx, zz] = zones[i % zones.length];
      this.spawnCreature(kind, zx, zz, 9);
    }
  }

  spawnDefeatedFieldBosses() {
    if (this.mapMode !== 'overworld') return;
    const spots = OVERWORLD_DEFEATED_BOSS_SPOTS[this.currentWorldId] || [];
    const curCrests = this.getCurrentCrests();
    for (const entry of spots) {
      const prog = this.state.dungeonProgress?.[entry.dungeonId];
      if (!(prog?.bossDefeated || curCrests.includes(entry.crestId))) continue;
      if (this.creatures.some((c) => c.rematchDungeonId === entry.dungeonId)) continue;
      let sx = entry.x;
      let sz = entry.z;
      const dxp = sx - this.playerPos.x;
      const dzp = sz - this.playerPos.z;
      const pd = Math.hypot(dxp, dzp);
      if (pd < 9.5) {
        const nx = pd > 0.01 ? dxp / pd : 1;
        const nz = pd > 0.01 ? dzp / pd : 0;
        sx = Math.max(-30, Math.min(30, this.playerPos.x + nx * 11));
        sz = Math.max(-30, Math.min(30, this.playerPos.z + nz * 11));
      }
      for (const sp of entry.spawns) {
        this.spawnCreature(sp.kind, sx + (sp.dx || 0), sz, 0.2, {
          twinRole: sp.twinRole,
          isOverworldRematch: true,
          rematchDungeonId: entry.dungeonId,
        });
      }
    }
  }

  spawnFinalBossIfReady() {
    // ワールド最終ボスは専用アリーナ（bossArena）内に出現する
  }

  spawnCreature(kind, cx, cz, spread = 0, opts = {}) {
    const spec = CREATURE_SPECS[kind];
    if (!spec) return null;
    let px = cx;
    let pz = cz;
    if (spread > 0) {
      for (let i = 0; i < 12; i++) {
        const tx = this.clampWorld(cx + (Math.random() * 2 - 1) * spread);
        const tz = this.clampWorld(cz + (Math.random() * 2 - 1) * spread);
        if (!this.collidesObstacle(tx, tz, spec.radius + 0.5)) {
          px = tx;
          pz = tz;
          break;
        }
      }
    }
    const diff = this.currentDifficulty;
    const loopSc = getLoopScaling(this.state?.loopLevel || 0);
    const isElite = !spec.isPrey && !spec.isBoss && loopSc.loopLevel >= 1 && (opts.isElite ?? (Math.random() < loopSc.eliteChance));
    const hpMult = spec.isPrey ? 1.0 : diff.enemyHpMult * loopSc.hpMult * (spec.isBoss ? loopSc.bossHpMult : 1.0) * (isElite ? 2.4 : 1.0);
    const atkMult = spec.isPrey ? 1.0 : diff.enemyAtkMult * loopSc.atkMult * (isElite ? 1.25 : 1.0);
    const maxHP = Math.max(1, Math.round(spec.maxHP * hpMult));
    const effectiveAttack = Math.max(0, Math.round(spec.attack * atkMult));

    const rig = buildCreatureRig(kind, spec.isPrey, spec.isBoss);
    if (isElite) {
      rig.root.scale.setScalar(1.32);
      const eliteRing = new THREE.Mesh(
        new THREE.TorusGeometry(Math.max(0.7, spec.radius * 0.92), 0.08, 6, 16),
        new THREE.MeshBasicMaterial({ color: loopSc.theme?.tintHex || 0xf97316, transparent: true, opacity: 0.85 })
      );
      eliteRing.rotation.x = Math.PI / 2;
      eliteRing.position.y = 0.08;
      rig.root.add(eliteRing);
    }
    rig.root.position.set(px, 0, pz);
    this.dynamicRoot.add(rig.root);

    const entity = {
      spec,
      rig,
      x: px,
      z: pz,
      y: 0,
      homeX: px,
      homeZ: pz,
      facing: opts.facing ?? Math.random() * Math.PI * 2,
      hp: maxHP,
      maxHP,
      effectiveAttack,
      isElite,
      loopSpeedMult: spec.isPrey ? 1.0 : loopSc.speedMult,
      kbX: 0,
      kbZ: 0,
      wanderX: 0,
      wanderZ: 0,
      wanderTimer: 0,
      attackCd: opts.initialCd ?? 0.6,
      telegraphLeft: 0,
      telegraphMesh: null,
      telegraphTargetX: 0,
      telegraphTargetZ: 0,
      telegraphRadius: 2.3,
      enragedTriggered: false,
      bossAttackCount: 0,
      bossPhase: 1,
      bossTimer: 0,
      airborne: kind === 'bossGreatSpider' || kind === 'bossGiantToad' || kind === 'bossEagleGeneral' || kind === 'bossMoonSpider' || kind === 'giantSeagull' || (kind === 'bossTwinCrow' && opts.twinRole === 'hover'),
      highAltitude: kind === 'bossGiantToad' || kind === 'bossEagleGeneral' || kind === 'bossMoonSpider',
      requiresLv3Hook: kind === 'bossMoonSpider',
      burrowed: kind === 'giantMoray',
      armorActive: kind === 'antCaptain' || kind === 'giantMantis' || kind === 'giantRiverCrab'
        || kind === 'bossQueenAnt' || kind === 'bossCrowKing' || kind === 'bossHornetQueen' || kind === 'bossKiteKing'
        || kind === 'sporeToad' || kind === 'bossVenomToad'
        || kind === 'giantSandCrab' || kind === 'bossHermitFortress' || kind === 'bossSpinyLobster' || kind === 'bossMantisShrimp' || kind === 'bossRockCrabKing',
      requiresLv2Tackle: kind === 'giantRiverCrab' || kind === 'bossHornetQueen' || kind === 'bossKiteKing' || kind === 'giantSandCrab' || kind === 'bossMantisShrimp',
      requiresLv3Tackle: kind === 'bossVenomToad' || kind === 'bossHermitFortress' || kind === 'bossSpinyLobster' || kind === 'bossRockCrabKing',
      requiresLv2Beam: kind === 'bossGoldenSnake' || kind === 'bossOctopusMonk' || kind === 'glowJelly',
      darkBarrier: kind === 'bossGoldenSnake' || kind === 'bossMoonSpider' || kind === 'bossOctopusMonk' || kind === 'glowJelly',
      shadowVeil: kind === 'bossGreatMoth' || kind === 'bossShadowOwl' || kind === 'bossOwlKing',
      moonInvuln: false,
      diveState: null,
      gimmickShield: kind === 'bossBlueSnake' || kind === 'bossGiantToad' || kind === 'bossEagleGeneral' || kind === 'bossGreatMoth' || kind === 'bossMoonSpider' || kind === 'bossShadowOwl' || kind === 'bossOwlKing' || kind === 'giantMoray' || kind === 'giantSeagull' || (kind === 'bossTwinCrow' && opts.twinRole !== 'hover'),
      darkBarrierTimer: 0,
      novaCd: 11.0,
      twinRole: opts.twinRole || 'swoop',
      isOverworldRematch: !!opts.isOverworldRematch,
      rematchDungeonId: opts.rematchDungeonId || null,
      stunTimer: 0,
      breakImmuneTimer: 0,
      breakDamageTaken: 0,
      hitFlashLeft: 0,
      animPhase: Math.random() * Math.PI * 2,
      hopY: 0,
      aiState: 'wander',
      suspicion: 0,
      lastKnownX: px,
      lastKnownZ: pz,
      searchTimer: 0,
      flankSign: Math.random() < 0.5 ? -1 : 1,
      summonCount: 0,
    };
    if (entity.isOverworldRematch && rig.bossAuraMesh) {
      rig.bossAuraMesh.visible = true;
    }
    if (kind === 'giantMoray') {
      // 巣穴に潜んだ状態で開始（フック/抜け殻で引きずり出す）
      rig.body.visible = false;
      if (rig.moundMesh) rig.moundMesh.visible = true;
    }
    this.creatures.push(entity);
    return entity;
  }

  // ============================================================
  // 入力・ステータス・アクションAPI
  // ============================================================
  setMoveInput(x, z) {
    const len = Math.hypot(x, z);
    if (len > 1) {
      this.moveInput.x = x / len;
      this.moveInput.z = z / len;
    } else if (len < 0.08) {
      this.moveInput.x = 0;
      this.moveInput.z = 0;
    } else {
      this.moveInput.x = x;
      this.moveInput.z = z;
    }
  }

  get cooldownFactor() {
    const rank = this.state.enchantRanks.sunBlessing || 0;
    return Math.max(0.45, Math.pow(0.80, rank));
  }

  synergyUnlocked(id) {
    return synergyUnlocked(id, this.state?.world4Crests || []);
  }

  tideResonance() {
    return tideResonanceMults(
      this.synergyUnlocked('tideResonance'),
      this.currentWorldId === 'world4',
      this.state?.tidePhase,
    );
  }

  get effectiveMoveSpeed() {
    const rank = this.state.enchantRanks.swiftLegs || 0;
    let s = GAME_CONFIG.baseMoveSpeed * (1 + rank * 0.15);
    if (this.state.isSunBasking) s *= 1.25;
    if (this.state.isTailDropped) s *= 1.20;
    if (this.state.isWaterBoosted) s *= 1.15;
    if (this.state.isMoltStealth) s *= 1.25;
    if (this.timers.slowTimer > 0) s *= 0.55;
    s *= this.tideResonance().speedMult; // 連携『潮汐共鳴』満ち潮で速度UP
    return s;
  }

  get effectiveAttack() {
    const rank = this.state.enchantRanks.sharpFangs || 0;
    const lvBonus = (this.state.level - 1) * 3.8;
    let a = (GAME_CONFIG.baseAttack + lvBonus) * (1 + rank * 0.25);
    if (this.state.isSunBasking) a *= 1.35;
    a *= this.tideResonance().attackMult; // 連携『潮汐共鳴』引き潮で威力UP
    return a;
  }

  get effectiveDefense() {
    const rank = this.state.enchantRanks.toughScales || 0;
    return GAME_CONFIG.baseDefense + (this.state.level - 1) * 1.1 + rank * 2;
  }

  get effectiveAttackRange() {
    return GAME_CONFIG.baseAttackRange * (0.9 + this.state.evolution.scale * 0.16);
  }

  get effectiveMagnetRadius() {
    const rank = this.state.enchantRanks.bigAppetite || 0;
    return GAME_CONFIG.baseMagnetRadius + rank * 1.6;
  }

  get critChance() {
    const rank = this.state.enchantRanks.criticalBite || 0;
    return Math.min(0.85, 0.08 + rank * 0.22);
  }

  syncStateStats() {
    this.state.stats = {
      attack: Math.round(this.effectiveAttack),
      defense: Math.round(this.effectiveDefense),
      speed: Number(this.effectiveMoveSpeed.toFixed(1)),
      critPct: Math.round(this.critChance * 100),
    };
    const cost = GAME_CONFIG.scaleUpgradeCost(this.state.scaleUpgradeCount);
    this.state.scaleUpgradeCost = cost;
    this.state.canScaleUpgrade = this.state.scales >= cost;
  }

  unlockSpecialSkill(skillId, level = 1) {
    if (!SPECIAL_SKILLS[skillId]) return;
    const prevLv = this.getSkillLevel(skillId);
    const nextLv = Math.max(prevLv, level);
    if (!this.state.skillLevels) {
      this.state.skillLevels = { tackle: 0, tongueHook: 0, sunBeam: 0, moltStealth: 0 };
    }
    this.state.skillLevels[skillId] = nextLv;
    if (!this.state.unlockedSkills.includes(skillId)) {
      this.state.unlockedSkills.push(skillId);
      this.state.unlockedSkills.sort((a, b) => SPECIAL_SKILL_ORDER.indexOf(a) - SPECIAL_SKILL_ORDER.indexOf(b));
    }
    this.state.activeSkill = skillId;
    const sk = SPECIAL_SKILLS[skillId];
    if (nextLv >= 3 && prevLv < 3) {
      soundEngine.play('skillUpgrade');
      this.spawnSlashEffect(5.6, 0xc4b5fd, this.playerPos.x, this.playerPos.z);
      this.callbacks.onBanner(`🌙 スペシャル技が極覚醒！『${sk.icon} ${sk.lv3Name || sk.lv2Name} (Lv.3)』を習得！`);
      this.emitFloatingText(`${sk.icon} ${sk.lv3Name || sk.lv2Name}！`, this.playerPos.x, 2.4, this.playerPos.z, '#e0e7ff', true);
    } else if (nextLv >= 2 && prevLv < 2) {
      soundEngine.play('skillUpgrade');
      this.spawnSlashEffect(4.8, 0xfacc15, this.playerPos.x, this.playerPos.z);
      this.callbacks.onBanner(`✨ スペシャル技が真覚醒！『${sk.icon} ${sk.lv2Name} (Lv.2)』を習得！`);
      this.emitFloatingText(`${sk.icon} ${sk.lv2Name}！`, this.playerPos.x, 2.3, this.playerPos.z, '#fde047', true);
    } else if (prevLv < 1) {
      soundEngine.play('crestGet');
      this.spawnSlashEffect(4.2, 0xfacc15, this.playerPos.x, this.playerPos.z);
      this.callbacks.onBanner(`🌟 新しいスペシャル技『${sk.icon} ${sk.name}』を習得！`);
      this.emitFloatingText(`${sk.icon} ${sk.name} 習得！`, this.playerPos.x, 2.2, this.playerPos.z, sk.color, true);
    }
    this.saveAuto();
    this.callbacks.onStateChange(this.state);
  }

  selectSpecialSkill(skillId) {
    if (!this.state.unlockedSkills.includes(skillId)) return;
    this.state.activeSkill = skillId;
    soundEngine.play('uiClick');
    this.callbacks.onStateChange(this.state);
  }

  cycleSpecialSkill() {
    if (this.state.unlockedSkills.length <= 1) return;
    const idx = this.state.unlockedSkills.indexOf(this.state.activeSkill);
    const next = (idx + 1) % this.state.unlockedSkills.length;
    this.selectSpecialSkill(this.state.unlockedSkills[next]);
  }

  triggerSpecialSkill(skillId = null) {
    const sid = skillId || this.state.activeSkill;
    if (this.phase !== 'playing' || !sid) return;
    if (this.extensions.skills) {
      this.extensions.skills.triggerSpecialSkill(this, sid);
    }
  }

  triggerBasicAttack() {
    if (this.phase !== 'playing' || this.timers.attackCd > 0 || this.grappleState) return;

    // ダンジョンの鏡を回転させる判定
    if (this.mapMode === 'dungeon' && this.extensions.dungeonEngine) {
      if (this.extensions.dungeonEngine.rotateMirrorNearPlayer(this)) {
        this.timers.attackCd = GAME_CONFIG.attackCooldown;
        this.timers.biteAnim = 0.2;
        return;
      }
    }

    this.timers.attackCd = GAME_CONFIG.attackCooldown;
    this.state.comboStep = (this.state.comboStep % 3) + 1;
    this.timers.comboReset = GAME_CONFIG.comboResetTime;

    const wasMolt = this.state.isMoltStealth;
    if (wasMolt) {
      this.endMoltStealth();
    }
    this.timers.hiddenBreak = GAME_CONFIG.hiddenBreakDuration;

    const nearest = this.findNearestCreature(this.effectiveAttackRange + 2.3);
    if (nearest && !nearest.airborne && !nearest.burrowed) {
      const dx = nearest.x - this.playerPos.x;
      const dz = nearest.z - this.playerPos.z;
      if (Math.hypot(dx, dz) > 0.05) {
        this.playerFacing = Math.atan2(-dx, -dz);
      }
    }

    const fwdX = -Math.sin(this.playerFacing);
    const fwdZ = -Math.cos(this.playerFacing);
    const stepped = this.resolveMovement(this.playerPos.x, this.playerPos.z, fwdX * 0.45, fwdZ * 0.45, 0.65);
    this.playerPos.x = stepped.x;
    this.playerPos.z = stepped.z;

    const isFinisher = this.state.comboStep === 3;
    this.timers.biteAnim = 0.22;
    if (isFinisher) {
      this.timers.spinAnim = 0.28;
      this.spawnSlashEffect(this.effectiveAttackRange * 1.15, 0xfacc15, this.playerPos.x, this.playerPos.z);
      soundEngine.play('tailWhip');
    } else {
      this.spawnBiteArcEffect(fwdX, fwdZ);
      soundEngine.play('bite');
    }

    const range = isFinisher ? this.effectiveAttackRange * 1.25 : this.effectiveAttackRange;
    const mult = isFinisher ? 1.45 : (this.state.comboStep === 2 ? 1.15 : 1.0);
    const hitInfo = this.performMeleeHit(
      this.playerPos.x + fwdX * (isFinisher ? 0.4 : 1.0),
      this.playerPos.z + fwdZ * (isFinisher ? 0.4 : 1.0),
      range * (isFinisher ? 0.95 : 0.72),
      mult,
      isFinisher ? 9.5 : 4.5,
      isFinisher ? 0.15 : 0,
      { fromShadow: wasMolt }
    );
    if (hitInfo.hit && (isFinisher || hitInfo.crit || hitInfo.backstab)) {
      this.timers.hitStop = 0.032;
    }
  }

  triggerDodge() {
    if (this.phase !== 'playing' || this.timers.dodgeCd > 0 || this.grappleState) return;
    // 連携覚醒『潮風の残像回避』: ひなたぼっこ中／直後のかいひ強化
    const afterimage = this.synergyUnlocked('tideAfterimage')
      && (this.state.isSunBasking || (this.timers.sunBaskGrace || 0) > 0);
    this.timers.dodgeCd = GAME_CONFIG.dodgeCooldown * this.cooldownFactor * (afterimage ? 0.7 : 1);
    this.timers.dodgeActive = GAME_CONFIG.dodgeDuration * (afterimage ? 1.6 : 1);
    this.timers.afterimageDodge = afterimage ? this.timers.dodgeActive : 0;
    this.timers.invuln = Math.max(this.timers.invuln, this.timers.dodgeActive + (afterimage ? 0.5 : 0.14));
    if (afterimage) {
      this.emitFloatingText('🌬️ 連携・潮風の残像回避！', this.playerPos.x, 2.2, this.playerPos.z, '#a5f3fc', true);
      this.spawnSlashEffect(2.6, 0x67e8f9, this.playerPos.x, this.playerPos.z);
    }

    const len = Math.hypot(this.moveInput.x, this.moveInput.z);
    if (len > 0.15) {
      this.dodgeDir = { x: this.moveInput.x / len, z: this.moveInput.z / len };
      this.playerFacing = Math.atan2(-this.dodgeDir.x, -this.dodgeDir.z);
    } else {
      this.dodgeDir = { x: -Math.sin(this.playerFacing), z: -Math.cos(this.playerFacing) };
    }
    soundEngine.play('dodge');
    this.spawnVoxelBurst(this.playerPos.x, this.playerPos.z, 0xe2e8f0, 6);
  }

  triggerTailWhip() {
    if (this.phase !== 'playing' || this.timers.tailWhipCd > 0 || this.grappleState) return;
    const wasMolt = this.state.isMoltStealth;
    if (wasMolt) this.endMoltStealth();
    this.timers.hiddenBreak = GAME_CONFIG.hiddenBreakDuration;
    this.timers.tailWhipCd = GAME_CONFIG.tailWhipCooldown * this.cooldownFactor;
    this.timers.spinAnim = 0.36;

    const whipRank = this.state.enchantRanks.whipTail || 0;
    const penalty = this.state.isTailDropped ? 0.65 : 1.0;
    const range = (GAME_CONFIG.tailWhipRange + whipRank * 0.65) * penalty;
    const mult = (GAME_CONFIG.tailWhipDamageMultiplier + whipRank * 0.35) * penalty;

    this.spawnSlashEffect(range, 0x38bdf8, this.playerPos.x, this.playerPos.z);
    soundEngine.play('tailWhip');
    this.cameraShake = Math.max(this.cameraShake, 0.25);
    const hitInfo = this.performMeleeHit(this.playerPos.x, this.playerPos.z, range, mult, 13.0, 0.20, { fromShadow: wasMolt });
    if (hitInfo.hit) this.timers.hitStop = 0.036;
  }

  triggerSunBask() {
    if (this.phase !== 'playing' || this.timers.sunBaskCd > 0) return;
    const sunlit = this.state.onSunSlab || this.state.onSunTile;
    this.timers.sunBaskCd = GAME_CONFIG.sunBaskCooldown * this.cooldownFactor;
    this.timers.sunBaskActive = GAME_CONFIG.sunBaskDuration + (sunlit ? 2.0 : 0);
    this.timers.sunBaskTick = 0;
    this.state.isSunBasking = true;
    soundEngine.play('sunBask');
    this.spawnSlashEffect(2.8, 0xfacc15, this.playerPos.x, this.playerPos.z);
    const isSword = this.state.heroSkin === 'swordsman';
    this.emitFloatingText(
      isSword
        ? (sunlit ? '✨ 聖剣フルチャージ！' : '✨ 剣に光をチャージ！')
        : (sunlit ? '☀️ ひなた大強化！' : '☀️ ひなたぼっこ！'),
      this.playerPos.x, 1.8, this.playerPos.z, '#facc15', true
    );
    // 周囲の闇のベール（ステルス中のボス等）を光で暴く！
    for (const c of this.creatures) {
      if (c.shadowVeil && Math.hypot(c.x - this.playerPos.x, c.z - this.playerPos.z) <= 9.5) {
        c.shadowVeil = false;
        c.gimmickShield = false;
        c.bossTimer = 0;
        this.applyBossBreak(c, 2.6, { brokeGimmick: true });
        soundEngine.play('shatter');
        this.spawnSlashEffect(4.6, 0xfef08a, c.x, c.z);
        this.callbacks.onBanner(`☀️ 光の力で『${c.spec.name}』の闇のベールを暴いた！今だ！`);
        this.emitFloatingText('☀️ 姿が暴かれた！', c.x, 3.2, c.z, '#fef08a', true);
      }
    }
  }

  triggerTailDrop() {
    if (this.phase !== 'playing' || this.timers.tailDropCd > 0) return;
    this.timers.tailDropCd = GAME_CONFIG.tailDropCooldown * this.cooldownFactor;
    this.timers.tailRegrow = GAME_CONFIG.tailRegrowDuration;
    this.state.isTailDropped = true;
    this.playerRig.setTailHidden(true);

    if (this.activeDecoy) {
      this.dynamicRoot.remove(this.activeDecoy.mesh);
      disposeObject(this.activeDecoy.mesh);
    }
    const isSword = this.state.heroSkin === 'swordsman';
    const decoyMesh = isSword ? buildScarecrowDecoy() : buildTailDecoy();
    decoyMesh.position.set(this.playerPos.x, 0, this.playerPos.z);
    this.dynamicRoot.add(decoyMesh);
    this.activeDecoy = {
      mesh: decoyMesh,
      x: this.playerPos.x,
      z: this.playerPos.z,
      remaining: GAME_CONFIG.tailDropDecoyDuration,
      wiggle: 0,
    };

    this.dodgeDir = { x: -Math.sin(this.playerFacing), z: -Math.cos(this.playerFacing) };
    this.timers.dodgeActive = 0.22;
    this.timers.invuln = Math.max(this.timers.invuln, 1.4);
    soundEngine.play('tailDrop');
    this.spawnVoxelBurst(this.playerPos.x, this.playerPos.z, isSword ? 0xf97316 : 0xd4b483, 8);
    this.emitFloatingText(isSword ? '🪵 かかしデコイ設置！' : '✂️ しっぽ切り！おとり設置', this.playerPos.x, 1.8, this.playerPos.z, '#fde047', true);
  }

  endMoltStealth() {
    this.timers.moltStealth = 0;
    this.state.isMoltStealth = false;
    this.playerRig.setOpacity(isPlayerStealthHidden(this) ? 0.44 : 1, null);
  }

  triggerPotion() {
    if (this.phase !== 'playing' || this.state.potionCharge <= 0 || this.state.hp >= this.state.maxHP) return;
    this.state.potionCharge -= 1;
    const heal = Math.max(25, Math.floor(this.state.maxHP * GAME_CONFIG.potionHealRatio * this.currentDifficulty.healMult));
    this.healPlayer(heal);
    soundEngine.play('potion');
    this.spawnSlashEffect(1.8, 0x4ade80, this.playerPos.x, this.playerPos.z);
  }

  triggerScaleUpgrade() {
    if (this.phase !== 'playing') return;
    const cost = GAME_CONFIG.scaleUpgradeCost(this.state.scaleUpgradeCount);
    if (this.state.scales < cost) return;
    this.state.scales -= cost;
    this.state.scaleUpgradeCount += 1;
    this.state.potionCharge = Math.min(this.state.potionMaxCharge, this.state.potionCharge + 1);
    this.healPlayer(Math.floor(this.state.maxHP * GAME_CONFIG.scaleUpgradeHealRatio));
    soundEngine.play('scalePowerup');
    this.spawnSlashEffect(3.4, 0x38bdf8, this.playerPos.x, this.playerPos.z);
    this.spawnVoxelBurst(this.playerPos.x, this.playerPos.z, 0x38bdf8, 12);
    this.emitFloatingText('💎 ウロコ覚醒！', this.playerPos.x, 2.0, this.playerPos.z, '#38bdf8', true);
    this.openEnchantmentSelection('scale');
  }

  openEnchantmentSelection(reason) {
    const maxRank = GAME_CONFIG.maxEnchantRankFor(this.state.loopLevel || 0);
    const available = ENCHANTMENTS.filter((e) => (this.state.enchantRanks[e.id] || 0) < maxRank);
    if (available.length === 0) {
      this.state.maxHP += 25;
      this.healPlayer(25);
      this.state.potionCharge = Math.min(this.state.potionMaxCharge, this.state.potionCharge + 1);
      soundEngine.play('sunBask');
      this.emitFloatingText('✨ 全パワーMAX！HP上限+25！', this.playerPos.x, 2.1, this.playerPos.z, '#fde047', true);
      this.callbacks.onBanner(`✨ 全パワーアップがMAX(Lv.${maxRank})！最大HP+25＆ポーション回復！`);
      this.syncStateStats();
      this.callbacks.onStateChange(this.state);
      return;
    }
    const shuffled = [...available].sort(() => Math.random() - 0.5);
    this.state.levelUpChoices = shuffled.slice(0, 3);
    this.state.levelUpReason = reason;
    this.phase = 'levelUpSelection';
    this.state.phase = 'levelUpSelection';
    this.moveInput = { x: 0, z: 0 };
    this.syncStateStats();
    this.callbacks.onStateChange(this.state);
  }

  selectEnchantment(id) {
    if (this.phase !== 'levelUpSelection') return;
    const enc = ENCHANTMENTS.find((e) => e.id === id);
    if (!enc) return;
    const maxRank = GAME_CONFIG.maxEnchantRankFor(this.state.loopLevel || 0);
    this.state.enchantRanks[id] = Math.min(maxRank, (this.state.enchantRanks[id] || 0) + 1);
    if (id === 'toughScales') {
      this.state.maxHP += 30;
      this.state.hp = Math.min(this.state.maxHP, this.state.hp + 30);
    }
    this.state.levelUpChoices = [];
    this.phase = 'playing';
    this.state.phase = 'playing';
    this.lastTime = performance.now();
    soundEngine.play('sunBask');
    this.emitFloatingText(`✨ ${enc.title} 習得！`, this.playerPos.x, 2.0, this.playerPos.z, enc.accent, true);
    this.syncStateStats();
    if (!this.checkLevelUp()) {
      this.callbacks.onStateChange(this.state);
    }
  }

  // ============================================================
  // メインフレーム更新ループ
  // ============================================================
  loop(now) {
    requestAnimationFrame(this.loop);
    const rawDt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.animClock += rawDt;

    if (this.phase === 'title') {
      this.animatePlayer(false);
      for (const c of this.creatures) {
        c.animPhase += rawDt * 8.0;
        this.updatePreyAI(c, rawDt);
        this.syncCreatureVisual(c);
      }
      this.updateAmbientMotes(rawDt);
      const sway = Math.sin(this.animClock * 0.55) * 2.4;
      this.camera.position.set(this.playerPos.x + sway, 8.2, this.playerPos.z + 8.6);
      this.camera.lookAt(this.playerPos.x, 0.5, this.playerPos.z);
      this.renderer.render(this.scene, this.camera);
      return;
    }

    if (this.phase === 'playing') {
      if (this.timers.hitStop > 0) {
        this.timers.hitStop = Math.max(0, this.timers.hitStop - rawDt);
        this.renderer.render(this.scene, this.camera);
        return;
      }

      let dt = rawDt;
      if (this.timers.victoryDelay > 0) {
        this.timers.victoryDelay = Math.max(0, this.timers.victoryDelay - rawDt);
        dt = rawDt * 0.35;
        if (this.timers.victoryDelay === 0) {
          this.finalizeVictory();
          this.renderer.render(this.scene, this.camera);
          return;
        }
      } else if (this.timers.bossSlowMo > 0) {
        this.timers.bossSlowMo = Math.max(0, this.timers.bossSlowMo - rawDt);
        dt = rawDt * 0.25;
      }

      this.playElapsed += dt;
      this.state.playSeconds = Math.floor(this.playElapsed);
      this.updateCooldowns(dt);
      this.updatePlayer(dt);
      if (this.extensions.skills) this.extensions.skills.updateActiveSkills(this, dt);
      this.updateLandmarks(dt);
      if (this.mapMode === 'dungeon' && this.extensions.dungeonEngine) {
        this.extensions.dungeonEngine.updateDungeonRoom(this, dt);
      }
      this.updateTailDecoy(dt);
      this.updateBossCrystals(dt);
      this.updateCreatures(dt);
      this.updateHazards(dt);
      this.updateDrops(dt);
      this.updateEffects(dt);
      this.updateAmbientMotes(dt);
      this.updateMoonPhase(dt);
      this.updateTidePhase(dt);
      if (this.mapMode === 'overworld') {
        if (this.currentWorldId === 'world2' || this.currentWorldId === 'world4') {
          this.updateOverworldHazards(dt);
        }
        this.updateRespawns(dt);
        this.updateAreaAndBoss(dt);
      } else if (this.mapMode === 'bossArena') {
        if (this.currentWorldId === 'world3' && this.state.currentArea) {
          const lerpRate = Math.min(1, dt * 2.2);
          const isNew = this.state.moonPhase === 'new';
          const moonSunMult = isNew ? (this.state.isSunBasking ? 0.85 : 0.48) : 1.25;
          const targetSunInt = this.state.currentArea.sunIntensity * moonSunMult;
          this.sunLight.intensity += (targetSunInt - this.sunLight.intensity) * lerpRate;
          if (this.ambientLight) {
            const targetAmb = isNew ? (this.state.isSunBasking ? 0.56 : 0.38) : 0.62;
            this.ambientLight.intensity += (targetAmb - this.ambientLight.intensity) * lerpRate;
          }
        }
        this.updateDungeonBossHud();
        if (this.timers.victoryDelay <= 0) {
          const hasBoss = this.creatures.some((c) => c.spec.isBoss);
          soundEngine.setBgmMode(hasBoss ? 'boss' : this.fieldBgmFor());
        }
      } else {
        this.updateDungeonBossHud();
      }
      this.updateIndicators();
      this.updateCamera(dt);

      this.timers.hudSync += rawDt;
      if (this.timers.hudSync >= 0.06) {
        this.timers.hudSync = 0;
        this.syncStateStats();
        this.syncMinimap();
        this.callbacks.onStateChange(this.state);
      }
    }

    this.renderer.render(this.scene, this.camera);
  }

  updateCooldowns(dt) {
    const t = this.timers;
    t.attackCd = Math.max(0, t.attackCd - dt);
    t.biteAnim = Math.max(0, t.biteAnim - dt);
    t.spinAnim = Math.max(0, t.spinAnim - dt);
    t.invuln = Math.max(0, t.invuln - dt);
    t.splashCd = Math.max(0, t.splashCd - dt);
    t.hiddenBreak = Math.max(0, t.hiddenBreak - dt);
    t.portalCooldown = Math.max(0, t.portalCooldown - dt);
    t.shrineCooldown = Math.max(0, t.shrineCooldown - dt);
    t.transitionLock = Math.max(0, t.transitionLock - dt);
    t.sealHintCd = Math.max(0, t.sealHintCd - dt);
    t.slowTimer = Math.max(0, t.slowTimer - dt);

    if (t.waterBoost > 0) {
      t.waterBoost = Math.max(0, t.waterBoost - dt);
      this.state.isWaterBoosted = t.waterBoost > 0;
    }
    if (t.comboReset > 0) {
      t.comboReset = Math.max(0, t.comboReset - dt);
      if (t.comboReset === 0) this.state.comboStep = 0;
    }

    const sunlit = this.state.onSunSlab || this.state.onSunTile;
    const sunCdMult = sunlit ? 2.0 : 1.0;
    t.dodgeCd = Math.max(0, t.dodgeCd - dt);
    t.tailWhipCd = Math.max(0, t.tailWhipCd - dt);
    t.sunBaskCd = Math.max(0, t.sunBaskCd - dt * sunCdMult);
    if (t.lingeringLight > 0) {
      t.lingeringLight = Math.max(0, t.lingeringLight - dt);
      for (const c of this.creatures) {
        if (c.shadowVeil && Math.hypot(c.x - this.playerPos.x, c.z - this.playerPos.z) <= 10.5) {
          c.shadowVeil = false;
          c.gimmickShield = false;
          c.bossTimer = 0;
          this.applyBossBreak(c, 2.4, { brokeGimmick: true });
          soundEngine.play('shatter');
          this.emitFloatingText('☀️ 極光の残光で暴いた！', c.x, 3.2, c.z, '#fef08a', true);
        }
      }
    }
    t.tailDropCd = Math.max(0, t.tailDropCd - dt);
    if (!t.specialCds) t.specialCds = { tackle: 0, tongueHook: 0, sunBeam: 0, moltStealth: 0 };
    if (!this.state.specialCds) this.state.specialCds = {};

    const cf = this.cooldownFactor;
    for (const sid of SPECIAL_SKILL_ORDER) {
      const sk = SPECIAL_SKILLS[sid];
      const rate = (sid === 'sunBeam' && sunlit) ? 1.5 : 1.0;
      t.specialCds[sid] = Math.max(0, (t.specialCds[sid] || 0) - dt * rate);
      const maxCd = Math.max(0.1, (sk?.cooldown || 5) * cf);
      this.state.specialCds[sid] = {
        ratio: Math.min(1, t.specialCds[sid] / maxCd),
        left: Math.ceil(t.specialCds[sid]),
      };
    }

    this.state.dodgeCdRatio = Math.min(1, t.dodgeCd / (GAME_CONFIG.dodgeCooldown * cf));
    this.state.tailWhipCdRatio = Math.min(1, t.tailWhipCd / (GAME_CONFIG.tailWhipCooldown * cf));
    this.state.sunBaskCdRatio = Math.min(1, t.sunBaskCd / (GAME_CONFIG.sunBaskCooldown * cf));
    this.state.tailDropCdRatio = Math.min(1, t.tailDropCd / (GAME_CONFIG.tailDropCooldown * cf));
    this.state.dodgeCdLeft = Math.ceil(t.dodgeCd);
    this.state.tailWhipCdLeft = Math.ceil(t.tailWhipCd);
    this.state.sunBaskCdLeft = Math.ceil(t.sunBaskCd);
    this.state.tailDropCdLeft = Math.ceil(t.tailDropCd);

    const activeSid = this.state.activeSkill;
    if (activeSid && this.state.specialCds[activeSid]) {
      t.specialCd = t.specialCds[activeSid];
      this.state.specialCdRatio = this.state.specialCds[activeSid].ratio;
      this.state.specialCdLeft = this.state.specialCds[activeSid].left;
    } else {
      t.specialCd = 0;
      this.state.specialCdRatio = 0;
      this.state.specialCdLeft = 0;
    }

    t.synergyHookWindow = Math.max(0, (t.synergyHookWindow || 0) - dt);
    t.sunBaskGrace = Math.max(0, (t.sunBaskGrace || 0) - dt);
    t.afterimageDodge = Math.max(0, (t.afterimageDodge || 0) - dt);
    if (t.sunBaskActive > 0) {
      t.sunBaskGrace = 2.0; // ひなたぼっこ直後の残像回避受付
      t.sunBaskActive = Math.max(0, t.sunBaskActive - dt);
      t.sunBaskTick += dt;
      if (t.sunBaskTick >= 1.0) {
        t.sunBaskTick = 0;
        const bonus = sunlit ? 1.35 : 1.0;
        this.healPlayer(Math.max(4, Math.floor((this.state.maxHP / 18) * bonus * this.currentDifficulty.healMult)));
      }
      if (t.sunBaskActive === 0) this.state.isSunBasking = false;
    }

    if (t.tailRegrow > 0) {
      t.tailRegrow = Math.max(0, t.tailRegrow - dt);
      if (t.tailRegrow === 0) {
        this.state.isTailDropped = false;
        this.playerRig.setTailHidden(false);
        this.emitFloatingText('🦎 しっぽ再生！', this.playerPos.x, 1.5, this.playerPos.z, '#86efac', false);
      }
    }

    if (t.moltStealth > 0) {
      t.moltStealth = Math.max(0, t.moltStealth - dt);
      if (t.moltStealth === 0) {
        this.endMoltStealth();
      }
    }
  }

  updateLandmarks(dt) {
    // 隠れ場所チェック
    const spot = findActiveHidingSpot(this.playerPos.x, this.playerPos.z, this.hidingSpots);
    const wasInHide = this.state.inHidingSpot;
    this.state.inHidingSpot = !!spot;
    const isHiddenNow = isPlayerStealthHidden(this);
    this.state.isHidden = isHiddenNow;
    if (spot && !wasInHide && this.timers.hiddenBreak <= 0) {
      this.emitFloatingText('🌿 かくれ中', this.playerPos.x, 1.7, this.playerPos.z, '#86efac', false);
    }

    // 透明度更新（ステルス中は半透明・脱皮ステルス中は紫透明）
    if (this.state.isMoltStealth) {
      this.playerRig.setOpacity(0.28, 0xa855f7);
    } else if (isHiddenNow) {
      this.playerRig.setOpacity(0.42, 0x166534);
    } else {
      this.playerRig.setOpacity(1, null);
    }

    // セーブの祠（各祠につき初回のみHP30%回復、2回目以降はセーブ＆復活地点登録のみ）
    if (!Array.isArray(this.state.healedShrines)) this.state.healedShrines = [];
    for (const sh of this.saveShrines) {
      if (sh.crystal) {
        sh.crystal.rotation.y += dt * 1.4;
        sh.crystal.position.y = 1.85 + Math.sin(this.animClock * 3) * 0.14;
      }
      const dist = Math.hypot(this.playerPos.x - sh.x, this.playerPos.z - sh.z);
      if (dist <= sh.radius && this.timers.shrineCooldown <= 0) {
        const canFirstHeal = !this.state.healedShrines.includes(sh.id) && this.state.hp < this.state.maxHP;
        const changed = this.activeShrineId !== sh.id || canFirstHeal;
        if (changed) {
          this.activeShrineId = sh.id;
          this.timers.shrineCooldown = 5.0;
          let healed = 0;
          if (canFirstHeal) {
            this.state.healedShrines.push(sh.id);
            const healAmt = Math.max(15, Math.floor(this.state.maxHP * 0.30));
            const before = this.state.hp;
            this.state.hp = Math.min(this.state.maxHP, this.state.hp + healAmt);
            healed = this.state.hp - before;
          }
          this.state.lastShrine = {
            worldId: this.currentWorldId,
            mode: this.mapMode,
            dungeonId: this.currentDungeonId,
            roomIndex: this.currentRoomIndex,
            x: sh.x,
            z: sh.z,
            label: sh.label,
          };
          if (this.mapMode === 'dungeon' && this.currentDungeonId) {
            this.state.dungeonProgress[this.currentDungeonId].shrineActivated = true;
          }
          this.saveAuto();
          soundEngine.play('shrine');
          this.spawnSlashEffect(3.0, 0x38bdf8, sh.x, sh.z);
          if (healed > 0) {
            this.emitFloatingText(`💾 ${sh.label} セーブ＆初回HP+${healed}！`, sh.x, 2.3, sh.z, '#7dd3fc', true);
            this.callbacks.onBanner(`🪨 ${sh.label} でセーブ！（初回ボーナス HP30%回復）`);
          } else {
            this.emitFloatingText(`💾 ${sh.label} セーブ＆復活地点登録`, sh.x, 2.3, sh.z, '#7dd3fc', true);
            this.callbacks.onBanner(`🪨 ${sh.label} でセーブ＆復活地点を登録しました`);
          }
        }
      }
    }

    // 日向ぼっこ岩（オーバーワールド）
    const wasOnSlab = this.state.onSunSlab;
    let onSlab = false;
    for (const slab of this.sunSlabs) {
      if (Math.hypot(this.playerPos.x - slab.x, this.playerPos.z - slab.z) <= slab.radius) {
        onSlab = true;
        break;
      }
    }
    this.state.onSunSlab = onSlab;
    if (onSlab) {
      if (!wasOnSlab) {
        this.emitFloatingText('☀️ ポカポカ岩！ゆっくり回復', this.playerPos.x, 1.7, this.playerPos.z, '#fde047', false);
      }
      this.timers.sunSlabTick += dt;
      if (this.timers.sunSlabTick >= 1.25) {
        this.timers.sunSlabTick = 0;
        if (this.state.hp < this.state.maxHP) this.healPlayer(3);
        this.spawnVoxelBurst(this.playerPos.x, this.playerPos.z, 0xfef08a, 2);
      }
    } else {
      this.timers.sunSlabTick = 0;
    }

    // 太陽タイル（ダンジョン内）
    let onSunTile = false;
    for (const st of this.sunTiles) {
      if (Math.abs(this.playerPos.x - st.x) <= 1.65 && Math.abs(this.playerPos.z - st.z) <= 1.65) {
        onSunTile = true;
        break;
      }
    }
    this.state.onSunTile = onSunTile;

    // キラキラ池（オーバーワールド）
    if (this.pond) {
      const inPond =
        Math.abs(this.playerPos.x - this.pond.x) <= this.pond.halfW &&
        Math.abs(this.playerPos.z - this.pond.z) <= this.pond.halfD;
      if (inPond) {
        const wasBoosted = this.state.isWaterBoosted;
        this.timers.waterBoost = 2.6;
        this.state.isWaterBoosted = true;
        if (!wasBoosted) {
          this.emitFloatingText('💧 みずあびスピードUP！', this.playerPos.x, 1.6, this.playerPos.z, '#38bdf8', false);
        }
        if (this.timers.splashCd <= 0 && Math.hypot(this.moveInput.x, this.moveInput.z) > 0.15) {
          this.timers.splashCd = 0.32;
          soundEngine.play('splash');
          this.spawnVoxelBurst(this.playerPos.x, this.playerPos.z, 0x7dd3fc, 4);
        }
      }
    }

    // オーバーワールド専用：ダンジョン入口ポータル・ワールドゲート・最終ボス封印バリア
    if (this.mapMode === 'overworld') {
      if (this.timers.portalCooldown <= 0 && this.timers.transitionLock <= 0) {
        let enteredDungeon = false;
        for (const p of this.overworld.dungeonPortals) {
          if (Math.hypot(this.playerPos.x - p.x, this.playerPos.z - p.z) <= p.radius) {
            this.enterDungeon(p.dungeonId);
            enteredDungeon = true;
            break;
          }
        }
        for (const p of (this.overworld.sealedEntrances || [])) {
          if (p.sealed && Math.hypot(this.playerPos.x - p.x, this.playerPos.z - p.z) <= p.radius) {
            if (this.timers.sealHintCd <= 0) {
              this.timers.sealHintCd = 2.6;
              soundEngine.play('switchFail');
              this.callbacks.onBanner(`🔒 『${p.name}』は潮の封印で閉ざされている…（近日開放）`);
            }
            break;
          }
        }
        const gates = [this.overworld.worldGate, ...(this.overworld.extraGates || [])];
        for (const gate of gates) {
          if (enteredDungeon) break;
          if (gate && gate.active && Math.hypot(this.playerPos.x - gate.x, this.playerPos.z - gate.z) <= gate.radius) {
            this.switchWorld(gate.targetWorld, { toGate: true });
            break;
          }
        }
      }

      // 4紋章が揃っていない間、ボスアリーナ封印で押し戻す
      const curCrests = this.getCurrentCrests();
      const curOrder = this.getCurrentCrestOrder();
      if (curCrests.length < curOrder.length) {
        const bc = this.overworld.bossArenaCenter;
        const dist = Math.hypot(this.playerPos.x - bc.x, this.playerPos.z - bc.z);
        const minD = this.overworld.bossArenaRadius + 0.85;
        if (dist < minD) {
          const ux = dist > 0.01 ? (this.playerPos.x - bc.x) / dist : -1;
          const uz = dist > 0.01 ? (this.playerPos.z - bc.z) / dist : 1;
          this.playerPos.x = bc.x + ux * minD;
          this.playerPos.z = bc.z + uz * minD;
          if (this.timers.sealHintCd <= 0) {
            this.timers.sealHintCd = 2.6;
            soundEngine.play('switchFail');
            this.callbacks.onBanner(`🔒 4つのダンジョンの紋章を集めよう！（現在 ${curCrests.length}/4）`);
          }
        }
      } else if (this.timers.portalCooldown <= 0 && this.timers.transitionLock <= 0) {
        const bp = this.overworld.bossArenaPortal;
        if (bp && Math.hypot(this.playerPos.x - bp.x, this.playerPos.z - bp.z) <= bp.radius) {
          this.enterWorldBossArena(this.currentWorldId);
        }
      }
    } else if (this.mapMode === 'bossArena' && this.bossArenaCtx?.exitPortal) {
      if (this.timers.portalCooldown <= 0 && this.timers.transitionLock <= 0) {
        const ep = this.bossArenaCtx.exitPortal;
        if (Math.hypot(this.playerPos.x - ep.x, this.playerPos.z - ep.z) <= ep.radius) {
          this.exitWorldBossArena();
        }
      }
    }
  }

  updateOverworldHazards(dt) {
    if (this.timers.victoryDelay > 0) return;
    const areaId = this.state.currentArea?.id;
    if (this.currentWorldId === 'world4') {
      // 満ち潮の大波ハザード（予告円→波しぶき）
      if (this.state.tidePhase === 'high') {
        this.timers.worldHazardCd -= dt;
        if (this.timers.worldHazardCd <= 0) {
          this.timers.worldHazardCd = 5.2 + Math.random() * 2.6;
          const lx = this.clampWorld(this.playerPos.x + (Math.random() * 2 - 1) * 2.4);
          const lz = this.clampWorld(this.playerPos.z + (Math.random() * 2 - 1) * 2.4);
          soundEngine.play('splash');
          this.spawnHazard(lx, lz, 2.6, 1.15, Math.round(92 * this.currentDifficulty.enemyAtkMult), 0x06b6d4);
        }
      }
      return;
    }
    if (areaId === 'thunderCrag') {
      this.timers.worldHazardCd -= dt;
      if (this.timers.worldHazardCd <= 0) {
        this.timers.worldHazardCd = 4.6 + Math.random() * 2.4;
        const lx = this.clampWorld(this.playerPos.x + (Math.random() * 2 - 1) * 2.2);
        const lz = this.clampWorld(this.playerPos.z + (Math.random() * 2 - 1) * 2.2);
        soundEngine.play('thunder');
        this.spawnHazard(lx, lz, 2.35, 1.15, Math.round(78 * this.currentDifficulty.enemyAtkMult), 0xfacc15);
      }
    } else if (areaId === 'kiteCliff') {
      const bc = this.overworld.bossArenaCenter;
      const inArena = Math.hypot(this.playerPos.x - bc.x, this.playerPos.z - bc.z) <= this.overworld.bossArenaRadius + 0.5;
      if (!inArena) {
        this.timers.windGustCd -= dt;
        if (this.timers.windGustCd <= 0) {
          this.timers.windGustCd = 6.0 + Math.random() * 2.5;
          const canResist = this.state.isMoltStealth && this.getSkillLevel('moltStealth') >= 2;
          if (!canResist && !this.grappleState) {
            soundEngine.play('windGust');
            const next = this.resolveMovement(this.playerPos.x, this.playerPos.z, -2.6, 2.6, 0.65);
            this.playerPos.x = next.x;
            this.playerPos.z = next.z;
            this.emitFloatingText('🌪️ 強風！', this.playerPos.x, 1.9, this.playerPos.z, '#fdba74', false);
          }
        }
      }
    }
  }

  updatePlayer(dt) {
    let moved = false;

    if (this.grappleState) {
      this.grappleState.progress += dt / this.grappleState.duration;
      const t = Math.min(1, this.grappleState.progress);
      this.playerPos.x = this.grappleState.sx + (this.grappleState.tx - this.grappleState.sx) * t;
      this.playerPos.z = this.grappleState.sz + (this.grappleState.tz - this.grappleState.sz) * t;
      this.playerY = Math.sin(t * Math.PI) * 1.15;
      moved = true;
      if (t >= 1) {
        this.playerY = 0;
        this.grappleState = null;
      }
    } else if (this.timers.tackleActive > 0) {
      this.timers.tackleActive = Math.max(0, this.timers.tackleActive - dt);
      const spd = GAME_CONFIG.tackleSpeed * dt;
      const next = this.resolveMovement(this.playerPos.x, this.playerPos.z, this.tackleDir.x * spd, this.tackleDir.z * spd, 0.65);
      this.playerPos.x = next.x;
      this.playerPos.z = next.z;
      this.playerFacing = Math.atan2(-this.tackleDir.x, -this.tackleDir.z);
      moved = true;
    } else if (this.timers.dodgeActive > 0) {
      this.timers.dodgeActive = Math.max(0, this.timers.dodgeActive - dt);
      const spd = this.effectiveMoveSpeed * GAME_CONFIG.dodgeSpeedMultiplier * ((this.timers.afterimageDodge || 0) > 0 ? 1.35 : 1) * dt;
      const next = this.resolveMovement(this.playerPos.x, this.playerPos.z, this.dodgeDir.x * spd, this.dodgeDir.z * spd, 0.65);
      this.playerPos.x = next.x;
      this.playerPos.z = next.z;
      moved = true;
    } else if (Math.hypot(this.moveInput.x, this.moveInput.z) > 0.08) {
      const spd = this.effectiveMoveSpeed * dt;
      const next = this.resolveMovement(this.playerPos.x, this.playerPos.z, this.moveInput.x * spd, this.moveInput.z * spd, 0.65);
      this.playerPos.x = next.x;
      this.playerPos.z = next.z;
      const targetAngle = Math.atan2(-this.moveInput.x, -this.moveInput.z);
      this.playerFacing = lerpAngle(this.playerFacing, targetAngle, Math.min(1, dt * 14));
      moved = true;
    }

    const baseY = (this.state.onSunSlab ? 0.48 : 0) + this.playerY;
    this.playerRig.root.position.set(this.playerPos.x, baseY, this.playerPos.z);
    if (this.timers.spinAnim > 0) {
      const p = this.timers.spinAnim / 0.36;
      this.playerRig.root.rotation.y = this.playerFacing + p * Math.PI * 2;
    } else {
      this.playerRig.root.rotation.y = this.playerFacing;
    }

    if (this.timers.invuln > 0 && this.timers.dodgeActive <= 0 && this.timers.tackleActive <= 0 && !this.state.isMoltStealth) {
      this.playerRig.visual.visible = Math.floor(this.animClock * 26) % 2 === 0;
    } else {
      this.playerRig.visual.visible = true;
    }

    this.animatePlayer(moved);
  }

  animatePlayer(isMoving) {
    const freq = isMoving ? 15.0 : 3.2;
    const amp = isMoving ? 1.0 : 0.22;
    const hop = this.timers.dodgeActive > 0
      ? Math.sin((this.timers.dodgeActive / GAME_CONFIG.dodgeDuration) * Math.PI) * 0.65
      : 0;

    if (this.playerRig.kind === 'swordsman') {
      const walkBob = isMoving ? Math.abs(Math.sin(this.animClock * freq)) * 0.065 : Math.sin(this.animClock * 3.0) * 0.018;
      this.playerRig.body.position.y = 0.96 + hop + walkBob;
      this.playerRig.body.rotation.x = this.timers.dodgeActive > 0 ? -0.42 : (isMoving ? -0.09 : 0);
      this.playerRig.body.rotation.z = 0;

      // マイクラ風のキビキビ両脚スイング
      const swing = Math.sin(this.animClock * freq) * 0.72 * amp;
      if (this.playerRig.legs[0]) this.playerRig.legs[0].rotation.x = swing;
      if (this.playerRig.legs[1]) this.playerRig.legs[1].rotation.x = -swing;
      if (this.playerRig.leftArm) {
        this.playerRig.leftArm.rotation.set(-swing * 0.85, 0, 0.08);
      }

      if (this.timers.spinAnim > 0) {
        // 360° 回転斬り・3段フィニッシャー：剣を水平に突き出して高速回転！
        this.playerRig.body.rotation.y = 0;
        this.playerRig.rightArm.rotation.set(1.48, 0.25, -0.45);
        this.playerRig.swordGroup.rotation.set(0.08, 0.35, -0.4);
      } else if (this.timers.biteAnim > 0) {
        // 1段目: 横薙ぎ / 2段目: 逆袈裟斬り上げ
        const p = Math.min(1, Math.max(0, 1 - this.timers.biteAnim / 0.22));
        const ease = Math.sin(p * Math.PI * 0.5);
        if (this.state.comboStep === 2) {
          this.playerRig.body.rotation.y = -0.24 + ease * 0.52;
          this.playerRig.rightArm.rotation.set(0.4 + ease * 1.55, -0.55 + ease * 1.25, -0.3 + ease * 0.55);
          this.playerRig.swordGroup.rotation.set(0.15, 0, -0.35);
        } else {
          this.playerRig.body.rotation.y = 0.28 - ease * 0.58;
          this.playerRig.rightArm.rotation.set(1.28, -0.95 + ease * 2.05, 0.18);
          this.playerRig.swordGroup.rotation.set(0.08, 0, 0.35);
        }
      } else if (this.state.isSunBasking && !isMoving) {
        this.playerRig.body.rotation.y = 0;
        this.playerRig.rightArm.rotation.set(2.35 + Math.sin(this.animClock * 6) * 0.08, 0, -0.15);
        this.playerRig.swordGroup.rotation.set(0.25, 0, 0);
      } else {
        this.playerRig.body.rotation.y = Math.sin(this.animClock * freq) * 0.06 * amp;
        this.playerRig.rightArm.rotation.set(0.32 + swing * 0.5, 0, -0.08);
        this.playerRig.swordGroup.rotation.set(0.25, 0, 0);
      }
    } else {
      this.playerRig.body.position.y = 0.34 + hop;
      this.playerRig.body.rotation.x = 0;
      this.playerRig.body.rotation.y = Math.sin(this.animClock * freq) * 0.10 * amp;
      this.playerRig.body.rotation.z = this.timers.dodgeActive > 0 ? this.animClock * 20 : 0;

      this.playerRig.legs.forEach((leg, idx) => {
        const phase = (idx === 0 || idx === 3) ? 0 : Math.PI;
        leg.rotation.y = Math.sin(this.animClock * freq + phase) * 0.48 * amp;
      });

      this.playerRig.tailSegments.forEach((seg, idx) => {
        seg.rotation.y = Math.sin(this.animClock * freq - idx * 0.65) * (0.18 + idx * 0.04) * amp;
      });

      if (this.timers.biteAnim > 0) {
        const open = Math.sin((this.timers.biteAnim / 0.22) * Math.PI) * 0.72;
        this.playerRig.jaw.rotation.x = -open;
        this.playerRig.head.position.set(0, 0.08, -0.78);
      } else {
        this.playerRig.jaw.rotation.x = 0;
        this.playerRig.head.position.set(0, 0.06, -0.68);
      }
    }

    const aura = this.playerRig.auraMesh;
    if (this.state.isMoltStealth) {
      aura.visible = true;
      aura.material.color.setHex(0xc084fc);
      aura.material.emissive.setHex(0x9333ea);
      aura.rotation.z = this.animClock * 5.0;
    } else if (this.state.isSunBasking || this.state.onSunSlab || this.state.onSunTile) {
      aura.visible = true;
      aura.material.color.setHex(0xfacc15);
      aura.material.emissive.setHex(0xfacc15);
      aura.rotation.z = this.animClock * (this.state.isSunBasking ? 4.5 : 2.2);
    } else if (this.state.isWaterBoosted) {
      aura.visible = true;
      aura.material.color.setHex(0x38bdf8);
      aura.material.emissive.setHex(0x0284c7);
      aura.rotation.z = this.animClock * 3.0;
    } else if (this.state.evolution.auraColor) {
      aura.visible = true;
      aura.material.color.setHex(this.state.evolution.auraColor);
      aura.material.emissive.setHex(this.state.evolution.auraColor);
      aura.rotation.z = this.animClock * 1.5;
    } else {
      aura.visible = false;
    }
  }

  detonateMoltHusk() {
    const husk = this.moltHusk;
    if (!husk) return;
    this.dynamicRoot.remove(husk.mesh);
    disposeObject(husk.mesh);
    this.moltHusk = null;

    if (husk.explosive) {
      const isLv3 = !!husk.lv3;
      const rad = isLv3 ? (GAME_CONFIG.moltHuskExplodeLv3Radius || 7.2) : (GAME_CONFIG.moltHuskExplodeRadius || 5.0);
      const dmg = this.effectiveAttack * (isLv3 ? (GAME_CONFIG.moltHuskExplodeLv3DmgMult || 3.1) : (GAME_CONFIG.moltHuskExplodeDmgMult || 2.2));
      this.spawnSlashEffect(rad, isLv3 ? 0xa5b4fc : 0xfacc15, husk.x, husk.z);
      this.spawnVoxelBurst(husk.x, husk.z, isLv3 ? 0xc4b5fd : 0xa855f7, isLv3 ? 24 : 16);
      soundEngine.play('shatter');
      this.cameraShake = Math.max(this.cameraShake, isLv3 ? 0.48 : 0.34);
      this.emitFloatingText(isLv3 ? '💥 極・抜け殻大爆発！' : '💥 抜け殻爆発！', husk.x, 2.2, husk.z, isLv3 ? '#e0e7ff' : '#fde047', true);
      for (let i = this.creatures.length - 1; i >= 0; i--) {
        const c = this.creatures[i];
        if (c.spec.isPrey || c.burrowed) continue;
        if (Math.hypot(c.x - husk.x, c.z - husk.z) <= rad + c.spec.radius) {
          let brokeShield = false;
          if (c.spec.isBoss && (c.darkBarrier || c.armorActive || c.gimmickShield || (isLv3 && c.shadowVeil))) {
            c.darkBarrier = false;
            c.armorActive = false;
            c.gimmickShield = false;
            if (isLv3) c.shadowVeil = false;
            c.bossTimer = 0;
            brokeShield = true;
            this.emitFloatingText('💥 抜け殻爆発でブレイク！', c.x, 3.4, c.z, '#fde047', true);
            this.callbacks.onBanner('💥 抜け殻爆発でボスの守りを吹き飛ばしブレイク！');
          }
          if (c.spec.isBoss) {
            if (brokeShield) {
              this.applyBossBreak(c, isLv3 ? 2.8 : 2.4, { brokeGimmick: true });
            }
          } else {
            c.stunTimer = Math.max(c.stunTimer, isLv3 ? 4.0 : 2.8);
          }
          const res = this.applyDamageToCreature(c, dmg, 12.0, {
            ignoreBackstab: true,
            breakGimmick: true,
            isSunBeam: true,
            sunBeamLv: 2,
            isTackle: true,
            tackleLv: 2,
          });
          if (res.defeated) {
            this.creatures.splice(i, 1);
            this.handleCreatureDefeated(c);
          }
        }
      }
    } else {
      this.spawnVoxelBurst(husk.x, husk.z, 0xa855f7, 6);
    }
  }

  updateTailDecoy(dt) {
    if (this.activeDecoy) {
      this.activeDecoy.remaining -= dt;
      this.activeDecoy.wiggle += dt * 22;
      this.activeDecoy.mesh.rotation.y = Math.sin(this.activeDecoy.wiggle) * 0.65;
      if (this.activeDecoy.remaining <= 0) {
        this.spawnVoxelBurst(this.activeDecoy.x, this.activeDecoy.z, 0xd4b483, 5);
        this.dynamicRoot.remove(this.activeDecoy.mesh);
        disposeObject(this.activeDecoy.mesh);
        this.activeDecoy = null;
      }
    }
    if (this.moltHusk) {
      this.moltHusk.remaining -= dt;
      if (this.moltHusk.remaining <= 0) {
        this.detonateMoltHusk();
      }
    }
  }

  // ============================================================
  // 生き物AI・予兆攻撃・ハザード
  // ============================================================
  spawnEnemyTelegraph(c, tx, tz, radius, colorHex = 0xef4444) {
    if (c.telegraphMesh) {
      this.dynamicRoot.remove(c.telegraphMesh);
      disposeObject(c.telegraphMesh);
    }
    c.telegraphRadius = radius;
    c.telegraphTargetX = tx;
    c.telegraphTargetZ = tz;
    const ring = buildTelegraphRing(radius, colorHex);
    ring.position.set(tx, 0.06, tz);
    this.dynamicRoot.add(ring);
    c.telegraphMesh = ring;
  }

  spawnHazard(x, z, radius, delay, damage, colorHex = 0xa855f7, opts = {}) {
    const clamped = this.clampBounds(x, z, 0.9);
    const hx = clamped.x;
    const hz = clamped.z;
    const mesh = buildTelegraphRing(radius, colorHex);
    mesh.position.set(hx, 0.07, hz);
    this.dynamicRoot.add(mesh);
    this.hazards.push({
      x: hx,
      z: hz,
      radius,
      mesh,
      timeLeft: delay,
      damage: Math.round(damage),
      colorHex,
      linger: opts.linger || 0,
      lingerTick: 0,
      slow: !!opts.slow,
      isDarkNova: !!opts.isDarkNova,
      requiresLv2Stealth: !!opts.requiresLv2Stealth,
      isUrchin: !!opts.isUrchin,
      reflectable: !!opts.reflectable,
      triggered: false,
    });
  }

  updateCreatures(dt) {
    for (const c of this.creatures) {
      c.attackCd = Math.max(0, c.attackCd - dt);
      c.animPhase += dt * (c.spec.isPrey ? 9.0 : 8.5);

      if (c.hitFlashLeft > 0) {
        c.hitFlashLeft = Math.max(0, c.hitFlashLeft - dt);
        if (c.hitFlashLeft === 0) c.rig.setFlash(false);
      }

      const kbLen = Math.hypot(c.kbX, c.kbZ);
      if (kbLen > 0.2) {
        const moved = this.resolveMovement(c.x, c.z, c.kbX * dt, c.kbZ * dt, c.spec.radius);
        c.x = moved.x;
        c.z = moved.z;
        const damp = Math.max(0, 1 - dt * 9.5);
        c.kbX *= damp;
        c.kbZ *= damp;
      }

      if (c.telegraphLeft > 0) {
        c.telegraphLeft -= dt;
        if (c.telegraphMesh) {
          const pulse = 0.92 + Math.sin(this.animClock * 24) * 0.08;
          c.telegraphMesh.scale.set(pulse, 1, pulse);
        }
        if (c.telegraphLeft <= 0) {
          this.executeTelegraphStrike(c);
        }
        this.syncCreatureVisual(c);
        continue;
      }

      if (c.spec.isPrey) {
        this.updatePreyAI(c, dt);
      } else if (c.spec.isBoss) {
        if (this.extensions.bosses) {
          this.extensions.bosses.updateBossAI(this, c, dt);
        } else {
          updateStealthEnemyAI(this, c, dt);
        }
      } else {
        updateStealthEnemyAI(this, c, dt);
      }
      this.syncCreatureVisual(c);
    }
  }

  updatePreyAI(c, dt) {
    const dx = this.playerPos.x - c.x;
    const dz = this.playerPos.z - c.z;
    const dist = Math.hypot(dx, dz);

    if (this.phase === 'playing' && dist < c.spec.aggroRadius && dist > 0.01 && !isPlayerStealthHidden(this)) {
      const ax = -dx / dist;
      const az = -dz / dist;
      const spd = c.spec.speed * 1.2 * dt;
      const next = this.resolveMovement(c.x, c.z, ax * spd, az * spd, c.spec.radius);
      c.x = next.x;
      c.z = next.z;
      c.facing = Math.atan2(-ax, -az);
      if (c.spec.kind === 'grasshopper') {
        c.hopY = Math.abs(Math.sin(c.animPhase * 1.2)) * 0.75;
      }
    } else {
      c.wanderTimer -= dt;
      if (c.wanderTimer <= 0) {
        c.wanderTimer = 1.5 + Math.random() * 1.9;
        const hx = c.homeX - c.x;
        const hz = c.homeZ - c.z;
        const hDist = Math.hypot(hx, hz);
        if (hDist > 8) {
          c.wanderX = hx / hDist;
          c.wanderZ = hz / hDist;
        } else if (Math.random() < 0.35) {
          c.wanderX = 0;
          c.wanderZ = 0;
        } else {
          const a = Math.random() * Math.PI * 2;
          c.wanderX = Math.cos(a);
          c.wanderZ = Math.sin(a);
        }
      }
      if (Math.hypot(c.wanderX, c.wanderZ) > 0.1) {
        const spd = c.spec.speed * 0.55 * dt;
        const next = this.resolveMovement(c.x, c.z, c.wanderX * spd, c.wanderZ * spd, c.spec.radius);
        c.x = next.x;
        c.z = next.z;
        c.facing = Math.atan2(-c.wanderX, -c.wanderZ);
      }
      c.hopY = Math.max(0, c.hopY - dt * 4);
    }
  }

  updateHazards(dt) {
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const h = this.hazards[i];
      if (!h.triggered) {
        h.timeLeft -= dt;
        const pulse = 0.90 + Math.sin(this.animClock * 26 + i) * 0.10;
        h.mesh.scale.set(pulse, 1, pulse);
        if (h.timeLeft <= 0) {
          h.triggered = true;
          this.spawnSlashEffect(h.radius, h.colorHex, h.x, h.z);
          this.spawnVoxelBurst(h.x, h.z, h.colorHex, h.isDarkNova ? 22 : 8);
          this.cameraShake = Math.max(this.cameraShake, h.isDarkNova ? 0.55 : 0.22);
          soundEngine.play(h.isDarkNova ? 'bossEnrage' : 'hitEnemy');

          // ウニ弾き返し：かいひ／しっぽムチ中なら大イワガニ王へ跳ね返して泡バリアを割る
          if (h.reflectable && Math.hypot(this.playerPos.x - h.x, this.playerPos.z - h.z) <= h.radius + 1.7
              && (this.timers.dodgeActive > 0 || this.timers.spinAnim > 0)) {
            const boss = this.creatures.find((b) => b.spec.kind === 'bossRockCrabKing');
            this.spawnBeamEffect(this.playerPos.x, this.playerPos.z, boss ? boss.x : h.x, boss ? boss.z : h.z, 0xe5e7eb, 0.4, 0.4);
            this.emitFloatingText('🌰 ウニ弾き返し！', this.playerPos.x, 2.4, this.playerPos.z, '#fde047', true);
            soundEngine.play('shatter');
            if (boss && boss.darkBarrier) {
              boss.darkBarrier = false;
              boss.bossTimer = 0;
              this.applyBossBreak(boss, 3.2, { brokeGimmick: true, forceExtend: true });
              this.spawnSlashEffect(5.4, 0x67e8f9, boss.x, boss.z);
              this.callbacks.onBanner('💥 ウニ弾が泡バリアを割った！今だ総攻撃！');
            } else if (boss) {
              this.applyDamageToCreature(boss, this.effectiveAttack * 1.6, 6.0, { ignoreBackstab: true, breakGimmick: true });
            }
          } else if (Math.hypot(this.playerPos.x - h.x, this.playerPos.z - h.z) <= h.radius + 0.35) {
            if ((this.timers.afterimageDodge || 0) > 0 && !h.isDarkNova) {
              // 潮風の残像回避：大波ハザードをすり抜ける
              this.emitFloatingText('🌬️ 残像で波をすり抜けた！', this.playerPos.x, 2.2, this.playerPos.z, '#a5f3fc', false);
            } else if (h.isDarkNova) {
              const canEvade = this.state.isMoltStealth && (!h.requiresLv2Stealth || this.getSkillLevel('moltStealth') >= 2);
              if (canEvade) {
                this.emitFloatingText('🌑 脱皮ですり抜けた！', this.playerPos.x, 2.2, this.playerPos.z, '#c084fc', true);
              } else {
                if (h.requiresLv2Stealth && this.state.isMoltStealth) {
                  this.callbacks.onBanner('🌪️ 威力が高すぎる！『真・脱皮ステルス(Lv.2)』が必要！');
                  this.emitFloatingText('🌑 Lv.2脱皮が必要！', this.playerPos.x, 2.3, this.playerPos.z, '#fde047', true);
                }
                this.damagePlayer(h.damage, h.x, h.z, { ignoreDodge: true });
              }
            } else {
              this.damagePlayer(h.damage, h.x, h.z);
              if (h.slow) this.timers.slowTimer = 2.0;
            }
          }

          if (h.linger <= 0) {
            this.dynamicRoot.remove(h.mesh);
            disposeObject(h.mesh);
            this.hazards.splice(i, 1);
          } else {
            h.mesh.material.opacity = 0.28;
          }
        }
      } else {
        h.linger -= dt;
        h.lingerTick += dt;
        if (h.lingerTick >= 0.75) {
          h.lingerTick = 0;
          if (Math.hypot(this.playerPos.x - h.x, this.playerPos.z - h.z) <= h.radius + 0.25) {
            if (h.slow) this.timers.slowTimer = 1.4;
            this.damagePlayer(Math.max(4, Math.floor(h.damage * 0.45)), h.x, h.z);
          }
        }
        if (h.linger <= 0) {
          this.dynamicRoot.remove(h.mesh);
          disposeObject(h.mesh);
          this.hazards.splice(i, 1);
        }
      }
    }
  }

  executeTelegraphStrike(c) {
    const r = c.telegraphRadius || (c.spec.isBoss ? 3.5 : 2.3);
    if (c.telegraphMesh) {
      this.dynamicRoot.remove(c.telegraphMesh);
      disposeObject(c.telegraphMesh);
      c.telegraphMesh = null;
    }
    c.attackCd = c.spec.isBoss ? (c.enragedTriggered ? 1.75 : 2.05) : 2.2;

    const sx = c.telegraphTargetX;
    const sz = c.telegraphTargetZ;
    const moved = this.resolveMovement(c.x, c.z, (sx - c.x) * 0.75, (sz - c.z) * 0.75, c.spec.radius);
    c.x = moved.x;
    c.z = moved.z;
    if (c.burrowed) {
      c.burrowed = false;
      if (c.rig.moundMesh) c.rig.moundMesh.visible = false;
      c.rig.body.visible = true;
    }

    // ワールド最終ボス（第1形態・鎧展開中）：急降下をアリーナの石柱へ誘導すると激突して鎧粉砕＆ブレイク！
    if (c.spec.isFinalBoss && c.bossPhase === 1 && c.armorActive && (this.mapMode === 'bossArena' || this.mapMode === 'overworld')) {
      const bc = this.getActiveBossArenaCenter();
      if (bc) {
        const hitPillar = this.obstacles.find((obs) => {
          const fromCenter = Math.hypot(obs.x - bc.x, obs.z - bc.z);
          if (fromCenter > 13.0 || fromCenter < 7.5) return false;
          return Math.hypot(c.x - obs.x, c.z - obs.z) <= 2.35 || Math.hypot(sx - obs.x, sz - obs.z) <= 2.25;
        });
        if (hitPillar) {
          c.armorActive = false;
          c.bossTimer = 0;
          this.applyBossBreak(c, 3.2, { brokeGimmick: true, forceExtend: true });
          const crashDmg = Math.max(Math.round(c.maxHP * 0.08), Math.round(this.effectiveAttack * 4.5));
          const gateHP = Math.max(1, Math.floor(c.maxHP * 0.66));
          const prevHP = c.hp;
          c.hp = Math.max(1, c.hp - crashDmg);
          if (prevHP > gateHP && c.hp <= gateHP) {
            c.hp = gateHP;
          }
          c.rig.setHP(c.hp / c.maxHP);
          soundEngine.play('shatter');
          this.spawnSlashEffect(5.2, 0xfacc15, hitPillar.x, hitPillar.z);
          this.spawnVoxelBurst(hitPillar.x, hitPillar.z, 0xfacc15, 18);
          this.cameraShake = 0.55;
          this.emitFloatingText(`💥 石柱激突！-${crashDmg} ブレイク！`, c.x, 4.0, c.z, '#fde047', true);
          this.callbacks.onBanner('💥 ボスが石柱に激突して鎧が砕けた！今だ総攻撃！');
          return;
        }
      }
    }

    this.spawnSlashEffect(r, 0xef4444, sx, sz);
    this.cameraShake = Math.max(this.cameraShake, c.spec.isBoss ? 0.45 : 0.25);

    if (Math.hypot(this.playerPos.x - sx, this.playerPos.z - sz) <= r + 0.4) {
      this.damagePlayer(c.effectiveAttack, sx, sz);
    }
  }

  syncCreatureVisual(c) {
    const k = c.spec.kind;
    const isFlyer = [
      'crowScout', 'crowSentinel', 'bossTwinCrow', 'bossCrowKing', 'bossCrow',
      'hornetScout', 'bossHornetQueen', 'falconGuard', 'falconTwin', 'bossEagleGeneral', 'bossKiteKing', 'thunderCicada', 'nightMoth', 'lanternMoth', 'bossGreatMoth', 'duskOwl', 'bossShadowOwl', 'bossOwlKing',
    ].includes(k);
    const hoverY = c.airborne
      ? (c.highAltitude ? 5.6 : 4.0) + Math.sin(c.animPhase * 1.2) * 0.25
      : (isFlyer ? 0.38 + Math.sin(c.animPhase * 0.85) * 0.30 : c.hopY);
    c.y = hoverY;
    c.rig.root.position.set(c.x, hoverY, c.z);
    c.rig.root.rotation.y = c.facing;

    if (c.rig.hpBarGroup) {
      c.rig.hpBarGroup.quaternion.copy(this.camera.quaternion);
    }
    if (c.rig.bossAuraMesh && c.rig.bossAuraMesh.visible) {
      c.rig.bossAuraMesh.rotation.z = this.animClock * 3.5;
      const pulse = 1 + Math.sin(this.animClock * 8) * 0.08;
      c.rig.bossAuraMesh.scale.set(pulse, pulse, 1);
    }
    if (c.rig.armorMesh) {
      c.rig.armorMesh.visible = !!c.armorActive;
    }
    if (c.rig.body) {
      const wantFade = !!c.shadowVeil;
      if (c._lastShadowVeil !== wantFade) {
        c._lastShadowVeil = wantFade;
        for (const f of c.rig.flashMeshes || []) {
          if (f.mesh?.material) {
            f.mesh.material.transparent = wantFade || f.mesh.material.opacity < 1;
            f.mesh.material.opacity = wantFade ? 0.18 : 1.0;
          }
        }
      }
    }
    if (c.rig.darkBarrierMesh) {
      const showBarrier = !!(c.darkBarrier || c.gimmickShield);
      c.rig.darkBarrierMesh.visible = showBarrier;
      if (showBarrier) {
        c.rig.darkBarrierMesh.rotation.y = this.animClock * (c.darkBarrier ? 1.8 : 1.15);
      }
    }
    if (c.rig.hookRingMesh) {
      const crystalLocked = c.spec.isFinalBoss && (this.bossCrystals?.length || 0) > 0;
      c.rig.hookRingMesh.visible = !!c.airborne && !crystalLocked;
      if (c.rig.hookRingMesh.visible) {
        c.rig.hookRingMesh.quaternion.copy(this.camera.quaternion);
        const p = 1 + Math.sin(this.animClock * 9) * 0.14;
        c.rig.hookRingMesh.scale.set(p, p, 1);
      }
    }

    if (isFlyer) {
      c.rig.animParts.forEach((wing, idx) => {
        const s = idx % 2 === 0 ? -1 : 1;
        const speed = c.enragedTriggered || c.airborne ? 1.55 : 1.1;
        wing.rotation.z = s * Math.sin(c.animPhase * speed) * 0.55;
      });
    } else if (['snake', 'centipede', 'lavaCentipede', 'bossBlueSnake', 'viperScout', 'viperCaptain', 'bossGoldenSnake'].includes(k)) {
      c.rig.animParts.forEach((seg, idx) => {
        seg.position.x = Math.sin(c.animPhase - idx * 0.7) * 0.14;
      });
    } else if (['spider', 'venomSpider', 'bossGreatSpider', 'riverCrab', 'giantRiverCrab', 'nightSpider', 'elderSpider', 'bossMoonSpider'].includes(k)) {
      c.rig.animParts.forEach((leg, idx) => {
        const s = idx % 2 === 0 ? 1 : -1;
        leg.rotation.y = Math.sin(c.animPhase + idx) * 0.25 * s;
      });
    } else if (k === 'bambooMantis' || k === 'giantMantis') {
      c.rig.animParts.forEach((part, idx) => {
        if (idx < 2) {
          part.rotation.x = 0.42 + Math.sin(c.animPhase + idx * 0.8) * 0.30;
        } else {
          const s = idx % 2 === 0 ? 1 : -1;
          part.rotation.y = Math.sin(c.animPhase + idx) * 0.22 * s;
        }
      });
    } else if (k === 'goldenBeetle' || k === 'rainbowBeetle' || k === 'bambooBeetle' || k === 'glowBug') {
      c.rig.body.rotation.y = Math.sin(c.animPhase * 0.6) * 0.15;
    }
  }

  // ============================================================
  // ヒット・撃破・紋章・ドロップ・成長
  // ============================================================
  applyBossBreak(c, baseDuration, opts = {}) {
    if (!c) return false;
    if (!c.spec?.isBoss) {
      c.stunTimer = Math.max(c.stunTimer || 0, baseDuration);
      return true;
    }
    if ((c.stunTimer || 0) > 0 && !opts.forceExtend) {
      return false;
    }
    if ((c.breakImmuneTimer || 0) > 0 && !opts.brokeGimmick) {
      return false;
    }
    c.stunTimer = Math.max(0.7, baseDuration);
    c.breakDamageTaken = 0;
    return true;
  }

  applyDamageToCreature(c, rawDmg, kbStrength = 4.5, opts = {}) {
    if (c.airborne && !opts.allowAirborne) {
      this.emitFloatingText(c.highAltitude ? '高空で届かない！真・舌フック(Lv.2)！' : '空中で届かない！舌フック！', c.x, c.y + 2.2, c.z, '#f472b6', false);
      return { hit: false, crit: false, backstab: false, defeated: false };
    }
    if (c.burrowed && !opts.allowBurrowed) {
      return { hit: false, crit: false, backstab: false, defeated: false };
    }

    // 新月無敵バリア展開中（大フクロウ王 第2形態・新月時）は全攻撃無効
    if (c.moonInvuln && !opts.breakGimmick) {
      soundEngine.play('switchFail');
      this.emitFloatingText('🌑 新月無敵！満月を待つか太陽ビームで水晶を砕け！', c.x, 3.8, c.z, '#a5b4fc', false);
      return { hit: false, crit: false, backstab: false, defeated: false };
    }

    // 闇のベール展開中は光（太陽ビーム・ひなた）以外完全無効
    if (c.shadowVeil && !opts.isSunBeam) {
      soundEngine.play('switchFail');
      this.emitFloatingText('🌑 闇のベール無効！ひなたか太陽ビーム！', c.x, 3.4, c.z, '#c4b5fd', false);
      return { hit: false, crit: false, backstab: false, defeated: false };
    }

    // ダンジョンボス＆ワールド最終ボスは、展開中の守りに対して通常攻撃を完全無効化（ゴリ押し不可！）
    const isMajorBoss = c.spec.isBoss && !c.spec.isMidBoss;
    if (isMajorBoss) {
      if (c.darkBarrier && (!opts.isSunBeam || (c.requiresLv2Beam && (opts.sunBeamLv || 1) < 2) || (c.spec.kind === 'bossGoldenSnake' && (this.bossCrystals?.length || 0) > 0))) {
        soundEngine.play('switchFail');
        const msg = c.spec.kind === 'bossGoldenSnake' && (this.bossCrystals?.length || 0) > 0
          ? '🛡 無効！先に呪い水晶を破壊！'
          : (c.requiresLv2Beam ? '🛡 無効！真・太陽ビーム(Lv.2)！' : '🛡 無効！太陽ビームで砕け！');
        this.emitFloatingText(msg, c.x, 3.4, c.z, '#d8b4fe', false);
        return { hit: false, crit: false, backstab: false, defeated: false };
      }
      if (c.armorActive && (!opts.isTackle || (c.requiresLv3Tackle && (opts.tackleLv || 1) < 3) || (c.requiresLv2Tackle && (opts.tackleLv || 1) < 2))) {
        soundEngine.play('switchFail');
        const msg = c.requiresLv3Tackle
          ? '🛡 無効！極・タックル(Lv.3)で砕け！'
          : (c.requiresLv2Tackle ? '🛡 無効！真・タックル(Lv.2)かギミック！' : '🛡 無効！タックルかギミックで砕け！');
        this.emitFloatingText(msg, c.x, 3.4, c.z, '#fbbf24', false);
        return { hit: false, crit: false, backstab: false, defeated: false };
      }
      if (c.gimmickShield && !opts.breakGimmick) {
        soundEngine.play('switchFail');
        let msg = '🛡 無効！技で崩せ！';
        if (c.spec.kind === 'bossBlueSnake') msg = '🛡 無効！太陽ビームで溶かせ！';
        else if (c.spec.kind === 'bossTwinCrow') msg = '🛡 影リンク無効！フックか脱皮！';
        else if (c.spec.kind === 'bossGiantToad' || c.spec.kind === 'bossEagleGeneral') msg = '🛡 無効！真・舌フック(Lv.2)！';
        else if (c.spec.kind === 'giantMoray') msg = '🛡 巣穴に潜んで無効！舌フックか抜け殻！';
        this.emitFloatingText(msg, c.x, 3.4, c.z, '#cbd5e1', false);
        return { hit: false, crit: false, backstab: false, defeated: false };
      }
    }

    let mult = 1.0;
    const isBackstab = !opts.ignoreBackstab && !(c.spec.isBoss && c.stunTimer > 0) && isBackstabHit(c, this.playerPos);
    if (isBackstab) mult *= GAME_CONFIG.backstabMultiplier;
    if (opts.fromShadow) mult *= GAME_CONFIG.shadowAmbushMultiplier;

    const isCrit = Math.random() < (this.critChance + (opts.bonusCrit || 0));
    if (isCrit) mult *= 1.9;

    // 中ボス等の軽減ガード判定
    let guarded = false;
    if (c.darkBarrier && (!opts.isSunBeam || (c.requiresLv2Beam && (opts.sunBeamLv || 1) < 2))) {
      mult *= 0.15;
      guarded = true;
    } else if (c.armorActive && (!opts.isTackle || (c.requiresLv2Tackle && (opts.tackleLv || 1) < 2))) {
      if (c.spec.kind === 'antCaptain') {
        const fwdX = -Math.sin(c.facing);
        const fwdZ = -Math.cos(c.facing);
        const dx = this.playerPos.x - c.x;
        const dz = this.playerPos.z - c.z;
        const len = Math.hypot(dx, dz) || 1;
        if ((fwdX * dx + fwdZ * dz) / len > 0.25) {
          mult *= 0.45;
          guarded = true;
        }
      } else {
        mult *= 0.4;
        guarded = true;
      }
    }
    if (c.spec.damageReduction > 0) {
      mult *= (1 - c.spec.damageReduction);
    }
    const isBreakHit = isMajorBoss && c.stunTimer > 0;
    if (isBreakHit) {
      mult *= 2.35;
    } else if (c.stunTimer > 0) {
      mult *= 1.65;
    }

    const damage = Math.max(1, Math.floor(rawDmg * mult * (0.90 + Math.random() * 0.20)));
    const prevHP = c.hp;
    c.hp -= damage;

    // 最終ボスのフェーズゲート（1ブレイク・一撃オーバーキルでフェーズを飛ばさせない）
    let forcedRecoveryMsg = null;
    if (c.spec.isFinalBoss) {
      let gateRatio = 0;
      if (c.spec.kind === 'bossOwlKing' || c.spec.kind === 'bossRockCrabKing') {
        gateRatio = c.bossPhase === 1 ? 0.75 : (c.bossPhase === 2 ? 0.50 : (c.bossPhase === 3 ? 0.25 : 0));
      } else if (c.spec.kind === 'bossCrowKing' || c.spec.kind === 'bossKiteKing') {
        gateRatio = c.bossPhase === 1 ? 0.66 : (c.bossPhase === 2 ? 0.33 : 0);
      }
      if (gateRatio > 0) {
        const gateHP = Math.max(1, Math.floor(c.maxHP * gateRatio));
        if (prevHP > gateHP && c.hp <= gateHP) {
          c.hp = gateHP;
          c.stunTimer = 0;
          c.breakImmuneTimer = 2.8;
          c.breakDamageTaken = 0;
          forcedRecoveryMsg = '💢 フェーズ移行！態勢を立て直した！';
        }
      }
    }
    // 1ブレイクあたりのダメージ上限（達したら即復帰して次ターンへ）
    if (!forcedRecoveryMsg && c.spec.isBoss && c.stunTimer > 0 && c.hp > 0) {
      c.breakDamageTaken = (c.breakDamageTaken || 0) + damage;
      const capRatio = c.spec.isFinalBoss ? 0.30 : (c.spec.isMidBoss ? 0.42 : 0.34);
      if (c.breakDamageTaken >= c.maxHP * capRatio) {
        c.stunTimer = 0;
        c.breakImmuneTimer = 2.5;
        c.breakDamageTaken = 0;
        c.bossTimer = Math.max(c.bossTimer || 0, 3.5);
        forcedRecoveryMsg = '💢 ブレイク復帰！';
      }
    }
    if (forcedRecoveryMsg) {
      this.spawnSlashEffect(4.0, 0xfb7185, c.x, c.z);
      this.emitFloatingText(forcedRecoveryMsg, c.x, 3.9, c.z, '#fb923c', true);
      soundEngine.play('bossWarning');
    }

    c.hitFlashLeft = 0.14;
    c.rig.setFlash(true);

    // 攻撃を受けた非ボス敵は追跡へ移行
    if (!c.spec.isPrey && !c.spec.isBoss && c.aiState !== 'chase') {
      c.aiState = 'chase';
      c.suspicion = 1;
      c.lastKnownX = this.playerPos.x;
      c.lastKnownZ = this.playerPos.z;
      c.searchTimer = 3.2;
    }

    const kx = c.x - this.playerPos.x;
    const kz = c.z - this.playerPos.z;
    const kLen = Math.hypot(kx, kz) || 1;
    const kbScale = c.spec.isBoss ? 0.22 : 1.0;
    c.kbX = (kx / kLen) * kbStrength * kbScale;
    c.kbZ = (kz / kLen) * kbStrength * kbScale;
    c.rig.setHP(c.hp / c.maxHP);

    let label = `${damage}`;
    let color = '#ffffff';
    if (guarded) { label = `🛡 ${damage}`; color = '#cbd5e1'; }
    else if (isBreakHit) { label = `💥 ブレイク ${damage}!`; color = '#fde047'; }
    else if (opts.fromShadow) { label = `🌑 ${damage}!`; color = '#c084fc'; }
    else if (isBackstab) { label = `背後 ${damage}!`; color = '#fde047'; }
    else if (isCrit) { label = `💥 ${damage}!`; color = '#facc15'; }

    this.emitFloatingText(label, c.x, c.spec.isBoss ? 3.2 : 1.4, c.z, color, isBreakHit || isCrit || isBackstab || opts.fromShadow);
    soundEngine.play(isBackstab || opts.fromShadow ? 'backstab' : (isBreakHit || isCrit ? 'critHit' : 'hitEnemy'));
    this.cameraShake = Math.max(this.cameraShake, isBreakHit || isCrit || isBackstab ? 0.24 : 0.10);

    return { hit: true, crit: isCrit, backstab: isBackstab, defeated: c.hp <= 0 };
  }

  performMeleeHit(ox, oz, radius, dmgMult, kbStrength, bonusCrit, opts = {}) {
    const defeated = [];
    let anyHit = false;
    let anyCrit = false;
    let anyBackstab = false;

    for (let i = 0; i < this.creatures.length; i++) {
      const c = this.creatures[i];
      const dist = Math.hypot(c.x - ox, c.z - oz);
      if (dist <= radius + c.spec.radius) {
        const res = this.applyDamageToCreature(c, this.effectiveAttack * dmgMult, kbStrength, { ...opts, bonusCrit });
        if (res.hit) anyHit = true;
        if (res.crit) anyCrit = true;
        if (res.backstab) anyBackstab = true;
        if (res.defeated) defeated.push(i);
      }
    }

    for (let j = defeated.length - 1; j >= 0; j--) {
      const [target] = this.creatures.splice(defeated[j], 1);
      this.handleCreatureDefeated(target);
    }

    return { hit: anyHit, crit: anyCrit, backstab: anyBackstab };
  }

  recordEncyclopedia(kind) {
    const entry = this.meta.encyclopedia[kind];
    const isNew = !entry || entry.count === 0;
    this.meta.encyclopedia[kind] = { count: (entry?.count || 0) + 1 };
    saveMeta(this.meta);
    this.state.records = { ...this.meta, encyclopedia: { ...this.meta.encyclopedia } };
    if (isNew && CREATURE_SPECS[kind]) {
      const spec = CREATURE_SPECS[kind];
      this.callbacks.onBanner(`📖 生き物図鑑に登録！『${spec.icon} ${spec.name}』`);
    }
  }

  handleCreatureDefeated(c) {
    this.dynamicRoot.remove(c.rig.root);
    disposeObject(c.rig.root);
    if (c.telegraphMesh) {
      this.dynamicRoot.remove(c.telegraphMesh);
      disposeObject(c.telegraphMesh);
    }

    this.recordEncyclopedia(c.spec.kind);
    const burstColor = c.spec.isPrey ? 0x84cc16 : (c.spec.isBoss ? 0xa855f7 : 0xef4444);
    this.spawnVoxelBurst(c.x, c.z, burstColor, c.spec.isBoss ? 28 : 10);

    if (c.spec.isPrey) {
      this.state.eatenBugs += 1;
      const appetiteRank = this.state.enchantRanks.bigAppetite || 0;
      const heal = Math.floor(c.spec.heal * (1 + appetiteRank * 0.30) * this.currentDifficulty.healMult);
      this.healPlayer(heal);
      if (this.state.eatenBugs % GAME_CONFIG.bugsPerPotion === 0 && this.state.potionCharge < this.state.potionMaxCharge) {
        this.state.potionCharge += 1;
        this.emitFloatingText('🧪 ポーション+1', this.playerPos.x, 2.0, this.playerPos.z, '#4ade80', false);
      }
      soundEngine.play('eatBug');
    } else {
      this.state.defeatedEnemies += 1;
    }

    const loopSc = getLoopScaling(this.state?.loopLevel || 0);
    const rewardMult = loopSc.rewardMult * (c.isElite ? 2.0 : 1.0);
    const orbCount = (c.spec.isBoss ? 12 : (['snake', 'goldenBeetle', 'rainbowBeetle', 'crowScout', 'falconGuard', 'viperScout'].includes(c.spec.kind) ? 5 : 3)) + (c.isElite ? 2 : 0);
    const xpPerOrb = Math.max(4, Math.floor((c.spec.xp * rewardMult) / orbCount));
    for (let i = 0; i < orbCount; i++) {
      const isScale = (i === 0 && !c.spec.isPrey) || (c.isElite && i < 2) || c.spec.kind === 'goldenBeetle' || c.spec.kind === 'rainbowBeetle' || (c.spec.isBoss && i < 4);
      const mesh = buildXPOrb(isScale);
      mesh.position.set(c.x, 0.65, c.z);
      this.dynamicRoot.add(mesh);
      const ang = Math.random() * Math.PI * 2;
      const spd = 1.8 + Math.random() * 1.8;
      this.drops.push({
        mesh, x: c.x, z: c.z, y: 0.65, vy: 3.6 + Math.random() * 1.6,
        vx: Math.cos(ang) * spd, vz: Math.sin(ang) * spd,
        xp: xpPerOrb, isScale, age: 0,
      });
    }

    // 中ボス・ダンジョンボス・最終ボスの撃破処理
    if (c.spec.isFinalBoss) {
      this.clearAllHazards();
      this.bossArenaCtx?.setCleared?.(true);
      this.state.bossVisible = false;
      this.state.bossEnraged = false;
      this.state.bossHP = 0;
      this.spawnSlashEffect(8.5, 0xfacc15, c.x, c.z);
      this.spawnSlashEffect(5.5, 0xffffff, c.x, c.z);
      this.spawnSlashEffect(11.0, c.spec.kind === 'bossOwlKing' ? 0x818cf8 : 0xf97316, c.x, c.z);
      this.spawnVoxelBurst(c.x, c.z, 0xfacc15, 38);
      this.cameraShake = 0.7;
      this.cameraZoomOffset = -3.4;

      if (c.isOverworldRematch) {
        this.timers.bossSlowMo = 1.1;
        soundEngine.play('victory');
        if (c.spec.kind === 'bossRockCrabKing') this.meta.world4TotalWins = (this.meta.world4TotalWins || 0) + 1;
        else if (c.spec.kind === 'bossOwlKing') this.meta.world3TotalWins = (this.meta.world3TotalWins || 0) + 1;
        else if (c.spec.kind === 'bossKiteKing') this.meta.world2TotalWins = (this.meta.world2TotalWins || 0) + 1;
        else this.meta.totalWins = (this.meta.totalWins || 0) + 1;
        saveMeta(this.meta);
        this.state.records = { ...this.meta, encyclopedia: { ...this.meta.encyclopedia } };
        soundEngine.setBgmMode(this.fieldBgmFor());
        this.callbacks.onBanner(`🏆 『${c.spec.name}』を再撃破！南のポータルからワールドへ戻ろう！`);
        if (this.callbacks.onCinematic) {
          this.callbacks.onCinematic({
            theme: 'boss',
            kicker: 'REMATCH VICTORY!',
            icon: c.spec.icon || '👑',
            title: `${c.spec.name} を再撃破！`,
            sub: '南のポータルからワールドへ戻ろう！',
            accent: '#fde047',
            durationMs: 2100,
          });
        }
        return;
      }

      soundEngine.setBgmMode('none');
      soundEngine.play('victory');
      let victorySub = '新たな世界への扉が開く！';
      if (c.spec.kind === 'bossRockCrabKing') {
        this.state.world4FinalBossDefeated = true;
        this.state.lastVictoryWorld = 'world4';
        victorySub = '潮騒の磯に穏やかな波が戻った！全ワールド制覇、しんわの王者カナヘビだ！';
        this.callbacks.onBanner('🦀 最終ボス・大イワガニ王をたおした！！ワールド4『潮騒の磯とタイドプール』制覇！');
      } else if (c.spec.kind === 'bossOwlKing') {
        this.state.world3FinalBossDefeated = true;
        this.state.world4Unlocked = true;
        this.state.lastVictoryWorld = 'world3';
        victorySub = '月影の樹海に朝が来た！真夏の海辺への潮騒ゲートが開いた！';
        this.overworlds.world3.updateWorld4Gate(true);
        this.callbacks.onBanner('🦉 最終ボス・大フクロウ王をたおした！！北の沼奥にワールド4『潮騒の磯とタイドプール』への潮騒ゲートが出現！');
      } else if (c.spec.kind === 'bossKiteKing') {
        this.state.world2FinalBossDefeated = true;
        this.state.world3Unlocked = true;
        this.state.lastVictoryWorld = 'world2';
        this.overworlds.world2.updateWorld3Gate(true);
        this.callbacks.onBanner('🦅 大トンビ王をたおした！！北の渓流奥にワールド3『月影の樹海』への月のゲートが出現！');
      } else {
        this.state.finalBossDefeated = true;
        this.state.world2Unlocked = true;
        this.state.lastVictoryWorld = 'world1';
        this.overworlds.world1.updateWorldGate(true);
        this.callbacks.onBanner('👑 大カラス王をたおした！！北東にワールド2『裏山と大渓谷』への黄金ゲートが出現！');
      }
      if (this.callbacks.onCinematic) {
        this.callbacks.onCinematic({
          theme: 'boss',
          kicker: 'WORLD BOSS DEFEATED!',
          icon: c.spec.icon || '👑',
          title: `${c.spec.name} 撃破！！`,
          sub: victorySub,
          accent: '#fde047',
          durationMs: 1900,
        });
      }
      this.timers.victoryDelay = 1.2;
      return;
    }

    if (this.mapMode === 'dungeon' && this.currentDungeonId && c.spec.isBoss) {
      const remainingBosses = this.creatures.filter((other) => other.spec.isBoss).length;
      if (remainingBosses === 0) {
        this.clearAllHazards();
        const prog = this.state.dungeonProgress[this.currentDungeonId];
        if (c.spec.isMidBoss) {
          prog.midBossDefeated = true;
          this.timers.bossSlowMo = 0.55;
          this.cameraShake = 0.44;
          this.cameraZoomOffset = -2.2;
          this.spawnSlashEffect(5.2, 0x38bdf8, c.x, c.z);
          this.spawnSlashEffect(3.6, 0xffffff, c.x, c.z);
          soundEngine.play('puzzleSolve');
          this.callbacks.onBanner(`⚔️ 中ボス『${c.spec.name}』を撃破！奥の扉が開いた！`);
          if (this.callbacks.onCinematic) {
            this.callbacks.onCinematic({
              theme: 'boss',
              kicker: 'MID-BOSS CLEAR!',
              icon: c.spec.icon || '⚔️',
              title: `${c.spec.name} 撃破！`,
              sub: '奥の扉が開いた！',
              accent: '#38bdf8',
              durationMs: 1450,
            });
          }
          this.saveAuto();
          soundEngine.setBgmMode(this.dungeonBgmFor());
        } else {
          prog.bossDefeated = true;
          this.timers.bossSlowMo = 1.05;
          this.cameraShake = 0.65;
          this.cameraZoomOffset = -3.2;
          this.spawnSlashEffect(7.2, 0xfacc15, c.x, c.z);
          this.spawnSlashEffect(4.8, 0xffffff, c.x, c.z);
          this.spawnSlashEffect(9.2, 0xa855f7, c.x, c.z);
          this.spawnVoxelBurst(c.x, c.z, 0xfacc15, 36);
          this.justClearedDungeonBoss = { kind: c.spec.kind, name: c.spec.name, icon: c.spec.icon || '👑' };
          const crestId = this.dungeonCtx?.dungeon?.crestId;
          const crest = crestId ? ALL_CRESTS[crestId] : null;
          const dWorld = this.dungeonCtx?.dungeon?.world;
          const isW4D = dWorld === 'world4';
          const isW3D = dWorld === 'world3';
          const isW2D = dWorld === 'world2';
          const targetCrests = isW4D ? this.state.world4Crests : (isW3D ? this.state.world3Crests : (isW2D ? this.state.world2Crests : this.state.crests));
          const order = isW4D ? WORLD4_CREST_ORDER : (isW3D ? WORLD3_CREST_ORDER : (isW2D ? WORLD2_CREST_ORDER : CREST_ORDER));
          if (crestId && !targetCrests.includes(crestId)) {
            targetCrests.push(crestId);
            const synergy = isW4D ? SYNERGY_CRESTS.find((d) => d.crestId === crestId) : null;
            if (synergy) {
              setTimeout(() => this.callbacks.onBanner(`✨ 連携覚醒『${synergy.icon} ${synergy.name}』解放！${synergy.desc}`), 2400);
            }
            this.overworlds[isW4D ? 'world4' : (isW3D ? 'world3' : (isW2D ? 'world2' : 'world1'))].updateBossSeal(targetCrests);
            soundEngine.play('crestGet');
            const total = targetCrests.length;
            if (total >= order.length) {
              this.callbacks.onBanner(isW4D
                ? `🎉 ${crest.icon}『${crest.name}』入手！4つ全部揃った！大イワガニ王の封印が解けた！`
                : (isW3D
                ? `🎉 ${crest.icon}『${crest.name}』入手！4つ全部揃った！大フクロウ王の封印が解けた！`
                : (isW2D
                  ? `🎉 ${crest.icon}『${crest.name}』入手！4つ全部揃った！大トンビ王の封印が解けた！`
                    : `🎉 ${crest.icon}『${crest.name}』入手！4つ全部揃った！大カラス王の封印が解けた！`)));
            } else {
              this.callbacks.onBanner(`🎉 ${crest.icon}『${crest.name}』入手！（${total}/4）外へのポータルが出現！`);
            }
          } else {
            soundEngine.play('crestGet');
          }
          if (this.callbacks.onCinematic) {
            this.callbacks.onCinematic({
              theme: 'boss',
              kicker: 'BOSS DEFEATED!',
              icon: c.spec.icon || '👑',
              title: `${c.spec.name} 撃破！`,
              sub: `${crest ? `${crest.icon}『${crest.name}』獲得！ ` : ''}帰還ポータルが出現！`,
              accent: '#facc15',
              durationMs: 2200,
            });
          }
          if (this.extensions.dungeonEngine) {
            this.extensions.dungeonEngine.onBossDefeated(this);
          }
          this.saveAuto();
          soundEngine.setBgmMode(this.dungeonBgmFor());
        }
      }
    } else if (this.mapMode === 'overworld' && c.spec.isBoss && !c.spec.isFinalBoss) {
      const remainingSame = this.creatures.filter((other) => other.spec.kind === c.spec.kind).length;
      if (remainingSame === 0) {
        this.clearAllHazards();
        this.timers.bossSlowMo = 0.95;
        this.cameraShake = 0.58;
        this.cameraZoomOffset = -2.8;
        this.spawnSlashEffect(7.0, 0xfacc15, c.x, c.z);
        this.spawnSlashEffect(4.6, 0xffffff, c.x, c.z);
        this.spawnSlashEffect(8.8, 0xa855f7, c.x, c.z);
        this.spawnVoxelBurst(c.x, c.z, 0xfacc15, 32);
        soundEngine.play('crestGet');
        this.callbacks.onBanner(`🏆 ワールド強敵『${c.spec.name}』を撃破！大量の経験値とウロコを獲得！`);
        if (this.callbacks.onCinematic) {
          this.callbacks.onCinematic({
            theme: 'boss',
            kicker: 'FIELD BOSS DEFEATED!',
            icon: c.spec.icon || '👑',
            title: `${c.spec.name} を再撃破！`,
            sub: '大量の経験値とウロコをゲット！',
            accent: '#facc15',
            durationMs: 1950,
          });
        }
        soundEngine.setBgmMode(this.fieldBgmFor());
      }
    }

    this.updateQuestDisplay();
  }

  clearAllHazards() {
    for (const h of this.hazards) {
      this.dynamicRoot.remove(h.mesh);
      disposeObject(h.mesh);
    }
    this.hazards = [];
    this.clearBossCrystals();
  }

  finalizeVictory() {
    this.meta.highestLevel = Math.max(this.meta.highestLevel, this.state.level);
    this.meta.bestLoopLevel = Math.max(this.meta.bestLoopLevel || 0, this.state.loopLevel || 0);
    let isNewRecord = false;
    if (this.state.lastVictoryWorld === 'world4') {
      this.meta.world4TotalWins = (this.meta.world4TotalWins || 0) + 1;
      if (this.meta.world4BestClearSeconds === null || this.state.playSeconds < this.meta.world4BestClearSeconds) {
        this.meta.world4BestClearSeconds = this.state.playSeconds;
        this.meta.world4BestClearDifficulty = this.state.difficulty;
        isNewRecord = true;
      }
    } else if (this.state.lastVictoryWorld === 'world3') {
      this.meta.world3TotalWins = (this.meta.world3TotalWins || 0) + 1;
      if (this.meta.world3BestClearSeconds === null || this.state.playSeconds < this.meta.world3BestClearSeconds) {
        this.meta.world3BestClearSeconds = this.state.playSeconds;
        this.meta.world3BestClearDifficulty = this.state.difficulty;
        isNewRecord = true;
      }
    } else if (this.state.lastVictoryWorld === 'world2') {
      this.meta.world2TotalWins = (this.meta.world2TotalWins || 0) + 1;
      if (this.meta.world2BestClearSeconds === null || this.state.playSeconds < this.meta.world2BestClearSeconds) {
        this.meta.world2BestClearSeconds = this.state.playSeconds;
        this.meta.world2BestClearDifficulty = this.state.difficulty;
        isNewRecord = true;
      }
    } else {
      this.meta.totalWins += 1;
      if (this.meta.bestClearSeconds === null || this.state.playSeconds < this.meta.bestClearSeconds) {
        this.meta.bestClearSeconds = this.state.playSeconds;
        this.meta.bestClearDifficulty = this.state.difficulty;
        isNewRecord = true;
      }
    }
    saveMeta(this.meta);
    this.saveAuto();
    this.state.isNewRecord = isNewRecord;
    this.state.records = { ...this.meta, encyclopedia: { ...this.meta.encyclopedia } };
    this.phase = 'victory';
    this.state.phase = 'victory';
    this.callbacks.onStateChange(this.state);
  }

  damagePlayer(rawDamage, fromX, fromZ, opts = {}) {
    if (this.timers.victoryDelay > 0) return;
    if (!opts.ignoreDodge && this.timers.invuln > 0) return;

    // 周囲の敵に囲まれているほど被ダメージが増加（2体以上で+25%/体、最大+75%）
    let nearbyThreats = 0;
    const sRad = GAME_CONFIG.surroundRadius;
    for (const c of this.creatures) {
      if (c.spec.isPrey || c.burrowed) continue;
      if (Math.hypot(c.x - this.playerPos.x, c.z - this.playerPos.z) <= sRad) {
        nearbyThreats += 1;
      }
    }
    const surroundMult = nearbyThreats >= 2
      ? 1 + Math.min(3, nearbyThreats - 1) * GAME_CONFIG.surroundBonusPerExtraEnemy
      : 1.0;

    const damage = Math.max(5, Math.round(rawDamage * surroundMult - this.effectiveDefense));
    this.state.hp = Math.max(0, this.state.hp - damage);
    this.timers.invuln = GAME_CONFIG.hitInvulnDuration;
    this.cameraShake = Math.max(this.cameraShake, surroundMult > 1 ? 0.42 : 0.32);

    const dx = this.playerPos.x - fromX;
    const dz = this.playerPos.z - fromZ;
    const len = Math.hypot(dx, dz) || 1;
    const kb = this.resolveMovement(this.playerPos.x, this.playerPos.z, (dx / len) * 1.1, (dz / len) * 1.1, 0.65);
    this.playerPos.x = kb.x;
    this.playerPos.z = kb.z;

    if (surroundMult > 1) {
      this.emitFloatingText(`⚠️ 囲まれた! -${damage}`, this.playerPos.x, 1.85, this.playerPos.z, '#ff2e63', true);
    } else {
      this.emitFloatingText(`-${damage}`, this.playerPos.x, 1.7, this.playerPos.z, '#fb7185', true);
    }
    if (this.callbacks.onDamageFlash) this.callbacks.onDamageFlash();
    soundEngine.play('hurt');

    if (this.state.hp <= 0) {
      // セーブは消さず、ウロコを一部落として最後の祠から復活する
      const lossRatio = this.currentDifficulty.scaleLossRatio ?? 0.5;
      const scalesLost = Math.floor(this.state.scales * lossRatio);
      this.state.scales = Math.max(0, this.state.scales - scalesLost);
      this.meta.highestLevel = Math.max(this.meta.highestLevel, this.state.level);
      saveMeta(this.meta);
      this.state.records = { ...this.meta, encyclopedia: { ...this.meta.encyclopedia } };
      this.state.respawnInfo = {
        shrineLabel: this.state.lastShrine?.label || '草むらの祠',
        scalesLost,
        remainingScales: this.state.scales,
      };
      soundEngine.setBgmMode('none');
      this.phase = 'gameOver';
      this.state.phase = 'gameOver';
      this.callbacks.onStateChange(this.state);
    }
  }

  healPlayer(amount) {
    if (amount <= 0) return;
    const before = this.state.hp;
    this.state.hp = Math.min(this.state.maxHP, this.state.hp + amount);
    const actual = this.state.hp - before;
    if (actual > 0) {
      this.emitFloatingText(`+${actual} HP`, this.playerPos.x, 1.5, this.playerPos.z, '#4ade80', false);
    }
  }

  updateDrops(dt) {
    const collected = [];
    for (let i = 0; i < this.drops.length; i++) {
      const d = this.drops[i];
      d.age += dt;
      if (d.y > 0.30 || d.vy > 0) {
        d.x += d.vx * dt;
        d.z += d.vz * dt;
        const damp = Math.max(0, 1 - dt * 4);
        d.vx *= damp;
        d.vz *= damp;
        d.y += d.vy * dt;
        d.vy -= 14 * dt;
        if (d.y < 0.30) { d.y = 0.30; d.vy = 0; }
      }
      const dx = this.playerPos.x - d.x;
      const dz = this.playerPos.z - d.z;
      const dist = Math.hypot(dx, dz);
      if (dist < this.effectiveMagnetRadius && d.age > 0.22 && dist > 0.01) {
        d.x += (dx / dist) * 13.5 * dt;
        d.z += (dz / dist) * 13.5 * dt;
      }
      d.mesh.position.set(d.x, d.y + Math.sin(this.animClock * 5 + i) * 0.08, d.z);
      d.mesh.rotation.y = this.animClock * 3;
      if (dist < 1.15 && d.age > 0.18) collected.push(i);
    }

    let totalXP = 0;
    let gainedScale = false;
    for (let j = collected.length - 1; j >= 0; j--) {
      const [orb] = this.drops.splice(collected[j], 1);
      this.dynamicRoot.remove(orb.mesh);
      disposeObject(orb.mesh);
      if (orb.isScale) {
        this.state.scales += 1;
        gainedScale = true;
      }
      totalXP += orb.xp;
    }

    if (totalXP > 0) {
      soundEngine.play('pickupXP');
      if (gainedScale) {
        const cost = GAME_CONFIG.scaleUpgradeCost(this.state.scaleUpgradeCount);
        if (this.state.scales === cost) {
          this.emitFloatingText('💎 ウロコ覚醒OK!', this.playerPos.x, 2.2, this.playerPos.z, '#38bdf8', true);
        }
      }
      this.gainXP(totalXP);
    }
  }

  gainXP(amount) {
    this.state.xp += amount;
    this.checkLevelUp();
  }

  checkLevelUp() {
    if (this.phase !== 'playing' || this.timers.victoryDelay > 0) return false;
    if (this.state.xp < this.state.xpToNext) return false;

    this.state.xp -= this.state.xpToNext;
    this.state.level += 1;
    this.state.xpToNext = GAME_CONFIG.xpRequired(this.state.level);
    this.state.maxHP += 18;
    // レベルアップ時は全回復ではなく30%回復
    this.healPlayer(Math.floor(this.state.maxHP * GAME_CONFIG.levelUpHealRatio));

    if (this.state.level > this.meta.highestLevel) {
      this.meta.highestLevel = this.state.level;
      saveMeta(this.meta);
    }

    const nextEvo = GAME_CONFIG.evolutionStage(this.state.level);
    const evolved = nextEvo.tier > this.state.evolution.tier;
    this.state.evolution = nextEvo;
    this.playerRig.applyEvolution(nextEvo);

    this.spawnSlashEffect(4.5, 0xfacc15, this.playerPos.x, this.playerPos.z);
    for (const c of this.creatures) {
      if (!c.spec.isPrey) {
        const dx = c.x - this.playerPos.x;
        const dz = c.z - this.playerPos.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 5.5 && dist > 0.01) {
          c.kbX = (dx / dist) * 12;
          c.kbZ = (dz / dist) * 12;
        }
      }
    }

    soundEngine.play('levelUp');
    if (evolved) {
      this.callbacks.onBanner(`🎉 進化！『${nextEvo.title}』になったぞ！`);
    }
    this.openEnchantmentSelection('level');
    return true;
  }

  // ============================================================
  // リスポーン・雰囲気・ボスHUD・インジケーター・カメラ
  // ============================================================
  updateRespawns(dt) {
    this.timers.respawn += dt;
    if (this.timers.respawn < 4.8) return;
    this.timers.respawn = 0;

    if (this.currentWorldId === 'world3') {
      const preyCount = this.creatures.filter((c) => c.spec.isPrey).length;
      if (preyCount < 13) {
        const pick = Math.random() < 0.08 ? 'rainbowBeetle' : 'glowBug';
        const zones = [[-16, 16], [-16, -16], [16, 16]];
        const [zx, zz] = zones[Math.floor(Math.random() * zones.length)];
        this.spawnCreature(pick, zx, zz, 11);
      }

      const enemyCount = this.creatures.filter((c) => !c.spec.isPrey && !c.spec.isBoss).length;
      if (enemyCount < 11) {
        const r = Math.random();
        if (r < 0.32) this.spawnCreature('nightMoth', -18, 12, 10);
        else if (r < 0.58) this.spawnCreature('swampToad', -16, -16, 10);
        else if (r < 0.85) this.spawnCreature('nightSpider', 18, 16, 10);
        else this.spawnCreature('falconGuard', 18, -12, 6);
      }
      return;
    }

    if (this.currentWorldId === 'world2') {
      const preyCount = this.creatures.filter((c) => c.spec.isPrey).length;
      if (preyCount < 13) {
        const kinds = ['bambooBeetle', 'riverShrimp', 'thunderCicada', 'bambooBeetle', 'riverShrimp'];
        const pick = Math.random() < 0.08 ? 'rainbowBeetle' : kinds[Math.floor(Math.random() * kinds.length)];
        const zones = [[-16, 16], [-16, -16], [16, 16]];
        const [zx, zz] = zones[Math.floor(Math.random() * zones.length)];
        this.spawnCreature(pick, zx, zz, 11);
      }

      const enemyCount = this.creatures.filter((c) => !c.spec.isPrey && !c.spec.isBoss).length;
      if (enemyCount < 11) {
        const r = Math.random();
        if (r < 0.28) this.spawnCreature('bambooMantis', -18, 12, 10);
        else if (r < 0.52) this.spawnCreature('riverCrab', -16, -16, 10);
        else if (r < 0.72) this.spawnCreature('viperScout', 18, 16, 10);
        else if (r < 0.86) this.spawnCreature('hornetScout', -20, -18, 7);
        else this.spawnCreature('falconGuard', 18, -12, 6);
      }
      return;
    }

    const preyCount = this.creatures.filter((c) => c.spec.isPrey).length;
    if (preyCount < 13) {
      const kinds = ['ant', 'pillbug', 'grasshopper', 'pillbug', 'ant'];
      const pick = Math.random() < 0.08 ? 'goldenBeetle' : kinds[Math.floor(Math.random() * kinds.length)];
      const zones = [[-16, 16], [-16, -16], [16, 16]];
      const [zx, zz] = zones[Math.floor(Math.random() * zones.length)];
      this.spawnCreature(pick, zx, zz, 11);
    }

    const enemyCount = this.creatures.filter((c) => !c.spec.isPrey && !c.spec.isBoss).length;
    if (enemyCount < 10) {
      const r = Math.random();
      if (r < 0.35) this.spawnCreature('spider', -16, -16, 10);
      else if (r < 0.65) this.spawnCreature('centipede', 18, 16, 10);
      else if (r < 0.85) this.spawnCreature('soldierAnt', -20, 14, 7);
      else this.spawnCreature('crowScout', 18, -12, 6);
    }
  }

  applyAtmosphereImmediate(area) {
    const lt = getLoopTheme(this.state?.loopLevel || 0);
    const skyCol = new THREE.Color(area.skyColor);
    const fogCol = new THREE.Color(area.fogColor);
    const sunCol = new THREE.Color(area.sunColor);
    if (lt) {
      skyCol.lerp(new THREE.Color(lt.skyColor), 0.55);
      fogCol.lerp(new THREE.Color(lt.fogColor), 0.52);
      sunCol.lerp(new THREE.Color(lt.sunColor), 0.45);
    }
    this.scene.background.copy(skyCol);
    this.scene.fog.color.copy(fogCol);
    this.scene.fog.near = this.mapMode === 'overworld' ? 28 : 34;
    this.scene.fog.far = this.mapMode === 'overworld' ? 62 : 86;
    this.sunLight.color.copy(sunCol);
    const isW3 = this.currentWorldId === 'world3' && (this.mapMode === 'overworld' || this.mapMode === 'bossArena');
    const moonMult = isW3 ? (this.state.moonPhase === 'new' ? 0.48 : 1.25) : 1.0;
    this.sunLight.intensity = area.sunIntensity * moonMult;
    if (this.ambientLight) {
      this.ambientLight.intensity = isW3 ? (this.state.moonPhase === 'new' ? 0.38 : 0.62) : 0.78;
    }
    this.targetSkyColor.copy(skyCol);
    this.targetFogColor.copy(fogCol);
    this.targetSunColor.copy(sunCol);
  }

  updateAreaAndBoss(dt) {
    const area = this.getBiomeAtPos(this.playerPos.x, this.playerPos.z);
    if (area.id !== this.state.currentArea.id) {
      this.state.currentArea = area;
      const lt = getLoopTheme(this.state?.loopLevel || 0);
      this.targetSkyColor.setHex(area.skyColor);
      this.targetFogColor.setHex(area.fogColor);
      this.targetSunColor.setHex(area.sunColor);
      if (lt) {
        this.targetSkyColor.lerp(new THREE.Color(lt.skyColor), 0.55);
        this.targetFogColor.lerp(new THREE.Color(lt.fogColor), 0.52);
        this.targetSunColor.lerp(new THREE.Color(lt.sunColor), 0.45);
      }
      this.callbacks.onBanner(`🗺️ ${area.name} — ${area.subtitle}`);
    }

    const lerpRate = Math.min(1, dt * 2.2);
    this.scene.background.lerp(this.targetSkyColor, lerpRate);
    this.scene.fog.color.lerp(this.targetFogColor, lerpRate);
    this.sunLight.color.lerp(this.targetSunColor, lerpRate);
    const isW3 = this.currentWorldId === 'world3';
    const moonSunMult = isW3
      ? (this.state.moonPhase === 'new' ? (this.state.isSunBasking ? 0.85 : 0.48) : 1.25)
      : 1.0;
    const targetSunInt = this.state.currentArea.sunIntensity * moonSunMult;
    this.sunLight.intensity += (targetSunInt - this.sunLight.intensity) * lerpRate;
    if (this.ambientLight) {
      const targetAmb = isW3
        ? (this.state.moonPhase === 'new' ? (this.state.isSunBasking ? 0.56 : 0.38) : 0.62)
        : 0.78;
      this.ambientLight.intensity += (targetAmb - this.ambientLight.intensity) * lerpRate;
    }

    const isW2 = this.currentWorldId === 'world2';
    const fieldBgm = this.fieldBgmFor();

    const bosses = this.creatures.filter((c) => c.hp > 0 && (c.spec.isFinalBoss || c.isOverworldRematch));
    const bc = this.overworld?.bossArenaCenter;
    const activeInfos = bosses
      .map((b) => {
        const dist = Math.hypot(b.x - this.playerPos.x, b.z - this.playerPos.z);
        const hx = b.spec.isFinalBoss && bc ? bc.x : (b.homeX ?? b.x);
        const hz = b.spec.isFinalBoss && bc ? bc.z : (b.homeZ ?? b.z);
        const homeDist = Math.hypot(this.playerPos.x - hx, this.playerPos.z - hz);
        const engaged = b.hp < b.maxHP || (b.bossPhase || 1) > 1;
        const visible = b.spec.isFinalBoss
          ? (engaged ? homeDist < 36 : dist < 22)
          : (engaged ? homeDist < 26 : dist < 14);
        return { boss: b, dist, homeDist, engaged, visible };
      })
      .filter((i) => i.visible)
      .sort((a, b) => {
        if (a.engaged !== b.engaged) return a.engaged ? -1 : 1;
        if (a.boss.spec.isFinalBoss !== b.boss.spec.isFinalBoss) return a.boss.spec.isFinalBoss ? -1 : 1;
        return a.dist - b.dist;
      });
    const activeBoss = activeInfos[0]?.boss || null;
    if (activeBoss) {
      let bossHP = activeBoss.hp;
      let bossMaxHP = activeBoss.maxHP;
      let bossEnraged = activeBoss.spec.isFinalBoss
        ? (activeBoss.bossPhase || 1) >= 2
        : Boolean(activeBoss.enragedTriggered || activeBoss.hp <= activeBoss.maxHP * 0.5);
      let bossLabel = activeBoss.spec.name;
      if (activeBoss.spec.kind === 'bossTwinCrow') {
        const twins = this.creatures.filter((c) => c.hp > 0 && c.spec.kind === 'bossTwinCrow');
        bossHP = twins.reduce((acc, t) => acc + Math.max(0, t.hp), 0);
        bossMaxHP = twins.reduce((acc, t) => acc + t.maxHP, 0);
        bossEnraged = twins.some((t) => t.enragedTriggered || t.hp <= t.maxHP * 0.5);
        if (twins.length > 1) bossLabel = `${activeBoss.spec.name}（${twins.length}体）`;
      }
      this.state.bossVisible = true;
      this.state.bossEnraged = bossEnraged;
      this.state.bossPhase = activeBoss.bossPhase || 1;
      this.state.bossName = activeBoss.isOverworldRematch ? `🔁 ${bossLabel}` : bossLabel;
      this.state.bossHP = bossHP;
      this.state.bossMaxHP = bossMaxHP;
      if (!activeBoss.isOverworldRematch && activeBoss.spec.isFinalBoss && !this.bossIntroShown) {
        this.bossIntroShown = true;
        soundEngine.play('bossWarning');
        this.callbacks.onBanner(isW3
          ? '🦉 最終ボス『大フクロウ王』があらわれた！光と月影、全4つの技を総動員しろ！'
          : (isW2
            ? '🦅 最終ボス『大トンビ王』があらわれた！真覚醒した4つの技で挑め！'
            : '👑 最終ボス『大カラス王』があらわれた！4つの技を総動員しろ！'));
      }
      if (this.timers.victoryDelay <= 0) {
        soundEngine.setBgmMode('boss');
      }
    } else {
      this.state.bossVisible = false;
      this.state.bossEnraged = false;
      if (this.timers.victoryDelay <= 0) soundEngine.setBgmMode(fieldBgm);
    }
  }

  updateDungeonBossHud() {
    const bosses = this.creatures.filter((c) => c.spec.isBoss);
    if (bosses.length > 0) {
      const totalHP = bosses.reduce((acc, b) => acc + Math.max(0, b.hp), 0);
      const totalMax = bosses.reduce((acc, b) => acc + b.maxHP, 0);
      const rawName = bosses.length > 1 ? `${bosses[0].spec.name}（${bosses.length}体）` : bosses[0].spec.name;
      this.state.bossVisible = true;
      this.state.bossName = bosses[0].isOverworldRematch ? `🔁 ${rawName}` : rawName;
      this.state.bossHP = totalHP;
      this.state.bossMaxHP = totalMax;
      this.state.bossEnraged = bosses.some((b) => (b.bossPhase || 1) >= 2 || b.enragedTriggered || b.hp <= b.maxHP * 0.5);
      this.state.bossPhase = bosses[0].bossPhase || 1;
    } else {
      this.state.bossVisible = false;
      this.state.bossEnraged = false;
    }
  }

  updateIndicators() {
    const nearest = this.findNearestCreature(this.effectiveAttackRange + 2.3);
    if (nearest && !nearest.burrowed) {
      this.targetRing.visible = true;
      const scale = Math.max(0.7, nearest.spec.radius * 1.15);
      const pulse = scale * (1 + Math.sin(this.animClock * 10) * 0.08);
      this.targetRing.scale.set(pulse, pulse, 1);
      this.targetRing.position.set(nearest.x, 0.06, nearest.z);
      this.targetRing.material.color.setHex(nearest.spec.isPrey ? 0xa3e635 : 0xfacc15);
      this.targetRing.material.emissive.setHex(nearest.spec.isPrey ? 0x65a30d : 0xf59e0b);
    } else {
      this.targetRing.visible = false;
    }

    if (this.mapMode === 'overworld') {
      const isW2 = this.currentWorldId === 'world2';
      const curCrests = this.getCurrentCrests();
      const curOrder = this.getCurrentCrestOrder();
      const finalDefeated = this.isFinalDefeatedIn();
      let target = null;
      if (curCrests.length >= curOrder.length && !finalDefeated && !this.state.bossVisible) {
        target = this.overworld.bossArenaCenter;
      } else if (curCrests.length < curOrder.length) {
        // 未クリアで最も近いダンジョン入口を紫/金矢印でガイド
        const uncleared = this.overworld.dungeonPortals.filter((p) => !curCrests.includes(p.crestId));
        uncleared.sort((a, b) =>
          Math.hypot(a.x - this.playerPos.x, a.z - this.playerPos.z) -
          Math.hypot(b.x - this.playerPos.x, b.z - this.playerPos.z)
        );
        if (uncleared[0] && Math.hypot(uncleared[0].x - this.playerPos.x, uncleared[0].z - this.playerPos.z) > 6) {
          target = uncleared[0];
        }
      } else if (this.currentWorldId === 'world1' && this.state.finalBossDefeated && this.state.world2Unlocked && !this.state.world2FinalBossDefeated && this.overworld.worldGate?.active) {
        if (Math.hypot(this.overworld.worldGate.x - this.playerPos.x, this.overworld.worldGate.z - this.playerPos.z) > 5) {
          target = this.overworld.worldGate;
        }
      } else if (this.currentWorldId === 'world3' && this.state.world3FinalBossDefeated && this.state.world4Unlocked && !this.state.world4FinalBossDefeated) {
        const w4Gate = (this.overworld.extraGates || []).find((g) => g.targetWorld === 'world4' && g.active);
        if (w4Gate && Math.hypot(w4Gate.x - this.playerPos.x, w4Gate.z - this.playerPos.z) > 5) {
          target = w4Gate;
        }
      } else if (isW2 && this.state.world2FinalBossDefeated && this.state.world3Unlocked && !this.state.world3FinalBossDefeated) {
        const w3Gate = (this.overworld.extraGates || []).find((g) => g.targetWorld === 'world3' && g.active);
        if (w3Gate && Math.hypot(w3Gate.x - this.playerPos.x, w3Gate.z - this.playerPos.z) > 5) {
          target = w3Gate;
        }
      }
      if (target) {
        this.compassArrow.visible = true;
        this.compassArrow.position.set(this.playerPos.x, 0, this.playerPos.z);
        this.compassArrow.rotation.y = Math.atan2(-(target.x - this.playerPos.x), -(target.z - this.playerPos.z));
      } else {
        this.compassArrow.visible = false;
      }
    } else if (this.mapMode === 'bossArena' && this.bossArenaCtx?.exitPortal && !this.creatures.some((c) => c.spec.isFinalBoss)) {
      const ep = this.bossArenaCtx.exitPortal;
      this.compassArrow.visible = true;
      this.compassArrow.position.set(this.playerPos.x, 0, this.playerPos.z);
      this.compassArrow.rotation.y = Math.atan2(-(ep.x - this.playerPos.x), -(ep.z - this.playerPos.z));
    } else {
      this.compassArrow.visible = false;
    }
  }

  updateAmbientMotes(dt) {
    const biomeId = this.state.currentArea.id;
    let moteColor = 0xfef08a;
    if (biomeId === 'crowTerritory' || biomeId === 'crowTower') moteColor = 0xc084fc;
    else if (biomeId === 'stumpWoods' || biomeId === 'rottingCavern') moteColor = 0x86efac;
    else if (biomeId === 'thunderCrag' || biomeId === 'thunderTemple') moteColor = 0xfacc15;
    else if (biomeId === 'kiteCliff' || biomeId === 'windSpire') moteColor = 0xfb923c;
    else if (biomeId === 'mistStream' || biomeId === 'waterfallCave') moteColor = 0x7dd3fc;
    else if (biomeId === 'bambooValley' || biomeId === 'bambooManor') moteColor = 0x6ee7b7;
    else if (biomeId === 'fireflyThicket' || biomeId === 'fireflyGrotto') moteColor = 0xbef264;
    else if (biomeId === 'toxicSwamp') moteColor = 0xd8b4fe;
    else if (biomeId === 'elderWoods' || biomeId === 'elderMaze') moteColor = 0x6ee7b7;
    else if (biomeId === 'moonShrine' || biomeId === 'moonAltar') moteColor = 0xe0e7ff;
    else if (biomeId === 'driftwoodBeach') moteColor = 0xfde68a;
    else if (biomeId === 'tidePools') moteColor = 0x67e8f9;
    else if (biomeId === 'blackReefCape') moteColor = 0x7dd3fc;
    else if (biomeId === 'lighthouseCliff') moteColor = 0xfca5a5;

    for (const m of this.ambientMotes) {
      m.phase += dt * m.speed;
      m.mesh.position.set(
        this.playerPos.x + m.ox + Math.sin(m.phase) * 0.8,
        m.y + Math.sin(m.phase * 1.6) * 0.35,
        this.playerPos.z + m.oz + Math.cos(m.phase) * 0.8
      );
      m.mesh.rotation.y = m.phase * 1.5;
      m.mesh.material.color.setHex(moteColor);
      m.mesh.material.emissive.setHex(moteColor);
    }
  }

  updateQuestDisplay() {
    if (this.mapMode === 'bossArena' && this.bossArenaCtx) {
      const cfg = this.bossArenaCtx.config;
      const alive = this.creatures.some((c) => c.spec.isFinalBoss);
      this.state.questText = cfg.name;
      this.state.questProgress = alive ? '1対1 決戦中！' : '南のポータルで帰還';
      return;
    }
    if (this.mapMode === 'dungeon' && this.dungeonCtx) {
      const d = this.dungeonCtx.dungeon;
      const r = this.dungeonCtx.room;
      this.state.questText = `${d.name}：${r.name}`;
      this.state.questProgress = r.hint || '謎を解いて奥へ進もう';
      return;
    }
    if (this.currentWorldId === 'world4') {
      const w4Count = this.state.world4Crests.length;
      if (w4Count < WORLD4_CREST_ORDER.length) {
        this.state.questText = '潮騒の磯の4ダンジョンで連携覚醒＆紋章を集めよう！';
        this.state.questProgress = `W4紋章: ${w4Count} / 4 ・ ${this.state.tidePhase === 'high' ? '満ち潮' : '引き潮'}`;
      } else if (!this.state.world4FinalBossDefeated) {
        this.state.questText = '北東『古灯台の断崖』で大イワガニ王をたおせ！';
        this.state.questProgress = this.state.bossVisible ? '潮騒決戦！' : '封印解除！北東へ';
      } else {
        this.state.questText = '潮騒の磯に平和が戻った！探索をつづけよう';
        this.state.questProgress = 'コンプリート！';
      }
      return;
    }
    if (this.currentWorldId === 'world3') {
      const w3Count = this.state.world3Crests.length;
      if (w3Count < WORLD3_CREST_ORDER.length) {
        this.state.questText = '月影の樹海の4ダンジョンで極覚醒＆紋章を集めよう';
        this.state.questProgress = `W3紋章: ${w3Count} / 4`;
      } else if (!this.state.world3FinalBossDefeated) {
        this.state.questText = '北東『月の祭壇』で大フクロウ王をたおせ！';
        this.state.questProgress = this.state.bossVisible ? '月夜決戦！' : '封印解除！北東へ';
      } else if (this.state.world4Unlocked && !this.state.world4FinalBossDefeated) {
        this.state.questText = '北の沼奥の青いゲートからW4『潮騒の磯とタイドプール』へ！';
        this.state.questProgress = 'W4解放済み！';
      } else {
        this.state.questText = '夜の森に朝が来た！探索をつづけよう';
        this.state.questProgress = 'コンプリート！';
      }
      return;
    }
    if (this.currentWorldId === 'world2') {
      const w2Count = this.state.world2Crests.length;
      if (w2Count < WORLD2_CREST_ORDER.length) {
        this.state.questText = '裏山の4ダンジョンで真覚醒＆紋章を集めよう';
        this.state.questProgress = `W2紋章: ${w2Count} / 4`;
      } else if (!this.state.world2FinalBossDefeated) {
        this.state.questText = '北東『大トンビの断崖』で大トンビ王をたおせ！';
        this.state.questProgress = this.state.bossVisible ? '天空決戦！' : '封印解除！北東へ';
      } else if (this.state.world3Unlocked && !this.state.world3FinalBossDefeated) {
        this.state.questText = '北の渓流奥の青いゲートからW3『月影の樹海』へ！';
        this.state.questProgress = 'W3解放済み！';
      } else {
        this.state.questText = '空と渓谷に平和が戻った！探索をつづけよう';
        this.state.questProgress = 'コンプリート！';
      }
      return;
    }
    const cCount = this.state.crests.length;
    if (cCount < CREST_ORDER.length) {
      if (this.state.eatenBugs < 4 && this.state.level < 2) {
        this.state.questText = '虫や隠れ場所を活用して成長しよう！';
        this.state.questProgress = `紋章 ${cCount}/4 ・ 虫 ${this.state.eatenBugs}/4`;
      } else {
        this.state.questText = '4つのダンジョンで紋章を集めよう（好きな順OK）';
        this.state.questProgress = `紋章: ${cCount} / 4`;
      }
    } else if (!this.state.finalBossDefeated) {
      this.state.questText = '北東『カラスのなわばり』で大カラス王をたおせ！';
      this.state.questProgress = this.state.bossVisible ? '最終決戦！' : '封印解除！北東へ';
    } else if (this.state.world2Unlocked && !this.state.world2FinalBossDefeated) {
      this.state.questText = '北東の黄金ゲートからワールド2『裏山と大渓谷』へ！';
      this.state.questProgress = 'W2解放済み！';
    } else {
      this.state.questText = '庭に平和が戻った！探索をつづけよう';
      this.state.questProgress = 'コンプリート！';
    }
  }

  syncMinimap() {
    if (this.mapMode === 'dungeon' && this.dungeonCtx && this.extensions.dungeonEngine) {
      this.state.minimap = this.extensions.dungeonEngine.buildDungeonMinimap(this);
      return;
    }
    if (this.mapMode === 'bossArena' && this.bossArenaCtx) {
      const ctx = this.bossArenaCtx;
      const R = ctx.arenaRadius || 24;
      const dots = this.creatures.map((c) => ({
        x: c.x / R,
        z: c.z / R,
        kind: c.spec.isBoss ? 'boss' : (c.spec.isPrey ? 'prey' : 'enemy'),
        aiState: c.aiState || 'chase',
      }));
      if (this.activeDecoy) {
        dots.push({ x: this.activeDecoy.x / R, z: this.activeDecoy.z / R, kind: 'decoy' });
      }
      this.state.minimap = {
        mode: 'bossArena',
        arenaRadius: R,
        accent: ctx.config.accent,
        cleared: !this.creatures.some((c) => c.spec.isFinalBoss),
        playerX: this.playerPos.x / R,
        playerZ: this.playerPos.z / R,
        playerFacing: this.playerFacing,
        pillars: ctx.elderTrees.map((p) => ({ x: p.x / R, z: p.z / R })),
        sunSlabs: ctx.sunSlabs.map((s) => ({ x: s.x / R, z: s.z / R })),
        exitPortal: { x: ctx.exitPortal.x / R, z: ctx.exitPortal.z / R },
        crystals: (this.bossCrystals || []).map((cr) => ({ x: cr.x / R, z: cr.z / R })),
        dots,
      };
      return;
    }
    const half = GAME_CONFIG.worldHalfSize;
    const dots = this.creatures.map((c) => ({
      x: c.x / half,
      z: c.z / half,
      kind: c.spec.isBoss ? 'boss' : (c.spec.isPrey ? 'prey' : 'enemy'),
      aiState: c.aiState || 'wander',
    }));
    if (this.activeDecoy) {
      dots.push({ x: this.activeDecoy.x / half, z: this.activeDecoy.z / half, kind: 'decoy' });
    }
    this.state.minimap = {
      ...this.createMinimapPayload(),
      playerX: this.playerPos.x / half,
      playerZ: this.playerPos.z / half,
      playerFacing: this.playerFacing,
      dots,
    };
  }

  updateCameraImmediate() {
    if (this.mapMode === 'dungeon') {
      const off = GAME_CONFIG.dungeonCameraOffset;
      const fx = Math.max(-6.5, Math.min(6.5, this.playerPos.x * 0.62));
      const fz = Math.max(-5.5, Math.min(5.5, this.playerPos.z * 0.62));
      const lx = fx * 0.92;
      const lz = fz * 0.92;
      this.camera.position.set(fx + off.x, off.y, fz + off.z);
      this.camera.lookAt(lx, 0.25, lz);
      this.sunLight.position.set(lx + 12, 28, lz + 12);
      this.sunLight.target.position.set(lx, 0, lz);
    } else if (this.mapMode === 'bossArena') {
      const off = GAME_CONFIG.cameraOffset;
      this.camera.position.set(this.playerPos.x + off.x, off.y + 1.8, this.playerPos.z + off.z + 1.5);
      this.camera.lookAt(this.playerPos.x, 0.35, this.playerPos.z);
      this.sunLight.position.set(this.playerPos.x + 14, 30, this.playerPos.z + 12);
      this.sunLight.target.position.set(this.playerPos.x, 0, this.playerPos.z);
    } else {
      const off = GAME_CONFIG.cameraOffset;
      this.camera.position.set(this.playerPos.x + off.x, off.y, this.playerPos.z + off.z);
      this.camera.lookAt(this.playerPos.x, 0.35, this.playerPos.z);
      this.sunLight.position.set(this.playerPos.x + 14, 28, this.playerPos.z + 12);
      this.sunLight.target.position.set(this.playerPos.x, 0, this.playerPos.z);
    }
  }

  updateCamera(dt) {
    if (this.cameraZoomOffset) {
      this.cameraZoomOffset *= Math.max(0, 1 - dt * 3.8);
      if (Math.abs(this.cameraZoomOffset) < 0.02) this.cameraZoomOffset = 0;
    }
    const zoomOff = this.cameraZoomOffset || 0;
    let tx;
    let ty;
    let tz;
    let lx;
    let lz;
    if (this.mapMode === 'dungeon') {
      const off = GAME_CONFIG.dungeonCameraOffset;
      const fx = Math.max(-6.5, Math.min(6.5, this.playerPos.x * 0.62));
      const fz = Math.max(-5.5, Math.min(5.5, this.playerPos.z * 0.62));
      tx = fx + off.x;
      ty = off.y + zoomOff * 0.72;
      tz = fz + off.z + zoomOff * 0.62;
      lx = fx * 0.92;
      lz = fz * 0.92;
    } else if (this.mapMode === 'bossArena') {
      const off = GAME_CONFIG.cameraOffset;
      tx = this.playerPos.x + off.x;
      ty = off.y + 1.8 + zoomOff * 0.72;
      tz = this.playerPos.z + off.z + 1.5 + zoomOff * 0.62;
      lx = this.playerPos.x;
      lz = this.playerPos.z;
    } else {
      const off = GAME_CONFIG.cameraOffset;
      tx = this.playerPos.x + off.x;
      ty = off.y + zoomOff * 0.72;
      tz = this.playerPos.z + off.z + zoomOff * 0.62;
      lx = this.playerPos.x;
      lz = this.playerPos.z;
    }

    const alpha = Math.min(1, dt * 6.5);
    let nx = this.camera.position.x + (tx - this.camera.position.x) * alpha;
    let ny = this.camera.position.y + (ty - this.camera.position.y) * alpha;
    let nz = this.camera.position.z + (tz - this.camera.position.z) * alpha;

    if (this.cameraShake > 0.01) {
      nx += (Math.random() * 2 - 1) * this.cameraShake;
      ny += (Math.random() * 2 - 1) * this.cameraShake * 0.5;
      nz += (Math.random() * 2 - 1) * this.cameraShake;
      this.cameraShake = Math.max(0, this.cameraShake - dt * 2.2);
    }

    this.camera.position.set(nx, ny, nz);
    this.camera.lookAt(lx, 0.3, lz);

    this.sunLight.position.set(lx + 14, 28, lz + 12);
    this.sunLight.target.position.set(lx, 0, lz);
  }

  spawnSlashEffect(radius, colorHex, x, z) {
    const mesh = buildSlashRing(Math.max(0.5, radius * 0.42), colorHex);
    mesh.position.set(x, 0.45, z);
    this.dynamicRoot.add(mesh);
    this.effects.push({ mesh, age: 0, dur: 0.24, type: 'ring' });
  }

  spawnBiteArcEffect(fwdX, fwdZ) {
    const isSword = this.state?.heroSkin === 'swordsman';
    const mesh = isSword
      ? makeBox(2.25, 0.14, 0.56, 0x7dd3fc, { castShadow: false, emissive: 0x38bdf8, emissiveIntensity: 0.9, unique: true, opacity: 0.92 })
      : makeBox(1.5, 0.16, 0.45, 0xfef08a, { castShadow: false, emissive: 0xfacc15, unique: true, opacity: 0.9 });
    mesh.position.set(this.playerPos.x + fwdX * (isSword ? 1.35 : 1.1), isSword ? 0.95 : 0.55, this.playerPos.z + fwdZ * (isSword ? 1.35 : 1.1));
    mesh.rotation.y = this.playerFacing;
    if (isSword) {
      mesh.rotation.z = this.state.comboStep === 2 ? 0.34 : -0.22;
    }
    this.dynamicRoot.add(mesh);
    this.effects.push({ mesh, age: 0, dur: 0.16, type: 'bite' });
  }

  spawnBeamEffect(x1, z1, x2, z2, colorHex = 0xfde047, width = 0.28, dur = 0.42) {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.max(0.1, Math.hypot(dx, dz));
    const mesh = makeBox(width, width * 0.75, len, colorHex, {
      castShadow: false,
      receiveShadow: false,
      emissive: colorHex,
      emissiveIntensity: 1.4,
      opacity: 0.92,
      unique: true,
    });
    mesh.position.set((x1 + x2) * 0.5, 0.85, (z1 + z2) * 0.5);
    mesh.rotation.y = Math.atan2(dx, dz);
    this.dynamicRoot.add(mesh);
    this.effects.push({ mesh, age: 0, dur, type: 'beam' });
  }

  spawnVoxelBurst(x, z, colorHex, count) {
    for (let i = 0; i < count; i++) {
      const mesh = makeBox(0.22, 0.22, 0.22, colorHex, { castShadow: false, emissive: colorHex });
      mesh.position.set(x, 0.55, z);
      this.dynamicRoot.add(mesh);
      this.effects.push({
        mesh, age: 0, dur: 0.38, type: 'burst',
        vx: (Math.random() * 2 - 1) * 5.2,
        vy: 3.0 + Math.random() * 3.8,
        vz: (Math.random() * 2 - 1) * 5.2,
      });
    }
  }

  updateEffects(dt) {
    for (let i = this.effects.length - 1; i >= 0; i--) {
      const e = this.effects[i];
      e.age += dt;
      const p = Math.min(1, e.age / e.dur);
      if (e.type === 'ring') {
        e.mesh.scale.setScalar(1 + p * 1.45);
        e.mesh.material.opacity = 0.85 * (1 - p);
      } else if (e.type === 'bite') {
        e.mesh.scale.setScalar(1 + p * 0.45);
        e.mesh.material.opacity = 0.9 * (1 - p);
      } else if (e.type === 'beam') {
        e.mesh.material.opacity = 0.92 * (1 - p);
        e.mesh.scale.x = Math.max(0.1, 1 - p * 0.7);
      } else if (e.type === 'burst') {
        e.mesh.position.x += e.vx * dt;
        e.mesh.position.y += e.vy * dt;
        e.mesh.position.z += e.vz * dt;
        e.vy -= 14 * dt;
        e.mesh.scale.setScalar(Math.max(0.05, 1 - p));
      }
      if (e.age >= e.dur) {
        this.dynamicRoot.remove(e.mesh);
        disposeObject(e.mesh);
        this.effects.splice(i, 1);
      }
    }
  }

  emitFloatingText(text, wx, wy, wz, color, isLarge) {
    const v = new THREE.Vector3(wx, wy, wz);
    v.project(this.camera);
    const sx = (v.x * 0.5 + 0.5) * window.innerWidth + (Math.random() * 24 - 12);
    const sy = (-v.y * 0.5 + 0.5) * window.innerHeight;
    this.callbacks.onFloatingText({ text, x: sx, y: sy, color, isLarge });
  }

  // ============================================================
  // 衝突・検索ヘルパー（円形＋AABB障害物、ステルスすり抜け対応）
  // ============================================================
  findNearestCreature(range) {
    let best = null;
    let bestD = range;
    for (const c of this.creatures) {
      if (c.burrowed) continue;
      const d = Math.hypot(c.x - this.playerPos.x, c.z - this.playerPos.z);
      if (d < bestD) {
        bestD = d;
        best = c;
      }
    }
    return best;
  }

  clampWorld(v) {
    const limit = this.mapMode === 'dungeon'
      ? GAME_CONFIG.dungeonRoomHalfW - 0.9
      : (this.mapMode === 'bossArena'
        ? (this.bossArenaCtx?.arenaRadius || 24) - 1.2
        : GAME_CONFIG.worldHalfSize - 1.2);
    return Math.max(-limit, Math.min(limit, v));
  }

  clampBounds(x, z, radius = 0.65) {
    if (this.mapMode === 'bossArena') {
      const maxR = Math.max(1, (this.bossArenaCtx?.arenaRadius || 24) - radius);
      const d = Math.hypot(x, z);
      if (d > maxR && d > 0.0001) {
        return { x: (x / d) * maxR, z: (z / d) * maxR };
      }
      return { x, z };
    }
    if (this.mapMode === 'dungeon') {
      const hw = GAME_CONFIG.dungeonRoomHalfW - radius;
      const hd = GAME_CONFIG.dungeonRoomHalfD - radius;
      return {
        x: Math.max(-hw, Math.min(hw, x)),
        z: Math.max(-hd, Math.min(hd, z)),
      };
    }
    const lim = GAME_CONFIG.worldHalfSize - 1.2;
    return {
      x: Math.max(-lim, Math.min(lim, x)),
      z: Math.max(-lim, Math.min(lim, z)),
    };
  }

  collidesObstacle(x, z, r) {
    for (const obs of this.obstacles) {
      if (Math.hypot(x - obs.x, z - obs.z) < obs.radius + r) return true;
    }
    for (const b of this.aabbObstacles) {
      if (!b.active) continue;
      if (x + r > b.minX && x - r < b.maxX && z + r > b.minZ && z - r < b.maxZ) return true;
    }
    return false;
  }

  resolveMovement(sx, sz, dx, dz, radius, opts = {}) {
    let clamped = this.clampBounds(sx + dx, sz + dz, radius);
    let nx = clamped.x;
    let nz = clamped.z;

    for (const obs of this.obstacles) {
      const ox = nx - obs.x;
      const oz = nz - obs.z;
      const dist = Math.hypot(ox, oz);
      const minD = obs.radius + radius;
      if (dist < minD) {
        const ux = dist > 0.001 ? ox / dist : 1;
        const uz = dist > 0.001 ? oz / dist : 0;
        nx = obs.x + ux * minD;
        nz = obs.z + uz * minD;
      }
    }

    for (const b of this.aabbObstacles) {
      if (!b.active) continue;
      if (opts.ignoreChasm && b.kind === 'chasm') continue;
      const canPassLight = opts.ignoreLightBarrier
        || (this.state.isMoltStealth && this.getSkillLevel('moltStealth') >= (b.requiredSkillLevel || 1));
      if (canPassLight && b.kind === 'lightBarrier') continue;

      // 薄い光の柵や壁をすり抜けないよう開始側(sx, sz)基準で押し戻す
      if (nx + radius > b.minX && nx - radius < b.maxX) {
        if (sz >= b.maxZ && nz - radius < b.maxZ) {
          nz = b.maxZ + radius;
          continue;
        }
        if (sz <= b.minZ && nz + radius > b.minZ) {
          nz = b.minZ - radius;
          continue;
        }
      }
      if (nz + radius > b.minZ && nz - radius < b.maxZ) {
        if (sx >= b.maxX && nx - radius < b.maxX) {
          nx = b.maxX + radius;
          continue;
        }
        if (sx <= b.minX && nx + radius > b.minX) {
          nx = b.minX - radius;
          continue;
        }
      }

      const closestX = Math.max(b.minX, Math.min(nx, b.maxX));
      const closestZ = Math.max(b.minZ, Math.min(nz, b.maxZ));
      const ox = nx - closestX;
      const oz = nz - closestZ;
      const distSq = ox * ox + oz * oz;
      if (distSq < radius * radius) {
        if (distSq > 0.00001) {
          const dist = Math.sqrt(distSq);
          nx = closestX + (ox / dist) * radius;
          nz = closestZ + (oz / dist) * radius;
        } else {
          // 矩形内部にいる場合は開始側へ押し出す
          const dl = Math.abs(sx - b.minX);
          const dr = Math.abs(b.maxX - sx);
          const dt = Math.abs(sz - b.minZ);
          const db = Math.abs(b.maxZ - sz);
          const m = Math.min(dl, dr, dt, db);
          if (m === dl) nx = b.minX - radius;
          else if (m === dr) nx = b.maxX + radius;
          else if (m === dt) nz = b.minZ - radius;
          else nz = b.maxZ + radius;
        }
      }
    }

    return this.clampBounds(nx, nz, radius);
  }
}
