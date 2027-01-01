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
  const S = GAME_CONFIG.dungeonRoomScale || 1;
  const sx = (v) => v * S;
  const sz = (v) => v * S;
  const mapMinX = (v) => (v <= -10.5 ? -hw : v * S);
  const mapMaxX = (v) => (v >= 10.5 ? hw : v * S);
  const mapMinZ = (v) => (v <= -8.5 ? -hd : v * S);
  const mapMaxZ = (v) => (v >= 8.5 ? hd : v * S);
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
    bridges: [],
    pitZones: [],
    lightEmitters: [],
    mirrors: [],
    sunCrystals: [],
    icePillars: [],
    watchers: [],
    lightBarriers: [],
    windZones: [],
    rotatingLasers: [],
    quicksandZones: [],
    tideGates: [],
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

  // 外壁（圧迫感を減らすため低め・南はさらに低くして見通し確保）
  const wMat = dungeon.wallHex;
  const northWall = makeBox(hw * 2 + 1.2, 1.9, 0.85, wMat);
  northWall.position.set(0, 0.95, -hd - 0.35);
  const westWall = makeBox(0.85, 1.45, hd * 2 + 1.2, wMat);
  westWall.position.set(-hw - 0.35, 0.725, 0);
  const eastWall = makeBox(0.85, 1.45, hd * 2 + 1.2, wMat);
  eastWall.position.set(hw + 0.35, 0.725, 0);
  const southLip = makeBox(hw * 2 + 1.2, 0.28, 0.55, wMat);
  southLip.position.set(0, 0.14, hd + 0.25);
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
    const minX = mapMinX(ch.minX);
    const maxX = mapMaxX(ch.maxX);
    const minZ = mapMinZ(ch.minZ);
    const maxZ = mapMaxZ(ch.maxZ);
    const cw = maxX - minX;
    const cd = maxZ - minZ;
    const color = ch.kind === 'lava' ? 0xea580c : 0x09090b;
    const emit = ch.kind === 'lava' ? 0xc2410c : 0x000000;
    const mesh = makeBox(cw, 0.14, cd, color, { emissive: emit, emissiveIntensity: ch.kind === 'lava' ? 1.1 : 0, castShadow: false });
    mesh.position.set((minX + maxX) * 0.5, -0.02, (minZ + maxZ) * 0.5);
    root.add(mesh);
    ctx.aabbObstacles.push({ kind: 'chasm', minX, maxX, minZ, maxZ, active: true });
  }

  // 光の橋（謎解き連動で出現・通行可能化）
  const bridgeById = new Map();
  for (const br of room.bridges || []) {
    const bMinX = mapMinX(br.minX);
    const bMaxX = mapMaxX(br.maxX);
    const bMinZ = mapMinZ(br.minZ);
    const bMaxZ = mapMaxZ(br.maxZ);
    const bw = bMaxX - bMinX;
    const bd = bMaxZ - bMinZ;
    const unlocked = br.unlockedBy !== 'puzzle' || ctx.puzzleSolved;
    const pillarMat = getMaterial(unlocked ? 0x4ade80 : 0xef4444, {
      emissive: unlocked ? 0x22c55e : 0xb91c1c,
      emissiveIntensity: 1.1,
      unique: true,
    });
    const anchorCorners = [
      [bMinX + 0.35, bMinZ],
      [bMaxX - 0.35, bMinZ],
      [bMinX + 0.35, bMaxZ],
      [bMaxX - 0.35, bMaxZ],
    ];
    for (const [ax, az] of anchorCorners) {
      const pBase = makeBox(0.42, 0.65, 0.42, 0x334155);
      pBase.position.set(ax, 0.325, az);
      const pTop = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.34, 0.34), pillarMat);
      pTop.position.set(ax, 0.82, az);
      root.add(pBase, pTop);
    }

    const deck = new THREE.Group();
    const isSwamp = dungeon.id === 'toxicSwamp';
    const plankColor = isSwamp ? 0x34d399 : 0xfde047;
    const plankEmissive = isSwamp ? 0x059669 : 0xd97706;
    const curbColor = isSwamp ? 0xa7f3d0 : 0xfef9c3;
    const plankCount = Math.max(4, Math.round(bd / 0.9));
    const stepZ = bd / plankCount;
    const plankDepth = Math.max(0.45, stepZ * 0.78);
    const centerX = (bMinX + bMaxX) * 0.5;
    for (let i = 0; i < plankCount; i++) {
      const pz = bMinZ + (i + 0.5) * stepZ;
      const plank = makeBox(bw - 0.16, 0.14, plankDepth, plankColor, {
        emissive: plankEmissive,
        emissiveIntensity: 0.75,
        castShadow: false,
      });
      plank.position.set(centerX, 0.08, pz);
      deck.add(plank);
    }
    const leftCurb = makeBox(0.22, 0.20, bd, curbColor, {
      emissive: plankEmissive,
      emissiveIntensity: 0.55,
      castShadow: false,
    });
    leftCurb.position.set(bMinX + 0.14, 0.12, (bMinZ + bMaxZ) * 0.5);
    const rightCurb = makeBox(0.22, 0.20, bd, curbColor, {
      emissive: plankEmissive,
      emissiveIntensity: 0.55,
      castShadow: false,
    });
    rightCurb.position.set(bMaxX - 0.14, 0.12, (bMinZ + bMaxZ) * 0.5);
    deck.add(leftCurb, rightCurb);
    deck.visible = unlocked;
    root.add(deck);

    const bridgeObj = {
      ...br,
      minX: bMinX,
      maxX: bMaxX,
      minZ: bMinZ,
      maxZ: bMaxZ,
      unlocked,
      deck,
      pillarMat,
      centerAabbs: [],
    };
    ctx.bridges.push(bridgeObj);
    bridgeById.set(br.id, bridgeObj);
  }

  // W3 沼・深い谷ゾーン（pitZones）
  for (const pz of room.pitZones || []) {
    const minX = mapMinX(pz.minX);
    const maxX = mapMaxX(pz.maxX);
    const minZ = mapMinZ(pz.minZ);
    const maxZ = mapMaxZ(pz.maxZ);
    const cw = maxX - minX;
    const cd = maxZ - minZ;
    const isSwamp = dungeon.id === 'toxicSwamp';

    const mesh = makeBox(
      cw,
      0.14,
      cd,
      isSwamp ? 0x1e1130 : 0x090814,
      { emissive: isSwamp ? 0x4c1d95 : 0x1e1b4b, emissiveIntensity: isSwamp ? 0.55 : 0.35, castShadow: false }
    );
    mesh.position.set((minX + maxX) * 0.5, -0.02, (minZ + maxZ) * 0.5);
    root.add(mesh);

    const curbColor = isSwamp ? 0x6b21a8 : 0x312e81;
    const curbEmit = isSwamp ? 0x581c87 : 0x1e1b4b;
    const nCurb = makeBox(cw, 0.12, 0.24, curbColor, { emissive: curbEmit, emissiveIntensity: 0.4, castShadow: false });
    nCurb.position.set((minX + maxX) * 0.5, 0.04, minZ + 0.12);
    const sCurb = makeBox(cw, 0.12, 0.24, curbColor, { emissive: curbEmit, emissiveIntensity: 0.4, castShadow: false });
    sCurb.position.set((minX + maxX) * 0.5, 0.04, maxZ - 0.12);
    root.add(nCurb, sCurb);

    if (isSwamp) {
      const bubbleCount = 8;
      for (let i = 0; i < bubbleCount; i++) {
        const fx = minX + (cw / (bubbleCount + 1)) * (i + 1);
        const fz = (minZ + maxZ) * 0.5 + (((i * 3) % 5) - 2) * (cd * 0.14);
        const isGreen = i % 2 === 0;
        const bubble = makeBox(0.42, 0.08, 0.42, isGreen ? 0x4ade80 : 0xa855f7, {
          emissive: isGreen ? 0x22c55e : 0x7e22ce,
          emissiveIntensity: 0.9,
          castShadow: false,
        });
        bubble.position.set(fx, 0.05, fz);
        root.add(bubble);
      }
    }

    const br = pz.bridgeId ? bridgeById.get(pz.bridgeId) : null;
    if (br) {
      if (br.minX > minX + 0.05) {
        ctx.aabbObstacles.push({ kind: 'chasm', minX, maxX: br.minX, minZ, maxZ, active: true });
      }
      if (maxX > br.maxX + 0.05) {
        ctx.aabbObstacles.push({ kind: 'chasm', minX: br.maxX, maxX, minZ, maxZ, active: true });
      }
      const cMinX = Math.max(minX, br.minX);
      const cMaxX = Math.min(maxX, br.maxX);
      if (cMaxX > cMinX + 0.05) {
        const centerAabb = { kind: 'chasm', minX: cMinX, maxX: cMaxX, minZ, maxZ, active: !br.unlocked };
        ctx.aabbObstacles.push(centerAabb);
        br.centerAabbs.push(centerAabb);
      }
    } else {
      ctx.aabbObstacles.push({ kind: 'chasm', minX, maxX, minZ, maxZ, active: true });
    }
    ctx.pitZones.push({ ...pz, minX, maxX, minZ, maxZ });
  }

  // 固定壁（扉の両脇など）
  for (const sw of room.solidWalls || []) {
    const minX = mapMinX(sw.minX);
    const maxX = mapMaxX(sw.maxX);
    const minZ = mapMinZ(sw.minZ);
    const maxZ = mapMaxZ(sw.maxZ);
    const ww = maxX - minX;
    const wd = maxZ - minZ;
    const mesh = makeBox(ww, 1.9, wd, dungeon.wallHex);
    mesh.position.set((minX + maxX) * 0.5, 0.95, (minZ + maxZ) * 0.5);
    root.add(mesh);
    ctx.aabbObstacles.push({ kind: 'wall', minX, maxX, minZ, maxZ, active: true });
  }

  // 隠れ場所
  for (const h of room.hidingSpots || []) {
    const hx = sx(h.x);
    const hz = sz(h.z);
    const mesh = h.type === 'tallGrass'
      ? buildTallGrassHide()
      : (h.type === 'hollowLog' ? buildHollowLogHide() : buildRockCreviceHide());
    mesh.position.set(hx, 0, hz);
    root.add(mesh);
    ctx.hidingSpots.push({ ...h, x: hx, z: hz, mesh });
  }

  // 太陽タイル
  for (const st of room.sunTiles || []) {
    const stx = sx(st.x);
    const stz = sz(st.z);
    const mesh = buildSunTile();
    mesh.position.set(stx, 0, stz);
    root.add(mesh);
    ctx.sunTiles.push({ ...st, x: stx, z: stz, mesh });
  }

  // 押しブロック＆スイッチ＆やり直し床
  for (const pb of room.pushBlocks || []) {
    const pbx = sx(pb.x);
    const pbz = sz(pb.z);
    const mesh = buildPushBlock();
    mesh.position.set(pbx, 0, pbz);
    root.add(mesh);
    const aabb = { kind: 'pushBlock', minX: pbx - 0.8, maxX: pbx + 0.8, minZ: pbz - 0.8, maxZ: pbz + 0.8, active: true };
    ctx.aabbObstacles.push(aabb);
    ctx.pushBlocks.push({ ...pb, x: pbx, z: pbz, initX: pbx, initZ: pbz, mesh, aabb });
  }
  for (const pp of room.pressurePlates || []) {
    const ppx = sx(pp.x);
    const ppz = sz(pp.z);
    const built = buildPressurePlate(ctx.puzzleSolved);
    built.root.position.set(ppx, 0, ppz);
    root.add(built.root);
    ctx.pressurePlates.push({ ...pp, x: ppx, z: ppz, active: ctx.puzzleSolved, ...built });
  }
  for (const fs of room.floorSwitches || []) {
    const fsx = sx(fs.x);
    const fsz = sz(fs.z);
    const built = buildPressurePlate(ctx.puzzleSolved);
    built.root.position.set(fsx, 0, fsz);
    root.add(built.root);
    ctx.floorSwitches.push({ ...fs, x: fsx, z: fsz, active: ctx.puzzleSolved, timeLeft: 0, ...built });
  }
  if (room.resetPad) {
    const rx = sx(room.resetPad.x);
    const rz = sz(room.resetPad.z);
    const mesh = buildResetPad();
    mesh.position.set(rx, 0, rz);
    root.add(mesh);
    ctx.resetPad = { ...room.resetPad, x: rx, z: rz, mesh, cd: 0 };
  }

  // もろい土壁／鉄岩の壁（突進タックル／真タックルで破壊）
  for (const cw of room.crackedWalls || []) {
    if (prog.brokenWalls.includes(cw.id)) continue;
    const cwx = sx(cw.x);
    const cwz = sz(cw.z);
    const cww = cw.w * S;
    const cwh = Math.min(2.1, cw.h);
    const cwd = cw.d * S;
    const mesh = (cw.requiredSkillLevel || 1) >= 2
      ? buildIronWall(cww, cwh, cwd)
      : buildCrackedWall(cww, cwh, cwd);
    mesh.position.set(cwx, 0, cwz);
    root.add(mesh);
    const aabb = {
      kind: 'crackedWall',
      minX: cwx - cww * 0.5,
      maxX: cwx + cww * 0.5,
      minZ: cwz - cwd * 0.5,
      maxZ: cwz + cwd * 0.5,
      active: true,
    };
    ctx.aabbObstacles.push(aabb);
    ctx.crackedWalls.push({ ...cw, x: cwx, z: cwz, w: cww, h: cwh, d: cwd, broken: false, mesh, aabb });
  }

  // 転がる岩
  for (const rb of room.rollingBoulders || []) {
    const rbx = sx(rb.x);
    const rbz = sz(rb.z);
    const mesh = buildRollingBoulder();
    mesh.position.set(rbx, 0.92, rbz);
    root.add(mesh);
    ctx.rollingBoulders.push({
      ...rb,
      x: rbx,
      z: rbz,
      minX: sx(rb.minX),
      maxX: sx(rb.maxX),
      curX: rbx,
      curZ: rbz,
      dir: rb.dirX || 1,
      mesh,
      knockedCd: 0,
    });
  }

  // 光る苔スイッチ（順番は非表示・試行錯誤型：間違いで赤く発光）
  for (const ms of room.mossSwitches || []) {
    const msx = sx(ms.x);
    const msz = sz(ms.z);
    const built = buildMossSwitch(ms.order);
    built.root.position.set(msx, 0, msz);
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
      x: msx,
      z: msz,
      lit: ctx.puzzleSolved,
      failFlashTimer: 0,
      wasInside: false,
      ...built,
    });
  }

  // フック柱＆遠隔レバー（Lv.2金フック柱対応）
  for (const gp of room.grapplePosts || []) {
    const gpx = sx(gp.x);
    const gpz = sz(gp.z);
    const mesh = buildGrapplePost(gp.requiresLv3 ? 3 : (gp.requiresLv2 ? 2 : 1));
    mesh.position.set(gpx, 0, gpz);
    root.add(mesh);
    ctx.grapplePosts.push({
      ...gp,
      x: gpx,
      z: gpz,
      landX: gp.landX !== undefined ? gpx + (gp.landX - gp.x) : undefined,
      landZ: gp.landZ !== undefined ? gpz + (gp.landZ - gp.z) : undefined,
      mesh,
    });
  }
  for (const lv of room.remoteLevers || []) {
    const lvx = sx(lv.x);
    const lvz = sz(lv.z);
    const flipped = prog.flippedLevers.includes(lv.id);
    const built = buildRemoteLever();
    built.root.position.set(lvx, 0, lvz);
    if (flipped) {
      built.pivot.rotation.z = -0.45;
      built.knobMat.color.setHex(0x4ade80);
      built.knobMat.emissive.setHex(0x22c55e);
    }
    root.add(built.root);
    ctx.remoteLevers.push({ ...lv, x: lvx, z: lvz, flipped, ...built });
  }

  // 光源・鏡・水晶（通常／呪い）・氷柱（通常／大氷壁）
  for (const em of room.lightEmitters || []) {
    const emx = sx(em.x);
    const emz = sz(em.z);
    const mesh = buildLightEmitter();
    mesh.position.set(emx, 0, emz);
    root.add(mesh);
    ctx.obstacles.push({ x: emx, z: emz, radius: 0.72 });
    ctx.lightEmitters.push({ ...em, x: emx, z: emz, mesh });
  }
  for (const mr of room.mirrors || []) {
    const mrx = sx(mr.x);
    const mrz = sz(mr.z);
    const built = buildMirror();
    built.root.position.set(mrx, 0, mrz);
    built.stand.rotation.y = mirrorRotationY(mr.dir);
    if (mr.shell) {
      // 鏡貝リフレクター: 鏡の両脇に貝殻の装飾
      for (const sideSign of [-1, 1]) {
        const shellHalf = makeBox(0.55, 1.15, 0.28, 0xfda4af, { emissive: 0xbe123c, emissiveIntensity: 0.3 });
        shellHalf.position.set(mrx + sideSign * 0.72, 0.85, mrz);
        shellHalf.rotation.z = sideSign * -0.28;
        root.add(shellHalf);
        const shellTip = makeBox(0.34, 0.5, 0.24, 0xfff1f2);
        shellTip.position.set(mrx + sideSign * 0.92, 1.55, mrz);
        shellTip.rotation.z = sideSign * -0.5;
        root.add(shellTip);
      }
    }
    root.add(built.root);
    ctx.obstacles.push({ x: mrx, z: mrz, radius: 0.75 });
    ctx.mirrors.push({ ...mr, x: mrx, z: mrz, ...built });
  }
  for (const cr of room.sunCrystals || []) {
    const crx = sx(cr.x);
    const crz = sz(cr.z);
    const built = cr.cursed ? buildCursedCrystal() : buildSunCrystal();
    built.root.position.set(crx, 0, crz);
    if (ctx.puzzleSolved) {
      built.mat.color.setHex(0xfde047);
      built.mat.emissive.setHex(0xfacc15);
    }
    root.add(built.root);
    ctx.obstacles.push({ x: crx, z: crz, radius: 0.72 });
    ctx.sunCrystals.push({ ...cr, x: crx, z: crz, lit: ctx.puzzleSolved, ...built });
  }
  for (const ice of room.icePillars || []) {
    if (prog.meltedIce.includes(ice.id)) continue;
    const icex = sx(ice.x);
    const icez = sz(ice.z);
    const icew = ice.w * S;
    const iced = ice.d * S;
    const mesh = (ice.requiredSkillLevel || 1) >= 2
      ? buildBigIceWall(icew, iced)
      : buildIcePillar(icew, iced);
    mesh.position.set(icex, 0, icez);
    root.add(mesh);
    const aabb = {
      kind: 'icePillar',
      minX: icex - icew * 0.5,
      maxX: icex + icew * 0.5,
      minZ: icez - iced * 0.5,
      maxZ: icez + iced * 0.5,
      active: true,
    };
    ctx.aabbObstacles.push(aabb);
    ctx.icePillars.push({ ...ice, x: icex, z: icez, w: icew, d: iced, melted: false, mesh, aabb });
  }

  // 見張りカメラ（ステルス回避 or 脱皮ステルス）
  for (const w of room.watchers || []) {
    const wx = sx(w.x);
    const wz = sz(w.z);
    const wrange = w.range * Math.min(1.25, S);
    const built = buildWatcher(wrange, w.angle);
    built.root.position.set(wx, 0, wz);
    built.head.rotation.y = w.baseYaw;
    root.add(built.root);
    ctx.obstacles.push({ x: wx, z: wz, radius: 0.5 });
    ctx.watchers.push({ ...w, x: wx, z: wz, range: wrange, currentYaw: w.baseYaw, ...built });
  }

  // 光の柵／強化レーザー柵（脱皮ステルス／真脱皮ですり抜け）
  for (const lb of room.lightBarriers || []) {
    const lbx = sx(lb.x);
    const lbz = sz(lb.z);
    const lbw = lb.w >= 20 ? hw * 2 : lb.w * S;
    const lbd = lb.d;
    const mesh = buildLightBarrier(lbw, lbd);
    mesh.position.set(lbx, 0, lbz);
    root.add(mesh);
    const aabb = {
      kind: 'lightBarrier',
      requiredSkillLevel: lb.requiredSkillLevel || 1,
      minX: lbx - lbw * 0.5,
      maxX: lbx + lbw * 0.5,
      minZ: lbz - lbd * 0.5,
      maxZ: lbz + lbd * 0.5,
      active: true,
    };
    ctx.aabbObstacles.push(aabb);
    ctx.lightBarriers.push({ ...lb, x: lbx, z: lbz, w: lbw, d: lbd, mesh, aabb });
  }

  // 突風ゾーン（真・脱皮ステルスで無効）
  for (const wz of room.windZones || []) {
    const minX = mapMinX(wz.minX);
    const maxX = mapMaxX(wz.maxX);
    const minZ = mapMinZ(wz.minZ);
    const maxZ = mapMaxZ(wz.maxZ);
    const ww = maxX - minX;
    const wd = maxZ - minZ;
    const mesh = buildWindZone(ww, wd, wz.forceX || 0, wz.forceZ || 0);
    mesh.position.set((minX + maxX) * 0.5, 0, (minZ + maxZ) * 0.5);
    root.add(mesh);
    ctx.windZones.push({ ...wz, minX, maxX, minZ, maxZ, mesh });
  }

  // 回転レーザー（真・脱皮ステルスで無効）
  for (const rl of room.rotatingLasers || []) {
    const rlx = sx(rl.x);
    const rlz = sz(rl.z);
    const rlen = rl.length * S;
    const built = buildRotatingLaser(rlen);
    built.root.position.set(rlx, 0, rlz);
    built.pivot.rotation.y = rl.startAngle || 0;
    root.add(built.root);
    ctx.obstacles.push({ x: rlx, z: rlz, radius: 0.65 });
    ctx.rotatingLasers.push({ ...rl, x: rlx, z: rlz, length: rlen, angle: rl.startAngle || 0, ...built });
  }

  // 流砂ゾーン（W4: 足を取られて遅くなる。ダメージなし・脱出可能）
  for (const qs of room.quicksandZones || []) {
    const qsx = sx(qs.x);
    const qsz = sz(qs.z);
    const qsr = qs.radius * S;
    const disc = new THREE.Mesh(
      new THREE.CylinderGeometry(qsr, qsr * 0.92, 0.16, 24),
      getMaterial(0xd97706, { emissive: 0x92400e, emissiveIntensity: 0.35, unique: true })
    );
    disc.position.set(qsx, 0.02, qsz);
    disc.receiveShadow = true;
    root.add(disc);
    for (let i = 0; i < 3; i++) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(qsr * (0.35 + i * 0.24), 0.07, 6, 28),
        getMaterial(0xfbbf24, { emissive: 0xb45309, emissiveIntensity: 0.55, unique: true })
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.set(qsx, 0.12, qsz);
      root.add(ring);
    }
    ctx.quicksandZones.push({ ...qs, x: qsx, z: qsz, radius: qsr, mesh: disc });
  }

  // 潮汐水門（W4: opensAt の潮の間だけ開く。周期12秒で必ず開くため進行不能にならない）
  for (const tg of room.tideGates || []) {
    const tgx = sx(tg.x);
    const tgz = sz(tg.z);
    const tgw = tg.w >= 20 ? hw * 2 : tg.w * S;
    const tgd = tg.d * S;
    const gateMesh = makeBox(tgw, 2.1, tgd, 0x06b6d4, {
      emissive: 0x0891b2, emissiveIntensity: 0.85, opacity: 0.62, unique: true,
    });
    gateMesh.position.set(tgx, 1.05, tgz);
    root.add(gateMesh);
    for (const sideSign of [-1, 1]) {
      const post = makeBox(0.55, 2.6, 0.55, 0x9f1239);
      post.position.set(tgx + sideSign * (tgw * 0.5 - 0.3), 1.3, tgz);
      root.add(post);
      const orb = makeBox(0.42, 0.42, 0.42, tg.opensAt === 'high' ? 0x38bdf8 : 0xfde68a, {
        emissive: tg.opensAt === 'high' ? 0x0284c7 : 0xd97706, emissiveIntensity: 1.1, unique: true,
      });
      orb.position.set(tgx + sideSign * (tgw * 0.5 - 0.3), 2.85, tgz);
      root.add(orb);
    }
    const aabb = {
      kind: 'tideGate',
      minX: tgx - tgw * 0.5,
      maxX: tgx + tgw * 0.5,
      minZ: tgz - tgd * 0.5,
      maxZ: tgz + tgd * 0.5,
      active: true,
    };
    ctx.aabbObstacles.push(aabb);
    ctx.tideGates.push({ ...tg, x: tgx, z: tgz, w: tgw, d: tgd, mesh: gateMesh, aabb, open: false });
  }
  updateTideGates(game, ctx);

  // スペシャル技の祭壇（Lv.1習得 / Lv.2真覚醒）
  if (room.skillAltar) {
    const reqLv = room.skillAltar.level || 1;
    const curLv = game.getSkillLevel ? game.getSkillLevel(room.skillAltar.skillId) : (game.state.unlockedSkills.includes(room.skillAltar.skillId) ? 1 : 0);
    if (curLv < reqLv) {
      const ax = sx(room.skillAltar.x);
      const az = sz(room.skillAltar.z);
      const sk = SPECIAL_SKILLS[room.skillAltar.skillId];
      const colHex = parseInt(sk.color.replace('#', ''), 16);
      const mesh = buildSkillAltar(colHex, reqLv >= 2);
      mesh.position.set(ax, 0, az);
      root.add(mesh);
      ctx.skillAltar = { ...room.skillAltar, x: ax, z: az, level: reqLv, mesh, claimed: false, orb: mesh.getObjectByName('altarOrb') };
    }
  }

  // セーブの祠
  if (room.saveShrine) {
    const s = room.saveShrine;
    const shx = sx(s.x);
    const shz = sz(s.z);
    const mesh = buildSaveShrine();
    mesh.position.set(shx, 0, shz);
    root.add(mesh);
    ctx.obstacles.push({ x: shx, z: shz, radius: 0.92 });
    ctx.saveShrines.push({ ...s, x: shx, z: shz, radius: 2.2, mesh, crystal: mesh.getObjectByName('shrineCrystal') });
  }

  // 外への出口ポータル（Entrance or ボス撃破済み部屋）
  if (room.exitPortal || (room.bosses && prog.bossDefeated)) {
    const rawPos = room.exitPortal || { x: 0, z: 4.5 };
    const pos = { x: sx(rawPos.x), z: sz(rawPos.z) };
    const mesh = buildExitPortal(0x38bdf8);
    mesh.position.set(pos.x, 0, pos.z);
    root.add(mesh);
    ctx.exitPortal = { x: pos.x, z: pos.z, radius: room.exitPortal ? 1.45 : 2.0, mesh };
  }

  // ヒント看板
  for (const hs of room.hintSigns || []) {
    const mesh = buildHintSign(hs.text);
    mesh.position.set(sx(hs.x), 0, sz(hs.z));
    root.add(mesh);
  }

  // 通常敵・中ボス・ボスをスポーン
  for (const en of room.enemies || []) {
    game.spawnCreature(en.kind, sx(en.x), sz(en.z), 0);
  }
  if (room.midBosses && !prog.midBossDefeated) {
    for (const mb of room.midBosses) {
      game.spawnCreature(mb.kind, sx(mb.x), sz(mb.z), 0, mb);
    }
  }
  if (room.bosses && !prog.bossDefeated) {
    for (const bs of room.bosses) {
      game.spawnCreature(bs.kind, sx(bs.x), sz(bs.z), 0, bs);
    }
  }

  // ④ 異界ループ（loopLevel >= 1）: 既存ギミック＆他ワールド敵を安全に混在注入（ボス・祠・祭壇・入口部屋は除外）
  const loopLv = Math.max(0, Math.floor(game.state?.loopLevel || 0));
  const isSpecialSafeRoom = !!(room.bosses || room.midBosses || room.saveShrine || room.exitPortal || room.skillAltar);
  if (loopLv >= 1 && !isSpecialSafeRoom) {
    const hashStr = `${dungeonId}:${roomIndex}:${loopLv}`;
    let seed = 0;
    for (let i = 0; i < hashStr.length; i++) seed = (seed * 31 + hashStr.charCodeAt(i)) >>> 0;
    const pickCount = Math.min(2, loopLv);
    const pool = ['laser', 'watcher', 'wind', 'lightning'];
    const chosen = [];
    for (let i = 0; i < pickCount; i++) {
      const idx = (seed + i * 3) % pool.length;
      const gName = pool[idx];
      if (!chosen.includes(gName)) chosen.push(gName);
    }
    const sideSign = seed % 2 === 0 ? 1 : -1;
    for (const gName of chosen) {
      if (gName === 'laser' && ctx.rotatingLasers.length === 0) {
        const rlx = sx(sideSign * 5.6);
        const rlz = sz(0.6);
        const rlen = 3.8 * S;
        const built = buildRotatingLaser(rlen);
        built.root.position.set(rlx, 0, rlz);
        built.pivot.rotation.y = sideSign > 0 ? Math.PI * 0.5 : 0;
        root.add(built.root);
        ctx.obstacles.push({ x: rlx, z: rlz, radius: 0.65 });
        ctx.rotatingLasers.push({
          x: rlx,
          z: rlz,
          length: rlen,
          speed: (1.05 + Math.min(0.8, loopLv * 0.12)) * sideSign,
          damage: 65,
          angle: sideSign > 0 ? Math.PI * 0.5 : 0,
          ...built,
        });
      } else if (gName === 'watcher' && ctx.watchers.length === 0) {
        const wx = sx(-sideSign * 6.8);
        const wz = sz(-3.8);
        const wrange = 6.2 * Math.min(1.2, S);
        const baseYaw = -sideSign * 0.65;
        const built = buildWatcher(wrange, 0.62);
        built.root.position.set(wx, 0, wz);
        built.head.rotation.y = baseYaw;
        root.add(built.root);
        ctx.obstacles.push({ x: wx, z: wz, radius: 0.5 });
        ctx.watchers.push({
          x: wx,
          z: wz,
          range: wrange,
          angle: 0.62,
          baseYaw,
          sweepAmp: 0.55,
          sweepSpeed: 1.35 + Math.min(0.6, loopLv * 0.1),
          currentYaw: baseYaw,
          ...built,
        });
      } else if (gName === 'wind' && ctx.windZones.length === 0) {
        const minX = mapMinX(sideSign > 0 ? 2.5 : -9.0);
        const maxX = mapMaxX(sideSign > 0 ? 9.0 : -2.5);
        const minZ = mapMinZ(-2.2);
        const maxZ = mapMaxZ(1.4);
        const fx = -sideSign * (6.8 + Math.min(3.5, loopLv * 0.6));
        const mesh = buildWindZone(maxX - minX, maxZ - minZ, fx, 0);
        mesh.position.set((minX + maxX) * 0.5, 0, (minZ + maxZ) * 0.5);
        root.add(mesh);
        ctx.windZones.push({ minX, maxX, minZ, maxZ, forceX: fx, forceZ: 0, requiresLv2Stealth: true, mesh });
      } else if (gName === 'lightning' && !ctx.room.roomLightning && !ctx.roomLightning) {
        ctx.roomLightning = {
          interval: Math.max(2.6, 5.2 - loopLv * 0.4),
          radius: 2.1,
          damage: 70,
        };
        ctx.lightningTimer = ctx.roomLightning.interval * 0.7;
      }
    }

    // ①＋② 周回時の追加雑魚（他ワールド敵を最大2体まで混在）
    const extraKinds = ['nightSpider', 'nightMoth', 'swampToad', 'bambooMantis', 'viperScout', 'hornetScout'];
    const extraCount = Math.min(2, loopLv);
    for (let i = 0; i < extraCount; i++) {
      const ek = extraKinds[(seed + i * 2) % extraKinds.length];
      const ex = sx((i % 2 === 0 ? -1 : 1) * 5.2);
      const ez = sz(-4.0 + i * 1.4);
      game.spawnCreature(ek, ex, ez, 0);
    }
  }

  // 初期光線トレース・既存セーブ解錠復旧・橋＆扉反映
  recomputeLightBeams(game, ctx);
  checkRoomPuzzle(game, ctx, { silent: true, skipSave: true });
  updateBridgeStates(ctx);
  updateDoorVisuals(game, ctx);

  return ctx;
}

