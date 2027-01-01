// ワールド1〜4 最終ボス専用円形アリーナ（乱入ゼロ・再戦対応・石柱／古木／日向石完備）
import * as THREE from '../../vendor/three.module.js';
import {
  getMaterial,
  makeBox,
  buildStonePillar,
  buildSunStoneSlab,
  buildDungeonPortal,
} from '../voxels.js';

export const BOSS_ARENA_CONFIGS = {
  world1: {
    worldId: 'world1',
    bossKind: 'bossCrowKing',
    name: '大カラス王の玉座',
    subtitle: '4つの技と石柱を総動員して挑め！',
    icon: '👑',
    accent: '#c084fc',
    badgeColor: '#9333ea',
    floorColor: 0x3b3347,
    tileAltColor: 0x4b415a,
    ringColor: 0xa855f7,
    skyColor: 0x3b2c4e,
    fogColor: 0x3b2c4e,
    sunColor: 0xe9d5ff,
    sunIntensity: 0.92,
  },
  world2: {
    worldId: 'world2',
    bossKind: 'bossKiteKing',
    name: '大トンビ王の天空断崖',
    subtitle: '真覚醒した4つの技で決着をつけろ！',
    icon: '🦅',
    accent: '#f97316',
    badgeColor: '#ea580c',
    floorColor: 0x57453a,
    tileAltColor: 0x6b5344,
    ringColor: 0xf97316,
    skyColor: 0x7c4a2d,
    fogColor: 0x7c4a2d,
    sunColor: 0xfed7aa,
    sunIntensity: 1.05,
  },
  world3: {
    worldId: 'world3',
    bossKind: 'bossOwlKing',
    name: '大フクロウ王の月光殿',
    subtitle: '光と月影、極めた4技の総力戦！',
    icon: '🦉',
    accent: '#a5b4fc',
    badgeColor: '#6366f1',
    floorColor: 0x1e2238,
    tileAltColor: 0x282d4a,
    ringColor: 0x818cf8,
    skyColor: 0x0f172a,
    fogColor: 0x0f172a,
    sunColor: 0xc7d2fe,
    sunIntensity: 0.72,
  },
  world4: {
    worldId: 'world4',
    bossKind: 'bossRockCrabKing',
    name: '大イワガニ王の潮騒闘技場',
    subtitle: '連携覚醒と潮汐を味方に、岩甲の覇王を崩せ！',
    icon: '🦀',
    accent: '#06b6d4',
    badgeColor: '#0891b2',
    floorColor: 0xd6c48f,
    tileAltColor: 0xb8a06e,
    ringColor: 0x06b6d4,
    skyColor: 0x7dd3fc,
    fogColor: 0xbae6fd,
    sunColor: 0xfff7ed,
    sunIntensity: 1.12,
  },
};

