import * as THREE from '../../vendor/three.module.js';
import { WORLD2_BIOMES, WORLD2_CREST_ORDER, WORLD2_CRESTS, GAME_CONFIG } from '../config.js';
import {
  getMaterial,
  makeBox,
  buildVoxelTree,
  buildBambooCluster,
  buildMossyRock,
  buildSunStoneSlab,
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

export function getWorld2BiomeAt(x, z) {
  if (x >= 4 && z <= -4) return WORLD2_BIOMES.kiteCliff;
  if (x >= 4 && z > -4) return WORLD2_BIOMES.thunderCrag;
  if (x < 4 && z <= -4) return WORLD2_BIOMES.mistStream;
  return WORLD2_BIOMES.bambooValley;
}

export function buildWorld2Overworld() {
  const root = new THREE.Group();
  const obstacles = [];
  const half = GAME_CONFIG.worldHalfSize;

  // 1. ベース土台（渓谷の岩盤）
  const baseFloor = new THREE.Mesh(
    new THREE.BoxGeometry(half * 2 + 12, 1.0, half * 2 + 12),
    getMaterial(0x1e293b)
  );
  baseFloor.position.set(0, -0.52, 0);
  baseFloor.receiveShadow = true;
  root.add(baseFloor);

  // 2. 4エリアのボクセルチェッカータイル
  const tileSize = 4;
  const tileGeo = new THREE.BoxGeometry(tileSize, 0.16, tileSize);
  const gridMin = Math.floor(-half / tileSize);
  const gridMax = Math.floor(half / tileSize) - 1;

  const mats = {
    bambooA: getMaterial(0x15803d),
    bambooB: getMaterial(0x166534),
    streamA: getMaterial(0x0284c7),
    streamB: getMaterial(0x0369a1),
    thunderA: getMaterial(0x475569),
    thunderB: getMaterial(0x334155),
    kiteA: getMaterial(0x9a3412),
    kiteB: getMaterial(0x7c2d12),
    path: getMaterial(0x94a3b8),
  };

  for (let gx = gridMin; gx <= gridMax; gx++) {
    for (let gz = gridMin; gz <= gridMax; gz++) {
      const cx = (gx + 0.5) * tileSize;
      const cz = (gz + 0.5) * tileSize;
      const biome = getWorld2BiomeAt(cx, cz);
      const isAlt = (gx + gz) % 2 === 0;
      const onPath = Math.abs(cx - 4) < 2.2 || Math.abs(cz + 4) < 2.2;

      let mat = mats.path;
      if (!onPath) {
        if (biome.id === 'bambooValley') mat = isAlt ? mats.bambooA : mats.bambooB;
        else if (biome.id === 'mistStream') mat = isAlt ? mats.streamA : mats.streamB;
        else if (biome.id === 'thunderCrag') mat = isAlt ? mats.thunderA : mats.thunderB;
        else mat = isAlt ? mats.kiteA : mats.kiteB;
      }

      const tile = new THREE.Mesh(tileGeo, mat);
      tile.position.set(cx, -0.08, cz);
      tile.receiveShadow = true;
      root.add(tile);
    }
  }

  // 3. 竹やぶの谷：澄んだ湧き水プール（スピードUP）
  const pond = { x: -22, z: 20, halfW: 3.25, halfD: 2.5 };
  const pondMesh = new THREE.Mesh(
    new THREE.BoxGeometry(pond.halfW * 2, 0.08, pond.halfD * 2),
    getMaterial(0x2dd4bf, { opacity: 0.80, emissive: 0x0d9488, emissiveIntensity: 0.4, roughness: 0.18 })
  );
  pondMesh.position.set(pond.x, 0.02, pond.z);
  root.add(pondMesh);

  // 4. 外周の竹林・岩壁
  const step = 4.2;
  for (let cursor = -half - 1.2; cursor <= half + 1.2; cursor += step) {
    const edges = [
      [cursor, -half - 1.2],
      [cursor, half + 1.2],
      [-half - 1.2, cursor],
      [half + 1.2, cursor],
    ];
    for (const [ex, ez] of edges) {
      const b = getWorld2BiomeAt(ex, ez).id;
      let node;
      if (b === 'kiteCliff') node = buildMossyRock(1.45, 0x7c2d12);
      else if (b === 'thunderCrag') node = buildMossyRock(1.4, 0x334155);
      else if (b === 'mistStream') node = buildVoxelTree(3.5, 0x0e7490);
      else node = buildBambooCluster();
      node.position.set(ex, 0, ez);
      root.add(node);
    }
  }

  // 5. 各エリアのランドマーク＆障害物
  // 竹やぶの谷
  for (const [x, z] of [[-8, 12], [-20, 6], [-29, 14], [-6, 27], [-15, 29]]) {
    const bamboo = buildBambooCluster();
    bamboo.position.set(x, 0, z);
    root.add(bamboo);
    obstacles.push({ x, z, radius: 1.0 });
  }

  // 霧の渓流
  for (const [x, z, s] of [[-8, -12, 1.0], [-18, -10, 1.1], [-26, -18, 1.15], [-14, -25, 1.0], [-6, -28, 1.05], [-28, -8, 1.0]]) {
    const rock = buildMossyRock(s, 0x475569);
    rock.position.set(x, 0, z);
    root.add(rock);
    obstacles.push({ x, z, radius: 1.15 * s });
  }

  // 雷鳴の岩山（ひなた回復岩あり）
  const sunSlabs = [];
  for (const [x, z] of [[15, 10], [24, 18], [12, 24]]) {
    const slab = buildSunStoneSlab();
    slab.position.set(x, 0, z);
    root.add(slab);
    sunSlabs.push({ x, z, radius: 2.15 });
  }
  for (const [x, z, s] of [[28, 8, 1.25], [20, 29, 1.15], [9, 16, 1.05]]) {
    const rock = buildMossyRock(s, 0x334155);
    rock.position.set(x, 0, z);
    root.add(rock);
    obstacles.push({ x, z, radius: 1.15 * s });
  }

  // 6. 隠れ場所14か所
  const hidingDefs = [
    // 竹やぶの谷
    { id: 'w2_hide_b1', type: 'tallGrass', x: -6, z: 18, radius: 1.65 },
    { id: 'w2_hide_b2', type: 'tallGrass', x: -22, z: 12, radius: 1.65 },
    { id: 'w2_hide_b3', type: 'hollowLog', x: -12, z: 28, radius: 1.55 },
    { id: 'w2_hide_b4', type: 'hollowLog', x: -2, z: 8, radius: 1.55 },
    // 霧の渓流
    { id: 'w2_hide_s1', type: 'rockCrevice', x: -14, z: -14, radius: 1.55 },
    { id: 'w2_hide_s2', type: 'rockCrevice', x: -24, z: -22, radius: 1.55 },
    { id: 'w2_hide_s3', type: 'tallGrass', x: -12, z: -28, radius: 1.65 },
    { id: 'w2_hide_s4', type: 'hollowLog', x: -28, z: -14, radius: 1.55 },
    // 雷鳴の岩山
    { id: 'w2_hide_t1', type: 'rockCrevice', x: 18, z: 6, radius: 1.55 },
    { id: 'w2_hide_t2', type: 'rockCrevice', x: 28, z: 16, radius: 1.55 },
    { id: 'w2_hide_t3', type: 'rockCrevice', x: 14, z: 28, radius: 1.55 },
    // 大トンビの断崖
    { id: 'w2_hide_k1', type: 'rockCrevice', x: 14, z: -8, radius: 1.55 },
    { id: 'w2_hide_k2', type: 'rockCrevice', x: 30, z: -14, radius: 1.55 },
    { id: 'w2_hide_k3', type: 'rockCrevice', x: 10, z: -21, radius: 1.55 },
  ];
  const hidingSpots = hidingDefs.map((h) => {
    const mesh = h.type === 'tallGrass'
      ? buildTallGrassHide()
      : (h.type === 'hollowLog' ? buildHollowLogHide() : buildRockCreviceHide());
    mesh.position.set(h.x, 0, h.z);
    root.add(mesh);
    return { ...h, mesh };
  });

  // 7. セーブの祠（4か所）
  const saveShrines = [
    { id: 'shrine_w2_bamboo', label: '竹やぶの祠', x: -12, z: 22, radius: 2.1 },
    { id: 'shrine_w2_stream', label: '渓流の祠', x: -4, z: -14, radius: 2.1 },
    { id: 'shrine_w2_thunder', label: '雷山の祠', x: 10, z: 4, radius: 2.1 },
    { id: 'shrine_w2_kite', label: '断崖の祠', x: 8, z: -10, radius: 2.1 },
  ].map((s) => {
    const mesh = buildSaveShrine();
    mesh.position.set(s.x, 0, s.z);
    root.add(mesh);
    obstacles.push({ x: s.x, z: s.z, radius: 0.92 });
    return { ...s, mesh, crystal: mesh.getObjectByName('shrineCrystal') };
  });

  // 8. ワールド2の4つのダンジョン入口ポータル（すべて自由に入場OK）
  const dungeonPortals = [
    {
      dungeonId: 'bambooManor',
      name: '⑤ 竹林のからくり屋敷',
      crestId: 'crest_bamboo',
      color: 0x10b981,
      x: -30,
      z: 30,
      exitPos: { x: -26, z: 26 },
      radius: 2.0,
      recLv: 18,
      rotY: Math.PI * 0.25,
    },
    {
      dungeonId: 'waterfallCave',
      name: '⑥ 滝裏の水洞窟',
      crestId: 'crest_stream',
      color: 0x0ea5e9,
      x: -30,
      z: -30,
      exitPos: { x: -26, z: -26 },
      radius: 2.0,
      recLv: 22,
      rotY: -Math.PI * 0.25,
    },
    {
      dungeonId: 'thunderTemple',
      name: '⑦ 雷光の神殿',
      crestId: 'crest_thunder',
      color: 0xeab308,
      x: 30,
      z: 30,
      exitPos: { x: 26, z: 26 },
      radius: 2.0,
      recLv: 26,
      rotY: Math.PI * 0.75,
    },
    {
      dungeonId: 'windSpire',
      name: '⑧ 風の尖塔',
      crestId: 'crest_wind',
      color: 0xf97316,
      x: 9,
      z: -31,
      exitPos: { x: 9, z: -26.8 },
      radius: 2.0,
      recLv: 30,
      rotY: 0,
    },
  ].map((p) => {
    const mesh = buildDungeonPortal(p.color, `${p.name} (推奨Lv.${p.recLv})`);
    mesh.position.set(p.x, 0, p.z);
    mesh.rotation.y = p.rotY;
    root.add(mesh);
    return { ...p, mesh };
  });

  // 8.5 ワールド1へ戻るゲート（常に表示＆有効）
  const returnGateLabel = '🏡 ワールド1『はじまりの庭』へ戻る';
  const returnGateMesh = buildWorldGate(0x4ade80, returnGateLabel);
  returnGateMesh.position.set(-18, 0, 25.5);
  returnGateMesh.rotation.y = Math.PI * 0.25;
  root.add(returnGateMesh);
  const worldGate = {
    x: -18,
    z: 25.5,
    radius: 2.2,
    targetWorld: 'world1',
    label: returnGateLabel,
    active: true,
    mesh: returnGateMesh,
  };

  // 8.6 ワールド3『月影の樹海』へのゲート（大トンビ王撃破後に出現）
  const w3GateLabel = '🌙 ワールド3『月影の樹海』へ';
  const w3GateMesh = buildWorldGate(0xa5b4fc, w3GateLabel);
  w3GateMesh.position.set(-3, 0, -31);
  w3GateMesh.rotation.y = 0;
  w3GateMesh.visible = false;
  root.add(w3GateMesh);
  const worldGate3 = {
    x: -3,
    z: -31,
    radius: 2.2,
    targetWorld: 'world3',
    label: w3GateLabel,
    active: false,
    mesh: w3GateMesh,
  };

  // 9. 大トンビの断崖（最終ボスアリーナ＋W2・4紋章封印バリア）
  const bossArenaCenter = { x: 21, z: -21 };
  const bossArenaRadius = 7.8;
  const arenaRing = new THREE.Mesh(
    new THREE.TorusGeometry(bossArenaRadius, 0.16, 8, 40),
    getMaterial(0xf97316, { opacity: 0.75, emissive: 0xd97706, emissiveIntensity: 0.95 })
  );
  arenaRing.rotation.x = Math.PI / 2;
  arenaRing.position.set(bossArenaCenter.x, 0.08, bossArenaCenter.z);
  root.add(arenaRing);

  for (let i = 0; i < 6; i++) {
    const angle = (i * Math.PI * 2) / 6 + 0.3;
    const px = bossArenaCenter.x + Math.cos(angle) * 9.5;
    const pz = bossArenaCenter.z + Math.sin(angle) * 9.5;
    const pillar = buildStonePillar();
    pillar.position.set(px, 0, pz);
    root.add(pillar);
    obstacles.push({ x: px, z: pz, radius: 0.95 });
  }

  const sealBarrierMesh = buildSealedBossBarrier(bossArenaRadius + 0.35, 0xd97706, 0xf97316);
  sealBarrierMesh.position.set(bossArenaCenter.x, 0, bossArenaCenter.z);
  root.add(sealBarrierMesh);

  const crestPedestals = {};
  WORLD2_CREST_ORDER.forEach((cid, idx) => {
    const a = (idx * Math.PI) / 2 + Math.PI / 4;
    const px = bossArenaCenter.x + Math.cos(a) * (bossArenaRadius + 0.4);
    const pz = bossArenaCenter.z + Math.sin(a) * (bossArenaRadius + 0.4);
    const ped = makeBox(0.9, 1.0, 0.9, 0x334155);
    ped.position.set(px, 0.5, pz);
    const orb = makeBox(0.45, 0.45, 0.45, WORLD2_CRESTS[cid].hex, {
      emissive: WORLD2_CRESTS[cid].hex,
      emissiveIntensity: 1.2,
      unique: true,
    });
    orb.position.set(px, 1.35, pz);
    orb.rotation.set(0.6, 0.7, 0);
    orb.visible = false;
    root.add(ped, orb);
    crestPedestals[cid] = orb;
  });

  const bossArenaPortalMesh = buildDungeonPortal(0xf97316, '🦅 大トンビ王の断崖へ');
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

  function updateBossSeal(collectedW2Crests) {
    const list = Array.isArray(collectedW2Crests) ? collectedW2Crests : [];
    for (const cid of WORLD2_CREST_ORDER) {
      if (crestPedestals[cid]) {
        crestPedestals[cid].visible = list.includes(cid);
      }
    }
    const unlocked = list.length >= WORLD2_CREST_ORDER.length;
    sealBarrierMesh.visible = !unlocked;
    bossArenaPortalMesh.visible = unlocked;
  }

  function updateWorldGate() {
    worldGate.active = true;
    worldGate.mesh.visible = true;
  }

  function updateWorld3Gate(unlocked) {
    worldGate3.active = !!unlocked;
    worldGate3.mesh.visible = !!unlocked;
  }

  // 10. 花＆草の装飾
  const flowerColors = [0xfef08a, 0x38bdf8, 0xfb923c, 0x4ade80, 0xf8fafc];
  let seed = 98765;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 75; i++) {
    const fx = (rand() * 2 - 1) * (half - 2.5);
    const fz = (rand() * 2 - 1) * (half - 2.5);
    const b = getWorld2BiomeAt(fx, fz).id;
    if (b === 'kiteCliff' || b === 'thunderCrag') continue;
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
    extraGates: [worldGate3],
    spawnPoint: { x: -14, z: 16 },
    bossArenaCenter,
    bossArenaRadius,
    bossArenaPortal,
    sealBarrierMesh,
    updateBossSeal,
    updateWorldGate,
    updateWorld3Gate,
    minimapColors: {
      nw: '#0369a1',
      ne: '#7c2d12',
      sw: '#15803d',
      se: '#475569',
      path: 'rgba(148, 163, 184, 0.85)',
    },
  };
}
