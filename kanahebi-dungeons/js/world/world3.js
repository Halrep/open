import * as THREE from '../../vendor/three.module.js';
import { WORLD3_BIOMES, WORLD3_CREST_ORDER, WORLD3_CRESTS, GAME_CONFIG } from '../config.js';
import {
  getMaterial,
  makeBox,
  buildVoxelTree,
  buildMossyRock,
  buildStonePillar,
  buildFlower,
  buildGrassTuft,
  buildTallGrassHide,
  buildHollowLogHide,
  buildRockCreviceHide,
  buildSaveShrine,
  buildDungeonPortal,
  buildSealedBossBarrier,
  buildWorldGate,
} from '../voxels.js';

// ワールド3のダンジョン（全4か所）のポータルを有効化
export const WORLD3_DUNGEONS_READY = true;

// 月の満ち欠け（満月10秒 → 新月10秒 の20秒周期）
export const MOON_CYCLE = { fullSeconds: 10, newSeconds: 10 };

export function getWorld3BiomeAt(x, z) {
  if (x >= 4 && z <= -4) return WORLD3_BIOMES.moonShrine;
  if (x >= 4 && z > -4) return WORLD3_BIOMES.elderWoods;
  if (x < 4 && z <= -4) return WORLD3_BIOMES.toxicSwamp;
  return WORLD3_BIOMES.fireflyThicket;
}

function buildMushroom(scale, capHex) {
  const g = new THREE.Group();
  const stem = makeBox(0.5 * scale, 1.1 * scale, 0.5 * scale, 0xe9d5ff);
  stem.position.set(0, 0.55 * scale, 0);
  const cap = makeBox(1.7 * scale, 0.55 * scale, 1.7 * scale, capHex, { emissive: capHex, emissiveIntensity: 0.35 });
  cap.position.set(0, 1.25 * scale, 0);
  const top = makeBox(1.0 * scale, 0.35 * scale, 1.0 * scale, capHex, { emissive: capHex, emissiveIntensity: 0.55 });
  top.position.set(0, 1.62 * scale, 0);
  g.add(stem, cap, top);
  return g;
}