export function buildWorldBossArena(worldId = 'world1') {
  const cfg = BOSS_ARENA_CONFIGS[worldId] || BOSS_ARENA_CONFIGS.world1;
  const root = new THREE.Group();
  const center = { x: 0, z: 0 };
  const arenaRadius = 24;
  const playerSpawn = { x: 0, z: 15.5 };
  const bossSpawn = { x: 0, z: -6.5 };

  // 円形土台プラットフォーム
  const platform = new THREE.Mesh(
    new THREE.CylinderGeometry(25.2, 26.2, 1.0, 48),
    getMaterial(cfg.floorColor)
  );
  platform.position.set(0, -0.52, 0);
  platform.receiveShadow = true;
  root.add(platform);

  // 中央フロアリング（交錯タイル風アクセント）
  const innerFloor = new THREE.Mesh(
    new THREE.CylinderGeometry(12.2, 12.2, 0.08, 40),
    getMaterial(cfg.tileAltColor)
  );
  innerFloor.position.set(0, -0.01, 0);
  innerFloor.receiveShadow = true;
  root.add(innerFloor);

  // 放射状の石畳ライン（視認性と距離感アップ）
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3 + 0.3;
    const strip = makeBox(1.1, 0.09, 23.2, cfg.tileAltColor, { castShadow: false });
    strip.position.set(Math.cos(a) * 11.6, -0.01, Math.sin(a) * 11.6);
    strip.rotation.y = Math.atan2(Math.cos(a), Math.sin(a));
    strip.receiveShadow = true;
    root.add(strip);
  }

  // 内側バトルリング
  const innerRingMat = getMaterial(cfg.ringColor, {
    opacity: 0.78,
    emissive: cfg.ringColor,
    emissiveIntensity: 0.95,
    unique: true,
  });
  const innerRing = new THREE.Mesh(
    new THREE.TorusGeometry(12.0, 0.18, 8, 48),
    innerRingMat
  );
  innerRing.rotation.x = Math.PI / 2;
  innerRing.position.set(0, 0.08, 0);
  root.add(innerRing);

  // 外周境界リング（光る境界）
  const outerRingMat = getMaterial(cfg.ringColor, {
    opacity: 0.85,
    emissive: cfg.ringColor,
    emissiveIntensity: 1.0,
    unique: true,
  });
  const outerRing = new THREE.Mesh(
    new THREE.TorusGeometry(24.2, 0.22, 8, 64),
    outerRingMat
  );
  outerRing.rotation.x = Math.PI / 2;
  outerRing.position.set(0, 0.12, 0);
  root.add(outerRing);

  // 外周の装飾石柱24本（視覚的な壁）
  for (let i = 0; i < 24; i++) {
    const a = (i * Math.PI * 2) / 24;
    const px = Math.cos(a) * 24.8;
    const pz = Math.sin(a) * 24.8;
    const postH = i % 2 === 0 ? 2.6 : 1.7;
    const post = makeBox(1.15, postH, 1.15, i % 2 === 0 ? 0x334155 : 0x475569);
    post.position.set(px, postH * 0.5, pz);
    post.rotation.y = -a;
    root.add(post);
    if (i % 4 === 0) {
      const cap = makeBox(0.5, 0.5, 0.5, cfg.ringColor, {
        emissive: cfg.ringColor,
        emissiveIntensity: 1.15,
        castShadow: false,
      });
      cap.position.set(px, postH + 0.35, pz);
      root.add(cap);
    }
  }

  // ギミック用石柱／古木6本（r = 10.5：激突ブレイク＆爪刺し用）
  const obstacles = [];
  const elderTrees = [];
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3 + 0.3;
    const px = Math.cos(a) * 10.5;
    const pz = Math.sin(a) * 10.5;
    const pillar = buildStonePillar();
    pillar.position.set(px, 0, pz);
    root.add(pillar);
    obstacles.push({ x: px, z: pz, radius: 0.95 });
    elderTrees.push({ x: px, z: pz });
  }

  // 日向石3基（r = 16.5：戦闘中の太陽光チャージ用）
  const sunSlabs = [];
  const slabAngles = [Math.PI * 0.25, Math.PI * 0.75, -Math.PI * 0.5];
  for (const a of slabAngles) {
    const sx = Math.cos(a) * 16.5;
    const sz = Math.sin(a) * 16.5;
    const slab = buildSunStoneSlab();
    slab.position.set(sx, 0, sz);
    root.add(slab);
    sunSlabs.push({ x: sx, z: sz, radius: 2.15 });
  }

  // 南側の帰還ポータル
  const exitPortalMesh = buildDungeonPortal(0x38bdf8, '🌍 ワールドへもどる');
  exitPortalMesh.position.set(0, 0, 21.0);
  exitPortalMesh.rotation.y = Math.PI;
  root.add(exitPortalMesh);

  // veil とリングをクリア後に金色へ切替えられるよう個別マテリアル化
  const exitVeil = exitPortalMesh.getObjectByName('portalVeil');
  const exitVeilMat = exitVeil ? exitVeil.material.clone() : null;
  if (exitVeil && exitVeilMat) exitVeil.material = exitVeilMat;

  const exitPortal = {
    x: 0,
    z: 21.0,
    radius: 2.3,
    mesh: exitPortalMesh,
  };

  function setCleared(cleared) {
    const col = cleared ? 0xfacc15 : 0x38bdf8;
    if (exitVeilMat) {
      exitVeilMat.color.setHex(col);
      exitVeilMat.emissive.setHex(col);
      exitVeilMat.emissiveIntensity = cleared ? 1.4 : 0.95;
    }
    outerRingMat.color.setHex(cleared ? 0xfacc15 : cfg.ringColor);
    outerRingMat.emissive.setHex(cleared ? 0xfacc15 : cfg.ringColor);
  }

  // ワールド3専用：空に浮かぶ大きな月＆満ち欠け連動
  let moonMat = null;
  if (cfg.worldId === 'world3') {
    moonMat = getMaterial(0xf8fafc, { emissive: 0xe0e7ff, emissiveIntensity: 1.3, unique: true });
    const moonMesh = new THREE.Mesh(new THREE.SphereGeometry(2.8, 18, 14), moonMat);
    moonMesh.position.set(0, 22, -22);
    root.add(moonMesh);
  }

  // ワールド4専用：灯台レンズ（鏡貝）2基＆潮汐の海リング
  const lensPosts = [];
  let tideRingMat = null;
  if (cfg.worldId === 'world4') {
    for (const a of [Math.PI * 0.75, -Math.PI * 0.25]) {
      const lx = Math.cos(a) * 15.5;
      const lz = Math.sin(a) * 15.5;
      const post = buildStonePillar();
      post.position.set(lx, 0, lz);
      root.add(post);
      const lens = makeBox(1.5, 1.5, 0.28, 0xfde047, {
        emissive: 0xfacc15, emissiveIntensity: 1.35, castShadow: false,
      });
      lens.position.set(lx, 3.1, lz);
      lens.rotation.set(0.5, -a + Math.PI / 2, 0.5);
      root.add(lens);
      const shell = makeBox(1.9, 0.5, 1.9, 0xfda4af, { emissive: 0xfb7185, emissiveIntensity: 0.55 });
      shell.position.set(lx, 2.15, lz);
      root.add(shell);
      obstacles.push({ x: lx, z: lz, radius: 0.95 });
      lensPosts.push({ x: lx, z: lz, radius: 1.6 });
    }
    tideRingMat = getMaterial(0x0891b2, { opacity: 0.16, emissive: 0x06b6d4, emissiveIntensity: 0.7, unique: true });
    const tideRing = new THREE.Mesh(new THREE.CylinderGeometry(23.6, 23.6, 0.1, 48), tideRingMat);
    tideRing.position.set(0, 0.03, 0);
    root.add(tideRing);
  }

  function updateTideVisual(level) {
    if (!tideRingMat) return;
    const lv = Math.max(0, Math.min(1, level));
    tideRingMat.opacity = 0.10 + lv * 0.34;
    innerRingMat.emissiveIntensity = 0.7 + lv * 0.8;
  }

  function updateMoonPhase(isFull) {
    if (!moonMat) return;
    moonMat.emissiveIntensity = isFull ? 1.35 : 0.14;
    moonMat.color.setHex(isFull ? 0xf8fafc : 0x334155);
    innerRingMat.opacity = isFull ? 0.85 : 0.25;
    innerRingMat.emissiveIntensity = isFull ? 1.4 : 0.22;
  }

  return {
    root,
    worldId: cfg.worldId,
    config: cfg,
    center,
    arenaRadius,
    playerSpawn,
    bossSpawn,
    exitPortal,
    obstacles,
    elderTrees,
    sunSlabs,
    updateMoonPhase,
    updateTideVisual,
    lensPosts,
    setCleared,
  };
}
