import * as THREE from '../vendor/three.module.js';
import { GAME_CONFIG, BIOMES, CREATURE_SPECS, ENCHANTMENTS } from './config.js';
import { soundEngine } from './sound.js';
import {
  buildKanahebiRig,
  buildTailDecoy,
  buildCreatureRig,
  buildXPOrb,
  buildTelegraphRing,
  buildSlashRing,
  buildTargetRing,
  buildCompassArrow,
  buildAmbientMote,
  disposeObject,
  makeBox,
} from './voxels.js';
import { buildWorld, getBiomeAt } from './world.js';

const SAVE_KEY = 'kanahebi-dungeons-save-v1';

function lerpAngle(a, b, t) {
  let diff = ((b - a) % (Math.PI * 2));
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

function loadSaveData() {
  const fallback = {
    bestClearSeconds: null,
    totalWins: 0,
    highestLevel: 1,
    encyclopedia: {},
  };
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return {
      bestClearSeconds: typeof parsed.bestClearSeconds === 'number' ? parsed.bestClearSeconds : null,
      totalWins: typeof parsed.totalWins === 'number' ? parsed.totalWins : 0,
      highestLevel: typeof parsed.highestLevel === 'number' ? parsed.highestLevel : 1,
      encyclopedia: parsed.encyclopedia && typeof parsed.encyclopedia === 'object' ? parsed.encyclopedia : {},
    };
  } catch {
    return fallback;
  }
}

function persistSaveData(data) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  } catch {
    // プライベートブラウジング等の容量制限時は無視
  }
}

export class KanahebiGame {
  constructor(canvas, callbacks) {
    this.canvas = canvas;
    this.callbacks = callbacks;
    this.saveData = loadSaveData();

    // Three.js シーン・レンダラー・カメラ
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(BIOMES.meadow.skyColor);
    this.scene.fog = new THREE.Fog(BIOMES.meadow.fogColor, 28, 60);
    this.targetSkyColor = new THREE.Color(BIOMES.meadow.skyColor);
    this.targetFogColor = new THREE.Color(BIOMES.meadow.fogColor);
    this.targetSunColor = new THREE.Color(BIOMES.meadow.sunColor);

    this.camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.5, 130);
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    // ライティング（太陽光をプレイヤー周辺に追従させて影をクッキリ軽量化）
    const ambient = new THREE.AmbientLight(0xfffbeb, 0.78);
    this.scene.add(ambient);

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

    // ワールド構築
    const world = buildWorld();
    this.scene.add(world.root);
    this.obstacles = world.obstacles;
    this.sunSlabs = world.sunSlabs;
    this.pond = world.pond;
    this.spawnPoint = world.spawnPoint;
    this.bossArenaCenter = world.bossArenaCenter;

    this.dynamicRoot = new THREE.Group();
    this.scene.add(this.dynamicRoot);

    // 主人公カナヘビ＆インジケーター
    this.playerRig = buildKanahebiRig();
    this.dynamicRoot.add(this.playerRig.root);

    this.targetRing = buildTargetRing();
    this.scene.add(this.targetRing);

    this.compassArrow = buildCompassArrow();
    this.scene.add(this.compassArrow);

    // 浮遊する環境パーティクル（花粉・ホタル・紫の霧）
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
    this.state = this.createInitialState();
    this.playerPos = { x: this.spawnPoint.x, z: this.spawnPoint.z };
    this.playerFacing = 0.4;
    this.moveInput = { x: 0, z: 0 };
    this.animClock = 0;
    this.playElapsed = 0;

