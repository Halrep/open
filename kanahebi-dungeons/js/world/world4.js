import * as THREE from '../../vendor/three.module.js';
import { WORLD4_BIOMES, WORLD4_CREST_ORDER, WORLD4_CRESTS, GAME_CONFIG } from '../config.js';
import {
  getMaterial,
  makeBox,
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

// ワールド4ダンジョン: ⑬⑭はPR2、⑮⑯はPR3で開通（最終ボス祭壇はPR4まで封印）
export const WORLD4_DUNGEONS_READY = true;
export const WORLD4_READY_DUNGEON_IDS = ['hermitFortress', 'coralTideCorridor', 'pearlCavern', 'lighthouseSteps'];

// 潮汐サイクル（引き潮12秒 → 満ち潮12秒 の24秒周期）
export const TIDE_CYCLE = { lowSeconds: 12, highSeconds: 12 };

export function getWorld4BiomeAt(x, z) {
  if (x >= 4 && z <= -4) return WORLD4_BIOMES.lighthouseCliff;
  if (x >= 4 && z > -4) return WORLD4_BIOMES.blackReefCape;
  if (x < 4 && z <= -4) return WORLD4_BIOMES.tidePools;
  return WORLD4_BIOMES.driftwoodBeach;
}

function buildPalm(scale = 1) {
  const g = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const seg = makeBox(0.42 * scale, 1.0 * scale, 0.42 * scale, 0x92600f);
    seg.position.set(i * 0.16 * scale, (0.5 + i * 0.95) * scale, 0);
    seg.rotation.z = -0.16;
    g.add(seg);
  }
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    const leaf = makeBox(2.0 * scale, 0.14 * scale, 0.55 * scale, 0x16a34a);
    leaf.position.set(0.64 * scale + Math.cos(a) * 0.95 * scale, 4.05 * scale, Math.sin(a) * 0.95 * scale);
    leaf.rotation.y = -a;
    leaf.rotation.z = Math.cos(a) * -0.35;
    g.add(leaf);
  }
  const nut = makeBox(0.4 * scale, 0.4 * scale, 0.4 * scale, 0x713f12);
  nut.position.set(0.64 * scale, 3.8 * scale, 0);
  g.add(nut);
  return g;
}

function buildCoral(scale, hex) {
  const g = new THREE.Group();
  const trunk = makeBox(0.34 * scale, 1.0 * scale, 0.34 * scale, hex, { emissive: hex, emissiveIntensity: 0.25 });
  trunk.position.y = 0.5 * scale;
  g.add(trunk);
  for (const s of [-1, 1]) {
    const branch = makeBox(0.26 * scale, 0.8 * scale, 0.26 * scale, hex, { emissive: hex, emissiveIntensity: 0.3 });
    branch.position.set(s * 0.38 * scale, 0.95 * scale, 0);
    branch.rotation.z = s * -0.55;
    g.add(branch);
    const tip = makeBox(0.3 * scale, 0.3 * scale, 0.3 * scale, 0xffffff, { emissive: hex, emissiveIntensity: 0.6 });
    tip.position.set(s * 0.62 * scale, 1.32 * scale, 0);
    g.add(tip);
  }
  return g;
}

function buildLighthouse() {
  const g = new THREE.Group();
  const bands = [0xf8fafc, 0xdc2626, 0xf8fafc, 0xdc2626, 0xf8fafc];
  bands.forEach((hex, i) => {
    const w = 2.6 - i * 0.22;
    const seg = makeBox(w, 1.7, w, hex);
    seg.position.y = 0.85 + i * 1.7;
    g.add(seg);
  });
  const lampRoom = makeBox(1.5, 1.1, 1.5, 0x1e293b);
  lampRoom.position.y = 9.05;
  const lamp = makeBox(0.9, 0.8, 0.9, 0xfde047, { emissive: 0xfacc15, emissiveIntensity: 1.6 });
  lamp.position.y = 9.05;
  const roof = makeBox(1.9, 0.5, 1.9, 0x991b1b);
  roof.position.y = 9.85;
  const door = makeBox(0.8, 1.5, 0.16, 0x451a03);
  door.position.set(0, 0.75, 1.34);
  g.add(lampRoom, lamp, roof, door);
  return g;
}