function updateBridgeStates(ctx) {
  for (const br of ctx.bridges || []) {
    const unlocked = br.unlockedBy !== 'puzzle' || ctx.puzzleSolved;
    br.unlocked = unlocked;
    if (br.deck) br.deck.visible = unlocked;
    if (br.pillarMat) {
      br.pillarMat.color.setHex(unlocked ? 0x4ade80 : 0xef4444);
      br.pillarMat.emissive.setHex(unlocked ? 0x22c55e : 0xb91c1c);
    }
    for (const aabb of br.centerAabbs || []) {
      aabb.active = !unlocked;
    }
  }
}

function isDoorLocked(game, ctx, def) {
  if (!def.lockedBy) return false;
  const prog = game.state.dungeonProgress[ctx.dungeon.id];
  if (def.lockedBy === 'puzzle') return !ctx.puzzleSolved;
  if (def.lockedBy === 'midboss') return !prog.midBossDefeated;
  if (def.lockedBy === 'boss') return !prog.bossDefeated && game.creatures.some((c) => c.spec.isBoss);
  if (def.lockedBy === 'fullMoon') return game.state?.moonPhase === 'new';
  if (def.lockedBy === 'newMoon') return game.state?.moonPhase !== 'new';
  if (def.lockedBy === 'lowTide') return game.state?.tidePhase !== 'low';
  if (def.lockedBy === 'highTide') return game.state?.tidePhase !== 'high';
  return false;
}

