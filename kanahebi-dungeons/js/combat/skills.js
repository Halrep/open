// 4つのスペシャル技（Lv.1習得 → Lv.2真覚醒）の実装
import { GAME_CONFIG, SPECIAL_SKILLS, SYNERGY_HOOK_WINDOW } from '../config.js';
import { soundEngine } from '../sound.js';
import { buildMoltHusk, buildHeroHusk, disposeObject } from '../voxels.js';

function getSkillLv(game, skillId) {
  if (typeof game.getSkillLevel === 'function') return game.getSkillLevel(skillId);
  return game.state.unlockedSkills?.includes(skillId) ? 1 : 0;
}

function getSkillCd(game, skillId) {
  if (game.timers.specialCds && typeof game.timers.specialCds[skillId] === 'number') {
    return game.timers.specialCds[skillId];
  }
  return game.timers.specialCd || 0;
}

function setSkillCd(game, skillId, val) {
  if (game.timers.specialCds) {
    game.timers.specialCds[skillId] = val;
  }
  game.timers.specialCd = val;
}

function applyBreak(game, c, dur, opts = {}) {
  if (typeof game.applyBossBreak === 'function') {
    return game.applyBossBreak(c, dur, opts);
  }
  c.stunTimer = Math.max(c.stunTimer || 0, dur);
  return true;
}

export function triggerSpecialSkill(game, skillIdArg = null) {
  const skillId = skillIdArg || game.state.activeSkill;
  if (!skillId || !SPECIAL_SKILLS[skillId] || game.grappleState) return;
  if (game.state.unlockedSkills && !game.state.unlockedSkills.includes(skillId)) return;
  if (getSkillCd(game, skillId) > 0) return;
  game.state.activeSkill = skillId;
  const spec = SPECIAL_SKILLS[skillId];
  const cf = game.cooldownFactor;
  const lv = getSkillLv(game, skillId);

  if (skillId === 'tackle') {
    activateTackle(game, spec, cf, lv);
  } else if (skillId === 'tongueHook') {
    activateTongueHook(game, spec, cf, lv);
  } else if (skillId === 'sunBeam') {
    activateSunBeam(game, spec, cf, lv);
  } else if (skillId === 'moltStealth') {
    activateMoltStealth(game, spec, cf, lv);
  }
}

function activateTackle(game, spec, cf, lv = 1) {
  if (game.state.isMoltStealth) game.endMoltStealth();
  game.timers.hiddenBreak = GAME_CONFIG.hiddenBreakDuration;
  setSkillCd(game, 'tackle', spec.cooldown * cf);
  game.timers.tackleActive = GAME_CONFIG.tackleDuration;
  game.timers.invuln = Math.max(game.timers.invuln, lv >= 2 ? 0.36 : 0.30);
  game.tackleHitSet = new Set();
  game.tackleShockwaveDone = false;
  game.tackleLevel = lv;
  // 連携覚醒『水しぶきタックル』: 舌フック命中直後のタックルが水しぶき衝撃波になる
  game.splashTackleActive = !!(game.synergyUnlocked?.('splashTackle') && (game.timers.synergyHookWindow || 0) > 0);
  if (game.splashTackleActive) {
    game.timers.synergyHookWindow = 0;
    game.emitFloatingText('💦 連携・水しぶきタックル！', game.playerPos.x, 2.4, game.playerPos.z, '#67e8f9', true);
    soundEngine.play('splash');
  }

  const len = Math.hypot(game.moveInput.x, game.moveInput.z);
  if (len > 0.15) {
    game.tackleDir = { x: game.moveInput.x / len, z: game.moveInput.z / len };
  } else {
    game.tackleDir = { x: -Math.sin(game.playerFacing), z: -Math.cos(game.playerFacing) };
  }
  game.playerFacing = Math.atan2(-game.tackleDir.x, -game.tackleDir.z);

  soundEngine.play(lv >= 2 ? 'skillUpgrade' : 'tackle');
  game.cameraShake = Math.max(game.cameraShake, lv >= 2 ? 0.30 : 0.22);
  game.spawnSlashEffect(lv >= 3 ? 4.0 : (lv >= 2 ? 3.2 : 2.4), lv >= 3 ? 0xc084fc : (lv >= 2 ? 0xfacc15 : 0xf97316), game.playerPos.x, game.playerPos.z);
  game.emitFloatingText(lv >= 3 ? '💥 極・タックル！' : (lv >= 2 ? '💥 真・タックル！' : '💥 タックル！'), game.playerPos.x, 1.9, game.playerPos.z, lv >= 3 ? '#e9d5ff' : (lv >= 2 ? '#fde047' : '#fb923c'), true);
}

