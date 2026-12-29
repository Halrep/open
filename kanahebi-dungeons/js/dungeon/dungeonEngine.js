// データ駆動ダンジョンエンジン（部屋構築・パズル判定・扉・見張り・光線反射・ミニマップ）
import * as THREE from '../../vendor/three.module.js';
import { GAME_CONFIG, SPECIAL_SKILLS } from '../config.js';
import { soundEngine } from '../sound.js';
import {
  getMaterial,
  makeBox,
  disposeObject,
  buildTallGrassHide,
  buildHollowLogHide,
  buildRockCreviceHide,
  buildSaveShrine,
  buildPushBlock,
  buildPressurePlate,
  buildCrackedWall,
  buildIronWall,
  buildRollingBoulder,
  buildMossSwitch,
  buildGrapplePost,
  buildRemoteLever,
  buildMirror,
  buildLightEmitter,
  buildSunCrystal,
  buildCursedCrystal,
  buildIcePillar,
  buildBigIceWall,
  buildWindZone,
  buildRotatingLaser,
  buildSunTile,
  buildWatcher,
  buildLightBarrier,
  buildSkillAltar,
  buildResetPad,
  buildDoorFrame,
  buildExitPortal,
  buildHintSign,
} from '../voxels.js';
import { DUNGEONS } from './dungeons.js';

const DIR_VECS = {
  E: { x: 1, z: 0 },
  W: { x: -1, z: 0 },
  N: { x: 0, z: -1 },
  S: { x: 0, z: 1 },
};

export function reflectBeamDirection(mirrorDir, rx, rz) {
  // 'slash' (/): (1,0)->(0,-1), (0,-1)->(1,0), (-1,0)->(0,1), (0,1)->(-1,0)
  if (mirrorDir === 'slash') {
    return { x: -rz, z: -rx };
  }
  // 'backslash' (\): (1,0)->(0,1), (0,1)->(1,0), (-1,0)->(0,-1), (0,-1)->(-1,0)
  if (mirrorDir === 'backslash') {
    return { x: rz, z: rx };
  }
  return null;
}

function mirrorRotationY(dir) {
  return dir === 'slash' ? Math.PI / 4 : -Math.PI / 4;
}

function doorPos(dir, hw, hd) {
  if (dir === 'N') return { x: 0, z: -hd + 0.35 };
  if (dir === 'S') return { x: 0, z: hd - 0.35 };
  if (dir === 'E') return { x: hw - 0.35, z: 0 };
  return { x: -hw + 0.35, z: 0 };
}