export function buildWorld3Overworld() {
  const root = new THREE.Group();
  const obstacles = [];
  const half = GAME_CONFIG.worldHalfSize;

  // 1. 土台
  const baseFloor = new THREE.Mesh(
    new THREE.BoxGeometry(half * 2 + 12, 1.0, half * 2 + 12),
    getMaterial(0x0b1020)
  );
  baseFloor.position.set(0, -0.52, 0);
  baseFloor.receiveShadow = true;
  root.add(baseFloor);

  // 2. 4エリアのタイル
  const tileSize = 4;
  const tileGeo = new THREE.BoxGeometry(tileSize, 0.16, tileSize);
  const gridMin = Math.floor(-half / tileSize);
  const gridMax = Math.floor(half / tileSize) - 1;
  const mats = {
    fireflyA: getMaterial(0x14532d), fireflyB: getMaterial(0x166534),
    swampA: getMaterial(0x4c1d95), swampB: getMaterial(0x3b0764),
    elderA: getMaterial(0x064e3b), elderB: getMaterial(0x022c22),
    moonA: getMaterial(0x312e81), moonB: getMaterial(0x1e1b4b),
    path: getMaterial(0x64748b),
  };
  for (let gx = gridMin; gx <= gridMax; gx++) {
    for (let gz = gridMin; gz <= gridMax; gz++) {
      const cx = (gx + 0.5) * tileSize;
      const cz = (gz + 0.5) * tileSize;
      const biome = getWorld3BiomeAt(cx, cz);
      const isAlt = (gx + gz) % 2 === 0;
      const onPath = Math.abs(cx - 4) < 2.2 || Math.abs(cz + 4) < 2.2;
      let mat = mats.path;
      if (!onPath) {
        if (biome.id === 'fireflyThicket') mat = isAlt ? mats.fireflyA : mats.fireflyB;
        else if (biome.id === 'toxicSwamp') mat = isAlt ? mats.swampA : mats.swampB;
        else if (biome.id === 'elderWoods') mat = isAlt ? mats.elderA : mats.elderB;
        else mat = isAlt ? mats.moonA : mats.moonB;
      }
      const tile = new THREE.Mesh(tileGeo, mat);
      tile.position.set(cx, -0.08, cz);
      tile.receiveShadow = true;
      root.add(tile);
    }
  }

  // 3. ほたるの茂み：月光の泉（スピードUP）
  const pond = { x: -22, z: 20, halfW: 3.25, halfD: 2.5 };
  const pondMesh = new THREE.Mesh(
    new THREE.BoxGeometry(pond.halfW * 2, 0.08, pond.halfD * 2),
    getMaterial(0xa5b4fc, { opacity: 0.80, emissive: 0x6366f1, emissiveIntensity: 0.5, roughness: 0.18 })
  );
  pondMesh.position.set(pond.x, 0.02, pond.z);
  root.add(pondMesh);

  // 4. 外周の木々・キノコ・岩
  const step = 4.2;
  for (let cursor = -half - 1.2; cursor <= half + 1.2; cursor += step) {
    const edges = [
      [cursor, -half - 1.2], [cursor, half + 1.2],
      [-half - 1.2, cursor], [half + 1.2, cursor],
    ];
    for (const [ex, ez] of edges) {
      const b = getWorld3BiomeAt(ex, ez).id;
      let node;
      if (b === 'moonShrine') node = buildMossyRock(1.45, 0x3730a3);
      else if (b === 'elderWoods') node = buildVoxelTree(4.2, 0x064e3b);
      else if (b === 'toxicSwamp') node = buildMushroom(1.7, 0xa855f7);
      else node = buildVoxelTree(3.6, 0x166534);
      node.position.set(ex, 0, ez);
      root.add(node);
    }
  }

  // 5. ランドマーク＆障害物
  // ほたるの茂み
  for (const [x, z, s] of [[-8, 12, 1.0], [-20, 6, 1.0], [-29, 14, 1.1], [-6, 27, 1.0], [-15, 29, 1.0]]) {
    const tree = buildVoxelTree(3.4 * s, 0x14532d);
    tree.position.set(x, 0, z);
    root.add(tree);
    obstacles.push({ x, z, radius: 1.0 });
  }
  // 毒キノコ沼
  for (const [x, z, s, col] of [[-8, -12, 1.0, 0xa855f7], [-18, -10, 1.2, 0x7c3aed], [-26, -18, 1.3, 0xc084fc], [-14, -25, 1.0, 0xa855f7], [-6, -28, 1.1, 0x9333ea], [-28, -8, 1.0, 0xc084fc]]) {
    const m = buildMushroom(s, col);
    m.position.set(x, 0, z);
    root.add(m);
    obstacles.push({ x, z, radius: 0.95 * s });
  }
  // 古木の森（ひなた回復岩の代わりに、月光石を配置）
  const sunSlabs = [];
  for (const [x, z, s] of [[28, 8, 1.25], [20, 29, 1.15], [9, 16, 1.05]]) {
    const rock = buildMossyRock(s, 0x064e3b);
    rock.position.set(x, 0, z);
    root.add(rock);
    obstacles.push({ x, z, radius: 1.15 * s });
  }
  for (const [x, z] of [[16, 8], [24, 16]]) {
    const big = buildVoxelTree(6.2, 0x052e16);
    big.position.set(x, 0, z);
    root.add(big);
    obstacles.push({ x, z, radius: 1.5 });
  }

  // 6. 隠れ場所
  const hidingDefs = [
    { id: 'w3_hide_f1', type: 'tallGrass', x: -6, z: 18, radius: 1.65 },
    { id: 'w3_hide_f2', type: 'tallGrass', x: -22, z: 12, radius: 1.65 },
    { id: 'w3_hide_f3', type: 'hollowLog', x: -12, z: 28, radius: 1.55 },
    { id: 'w3_hide_f4', type: 'hollowLog', x: -2, z: 8, radius: 1.55 },
    { id: 'w3_hide_s1', type: 'rockCrevice', x: -14, z: -14, radius: 1.55 },
    { id: 'w3_hide_s2', type: 'hollowLog', x: -24, z: -22, radius: 1.55 },
    { id: 'w3_hide_s3', type: 'tallGrass', x: -12, z: -28, radius: 1.65 },
    { id: 'w3_hide_s4', type: 'hollowLog', x: -28, z: -14, radius: 1.55 },
    { id: 'w3_hide_e1', type: 'hollowLog', x: 18, z: 6, radius: 1.55 },
    { id: 'w3_hide_e2', type: 'hollowLog', x: 28, z: 16, radius: 1.55 },
    { id: 'w3_hide_e3', type: 'tallGrass', x: 14, z: 28, radius: 1.65 },
    { id: 'w3_hide_m1', type: 'rockCrevice', x: 14, z: -8, radius: 1.55 },
    { id: 'w3_hide_m2', type: 'rockCrevice', x: 30, z: -14, radius: 1.55 },
    { id: 'w3_hide_m3', type: 'hollowLog', x: 10, z: -21, radius: 1.55 },
  ];
  const hidingSpots = hidingDefs.map((h) => {
    const mesh = h.type === 'tallGrass'
      ? buildTallGrassHide()
      : (h.type === 'hollowLog' ? buildHollowLogHide() : buildRockCreviceHide());
    mesh.position.set(h.x, 0, h.z);
    root.add(mesh);
    return { ...h, mesh };
  });

  // 7. セーブの祠
  const saveShrines = [
    { id: 'shrine_w3_firefly', label: 'ほたるの祠', x: -12, z: 22, radius: 2.1 },
    { id: 'shrine_w3_swamp', label: '沼の祠', x: -4, z: -14, radius: 2.1 },
    { id: 'shrine_w3_elder', label: '古木の祠', x: 10, z: 4, radius: 2.1 },
    { id: 'shrine_w3_moon', label: '月見の祠', x: 8, z: -10, radius: 2.1 },
  ].map((s) => {
    const mesh = buildSaveShrine();
    mesh.position.set(s.x, 0, s.z);
    root.add(mesh);
    obstacles.push({ x: s.x, z: s.z, radius: 0.92 });
    return { ...s, mesh, crystal: mesh.getObjectByName('shrineCrystal') };
  });

  // 8. ダンジョン入口ポータル（ダンジョン実装後に有効化）
  const portalDefs = [
    { dungeonId: 'fireflyGrotto', name: '⑨ ほたるの洞', crestId: 'crest_firefly', color: 0xa3e635, x: -30, z: 30, exitPos: { x: -26, z: 26 }, radius: 2.0, recLv: 34, rotY: Math.PI * 0.25 },
    { dungeonId: 'toxicSwamp', name: '⑩ 毒キノコ沼', crestId: 'crest_mushroom', color: 0xc084fc, x: -30, z: -30, exitPos: { x: -26, z: -26 }, radius: 2.0, recLv: 38, rotY: -Math.PI * 0.25 },
    { dungeonId: 'elderMaze', name: '⑪ 古木の迷路', crestId: 'crest_elder', color: 0x34d399, x: 30, z: 30, exitPos: { x: 26, z: 26 }, radius: 2.0, recLv: 42, rotY: Math.PI * 0.75 },
    { dungeonId: 'moonAltar', name: '⑫ 月の祭壇', crestId: 'crest_moon', color: 0xe0e7ff, x: 9, z: -31, exitPos: { x: 9, z: -26.8 }, radius: 2.0, recLv: 46, rotY: 0 },
  ];
  const dungeonPortals = (WORLD3_DUNGEONS_READY ? portalDefs : []).map((p) => {
    const mesh = buildDungeonPortal(p.color, `${p.name} (推奨Lv.${p.recLv})`);
    mesh.position.set(p.x, 0, p.z);
    mesh.rotation.y = p.rotY;
    root.add(mesh);
    return { ...p, mesh };
  });

  // 8.5 ワールド2へ戻るゲート
  const returnGateLabel = '⛰️ ワールド2『裏山と大渓谷』へ戻る';
  const returnGateMesh = buildWorldGate(0x38bdf8, returnGateLabel);
  returnGateMesh.position.set(-18, 0, 25.5);
  returnGateMesh.rotation.y = Math.PI * 0.25;
  root.add(returnGateMesh);
  const worldGate = {
    x: -18, z: 25.5, radius: 2.2, targetWorld: 'world2', label: returnGateLabel, active: true, mesh: returnGateMesh,
  };

  // 8.6 ワールド4『潮騒の磯とタイドプール』へのゲート（大フクロウ王撃破後に出現）
  const w4GateLabel = '🌊 ワールド4『潮騒の磯とタイドプール』へ';
  const w4GateMesh = buildWorldGate(0x22d3ee, w4GateLabel);
  w4GateMesh.position.set(-3, 0, -31);
  w4GateMesh.rotation.y = 0;
  w4GateMesh.visible = false;
  root.add(w4GateMesh);
  const worldGate4 = {
    x: -3, z: -31, radius: 2.2, targetWorld: 'world4', label: w4GateLabel, active: false, mesh: w4GateMesh,
  };

  // 9. 月の祭壇（最終ボスアリーナ＋4紋章封印バリア）
  const bossArenaCenter = { x: 21, z: -21 };
  const bossArenaRadius = 7.8;
  const arenaRing = new THREE.Mesh(
    new THREE.TorusGeometry(bossArenaRadius, 0.16, 8, 40),
    getMaterial(0xc7d2fe, { opacity: 0.75, emissive: 0x818cf8, emissiveIntensity: 0.95 })
  );
  arenaRing.rotation.x = Math.PI / 2;
  arenaRing.position.set(bossArenaCenter.x, 0.08, bossArenaCenter.z);
  root.add(arenaRing);

  // 古木（6本）: 後のボス戦で突進を木に刺すギミックに使う
  const elderTrees = [];
  for (let i = 0; i < 6; i++) {
    const angle = (i * Math.PI * 2) / 6 + 0.3;
    const px = bossArenaCenter.x + Math.cos(angle) * 9.5;
    const pz = bossArenaCenter.z + Math.sin(angle) * 9.5;
    const pillar = buildStonePillar();
    pillar.position.set(px, 0, pz);
    root.add(pillar);
    obstacles.push({ x: px, z: pz, radius: 0.95 });
    elderTrees.push({ x: px, z: pz });
  }

  // 空に浮かぶ月（満月で明るく、新月で暗く）
  const moonMat = getMaterial(0xf8fafc, { emissive: 0xe0e7ff, emissiveIntensity: 1.2, unique: true });
  const moonMesh = new THREE.Mesh(new THREE.SphereGeometry(2.4, 18, 14), moonMat);
  moonMesh.position.set(bossArenaCenter.x, 22, bossArenaCenter.z - 14);
  root.add(moonMesh);
  const moonRingMat = getMaterial(0xe0e7ff, { opacity: 0.0, emissive: 0xe0e7ff, emissiveIntensity: 1.4, unique: true });
  arenaRing.material = moonRingMat;
  moonRingMat.opacity = 0.75;

  const sealBarrierMesh = buildSealedBossBarrier(bossArenaRadius + 0.35, 0x6366f1, 0xc7d2fe);
  sealBarrierMesh.position.set(bossArenaCenter.x, 0, bossArenaCenter.z);
  root.add(sealBarrierMesh);

  const crestPedestals = {};
  WORLD3_CREST_ORDER.forEach((cid, idx) => {
    const a = (idx * Math.PI) / 2 + Math.PI / 4;
    const px = bossArenaCenter.x + Math.cos(a) * (bossArenaRadius + 0.4);
    const pz = bossArenaCenter.z + Math.sin(a) * (bossArenaRadius + 0.4);
    const ped = makeBox(0.9, 1.0, 0.9, 0x1e293b);
    ped.position.set(px, 0.5, pz);
    const orb = makeBox(0.45, 0.45, 0.45, WORLD3_CRESTS[cid].hex, {
      emissive: WORLD3_CRESTS[cid].hex, emissiveIntensity: 1.2, unique: true,
    });
    orb.position.set(px, 1.35, pz);
    orb.rotation.set(0.6, 0.7, 0);
    orb.visible = false;
    root.add(ped, orb);
    crestPedestals[cid] = orb;
  });

  const bossArenaPortalMesh = buildDungeonPortal(0x818cf8, '🦉 大フクロウ王の月光殿へ');
  bossArenaPortalMesh.position.set(bossArenaCenter.x, 0, bossArenaCenter.z);
  bossArenaPortalMesh.rotation.y = -Math.PI * 0.25;
  bossArenaPortalMesh.visible = false;
  root.add(bossArenaPortalMesh);
  const bossArenaPortal = {
    x: bossArenaCenter.x,
    z: bossArenaCenter.z,
    radius: 2.4,
    exitPos: { x: 16.5, z: -11.0 },
    mesh: bossArenaPortalMesh,
  };

  function updateBossSeal(collected) {
    const list = Array.isArray(collected) ? collected : [];
    for (const cid of WORLD3_CREST_ORDER) {
      if (crestPedestals[cid]) crestPedestals[cid].visible = list.includes(cid);
    }
    const unlocked = list.length >= WORLD3_CREST_ORDER.length;
    sealBarrierMesh.visible = !unlocked;
    bossArenaPortalMesh.visible = unlocked;
  }

  function updateWorldGate() {
    worldGate.active = true;
    worldGate.mesh.visible = true;
  }

  function updateWorld4Gate(unlocked) {
    worldGate4.active = !!unlocked;
    worldGate4.mesh.visible = !!unlocked;
  }

  // 月の満ち欠けの見た目（満月: 月が明るくリングが光る / 新月: 暗い）
  function updateMoonPhase(isFull) {
    moonMat.emissiveIntensity = isFull ? 1.3 : 0.12;
    moonMat.color.setHex(isFull ? 0xf8fafc : 0x334155);
    moonRingMat.opacity = isFull ? 0.85 : 0.25;
    moonRingMat.emissiveIntensity = isFull ? 1.4 : 0.2;
  }

  // 10. 花＆草の装飾（ほたるの茂みに集中）
  const flowerColors = [0xe0e7ff, 0xa5b4fc, 0xf0abfc, 0xbef264];
  let seed = 31415;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 70; i++) {
    const fx = (rand() * 2 - 1) * (half - 2.5);
    const fz = (rand() * 2 - 1) * (half - 2.5);
    const b = getWorld3BiomeAt(fx, fz).id;
    if (b === 'moonShrine') continue;
    const deco = rand() < 0.4 ? buildFlower(flowerColors[Math.floor(rand() * flowerColors.length)]) : buildGrassTuft();
    deco.position.set(fx, 0, fz);
    root.add(deco);
  }

  return {
    root,
    obstacles,
    sunSlabs,
    pond,
    hidingSpots,
    saveShrines,
    dungeonPortals,
    worldGate,
    extraGates: [worldGate4],
    spawnPoint: { x: -14, z: 16 },
    bossArenaCenter,
    bossArenaRadius,
    bossArenaPortal,
    sealBarrierMesh,
    elderTrees,
    updateBossSeal,
    updateWorldGate,
    updateWorld4Gate,
    updateMoonPhase,
    minimapColors: {
      nw: '#3b0764',
      ne: '#1e1b4b',
      sw: '#14532d',
      se: '#064e3b',
      path: 'rgba(148, 163, 184, 0.75)',
    },
  };
}