function triggerTackleShockwave(game) {
  const lv = game.tackleLevel || 1;
  const splash = !!game.splashTackleActive;
  if (game.tackleShockwaveDone || (lv < 2 && !splash)) return;
  game.tackleShockwaveDone = true;
  const rad = (lv >= 3 ? GAME_CONFIG.tackleLv3ShockwaveRadius : GAME_CONFIG.tackleLv2ShockwaveRadius) + (splash ? 1.3 : 0);
  game.spawnSlashEffect(rad, splash ? 0x22d3ee : (lv >= 3 ? 0xc084fc : 0xfacc15), game.playerPos.x, game.playerPos.z);
  game.spawnVoxelBurst(game.playerPos.x, game.playerPos.z, lv >= 3 ? 0xc084fc : 0xfb923c, lv >= 3 ? 18 : 12);
  soundEngine.play('shatter');
  game.cameraShake = Math.max(game.cameraShake, lv >= 3 ? 0.48 : 0.38);

  // 極・突進タックル(Lv.3)：衝撃波で周囲の毒霧・胞子弾・羽根弾を吹き消す！
  if (lv >= 3 && Array.isArray(game.hazards) && game.hazards.length > 0) {
    let cleared = 0;
    for (let hi = game.hazards.length - 1; hi >= 0; hi--) {
      const h = game.hazards[hi];
      if (h.isDarkNova) continue;
      if (Math.hypot(h.x - game.playerPos.x, h.z - game.playerPos.z) <= rad + (h.radius || 1.5) + 1.8) {
        if (h.mesh && game.dynamicRoot) {
          game.dynamicRoot.remove(h.mesh);
          disposeObject(h.mesh);
        }
        game.hazards.splice(hi, 1);
        cleared++;
      }
    }
    if (cleared > 0) {
      game.emitFloatingText('💨 毒霧・弾を吹き消した！', game.playerPos.x, 2.5, game.playerPos.z, '#e9d5ff', true);
    }
  }

  for (let i = game.creatures.length - 1; i >= 0; i--) {
    const c = game.creatures[i];
    if (c.burrowed || c.airborne) continue;
    if (Math.hypot(c.x - game.playerPos.x, c.z - game.playerPos.z) <= rad + c.spec.radius) {
      if (!c.spec.isBoss) c.stunTimer = Math.max(c.stunTimer, lv >= 3 ? 2.4 : 1.8);
      const res = game.applyDamageToCreature(c, game.effectiveAttack * (lv >= 3 ? 1.85 : 1.45) * (splash ? 1.5 : 1), lv >= 3 ? 18.0 : 14.0, {
        isTackle: true,
        tackleLv: lv,
        ignoreBackstab: true,
      });
      if (res.defeated) {
        game.creatures.splice(i, 1);
        game.handleCreatureDefeated(c);
      }
    }
  }
}