export function buildRoom(game, dungeonId, roomIndex) {
  const dungeon = DUNGEONS[dungeonId];
  const room = dungeon.rooms[roomIndex];
  const prog = game.state.dungeonProgress[dungeonId];
  const hw = GAME_CONFIG.dungeonRoomHalfW;
  const hd = GAME_CONFIG.dungeonRoomHalfD;
  const root = new THREE.Group();

  const ctx = {
    dungeon,
    room,
    root,
    obstacles: [],
    aabbObstacles: [],
    hidingSpots: [],
    saveShrines: [],
    sunTiles: [],
    doors: {},
    pushBlocks: [],
    pressurePlates: [],
    floorSwitches: [],
    resetPad: null,
    crackedWalls: [],
    rollingBoulders: [],
    mossSwitches: [],
    mossNextOrder: 1,
    grapplePosts: [],
    remoteLevers: [],
    lightEmitters: [],
    mirrors: [],
    sunCrystals: [],
    icePillars: [],
    watchers: [],
    lightBarriers: [],
    windZones: [],
    rotatingLasers: [],
    beamMeshes: [],
    skillAltar: null,
    exitPortal: null,
    hintCd: 0,
    watcherCd: 0,
    barrierCd: 0,
    boulderCd: 0,
    laserCd: 0,
    lightningTimer: room.roomLightning ? room.roomLightning.interval * 0.65 : 0,
    puzzleSolved: prog.solvedRooms.includes(roomIndex),
  };

  // 床タイル（チェッカー）
  const tileSize = 2;
  const tileGeo = new THREE.BoxGeometry(tileSize, 0.2, tileSize);
  const matA = getMaterial(dungeon.floorA);
  const matB = getMaterial(dungeon.floorB);
  for (let gx = -hw; gx < hw; gx += tileSize) {
    for (let gz = -hd; gz < hd; gz += tileSize) {
      const alt = (Math.floor(gx / tileSize) + Math.floor(gz / tileSize)) % 2 === 0;
      const t = new THREE.Mesh(tileGeo, alt ? matA : matB);
      t.position.set(gx + tileSize / 2, -0.1, gz + tileSize / 2);
      t.receiveShadow = true;
      root.add(t);
    }
  }

  // 外壁（北・東・西＋南の低い縁で見通し確保）
  const wMat = dungeon.wallHex;
  const northWall = makeBox(hw * 2 + 1.2, 2.5, 0.9, wMat);
  northWall.position.set(0, 1.25, -hd - 0.35);
  const westWall = makeBox(0.9, 2.2, hd * 2 + 1.2, wMat);
  westWall.position.set(-hw - 0.35, 1.1, 0);
  const eastWall = makeBox(0.9, 2.2, hd * 2 + 1.2, wMat);
  eastWall.position.set(hw + 0.35, 1.1, 0);
  const southLip = makeBox(hw * 2 + 1.2, 0.45, 0.6, wMat);
  southLip.position.set(0, 0.22, hd + 0.25);
  root.add(northWall, westWall, eastWall, southLip);

  // 扉
  for (const [dir, def] of Object.entries(room.doors || {})) {
    const pos = doorPos(dir, hw, hd);
    const locked = isDoorLocked(game, ctx, def);
    const frame = buildDoorFrame(dir, locked, 0x94a3b8);
    frame.root.position.set(pos.x, 0, pos.z);
    root.add(frame.root);
    ctx.doors[dir] = { ...def, dir, x: pos.x, z: pos.z, locked, ...frame };
  }

  // 穴・溶岩の割れ目
  for (const ch of room.chasms || []) {
    const cw = ch.maxX - ch.minX;
    const cd = ch.maxZ - ch.minZ;
    const color = ch.kind === 'lava' ? 0xea580c : 0x09090b;
    const emit = ch.kind === 'lava' ? 0xc2410c : 0x000000;
    const mesh = makeBox(cw, 0.14, cd, color, { emissive: emit, emissiveIntensity: ch.kind === 'lava' ? 1.1 : 0, castShadow: false });
    mesh.position.set((ch.minX + ch.maxX) * 0.5, -0.02, (ch.minZ + ch.maxZ) * 0.5);
    root.add(mesh);
    ctx.aabbObstacles.push({ kind: 'chasm', minX: ch.minX, maxX: ch.maxX, minZ: ch.minZ, maxZ: ch.maxZ, active: true });
  }

  // 固定壁（扉の両脇など）
  for (const sw of room.solidWalls || []) {
    const ww = sw.maxX - sw.minX;
    const wd = sw.maxZ - sw.minZ;
    const mesh = makeBox(ww, 2.35, wd, dungeon.wallHex);
    mesh.position.set((sw.minX + sw.maxX) * 0.5, 1.18, (sw.minZ + sw.maxZ) * 0.5);
    root.add(mesh);
    ctx.aabbObstacles.push({ kind: 'wall', minX: sw.minX, maxX: sw.maxX, minZ: sw.minZ, maxZ: sw.maxZ, active: true });
  }

  // 隠れ場所
  for (const h of room.hidingSpots || []) {
    const mesh = h.type === 'tallGrass'
      ? buildTallGrassHide()
      : (h.type === 'hollowLog' ? buildHollowLogHide() : buildRockCreviceHide());
    mesh.position.set(h.x, 0, h.z);
    root.add(mesh);
    ctx.hidingSpots.push({ ...h, mesh });
  }

  // 太陽タイル
  for (const st of room.sunTiles || []) {
    const mesh = buildSunTile();
    mesh.position.set(st.x, 0, st.z);
    root.add(mesh);
    ctx.sunTiles.push({ ...st, mesh });
  }

  // 押しブロック＆スイッチ＆やり直し床
  for (const pb of room.pushBlocks || []) {
    const mesh = buildPushBlock();
    mesh.position.set(pb.x, 0, pb.z);
    root.add(mesh);
    const aabb = { kind: 'pushBlock', minX: pb.x - 0.8, maxX: pb.x + 0.8, minZ: pb.z - 0.8, maxZ: pb.z + 0.8, active: true };
    ctx.aabbObstacles.push(aabb);
    ctx.pushBlocks.push({ ...pb, initX: pb.x, initZ: pb.z, mesh, aabb });
  }
  for (const pp of room.pressurePlates || []) {
    const built = buildPressurePlate(ctx.puzzleSolved);
    built.root.position.set(pp.x, 0, pp.z);
    root.add(built.root);
    ctx.pressurePlates.push({ ...pp, active: ctx.puzzleSolved, ...built });
  }
  for (const fs of room.floorSwitches || []) {
    const built = buildPressurePlate(ctx.puzzleSolved);
    built.root.position.set(fs.x, 0, fs.z);
    root.add(built.root);
    ctx.floorSwitches.push({ ...fs, active: ctx.puzzleSolved, timeLeft: 0, ...built });
  }
  if (room.resetPad) {
    const mesh = buildResetPad();
    mesh.position.set(room.resetPad.x, 0, room.resetPad.z);
    root.add(mesh);
    ctx.resetPad = { ...room.resetPad, mesh, cd: 0 };
  }

  // もろい土壁／鉄岩の壁（突進タックル／真タックルで破壊）
  for (const cw of room.crackedWalls || []) {
    if (prog.brokenWalls.includes(cw.id)) continue;
    const mesh = (cw.requiredSkillLevel || 1) >= 2
      ? buildIronWall(cw.w, cw.h, cw.d)
      : buildCrackedWall(cw.w, cw.h, cw.d);
    mesh.position.set(cw.x, 0, cw.z);
    root.add(mesh);
    const aabb = {
      kind: 'crackedWall',
      minX: cw.x - cw.w * 0.5,
      maxX: cw.x + cw.w * 0.5,
      minZ: cw.z - cw.d * 0.5,
      maxZ: cw.z + cw.d * 0.5,
      active: true,
    };
    ctx.aabbObstacles.push(aabb);
    ctx.crackedWalls.push({ ...cw, broken: false, mesh, aabb });
  }

  // 転がる岩
  for (const rb of room.rollingBoulders || []) {
    const mesh = buildRollingBoulder();
    mesh.position.set(rb.x, 0.92, rb.z);
    root.add(mesh);
    ctx.rollingBoulders.push({ ...rb, curX: rb.x, curZ: rb.z, dir: rb.dirX || 1, mesh, knockedCd: 0 });
  }

  // 光る苔スイッチ（順番は非表示・試行錯誤型：間違いで赤く発光）
  for (const ms of room.mossSwitches || []) {
    const built = buildMossSwitch(ms.order);
    built.root.position.set(ms.x, 0, ms.z);
    if (ctx.puzzleSolved) {
      built.glowMat.color.setHex(0xa3e635);
      built.glowMat.emissive.setHex(0x65a30d);
      built.glowMat.emissiveIntensity = 1.1;
      if (built.label) built.label.visible = true;
    } else if (built.label) {
      built.label.visible = false;
    }
    root.add(built.root);
    ctx.mossSwitches.push({
      ...ms,
      lit: ctx.puzzleSolved,
      failFlashTimer: 0,
      wasInside: false,
      ...built,
    });
  }

  // フック柱＆遠隔レバー（Lv.2金フック柱対応）
  for (const gp of room.grapplePosts || []) {
    const mesh = buildGrapplePost(!!gp.requiresLv2);
    mesh.position.set(gp.x, 0, gp.z);
    root.add(mesh);
    ctx.grapplePosts.push({ ...gp, mesh });
  }
  for (const lv of room.remoteLevers || []) {
    const flipped = prog.flippedLevers.includes(lv.id);
    const built = buildRemoteLever();
    built.root.position.set(lv.x, 0, lv.z);
    if (flipped) {
      built.pivot.rotation.z = -0.45;
      built.knobMat.color.setHex(0x4ade80);
      built.knobMat.emissive.setHex(0x22c55e);
    }
    root.add(built.root);
    ctx.remoteLevers.push({ ...lv, flipped, ...built });
  }

  // 光源・鏡・水晶（通常／呪い）・氷柱（通常／大氷壁）
  for (const em of room.lightEmitters || []) {
    const mesh = buildLightEmitter();
    mesh.position.set(em.x, 0, em.z);
    root.add(mesh);
    ctx.obstacles.push({ x: em.x, z: em.z, radius: 0.72 });
    ctx.lightEmitters.push({ ...em, mesh });
  }
  for (const mr of room.mirrors || []) {
    const built = buildMirror();
    built.root.position.set(mr.x, 0, mr.z);
    built.stand.rotation.y = mirrorRotationY(mr.dir);
    root.add(built.root);
    ctx.obstacles.push({ x: mr.x, z: mr.z, radius: 0.75 });
    ctx.mirrors.push({ ...mr, ...built });
  }
  for (const cr of room.sunCrystals || []) {
    const built = cr.cursed ? buildCursedCrystal() : buildSunCrystal();
    built.root.position.set(cr.x, 0, cr.z);
    if (ctx.puzzleSolved) {
      built.mat.color.setHex(0xfde047);
      built.mat.emissive.setHex(0xfacc15);
    }
    root.add(built.root);
    ctx.obstacles.push({ x: cr.x, z: cr.z, radius: 0.72 });
    ctx.sunCrystals.push({ ...cr, lit: ctx.puzzleSolved, ...built });
  }
  for (const ice of room.icePillars || []) {
    if (prog.meltedIce.includes(ice.id)) continue;
    const mesh = (ice.requiredSkillLevel || 1) >= 2
      ? buildBigIceWall(ice.w, ice.d)
      : buildIcePillar();
    mesh.position.set(ice.x, 0, ice.z);
    root.add(mesh);
    const aabb = {
      kind: 'icePillar',
      minX: ice.x - ice.w * 0.5,
      maxX: ice.x + ice.w * 0.5,
      minZ: ice.z - ice.d * 0.5,
      maxZ: ice.z + ice.d * 0.5,
      active: true,
    };
    ctx.aabbObstacles.push(aabb);
    ctx.icePillars.push({ ...ice, melted: false, mesh, aabb });
  }

  // 見張りカメラ（ステルス回避 or 脱皮ステルス）
  for (const w of room.watchers || []) {
    const built = buildWatcher(w.range, w.angle);
    built.root.position.set(w.x, 0, w.z);
    built.head.rotation.y = w.baseYaw;
    root.add(built.root);
    ctx.obstacles.push({ x: w.x, z: w.z, radius: 0.5 });
    ctx.watchers.push({ ...w, currentYaw: w.baseYaw, ...built });
  }

  // 光の柵／強化レーザー柵（脱皮ステルス／真脱皮ですり抜け）
  for (const lb of room.lightBarriers || []) {
    const mesh = buildLightBarrier(lb.w, lb.d);
    mesh.position.set(lb.x, 0, lb.z);
    root.add(mesh);
    const aabb = {
      kind: 'lightBarrier',
      requiredSkillLevel: lb.requiredSkillLevel || 1,
      minX: lb.x - lb.w * 0.5,
      maxX: lb.x + lb.w * 0.5,
      minZ: lb.z - lb.d * 0.5,
      maxZ: lb.z + lb.d * 0.5,
      active: true,
    };
    ctx.aabbObstacles.push(aabb);
    ctx.lightBarriers.push({ ...lb, mesh, aabb });
  }

  // 突風ゾーン（真・脱皮ステルスで無効）
  for (const wz of room.windZones || []) {
    const ww = wz.maxX - wz.minX;
    const wd = wz.maxZ - wz.minZ;
    const mesh = buildWindZone(ww, wd, wz.forceX || 0, wz.forceZ || 0);
    mesh.position.set((wz.minX + wz.maxX) * 0.5, 0, (wz.minZ + wz.maxZ) * 0.5);
    root.add(mesh);
    ctx.windZones.push({ ...wz, mesh });
  }

  // 回転レーザー（真・脱皮ステルスで無効）
  for (const rl of room.rotatingLasers || []) {
    const built = buildRotatingLaser(rl.length);
    built.root.position.set(rl.x, 0, rl.z);
    built.pivot.rotation.y = rl.startAngle || 0;
    root.add(built.root);
    ctx.obstacles.push({ x: rl.x, z: rl.z, radius: 0.65 });
    ctx.rotatingLasers.push({ ...rl, angle: rl.startAngle || 0, ...built });
  }

  // スペシャル技の祭壇（Lv.1習得 / Lv.2真覚醒）
  if (room.skillAltar) {
    const reqLv = room.skillAltar.level || 1;
    const curLv = game.getSkillLevel ? game.getSkillLevel(room.skillAltar.skillId) : (game.state.unlockedSkills.includes(room.skillAltar.skillId) ? 1 : 0);
    if (curLv < reqLv) {
      const sk = SPECIAL_SKILLS[room.skillAltar.skillId];
      const colHex = parseInt(sk.color.replace('#', ''), 16);
      const mesh = buildSkillAltar(colHex, reqLv >= 2);
      mesh.position.set(room.skillAltar.x, 0, room.skillAltar.z);
      root.add(mesh);
      ctx.skillAltar = { ...room.skillAltar, level: reqLv, mesh, claimed: false, orb: mesh.getObjectByName('altarOrb') };
    }
  }

  // セーブの祠
  if (room.saveShrine) {
    const s = room.saveShrine;
    const mesh = buildSaveShrine();
    mesh.position.set(s.x, 0, s.z);
    root.add(mesh);
    ctx.obstacles.push({ x: s.x, z: s.z, radius: 0.92 });
    ctx.saveShrines.push({ ...s, radius: 2.2, mesh, crystal: mesh.getObjectByName('shrineCrystal') });
  }

  // 外への出口ポータル（Entrance or ボス撃破済み部屋）
  if (room.exitPortal || (room.bosses && prog.bossDefeated)) {
    const pos = room.exitPortal || { x: 0, z: 4.5 };
    const mesh = buildExitPortal(0x38bdf8);
    mesh.position.set(pos.x, 0, pos.z);
    root.add(mesh);
    ctx.exitPortal = { x: pos.x, z: pos.z, radius: room.exitPortal ? 1.35 : 1.9, mesh };
  }

  // ヒント看板
  for (const hs of room.hintSigns || []) {
    const mesh = buildHintSign(hs.text);
    mesh.position.set(hs.x, 0, hs.z);
    root.add(mesh);
  }

  // 通常敵・中ボス・ボスをスポーン
  for (const en of room.enemies || []) {
    game.spawnCreature(en.kind, en.x, en.z, 0);
  }
  if (room.midBosses && !prog.midBossDefeated) {
    for (const mb of room.midBosses) {
      game.spawnCreature(mb.kind, mb.x, mb.z, 0, mb);
    }
  }
  if (room.bosses && !prog.bossDefeated) {
    for (const bs of room.bosses) {
      game.spawnCreature(bs.kind, bs.x, bs.z, 0, bs);
    }
  }

  // 初期光線トレース
  recomputeLightBeams(game, ctx);
  updateDoorVisuals(game, ctx);

  return ctx;
}

