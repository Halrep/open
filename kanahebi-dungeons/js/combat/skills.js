// 4つのスペシャル技（突進タックル・舌フック・太陽ビーム・脱皮ステルス）の実装
import { GAME_CONFIG, SPECIAL_SKILLS } from '../config.js';
import { soundEngine } from '../sound.js';
import { buildMoltHusk, disposeObject } from '../voxels.js';

export function triggerSpecialSkill(game) {
  const skillId = game.state.activeSkill;
  if (!skillId || !SPECIAL_SKILLS[skillId] || game.timers.specialCd > 0 || game.grappleState) return;
  const spec = SPECIAL_SKILLS[skillId];
  const cf = game.cooldownFactor;

  if (skillId === 'tackle') {
    activateTackle(game, spec, cf);
  } else if (skillId === 'tongueHook') {
    activateTongueHook(game, spec, cf);
  } else if (skillId === 'sunBeam') {
    activateSunBeam(game, spec, cf);
  } else if (skillId === 'moltStealth') {
    activateMoltStealth(game, spec, cf);
  }
}

function activateTackle(game, spec, cf) {
  if (game.state.isMoltStealth) game.endMoltStealth();
  game.timers.hiddenBreak = GAME_CONFIG.hiddenBreakDuration;
  game.timers.specialCd = spec.cooldown * cf;
  game.timers.tackleActive = GAME_CONFIG.tackleDuration;
  game.timers.invuln = Math.max(game.timers.invuln, 0.30);
  game.tackleHitSet = new Set();

  const len = Math.hypot(game.moveInput.x, game.moveInput.z);
  if (len > 0.15) {
    game.tackleDir = { x: game.moveInput.x / len, z: game.moveInput.z / len };
  } else {
    game.tackleDir = { x: -Math.sin(game.playerFacing), z: -Math.cos(game.playerFacing) };
  }
  game.playerFacing = Math.atan2(-game.tackleDir.x, -game.tackleDir.z);

  soundEngine.play('tackle');
  game.cameraShake = Math.max(game.cameraShake, 0.22);
  game.spawnSlashEffect(2.4, 0xf97316, game.playerPos.x, game.playerPos.z);
  game.emitFloatingText('💥 タックル！', game.playerPos.x, 1.9, game.playerPos.z, '#fb923c', true);
}

