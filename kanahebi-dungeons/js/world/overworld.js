import * as THREE from '../../vendor/three.module.js';
import { BIOMES, CREST_ORDER, CRESTS, GAME_CONFIG } from '../config.js';
import {
  getMaterial,
  makeBox,
  buildVoxelTree,
  buildStump,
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

export function getBiomeAt(x, z) {
  if (x >= 4 && z <= -4) return BIOMES.crowTerritory;
  if (x >= 4 && z > -4) return BIOMES.sunRocks;
  if (x < 4 && z <= -4) return BIOMES.stumpWoods;
  return BIOMES.meadow;
}

export function buildOverworld() {
  const root = new THREE.Group();
  const obstacles = [];
  const half = GAME_CONFIG.worldHalfSize;

  // 1. ベース土台
  const baseFloor = new THREE.Mesh(
    new THREE.BoxGeometry(half * 2 + 12, 1.0, half * 2 + 12),
    getMaterial(0x4e342e)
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
    meadowA: getMaterial(0x5dbb47),
    meadowB: getMaterial(0x52ad3e),
    woodsA: getMaterial(0x3e8e41),
    woodsB: getMaterial(0x347b37),
    rockA: getMaterial(0xb89f74),
    rockB: getMaterial(0xa88e65),
    crowA: getMaterial(0x4b4453),
    crowB: getMaterial(0x3f3947),
    path: getMaterial(0xc4a47c),
  };

  for (let gx = gridMin; gx <= gridMax; gx++) {
    for (let gz = gridMin; gz <= gridMax; gz++) {
      const cx = (gx + 0.5) * tileSize;
      const cz = (gz + 0.5) * tileSize;
      const biome = getBiomeAt(cx, cz);
      const isAlt = (gx + gz) % 2 === 0;
      const onPath = Math.abs(cx - 4) < 2.2 || Math.abs(cz + 4) < 2.2;

      let mat = mats.path;
      if (!onPath) {
        if (biome.id === 'meadow') mat = isAlt ? mats.meadowA : mats.meadowB;
        else if (biome.id === 'stumpWoods') mat = isAlt ? mats.woodsA : mats.woodsB;
        else if (biome.id === 'sunRocks') mat = isAlt ? mats.rockA : mats.rockB;
        else mat = isAlt ? mats.crowA : mats.crowB;
      }

      const tile = new THREE.Mesh(tileGeo, mat);
      tile.position.set(cx, -0.08, cz);
      tile.receiveShadow = true;
      root.add(tile);
    }
  }

  // 3. はじまりの草むら：浅いキラキラ池
  const pond = { x: -22, z: 20, halfW: 3.25, halfD: 2.5 };
  const pondMesh = new THREE.Mesh(
    new THREE.BoxGeometry(pond.halfW * 2, 0.08, pond.halfD * 2),
    getMaterial(0x38bdf8, { opacity: 0.78, emissive: 0x0284c7, emissiveIntensity: 0.35, roughness: 0.2 })
  );
  pondMesh.position.set(pond.x, 0.02, pond.z);
  root.add(pondMesh);

  // 4. 外周の木々・岩壁
  const step = 4.2;
  for (let cursor = -half - 1.2; cursor <= half + 1.2; cursor += step) {
    const edges = [
      [cursor, -half - 1.2],
      [cursor, half + 1.2],
      [-half - 1.2, cursor],
      [half + 1.2, cursor],
    ];
    for (const [ex, ez] of edges) {
      const b = getBiomeAt(ex, ez).id;
      let node;
      if (b === 'crowTerritory') node = buildMossyRock(1.4, 0x3f3f46);
      else if (b === 'sunRocks') node = buildMossyRock(1.35, 0x8d7b68);
      else if (b === 'stumpWoods') node = buildVoxelTree(3.6, 0x1e6b2e);
      else node = buildVoxelTree(3.0, 0x2e8b3c);
      node.position.set(ex, 0, ez);
      root.add(node);
    }
  }

  // 5. 各エリアのランドマーク＆障害物（ポータル・祠の周囲は広く空ける）
  // 草むら
  for (const [x, z, s] of [[-8, 12, 0.9], [-20, 6, 1.0], [-29, 14, 1.0], [-6, 27, 0.95]]) {
    const rock = buildMossyRock(s);
    rock.position.set(x, 0, z);
    root.add(rock);
    obstacles.push({ x, z, radius: 1.15 * s });
  }

  // 切り株の森
  for (const [x, z] of [[-8, -12], [-18, -10], [-26, -18], [-14, -25], [-6, -28], [-28, -8]]) {
    const stump = buildStump();
    stump.position.set(x, 0, z);
    root.add(stump);
    obstacles.push({ x, z, radius: 1.05 });
  }
  for (const [x, z] of [[-22, -26], [-10, -19], [-22, -31]]) {
    const tree = buildVoxelTree(3.4, 0x1b5e20);
    tree.position.set(x, 0, z);
    root.add(tree);
    obstacles.push({ x, z, radius: 0.95 });
  }

  // 日向ぼっこ岩場
  const sunSlabs = [];
  for (const [x, z] of [[15, 10], [24, 18], [12, 24]]) {
    const slab = buildSunStoneSlab();
    slab.position.set(x, 0, z);
    root.add(slab);
    sunSlabs.push({ x, z, radius: 2.15 });
  }
  for (const [x, z, s] of [[28, 8, 1.2], [20, 29, 1.1], [9, 16, 1.0]]) {
    const rock = buildMossyRock(s, 0x9c8973);
    rock.position.set(x, 0, z);
    root.add(rock);
    obstacles.push({ x, z, radius: 1.15 * s });
  }

  // 6. 隠れ場所14か所（草むら・倒木・岩のすき間）
  const hidingDefs = [
    // 草むら
    { id: 'hide_m1', type: 'tallGrass', x: -6, z: 18, radius: 1.65 },
    { id: 'hide_m2', type: 'tallGrass', x: -22, z: 12, radius: 1.65 },
    { id: 'hide_m3', type: 'tallGrass', x: -18, z: 28, radius: 1.65 },
    { id: 'hide_m4', type: 'hollowLog', x: -2, z: 8, radius: 1.55 },
    // 切り株の森
    { id: 'hide_w1', type: 'hollowLog', x: -14, z: -14, radius: 1.55 },
    { id: 'hide_w2', type: 'hollowLog', x: -24, z: -22, radius: 1.55 },
    { id: 'hide_w3', type: 'tallGrass', x: -12, z: -28, radius: 1.65 },
    { id: 'hide_w4', type: 'tallGrass', x: -28, z: -14, radius: 1.65 },
    // 日向ぼっこ岩場
    { id: 'hide_s1', type: 'rockCrevice', x: 18, z: 6, radius: 1.55 },
    { id: 'hide_s2', type: 'rockCrevice', x: 28, z: 16, radius: 1.55 },
    { id: 'hide_s3', type: 'rockCrevice', x: 14, z: 28, radius: 1.55 },
    // カラスのなわばり
    { id: 'hide_c1', type: 'rockCrevice', x: 14, z: -8, radius: 1.55 },
    { id: 'hide_c2', type: 'rockCrevice', x: 30, z: -14, radius: 1.55 },
    { id: 'hide_c3', type: 'rockCrevice', x: 10, z: -21, radius: 1.55 },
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
    { id: 'shrine_meadow', label: '草むらの祠', x: -12, z: 22, radius: 2.1 },
    { id: 'shrine_woods', label: '森の祠', x: -4, z: -14, radius: 2.1 },
    { id: 'shrine_rocks', label: '岩場の祠', x: 10, z: 4, radius: 2.1 },
    { id: 'shrine_crow', label: 'なわばりの祠', x: 8, z: -10, radius: 2.1 },
  ].map((s) => {
    const mesh = buildSaveShrine();
    mesh.position.set(s.x, 0, s.z);
    root.add(mesh);
    obstacles.push({ x: s.x, z: s.z, radius: 0.92 });
    return { ...s, mesh, crystal: mesh.getObjectByName('shrineCrystal') };
  });

  // 8. 4つのダンジョン入口ポータル（すべて最初から自由に入れる！）
  const dungeonPortals = [
    {
      dungeonId: 'antLabyrinth',
      name: '① アリの地下迷宮',
      crestId: 'crest_meadow',
      color: 0x22c55e,
      x: -30,
      z: 30,
      exitPos: { x: -26, z: 26 },
      radius: 2.0,
      recLv: 3,
      rotY: Math.PI * 0.25,
    },
    {
      dungeonId: 'rottingCavern',
      name: '② 朽ち木の洞窟',
      crestId: 'crest_woods',
      color: 0x84cc16,
      x: -30,
      z: -30,
      exitPos: { x: -26, z: -26 },
      radius: 2.0,
      recLv: 7,
      rotY: -Math.PI * 0.25,
    },
    {
      dungeonId: 'lavaCavern',
      name: '③ 日だまりの溶岩窟',
      crestId: 'crest_sun',
      color: 0xf97316,
      x: 30,
      z: 30,
      exitPos: { x: 26, z: 26 },
      radius: 2.0,
      recLv: 11,
      rotY: Math.PI * 0.75,
    },
    {
      dungeonId: 'crowTower',
      name: '④ カラスの塔',
      crestId: 'crest_crow',
      color: 0xa855f7,
      x: 9,
      z: -31,
      exitPos: { x: 9, z: -26.8 },
      radius: 2.0,
      recLv: 14,
      rotY: 0,
    },
  ].map((p) => {
    const mesh = buildDungeonPortal(p.color, `${p.name} (推奨Lv.${p.recLv})`);
    mesh.position.set(p.x, 0, p.z);
    mesh.rotation.y = p.rotY;
    root.add(mesh);
    return { ...p, mesh };
  });

  // 9. カラスのなわばり（最終ボスアリーナ＋4紋章封印バリア）
  const bossArenaCenter = { x: 21, z: -21 };
  const bossArenaRadius = 7.8;
  const arenaRing = new THREE.Mesh(
    new THREE.TorusGeometry(bossArenaRadius, 0.16, 8, 40),
    getMaterial(0x9333ea, { opacity: 0.68, emissive: 0x7e22ce, emissiveIntensity: 0.9 })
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

  // 封印ドーム＆4紋章台座
  const sealBarrierMesh = buildSealedBossBarrier(bossArenaRadius + 0.35);
  sealBarrierMesh.position.set(bossArenaCenter.x, 0, bossArenaCenter.z);
  root.add(sealBarrierMesh);

  const crestPedestals = {};
  CREST_ORDER.forEach((cid, idx) => {
    const a = (idx * Math.PI) / 2 + Math.PI / 4;
    const px = bossArenaCenter.x + Math.cos(a) * (bossArenaRadius + 0.4);
    const pz = bossArenaCenter.z + Math.sin(a) * (bossArenaRadius + 0.4);
    const ped = makeBox(0.9, 1.0, 0.9, 0x334155);
    ped.position.set(px, 0.5, pz);
    const orb = makeBox(0.45, 0.45, 0.45, CRESTS[cid].hex, {
      emissive: CRESTS[cid].hex,
      emissiveIntensity: 1.2,
      unique: true,
    });
    orb.position.set(px, 1.35, pz);
    orb.rotation.set(0.6, 0.7, 0);
    orb.visible = false;
    root.add(ped, orb);
    crestPedestals[cid] = orb;
  });

  const bossArenaPortalMesh = buildDungeonPortal(0x9333ea, '👑 大カラス王の玉座へ');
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

  function updateBossSeal(collectedCrests) {
    const list = Array.isArray(collectedCrests) ? collectedCrests : [];
    for (const cid of CREST_ORDER) {
      if (crestPedestals[cid]) {
        crestPedestals[cid].visible = list.includes(cid);
      }
    }
    const unlocked = list.length >= CREST_ORDER.length;
    sealBarrierMesh.visible = !unlocked;
    bossArenaPortalMesh.visible = unlocked;
  }

  // 10. 花＆草むらの装飾
  const flowerColors = [0xf43f5e, 0xfacc15, 0xf8fafc, 0xfb923c, 0xc084fc];
  let seed = 42195;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let i = 0; i < 85; i++) {
    const fx = (rand() * 2 - 1) * (half - 2.5);
    const fz = (rand() * 2 - 1) * (half - 2.5);
    const b = getBiomeAt(fx, fz).id;
    if (b === 'crowTerritory') continue;
    if (b === 'sunRocks' && rand() < 0.65) continue;

    const deco = rand() < 0.45
      ? buildFlower(flowerColors[Math.floor(rand() * flowerColors.length)])
      : buildGrassTuft();
    deco.position.set(fx, 0, fz);
    root.add(deco);
  }

  // 10.5 ワールド2『裏山と大渓谷』へのゲート（大カラス王撃破後に解放！）
  const w2Label = '✨ ワールド2『裏山と大渓谷』へ';
  const worldGateMesh = buildWorldGate(0xfacc15, w2Label);
  worldGateMesh.position.set(21, 0, -26.8);
  worldGateMesh.visible = false;
  root.add(worldGateMesh);
  const worldGate = {
    x: 21,
    z: -26.8,
    radius: 2.3,
    targetWorld: 'world2',
    label: w2Label,
    active: false,
    mesh: worldGateMesh,
  };

  function updateWorldGate(unlocked) {
    worldGate.active = !!unlocked;
    worldGate.mesh.visible = !!unlocked;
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
    spawnPoint: { x: -14, z: 16 },
    bossArenaCenter,
    bossArenaRadius,
    bossArenaPortal,
    sealBarrierMesh,
    updateBossSeal,
    updateWorldGate,
    minimapColors: {
      nw: '#2e7d32',
      ne: '#4b4453',
      sw: '#5dbb47',
      se: '#b89f74',
      path: 'rgba(196, 164, 124, 0.85)',
    },
  };
}