function updateTideGates(game, ctx) {
  const tide = game.state?.tidePhase || 'low';
  for (const tg of ctx.tideGates || []) {
    const open = tide === tg.opensAt;
    tg.open = open;
    tg.aabb.active = !open;
    if (tg.mesh) {
      tg.mesh.visible = !open;
    }
    // 閉じる瞬間に水門の中にいたら近い側へ押し出す（挟まれ防止）
    if (!open && game.playerPos
      && game.playerPos.x > tg.aabb.minX && game.playerPos.x < tg.aabb.maxX
      && game.playerPos.z > tg.aabb.minZ - 0.65 && game.playerPos.z < tg.aabb.maxZ + 0.65) {
      const midZ = (tg.aabb.minZ + tg.aabb.maxZ) * 0.5;
      game.playerPos.z = game.playerPos.z >= midZ ? tg.aabb.maxZ + 0.75 : tg.aabb.minZ - 0.75;
    }
  }
}

function updateDoorVisuals(game, ctx) {
  for (const door of Object.values(ctx.doors)) {
    const locked = isDoorLocked(game, ctx, door);
    door.locked = locked;
    door.gate.visible = locked;
    if (door.lockedBy === 'lowTide' || door.lockedBy === 'highTide') {
      door.gateMat.color.setHex(locked ? 0x0891b2 : 0x67e8f9);
      door.gateMat.emissive.setHex(locked ? 0x155e75 : 0x22d3ee);
    } else if (door.lockedBy === 'fullMoon' || door.lockedBy === 'newMoon') {
      door.gateMat.color.setHex(locked ? 0x6366f1 : 0xe0e7ff);
      door.gateMat.emissive.setHex(locked ? 0x3730a3 : 0xa5b4fc);
    } else {
      door.gateMat.color.setHex(locked ? 0xef4444 : 0x4ade80);
      door.gateMat.emissive.setHex(locked ? 0x991b1b : 0x16a34a);
    }
    door.gateMat.opacity = locked ? 0.82 : 0.2;
  }
}