function activateTongueHook(game, spec, cf) {
  const maxRange = GAME_CONFIG.tongueHookRange;
  const fwdX = -Math.sin(game.playerFacing);
  const fwdZ = -Math.cos(game.playerFacing);

  let bestScore = Infinity;
  let bestTarget = null;

  const evalCandidate = (kind, obj, tx, tz, priorityBonus = 0, wideAngle = false) => {
    const dx = tx - game.playerPos.x;
    const dz = tz - game.playerPos.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.8 || dist > maxRange) return;
    const dot = (fwdX * dx + fwdZ * dz) / dist;
    const minDot = wideAngle ? 0.15 : 0.32;
    if (dot < minDot) return;
    const score = dist - dot * 2.5 + priorityBonus;
    if (score < bestScore) {
      bestScore = score;
      bestTarget = { kind, obj, x: tx, z: tz, dist };
    }
  };

  // 1) 空を飛んでいるボス最優先
  for (const c of game.creatures) {
    if (c.airborne) evalCandidate('airBoss', c, c.x, c.z, -12, true);
  }
  // 2) ダンジョンのレバー・フック柱
  if (game.mapMode === 'dungeon' && game.dungeonCtx) {
    for (const lv of game.dungeonCtx.remoteLevers || []) {
      if (!lv.flipped) evalCandidate('lever', lv, lv.x, lv.z, -6, true);
    }
    for (const gp of game.dungeonCtx.grapplePosts || []) {
      evalCandidate('post', gp, gp.x, gp.z, -4, true);
    }
  }
  // 3) 近くの生き物
  for (const c of game.creatures) {
    if (!c.airborne && !c.burrowed) evalCandidate('creature', c, c.x, c.z, 0, false);
  }

  game.timers.specialCd = spec.cooldown * cf;
  soundEngine.play('tongueHook');

  if (!bestTarget) {
    // 空振り：正面へ舌を伸ばす
    const ex = game.playerPos.x + fwdX * 7.5;
    const ez = game.playerPos.z + fwdZ * 7.5;
    game.spawnBeamEffect(game.playerPos.x, game.playerPos.z, ex, ez, 0xf472b6, 0.24, 0.22);
    game.emitFloatingText('👅 ヒュン！', game.playerPos.x, 1.8, game.playerPos.z, '#f472b6', false);
    return;
  }

  // ターゲット方向を向いてピンクの舌ビーム描画
  game.playerFacing = Math.atan2(-(bestTarget.x - game.playerPos.x), -(bestTarget.z - game.playerPos.z));
  game.spawnBeamEffect(game.playerPos.x, game.playerPos.z, bestTarget.x, bestTarget.z, 0xec4899, 0.28, 0.30);

  if (bestTarget.kind === 'airBoss') {
    const boss = bestTarget.obj;
    boss.airborne = false;
    boss.stunTimer = 5.2;
    boss.bossTimer = 0;
    boss.attackCd = 2.0;
    if (boss.rig.hookRingMesh) boss.rig.hookRingMesh.visible = false;
    game.applyDamageToCreature(boss, game.effectiveAttack * 1.4, 2.0, { allowAirborne: true, ignoreBackstab: true });
    if (boss.hp <= 0) {
      const idx = game.creatures.indexOf(boss);
      if (idx >= 0) {
        game.creatures.splice(idx, 1);
        game.handleCreatureDefeated(boss);
      }
    }
    soundEngine.play('shatter');
    game.cameraShake = Math.max(game.cameraShake, 0.45);
    game.spawnSlashEffect(4.2, 0xec4899, boss.x, boss.z);
    game.emitFloatingText('👅 引きずり下ろした！チャンス！', boss.x, 3.0, boss.z, '#f472b6', true);
    return;
  }

  if (bestTarget.kind === 'lever') {
    if (game.extensions.dungeonEngine) {
      game.extensions.dungeonEngine.flipRemoteLever(game, bestTarget.obj);
    }
    return;
  }

  if (bestTarget.kind === 'post') {
    const gp = bestTarget.obj;
    const dx = gp.x - game.playerPos.x;
    const dz = gp.z - game.playerPos.z;
    const len = Math.hypot(dx, dz) || 1;
    // フック柱の手前少し安全な位置（または指定着地先）へ着地
    const landX = gp.landX ?? (gp.x - (dx / len) * 1.15);
    const landZ = gp.landZ ?? (gp.z - (dz / len) * 1.15);
    game.grappleState = {
      sx: game.playerPos.x,
      sz: game.playerPos.z,
      tx: landX,
      tz: landZ,
      progress: 0,
      duration: 0.28,
    };
    game.timers.invuln = Math.max(game.timers.invuln, 0.35);
    game.emitFloatingText('👅 ビューン！', gp.x, 2.2, gp.z, '#f472b6', false);
    return;
  }

  if (bestTarget.kind === 'creature') {
    const c = bestTarget.obj;
    if (game.state.isMoltStealth) game.endMoltStealth();
    if (c.spec.isPrey) {
      const pull = game.resolveMovement(game.playerPos.x, game.playerPos.z, Math.sin(-game.playerFacing) * 1.3, -Math.cos(game.playerFacing) * 1.3, c.spec.radius);
      c.x = pull.x;
      c.z = pull.z;
    } else if (!c.spec.isBoss) {
      c.stunTimer = Math.max(c.stunTimer, 0.9);
    }
    const res = game.applyDamageToCreature(c, game.effectiveAttack * 1.25, 3.0, { ignoreBackstab: true });
    if (res.defeated) {
      const idx = game.creatures.indexOf(c);
      if (idx >= 0) {
        game.creatures.splice(idx, 1);
        game.handleCreatureDefeated(c);
      }
    }
  }
}