function isDoorLocked(game, ctx, def) {
  if (!def.lockedBy) return false;
  const prog = game.state.dungeonProgress[ctx.dungeon.id];
  if (def.lockedBy === 'puzzle') return !ctx.puzzleSolved;
  if (def.lockedBy === 'midboss') return !prog.midBossDefeated;
  if (def.lockedBy === 'boss') return !prog.bossDefeated && game.creatures.some((c) => c.spec.isBoss);
  return false;
}

function updateDoorVisuals(game, ctx) {
  for (const door of Object.values(ctx.doors)) {
    const locked = isDoorLocked(game, ctx, door);
    door.locked = locked;
    door.gate.visible = locked;
    door.gateMat.color.setHex(locked ? 0xef4444 : 0x4ade80);
    door.gateMat.emissive.setHex(locked ? 0x991b1b : 0x16a34a);
    door.gateMat.opacity = locked ? 0.82 : 0.2;
  }
}

export function onBossDefeated(game) {
  const ctx = game.dungeonCtx;
  if (!ctx) return;
  if (!ctx.exitPortal) {
    const mesh = buildExitPortal(0xfacc15);
    mesh.position.set(0, 0, 2.5);
    ctx.root.add(mesh);
    ctx.exitPortal = { x: 0, z: 2.5, radius: 1.9, mesh };
  }
  updateDoorVisuals(game, ctx);
}