function activateTongueHook(game, spec, cf, lv = 1) {
  const maxRange = lv >= 3 ? GAME_CONFIG.tongueHookLv3Range : (lv >= 2 ? GAME_CONFIG.tongueHookLv2Range : GAME_CONFIG.tongueHookRange);
  const dmgMult = lv >= 3 ? GAME_CONFIG.tongueHookLv3DmgMult : (lv >= 2 ? GAME_CONFIG.tongueHookLv2DmgMult : 1.25);
  const fwdX = -Math.sin(game.playerFacing);
  const fwdZ = -Math.cos(game.playerFacing);

  let bestScore = Infinity;
  let bestTarget = null;
  let rejectedLv2 = null;

  const evalCandidate = (kind, obj, tx, tz, priorityBonus = 0, wideAngle = false) => {
    const dx = tx - game.playerPos.x;
    const dz = tz - game.playerPos.z;
    const dist = Math.hypot(dx, dz);
    const minDist = kind === 'post' ? 2.6 : 0.8;
    if (dist < minDist || dist > maxRange) return;
    const dot = (fwdX * dx + fwdZ * dz) / dist;
    const minDot = wideAngle ? 0.15 : 0.32;
    if (dot < minDot) return;
    // 高空・月高空ボス＆上位フック柱のLvチェック
    if (kind === 'airBoss' && obj.requiresLv3Hook && lv < 3) {
      rejectedLv2 = { x: tx, z: tz, needLv: 3, msg: '👅 月糸で高すぎる！『極・舌フック(Lv.3)』が必要！' };
      return;
    }
    if (kind === 'airBoss' && obj.highAltitude && lv < 2) {
      rejectedLv2 = { x: tx, z: tz, needLv: 2, msg: '👅 高すぎて届かない！『真・舌フック(Lv.2)』が必要！' };
      return;
    }
    if (kind === 'post' && obj.requiresLv3 && lv < 3) {
      rejectedLv2 = { x: tx, z: tz, needLv: 3, msg: '👅 月光のフック柱だ！『極・舌フック(Lv.3)』が必要！' };
      return;
    }
    if (kind === 'post' && obj.requiresLv2 && lv < 2) {
      rejectedLv2 = { x: tx, z: tz, needLv: 2, msg: '👅 金のフック柱だ！『真・舌フック(Lv.2)』が必要！' };
      return;
    }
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
    for (const lvObj of game.dungeonCtx.remoteLevers || []) {
      if (!lvObj.flipped) evalCandidate('lever', lvObj, lvObj.x, lvObj.z, -6, true);
    }
    for (const gp of game.dungeonCtx.grapplePosts || []) {
      evalCandidate('post', gp, gp.x, gp.z, -4, true);
    }
  }
  // 3) 近くの生き物（大ウツボは巣穴に潜んでいてもフックで引きずり出せる）
  for (const c of game.creatures) {
    if (!c.airborne && (!c.burrowed || c.spec.kind === 'giantMoray')) evalCandidate('creature', c, c.x, c.z, c.spec.kind === 'giantMoray' ? -8 : 0, c.spec.kind === 'giantMoray');
  }

  setSkillCd(game, 'tongueHook', spec.cooldown * cf);
  soundEngine.play('tongueHook');

  if (!bestTarget) {
    if (rejectedLv2) {
      game.callbacks.onBanner(rejectedLv2.msg);
      game.emitFloatingText(rejectedLv2.needLv === 3 ? '👅 Lv.3が必要！' : '👅 Lv.2が必要！', rejectedLv2.x, 2.5, rejectedLv2.z, '#fde047', true);
      soundEngine.play('switchFail');
      return;
    }
    const reach = lv >= 2 ? 10.5 : 7.5;
    const ex = game.playerPos.x + fwdX * reach;
    const ez = game.playerPos.z + fwdZ * reach;
    game.spawnBeamEffect(game.playerPos.x, game.playerPos.z, ex, ez, lv >= 2 ? 0xfacc15 : 0xf472b6, lv >= 2 ? 0.30 : 0.24, 0.22);
    game.emitFloatingText(lv >= 2 ? '👅 真・ヒュン！' : '👅 ヒュン！', game.playerPos.x, 1.8, game.playerPos.z, '#f472b6', false);
    return;
  }

  game.playerFacing = Math.atan2(-(bestTarget.x - game.playerPos.x), -(bestTarget.z - game.playerPos.z));
  game.spawnBeamEffect(game.playerPos.x, game.playerPos.z, bestTarget.x, bestTarget.z, lv >= 2 ? 0xf43f5e : 0xec4899, lv >= 2 ? 0.34 : 0.28, 0.30);

  if (bestTarget.kind === 'airBoss') {
    const boss = bestTarget.obj;
    // 最終ボスの第2形態は先にアリーナのクリスタルを太陽ビームで破壊する必要あり
    if (boss.spec.isFinalBoss && game.bossCrystals && game.bossCrystals.length > 0) {
      soundEngine.play('switchFail');
      const isKite = boss.spec.kind === 'bossKiteKing';
      game.callbacks.onBanner(isKite
        ? '🛡 呪い雷水晶が守っている！先に『☀️真・太陽ビーム(Lv.2)』で水晶を壊せ！'
        : '🛡 闇クリスタルが守っている！先に『☀️太陽ビーム』で水晶を壊せ！');
      game.emitFloatingText('🛡 水晶を先に壊せ！', boss.x, 4.2, boss.z, '#fde047', true);
      return;
    }

    boss.airborne = false;
    boss.highAltitude = false;
    boss.gimmickShield = false;
    applyBreak(game, boss, lv >= 3 ? 3.2 : (lv >= 2 ? 2.9 : 2.6), { brokeGimmick: true, forceExtend: true });
    boss.bossTimer = 0;
    boss.attackCd = 2.0;
    if (boss.rig.hookRingMesh) boss.rig.hookRingMesh.visible = false;
    // 双子カラスの場合、連携バリアも解除
    if (boss.spec.kind === 'bossTwinCrow') {
      for (const other of game.creatures) {
        if (other.spec.kind === 'bossTwinCrow') {
          other.gimmickShield = false;
          if (other !== boss) applyBreak(game, other, 2.2, { brokeGimmick: true });
        }
      }
      game.callbacks.onBanner('💥 双子の連携を崩した！今が攻撃のチャンス！');
    }
    game.timers.synergyHookWindow = SYNERGY_HOOK_WINDOW;
    game.applyDamageToCreature(boss, game.effectiveAttack * (lv >= 3 ? 2.4 : (lv >= 2 ? 1.85 : 1.4)), 2.0, { allowAirborne: true, ignoreBackstab: true });
    if (boss.hp <= 0) {
      const idx = game.creatures.indexOf(boss);
      if (idx >= 0) {
        game.creatures.splice(idx, 1);
        game.handleCreatureDefeated(boss);
      }
    }
    soundEngine.play('shatter');
    game.cameraShake = Math.max(game.cameraShake, 0.45);
    game.spawnSlashEffect(4.4, 0xec4899, boss.x, boss.z);
    game.emitFloatingText('👅 引きずり下ろしてブレイク！', boss.x, 3.0, boss.z, '#f472b6', true);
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
    const landX = gp.landX ?? (gp.x - (dx / len) * 1.15);
    const landZ = gp.landZ ?? (gp.z - (dz / len) * 1.15);
    game.grappleState = {
      sx: game.playerPos.x,
      sz: game.playerPos.z,
      tx: landX,
      tz: landZ,
      progress: 0,
      duration: lv >= 2 ? 0.25 : 0.28,
    };
    game.timers.invuln = Math.max(game.timers.invuln, 0.35);
    game.emitFloatingText(lv >= 2 ? '👅 真・ビューン！' : '👅 ビューン！', gp.x, 2.2, gp.z, '#f472b6', false);
    return;
  }

  if (bestTarget.kind === 'creature') {
    const c = bestTarget.obj;
    if (game.state.isMoltStealth) game.endMoltStealth();
    if (c.spec.kind === 'giantMoray' && c.burrowed) {
      // 巣穴から引きずり出してブレイク！
      c.burrowed = false;
      c.gimmickShield = false;
      c.bossTimer = 0;
      if (c.rig.moundMesh) c.rig.moundMesh.visible = false;
      c.rig.body.visible = true;
      applyBreak(game, c, lv >= 3 ? 3.2 : 2.8, { brokeGimmick: true, forceExtend: true });
      soundEngine.play('shatter');
      game.spawnSlashEffect(4.4, 0x2dd4bf, c.x, c.z);
      game.emitFloatingText('👅 巣穴から引きずり出してブレイク！', c.x, 3.0, c.z, '#5eead4', true);
      game.callbacks.onBanner('💥 大ウツボを引きずり出した！今だ総攻撃！');
    }
    if (c.spec.isPrey) {
      const pull = game.resolveMovement(game.playerPos.x, game.playerPos.z, Math.sin(-game.playerFacing) * 1.3, -Math.cos(game.playerFacing) * 1.3, c.spec.radius);
      c.x = pull.x;
      c.z = pull.z;
    } else if (!c.spec.isBoss) {
      c.stunTimer = Math.max(c.stunTimer, lv >= 3 ? 2.5 : (lv >= 2 ? 1.3 : 0.9));
    }
    game.timers.synergyHookWindow = SYNERGY_HOOK_WINDOW;
    const res = game.applyDamageToCreature(c, game.effectiveAttack * dmgMult, 3.0, { ignoreBackstab: true });
    if (res.defeated) {
      const idx = game.creatures.indexOf(c);
      if (idx >= 0) {
        game.creatures.splice(idx, 1);
        game.handleCreatureDefeated(c);
      }
    }
  }
}