function activateSunBeam(game, spec, cf) {
  if (game.state.isMoltStealth) game.endMoltStealth();
  game.timers.hiddenBreak = GAME_CONFIG.hiddenBreakDuration;
  game.timers.specialCd = spec.cooldown * cf;

  const isSuper = game.state.onSunSlab || game.state.onSunTile || game.state.isSunBasking;
  const maxDist = GAME_CONFIG.sunBeamRange * (isSuper ? 1.2 : 1.0);
  const dmgMult = GAME_CONFIG.sunBeamDmgMult * (isSuper ? 1.45 : 1.0);
  const beamWidth = isSuper ? 0.48 : 0.30;

  let dirX = -Math.sin(game.playerFacing);
  let dirZ = -Math.cos(game.playerFacing);
  // 近くに水晶や氷柱や闇バリアボスがいれば少し向きを補助
  const aimTargets = [];
  for (const c of game.creatures) {
    if (c.darkBarrier || c.spec.kind === 'bossBlueSnake') aimTargets.push({ x: c.x, z: c.z, prio: -5 });
  }
  if (game.mapMode === 'dungeon' && game.dungeonCtx) {
    for (const cr of game.dungeonCtx.sunCrystals || []) {
      if (!cr.lit) aimTargets.push({ x: cr.x, z: cr.z, prio: -3 });
    }
    for (const ice of game.dungeonCtx.icePillars || []) {
      if (!ice.melted) aimTargets.push({ x: ice.x, z: ice.z, prio: -3 });
    }
  }
  for (const t of aimTargets) {
    const dx = t.x - game.playerPos.x;
    const dz = t.z - game.playerPos.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 0.5 && dist <= maxDist) {
      const dot = (dirX * dx + dirZ * dz) / dist;
      if (dot > 0.78) {
        dirX = dx / dist;
        dirZ = dz / dist;
        game.playerFacing = Math.atan2(-dirX, -dirZ);
        break;
      }
    }
  }

  soundEngine.play('sunBeam');
  game.cameraShake = Math.max(game.cameraShake, isSuper ? 0.30 : 0.16);
  game.emitFloatingText(isSuper ? '☀️ 超・太陽ビーム！' : '☀️ 太陽ビーム！', game.playerPos.x, 2.1, game.playerPos.z, '#facc15', true);

  // 鏡での反射対応レイマーチ
  const segments = [];
  let ox = game.playerPos.x;
  let oz = game.playerPos.z;
  let rx = dirX;
  let rz = dirZ;
  let remaining = maxDist;
  const hitCreatures = new Set();

  for (let bounce = 0; bounce < 5 && remaining > 0.5; bounce++) {
    let segEndX = ox + rx * remaining;
    let segEndZ = oz + rz * remaining;
    let hitMirror = null;
    let bestT = remaining;

    if (game.mapMode === 'dungeon' && game.dungeonCtx) {
      for (const m of game.dungeonCtx.mirrors || []) {
        const mx = m.x - ox;
        const mz = m.z - oz;
        const proj = mx * rx + mz * rz;
        if (proj < 0.8 || proj >= bestT) continue;
        const perp = Math.abs(mx * -rz + mz * rx);
        if (perp < 1.0) {
          bestT = proj;
          hitMirror = m;
        }
      }
    }

    if (hitMirror) {
      segEndX = hitMirror.x;
      segEndZ = hitMirror.z;
    }

    segments.push({ x1: ox, z1: oz, x2: segEndX, z2: segEndZ });
    game.spawnBeamEffect(ox, oz, segEndX, segEndZ, isSuper ? 0xfef08a : 0xfacc15, beamWidth, 0.44);

    // 敵へのヒット判定
    const segLen = Math.hypot(segEndX - ox, segEndZ - oz) || 1;
    const sx = (segEndX - ox) / segLen;
    const sz = (segEndZ - oz) / segLen;
    for (const c of game.creatures) {
      if (hitCreatures.has(c)) continue;
      const cx = c.x - ox;
      const cz = c.z - oz;
      const proj = cx * sx + cz * sz;
      if (proj < -0.5 || proj > segLen + 0.6) continue;
      const perp = Math.abs(cx * -sz + cz * sx);
      if (perp <= c.spec.radius + (isSuper ? 1.15 : 0.78)) {
        hitCreatures.add(c);
        if (c.darkBarrier) {
          c.darkBarrier = false;
          c.darkBarrierTimer = 11.5;
          if (c.rig.darkBarrierMesh) c.rig.darkBarrierMesh.visible = false;
          soundEngine.play('shatter');
          game.spawnSlashEffect(5.2, 0xfacc15, c.x, c.z);
          game.callbacks.onBanner('💥 闇のバリアを砕いた！『突進タックル』でひるませて攻撃だ！');
          game.emitFloatingText('☀️ バリア破壊！', c.x, 3.6, c.z, '#fde047', true);
        }
        if (c.spec.kind === 'bossBlueSnake' && (c.burrowed || c.stunTimer <= 0)) {
          c.burrowed = false;
          if (c.rig.moundMesh) c.rig.moundMesh.visible = false;
          c.rig.body.visible = true;
          c.stunTimer = 3.5;
          game.emitFloatingText('☀️ 太陽でひるんだ！', c.x, 2.8, c.z, '#fde047', true);
        }
        game.applyDamageToCreature(c, game.effectiveAttack * dmgMult, 5.5, {
          isSunBeam: true,
          allowBurrowed: true,
          allowAirborne: true,
          ignoreBackstab: true,
        });
      }
    }

    // ダンジョンの水晶＆氷柱へのヒット判定
    if (game.mapMode === 'dungeon' && game.dungeonCtx && game.extensions.dungeonEngine) {
      game.extensions.dungeonEngine.handleSunBeamSegment(game, ox, oz, segEndX, segEndZ);
    }

    if (hitMirror && game.extensions.dungeonEngine) {
      const reflected = game.extensions.dungeonEngine.reflectBeamDirection(hitMirror.dir, rx, rz);
      if (!reflected) break;
      ox = hitMirror.x;
      oz = hitMirror.z;
      rx = reflected.x;
      rz = reflected.z;
      remaining -= bestT;
    } else {
      break;
    }
  }

  // 撃破された敵の整理
  for (let i = game.creatures.length - 1; i >= 0; i--) {
    if (game.creatures[i].hp <= 0) {
      const [dead] = game.creatures.splice(i, 1);
      game.handleCreatureDefeated(dead);
    }
  }
}