    // アクションタイマー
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
      sunSlabTick: 0,
      waterBoost: 0,
      splashCd: 0,
      tailDropCd: 0,
      tailRegrow: 0,
      respawn: 0,
      hudSync: 0,
      hitStop: 0,
      victoryDelay: 0,
    };
    this.dodgeDir = { x: 0, z: -1 };
    this.cameraShake = 0;

    // 動的エンティティ
    this.creatures = [];
    this.drops = [];
    this.effects = [];
    this.hazards = [];
    this.activeDecoy = null;
    this.bossIntroShown = false;

    this.playerRig.root.position.set(this.playerPos.x, 0, this.playerPos.z);
    this.populateTitleCreatures();
    this.updateCameraImmediate();

    window.addEventListener('resize', () => this.onResize());

    this.callbacks.onStateChange(this.state);
    this.lastTime = performance.now();
    this.loop = this.loop.bind(this);
    requestAnimationFrame(this.loop);
  }

  createInitialState() {
    const cost = GAME_CONFIG.scaleUpgradeCost(0);
    return {
      phase: 'title',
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
      isWaterBoosted: false,
      isTailDropped: false,
      comboStep: 0,
      dodgeCdRatio: 0,
      tailWhipCdRatio: 0,
      sunBaskCdRatio: 0,
      tailDropCdRatio: 0,
      dodgeCdLeft: 0,
      tailWhipCdLeft: 0,
      sunBaskCdLeft: 0,
      tailDropCdLeft: 0,
      potionCharge: 1,
      potionMaxCharge: GAME_CONFIG.potionMaxCharge,
      enchantRanks: {},
      levelUpChoices: [],
      currentArea: BIOMES.meadow,
      questText: 'まずは虫を5匹食べて成長しよう！',
      questProgress: '0 / 5',
      bossVisible: false,
      bossEnraged: false,
      bossName: CREATURE_SPECS.bossCrow.name,
      bossHP: CREATURE_SPECS.bossCrow.maxHP,
      bossMaxHP: CREATURE_SPECS.bossCrow.maxHP,
      playSeconds: 0,
      isNewRecord: false,
      records: { ...this.saveData },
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
    return {
      playerX: (this.playerPos ? this.playerPos.x : this.spawnPoint.x) / half,
      playerZ: (this.playerPos ? this.playerPos.z : this.spawnPoint.z) / half,
      playerFacing: this.playerFacing || 0,
      splitX: 4 / half,
      splitZ: -4 / half,
      pond: {
        x: this.pond.x / half,
        z: this.pond.z / half,
        w: (this.pond.halfW * 2) / half,
        h: (this.pond.halfD * 2) / half,
      },
      sunSlabs: this.sunSlabs.map((s) => ({ x: s.x / half, z: s.z / half })),
      bossArena: { x: this.bossArenaCenter.x / half, z: this.bossArenaCenter.z / half },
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

    if (this.activeDecoy) {
      this.dynamicRoot.remove(this.activeDecoy.mesh);
      disposeObject(this.activeDecoy.mesh);
      this.activeDecoy = null;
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
  // ゲーム開始・ポーズ・エンドレス再開
  // ============================================================
  startNewGame() {
    soundEngine.unlock();
    this.clearDynamicEntities();

    this.state = this.createInitialState();
    this.state.phase = 'playing';
    this.phase = 'playing';
    this.playElapsed = 0;
    this.bossIntroShown = false;

    this.playerPos = { x: this.spawnPoint.x, z: this.spawnPoint.z };
    this.playerFacing = 0.4;
    this.moveInput = { x: 0, z: 0 };
    Object.keys(this.timers).forEach((k) => { this.timers[k] = 0; });

    this.playerRig.visual.visible = true;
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
    soundEngine.setBgmMode('field');
    this.callbacks.onBanner('🌿 はじまりの草むら — 虫を食べて強くなろう！');
    this.callbacks.onStateChange(this.state);
  }

  togglePause() {
    if (this.phase === 'playing') {
      this.phase = 'paused';
      this.state.phase = 'paused';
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
    soundEngine.setBgmMode('field');
    this.callbacks.onBanner('👑 庭の王者として冒険をつづけよう！');
    this.spawnCreature('goldenBeetle', -12, 12, 8);
    this.spawnCreature('goldenBeetle', 16, 16, 8);
    this.spawnCreature('snake', 18, 18, 6);
    this.callbacks.onStateChange(this.state);
  }

  populateInitialCreatures() {
    // はじまりの草むら
    for (let i = 0; i < 5; i++) this.spawnCreature('ant', -16, 16, 13);
    for (let i = 0; i < 5; i++) this.spawnCreature('pillbug', -15, 16, 13);
    for (let i = 0; i < 2; i++) this.spawnCreature('grasshopper', -10, 10, 10);
    this.spawnCreature('goldenBeetle', -24, 10, 5);

    // 切り株の森
    for (let i = 0; i < 4; i++) this.spawnCreature('grasshopper', -16, -16, 12);
    for (let i = 0; i < 2; i++) this.spawnCreature('pillbug', -16, -16, 12);
    for (let i = 0; i < 4; i++) this.spawnCreature('spider', -16, -16, 12);
    for (let i = 0; i < 2; i++) this.spawnCreature('centipede', -20, -22, 8);

    // 日向ぼっこ岩場
    for (let i = 0; i < 3; i++) this.spawnCreature('grasshopper', 18, 16, 11);
    this.spawnCreature('goldenBeetle', 24, 20, 5);
    for (let i = 0; i < 3; i++) this.spawnCreature('centipede', 16, 16, 10);
    for (let i = 0; i < 2; i++) this.spawnCreature('snake', 22, 18, 8);

    // カラスのなわばり
    this.spawnCreature('spider', 12, -14, 4);
    this.spawnCreature('snake', 12, -24, 4);
    this.spawnCreature('bossCrow', this.bossArenaCenter.x, this.bossArenaCenter.z, 0.5);
  }

  spawnCreature(kind, cx, cz, spread) {
    const spec = CREATURE_SPECS[kind];
    let px = cx;
    let pz = cz;
    for (let i = 0; i < 12; i++) {
      const tx = this.clampWorld(cx + (Math.random() * 2 - 1) * spread);
      const tz = this.clampWorld(cz + (Math.random() * 2 - 1) * spread);
      if (!this.collidesObstacle(tx, tz, spec.radius + 0.5)) {
        px = tx;
        pz = tz;
        break;
      }
    }
    const rig = buildCreatureRig(kind, spec.isPrey, spec.isBoss);
    rig.root.position.set(px, 0, pz);
    this.dynamicRoot.add(rig.root);

    this.creatures.push({
      spec,
      rig,
      x: px,
      z: pz,
      homeX: px,
      homeZ: pz,
      facing: Math.random() * Math.PI * 2,
      hp: spec.maxHP,
      maxHP: spec.maxHP,
      kbX: 0,
      kbZ: 0,
      wanderX: 0,
      wanderZ: 0,
      wanderTimer: 0,
      attackCd: 0,
      telegraphLeft: 0,
      telegraphMesh: null,
      telegraphTargetX: 0,
      telegraphTargetZ: 0,
      enragedTriggered: false,
      bossAttackCount: 0,
      hitFlashLeft: 0,
      animPhase: Math.random() * Math.PI * 2,
      hopY: 0,
    });
  }

  // ============================================================
  // 入力・アクションAPI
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

  get effectiveMoveSpeed() {
    const rank = this.state.enchantRanks.swiftLegs || 0;
    let s = GAME_CONFIG.baseMoveSpeed * (1 + rank * 0.15);
    if (this.state.isSunBasking) s *= 1.25;
    if (this.state.isTailDropped) s *= 1.20;
    if (this.state.isWaterBoosted) s *= 1.15;
    return s;
  }

  get effectiveAttack() {
    const rank = this.state.enchantRanks.sharpFangs || 0;
    const lvBonus = (this.state.level - 1) * 3.5;
    let a = (GAME_CONFIG.baseAttack + lvBonus) * (1 + rank * 0.25);
    if (this.state.isSunBasking) a *= 1.35;
    return a;
  }

  get effectiveDefense() {
    const rank = this.state.enchantRanks.toughScales || 0;
    return GAME_CONFIG.baseDefense + (this.state.level - 1) + rank * 2;
  }

  get effectiveAttackRange() {
    return GAME_CONFIG.baseAttackRange * (0.9 + this.state.evolution.scale * 0.18);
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

  triggerBasicAttack() {
    if (this.phase !== 'playing' || this.timers.attackCd > 0) return;

    this.timers.attackCd = GAME_CONFIG.attackCooldown;
    this.state.comboStep = (this.state.comboStep % 3) + 1;
    this.timers.comboReset = GAME_CONFIG.comboResetTime;

    // 近くの虫や敵へ自動向き補正
    const nearest = this.findNearestCreature(this.effectiveAttackRange + 2.3);
    if (nearest) {
      const dx = nearest.x - this.playerPos.x;
      const dz = nearest.z - this.playerPos.z;
      if (Math.hypot(dx, dz) > 0.05) {
        this.playerFacing = Math.atan2(-dx, -dz);
      }
    }

    const fwdX = -Math.sin(this.playerFacing);
    const fwdZ = -Math.cos(this.playerFacing);
    const stepped = this.resolveMovement(this.playerPos.x, this.playerPos.z, fwdX * 0.48, fwdZ * 0.48, 0.65);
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
      isFinisher ? 0.15 : 0
    );
    if (hitInfo.hit && (isFinisher || hitInfo.crit)) {
      this.timers.hitStop = 0.032;
    }
  }

  triggerDodge() {
    if (this.phase !== 'playing' || this.timers.dodgeCd > 0) return;

    this.timers.dodgeCd = GAME_CONFIG.dodgeCooldown * this.cooldownFactor;
    this.timers.dodgeActive = GAME_CONFIG.dodgeDuration;
    this.timers.invuln = Math.max(this.timers.invuln, GAME_CONFIG.dodgeDuration + 0.14);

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
    if (this.phase !== 'playing' || this.timers.tailWhipCd > 0) return;

    this.timers.tailWhipCd = GAME_CONFIG.tailWhipCooldown * this.cooldownFactor;
    this.timers.spinAnim = 0.36;

    const whipRank = this.state.enchantRanks.whipTail || 0;
    const penalty = this.state.isTailDropped ? 0.65 : 1.0;
    const range = (GAME_CONFIG.tailWhipRange + whipRank * 0.65) * penalty;
    const mult = (GAME_CONFIG.tailWhipDamageMultiplier + whipRank * 0.35) * penalty;

    this.spawnSlashEffect(range, 0x38bdf8, this.playerPos.x, this.playerPos.z);
    soundEngine.play('tailWhip');
    this.cameraShake = Math.max(this.cameraShake, 0.25);
    const hitInfo = this.performMeleeHit(this.playerPos.x, this.playerPos.z, range, mult, 13.0, 0.20);
    if (hitInfo.hit) {
      this.timers.hitStop = 0.036;
    }
  }

  triggerSunBask() {
    if (this.phase !== 'playing' || this.timers.sunBaskCd > 0) return;

    this.timers.sunBaskCd = GAME_CONFIG.sunBaskCooldown * this.cooldownFactor;
    this.timers.sunBaskActive = GAME_CONFIG.sunBaskDuration + (this.state.onSunSlab ? 2.0 : 0);
    this.timers.sunBaskTick = 0;
    this.state.isSunBasking = true;

    soundEngine.play('sunBask');
    this.spawnSlashEffect(2.4, 0xfacc15, this.playerPos.x, this.playerPos.z);
    const msg = this.state.onSunSlab ? '☀️ 岩場ひなたぼっこ大強化！' : '☀️ ひなたぼっこ！';
    this.emitFloatingText(msg, this.playerPos.x, 1.8, this.playerPos.z, '#facc15', true);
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
    const decoyMesh = buildTailDecoy();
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
    this.spawnVoxelBurst(this.playerPos.x, this.playerPos.z, 0xd4b483, 8);
    this.emitFloatingText('✂️ しっぽ切り！', this.playerPos.x, 1.8, this.playerPos.z, '#fde047', true);
  }

  triggerPotion() {
    if (this.phase !== 'playing' || this.state.potionCharge <= 0 || this.state.hp >= this.state.maxHP) return;

    this.state.potionCharge -= 1;
    const heal = Math.max(25, Math.floor(this.state.maxHP * GAME_CONFIG.potionHealRatio));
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
    this.healPlayer(Math.floor(this.state.maxHP * 0.35));

    soundEngine.play('scalePowerup');
    this.spawnSlashEffect(3.4, 0x38bdf8, this.playerPos.x, this.playerPos.z);
    this.spawnVoxelBurst(this.playerPos.x, this.playerPos.z, 0x38bdf8, 12);
    this.emitFloatingText('💎 ウロコ覚醒！', this.playerPos.x, 2.0, this.playerPos.z, '#38bdf8', true);

    this.openEnchantmentSelection('scale');
  }

  openEnchantmentSelection(reason) {
    const shuffled = [...ENCHANTMENTS].sort(() => Math.random() - 0.5);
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

    this.state.enchantRanks[id] = (this.state.enchantRanks[id] || 0) + 1;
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

    // 連続レベルアップ（一度に大量XP獲得時）を漏らさず処理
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

      // ボス撃破のドラマチック・スローモーション演出
      let dt = rawDt;
      if (this.timers.victoryDelay > 0) {
        this.timers.victoryDelay = Math.max(0, this.timers.victoryDelay - rawDt);
        dt = rawDt * 0.35;
        if (this.timers.victoryDelay === 0) {
          this.finalizeVictory();
          this.renderer.render(this.scene, this.camera);
          return;
        }
      }

      this.playElapsed += dt;
      this.state.playSeconds = Math.floor(this.playElapsed);
      this.updateCooldowns(dt);
      this.updatePlayer(dt);
      this.updateLandmarks(dt);
      this.updateTailDecoy(dt);
      this.updateCreatures(dt);
      this.updateHazards(dt);
      this.updateDrops(dt);
      this.updateEffects(dt);
      this.updateAmbientMotes(dt);
      this.updateRespawns(dt);
      this.updateAreaAndBoss(dt);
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

    if (t.waterBoost > 0) {
      t.waterBoost = Math.max(0, t.waterBoost - dt);
      this.state.isWaterBoosted = t.waterBoost > 0;
    }

    if (t.comboReset > 0) {
      t.comboReset = Math.max(0, t.comboReset - dt);
      if (t.comboReset === 0) this.state.comboStep = 0;
    }

    const sunCdMult = this.state.onSunSlab ? 2.0 : 1.0;
    t.dodgeCd = Math.max(0, t.dodgeCd - dt);
    t.tailWhipCd = Math.max(0, t.tailWhipCd - dt);
    t.sunBaskCd = Math.max(0, t.sunBaskCd - dt * sunCdMult);
    t.tailDropCd = Math.max(0, t.tailDropCd - dt);

    const cf = this.cooldownFactor;
    this.state.dodgeCdRatio = Math.min(1, t.dodgeCd / (GAME_CONFIG.dodgeCooldown * cf));
    this.state.tailWhipCdRatio = Math.min(1, t.tailWhipCd / (GAME_CONFIG.tailWhipCooldown * cf));
    this.state.sunBaskCdRatio = Math.min(1, t.sunBaskCd / (GAME_CONFIG.sunBaskCooldown * cf));
    this.state.tailDropCdRatio = Math.min(1, t.tailDropCd / (GAME_CONFIG.tailDropCooldown * cf));
    this.state.dodgeCdLeft = Math.ceil(t.dodgeCd);
    this.state.tailWhipCdLeft = Math.ceil(t.tailWhipCd);
    this.state.sunBaskCdLeft = Math.ceil(t.sunBaskCd);
    this.state.tailDropCdLeft = Math.ceil(t.tailDropCd);

    if (t.sunBaskActive > 0) {
      t.sunBaskActive = Math.max(0, t.sunBaskActive - dt);
      t.sunBaskTick += dt;
      if (t.sunBaskTick >= 1.0) {
        t.sunBaskTick = 0;
        const bonus = this.state.onSunSlab ? 1.4 : 1.0;
        this.healPlayer(Math.max(5, Math.floor((this.state.maxHP / 14) * bonus)));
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
  }

  updateLandmarks(dt) {
    // 日向ぼっこ岩（乗ると温かく自動回復＆ひなたぼっこCT2倍速）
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
        this.emitFloatingText('☀️ ポカポカ岩！自動回復', this.playerPos.x, 1.7, this.playerPos.z, '#fde047', false);
      }
      this.timers.sunSlabTick += dt;
      if (this.timers.sunSlabTick >= 0.95) {
        this.timers.sunSlabTick = 0;
        if (this.state.hp < this.state.maxHP) {
          this.healPlayer(4);
        }
        this.spawnVoxelBurst(this.playerPos.x, this.playerPos.z, 0xfef08a, 2);
      }
    } else {
      this.timers.sunSlabTick = 0;
    }

    // キラキラ池（水あびで少しの間スピードUP！）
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

  updatePlayer(dt) {
    let moved = false;
    if (this.timers.dodgeActive > 0) {
      this.timers.dodgeActive = Math.max(0, this.timers.dodgeActive - dt);
      const spd = this.effectiveMoveSpeed * GAME_CONFIG.dodgeSpeedMultiplier * dt;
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

    const baseY = this.state.onSunSlab ? 0.48 : 0;
    this.playerRig.root.position.set(this.playerPos.x, baseY, this.playerPos.z);
    if (this.timers.spinAnim > 0) {
      const p = this.timers.spinAnim / 0.36;
      this.playerRig.root.rotation.y = this.playerFacing + p * Math.PI * 2;
    } else {
      this.playerRig.root.rotation.y = this.playerFacing;
    }

    // 被弾後の無敵点滅フィードバック
    if (this.timers.invuln > 0 && this.timers.dodgeActive <= 0) {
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

    this.playerRig.body.position.y = 0.34 + hop;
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

    const aura = this.playerRig.auraMesh;
    if (this.state.isSunBasking || this.state.onSunSlab) {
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

  updateTailDecoy(dt) {
    if (!this.activeDecoy) return;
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

  // ============================================================
  // 餌・天敵のAI＆攻撃処理（ボス第2形態＆羽根弾幕対応）
  // ============================================================
  updateCreatures(dt) {
    const targetX = this.activeDecoy ? this.activeDecoy.x : this.playerPos.x;
    const targetZ = this.activeDecoy ? this.activeDecoy.z : this.playerPos.z;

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

      // 赤予兆攻撃チャージ中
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
      } else {
        this.updateEnemyAI(c, targetX, targetZ, dt);
      }
      this.syncCreatureVisual(c);
    }
  }

  updatePreyAI(c, dt) {
    const dx = this.playerPos.x - c.x;
    const dz = this.playerPos.z - c.z;
    const dist = Math.hypot(dx, dz);

    if (this.phase === 'playing' && dist < c.spec.aggroRadius && dist > 0.01) {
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
        if (hDist > 9) {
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

  updateEnemyAI(c, tx, tz, dt) {
    const dx = tx - c.x;
    const dz = tz - c.z;
    const dist = Math.hypot(dx, dz);
    const enraged = c.spec.isBoss && c.hp <= c.maxHP * 0.5;

    // ボス第2形態突入演出
    if (enraged && !c.enragedTriggered) {
      c.enragedTriggered = true;
      if (c.rig.bossAuraMesh) c.rig.bossAuraMesh.visible = true;
      soundEngine.play('bossEnrage');
      this.spawnSlashEffect(6.2, 0xa855f7, c.x, c.z);
      this.cameraShake = Math.max(this.cameraShake, 0.42);
      this.callbacks.onBanner('🔥 大カラスが本気を出した！黒い羽根の連続攻撃に気をつけろ！');
      this.emitFloatingText('🔥 第2形態！', c.x, 3.6, c.z, '#e879f9', true);
    }

    const mult = enraged ? 1.28 : 1.0;

    if (dist < c.spec.aggroRadius) {
      const nx = dist > 0.01 ? dx / dist : 0;
      const nz = dist > 0.01 ? dz / dist : -1;
      c.facing = lerpAngle(c.facing, Math.atan2(-nx, -nz), Math.min(1, dt * 9));

      // ボス第2形態の遠距離「黒い羽根の連続落下」
      if (enraged && c.attackCd <= 0 && dist <= 11.5 && c.bossAttackCount % 2 === 1) {
        c.bossAttackCount += 1;
        c.attackCd = 2.6;
        this.spawnBossFeatherBarrage(tx, tz, c.spec.attack * 0.85);
        soundEngine.play('bossWarning');
        this.emitFloatingText('🪶 黒い羽根の雨！', c.x, 3.6, c.z, '#c084fc', false);
        return;
      }

      if (dist <= c.spec.attackRange && c.attackCd <= 0) {
        if (c.spec.usesTelegraph) {
          c.bossAttackCount += 1;
          c.telegraphTargetX = tx;
          c.telegraphTargetZ = tz;
          c.telegraphLeft = c.spec.isBoss ? (enraged ? 0.78 : 1.05) : 0.85;
          const r = c.spec.isBoss ? 3.5 : 2.3;
          const ring = buildTelegraphRing(r);
          ring.position.set(tx, 0.06, tz);
          this.dynamicRoot.add(ring);
          c.telegraphMesh = ring;
        } else {
          c.attackCd = 1.45;
          const lunge = this.resolveMovement(c.x, c.z, nx * 0.65, nz * 0.65, c.spec.radius);
          c.x = lunge.x;
          c.z = lunge.z;
          if (!this.activeDecoy && Math.hypot(this.playerPos.x - c.x, this.playerPos.z - c.z) <= c.spec.attackRange + 0.65) {
            this.damagePlayer(c.spec.attack, c.x, c.z);
          }
        }
      } else if (dist > c.spec.attackRange * 0.72) {
        const spd = c.spec.speed * mult * dt;
        const next = this.resolveMovement(c.x, c.z, nx * spd, nz * spd, c.spec.radius);
        c.x = next.x;
        c.z = next.z;
      }
    } else {
      c.wanderTimer -= dt;
      if (c.wanderTimer <= 0) {
        c.wanderTimer = 2.0 + Math.random() * 2.0;
        const hx = c.homeX - c.x;
        const hz = c.homeZ - c.z;
        const hDist = Math.hypot(hx, hz);
        if (hDist > 7.5) {
          c.wanderX = hx / hDist;
          c.wanderZ = hz / hDist;
        } else {
          const a = Math.random() * Math.PI * 2;
          c.wanderX = Math.cos(a) * 0.45;
          c.wanderZ = Math.sin(a) * 0.45;
        }
      }
      if (Math.hypot(c.wanderX, c.wanderZ) > 0.05) {
        const spd = c.spec.speed * 0.5 * dt;
        const next = this.resolveMovement(c.x, c.z, c.wanderX * spd, c.wanderZ * spd, c.spec.radius);
        c.x = next.x;
        c.z = next.z;
        c.facing = Math.atan2(-c.wanderX, -c.wanderZ);
      }
    }
  }

  spawnBossFeatherBarrage(tx, tz, damage) {
    const offsets = [
      [0, 0, 0.90],
      [Math.cos(this.animClock) * 3.1, Math.sin(this.animClock) * 3.1, 1.18],
      [-Math.cos(this.animClock) * 3.1, -Math.sin(this.animClock) * 3.1, 1.44],
    ];
    for (const [ox, oz, delay] of offsets) {
      const hx = this.clampWorld(tx + ox);
      const hz = this.clampWorld(tz + oz);
      const radius = 2.25;
      const mesh = buildTelegraphRing(radius, 0xa855f7);
      mesh.position.set(hx, 0.07, hz);
      this.dynamicRoot.add(mesh);
      this.hazards.push({
        x: hx,
        z: hz,
        radius,
        mesh,
        timeLeft: delay,
        damage: Math.round(damage),
      });
    }
  }

  updateHazards(dt) {
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const h = this.hazards[i];
      h.timeLeft -= dt;
      const pulse = 0.90 + Math.sin(this.animClock * 26 + i) * 0.10;
      h.mesh.scale.set(pulse, 1, pulse);
      if (h.timeLeft <= 0) {
        this.dynamicRoot.remove(h.mesh);
        disposeObject(h.mesh);
        this.hazards.splice(i, 1);

        this.spawnSlashEffect(h.radius, 0xa855f7, h.x, h.z);
        this.spawnVoxelBurst(h.x, h.z, 0x312e81, 8);
        this.cameraShake = Math.max(this.cameraShake, 0.22);
        soundEngine.play('hitEnemy');

        if (Math.hypot(this.playerPos.x - h.x, this.playerPos.z - h.z) <= h.radius + 0.35) {
          this.damagePlayer(h.damage, h.x, h.z);
        }
      }
    }
  }

  executeTelegraphStrike(c) {
    const r = c.spec.isBoss ? 3.5 : 2.3;
    if (c.telegraphMesh) {
      this.dynamicRoot.remove(c.telegraphMesh);
      disposeObject(c.telegraphMesh);
      c.telegraphMesh = null;
    }
    c.attackCd = c.spec.isBoss ? (c.enragedTriggered ? 1.85 : 2.1) : 2.3;

    const sx = c.telegraphTargetX;
    const sz = c.telegraphTargetZ;
    const moved = this.resolveMovement(c.x, c.z, (sx - c.x) * 0.75, (sz - c.z) * 0.75, c.spec.radius);
    c.x = moved.x;
    c.z = moved.z;

    this.spawnSlashEffect(r, 0xef4444, sx, sz);
    this.cameraShake = Math.max(this.cameraShake, c.spec.isBoss ? 0.45 : 0.25);

    if (Math.hypot(this.playerPos.x - sx, this.playerPos.z - sz) <= r + 0.4) {
      this.damagePlayer(c.spec.attack, sx, sz);
    }
  }

  syncCreatureVisual(c) {
    const y = c.spec.isBoss ? 0.35 + Math.sin(c.animPhase * 0.8) * 0.35 : c.hopY;
    c.rig.root.position.set(c.x, y, c.z);
    c.rig.root.rotation.y = c.facing;

    if (c.rig.hpBarGroup) {
      c.rig.hpBarGroup.quaternion.copy(this.camera.quaternion);
    }
    if (c.rig.bossAuraMesh && c.rig.bossAuraMesh.visible) {
      c.rig.bossAuraMesh.rotation.z = this.animClock * 3.5;
      const pulse = 1 + Math.sin(this.animClock * 8) * 0.08;
      c.rig.bossAuraMesh.scale.set(pulse, pulse, 1);
    }

    if (c.spec.kind === 'bossCrow') {
      c.rig.animParts.forEach((wing, idx) => {
        const s = idx === 0 ? -1 : 1;
        const speed = c.enragedTriggered ? 1.55 : 1.1;
        wing.rotation.z = s * Math.sin(c.animPhase * speed) * 0.55;
      });
    } else if (c.spec.kind === 'snake' || c.spec.kind === 'centipede') {
      c.rig.animParts.forEach((seg, idx) => {
        seg.position.x = Math.sin(c.animPhase - idx * 0.7) * 0.14;
      });
    } else if (c.spec.kind === 'spider') {
      c.rig.animParts.forEach((leg, idx) => {
        const s = idx % 2 === 0 ? 1 : -1;
        leg.rotation.y = Math.sin(c.animPhase + idx) * 0.25 * s;
      });
    } else if (c.spec.kind === 'goldenBeetle') {
      c.rig.body.rotation.y = Math.sin(c.animPhase * 0.6) * 0.15;
    }
  }

  // ============================================================
  // ヒット・撃破・ドロップ・成長
  // ============================================================
  performMeleeHit(ox, oz, radius, dmgMult, kbStrength, bonusCrit) {
    const defeated = [];
    let anyHit = false;
    let anyCrit = false;

    for (let i = 0; i < this.creatures.length; i++) {
      const c = this.creatures[i];
      const dist = Math.hypot(c.x - ox, c.z - oz);
      if (dist <= radius + c.spec.radius) {
        anyHit = true;
        const isCrit = Math.random() < (this.critChance + bonusCrit);
        if (isCrit) anyCrit = true;
        const raw = this.effectiveAttack * dmgMult * (0.90 + Math.random() * 0.22);
        const damage = Math.max(1, Math.floor(raw * (isCrit ? 1.9 : 1.0)));

        c.hp -= damage;
        c.hitFlashLeft = 0.14;
        c.rig.setFlash(true);

        const kx = c.x - this.playerPos.x;
        const kz = c.z - this.playerPos.z;
        const kLen = Math.hypot(kx, kz) || 1;
        const kbScale = c.spec.isBoss ? 0.25 : 1.0;
        c.kbX = (kx / kLen) * kbStrength * kbScale;
        c.kbZ = (kz / kLen) * kbStrength * kbScale;

        c.rig.setHP(c.hp / c.maxHP);

        const label = isCrit ? `💥 ${damage}!` : `${damage}`;
        this.emitFloatingText(label, c.x, c.spec.isBoss ? 3.2 : 1.4, c.z, isCrit ? '#facc15' : '#ffffff', isCrit);
        soundEngine.play(isCrit ? 'critHit' : 'hitEnemy');
        this.cameraShake = Math.max(this.cameraShake, isCrit ? 0.24 : 0.10);

        if (c.hp <= 0) defeated.push(i);
      }
    }

    for (let j = defeated.length - 1; j >= 0; j--) {
      const [target] = this.creatures.splice(defeated[j], 1);
      this.handleCreatureDefeated(target);
    }

    return { hit: anyHit, crit: anyCrit };
  }

  recordEncyclopedia(kind) {
    const entry = this.saveData.encyclopedia[kind];
    const isNew = !entry || entry.count === 0;
    this.saveData.encyclopedia[kind] = { count: (entry?.count || 0) + 1 };
    persistSaveData(this.saveData);
    this.state.records = { ...this.saveData, encyclopedia: { ...this.saveData.encyclopedia } };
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
      const heal = Math.floor(c.spec.heal * (1 + appetiteRank * 0.30));
      this.healPlayer(heal);
      if (this.state.eatenBugs % 3 === 0 && this.state.potionCharge < this.state.potionMaxCharge) {
        this.state.potionCharge += 1;
        this.emitFloatingText('🍖 ポーション+1', this.playerPos.x, 2.0, this.playerPos.z, '#4ade80', false);
      }
      soundEngine.play('eatBug');
    } else {
      this.state.defeatedEnemies += 1;
    }

    const orbCount = c.spec.isBoss ? 12 : (c.spec.kind === 'snake' || c.spec.kind === 'goldenBeetle' ? 5 : 3);
    const xpPerOrb = Math.max(4, Math.floor(c.spec.xp / orbCount));
    for (let i = 0; i < orbCount; i++) {
      const isScale = (i === 0 && !c.spec.isPrey) || c.spec.kind === 'goldenBeetle' || (c.spec.isBoss && i < 4);
      const mesh = buildXPOrb(isScale);
      mesh.position.set(c.x, 0.65, c.z);
      this.dynamicRoot.add(mesh);
      const ang = Math.random() * Math.PI * 2;
      const spd = 1.8 + Math.random() * 1.8;
      this.drops.push({
        mesh,
        x: c.x,
        z: c.z,
        y: 0.65,
        vy: 3.6 + Math.random() * 1.6,
        vx: Math.cos(ang) * spd,
        vz: Math.sin(ang) * spd,
        xp: xpPerOrb,
        isScale,
        age: 0,
      });
    }

    this.updateQuestDisplay();

    if (c.spec.isBoss) {
      // 残っているハザード予兆を消去し、撃破演出後にクリア画面へ
      for (const h of this.hazards) {
        this.dynamicRoot.remove(h.mesh);
        disposeObject(h.mesh);
      }
      this.hazards = [];
      this.state.bossVisible = false;
      this.state.bossEnraged = false;
      this.state.bossHP = 0;
      this.spawnSlashEffect(7.0, 0xfacc15, c.x, c.z);
      this.spawnVoxelBurst(c.x, c.z, 0xfacc15, 22);
      this.cameraShake = 0.55;
      soundEngine.setBgmMode('none');
      soundEngine.play('victory');
      this.callbacks.onBanner('👑 ボス・大カラスをたおした！！');
      this.timers.victoryDelay = 0.95;
    }
  }

  finalizeVictory() {
    this.saveData.totalWins += 1;
    this.saveData.highestLevel = Math.max(this.saveData.highestLevel, this.state.level);
    let isNewRecord = false;
    if (this.saveData.bestClearSeconds === null || this.state.playSeconds < this.saveData.bestClearSeconds) {
      this.saveData.bestClearSeconds = this.state.playSeconds;
      isNewRecord = true;
    }
    persistSaveData(this.saveData);
    this.state.isNewRecord = isNewRecord;
    this.state.records = { ...this.saveData, encyclopedia: { ...this.saveData.encyclopedia } };
    this.phase = 'victory';
    this.state.phase = 'victory';
    this.callbacks.onStateChange(this.state);
  }

  damagePlayer(rawDamage, fromX, fromZ) {
    if (this.timers.invuln > 0 || this.timers.victoryDelay > 0) return;
    const damage = Math.max(3, rawDamage - this.effectiveDefense);
    this.state.hp = Math.max(0, this.state.hp - damage);
    this.timers.invuln = 0.65;
    this.cameraShake = Math.max(this.cameraShake, 0.32);

    const dx = this.playerPos.x - fromX;
    const dz = this.playerPos.z - fromZ;
    const len = Math.hypot(dx, dz) || 1;
    const kb = this.resolveMovement(this.playerPos.x, this.playerPos.z, (dx / len) * 1.1, (dz / len) * 1.1, 0.65);
    this.playerPos.x = kb.x;
    this.playerPos.z = kb.z;

    this.emitFloatingText(`-${damage}`, this.playerPos.x, 1.7, this.playerPos.z, '#fb7185', true);
    if (this.callbacks.onDamageFlash) this.callbacks.onDamageFlash();
    soundEngine.play('hurt');

    if (this.state.hp <= 0) {
      this.saveData.highestLevel = Math.max(this.saveData.highestLevel, this.state.level);
      persistSaveData(this.saveData);
      this.state.records = { ...this.saveData, encyclopedia: { ...this.saveData.encyclopedia } };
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
        if (d.y < 0.30) {
          d.y = 0.30;
          d.vy = 0;
        }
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
    this.state.hp = this.state.maxHP;

    if (this.state.level > this.saveData.highestLevel) {
      this.saveData.highestLevel = this.state.level;
      persistSaveData(this.saveData);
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
  // リスポーン・エリア・雰囲気・ボス・インジケーター・カメラ
  // ============================================================
  updateRespawns(dt) {
    this.timers.respawn += dt;
    if (this.timers.respawn < 4.5) return;
    this.timers.respawn = 0;

    const preyCount = this.creatures.filter((c) => c.spec.isPrey).length;
    if (preyCount < 14) {
      const kinds = ['ant', 'pillbug', 'grasshopper', 'pillbug', 'ant', 'goldenBeetle'];
      const pick = Math.random() < 0.08 ? 'goldenBeetle' : kinds[Math.floor(Math.random() * 5)];
      const zones = [[-16, 16], [-16, -16], [16, 16]];
      const [zx, zz] = zones[Math.floor(Math.random() * zones.length)];
      this.spawnCreature(pick, zx, zz, 11);
    }

    const enemyCount = this.creatures.filter((c) => !c.spec.isPrey && !c.spec.isBoss).length;
    if (enemyCount < 7) {
      const pick = Math.random() < 0.65 ? 'spider' : 'centipede';
      const [zx, zz] = pick === 'spider' ? [-16, -16] : [18, 16];
      this.spawnCreature(pick, zx, zz, 10);
    }
  }

  applyAtmosphereImmediate(area) {
    this.scene.background.setHex(area.skyColor);
    this.scene.fog.color.setHex(area.fogColor);
    this.sunLight.color.setHex(area.sunColor);
    this.sunLight.intensity = area.sunIntensity;
    this.targetSkyColor.setHex(area.skyColor);
    this.targetFogColor.setHex(area.fogColor);
    this.targetSunColor.setHex(area.sunColor);
  }

  updateAreaAndBoss(dt) {
    const area = getBiomeAt(this.playerPos.x, this.playerPos.z);
    if (area.id !== this.state.currentArea.id) {
      this.state.currentArea = area;
      this.targetSkyColor.setHex(area.skyColor);
      this.targetFogColor.setHex(area.fogColor);
      this.targetSunColor.setHex(area.sunColor);
      this.callbacks.onBanner(`🗺️ ${area.name} — ${area.subtitle}`);
    }

    // エリアごとの空・霧・太陽光カラーを滑らかに補間
    const lerpRate = Math.min(1, dt * 2.2);
    this.scene.background.lerp(this.targetSkyColor, lerpRate);
    this.scene.fog.color.lerp(this.targetFogColor, lerpRate);
    this.sunLight.color.lerp(this.targetSunColor, lerpRate);
    this.sunLight.intensity += (this.state.currentArea.sunIntensity - this.sunLight.intensity) * lerpRate;

    const boss = this.creatures.find((c) => c.spec.isBoss);
    if (boss) {
      const dist = Math.hypot(boss.x - this.playerPos.x, boss.z - this.playerPos.z);
      const visible = dist < 18;
      this.state.bossVisible = visible;
      this.state.bossEnraged = boss.enragedTriggered;
      this.state.bossHP = boss.hp;
      this.state.bossMaxHP = boss.maxHP;
      if (visible && !this.bossIntroShown) {
        this.bossIntroShown = true;
        soundEngine.play('bossWarning');
        this.callbacks.onBanner('⚠️ ボス『大カラス』があらわれた！赤い予兆を回避せよ！');
      }
      if (this.timers.victoryDelay <= 0) {
        soundEngine.setBgmMode(visible ? 'boss' : 'field');
      }
    } else {
      this.state.bossVisible = false;
      this.state.bossEnraged = false;
      if (this.timers.victoryDelay <= 0) {
        soundEngine.setBgmMode('field');
      }
    }
  }

  updateIndicators() {
    // 攻撃ロックオン・ターゲットリング
    const nearest = this.findNearestCreature(this.effectiveAttackRange + 2.3);
    if (nearest) {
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

    // ボスクエスト中の方向ガイド矢印
    const boss = this.creatures.find((c) => c.spec.isBoss);
    const showCompass = boss && !this.state.bossVisible && this.state.eatenBugs >= 5 && this.state.defeatedEnemies >= 4;
    if (showCompass) {
      this.compassArrow.visible = true;
      this.compassArrow.position.set(this.playerPos.x, 0, this.playerPos.z);
      const dx = boss.x - this.playerPos.x;
      const dz = boss.z - this.playerPos.z;
      this.compassArrow.rotation.y = Math.atan2(-dx, -dz);
    } else {
      this.compassArrow.visible = false;
    }
  }

  updateAmbientMotes(dt) {
    const biomeId = this.state.currentArea.id;
    const moteColor = biomeId === 'crowTerritory'
      ? 0xc084fc
      : (biomeId === 'stumpWoods' ? 0x86efac : 0xfef08a);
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
    if (this.state.eatenBugs < 5) {
      this.state.questText = '虫を食べて体を大きくしよう！';
      this.state.questProgress = `${this.state.eatenBugs} / 5`;
    } else if (this.state.defeatedEnemies < 4) {
      this.state.questText = 'クモやムカデなど天敵を4匹たおそう！';
      this.state.questProgress = `${this.state.defeatedEnemies} / 4`;
    } else {
      this.state.questText = '北東『カラスのなわばり』でボス・大カラスをたおせ！';
      this.state.questProgress = this.state.bossVisible ? 'ボス出現中！' : '北東の紫矢印へ進め';
    }
  }

  syncMinimap() {
    const half = GAME_CONFIG.worldHalfSize;
    const dots = this.creatures.map((c) => ({
      x: c.x / half,
      z: c.z / half,
      kind: c.spec.isBoss ? 'boss' : (c.spec.isPrey ? 'prey' : 'enemy'),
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
    const off = GAME_CONFIG.cameraOffset;
    this.camera.position.set(this.playerPos.x + off.x, off.y, this.playerPos.z + off.z);
    this.camera.lookAt(this.playerPos.x, 0.35, this.playerPos.z);
    this.sunLight.position.set(this.playerPos.x + 14, 28, this.playerPos.z + 12);
    this.sunLight.target.position.set(this.playerPos.x, 0, this.playerPos.z);
  }

  updateCamera(dt) {
    const off = GAME_CONFIG.cameraOffset;
    const tx = this.playerPos.x + off.x;
    const ty = off.y;
    const tz = this.playerPos.z + off.z;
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
    this.camera.lookAt(this.playerPos.x, 0.35, this.playerPos.z);

    this.sunLight.position.set(this.playerPos.x + 14, 28, this.playerPos.z + 12);
    this.sunLight.target.position.set(this.playerPos.x, 0, this.playerPos.z);
  }

  spawnSlashEffect(radius, colorHex, x, z) {
    const mesh = buildSlashRing(Math.max(0.5, radius * 0.42), colorHex);
    mesh.position.set(x, 0.45, z);
    this.dynamicRoot.add(mesh);
    this.effects.push({ mesh, age: 0, dur: 0.24, type: 'ring' });
  }

  spawnBiteArcEffect(fwdX, fwdZ) {
    const mesh = makeBox(1.5, 0.16, 0.45, 0xfef08a, { castShadow: false, emissive: 0xfacc15, unique: true, opacity: 0.9 });
    mesh.position.set(this.playerPos.x + fwdX * 1.1, 0.55, this.playerPos.z + fwdZ * 1.1);
    mesh.rotation.y = this.playerFacing;
    this.dynamicRoot.add(mesh);
    this.effects.push({ mesh, age: 0, dur: 0.15, type: 'bite' });
  }

  spawnVoxelBurst(x, z, colorHex, count) {
    for (let i = 0; i < count; i++) {
      const mesh = makeBox(0.22, 0.22, 0.22, colorHex, { castShadow: false, emissive: colorHex });
      mesh.position.set(x, 0.55, z);
      this.dynamicRoot.add(mesh);
      this.effects.push({
        mesh,
        age: 0,
        dur: 0.38,
        type: 'burst',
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
  // 衝突・検索ヘルパー
  // ============================================================
  findNearestCreature(range) {
    let best = null;
    let bestD = range;
    for (const c of this.creatures) {
      const d = Math.hypot(c.x - this.playerPos.x, c.z - this.playerPos.z);
      if (d < bestD) {
        bestD = d;
        best = c;
      }
    }
    return best;
  }

  clampWorld(v) {
    const limit = GAME_CONFIG.worldHalfSize - 1.2;
    return Math.max(-limit, Math.min(limit, v));
  }

  collidesObstacle(x, z, r) {
    for (const obs of this.obstacles) {
      if (Math.hypot(x - obs.x, z - obs.z) < obs.radius + r) return true;
    }
    return false;
  }

  resolveMovement(sx, sz, dx, dz, radius) {
    let nx = this.clampWorld(sx + dx);
    let nz = this.clampWorld(sz + dz);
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
    return { x: this.clampWorld(nx), z: this.clampWorld(nz) };
  }
}