export function rotateMirrorNearPlayer(game) {
  const ctx = game.dungeonCtx;
  if (!ctx || !ctx.mirrors.length) return false;
  for (const m of ctx.mirrors) {
    if (Math.hypot(game.playerPos.x - m.x, game.playerPos.z - m.z) <= 2.6) {
      m.dir = m.dir === 'slash' ? 'backslash' : 'slash';
      m.stand.rotation.y = mirrorRotationY(m.dir);
      soundEngine.play('switchPress');
      game.emitFloatingText('🪞 向きを変えた！', m.x, 2.2, m.z, '#7dd3fc', false);
      recomputeLightBeams(game, ctx);
      checkRoomPuzzle(game, ctx);
      return true;
    }
  }
  return false;
}

export function flipRemoteLever(game, lever) {
  const ctx = game.dungeonCtx;
  if (!ctx || lever.flipped) return;
  lever.flipped = true;
  lever.pivot.rotation.z = -0.45;
  lever.knobMat.color.setHex(0x4ade80);
  lever.knobMat.emissive.setHex(0x22c55e);
  const prog = game.state.dungeonProgress[ctx.dungeon.id];
  if (!prog.flippedLevers.includes(lever.id)) prog.flippedLevers.push(lever.id);
  soundEngine.play('puzzleSolve');
  game.emitFloatingText('⚙️ レバー作動！報酬ポーション+1', lever.x, 2.2, lever.z, '#4ade80', true);
  game.state.potionCharge = Math.min(game.state.potionMaxCharge, game.state.potionCharge + 1);
  game.saveAuto();
}

export function handleTackleImpact(game) {
  const ctx = game.dungeonCtx;
  if (!ctx) return;
  const prog = game.state.dungeonProgress[ctx.dungeon.id];
  const tackleLv = game.getSkillLevel ? game.getSkillLevel('tackle') : 1;

  for (const cw of ctx.crackedWalls) {
    if (cw.broken) continue;
    if (
      game.playerPos.x + 1.15 > cw.aabb.minX &&
      game.playerPos.x - 1.15 < cw.aabb.maxX &&
      game.playerPos.z + 1.15 > cw.aabb.minZ &&
      game.playerPos.z - 1.15 < cw.aabb.maxZ
    ) {
      const reqLv = cw.requiredSkillLevel || 1;
      if (tackleLv < reqLv) {
        if (ctx.hintCd <= 0) {
          ctx.hintCd = 2.4;
          soundEngine.play('switchFail');
          game.callbacks.onBanner(cw.requiredHint || '💥 鉄岩が硬い！『真・突進タックル(Lv.2)』が必要！');
          game.emitFloatingText('硬い！真タックルが必要', cw.x, 2.2, cw.z, '#fde047', false);
        }
        continue;
      }
      cw.broken = true;
      cw.aabb.active = false;
      ctx.root.remove(cw.mesh);
      disposeObject(cw.mesh);
      if (!prog.brokenWalls.includes(cw.id)) prog.brokenWalls.push(cw.id);
      soundEngine.play('shatter');
      game.cameraShake = 0.42;
      game.spawnVoxelBurst(cw.x, cw.z, reqLv >= 2 ? 0xfacc15 : 0xb45309, 18);
      game.emitFloatingText(reqLv >= 2 ? '💥 鉄岩を粉砕！' : '💥 土壁を破壊！', cw.x, 2.2, cw.z, '#fb923c', true);
      if (cw.bonusBug) {
        game.spawnCreature(cw.bonusBug, cw.x, cw.z, 0);
      }
      game.saveAuto();
    }
  }

  for (const rb of ctx.rollingBoulders) {
    if (Math.hypot(game.playerPos.x - rb.curX, game.playerPos.z - rb.curZ) < 2.0 && rb.knockedCd <= 0) {
      rb.dir = -rb.dir;
      rb.knockedCd = 0.8;
      soundEngine.play('shatter');
      game.spawnVoxelBurst(rb.curX, rb.curZ, 0xfacc15, 10);
      game.emitFloatingText('💥 押し返した！', rb.curX, 2.0, rb.curZ, '#facc15', true);
    }
  }
}