function activateSunBeam(game, spec, cf, lv = 1) {
  if (game.state.isMoltStealth) game.endMoltStealth();
  game.timers.hiddenBreak = GAME_CONFIG.hiddenBreakDuration;
  setSkillCd(game, 'sunBeam', spec.cooldown * cf);

  const isSuper = game.state.onSunSlab || game.state.onSunTile || game.state.isSunBasking;
  const baseRange = lv >= 3 ? GAME_CONFIG.sunBeamLv3Range : (lv >= 2 ? GAME_CONFIG.sunBeamLv2Range : GAME_CONFIG.sunBeamRange);
  const baseDmg = lv >= 3 ? GAME_CONFIG.sunBeamLv3DmgMult : (lv >= 2 ? GAME_CONFIG.sunBeamLv2DmgMult : GAME_CONFIG.sunBeamDmgMult);
  const maxDist = baseRange * (isSuper ? 1.2 : 1.0);
  const dmgMult = baseDmg * (isSuper ? 1.45 : 1.0);
  const beamWidth = lv >= 3 ? (isSuper ? 0.82 : 0.70) : (lv >= 2 ? (isSuper ? 0.68 : 0.56) : (isSuper ? 0.48 : 0.30));
  if (lv >= 3) {
    game.timers.lingeringLight = GAME_CONFIG.sunBeamLv3LingeringSeconds || 6.5;
  }

  let dirX = -Math.sin(game.playerFacing);
  let dirZ = -Math.cos(game.playerFacing);
  const aimTargets = [];
  for (const bc of game.bossCrystals || []) {
    aimTargets.push({ x: bc.x, z: bc.z, prio: -7 });
  }
  for (const c of game.creatures) {
    // 大イワガニ王第3形態はレンズ照射が正解なので、ボス本体への自動照準を外す
    if (c.spec.kind === 'bossRockCrabKing' && c.bossPhase === 3) continue;
    if (c.darkBarrier || c.shadowVeil || c.gimmickShield || c.spec.kind === 'bossBlueSnake' || c.spec.kind === 'bossGoldenSnake' || c.spec.kind === 'viperCaptain') {
      aimTargets.push({ x: c.x, z: c.z, prio: -5 });
    }
  }
  if (game.mapMode === 'bossArena' && game.bossArenaCtx?.lensPosts) {
    for (const lens of game.bossArenaCtx.lensPosts) aimTargets.push({ x: lens.x, z: lens.z, prio: -6 });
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
  game.cameraShake = Math.max(game.cameraShake, lv >= 2 || isSuper ? 0.34 : 0.16);
  const label = lv >= 3 ? '☀️ 極・太陽ビーム！' : (lv >= 2 ? '☀️ 真・太陽ビーム！' : (isSuper ? '☀️ 超・太陽ビーム！' : '☀️ 太陽ビーム！'));
  game.emitFloatingText(label, game.playerPos.x, 2.1, game.playerPos.z, lv >= 2 ? '#fef08a' : '#facc15', true);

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

    game.spawnBeamEffect(ox, oz, segEndX, segEndZ, lv >= 2 ? 0xffffff : (isSuper ? 0xfef08a : 0xfacc15), beamWidth, 0.48);

    const segLen = Math.hypot(segEndX - ox, segEndZ - oz) || 1;
    const sx = (segEndX - ox) / segLen;
    const sz = (segEndZ - oz) / segLen;

    // ボス戦の闇水晶／呪い水晶をビームで破壊
    for (let ci = (game.bossCrystals || []).length - 1; ci >= 0; ci--) {
      const cr = game.bossCrystals[ci];
      const cx = cr.x - ox;
      const cz = cr.z - oz;
      const proj = cx * sx + cz * sz;
      if (proj < -0.5 || proj > segLen + 0.8) continue;
      const perp = Math.abs(cx * -sz + cz * sx);
      if (perp <= (cr.radius || 0.9) + (lv >= 2 ? 1.25 : 0.95)) {
        if (cr.cursed && lv < 2) {
          soundEngine.play('switchFail');
          game.callbacks.onBanner('☀️ 呪い水晶は硬い！『真・太陽ビーム(Lv.2)』が必要！');
          game.emitFloatingText('🛡 Lv.2ビームが必要', cr.x, 2.6, cr.z, '#fde047', false);
        } else {
          game.dynamicRoot.remove(cr.root);
          disposeObject(cr.root);
          game.bossCrystals.splice(ci, 1);
          soundEngine.play('shatter');
          game.spawnSlashEffect(3.4, 0xfacc15, cr.x, cr.z);
          game.spawnVoxelBurst(cr.x, cr.z, cr.cursed ? 0xf43f5e : 0xc084fc, 14);
          game.emitFloatingText('💥 水晶を破壊！', cr.x, 2.6, cr.z, '#fde047', true);
          if (game.bossCrystals.length === 0) {
            const boss = game.creatures.find((b) => b.spec.isBoss);
            if (boss?.airborne) {
              game.callbacks.onBanner(boss.highAltitude
                ? '✨ 呪い水晶を全て砕いた！今だ『👅 真・舌フック(Lv.2)』で引きずり下ろせ！'
                : '✨ 闇の水晶を全て砕いた！今だ『👅 舌フック』で引きずり下ろせ！');
            } else if (boss?.darkBarrier) {
              game.callbacks.onBanner('✨ 呪い水晶を全て砕いた！今だ『☀️ 真・太陽ビーム(Lv.2)』で障壁を焼き切れ！');
            }
          }
        }
      }
    }

    for (const c of game.creatures) {
      if (hitCreatures.has(c)) continue;
      const cx = c.x - ox;
      const cz = c.z - oz;
      const proj = cx * sx + cz * sz;
      if (proj < -0.5 || proj > segLen + 0.6) continue;
      const perp = Math.abs(cx * -sz + cz * sx);
      if (perp <= c.spec.radius + (lv >= 2 ? 1.35 : (isSuper ? 1.15 : 0.78))) {
        hitCreatures.add(c);
        let brokeShield = false;
        if (c.shadowVeil) {
          c.shadowVeil = false;
          c.gimmickShield = false;
          c.bossTimer = 0;
          brokeShield = true;
          applyBreak(game, c, lv >= 3 ? 3.0 : 2.5, { brokeGimmick: true });
          soundEngine.play('shatter');
          game.spawnSlashEffect(5.2, 0xfef08a, c.x, c.z);
          game.callbacks.onBanner('☀️ 光で闇のベールを剥いだ！今が総攻撃のチャンス！');
          game.emitFloatingText('☀️ ベール解除＆ダウン！', c.x, 3.4, c.z, '#fef08a', true);
        }
        if (c.darkBarrier) {
          if (c.spec.kind === 'bossGoldenSnake' && (game.bossCrystals?.length || 0) > 0) {
            soundEngine.play('switchFail');
            game.callbacks.onBanner('⚡ 部屋の呪い水晶が障壁を守っている！先に水晶を焼き切れ！');
            game.emitFloatingText('🛡 水晶を先に破壊！', c.x, 3.6, c.z, '#fde047', false);
          } else if (c.requiresLv2Beam && lv < 2) {
            soundEngine.play('switchFail');
            game.callbacks.onBanner('☀️ バリアが厚い！『真・太陽ビーム(Lv.2)』が必要！');
            game.emitFloatingText('🛡 Lv.2ビームが必要', c.x, 3.6, c.z, '#fde047', false);
          } else {
            c.darkBarrier = false;
            c.gimmickShield = false;
            c.darkBarrierTimer = 11.5;
            c.bossTimer = 0;
            brokeShield = true;
            if (c.rig.darkBarrierMesh) c.rig.darkBarrierMesh.visible = false;
            soundEngine.play('shatter');
            game.spawnSlashEffect(5.4, 0xfacc15, c.x, c.z);
            if (c.spec.isFinalBoss && c.armorActive) {
              applyBreak(game, c, 0.7, { brokeGimmick: true });
              game.callbacks.onBanner(c.requiresLv2Tackle
                ? '💥 嵐の障壁を焼き切った！続けて『💥 真・突進タックル(Lv.2)』で鎧を砕け！'
                : '💥 闇のバリアを砕いた！続けて『💥 突進タックル』で鎧を砕きブレイクしろ！');
              game.emitFloatingText('☀️ バリア破壊！次はタックル！', c.x, 3.6, c.z, '#fde047', true);
            } else {
              applyBreak(game, c, lv >= 2 ? 3.0 : 2.6, { brokeGimmick: true });
              game.callbacks.onBanner('💥 障壁を焼き切りブレイク！今が総攻撃のチャンス！');
              game.emitFloatingText('☀️ 障壁破壊＆ブレイク！', c.x, 3.6, c.z, '#fde047', true);
            }
          }
        }
        if ((c.spec.kind === 'bossBlueSnake' || c.spec.kind === 'bossGoldenSnake' || c.spec.kind === 'viperCaptain') && !c.darkBarrier && (c.burrowed || c.gimmickShield)) {
          c.burrowed = false;
          c.gimmickShield = false;
          c.bossTimer = 0;
          brokeShield = true;
          if (c.rig.moundMesh) c.rig.moundMesh.visible = false;
          c.rig.body.visible = true;
          applyBreak(game, c, lv >= 2 ? 3.0 : 2.6, { brokeGimmick: true });
          soundEngine.play('shatter');
          game.emitFloatingText('☀️ 光でウロコ融解＆ブレイク！', c.x, 2.9, c.z, '#fde047', true);
        }
        if (!(brokeShield && c.spec.isFinalBoss && c.armorActive)) {
          game.applyDamageToCreature(c, game.effectiveAttack * dmgMult, 5.5, {
            isSunBeam: true,
            sunBeamLv: lv,
            breakGimmick: brokeShield,
            allowBurrowed: true,
            allowAirborne: true,
            ignoreBackstab: true,
          });
        }
      }
    }

    if (game.mapMode === 'dungeon' && game.dungeonCtx && game.extensions.dungeonEngine) {
      game.extensions.dungeonEngine.handleSunBeamSegment(game, ox, oz, segEndX, segEndZ, lv);
    }

    // 連携覚醒『プリズム反射ビーム』: 抜け殻にビームが当たると360°反射
    const husk = game.moltHusk;
    if (husk && !husk.prismUsed && game.synergyUnlocked?.('prismBeam')) {
      const hx = husk.x - ox;
      const hz = husk.z - oz;
      const proj = hx * sx + hz * sz;
      const perp = Math.abs(hx * -sz + hz * sx);
      if (proj >= -0.5 && proj <= segLen + 0.8 && perp <= 1.5) {
        husk.prismUsed = true;
        soundEngine.play('shatter');
        game.spawnSlashEffect(6.5, 0xf0abfc, husk.x, husk.z);
        game.emitFloatingText('🔆 連携・プリズム反射ビーム！', husk.x, 2.6, husk.z, '#f0abfc', true);
        for (let i = 0; i < 8; i++) {
          const a = (i * Math.PI) / 4;
          game.spawnBeamEffect(husk.x, husk.z, husk.x + Math.cos(a) * 6.5, husk.z + Math.sin(a) * 6.5, 0xf0abfc, 0.4, 0.45);
        }
        for (const c of [...game.creatures]) {
          if (hitCreatures.has(c) || c.burrowed) continue;
          if (Math.hypot(c.x - husk.x, c.z - husk.z) > 6.5 + c.spec.radius) continue;
          hitCreatures.add(c);
          let broke = false;
          if (c.darkBarrier && lv >= 2) {
            c.darkBarrier = false; c.gimmickShield = false; c.bossTimer = 0; broke = true;
            applyBreak(game, c, 3.0, { brokeGimmick: true });
          }
          game.applyDamageToCreature(c, game.effectiveAttack * dmgMult * 0.9, 5.5, {
            isSunBeam: true, sunBeamLv: lv, breakGimmick: broke, allowAirborne: true, ignoreBackstab: true,
          });
        }
      }
    }

    // 大イワガニ王 第3形態：灯台レンズ（鏡貝）照射で眩惑ブレイク
    if (game.mapMode === 'bossArena' && game.bossArenaCtx?.lensPosts?.length) {
      const boss = game.creatures.find((b) => b.spec.kind === 'bossRockCrabKing' && b.bossPhase === 3 && b.gimmickShield);
      if (boss) {
        for (const lens of game.bossArenaCtx.lensPosts) {
          const lx = lens.x - ox;
          const lz = lens.z - oz;
          const proj = lx * sx + lz * sz;
          const perp = Math.abs(lx * -sz + lz * sx);
          if (proj >= 0.5 && proj <= segLen + 0.8 && perp <= (lens.radius || 1.6)) {
            boss.gimmickShield = false;
            boss.bossTimer = 0;
            applyBreak(game, boss, 3.4, { brokeGimmick: true, forceExtend: true });
            game.spawnBeamEffect(lens.x, lens.z, boss.x, boss.z, 0xffffff, 0.85, 0.6);
            soundEngine.play('shatter');
            game.cameraShake = Math.max(game.cameraShake, 0.5);
            game.emitFloatingText('🗼 レンズ照射で眩惑ブレイク！', boss.x, 4.6, boss.z, '#fef08a', true);
            game.callbacks.onBanner('💥 灯台レンズの光が大イワガニ王を眩惑させた！今だ総攻撃！');
            game.applyDamageToCreature(boss, game.effectiveAttack * dmgMult, 5.5, {
              isSunBeam: true, sunBeamLv: lv, breakGimmick: true, ignoreBackstab: true,
            });
            break;
          }
        }
      }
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

  for (let i = game.creatures.length - 1; i >= 0; i--) {
    if (game.creatures[i].hp <= 0) {
      const [dead] = game.creatures.splice(i, 1);
      game.handleCreatureDefeated(dead);
    }
  }
}

function activateMoltStealth(game, spec, cf, lv = 1) {
  const baseDur = lv >= 3 ? GAME_CONFIG.moltStealthLv3Duration : (lv >= 2 ? GAME_CONFIG.moltStealthLv2Duration : GAME_CONFIG.moltStealthDuration);
  const newMoonBonus = lv >= 3 && game.isNewMoon && game.isNewMoon() ? 2.2 : 0;
  const dur = baseDur + newMoonBonus;
  setSkillCd(game, 'moltStealth', spec.cooldown * cf);
  game.timers.moltStealth = dur;
  game.state.isMoltStealth = true;
  game.playerRig.setOpacity(0.26, lv >= 3 ? 0xa5b4fc : (lv >= 2 ? 0xf59e0b : 0xa855f7));

  if (game.moltHusk) {
    game.dynamicRoot.remove(game.moltHusk.mesh);
    disposeObject(game.moltHusk.mesh);
  }
  const mesh = game.state?.heroSkin === 'swordsman' ? buildHeroHusk() : buildMoltHusk();
  mesh.position.set(game.playerPos.x, 0, game.playerPos.z);
  mesh.rotation.y = game.playerFacing;
  game.dynamicRoot.add(mesh);
  game.moltHusk = {
    mesh,
    x: game.playerPos.x,
    z: game.playerPos.z,
    remaining: dur,
    explosive: lv >= 2,
    lv3: lv >= 3,
  };

  for (const c of game.creatures) {
    if (!c.spec.isPrey && !c.spec.isBoss && c.aiState === 'chase') {
      c.aiState = 'search';
      c.lastKnownX = game.moltHusk.x;
      c.lastKnownZ = game.moltHusk.z;
      c.searchTimer = 3.5;
    }
  }

  soundEngine.play(lv >= 2 ? 'skillUpgrade' : 'moltStealth');
  game.spawnVoxelBurst(game.playerPos.x, game.playerPos.z, lv >= 2 ? 0xfacc15 : 0xc084fc, 14);
  game.emitFloatingText(lv >= 3 ? (newMoonBonus > 0 ? '🌑 極・脱皮（新月延長！）' : '🌑 極・脱皮ステルス！') : (lv >= 2 ? '🌑 真・脱皮ステルス！' : '🌑 脱皮ステルス！'), game.playerPos.x, 2.0, game.playerPos.z, lv >= 3 ? '#e0e7ff' : (lv >= 2 ? '#fde047' : '#d8b4fe'), true);
}

export function updateActiveSkills(game, dt) {
  if (game.timers.tackleActive <= 0) {
    if ((game.tackleLevel >= 2 || game.splashTackleActive) && !game.tackleShockwaveDone) {
      triggerTackleShockwave(game);
    }
    return;
  }

  if (Math.random() < 0.7) {
    game.spawnVoxelBurst(game.playerPos.x, game.playerPos.z, (game.tackleLevel || 1) >= 2 ? 0xfacc15 : 0xfb923c, 1);
  }

  if (game.mapMode === 'dungeon' && game.dungeonCtx && game.extensions.dungeonEngine) {
    game.extensions.dungeonEngine.handleTackleImpact(game);
  }

  const lv = game.tackleLevel || getSkillLv(game, 'tackle') || 1;
  const dmgMult = lv >= 3 ? GAME_CONFIG.tackleLv3DmgMult : (lv >= 2 ? GAME_CONFIG.tackleLv2DmgMult : GAME_CONFIG.tackleDmgMult);

  for (let i = game.creatures.length - 1; i >= 0; i--) {
    const c = game.creatures[i];
    if (game.tackleHitSet.has(c) || c.burrowed) continue;
    const dist = Math.hypot(c.x - game.playerPos.x, c.z - game.playerPos.z);
    if (dist <= c.spec.radius + (lv >= 2 ? 1.65 : 1.45)) {
      game.tackleHitSet.add(c);
      let brokeArmor = false;
      if (c.darkBarrier) {
        soundEngine.play('switchFail');
        game.callbacks.onBanner(c.requiresLv2Beam
          ? '🛡 嵐の障壁が邪魔だ！先に『☀️ 真・太陽ビーム(Lv.2)』で焼き切れ！'
          : '🛡 闇のバリアが邪魔だ！先に『☀️ 太陽ビーム』で焼き切れ！');
        game.emitFloatingText('🛡 先に太陽ビーム！', c.x, 3.2, c.z, '#d8b4fe', false);
      } else if (c.armorActive) {
        if (c.requiresLv3Tackle && lv < 3) {
          soundEngine.play('switchFail');
          game.callbacks.onBanner('💥 毒鎧が分厚い！『極・突進タックル(Lv.3)』が必要！');
          game.emitFloatingText('🛡 Lv.3タックルが必要', c.x, 2.8, c.z, '#e9d5ff', false);
        } else if (c.requiresLv2Tackle && lv < 2) {
          soundEngine.play('switchFail');
          game.callbacks.onBanner('💥 甲羅が硬い！『真・突進タックル(Lv.2)』が必要！');
          game.emitFloatingText('🛡 Lv.2タックルが必要', c.x, 2.8, c.z, '#fde047', false);
        } else {
          c.armorActive = false;
          c.gimmickShield = false;
          c.bossTimer = 0;
          applyBreak(game, c, lv >= 3 ? 3.2 : (lv >= 2 ? 2.9 : 2.6), { brokeGimmick: true, forceExtend: true });
          brokeArmor = true;
          soundEngine.play('shatter');
          game.spawnSlashEffect(4.8, lv >= 3 ? 0xc084fc : 0xf59e0b, c.x, c.z);
          game.emitFloatingText(c.requiresLv3Tackle ? '💥 毒鎧粉砕＆ブレイク！' : (c.requiresLv2Tackle ? '💥 鉄甲粉砕＆ブレイク！' : '💥 甲殻粉砕＆ブレイク！'), c.x, 3.2, c.z, '#facc15', true);
          if (c.spec.isBoss) {
            game.callbacks.onBanner('💥 鎧を粉砕してブレイク！今だ総攻撃を叩き込め！');
          }
        }
      } else if (!c.spec.isBoss) {
        c.stunTimer = lv >= 2 ? 1.8 : 1.4;
      }

      const res = game.applyDamageToCreature(c, game.effectiveAttack * dmgMult, lv >= 2 ? 22.0 : 18.0, {
        isTackle: true,
        tackleLv: lv,
        breakGimmick: brokeArmor,
        ignoreBackstab: true,
      });
      if (res.defeated) {
        game.creatures.splice(i, 1);
        game.handleCreatureDefeated(c);
      }
      if (lv >= 2) triggerTackleShockwave(game);
      game.timers.hitStop = 0.032;
    }
  }
}