export function onBossDefeated(game) {
  const ctx = game.dungeonCtx;
  if (!ctx) return;
  if (!ctx.exitPortal) {
    const pz = 2.5 * (GAME_CONFIG.dungeonRoomScale || 1);
    const mesh = buildExitPortal(0xfacc15);
    mesh.position.set(0, 0, pz);
    ctx.root.add(mesh);
    ctx.exitPortal = { x: 0, z: pz, radius: 2.0, mesh };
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
  game.state.potionCharge = Math.min(game.state.potionMaxCharge, game.state.potionCharge + 1);
  const wasSolved = ctx.puzzleSolved;
  checkRoomPuzzle(game, ctx);
  if (!wasSolved && ctx.puzzleSolved) {
    game.emitFloatingText('⚙️ レバー作動！道が開いた！', lever.x, 2.2, lever.z, '#4ade80', true);
  } else {
    soundEngine.play('puzzleSolve');
    game.emitFloatingText('⚙️ レバー作動！報酬ポーション+1', lever.x, 2.2, lever.z, '#4ade80', true);
    game.saveAuto();
  }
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
          game.callbacks.onBanner(cw.requiredHint || (reqLv >= 3 ? '💥 毒晶の壁！『極・突進タックル(Lv.3)』が必要！' : '💥 鉄岩が硬い！『真・突進タックル(Lv.2)』が必要！'));
          game.emitFloatingText(reqLv >= 3 ? '硬い！極タックル(Lv.3)が必要' : '硬い！真タックルが必要', cw.x, 2.2, cw.z, '#fde047', false);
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
      game.spawnVoxelBurst(cw.x, cw.z, reqLv >= 3 ? 0xc084fc : (reqLv >= 2 ? 0xfacc15 : 0xb45309), 18);
      game.emitFloatingText(reqLv >= 3 ? '💥 毒晶の壁を粉砕！' : (reqLv >= 2 ? '💥 鉄岩を粉砕！' : '💥 土壁を破壊！'), cw.x, 2.2, cw.z, '#fb923c', true);
      if (cw.bonusBug) {
        game.spawnCreature(cw.bonusBug, cw.x, cw.z, 0);
      }
      game.saveAuto();
    }
  }

  for (const rb of ctx.rollingBoulders) {
    if (Math.hypot(game.playerPos.x - rb.curX, game.playerPos.z - rb.curZ) < 2.2 && rb.knockedCd <= 0) {
      rb.dir = game.tackleDir && Math.abs(game.tackleDir.x) > 0.2 ? Math.sign(game.tackleDir.x) : -rb.dir;
      rb.knockedCd = 0.7;
      rb.launchedTimer = 3.2;
      soundEngine.play('shatter');
      game.spawnVoxelBurst(rb.curX, rb.curZ, 0xfacc15, 10);
      game.emitFloatingText('💥 岩をぶっ飛ばした！', rb.curX, 2.0, rb.curZ, '#facc15', true);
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
          game.callbacks.onBanner(reqLv >= 3 ? '☀️ 月影水晶だ！『極・太陽ビーム(Lv.3)』が必要！' : '☀️ 呪い水晶だ！『真・太陽ビーム(Lv.2)』でしか浄化できない！');
        }
        continue;
      }
      cr.lit = true;
      cr.mat.color.setHex(0xfde047);
      cr.mat.emissive.setHex(0xfacc15);
      soundEngine.play('switchPress');
      game.emitFloatingText(cr.litBySunBask ? '✨ ほたる灯籠が灯った！' : (cr.cursed ? '☀️ 呪い水晶を浄化！' : '☀️ 水晶が光った！'), cr.x, 2.2, cr.z, '#fde047', true);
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
          game.callbacks.onBanner(ice.requiredHint || (reqLv >= 3 ? '❄️ 闇氷壁だ！『☀️ 極・太陽ビーム(Lv.3)』が必要！' : '❄️ 大氷壁だ！『☀️ 真・太陽ビーム(Lv.2)』が必要！'));
        }
        continue;
      }
      ice.melted = true;
      ice.aabb.active = false;
      ctx.root.remove(ice.mesh);
      disposeObject(ice.mesh);
      if (!prog.meltedIce.includes(ice.id)) prog.meltedIce.push(ice.id);
      soundEngine.play('splash');
      game.spawnVoxelBurst(ice.x, ice.z, reqLv >= 3 ? 0xa5b4fc : (reqLv >= 2 ? 0x38bdf8 : 0x7dd3fc), 18);
      game.emitFloatingText(reqLv >= 3 ? '☀️ 闇氷壁を焼き切った！' : (reqLv >= 2 ? '☀️ 大氷壁を砕いた！' : '☀️ 氷が溶けた！'), ice.x, 2.2, ice.z, '#7dd3fc', true);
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
    let bestT = 40;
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