export function handleSunBeamSegment(game, x1, z1, x2, z2, beamLv = 1) {
  const ctx = game.dungeonCtx;
  if (!ctx) return;
  const prog = game.state.dungeonProgress[ctx.dungeon.id];
  const skillLv = game.getSkillLevel ? game.getSkillLevel('sunBeam') : beamLv;
  const segDx = x2 - x1;
  const segDz = z2 - z1;
  const segLen = Math.hypot(segDx, segDz) || 1;
  const sx = segDx / segLen;
  const sz = segDz / segLen;

  const hitsPoint = (px, pz, pad) => {
    const cx = px - x1;
    const cz = pz - z1;
    const proj = cx * sx + cz * sz;
    if (proj < -0.5 || proj > segLen + 0.7) return false;
    const perp = Math.abs(cx * -sz + cz * sx);
    return perp <= pad;
  };

  for (const cr of ctx.sunCrystals) {
    if (cr.lit) continue;
    if (hitsPoint(cr.x, cr.z, skillLv >= 2 ? 1.65 : 1.35)) {
      const reqLv = cr.requiredSkillLevel || (cr.cursed ? 2 : 1);
      if (skillLv < reqLv) {
        if (ctx.hintCd <= 0) {
          ctx.hintCd = 2.4;
          soundEngine.play('switchFail');
          game.callbacks.onBanner('☀️ 呪い水晶だ！『真・太陽ビーム(Lv.2)』でしか浄化できない！');
        }
        continue;
      }
      cr.lit = true;
      cr.mat.color.setHex(0xfde047);
      cr.mat.emissive.setHex(0xfacc15);
      soundEngine.play('switchPress');
      game.emitFloatingText(cr.cursed ? '☀️ 呪い水晶を浄化！' : '☀️ 水晶が光った！', cr.x, 2.2, cr.z, '#fde047', true);
      checkRoomPuzzle(game, ctx);
    }
  }

  for (const ice of ctx.icePillars) {
    if (ice.melted) continue;
    if (hitsPoint(ice.x, ice.z, Math.max(ice.w, ice.d) * 0.65 + (skillLv >= 2 ? 0.65 : 0.45))) {
      const reqLv = ice.requiredSkillLevel || 1;
      if (skillLv < reqLv) {
        if (ctx.hintCd <= 0) {
          ctx.hintCd = 2.4;
          soundEngine.play('switchFail');
          game.callbacks.onBanner(ice.requiredHint || '❄️ 大氷壁だ！『☀️ 真・太陽ビーム(Lv.2)』が必要！');
        }
        continue;
      }
      ice.melted = true;
      ice.aabb.active = false;
      ctx.root.remove(ice.mesh);
      disposeObject(ice.mesh);
      if (!prog.meltedIce.includes(ice.id)) prog.meltedIce.push(ice.id);
      soundEngine.play('splash');
      game.spawnVoxelBurst(ice.x, ice.z, reqLv >= 2 ? 0x38bdf8 : 0x7dd3fc, 18);
      game.emitFloatingText(reqLv >= 2 ? '☀️ 大氷壁を砕いた！' : '☀️ 氷が溶けた！', ice.x, 2.2, ice.z, '#7dd3fc', true);
      game.saveAuto();
    }
  }
}

export function traceLightBeam(emitter, mirrors, crystals, maxBounces = 8) {
  let ox = emitter.x;
  let oz = emitter.z;
  let dir = DIR_VECS[emitter.dir] || DIR_VECS.E;
  const segments = [];
  const hitCrystalIds = new Set();
  const usedMirrors = new Set();

  for (let b = 0; b < maxBounces; b++) {
    let bestT = 24;
    let hitMirror = null;

    for (const m of mirrors) {
      if (usedMirrors.has(m.id)) continue;
      const dx = m.x - ox;
      const dz = m.z - oz;
      const proj = dx * dir.x + dz * dir.z;
      if (proj < 0.5 || proj >= bestT) continue;
      const perp = Math.abs(dx * -dir.z + dz * dir.x);
      if (perp < 0.6) {
        bestT = proj;
        hitMirror = m;
      }
    }

    // 経路上にある非呪い水晶をすべて点灯（鏡の手前を通過する光線で複数水晶を同時起動可能）
    let farthestCrystalT = 0;
    for (const c of crystals) {
      if (c.cursed) continue;
      const dx = c.x - ox;
      const dz = c.z - oz;
      const proj = dx * dir.x + dz * dir.z;
      if (proj < 0.5 || proj > bestT + 0.05) continue;
      const perp = Math.abs(dx * -dir.z + dz * dir.x);
      if (perp < 0.7) {
        hitCrystalIds.add(c.id);
        if (proj > farthestCrystalT) farthestCrystalT = proj;
      }
    }

    const endT = hitMirror ? bestT : (farthestCrystalT > 0 ? farthestCrystalT : bestT);
    const ex = ox + dir.x * endT;
    const ez = oz + dir.z * endT;
    segments.push({ x1: ox, z1: oz, x2: ex, z2: ez });

    if (hitMirror) {
      usedMirrors.add(hitMirror.id);
      dir = reflectBeamDirection(hitMirror.dir, dir.x, dir.z);
      if (!dir) break;
      ox = hitMirror.x;
      oz = hitMirror.z;
    } else {
      break;
    }
  }
  return { segments, hitCrystalIds };
}

function recomputeLightBeams(game, ctx) {
  for (const m of ctx.beamMeshes) {
    ctx.root.remove(m);
    disposeObject(m);
  }
  ctx.beamMeshes = [];
  if (!ctx.lightEmitters.length) return;

  const litByBeam = new Set();
  for (const em of ctx.lightEmitters) {
    const res = traceLightBeam(em, ctx.mirrors, ctx.sunCrystals);
    for (const s of res.segments) {
      const dx = s.x2 - s.x1;
      const dz = s.z2 - s.z1;
      const len = Math.max(0.2, Math.hypot(dx, dz));
      const beam = makeBox(0.22, 0.16, len, 0xfef08a, {
        emissive: 0xfacc15,
        emissiveIntensity: 1.4,
        opacity: 0.88,
        castShadow: false,
        unique: true,
      });
      beam.position.set((s.x1 + s.x2) * 0.5, 1.18, (s.z1 + s.z2) * 0.5);
      beam.rotation.y = Math.atan2(dx, dz);
      ctx.root.add(beam);
      ctx.beamMeshes.push(beam);
    }
    res.hitCrystalIds.forEach((id) => litByBeam.add(id));
  }

  for (const cr of ctx.sunCrystals) {
    if (litByBeam.has(cr.id) && !cr.lit) {
      cr.lit = true;
      cr.mat.color.setHex(0xfde047);
      cr.mat.emissive.setHex(0xfacc15);
      soundEngine.play('switchPress');
    }
  }
}

function checkRoomPuzzle(game, ctx) {
  if (ctx.puzzleSolved) {
    updateDoorVisuals(game, ctx);
    return;
  }
  const hasPlates = ctx.pressurePlates.length > 0;
  const hasSwitches = ctx.floorSwitches.length > 0;
  const hasMoss = ctx.mossSwitches.length > 0;
  const hasCrystals = ctx.sunCrystals.length > 0;

  const platesOk = !hasPlates || ctx.pressurePlates.every((p) => p.active);
  const switchesOk = !hasSwitches || ctx.floorSwitches.every((s) => s.active);
  const mossOk = !hasMoss || ctx.mossSwitches.every((m) => m.lit);
  const crystalsOk = !hasCrystals || ctx.sunCrystals.every((c) => c.lit);

  if ((hasPlates || hasSwitches || hasMoss || hasCrystals) && platesOk && switchesOk && mossOk && crystalsOk) {
    ctx.puzzleSolved = true;
    const prog = game.state.dungeonProgress[ctx.dungeon.id];
    if (!prog.solvedRooms.includes(ctx.room.index)) {
      prog.solvedRooms.push(ctx.room.index);
    }
    soundEngine.play('puzzleSolve');
    game.callbacks.onBanner('🔓 謎が解けた！扉が開いたぞ！');
    updateDoorVisuals(game, ctx);
    game.saveAuto();
  }
}

