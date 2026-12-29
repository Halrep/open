import * as THREE from '../vendor/three.module.js';
import { BIOMES, GAME_CONFIG } from './config.js';
import {
  getMaterial,
  buildVoxelTree,
  buildStump,
  buildMossyRock,
  buildSunStoneSlab,
  buildStonePillar,
  buildFlower,
  buildGrassTuft,
} from './voxels.js';

export function getBiomeAt(x, z) {
  if (x >= 4 && z <= -4) return BIOMES.crowTerritory;
  if (x >= 4 && z > -4) return BIOMES.sunRocks;
  if (x < 4 && z <= -4) return BIOMES.stumpWoods;
  return BIOMES.meadow;
}

export function buildWorld() {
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

  // 2. 4エリアのボクセルチェッカータイル（ジオメトリ＆マテリアル共有で軽量化）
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

  // 5. 各エリアのランドマーク＆障害物
  // 草むら
  for (const [x, z, s] of [[-8, 12, 0.9], [-20, 6, 1.0], [-26, 26, 1.1], [-6, 26, 0.95]]) {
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
  for (const [x, z] of [[-22, -26], [-10, -19], [-29, -28]]) {
    const tree = buildVoxelTree(3.4, 0x1b5e20);
    tree.position.set(x, 0, z);
    root.add(tree);
    obstacles.push({ x, z, radius: 0.95 });
  }

  // 日向ぼっこ岩場（乗るとポカポカ自動回復＋スキル回復加速）
  const sunSlabs = [];
  for (const [x, z] of [[15, 10], [24, 18], [12, 24]]) {
    const slab = buildSunStoneSlab();
    slab.position.set(x, 0, z);
    root.add(slab);
    sunSlabs.push({ x, z, radius: 2.15 });
  }
  for (const [x, z, s] of [[28, 8, 1.25], [19, 28, 1.15], [9, 16, 1.0], [28, 26, 1.3]]) {
    const rock = buildMossyRock(s, 0x9c8973);
    rock.position.set(x, 0, z);
    root.add(rock);
    obstacles.push({ x, z, radius: 1.15 * s });
  }

  // カラスのなわばり（ボスアリーナ）
  const bossArenaCenter = { x: 20, z: -20 };
  const arenaRing = new THREE.Mesh(
    new THREE.TorusGeometry(8.5, 0.16, 8, 40),
    getMaterial(0x9333ea, { opacity: 0.65, emissive: 0x7e22ce, emissiveIntensity: 0.9 })
  );
  arenaRing.rotation.x = Math.PI / 2;
  arenaRing.position.set(bossArenaCenter.x, 0.08, bossArenaCenter.z);
  root.add(arenaRing);

  for (let i = 0; i < 6; i++) {
    const angle = (i * Math.PI * 2) / 6 + 0.3;
    const px = bossArenaCenter.x + Math.cos(angle) * 10.5;
    const pz = bossArenaCenter.z + Math.sin(angle) * 10.5;
    const pillar = buildStonePillar();
    pillar.position.set(px, 0, pz);
    root.add(pillar);
    obstacles.push({ x: px, z: pz, radius: 1.0 });
  }

  // 6. 花＆草むらの装飾（決定論的シード乱数）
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

  return {
    root,
    obstacles,
    sunSlabs,
    pond,
    spawnPoint: { x: -14, z: 16 },
    bossArenaCenter,
  };
}