function checkRoomPuzzle(game, ctx, opts = {}) {
  if (ctx.puzzleSolved) {
    updateBridgeStates(ctx);
    updateDoorVisuals(game, ctx);
    return;
  }
  const hasPuzzleTarget = Object.values(ctx.doors || {}).some((d) => d.lockedBy === 'puzzle')
    || (ctx.bridges || []).some((b) => b.unlockedBy === 'puzzle');
  const hasPlates = ctx.pressurePlates.length > 0;
  const hasSwitches = ctx.floorSwitches.length > 0;
  const hasMoss = ctx.mossSwitches.length > 0;
  const hasCrystals = ctx.sunCrystals.length > 0;
  const hasLevers = hasPuzzleTarget && ctx.remoteLevers.length > 0;

  const platesOk = !hasPlates || ctx.pressurePlates.every((p) => p.active);
  const switchesOk = !hasSwitches || ctx.floorSwitches.every((s) => s.active);
  const mossOk = !hasMoss || ctx.mossSwitches.every((m) => m.lit);
  const crystalsOk = !hasCrystals || ctx.sunCrystals.every((c) => c.lit);
  const leversOk = !hasLevers || ctx.remoteLevers.every((l) => l.flipped);

  if ((hasPlates || hasSwitches || hasMoss || hasCrystals || hasLevers) && platesOk && switchesOk && mossOk && crystalsOk && leversOk) {
    ctx.puzzleSolved = true;
    const prog = game.state.dungeonProgress[ctx.dungeon.id];
    if (!prog.solvedRooms.includes(ctx.room.index)) {
      prog.solvedRooms.push(ctx.room.index);
    }
    updateBridgeStates(ctx);
    updateDoorVisuals(game, ctx);
    if (!opts.silent) {
      soundEngine.play('puzzleSolve');
      const hasBridge = (ctx.bridges || []).some((b) => b.unlockedBy === 'puzzle');
      game.callbacks.onBanner(hasBridge ? '🔓 謎が解けた！光の橋が掛かり扉が開いたぞ！' : '🔓 謎が解けた！扉が開いたぞ！');
    }
    if (!opts.skipSave) {
      game.saveAuto();
    }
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

  // 4) 転がる岩（タックルでぶっ飛ばすとボスに直撃して甲殻粉砕＆大ダウン！）
  for (const rb of ctx.rollingBoulders) {
    rb.knockedCd = Math.max(0, rb.knockedCd - dt);
    rb.launchedTimer = Math.max(0, (rb.launchedTimer || 0) - dt);
    const spd = rb.speed * (rb.launchedTimer > 0 ? 1.85 : 1.0);
    rb.curX += rb.dir * spd * dt;
    if (rb.curX > rb.maxX) { rb.curX = rb.maxX; rb.dir = -1; rb.launchedTimer = 0; }
    if (rb.curX < rb.minX) { rb.curX = rb.minX; rb.dir = 1; rb.launchedTimer = 0; }
    rb.mesh.position.x = rb.curX;
    rb.mesh.rotation.z -= rb.dir * spd * dt * 0.9;

    if (rb.launchedTimer > 0) {
      for (let i = game.creatures.length - 1; i >= 0; i--) {
        const c = game.creatures[i];
        if (!c.spec.isBoss || c.airborne || c.burrowed) continue;
        if (Math.hypot(c.x - rb.curX, c.z - rb.curZ) < c.spec.radius + 1.35) {
          rb.launchedTimer = 0;
          rb.dir = -rb.dir;
          c.armorActive = false;
          c.gimmickShield = false;
          c.stunTimer = Math.max(c.stunTimer, 6.0);
          c.bossTimer = 0;
          soundEngine.play('shatter');
          game.cameraShake = Math.max(game.cameraShake, 0.5);
          game.spawnSlashEffect(4.6, 0xfacc15, c.x, c.z);
          game.spawnVoxelBurst(c.x, c.z, 0xf97316, 16);
          game.emitFloatingText('💥 岩が直撃！甲殻粉砕＆大ダウン！', c.x, 3.2, c.z, '#fde047', true);
          const res = game.applyDamageToCreature(c, Math.max(140, game.effectiveAttack * 2.4), 10, { isTackle: true, tackleLv: 2, ignoreBackstab: true });
          if (res.defeated) {
            game.creatures.splice(i, 1);
            game.handleCreatureDefeated(c);
          }
          break;
        }
      }
    }

    if (ctx.boulderCd <= 0 && rb.launchedTimer <= 0 && game.timers.tackleActive <= 0 && Math.hypot(game.playerPos.x - rb.curX, game.playerPos.z - rb.curZ) < 1.38) {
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

  // 4.7) 部屋内の落雷ギミック（雷光の神殿＋異界ループ注入）
  const rLightning = ctx.roomLightning || ctx.room.roomLightning;
  if (rLightning && !ctx.puzzleSolved && !(ctx.room.bosses && game.state.dungeonProgress[ctx.dungeon.id].bossDefeated)) {
    ctx.lightningTimer -= dt;
    if (ctx.lightningTimer <= 0) {
      ctx.lightningTimer = rLightning.interval || 4.8;
      const limX = GAME_CONFIG.dungeonRoomHalfW - 2.0;
      const limZ = GAME_CONFIG.dungeonRoomHalfD - 2.0;
      const lx = Math.max(-limX, Math.min(limX, game.playerPos.x + (Math.random() * 2 - 1) * 1.4));
      const lz = Math.max(-limZ, Math.min(limZ, game.playerPos.z + (Math.random() * 2 - 1) * 1.4));
      game.spawnHazard(lx, lz, rLightning.radius || 2.2, 1.05, (rLightning.damage || 95) * game.currentDifficulty.enemyAtkMult, 0xfacc15);
      soundEngine.play('thunder');
    }
  }

  // 4.8) 潮汐水門の開閉（潮の満ち引きに連動・12秒周期で必ず開く）
  if (ctx.tideGates.length > 0) {
    updateTideGates(game, ctx);
    for (const tg of ctx.tideGates) {
      if (!tg.open && ctx.hintCd <= 0
        && Math.abs(game.playerPos.x - tg.x) < tg.w * 0.5
        && Math.abs(game.playerPos.z - tg.z) < 2.0) {
        ctx.hintCd = 3.0;
        soundEngine.play('splash');
        game.callbacks.onBanner(tg.opensAt === 'high'
          ? '🌊 潮汐水門は閉じている…『満ち潮』になると開くぞ！'
          : '🏖️ 潮汐水門は閉じている…『引き潮』になると開くぞ！');
      }
    }
  }

  // 4.9) 流砂ゾーン（足を取られて遅くなる。かいひ・タックル・フックで脱出可能）
  for (const qs of ctx.quicksandZones) {
    const dx = game.playerPos.x - qs.x;
    const dz = game.playerPos.z - qs.z;
    const dist = Math.hypot(dx, dz);
    if (dist < qs.radius && !game.grappleState && game.timers.tackleActive <= 0) {
      const inputLen = Math.hypot(game.moveInput.x, game.moveInput.z);
      let dragX = 0;
      let dragZ = 0;
      if (inputLen > 0.15) {
        // 移動入力と逆向きに引いて実質速度を落とす
        dragX = -(game.moveInput.x / inputLen) * 2.6 * dt;
        dragZ = -(game.moveInput.z / inputLen) * 2.6 * dt;
      } else if (dist > 0.4) {
        // 立ち止まると中心へじわじわ沈む
        dragX = -(dx / dist) * 0.85 * dt;
        dragZ = -(dz / dist) * 0.85 * dt;
      }
      if (dragX !== 0 || dragZ !== 0) {
        const moved = game.resolveMovement(game.playerPos.x, game.playerPos.z, dragX, dragZ, 0.65);
        game.playerPos.x = moved.x;
        game.playerPos.z = moved.z;
      }
      if (Math.random() < 0.3) {
        game.spawnVoxelBurst(game.playerPos.x, game.playerPos.z, 0xfbbf24, 1);
      }
      if (ctx.hintCd <= 0) {
        ctx.hintCd = 3.2;
        game.callbacks.onBanner('🏜️ 流砂だ！足を取られる…かいひやタックルで抜け出せ！');
      }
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

  // 5.5) ほたる灯籠（☀️ひなた / 極・太陽ビーム残光で周囲の灯籠を自動点灯）
  if (game.state.isSunBasking || (game.timers?.lingeringLight || 0) > 0) {
    for (const cr of ctx.sunCrystals) {
      if (!cr.lit && cr.litBySunBask && Math.hypot(game.playerPos.x - cr.x, game.playerPos.z - cr.z) <= 4.6) {
        cr.lit = true;
        cr.mat.color.setHex(0xfde047);
        cr.mat.emissive.setHex(0xfacc15);
        soundEngine.play('switchPress');
        game.spawnVoxelBurst(cr.x, cr.z, 0xbef264, 10);
        game.emitFloatingText('✨ ほたる灯籠が灯った！', cr.x, 2.2, cr.z, '#bef264', true);
        checkRoomPuzzle(game, ctx);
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

  // 7.5) 月位相で開閉する扉（満月扉・新月扉）のリアルタイム更新
  const curMoon = game.state?.moonPhase || 'full';
  if (ctx._lastMoonPhase !== curMoon) {
    ctx._lastMoonPhase = curMoon;
    updateDoorVisuals(game, ctx);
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
              : (door.lockedBy === 'boss' ? '🔒 ボスをたおそう！'
                : (door.lockedBy === 'lowTide' ? '🏖️ 引き潮になると開く扉だ！'
                  : (door.lockedBy === 'highTide' ? '🌊 満ち潮になると開く扉だ！' : '🔒 この部屋の謎を解くと開くぞ！')));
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