export function updateDungeonRoom(game, dt) {
  const ctx = game.dungeonCtx;
  if (!ctx) return;
  ctx.hintCd = Math.max(0, ctx.hintCd - dt);
  ctx.watcherCd = Math.max(0, ctx.watcherCd - dt);
  ctx.barrierCd = Math.max(0, ctx.barrierCd - dt);
  ctx.boulderCd = Math.max(0, ctx.boulderCd - dt);
  ctx.laserCd = Math.max(0, ctx.laserCd - dt);
  if (ctx.resetPad) ctx.resetPad.cd = Math.max(0, ctx.resetPad.cd - dt);

  const moltLv = game.getSkillLevel ? game.getSkillLevel('moltStealth') : 0;
  const lv2StealthActive = !!(game.state.isMoltStealth && moltLv >= 2);

  // 1) 押しブロックの押下＆やり直し床
  if (ctx.pushBlocks.length > 0) {
    for (const pb of ctx.pushBlocks) {
      const dx = pb.x - game.playerPos.x;
      const dz = pb.z - game.playerPos.z;
      const dist = Math.hypot(dx, dz);
      const pushingInto = dx * game.moveInput.x + dz * game.moveInput.z > 0.1;
      if (dist < 1.68 && pushingInto && Math.hypot(game.moveInput.x, game.moveInput.z) > 0.2) {
        const pushSpeed = 3.2 * dt;
        const axisX = Math.abs(dx) >= Math.abs(dz) ? Math.sign(dx) : 0;
        const axisZ = axisX === 0 ? Math.sign(dz) : 0;
        const nx = Math.max(-GAME_CONFIG.dungeonRoomHalfW + 1.2, Math.min(GAME_CONFIG.dungeonRoomHalfW - 1.2, pb.x + axisX * pushSpeed));
        const nz = Math.max(-GAME_CONFIG.dungeonRoomHalfD + 1.2, Math.min(GAME_CONFIG.dungeonRoomHalfD - 1.2, pb.z + axisZ * pushSpeed));
        const blocked = ctx.pushBlocks.some((o) => o !== pb && Math.hypot(o.x - nx, o.z - nz) < 1.55);
        if (!blocked) {
          pb.x = nx;
          pb.z = nz;
          pb.mesh.position.set(nx, 0, nz);
          pb.aabb.minX = nx - 0.8;
          pb.aabb.maxX = nx + 0.8;
          pb.aabb.minZ = nz - 0.8;
          pb.aabb.maxZ = nz + 0.8;
        }
      }
    }

    for (const pp of ctx.pressurePlates) {
      const pressed = ctx.pushBlocks.some((pb) => Math.hypot(pb.x - pp.x, pb.z - pp.z) < 1.05);
      if (pressed !== pp.active) {
        pp.active = pressed;
        pp.plate.position.y = pressed ? 0.08 : 0.13;
        pp.plateMat.color.setHex(pressed ? 0x4ade80 : 0x64748b);
        pp.plateMat.emissive.setHex(pressed ? 0x22c55e : 0x000000);
        if (pressed) soundEngine.play('switchPress');
        checkRoomPuzzle(game, ctx);
      }
    }
  }

  // やり直し床（ブロック初期化＆記憶スイッチ再表示）
  if (ctx.resetPad && ctx.resetPad.cd <= 0 && Math.hypot(game.playerPos.x - ctx.resetPad.x, game.playerPos.z - ctx.resetPad.z) < 1.05) {
    ctx.resetPad.cd = 1.5;
    for (const pb of ctx.pushBlocks) {
      pb.x = pb.initX;
      pb.z = pb.initZ;
      pb.mesh.position.set(pb.x, 0, pb.z);
      pb.aabb.minX = pb.x - 0.8;
      pb.aabb.maxX = pb.x + 0.8;
      pb.aabb.minZ = pb.z - 0.8;
      pb.aabb.maxZ = pb.z + 0.8;
    }
    game.emitFloatingText('🔄 ブロックを戻した', ctx.resetPad.x, 1.8, ctx.resetPad.z, '#7dd3fc', false);
    soundEngine.play('uiClick');
  }

  // 2) 踏みスイッチ（通常＆制限時間付き）
  for (const fs of ctx.floorSwitches) {
    if (!fs.active && Math.hypot(game.playerPos.x - fs.x, game.playerPos.z - fs.z) < 1.15) {
      fs.active = true;
      fs.timeLeft = fs.timer || 0;
      fs.plate.position.y = 0.08;
      fs.plateMat.color.setHex(0x4ade80);
      fs.plateMat.emissive.setHex(0x22c55e);
      soundEngine.play('switchPress');
      if (fs.timer) {
        game.emitFloatingText(`⏱ ${Math.ceil(fs.timer)}秒以内に次へ！`, fs.x, 1.8, fs.z, '#fde047', false);
      }
      checkRoomPuzzle(game, ctx);
    } else if (fs.active && fs.timer && !ctx.puzzleSolved) {
      fs.timeLeft -= dt;
      if (fs.timeLeft <= 2.5 && fs.timeLeft > 0) {
        const blink = Math.floor(game.animClock * 10) % 2 === 0;
        fs.plateMat.color.setHex(blink ? 0xfacc15 : 0xf97316);
        fs.plateMat.emissive.setHex(blink ? 0xeab308 : 0xea580c);
      }
      if (fs.timeLeft <= 0) {
        fs.active = false;
        fs.timeLeft = 0;
        fs.plate.position.y = 0.13;
        fs.plateMat.color.setHex(0x64748b);
        fs.plateMat.emissive.setHex(0x000000);
        soundEngine.play('switchFail');
        game.emitFloatingText('⏱ 時間切れ！', fs.x, 1.8, fs.z, '#fb7185', false);
      }
    }
  }

  // 3) 光る苔スイッチ（順番非表示・試行錯誤型：ハズレで赤発光）
  if (ctx.mossSwitches.length > 0) {
    // 失敗時の赤点滅タイマーを常に更新
    for (const ms of ctx.mossSwitches) {
      if (ms.failFlashTimer > 0) {
        ms.failFlashTimer = Math.max(0, ms.failFlashTimer - dt);
        if (!ms.lit) {
          if (ms.failFlashTimer > 0) {
            ms.glowMat.color.setHex(0xef4444);
            ms.glowMat.emissive.setHex(0xdc2626);
            ms.glowMat.emissiveIntensity = 1.2 + Math.sin(game.animClock * 24) * 0.35;
          } else {
            ms.glowMat.color.setHex(0x4d7c0f);
            ms.glowMat.emissive.setHex(0x1a2e05);
            ms.glowMat.emissiveIntensity = 0.5;
          }
        }
      }
    }

    if (!ctx.puzzleSolved) {
      for (const ms of ctx.mossSwitches) {
        if (Math.hypot(game.playerPos.x - ms.x, game.playerPos.z - ms.z) > 1.32) {
          ms.wasInside = false;
        }
      }
      for (const ms of ctx.mossSwitches) {
        const dist = Math.hypot(game.playerPos.x - ms.x, game.playerPos.z - ms.z);
        if (dist < 1.08 && !ms.wasInside) {
          ms.wasInside = true;
          if (ms.lit) continue;
          if (ms.order === ctx.mossNextOrder) {
            ms.lit = true;
            ms.failFlashTimer = 0;
            ms.glowMat.color.setHex(0xa3e635);
            ms.glowMat.emissive.setHex(0x65a30d);
            ms.glowMat.emissiveIntensity = 1.1;
            if (ms.label) ms.label.visible = true;
            ctx.mossNextOrder += 1;
            soundEngine.play('switchPress');
            game.spawnVoxelBurst(ms.x, ms.z, 0xa3e635, 8);
            game.emitFloatingText(`✨ ${ms.order}番 正解！`, ms.x, 1.85, ms.z, '#bef264', false);
            checkRoomPuzzle(game, ctx);
          } else {
            ctx.mossNextOrder = 1;
            for (const other of ctx.mossSwitches) {
              other.lit = false;
              if (other.label) other.label.visible = false;
              if (other !== ms) {
                other.failFlashTimer = 0;
                other.glowMat.color.setHex(0x4d7c0f);
                other.glowMat.emissive.setHex(0x1a2e05);
                other.glowMat.emissiveIntensity = 0.5;
              }
            }
            ms.failFlashTimer = 0.9;
            ms.glowMat.color.setHex(0xef4444);
            ms.glowMat.emissive.setHex(0xdc2626);
            ms.glowMat.emissiveIntensity = 1.5;
            soundEngine.play('switchFail');
            game.spawnVoxelBurst(ms.x, ms.z, 0xef4444, 12);
            game.spawnSlashEffect(1.9, 0xef4444, ms.x, ms.z);
            game.emitFloatingText('❌ 順番がちがう！やり直し', ms.x, 1.95, ms.z, '#fb7185', true);
          }
          break;
        }
      }
    }
  }

  // 4) 転がる岩
  for (const rb of ctx.rollingBoulders) {
    rb.knockedCd = Math.max(0, rb.knockedCd - dt);
    rb.curX += rb.dir * rb.speed * dt;
    if (rb.curX > rb.maxX) { rb.curX = rb.maxX; rb.dir = -1; }
    if (rb.curX < rb.minX) { rb.curX = rb.minX; rb.dir = 1; }
    rb.mesh.position.x = rb.curX;
    rb.mesh.rotation.z -= rb.dir * rb.speed * dt * 0.9;
    if (ctx.boulderCd <= 0 && game.timers.tackleActive <= 0 && Math.hypot(game.playerPos.x - rb.curX, game.playerPos.z - rb.curZ) < 1.38) {
      ctx.boulderCd = 1.0;
      game.damagePlayer(34 * game.currentDifficulty.enemyAtkMult, rb.curX, rb.curZ);
    }
  }

  // 4.5) 突風ゾーン（真・脱皮ステルス Lv.2 で無効化）
  for (const wz of ctx.windZones) {
    if (game.grappleState || lv2StealthActive) continue;
    if (
      game.playerPos.x >= wz.minX && game.playerPos.x <= wz.maxX &&
      game.playerPos.z >= wz.minZ && game.playerPos.z <= wz.maxZ
    ) {
      const moved = game.resolveMovement(
        game.playerPos.x,
        game.playerPos.z,
        (wz.forceX || 0) * dt,
        (wz.forceZ || 0) * dt,
        0.65
      );
      game.playerPos.x = moved.x;
      game.playerPos.z = moved.z;
      if (Math.random() < 0.25) {
        game.spawnVoxelBurst(game.playerPos.x, game.playerPos.z, 0xe0f2fe, 1);
      }
      if (wz.requiresLv2Stealth && ctx.hintCd <= 0) {
        ctx.hintCd = 3.0;
        soundEngine.play('windGust');
        game.callbacks.onBanner('🌪️ 強風で進めない！『🌑 真・脱皮ステルス(Lv.2)』で風をすり抜けろ！');
      }
    }
  }

  // 4.6) 回転レーザー（真・脱皮ステルス Lv.2 で無効化）
  for (const rl of ctx.rotatingLasers) {
    rl.angle += (rl.speed || 1.2) * dt;
    rl.pivot.rotation.y = rl.angle;
    if (!lv2StealthActive && ctx.laserCd <= 0 && !game.grappleState) {
      // Three.js +Z基準の回転 (rotateY(angle)): dir = (sin(angle), cos(angle))
      const dx = Math.sin(rl.angle);
      const dz = Math.cos(rl.angle);
      const px = game.playerPos.x - rl.x;
      const pz = game.playerPos.z - rl.z;
      const proj = Math.max(0, Math.min(rl.length, px * dx + pz * dz));
      const cx = dx * proj;
      const cz = dz * proj;
      if (Math.hypot(px - cx, pz - cz) < 0.72) {
        ctx.laserCd = 0.85;
        soundEngine.play('hurt');
        game.callbacks.onBanner('⚡ 回転レーザー！『🌑 真・脱皮ステルス(Lv.2)』ですり抜けろ！');
        game.damagePlayer((rl.damage || 75) * game.currentDifficulty.enemyAtkMult, rl.x, rl.z);
      }
    }
  }

  // 4.7) 部屋内の落雷ギミック（雷光の神殿）
  if (ctx.room.roomLightning && !ctx.puzzleSolved && !(ctx.room.bosses && game.state.dungeonProgress[ctx.dungeon.id].bossDefeated)) {
    ctx.lightningTimer -= dt;
    if (ctx.lightningTimer <= 0) {
      ctx.lightningTimer = ctx.room.roomLightning.interval || 4.8;
      const lx = Math.max(-8.5, Math.min(8.5, game.playerPos.x + (Math.random() * 2 - 1) * 1.4));
      const lz = Math.max(-6.8, Math.min(6.8, game.playerPos.z + (Math.random() * 2 - 1) * 1.4));
      game.spawnHazard(lx, lz, ctx.room.roomLightning.radius || 2.2, 1.05, (ctx.room.roomLightning.damage || 95) * game.currentDifficulty.enemyAtkMult, 0xfacc15);
      soundEngine.play('thunder');
    }
  }

  // 5) 見張りカメラ（隠れ場所＆脱皮ステルスで無効）
  for (const w of ctx.watchers) {
    w.currentYaw = w.baseYaw + Math.sin(game.animClock * w.sweepSpeed) * w.sweepAmp;
    w.head.rotation.y = w.currentYaw;
    if (!game.state.isHidden && !game.state.isMoltStealth && ctx.watcherCd <= 0) {
      const dx = game.playerPos.x - w.x;
      const dz = game.playerPos.z - w.z;
      const dist = Math.hypot(dx, dz);
      if (dist <= w.range) {
        const fx = -Math.sin(w.currentYaw);
        const fz = -Math.cos(w.currentYaw);
        const dot = (fx * dx + fz * dz) / (dist || 1);
        if (dot >= Math.cos(w.angle * 0.5)) {
          ctx.watcherCd = 1.6;
          w.coneMat.color.setHex(0xfef08a);
          soundEngine.play('alert');
          game.callbacks.onBanner('🚨 見張りに見つかった！岩陰か『🌑脱皮ステルス』で隠れよう');
          game.damagePlayer(38 * game.currentDifficulty.enemyAtkMult, w.x, w.z);
          setTimeout(() => { w.coneMat.color.setHex(0xef4444); }, 350);
        }
      }
    }
  }

  // 6) ひび割れた壁・氷・光の柵のヒント表示
  if (ctx.hintCd <= 0) {
    for (const cw of ctx.crackedWalls) {
      if (!cw.broken && Math.hypot(game.playerPos.x - cw.x, game.playerPos.z - cw.z) < 2.8) {
        ctx.hintCd = 3.0;
        game.callbacks.onBanner(cw.requiredHint);
      }
    }
    for (const ice of ctx.icePillars) {
      if (!ice.melted && Math.hypot(game.playerPos.x - ice.x, game.playerPos.z - ice.z) < 2.8) {
        ctx.hintCd = 3.0;
        game.callbacks.onBanner(ice.requiredHint);
      }
    }
    for (const lb of ctx.lightBarriers) {
      const canPass = game.state.isMoltStealth && moltLv >= (lb.requiredSkillLevel || 1);
      if (!canPass && Math.abs(game.playerPos.x - lb.x) < lb.w * 0.5 + 0.6 && Math.abs(game.playerPos.z - lb.z) < 1.35) {
        ctx.hintCd = 2.8;
        game.callbacks.onBanner(lb.requiredHint);
      }
    }
  }

  // 7) 祭壇のスペシャル技習得／Lv.2真覚醒
  if (ctx.skillAltar && !ctx.skillAltar.claimed) {
    if (ctx.skillAltar.orb) {
      ctx.skillAltar.orb.rotation.y += dt * 2.2;
      ctx.skillAltar.orb.position.y = 2.05 + Math.sin(game.animClock * 3.5) * 0.16;
    }
    if (Math.hypot(game.playerPos.x - ctx.skillAltar.x, game.playerPos.z - ctx.skillAltar.z) < 2.0) {
      ctx.skillAltar.claimed = true;
      if (ctx.skillAltar.orb) ctx.skillAltar.orb.visible = false;
      game.state.dungeonProgress[ctx.dungeon.id].altarClaimed = true;
      game.unlockSpecialSkill(ctx.skillAltar.skillId, ctx.skillAltar.level || 1);
    }
  }

  // 8) 外への出口ポータル
  if (ctx.exitPortal && game.timers.portalCooldown <= 0) {
    if (Math.hypot(game.playerPos.x - ctx.exitPortal.x, game.playerPos.z - ctx.exitPortal.z) < ctx.exitPortal.radius) {
      game.exitDungeon();
      return;
    }
  }

  // 9) 扉の通過判定
  updateDoorVisuals(game, ctx);
  if (game.timers.portalCooldown <= 0 && game.timers.transitionLock <= 0) {
    const opp = { N: 'S', S: 'N', E: 'W', W: 'E' };
    for (const door of Object.values(ctx.doors)) {
      if (Math.hypot(game.playerPos.x - door.x, game.playerPos.z - door.z) < 1.55) {
        if (door.locked) {
          if (ctx.hintCd <= 0) {
            ctx.hintCd = 2.5;
            soundEngine.play('switchFail');
            const msg = door.lockedBy === 'midboss'
              ? '🔒 中ボスをたおすと開くぞ！'
              : (door.lockedBy === 'boss' ? '🔒 ボスをたおそう！' : '🔒 この部屋の謎を解くと開くぞ！');
            game.callbacks.onBanner(msg);
          }
        } else {
          game.enterDungeonRoom(door.to, opp[door.dir]);
          return;
        }
      }
    }
  }
}