function activateMoltStealth(game, spec, cf) {
  game.timers.specialCd = spec.cooldown * cf;
  game.timers.moltStealth = GAME_CONFIG.moltStealthDuration;
  game.state.isMoltStealth = true;
  game.playerRig.setOpacity(0.28, 0xa855f7);

  if (game.moltHusk) {
    game.dynamicRoot.remove(game.moltHusk.mesh);
    disposeObject(game.moltHusk.mesh);
  }
  const mesh = buildMoltHusk();
  mesh.position.set(game.playerPos.x, 0, game.playerPos.z);
  mesh.rotation.y = game.playerFacing;
  game.dynamicRoot.add(mesh);
  game.moltHusk = {
    mesh,
    x: game.playerPos.x,
    z: game.playerPos.z,
    remaining: GAME_CONFIG.moltStealthDuration,
  };

  // 追いかけている通常敵のタゲを抜け殻へそらす
  for (const c of game.creatures) {
    if (!c.spec.isPrey && !c.spec.isBoss && c.aiState === 'chase') {
      c.aiState = 'search';
      c.lastKnownX = game.moltHusk.x;
      c.lastKnownZ = game.moltHusk.z;
      c.searchTimer = 3.5;
    }
  }

  soundEngine.play('moltStealth');
  game.spawnVoxelBurst(game.playerPos.x, game.playerPos.z, 0xc084fc, 12);
  game.emitFloatingText('🌑 脱皮ステルス！', game.playerPos.x, 2.0, game.playerPos.z, '#d8b4fe', true);
}

export function updateActiveSkills(game, dt) {
  if (game.timers.tackleActive <= 0) return;

  // タックル中の粉塵パーティクル
  if (Math.random() < 0.7) {
    game.spawnVoxelBurst(game.playerPos.x, game.playerPos.z, 0xfb923c, 1);
  }

  // もろい土壁＆転がる岩の判定
  if (game.mapMode === 'dungeon' && game.dungeonCtx && game.extensions.dungeonEngine) {
    game.extensions.dungeonEngine.handleTackleImpact(game);
  }

  // 敵へのタックルヒット（1突進につき1体1回）
  for (let i = game.creatures.length - 1; i >= 0; i--) {
    const c = game.creatures[i];
    if (game.tackleHitSet.has(c) || c.burrowed) continue;
    const dist = Math.hypot(c.x - game.playerPos.x, c.z - game.playerPos.z);
    if (dist <= c.spec.radius + 1.45) {
      game.tackleHitSet.add(c);
      if (c.spec.kind === 'bossQueenAnt' && c.armorActive) {
        c.armorActive = false;
        c.stunTimer = 4.2;
        soundEngine.play('shatter');
        game.spawnSlashEffect(4.2, 0xf59e0b, c.x, c.z);
        game.emitFloatingText('💥 甲殻を粉砕！', c.x, 3.0, c.z, '#facc15', true);
      } else if (c.spec.kind === 'antCaptain' && c.armorActive) {
        c.armorActive = false;
        c.stunTimer = 3.0;
        soundEngine.play('shatter');
        game.emitFloatingText('💥 ガード破壊！', c.x, 2.4, c.z, '#facc15', true);
      } else if (c.spec.isFinalBoss && c.bossPhase === 3 && !c.darkBarrier) {
        c.stunTimer = 4.2;
        soundEngine.play('shatter');
        game.spawnSlashEffect(4.8, 0xf97316, c.x, c.z);
        game.emitFloatingText('💥 ひるませた！総攻撃！', c.x, 3.6, c.z, '#fde047', true);
      } else if (!c.spec.isBoss) {
        c.stunTimer = 1.4;
      }

      const res = game.applyDamageToCreature(c, game.effectiveAttack * GAME_CONFIG.tackleDmgMult, 18.0, {
        isTackle: true,
        ignoreBackstab: true,
      });
      if (res.defeated) {
        game.creatures.splice(i, 1);
        game.handleCreatureDefeated(c);
      }
      game.timers.hitStop = 0.032;
    }
  }
}