function buildBuoy() {
  const g = new THREE.Group();
  const base = makeBox(0.9, 0.55, 0.9, 0xdc2626);
  base.position.y = 0.28;
  const stripe = makeBox(0.96, 0.22, 0.96, 0xf8fafc);
  stripe.position.y = 0.55;
  const post = makeBox(0.22, 1.1, 0.22, 0x92600f);
  post.position.y = 1.1;
  const top = makeBox(0.44, 0.44, 0.44, 0xfacc15, { emissive: 0xf59e0b, emissiveIntensity: 0.8 });
  top.position.y = 1.85;
  g.add(base, stripe, post, top);
  return g;
}

export function buildWorld4Overworld() {
  const root = new THREE.Group();
  const obstacles = [];
  const half = GAME_CONFIG.worldHalfSize;

  // 1. 土台（海）
  const baseFloor = new THREE.Mesh(
    new THREE.BoxGeometry(half * 2 + 12, 1.0, half * 2 + 12),
    getMaterial(0x0e7490)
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
    beachA: getMaterial(0xfde68a), beachB: getMaterial(0xfcd34d),
    poolA: getMaterial(0x67e8f9), poolB: getMaterial(0x22d3ee),
    reefA: getMaterial(0x334155), reefB: getMaterial(0x1e293b),
    cliffA: getMaterial(0xa8a29e), cliffB: getMaterial(0x78716c),
    path: getMaterial(0xfef3c7),
  };
  for (let gx = gridMin; gx <= gridMax; gx++) {
    for (let gz = gridMin; gz <= gridMax; gz++) {
      const cx = (gx + 0.5) * tileSize;
      const cz = (gz + 0.5) * tileSize;
      const biome = getWorld4BiomeAt(cx, cz);
      const isAlt = (gx + gz) % 2 === 0;
      const onPath = Math.abs(cx - 4) < 2.2 || Math.abs(cz + 4) < 2.2;
      let mat = mats.path;
      if (!onPath) {
        if (biome.id === 'driftwoodBeach') mat = isAlt ? mats.beachA : mats.beachB;
        else if (biome.id === 'tidePools') mat = isAlt ? mats.poolA : mats.poolB;
        else if (biome.id === 'blackReefCape') mat = isAlt ? mats.reefA : mats.reefB;
        else mat = isAlt ? mats.cliffA : mats.cliffB;
      }
      const tile = new THREE.Mesh(tileGeo, mat);
      tile.position.set(cx, -0.08, cz);
      tile.receiveShadow = true;
      root.add(tile);
    }
  }

  // 3. タイドプール（みずあびスピードUP）
  const pond = { x: -20, z: -18, halfW: 4.0, halfD: 3.0 };
  const pondMesh = new THREE.Mesh(
    new THREE.BoxGeometry(pond.halfW * 2, 0.08, pond.halfD * 2),
    getMaterial(0x22d3ee, { opacity: 0.75, emissive: 0x0891b2, emissiveIntensity: 0.45, roughness: 0.15 })
  );
  pondMesh.position.set(pond.x, 0.03, pond.z);
  root.add(pondMesh);

  // 潮汐で上下する海面シート（満ち潮で広がり、引き潮で引く）
  const seaSheetMat = getMaterial(0x06b6d4, { opacity: 0.35, emissive: 0x0e7490, emissiveIntensity: 0.3, unique: true });
  const seaSheet = new THREE.Mesh(new THREE.BoxGeometry(half * 2, 0.06, half * 2), seaSheetMat);
  seaSheet.position.set(0, 0.01, 0);
  root.add(seaSheet);

  // 4. 外周の岩・サンゴ・ヤシ
  const step = 4.2;
  for (let cursor = -half - 1.2; cursor <= half + 1.2; cursor += step) {
    const edges = [
      [cursor, -half - 1.2], [cursor, half + 1.2],
      [-half - 1.2, cursor], [half + 1.2, cursor],
    ];
    for (const [ex, ez] of edges) {
      const b = getWorld4BiomeAt(ex, ez).id;
      let node;
      if (b === 'lighthouseCliff') node = buildMossyRock(1.5, 0x57534e);
      else if (b === 'blackReefCape') node = buildMossyRock(1.6, 0x1e293b);
      else if (b === 'tidePools') node = buildCoral(1.5, 0xfb7185);
      else node = buildPalm(1.05);
      node.position.set(ex, 0, ez);
      root.add(node);
    }
  }

  // 5. ランドマーク＆障害物
  for (const [x, z, s] of [[-8, 12, 1.0], [-26, 8, 1.1], [-6, 28, 0.95], [-28, 26, 1.0]]) {
    const palm = buildPalm(s);
    palm.position.set(x, 0, z);
    root.add(palm);
    obstacles.push({ x, z, radius: 0.85 });
  }
  // 流木
  for (const [x, z, rot] of [[-16, 6, 0.6], [-24, 18, -0.4], [10, 26, 1.1]]) {
    const log = makeBox(3.2, 0.55, 0.7, 0xa8a29e);
    log.position.set(x, 0.3, z);
    log.rotation.y = rot;
    root.add(log);
    obstacles.push({ x, z, radius: 1.15 });
  }
  // タイドプールのサンゴ
  for (const [x, z, s, col] of [[-10, -12, 1.0, 0xfb7185], [-28, -12, 1.2, 0xf472b6], [-12, -27, 1.1, 0xfb923c], [-27, -27, 1.0, 0xa78bfa], [-6, -20, 0.9, 0x34d399]]) {
    const c = buildCoral(s, col);
    c.position.set(x, 0, z);
    root.add(c);
    obstacles.push({ x, z, radius: 0.8 * s });
  }
  // 黒磯の岩と日向岩（ひなた回復）
  const sunSlabs = [];
  for (const [x, z, s] of [[14, 12, 1.3], [26, 24, 1.2], [10, 28, 1.1]]) {
    const rock = buildMossyRock(s, 0x1e293b);
    rock.position.set(x, 0, z);
    root.add(rock);
    obstacles.push({ x, z, radius: 1.15 * s });
    sunSlabs.push({ x, z, radius: 2.2 });
  }
  for (const [x, z] of [[20, 8], [28, 16], [16, 24]]) {
    const rock = buildMossyRock(1.45, 0x0f172a);
    rock.position.set(x, 0, z);
    root.add(rock);
    obstacles.push({ x, z, radius: 1.5 });
  }
  // 灯台（断崖のランドマーク）
  const lighthouse = buildLighthouse();
  lighthouse.position.set(29, 0, -29);
  root.add(lighthouse);
  obstacles.push({ x: 29, z: -29, radius: 1.9 });

  // 6. 潮汐ギミックの見た目
  // 引き潮で露出する岩道・ひび割れ珊瑚壁・宝箱（PR2以降で本格利用）
  const lowTideGroup = new THREE.Group();
  for (let i = 0; i < 5; i++) {
    const stone = makeBox(1.7, 0.35, 1.7, 0x78716c);
    stone.position.set(-14 + i * 2.1, 0.12, -8 - i * 0.7);
    lowTideGroup.add(stone);
  }
  const coralWall = makeBox(3.4, 1.9, 0.8, 0xfb7185, { emissive: 0xe11d48, emissiveIntensity: 0.2 });
  coralWall.position.set(-4, 0.95, -14);
  coralWall.rotation.y = 0.5;
  lowTideGroup.add(coralWall);
  const chest = makeBox(1.0, 0.7, 0.75, 0x92400e);
  chest.position.set(-5.5, 0.35, -11.5);
  const chestLid = makeBox(1.05, 0.28, 0.8, 0xf59e0b, { emissive: 0xd97706, emissiveIntensity: 0.5 });
  chestLid.position.set(-5.5, 0.82, -11.5);
  lowTideGroup.add(chest, chestLid);
  root.add(lowTideGroup);

  // 満ち潮で浮上する浮きブイ／流木フック柱
  const buoys = [];
  for (const [x, z] of [[-14, -8], [-8, -11], [8, -14], [14, -8], [-20, 2], [18, 2]]) {
    const buoy = buildBuoy();
    buoy.position.set(x, -1.5, z);
    root.add(buoy);
    buoys.push(buoy);
  }

  // 7. 隠れ場所
  const hidingDefs = [
    { id: 'w4_hide_b1', type: 'tallGrass', x: -6, z: 18, radius: 1.65 },
    { id: 'w4_hide_b2', type: 'hollowLog', x: -22, z: 14, radius: 1.55 },
    { id: 'w4_hide_b3', type: 'tallGrass', x: -14, z: 28, radius: 1.65 },
    { id: 'w4_hide_p1', type: 'rockCrevice', x: -14, z: -14, radius: 1.55 },
    { id: 'w4_hide_p2', type: 'hollowLog', x: -26, z: -22, radius: 1.55 },
    { id: 'w4_hide_p3', type: 'rockCrevice', x: -8, z: -28, radius: 1.55 },
    { id: 'w4_hide_r1', type: 'rockCrevice', x: 18, z: 18, radius: 1.55 },
    { id: 'w4_hide_r2', type: 'hollowLog', x: 28, z: 10, radius: 1.55 },
    { id: 'w4_hide_r3', type: 'tallGrass', x: 12, z: 20, radius: 1.65 },
    { id: 'w4_hide_l1', type: 'rockCrevice', x: 14, z: -10, radius: 1.55 },
    { id: 'w4_hide_l2', type: 'hollowLog', x: 12, z: -26, radius: 1.55 },
    { id: 'w4_hide_l3', type: 'tallGrass', x: 24, z: -12, radius: 1.65 },
  ];
  const hidingSpots = hidingDefs.map((h) => {
    const mesh = h.type === 'tallGrass'
      ? buildTallGrassHide()
      : (h.type === 'hollowLog' ? buildHollowLogHide() : buildRockCreviceHide());
    mesh.position.set(h.x, 0, h.z);
    root.add(mesh);
    return { ...h, mesh };
  });

  // 8. セーブの祠
  const saveShrines = [
    { id: 'shrine_w4_beach', label: '砂浜の祠', x: -12, z: 22, radius: 2.1 },
    { id: 'shrine_w4_pool', label: '潮だまりの祠', x: -4, z: -14, radius: 2.1 },
    { id: 'shrine_w4_reef', label: '黒磯の祠', x: 10, z: 4, radius: 2.1 },
    { id: 'shrine_w4_light', label: '灯台の祠', x: 8, z: -10, radius: 2.1 },
  ].map((s) => {
    const mesh = buildSaveShrine();
    mesh.position.set(s.x, 0, s.z);
    root.add(mesh);
    obstacles.push({ x: s.x, z: s.z, radius: 0.92 });
    return { ...s, mesh, crystal: mesh.getObjectByName('shrineCrystal') };
  });

  // 9. ダンジョン入口（⑬〜⑯開通）
  const sealedEntranceDefs = [
    { dungeonId: 'hermitFortress', name: '⑬ 砂浜のヤドカリ砦', crestId: 'crest_hermit', color: 0xf59e0b, x: -30, z: 30, exitPos: { x: -26, z: 26 }, radius: 2.0, recLv: 50, rotY: Math.PI * 0.25 },
    { dungeonId: 'coralTideCorridor', name: '⑭ サンゴの潮だまり回廊', crestId: 'crest_coral', color: 0xfb7185, x: -30, z: -30, exitPos: { x: -26, z: -26 }, radius: 2.0, recLv: 54, rotY: -Math.PI * 0.25 },
    { dungeonId: 'pearlCavern', name: '⑮ 青の海食洞（真珠窟）', crestId: 'crest_pearl', color: 0x38bdf8, x: 30, z: 30, exitPos: { x: 26, z: 26 }, radius: 2.0, recLv: 58, rotY: Math.PI * 0.75 },
    { dungeonId: 'lighthouseSteps', name: '⑯ 古灯台の石段', crestId: 'crest_lighthouse', color: 0xef4444, x: 9, z: -31, exitPos: { x: 9, z: -26.8 }, radius: 2.0, recLv: 62, rotY: 0 },
  ];
  const sealedEntrances = sealedEntranceDefs.map((p) => {
    const ready = WORLD4_READY_DUNGEON_IDS.includes(p.dungeonId);
    const mesh = buildDungeonPortal(p.color, ready ? p.name : `${p.name}（封印中）`);
    mesh.position.set(p.x, 0, p.z);
    mesh.rotation.y = p.rotY;
    root.add(mesh);
    return { ...p, mesh, sealed: !ready };
  });
  const dungeonPortals = sealedEntrances.filter((p) => !p.sealed);

  // 10. ワールド3へ戻るゲート
  const returnGateLabel = '🌙 ワールド3『月影の樹海』へ戻る';
  const returnGateMesh = buildWorldGate(0xa5b4fc, returnGateLabel);
  returnGateMesh.position.set(-18, 0, 25.5);
  returnGateMesh.rotation.y = Math.PI * 0.25;
  root.add(returnGateMesh);
  const worldGate = {
    x: -18, z: 25.5, radius: 2.2, targetWorld: 'world3', label: returnGateLabel, active: true, mesh: returnGateMesh,
  };

  // 11. 最終ボス祭壇（PR4で専用アリーナ接続。現状は4紋章封印の見た目のみ）
  const bossArenaCenter = { x: 21, z: -21 };
  const bossArenaRadius = 7.8;
  const arenaRing = new THREE.Mesh(
    new THREE.TorusGeometry(bossArenaRadius, 0.16, 8, 40),
    getMaterial(0x67e8f9, { opacity: 0.8, emissive: 0x0891b2, emissiveIntensity: 0.9 })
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

  const sealBarrierMesh = buildSealedBossBarrier(bossArenaRadius + 0.35, 0x0e7490, 0x67e8f9);
  sealBarrierMesh.position.set(bossArenaCenter.x, 0, bossArenaCenter.z);
  root.add(sealBarrierMesh);

  const crestPedestals = {};
  WORLD4_CREST_ORDER.forEach((cid, idx) => {
    const a = (idx * Math.PI) / 2 + Math.PI / 4;
    const px = bossArenaCenter.x + Math.cos(a) * (bossArenaRadius + 0.4);
    const pz = bossArenaCenter.z + Math.sin(a) * (bossArenaRadius + 0.4);
    const ped = makeBox(0.9, 1.0, 0.9, 0x334155);
    ped.position.set(px, 0.5, pz);
    const orb = makeBox(0.45, 0.45, 0.45, WORLD4_CRESTS[cid].hex, {
      emissive: WORLD4_CRESTS[cid].hex, emissiveIntensity: 1.2, unique: true,
    });
    orb.position.set(px, 1.35, pz);
    orb.rotation.set(0.6, 0.7, 0);
    orb.visible = false;
    root.add(ped, orb);
    crestPedestals[cid] = orb;
  });

  const bossArenaPortalMesh = buildDungeonPortal(0x06b6d4, '🦀 大イワガニ王の潮騒闘技場へ');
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
    for (const cid of WORLD4_CREST_ORDER) {
      if (crestPedestals[cid]) crestPedestals[cid].visible = list.includes(cid);
    }
    const unlocked = list.length >= WORLD4_CREST_ORDER.length;
    sealBarrierMesh.visible = !unlocked;
    // 最終ボスアリーナはPR4で接続するため、ポータルはまだ表示しない
    bossArenaPortalMesh.visible = false;
    return unlocked;
  }

  function updateWorldGate() {
    worldGate.active = true;
    worldGate.mesh.visible = true;
  }

  // 潮汐の見た目（level: 0=引き潮 〜 1=満ち潮）
  function updateTideVisual(level) {
    const lv = Math.max(0, Math.min(1, level));
    seaSheetMat.opacity = 0.08 + lv * 0.34;
    seaSheet.position.y = -0.04 + lv * 0.1;
    pondMesh.position.y = 0.01 + lv * 0.06;
    lowTideGroup.visible = lv < 0.55;
    lowTideGroup.position.y = -lv * 0.9;
    for (const buoy of buoys) {
      buoy.position.y = -1.6 + lv * 1.75;
      buoy.visible = lv > 0.25;
    }
  }
  updateTideVisual(0);

  // 12. 貝殻＆草の装飾
  const decoColors = [0xffffff, 0xfda4af, 0xfde68a, 0x67e8f9];
  let seed = 271828;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 70; i++) {
    const fx = (rand() * 2 - 1) * (half - 2.5);
    const fz = (rand() * 2 - 1) * (half - 2.5);
    const b = getWorld4BiomeAt(fx, fz).id;
    if (b === 'lighthouseCliff' || b === 'blackReefCape') continue;
    const deco = rand() < 0.45 ? buildFlower(decoColors[Math.floor(rand() * decoColors.length)]) : buildGrassTuft();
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
    sealedEntrances,
    worldGate,
    spawnPoint: { x: -14, z: 16 },
    bossArenaCenter,
    bossArenaRadius,
    bossArenaPortal,
    sealBarrierMesh,
    updateBossSeal,
    updateWorldGate,
    updateTideVisual,
    minimapColors: {
      nw: '#22d3ee',
      ne: '#a8a29e',
      sw: '#fde68a',
      se: '#334155',
      path: 'rgba(254, 243, 199, 0.85)',
    },
  };
}