export function buildDungeonMinimap(game) {
  const ctx = game.dungeonCtx;
  if (!ctx) return null;
  const prog = game.state.dungeonProgress[ctx.dungeon.id];
  const rooms = ctx.dungeon.rooms.map((r) => {
    const reqLv = r.skillAltar?.level || 1;
    const curLv = r.skillAltar
      ? (game.getSkillLevel ? game.getSkillLevel(r.skillAltar.skillId) : (game.state.unlockedSkills.includes(r.skillAltar.skillId) ? 1 : 0))
      : 99;
    return {
      index: r.index,
      gridX: r.gridX,
      gridY: r.gridY,
      visited: prog.visitedRooms.includes(r.index),
      current: r.index === ctx.room.index,
      hasAltar: !!r.skillAltar && curLv < reqLv,
      hasShrine: !!r.saveShrine,
      isBoss: !!r.bosses,
      isMidBoss: !!r.midBosses && !prog.midBossDefeated,
    };
  });
  return {
    mode: 'dungeon',
    dungeonName: ctx.dungeon.name,
    badgeColor: ctx.dungeon.badgeColor,
    rooms,
    playerRoomX: game.playerPos.x / GAME_CONFIG.dungeonRoomHalfW,
    playerRoomZ: game.playerPos.z / GAME_CONFIG.dungeonRoomHalfD,
    playerFacing: game.playerFacing,
  };
}
