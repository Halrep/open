// 中ボス4種・ダンジョンボス4種・3段階最終ボス（大カラス王）の行動コントローラー
import { soundEngine } from '../sound.js';

function lerpAngle(a, b, t) {
  let diff = ((b - a) % (Math.PI * 2));
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

function setBossBreak(game, c, dur, forceExtend = false) {
  if (typeof game.applyBossBreak === 'function') {
    return game.applyBossBreak(c, dur, { brokeGimmick: true, forceExtend });
  }
  c.stunTimer = Math.max(c.stunTimer || 0, dur);
  return true;
}

function getBossArenaCenter(game) {
  return game.mapMode === 'bossArena' && game.bossArenaCtx
    ? game.bossArenaCtx.center
    : game.overworld?.bossArenaCenter;
}

function getBossElderTrees(game) {
  return game.mapMode === 'bossArena' && game.bossArenaCtx
    ? game.bossArenaCtx.elderTrees
    : (game.overworld?.elderTrees || []);
}

export function updateBossAI(game, c, dt) {
  c.breakImmuneTimer = Math.max(0, (c.breakImmuneTimer || 0) - dt);
  if (c.stunTimer > 0) {
    c.stunTimer = Math.max(0, c.stunTimer - dt);
    if (c.stunTimer === 0) {
      c.breakImmuneTimer = Math.max(c.breakImmuneTimer || 0, 2.5);
      c.breakDamageTaken = 0;
      c.bossTimer = Math.max(c.bossTimer || 0, 3.2);
    }
    c.rig.setAlertState('stunned');
    return;
  }

  const decoy = game.activeDecoy || game.moltHusk;
  const tx = decoy ? decoy.x : game.playerPos.x;
  const tz = decoy ? decoy.z : game.playerPos.z;
  const dx = tx - c.x;
  const dz = tz - c.z;
  const dist = Math.hypot(dx, dz);
  const nx = dist > 0.01 ? dx / dist : 0;
  const nz = dist > 0.01 ? dz / dist : -1;
  const spdMult = game.currentDifficulty.enemySpeedMult;

  if (c.isOverworldRematch && !c.spec.isFinalBoss && game.mapMode === 'overworld') {
    const homeDist = Math.hypot(game.playerPos.x - c.homeX, game.playerPos.z - c.homeZ);
    const engaged = c.hp < c.maxHP || c.enragedTriggered;
    if (!engaged && dist > 13.5) {
      c.rig.setAlertState(c.armorActive || c.darkBarrier || c.shadowVeil ? 'barrier' : null);
      return;
    }
    if (engaged && homeDist > 26) {
      c.resetGraceTimer = (c.resetGraceTimer || 0) + dt;
      if (c.resetGraceTimer >= 6.0) {
        c.hp = c.maxHP;
        c.x = c.homeX;
        c.z = c.homeZ;
        c.enragedTriggered = false;
        c.airborne = ['bossGreatSpider', 'bossGiantToad', 'bossEagleGeneral', 'bossMoonSpider', 'giantSeagull'].includes(c.spec.kind) || (c.spec.kind === 'bossTwinCrow' && c.twinRole === 'hover');
        c.highAltitude = ['bossGiantToad', 'bossEagleGeneral', 'bossMoonSpider'].includes(c.spec.kind);
        c.gimmickShield = ['bossBlueSnake', 'bossGiantToad', 'bossEagleGeneral', 'bossGreatMoth', 'bossMoonSpider', 'bossShadowOwl', 'giantMoray', 'giantSeagull'].includes(c.spec.kind) || (c.spec.kind === 'bossTwinCrow' && c.twinRole !== 'hover');
        c.darkBarrier = c.spec.kind === 'bossGoldenSnake' || c.spec.kind === 'bossMoonSpider' || c.spec.kind === 'bossOctopusMonk' || c.spec.kind === 'glowJelly';
        c.shadowVeil = c.spec.kind === 'bossGreatMoth' || c.spec.kind === 'bossShadowOwl';
        c.armorActive = c.spec.kind === 'bossQueenAnt' || c.spec.kind === 'bossHornetQueen' || c.spec.kind === 'bossVenomToad' || c.spec.kind === 'giantSandCrab' || c.spec.kind === 'bossHermitFortress' || c.spec.kind === 'bossSpinyLobster' || c.spec.kind === 'bossMantisShrimp';
        c.stunTimer = 0;
        c.breakImmuneTimer = 0;
        c.breakDamageTaken = 0;
        c.resetGraceTimer = 0;
        c.rig.setHP(1);
        if (game.clearBossCrystals && c.spec.kind === 'bossGoldenSnake') game.clearBossCrystals();
        c.crystalsInit = false;
      }
      c.rig.setAlertState(c.armorActive || c.darkBarrier || c.shadowVeil ? 'barrier' : null);
      return;
    }
    if (homeDist <= 26) {
      c.resetGraceTimer = 0;
    }
  }

  const isFinalEngaged = c.spec.isFinalBoss && (
    c.hp < c.maxHP || c.bossPhase > 1 || c.airborne || c.darkBarrier || (game.bossCrystals?.length || 0) > 0
  );
  if (dist > c.spec.aggroRadius + 4 && !c.spec.isMidBoss && game.mapMode === 'overworld') {
    if (c.spec.isFinalBoss) {
      if (checkWorldBossReset(game, c, dt)) return;
      if (!isFinalEngaged) {
        c.rig.setAlertState(c.armorActive || c.darkBarrier ? 'barrier' : null);
        return;
      }
    } else if (!c.isOverworldRematch) {
      c.rig.setAlertState(c.armorActive || c.darkBarrier ? 'barrier' : null);
      return;
    }
  }

  c.facing = lerpAngle(c.facing, Math.atan2(-nx, -nz), Math.min(1, dt * 8));

  switch (c.spec.kind) {
    case 'antCaptain':
      updateAntCaptain(game, c, tx, tz, dist, nx, nz, dt, spdMult);
      break;
    case 'venomSpider':
      updateVenomSpider(game, c, tx, tz, dist, nx, nz, dt, spdMult);
      break;
    case 'lavaCentipede':
      updateLavaCentipede(game, c, tx, tz, dist, nx, nz, dt, spdMult);
      break;
    case 'crowSentinel':
      updateCrowSentinel(game, c, tx, tz, dist, nx, nz, dt, spdMult);
      break;
    case 'bossQueenAnt':
      updateQueenAnt(game, c, tx, tz, dist, nx, nz, dt, spdMult);
      break;
    case 'bossGreatSpider':
      updateGreatSpider(game, c, tx, tz, dist, nx, nz, dt, spdMult);
      break;
    case 'bossBlueSnake':
      updateBlueSnake(game, c, tx, tz, dist, nx, nz, dt, spdMult);
      break;
    case 'bossTwinCrow':
      updateTwinCrow(game, c, tx, tz, dist, nx, nz, dt, spdMult);
      break;
    case 'bossCrowKing':
    case 'bossCrow':
      updateCrowKing(game, c, tx, tz, dist, nx, nz, dt, spdMult);
      break;
    // ワールド2 ボス群
    case 'giantMantis':
      updateGiantMantis(game, c, tx, tz, dist, nx, nz, dt, spdMult);
      break;
    case 'giantRiverCrab':
      updateGiantRiverCrab(game, c, tx, tz, dist, nx, nz, dt, spdMult);
      break;
    case 'viperCaptain':
      updateViperCaptain(game, c, tx, tz, dist, nx, nz, dt, spdMult);
      break;
    case 'falconTwin':
      updateFalconTwin(game, c, tx, tz, dist, nx, nz, dt, spdMult);
      break;
    case 'bossHornetQueen':
      updateHornetQueen(game, c, tx, tz, dist, nx, nz, dt, spdMult);
      break;
    case 'bossGiantToad':
      updateGiantToad(game, c, tx, tz, dist, nx, nz, dt, spdMult);
      break;
    case 'bossGoldenSnake':
      updateGoldenSnake(game, c, tx, tz, dist, nx, nz, dt, spdMult);
      break;
    case 'bossEagleGeneral':
      updateEagleGeneral(game, c, tx, tz, dist, nx, nz, dt, spdMult);
      break;
    case 'bossKiteKing':
      updateKiteKing(game, c, tx, tz, dist, nx, nz, dt, spdMult);
      break;
    // ワールド3 ボス群（PR 2: ⑨ほたるの洞・⑩毒キノコ沼）
    case 'lanternMoth':
      updateLanternMoth(game, c, tx, tz, dist, nx, nz, dt, spdMult);
      break;
    case 'bossGreatMoth':
      updateGreatMoth(game, c, tx, tz, dist, nx, nz, dt, spdMult);
      break;
    case 'sporeToad':
      updateSporeToad(game, c, tx, tz, dist, nx, nz, dt, spdMult);
      break;
    case 'bossVenomToad':
      updateVenomToad(game, c, tx, tz, dist, nx, nz, dt, spdMult);
      break;
    // ワールド3 ボス群（PR 3: ⑪古木の迷路・⑫月の祭壇）
    case 'elderSpider':
      updateElderSpider(game, c, tx, tz, dist, nx, nz, dt, spdMult);
      break;
    case 'bossMoonSpider':
      updateMoonSpider(game, c, tx, tz, dist, nx, nz, dt, spdMult);
      break;
    case 'duskOwl':
      updateDuskOwl(game, c, tx, tz, dist, nx, nz, dt, spdMult);
      break;
    case 'bossShadowOwl':
      updateShadowOwl(game, c, tx, tz, dist, nx, nz, dt, spdMult);
      break;
    case 'bossOwlKing':
      updateOwlKing(game, c, tx, tz, dist, nx, nz, dt, spdMult);
      break;
    // ワールド4 ボス群（PR2: ⑬ヤドカリ砦・⑭潮だまり回廊）
    case 'giantSandCrab':
      updateGiantSandCrab(game, c, tx, tz, dist, nx, nz, dt, spdMult);
      break;
    case 'bossHermitFortress':
      updateHermitFortress(game, c, tx, tz, dist, nx, nz, dt, spdMult);
      break;
    case 'giantMoray':
      updateGiantMoray(game, c, tx, tz, dist, nx, nz, dt, spdMult);
      break;
    case 'bossOctopusMonk':
      updateOctopusMonk(game, c, tx, tz, dist, nx, nz, dt, spdMult);
      break;
    // ワールド4 ボス群（PR3: ⑮真珠窟・⑯古灯台の石段）
    case 'glowJelly':
      updateGlowJelly(game, c, tx, tz, dist, nx, nz, dt, spdMult);
      break;
    case 'bossSpinyLobster':
      updateSpinyLobster(game, c, tx, tz, dist, nx, nz, dt, spdMult);
      break;
    case 'giantSeagull':
      updateGiantSeagull(game, c, tx, tz, dist, nx, nz, dt, spdMult);
      break;
    case 'bossMantisShrimp':
      updateMantisShrimp(game, c, tx, tz, dist, nx, nz, dt, spdMult);
      break;
    case 'bossRockCrabKing':
      updateRockCrabKing(game, c, tx, tz, dist, nx, nz, dt, spdMult);
      break;
    default:
      break;
  }
}

const WORLD_BOSS_RESET_DIST = 36;
const WORLD_BOSS_RESET_GRACE = 8.0;
const WORLD_BOSS_LEASH_RADIUS = 24;

function chaseMove(game, c, nx, nz, speed, dt) {
  const next = game.resolveMovement(c.x, c.z, nx * speed * dt, nz * speed * dt, c.spec.radius);
  if (c.spec.isFinalBoss && game.mapMode === 'overworld' && game.overworld?.bossArenaCenter) {
    const bc = game.overworld.bossArenaCenter;
    const bx = next.x - bc.x;
    const bz = next.z - bc.z;
    const bd = Math.hypot(bx, bz);
    if (bd > WORLD_BOSS_LEASH_RADIUS) {
      c.x = bc.x + (bx / bd) * WORLD_BOSS_LEASH_RADIUS;
      c.z = bc.z + (bz / bd) * WORLD_BOSS_LEASH_RADIUS;
      return;
    }
  } else if (c.isOverworldRematch && !c.spec.isFinalBoss && game.mapMode === 'overworld') {
    const hx = next.x - c.homeX;
    const hz = next.z - c.homeZ;
    const hd = Math.hypot(hx, hz);
    if (hd > 18) {
      c.x = c.homeX + (hx / hd) * 18;
      c.z = c.homeZ + (hz / hd) * 18;
      return;
    }
  }
  c.x = next.x;
  c.z = next.z;
}

function checkWorldBossReset(game, c, dt = 0) {
  if (game.mapMode !== 'overworld' || !game.overworld?.bossArenaCenter) return false;
  const bc = game.overworld.bossArenaCenter;
  const pDist = Math.hypot(game.playerPos.x - bc.x, game.playerPos.z - bc.z);
  if (pDist <= WORLD_BOSS_RESET_DIST) {
    c.resetGraceTimer = 0;
    c.resetWarned = false;
    return false;
  }

  const isEngaged = c.hp < c.maxHP || c.bossPhase > 1 || c.airborne || c.darkBarrier || (game.bossCrystals?.length || 0) > 0;
  if (!isEngaged) {
    c.resetGraceTimer = 0;
    c.resetWarned = false;
    c.rig.setAlertState(c.armorActive || c.shadowVeil ? 'barrier' : null);
    return true;
  }

  c.resetGraceTimer = (c.resetGraceTimer || 0) + dt;
  if (!c.resetWarned) {
    c.resetWarned = true;
    game.callbacks.onBanner('⚠️ ボスから離れすぎています！8秒以内に戻らないと体力が回復します');
  }

  // 猶予中は即全快させず、アリーナ中央へゆっくり戻りながら待機
  if (c.resetGraceTimer < WORLD_BOSS_RESET_GRACE) {
    const toCx = bc.x - c.x;
    const toCz = bc.z - c.z;
    const cd = Math.hypot(toCx, toCz);
    if (cd > 1.2 && !c.airborne) {
      const step = Math.min(cd, 4.0 * dt);
      c.x += (toCx / cd) * step;
      c.z += (toCz / cd) * step;
    }
    c.rig.setAlertState(c.armorActive || c.darkBarrier || c.shadowVeil ? 'barrier' : null);
    return true;
  }

  c.hp = c.maxHP;
  c.bossPhase = 1;
  c.bossTimer = 0;
  c.resetGraceTimer = 0;
  c.resetWarned = false;
  c.airborne = false;
  c.highAltitude = false;
  c.moonInvuln = false;
  c.diveState = null;
  c.shadowVeil = c.spec.kind === 'bossOwlKing';
  c.darkBarrier = false;
  c.gimmickShield = c.spec.kind === 'bossOwlKing';
  c.armorActive = c.spec.kind !== 'bossOwlKing';
  c.stunTimer = 0;
  c.breakImmuneTimer = 0;
  c.breakDamageTaken = 0;
  c.requiresLv2Tackle = c.spec.kind === 'bossKiteKing';
  c.requiresLv2Beam = false;
  c.enragedTriggered = false;
  c.x = bc.x;
  c.z = bc.z;
  c.rig.setHP(1);
  if (c.rig.bossAuraMesh) c.rig.bossAuraMesh.visible = false;
  if (game.clearBossCrystals) game.clearBossCrystals();
  game.clearAllHazards();
  game.callbacks.onBanner('⚠️ 長時間アリーナから離れたため、ボスの体力が全快した！');
  c.rig.setAlertState(c.armorActive || c.shadowVeil ? 'barrier' : null);
  return true;
}

function spawnArenaCrystals(game, cx, cz, cursed) {
  if (!game.spawnBossCrystal) return;
  if (game.clearBossCrystals) game.clearBossCrystals();
  game.spawnBossCrystal(cx - 5.2, cz + 3.2, { cursed });
  game.spawnBossCrystal(cx + 5.2, cz + 3.2, { cursed });
}

function updateAntCaptain(game, c, tx, tz, dist, nx, nz, dt, spdMult) {
  c.rig.setAlertState(c.armorActive ? 'barrier' : null);
  c.bossTimer += dt;
  if (!c.armorActive && c.bossTimer > 7.5) {
    c.armorActive = true;
    c.bossTimer = 0;
  }
  if (dist <= c.spec.attackRange + 0.6 && c.attackCd <= 0) {
    c.telegraphLeft = 0.9;
    game.spawnEnemyTelegraph(c, tx, tz, 2.5, 0xf97316);
  } else {
    chaseMove(game, c, nx, nz, c.spec.speed * spdMult, dt);
  }
}

function updateVenomSpider(game, c, tx, tz, dist, nx, nz, dt, spdMult) {
  c.rig.setAlertState(null);
  if (c.attackCd <= 0 && dist <= 9.5) {
    c.bossAttackCount++;
    if (c.bossAttackCount % 2 === 1) {
      c.attackCd = 2.6;
      game.spawnHazard(tx, tz, 2.4, 0.85, c.effectiveAttack * 0.75, 0x4ade80, { linger: 3.8, slow: true });
      soundEngine.play('bossWarning');
      game.emitFloatingText('☠️ 毒だまり！', c.x, 2.4, c.z, '#4ade80', false);
      return;
    }
    c.telegraphLeft = 0.9;
    game.spawnEnemyTelegraph(c, tx, tz, 2.6, 0xa855f7);
    return;
  }
  chaseMove(game, c, nx, nz, c.spec.speed * spdMult, dt);
}

function updateLavaCentipede(game, c, tx, tz, dist, nx, nz, dt, spdMult) {
  c.rig.setAlertState(null);
  c.bossTimer += dt;
  if (c.bossTimer >= 2.2) {
    c.bossTimer = 0;
    game.spawnHazard(c.x, c.z, 1.9, 0.55, c.effectiveAttack * 0.65, 0xf97316, { linger: 3.0 });
  }
  if (dist <= c.spec.attackRange + 0.5 && c.attackCd <= 0) {
    c.telegraphLeft = 0.82;
    game.spawnEnemyTelegraph(c, tx, tz, 2.8, 0xef4444);
  } else {
    chaseMove(game, c, nx, nz, c.spec.speed * spdMult * 1.05, dt);
  }
}

function updateCrowSentinel(game, c, tx, tz, dist, nx, nz, dt, spdMult) {
  c.rig.setAlertState(null);
  if (c.attackCd <= 0) {
    c.bossAttackCount++;
    if (c.bossAttackCount % 2 === 0) {
      c.attackCd = 2.7;
      game.spawnHazard(tx, tz, 2.2, 0.85, c.effectiveAttack * 0.8, 0xa855f7);
      game.spawnHazard(tx + 2.8, tz, 1.9, 1.15, c.effectiveAttack * 0.75, 0xa855f7);
      soundEngine.play('bossWarning');
      return;
    }
    c.telegraphLeft = 0.88;
    game.spawnEnemyTelegraph(c, tx, tz, 2.8, 0xef4444);
    return;
  }
  chaseMove(game, c, nx, nz, c.spec.speed * spdMult, dt);
}

// ============================================================
// ワールド1 ダンジョンボス4種（ゴリ押し不可・技＆ギミック必須）
// ============================================================
function updateQueenAnt(game, c, tx, tz, dist, nx, nz, dt, spdMult) {
  const enraged = c.hp <= c.maxHP * 0.65;
  if (enraged && !c.enragedTriggered) {
    c.enragedTriggered = true;
    c.armorActive = true;
    c.bossTimer = 0;
    if (c.rig.bossAuraMesh) c.rig.bossAuraMesh.visible = true;
    soundEngine.play('bossEnrage');
    game.callbacks.onBanner('👑 女王アリが怒りで硬化！『💥 タックル』か『🪨 転がる岩を弾き飛ばして』砕け！');
    game.emitFloatingText('🛡 硬質甲殻！', c.x, 3.2, c.z, '#facc15', true);
  }

  // ブレイク終了後、一定時間で甲殻を再生
  if (!c.armorActive) {
    c.bossTimer += dt;
    if (c.bossTimer >= 4.5) {
      c.armorActive = true;
      c.bossTimer = 0;
      game.emitFloatingText('🛡 甲殻再生！タックルか岩！', c.x, 3.2, c.z, '#facc15', true);
    }
  }
  c.rig.setAlertState(c.armorActive ? 'barrier' : null);

  // 兵隊アリを最大2体召喚（地上ではプレイヤー接近時のみ）
  c.summonCd = (c.summonCd ?? 9.5) - dt;
  const minions = game.creatures.filter((m) => m.spec.kind === 'soldierAnt').length;
  if (c.summonCd <= 0 && minions < 2 && c.summonCount < 5 && (game.mapMode !== 'overworld' || dist <= 18)) {
    c.summonCd = 11.5;
    c.summonCount++;
    game.spawnCreature('soldierAnt', c.x + 2.5, c.z, 1.2);
    game.emitFloatingText('🐜 兵隊アリ召喚！', c.x, 3.0, c.z, '#fb923c', false);
  }

  if (c.attackCd <= 0) {
    c.bossAttackCount++;
    if (c.bossAttackCount % 3 === 0) {
      c.attackCd = 2.5;
      game.spawnHazard(c.x, c.z, 4.4, 1.05, c.effectiveAttack * 0.9, 0xd97706);
      soundEngine.play('bossWarning');
      return;
    }
    c.telegraphLeft = enraged ? 0.85 : 1.02;
    game.spawnEnemyTelegraph(c, tx, tz, 3.2, 0xef4444);
    return;
  }
  chaseMove(game, c, nx, nz, c.spec.speed * spdMult, dt);
}

function updateGreatSpider(game, c, tx, tz, dist, nx, nz, dt, spdMult) {
  c.bossTimer += dt;
  // 飛行（高い巣）からは自動着地しない！舌フックで引きずり下ろすまで降りない
  if (c.airborne) {
    c.rig.setAlertState('hookTarget');
    if (c.attackCd <= 0) {
      c.attackCd = 1.85;
      game.spawnHazard(tx, tz, 2.6, 0.85, c.effectiveAttack * 0.85, 0x4ade80, { linger: 3.0, slow: true });
      game.emitFloatingText('🕸️ 毒糸弾！舌フックで落とせ！', c.x, 5.2, c.z, '#f472b6', false);
    }
    return;
  }

  c.rig.setAlertState(null);
  if (c.bossTimer >= 4.5) {
    c.airborne = true;
    c.bossTimer = 0;
    soundEngine.play('bossEnrage');
    game.callbacks.onBanner('🕸️ 大ジョロウグモが高い巣に上がった！『👅 舌フック』で引きずり下ろせ！');
    return;
  }

  if (c.attackCd <= 0) {
    c.bossAttackCount++;
    if (c.bossAttackCount % 2 === 1) {
      c.attackCd = 2.3;
      game.spawnHazard(tx, tz, 2.8, 0.85, c.effectiveAttack * 0.72, 0xa855f7, { linger: 3.5, slow: true });
      return;
    }
    c.telegraphLeft = 0.88;
    game.spawnEnemyTelegraph(c, tx, tz, 3.0, 0xef4444);
    return;
  }
  chaseMove(game, c, nx, nz, c.spec.speed * spdMult, dt);
}

function updateBlueSnake(game, c, tx, tz, dist, nx, nz, dt, spdMult) {
  c.bossTimer += dt;
  if (c.burrowed) {
    c.gimmickShield = true;
    chaseMove(game, c, nx, nz, c.spec.speed * spdMult * 1.45, dt);
    if (Math.random() < 0.35) game.spawnVoxelBurst(c.x, c.z, 0xb45309, 1);
    if (c.bossTimer >= 3.2 || dist < 2.2) {
      c.bossTimer = 0;
      c.telegraphLeft = 0.92;
      game.spawnEnemyTelegraph(c, c.x, c.z, 3.8, 0xef4444);
      soundEngine.play('bossWarning');
      game.emitFloatingText('⚠️ 突き上げ注意！太陽ビーム！', c.x, 2.2, c.z, '#f97316', true);
    }
    return;
  }

  // ブレイク後しばらくすると潜って硬質ウロコを再生
  if (!c.gimmickShield && c.bossTimer >= 4.5) {
    c.bossTimer = 0;
    c.burrowed = true;
    c.gimmickShield = true;
    c.rig.body.visible = false;
    if (c.rig.moundMesh) c.rig.moundMesh.visible = true;
    game.callbacks.onBanner('🐍 アオダイショウが潜りウロコを硬化！『☀️ 太陽ビーム』で焼き出せ！');
    return;
  }
  if (c.gimmickShield && c.bossTimer >= 7.5) {
    c.bossTimer = 0;
    c.burrowed = true;
    c.rig.body.visible = false;
    if (c.rig.moundMesh) c.rig.moundMesh.visible = true;
    game.callbacks.onBanner('🐍 アオダイショウが潜った！『☀️ 太陽ビーム』で引きずり出せ！');
    return;
  }

  c.rig.setAlertState(c.gimmickShield ? 'barrier' : null);

  if (c.attackCd <= 0) {
    c.telegraphLeft = 0.85;
    game.spawnEnemyTelegraph(c, tx, tz, 3.4, 0x0d9488);
    return;
  }
  chaseMove(game, c, nx, nz, c.spec.speed * spdMult, dt);
}

function updateTwinCrow(game, c, tx, tz, dist, nx, nz, dt, spdMult) {
  c.bossTimer += dt;
  const partner = game.creatures.find((other) => other !== c && other.spec.kind === 'bossTwinCrow');
  const enraged = !partner || c.hp <= c.maxHP * 0.55;

  // 抜け殻デコイに接近したら騙されてブレイク！
  if (game.moltHusk && !c.airborne) {
    const hd = Math.hypot(c.x - game.moltHusk.x, c.z - game.moltHusk.z);
    if (hd <= 2.6) {
      c.gimmickShield = false;
      setBossBreak(game, c, 2.4);
      c.bossTimer = 0;
      soundEngine.play('shatter');
      game.spawnSlashEffect(4.0, 0xc084fc, c.x, c.z);
      game.emitFloatingText('🌑 抜け殻に騙された！ブレイク！', c.x, 3.2, c.z, '#d8b4fe', true);
      game.detonateMoltHusk();
      return;
    }
  }

  // ホバー側（または残り1体時の飛翔）：自動着地しない！舌フックで落とす！
  if (c.airborne) {
    c.rig.setAlertState('hookTarget');
    if (c.attackCd <= 0) {
      c.attackCd = 2.1;
      game.spawnHazard(tx, tz, 2.4, 0.85, c.effectiveAttack * 0.85, 0xa855f7);
    }
    return;
  }

  // 2体生存中、相方が飛んでいる間は地上カラスに影リンク障壁が張られる
  if (partner && partner.airborne && !c.gimmickShield && c.bossTimer >= 4.0) {
    c.gimmickShield = true;
    game.emitFloatingText('🛡 影リンク障壁！', c.x, 3.1, c.z, '#d8b4fe', false);
  }
  if (!partner && !c.airborne && c.bossTimer >= 5.5) {
    c.airborne = true;
    c.bossTimer = 0;
    game.callbacks.onBanner('🐦‍⬛ 最後の1羽が舞い上がった！『👅 舌フック』で引きずり下ろせ！');
    return;
  }
  if (partner && c.twinRole === 'hover' && c.bossTimer >= 4.8) {
    c.airborne = true;
    c.bossTimer = 0;
    if (partner) partner.gimmickShield = true;
    game.callbacks.onBanner('🐦‍⬛ 双子カラスが影リンク！空のカラスを『👅 舌フック』か、地上に『🌑 脱皮デコイ』を食わせろ！');
    return;
  }

  c.rig.setAlertState(c.gimmickShield ? 'barrier' : null);

  if (enraged && c.novaCd <= 0) {
    c.novaCd = 12.0;
    game.spawnHazard(c.x, c.z, 8.2, 2.0, c.effectiveAttack * 1.15, 0x7c3aed, { isDarkNova: true });
    soundEngine.play('bossWarning');
    game.callbacks.onBanner('⚠️ 闇の波動！『🌑 脱皮ステルス』ですり抜けろ！');
    return;
  }
  c.novaCd = Math.max(0, c.novaCd - dt);

  if (c.attackCd <= 0) {
    c.telegraphLeft = 0.82;
    game.spawnEnemyTelegraph(c, tx, tz, 3.0, 0xef4444);
    return;
  }
  chaseMove(game, c, nx, nz, c.spec.speed * spdMult, dt);
}

// ============================================================
// ワールド1 最終ボス：大カラス王（4技総動員＋石柱激突＋闇水晶）
// ============================================================
function updateCrowKing(game, c, tx, tz, dist, nx, nz, dt, spdMult) {
  if (checkWorldBossReset(game, c, dt)) return;

  const ratio = c.hp / Math.max(1, c.maxHP);
  const bc = getBossArenaCenter(game);

  // フェーズ判定：第1 (100-66%) → 第2 (66-33%) → 第3 (33-0%)
  if (ratio <= 0.33 && c.bossPhase < 3) {
    c.bossPhase = 3;
    c.airborne = false;
    c.darkBarrier = true;
    c.armorActive = true;
    c.darkBarrierTimer = 0;
    c.bossTimer = 0;
    c.novaCd = 8.5;
    if (game.clearBossCrystals) game.clearBossCrystals();
    if (c.rig.bossAuraMesh) c.rig.bossAuraMesh.visible = true;
    soundEngine.play('bossEnrage');
    game.cameraShake = 0.55;
    game.spawnSlashEffect(7.0, 0x9333ea, c.x, c.z);
    game.callbacks.onBanner('🌑 最終形態！『☀️ 太陽ビーム』で闇バリア →『💥 タックル』で鎧を砕け！');
    game.emitFloatingText('🌑 第3形態：闇バリア＋鉄甲！', c.x, 4.2, c.z, '#d8b4fe', true);
  } else if (ratio <= 0.66 && c.bossPhase < 2) {
    c.bossPhase = 2;
    c.armorActive = false;
    c.airborne = true;
    c.bossTimer = 0;
    spawnArenaCrystals(game, bc.x, bc.z, false);
    if (c.rig.bossAuraMesh) c.rig.bossAuraMesh.visible = true;
    soundEngine.play('bossEnrage');
    game.cameraShake = 0.45;
    game.callbacks.onBanner('🐦‍⬛ 第2形態！『☀️ 太陽ビーム』で闇の水晶を砕き『👅 舌フック』で落とせ！');
    game.emitFloatingText('🕊️ 飛翔＆闇の水晶！', c.x, 4.4, c.z, '#f472b6', true);
  }

  // 第1形態：硬質鎧（タックル OR 石柱激突で砕く）
  if (c.bossPhase === 1) {
    if (!c.armorActive) {
      c.bossTimer += dt;
      if (c.bossTimer >= 4.5) {
        c.armorActive = true;
        c.bossTimer = 0;
        game.emitFloatingText('🛡 闇の甲殻再生！タックルか石柱激突！', c.x, 4.0, c.z, '#facc15', true);
      }
    }
    c.rig.setAlertState(c.armorActive ? 'barrier' : null);
  }

  // 第2形態：飛行＋闇の水晶（自動着地なし！水晶を太陽ビームで破壊→舌フックで落とす）
  if (c.bossPhase === 2) {
    c.bossTimer += dt;
    if (c.airborne) {
      const crystalCount = game.bossCrystals?.length || 0;
      c.rig.setAlertState(crystalCount > 0 ? 'barrier' : 'hookTarget');
      // 水晶が残っている間は最大HPに応じた速度で回復
      if (crystalCount > 0 && c.hp < c.maxHP) {
        c.hp = Math.min(c.maxHP, c.hp + Math.max(18, Math.round(c.maxHP * 0.008)) * dt);
        c.rig.setHP(c.hp / c.maxHP);
      }
      const orbitA = game.animClock * 0.72;
      c.x = bc.x + Math.cos(orbitA) * 4.5;
      c.z = bc.z + Math.sin(orbitA) * 4.5;
      if (c.attackCd <= 0) {
        c.attackCd = 2.0;
        spawnFeatherFan(game, tx, tz, c.effectiveAttack * 0.8, 3);
        soundEngine.play('bossWarning');
      }
      return;
    }
    // 引きずり下ろされてブレイク終了後、再び舞い上がり水晶を再召喚
    if (c.bossTimer > 5.0) {
      c.airborne = true;
      c.bossTimer = 0;
      spawnArenaCrystals(game, bc.x, bc.z, false);
      game.callbacks.onBanner('🐦‍⬛ 大カラス王が再び舞い上がり闇の水晶を展開！『☀️ ビーム』→『👅 フック』だ！');
      return;
    }
    c.rig.setAlertState(null);
  }

  // 第3形態：闇のバリア＋鎧再生＋必殺・闇の嵐（脱皮ステルス回避＆デコイ誘引）
  if (c.bossPhase === 3) {
    // 抜け殻デコイに近づいたら騙されて鎧解除＆ブレイク！
    if (game.moltHusk && !c.darkBarrier) {
      const hd = Math.hypot(c.x - game.moltHusk.x, c.z - game.moltHusk.z);
      if (hd <= 2.7) {
        c.armorActive = false;
        setBossBreak(game, c, 2.4);
        c.bossTimer = 0;
        soundEngine.play('shatter');
        game.spawnSlashEffect(4.4, 0xc084fc, c.x, c.z);
        game.emitFloatingText('🌑 抜け殻に騙された！隙あり！', c.x, 4.0, c.z, '#d8b4fe', true);
        game.detonateMoltHusk();
        return;
      }
    }

    c.rig.setAlertState(c.darkBarrier || c.armorActive ? 'barrier' : null);
    if (!c.darkBarrier && !c.armorActive) {
      c.bossTimer += dt;
      if (c.bossTimer >= 6.0) {
        c.darkBarrier = true;
        c.armorActive = true;
        c.bossTimer = 0;
        game.emitFloatingText('🛡 バリア＆鎧再生！太陽ビーム→タックル！', c.x, 4.0, c.z, '#d8b4fe', true);
      }
    }
    c.novaCd -= dt;
    if (c.novaCd <= 0) {
      c.novaCd = 12.0;
      game.spawnHazard(bc.x, bc.z, 9.8, 2.2, c.effectiveAttack * 1.4, 0x7c3aed, { isDarkNova: true });
      soundEngine.play('bossWarning');
      game.callbacks.onBanner('⚠️ 必殺・闇の嵐！『🌑 脱皮ステルス』ですり抜けろ！');
      return;
    }
  }

  // 共通攻撃（羽根の雨＆急降下予兆）
  if (c.attackCd <= 0) {
    c.bossAttackCount++;
    if (c.bossAttackCount % 2 === 1 && dist <= 13) {
      c.attackCd = c.bossPhase === 3 ? 2.1 : 2.4;
      spawnFeatherFan(game, tx, tz, c.effectiveAttack * 0.82, c.bossPhase === 1 ? 5 : 4);
      soundEngine.play('bossWarning');
      game.emitFloatingText('🪶 羽根の嵐！', c.x, 4.0, c.z, '#c084fc', false);
      return;
    }
    if (dist <= c.spec.attackRange + 1.5) {
      c.telegraphLeft = c.bossPhase === 3 ? 0.72 : (c.bossPhase === 2 ? 0.82 : 0.96);
      game.spawnEnemyTelegraph(c, tx, tz, 3.8, 0xef4444);
      return;
    }
  }
  chaseMove(game, c, nx, nz, c.spec.speed * spdMult * (c.bossPhase === 3 ? 1.15 : 1.0), dt);
}

function spawnFeatherFan(game, tx, tz, damage, count, colorHex = 0xa855f7) {
  for (let i = 0; i < count; i++) {
    const ang = (i * Math.PI * 2) / Math.max(1, count) + game.animClock * 0.5;
    const rad = i === 0 ? 0 : 3.2;
    game.spawnHazard(tx + Math.cos(ang) * rad, tz + Math.sin(ang) * rad, 2.25, 0.88 + i * 0.2, damage, colorHex);
  }
}

// ============================================================
// ワールド2 中ボス4種・ダンジョンボス4種・3段階最終ボス（大トンビ王）
// ============================================================
function updateGiantMantis(game, c, tx, tz, dist, nx, nz, dt, spdMult) {
  c.rig.setAlertState(c.armorActive ? 'barrier' : null);
  c.bossTimer += dt;
  if (!c.armorActive && c.bossTimer > 8.5) {
    c.armorActive = true;
    c.bossTimer = 0;
  }
  if (dist <= c.spec.attackRange + 0.8 && c.attackCd <= 0) {
    c.bossAttackCount++;
    if (c.bossAttackCount % 2 === 0) {
      c.attackCd = 2.1;
      game.spawnHazard(tx, tz, 2.4, 0.78, c.effectiveAttack * 0.9, 0x10b981);
      game.spawnHazard(tx + nx * 2.2, tz + nz * 2.2, 2.0, 1.05, c.effectiveAttack * 0.85, 0x10b981);
      soundEngine.play('bossWarning');
      return;
    }
    c.telegraphLeft = 0.72;
    game.spawnEnemyTelegraph(c, tx, tz, 2.8, 0x10b981);
  } else {
    chaseMove(game, c, nx, nz, c.spec.speed * spdMult, dt);
  }
}

function updateGiantRiverCrab(game, c, tx, tz, dist, nx, nz, dt, spdMult) {
  c.rig.setAlertState(c.armorActive ? 'barrier' : null);
  c.bossTimer += dt;
  if (!c.armorActive && c.bossTimer > 9.0) {
    c.armorActive = true;
    c.requiresLv2Tackle = true;
    c.bossTimer = 0;
  }
  if (c.attackCd <= 0) {
    c.bossAttackCount++;
    if (c.bossAttackCount % 2 === 1 && dist <= 10.0) {
      c.attackCd = 2.4;
      game.spawnHazard(tx, tz, 2.6, 0.82, c.effectiveAttack * 0.82, 0x0ea5e9, { linger: 3.2, slow: true });
      soundEngine.play('bossWarning');
      game.emitFloatingText('💧 泡の渦！', c.x, 2.5, c.z, '#38bdf8', false);
      return;
    }
    c.telegraphLeft = 0.84;
    game.spawnEnemyTelegraph(c, tx, tz, 3.1, 0x0284c7);
    return;
  }
  chaseMove(game, c, nx, nz, c.spec.speed * spdMult, dt);
}

function updateViperCaptain(game, c, tx, tz, dist, nx, nz, dt, spdMult) {
  c.bossTimer += dt;
  if (c.burrowed) {
    chaseMove(game, c, nx, nz, c.spec.speed * spdMult * 1.5, dt);
    if (Math.random() < 0.35) game.spawnVoxelBurst(c.x, c.z, 0xfacc15, 1);
    if (c.bossTimer >= 3.0 || dist < 2.2) {
      c.bossTimer = 0;
      c.telegraphLeft = 0.85;
      game.spawnEnemyTelegraph(c, c.x, c.z, 3.6, 0xfacc15);
      soundEngine.play('thunder');
      game.emitFloatingText('⚡ 雷の突き上げ！', c.x, 2.4, c.z, '#fde047', true);
    }
    return;
  }
  c.rig.setAlertState(null);
  if (c.bossTimer >= 8.5) {
    c.bossTimer = 0;
    c.burrowed = true;
    c.rig.body.visible = false;
    if (c.rig.moundMesh) c.rig.moundMesh.visible = true;
    game.callbacks.onBanner('🐍 マムシの大将が潜った！『☀️ 太陽ビーム』で引きずり出せ！');
    return;
  }
  if (c.attackCd <= 0) {
    c.bossAttackCount++;
    if (c.bossAttackCount % 2 === 0) {
      c.attackCd = 2.1;
      game.spawnHazard(tx, tz, 2.3, 0.82, c.effectiveAttack * 0.85, 0xfacc15, { linger: 2.6 });
      soundEngine.play('thunder');
      return;
    }
    c.telegraphLeft = 0.78;
    game.spawnEnemyTelegraph(c, tx, tz, 3.0, 0xf59e0b);
    return;
  }
  chaseMove(game, c, nx, nz, c.spec.speed * spdMult, dt);
}

function updateFalconTwin(game, c, tx, tz, dist, nx, nz, dt, spdMult) {
  c.bossTimer += dt;
  const enraged = c.hp <= c.maxHP * 0.5;
  if (c.airborne) {
    c.rig.setAlertState('hookTarget');
    if (c.attackCd <= 0) {
      c.attackCd = 1.9;
      spawnFeatherFan(game, tx, tz, c.effectiveAttack * 0.8, 3, 0x38bdf8);
      soundEngine.play('bossWarning');
    }
    if (c.bossTimer >= 6.5) {
      c.airborne = false;
      c.highAltitude = false;
      c.bossTimer = 0;
    }
    return;
  }
  c.rig.setAlertState(null);
  if (c.twinRole === 'hover' && c.bossTimer >= 8.5) {
    c.airborne = true;
    c.highAltitude = true;
    c.bossTimer = 0;
    game.emitFloatingText('👅 真・舌フックで落とせ！', c.x, 3.5, c.z, '#f472b6', false);
    return;
  }
  if (enraged && c.novaCd <= 0) {
    c.novaCd = 12.5;
    game.spawnHazard(c.x, c.z, 8.2, 2.0, c.effectiveAttack * 1.15, 0xf97316, { isDarkNova: true, requiresLv2Stealth: true });
    soundEngine.play('windGust');
    game.callbacks.onBanner('🌪️ 嵐の波動！『🌑 真・脱皮ステルス(Lv.2)』ですり抜けろ！');
    return;
  }
  c.novaCd = Math.max(0, c.novaCd - dt);
  if (c.attackCd <= 0) {
    c.telegraphLeft = 0.72;
    game.spawnEnemyTelegraph(c, tx, tz, 3.0, 0x38bdf8);
    return;
  }
  chaseMove(game, c, nx, nz, c.spec.speed * spdMult, dt);
}

function updateHornetQueen(game, c, tx, tz, dist, nx, nz, dt, spdMult) {
  const enraged = c.hp <= c.maxHP * 0.65;
  if (enraged && !c.enragedTriggered) {
    c.enragedTriggered = true;
    c.armorActive = true;
    c.requiresLv2Tackle = true;
    c.bossTimer = 0;
    if (c.rig.bossAuraMesh) c.rig.bossAuraMesh.visible = true;
    soundEngine.play('bossEnrage');
    game.callbacks.onBanner('👑 オオスズメバチ女王が鉄針の殻を展開！『💥 真・突進タックル(Lv.2)』で砕け！');
    game.emitFloatingText('🛡 鉄殻展開！', c.x, 3.4, c.z, '#facc15', true);
  }
  if (!c.armorActive) {
    c.bossTimer += dt;
    if (c.bossTimer >= 4.5) {
      c.armorActive = true;
      c.requiresLv2Tackle = true;
      c.bossTimer = 0;
      game.emitFloatingText('🛡 鉄殻再生！真・タックル！', c.x, 3.4, c.z, '#facc15', true);
    }
  }
  c.rig.setAlertState(c.armorActive ? 'barrier' : null);

  c.summonCd = (c.summonCd ?? 9.5) - dt;
  const minions = game.creatures.filter((m) => m.spec.kind === 'hornetScout').length;
  if (c.summonCd <= 0 && minions < 2 && c.summonCount < 5 && (game.mapMode !== 'overworld' || dist <= 18)) {
    c.summonCd = 11.0;
    c.summonCount++;
    game.spawnCreature('hornetScout', c.x + 2.6, c.z, 1.2);
    game.emitFloatingText('🐝 スズメバチ兵召喚！', c.x, 3.0, c.z, '#facc15', false);
  }

  if (c.attackCd <= 0) {
    c.bossAttackCount++;
    if (c.bossAttackCount % 2 === 1) {
      c.attackCd = enraged ? 1.9 : 2.3;
      spawnFeatherFan(game, tx, tz, c.effectiveAttack * 0.85, enraged ? 5 : 4, 0xf59e0b);
      soundEngine.play('bossWarning');
      return;
    }
    c.telegraphLeft = enraged ? 0.72 : 0.88;
    game.spawnEnemyTelegraph(c, tx, tz, 3.2, 0xef4444);
    return;
  }
  chaseMove(game, c, nx, nz, c.spec.speed * spdMult, dt);
}

function updateGiantToad(game, c, tx, tz, dist, nx, nz, dt, spdMult) {
  c.bossTimer += dt;
  // 高い岩場からは自動着地しない！真・舌フック(Lv.2)必須
  if (c.airborne) {
    c.rig.setAlertState('hookTarget');
    if (c.attackCd <= 0) {
      c.attackCd = 1.75;
      game.spawnHazard(tx, tz, 2.9, 0.85, c.effectiveAttack * 0.85, 0x22c55e, { linger: 3.6, slow: true });
      game.emitFloatingText('🐸 猛毒弾！真・舌フックで落とせ！', c.x, 5.4, c.z, '#f472b6', false);
    }
    return;
  }
  c.rig.setAlertState(c.gimmickShield ? 'barrier' : null);
  if (c.bossTimer >= 4.5) {
    c.airborne = true;
    c.highAltitude = true;
    c.gimmickShield = true;
    c.bossTimer = 0;
    soundEngine.play('bossEnrage');
    game.callbacks.onBanner('🐸 大ヒキガエルが高い岩場へ跳んだ！『👅 真・舌フック(Lv.2)』で引きずり下ろせ！');
    return;
  }
  if (c.attackCd <= 0) {
    c.bossAttackCount++;
    if (c.bossAttackCount % 2 === 1) {
      c.attackCd = 2.2;
      game.spawnHazard(tx, tz, 3.2, 0.85, c.effectiveAttack * 0.78, 0x0ea5e9, { linger: 3.8, slow: true });
      return;
    }
    c.telegraphLeft = 0.82;
    game.spawnEnemyTelegraph(c, tx, tz, 3.8, 0x10b981);
    return;
  }
  chaseMove(game, c, nx, nz, c.spec.speed * spdMult, dt);
}

function updateGoldenSnake(game, c, tx, tz, dist, nx, nz, dt, spdMult) {
  const cx1 = game.mapMode === 'overworld' ? c.homeX - 5.5 : -6.5;
  const cz1 = game.mapMode === 'overworld' ? c.homeZ - 2.5 : -3.5;
  const cx2 = game.mapMode === 'overworld' ? c.homeX + 5.5 : 6.5;
  const cz2 = game.mapMode === 'overworld' ? c.homeZ - 2.5 : -3.5;

  // 初回に呪い水晶を2基召喚（地上ではプレイヤー接近時のみ・homeX/Z基準）
  if (!c.crystalsInit && game.spawnBossCrystal && (game.mapMode !== 'overworld' || dist <= 15)) {
    c.crystalsInit = true;
    c.darkBarrier = true;
    c.requiresLv2Beam = true;
    game.spawnBossCrystal(cx1, cz1, { cursed: true });
    game.spawnBossCrystal(cx2, cz2, { cursed: true });
    game.callbacks.onBanner('🐉 黄金ヤマカガシが呪い水晶を展開！先に水晶2つを『☀️ 真・太陽ビーム(Lv.2)』で焼き切れ！');
  }

  // 呪い水晶が残っている間は定期的に落雷ハザード
  if ((game.bossCrystals?.length || 0) > 0) {
    c.crystalZapCd = (c.crystalZapCd ?? 3.5) - dt;
    if (c.crystalZapCd <= 0) {
      c.crystalZapCd = 4.2;
      game.spawnHazard(tx, tz, 2.3, 1.0, c.effectiveAttack * 0.78, 0xfacc15);
      soundEngine.play('thunder');
    }
  }

  c.bossTimer += dt;
  // ブレイク後、一定時間で雷障壁＆呪い水晶を再展開
  if (!c.darkBarrier && c.bossTimer >= 5.5) {
    c.darkBarrier = true;
    c.requiresLv2Beam = true;
    c.bossTimer = 0;
    if ((game.bossCrystals?.length || 0) === 0 && game.spawnBossCrystal) {
      game.spawnBossCrystal(cx1, cz1, { cursed: true });
      game.spawnBossCrystal(cx2, cz2, { cursed: true });
    }
    game.emitFloatingText('🛡 雷障壁＆呪い水晶再生！', c.x, 3.5, c.z, '#fde047', true);
  }
  c.rig.setAlertState(c.darkBarrier ? 'barrier' : null);

  if (c.burrowed) {
    chaseMove(game, c, nx, nz, c.spec.speed * spdMult * 1.5, dt);
    if (c.bossTimer >= 3.0 || dist < 2.2) {
      c.bossTimer = 0;
      c.telegraphLeft = 0.82;
      game.spawnEnemyTelegraph(c, c.x, c.z, 4.0, 0xfacc15);
      soundEngine.play('thunder');
      game.emitFloatingText('⚡ 黄金雷撃！', c.x, 2.5, c.z, '#fde047', true);
    }
    return;
  }
  if (c.darkBarrier && c.bossTimer >= 8.5) {
    c.bossTimer = 0;
    c.burrowed = true;
    c.rig.body.visible = false;
    if (c.rig.moundMesh) c.rig.moundMesh.visible = true;
    return;
  }
  if (c.attackCd <= 0) {
    c.bossAttackCount++;
    if (c.bossAttackCount % 2 === 1) {
      c.attackCd = 2.0;
      spawnFeatherFan(game, tx, tz, c.effectiveAttack * 0.82, 4, 0xfacc15);
      soundEngine.play('thunder');
      return;
    }
    c.telegraphLeft = 0.78;
    game.spawnEnemyTelegraph(c, tx, tz, 3.5, 0xf59e0b);
    return;
  }
  chaseMove(game, c, nx, nz, c.spec.speed * spdMult, dt);
}

function updateEagleGeneral(game, c, tx, tz, dist, nx, nz, dt, spdMult) {
  c.bossTimer += dt;
  const enraged = c.hp <= c.maxHP * 0.55;
  // 高空からは自動着地しない！真・舌フック(Lv.2)で引きずり下ろせ
  if (c.airborne) {
    c.rig.setAlertState('hookTarget');
    if (c.attackCd <= 0) {
      c.attackCd = 1.8;
      spawnFeatherFan(game, tx, tz, c.effectiveAttack * 0.85, 5, 0xf59e0b);
      soundEngine.play('bossWarning');
    }
    return;
  }
  c.rig.setAlertState(c.gimmickShield ? 'barrier' : null);
  if (c.bossTimer >= 5.5) {
    c.airborne = true;
    c.highAltitude = true;
    c.gimmickShield = true;
    c.bossTimer = 0;
    soundEngine.play('bossEnrage');
    game.callbacks.onBanner('🦅 イヌワシ将軍が高空へ舞い上がった！『👅 真・舌フック(Lv.2)』で落とせ！');
    return;
  }
  if (c.novaCd <= 0) {
    c.novaCd = enraged ? 9.5 : 11.5;
    game.spawnHazard(c.x, c.z, 9.2, 2.0, c.effectiveAttack * 1.25, 0xf97316, { isDarkNova: true, requiresLv2Stealth: true });
    soundEngine.play('windGust');
    game.callbacks.onBanner('🌪️ 将軍の暴風波！『🌑 真・脱皮ステルス(Lv.2)』ですり抜け抜け殻を爆破させろ！');
    return;
  }
  c.novaCd = Math.max(0, c.novaCd - dt);
  if (c.attackCd <= 0) {
    c.telegraphLeft = enraged ? 0.72 : 0.84;
    game.spawnEnemyTelegraph(c, tx, tz, 3.6, 0xef4444);
    return;
  }
  chaseMove(game, c, nx, nz, c.spec.speed * spdMult, dt);
}

// ============================================================
// ワールド2 最終ボス：大トンビ王（全4種Lv.2技＋石柱激突＋呪い水晶）
// ============================================================
function updateKiteKing(game, c, tx, tz, dist, nx, nz, dt, spdMult) {
  if (checkWorldBossReset(game, c, dt)) return;

  const ratio = c.hp / Math.max(1, c.maxHP);
  const bc = getBossArenaCenter(game);

  // フェーズ判定：第1 (100-66%) → 第2 (66-33%) → 第3 (33-0%)
  if (ratio <= 0.33 && c.bossPhase < 3) {
    c.bossPhase = 3;
    c.airborne = false;
    c.highAltitude = false;
    c.darkBarrier = true;
    c.requiresLv2Beam = true;
    c.armorActive = true;
    c.requiresLv2Tackle = true;
    c.darkBarrierTimer = 0;
    c.bossTimer = 0;
    c.novaCd = 7.5;
    if (game.clearBossCrystals) game.clearBossCrystals();
    if (c.rig.bossAuraMesh) c.rig.bossAuraMesh.visible = true;
    soundEngine.play('bossEnrage');
    game.cameraShake = 0.65;
    game.spawnSlashEffect(8.0, 0xf97316, c.x, c.z);
    game.callbacks.onBanner('🔥 最終形態！『☀️ 真・ビーム(Lv.2)』→『💥 真・タックル(Lv.2)』＆『🌑 真・脱皮』で挑め！');
    game.emitFloatingText('🔥 第3形態：天空の嵐！', c.x, 4.6, c.z, '#fde047', true);
  } else if (ratio <= 0.66 && c.bossPhase < 2) {
    c.bossPhase = 2;
    c.armorActive = false;
    c.airborne = true;
    c.highAltitude = true;
    c.bossTimer = 0;
    spawnArenaCrystals(game, bc.x, bc.z, true);
    if (c.rig.bossAuraMesh) c.rig.bossAuraMesh.visible = true;
    soundEngine.play('bossEnrage');
    game.cameraShake = 0.5;
    game.callbacks.onBanner('🦅 第2形態！『☀️ 真・ビーム(Lv.2)』で呪い水晶を砕き『👅 真・舌フック(Lv.2)』で落とせ！');
    game.emitFloatingText('🌪️ 高空飛翔＆呪い水晶！', c.x, 4.8, c.z, '#facc15', true);
  }

  // 第1形態：鉄羽ガード（真・突進タックルLv.2 OR 石柱激突で砕く）＋ハヤブサ召喚
  if (c.bossPhase === 1) {
    if (!c.armorActive) {
      c.bossTimer += dt;
      if (c.bossTimer >= 4.5) {
        c.armorActive = true;
        c.requiresLv2Tackle = true;
        c.bossTimer = 0;
        game.emitFloatingText('🛡 鉄羽ガード再生！真タックルか石柱激突！', c.x, 4.2, c.z, '#fde047', true);
      }
    }
    c.summonCd = (c.summonCd ?? 10.0) - dt;
    const guards = game.creatures.filter((m) => m.spec.kind === 'falconGuard' && Math.hypot(m.x - bc.x, m.z - bc.z) < 16).length;
    if (c.summonCd <= 0 && guards < 1 && c.summonCount < 4) {
      c.summonCd = 13.0;
      c.summonCount++;
      game.spawnCreature('falconGuard', bc.x + 4.0, bc.z + 2.0, 1.0);
      game.emitFloatingText('🦅 親衛隊を呼んだ！', c.x, 4.0, c.z, '#38bdf8', false);
    }
    c.rig.setAlertState(c.armorActive ? 'barrier' : null);
  }

  // 第2形態：高空旋回＋呪い水晶（自動着地なし！呪い水晶破壊→真・舌フックで落とす）
  if (c.bossPhase === 2) {
    c.bossTimer += dt;
    if (c.airborne) {
      const crystalCount = game.bossCrystals?.length || 0;
      c.rig.setAlertState(crystalCount > 0 ? 'barrier' : 'hookTarget');
      const orbitA = game.animClock * 0.85;
      c.x = bc.x + Math.cos(orbitA) * 5.0;
      c.z = bc.z + Math.sin(orbitA) * 5.0;
      if (crystalCount > 0) {
        c.crystalZapCd = (c.crystalZapCd ?? 3.2) - dt;
        if (c.crystalZapCd <= 0) {
          c.crystalZapCd = 3.8;
          game.spawnHazard(tx, tz, 2.4, 0.95, c.effectiveAttack * 0.82, 0xfacc15);
          soundEngine.play('thunder');
        }
      }
      if (c.attackCd <= 0) {
        c.attackCd = 1.75;
        spawnFeatherFan(game, tx, tz, c.effectiveAttack * 0.85, 4, 0xf97316);
        soundEngine.play('thunder');
      }
      return;
    }
    if (c.bossTimer > 5.0) {
      c.airborne = true;
      c.highAltitude = true;
      c.bossTimer = 0;
      spawnArenaCrystals(game, bc.x, bc.z, true);
      game.callbacks.onBanner('🦅 大トンビ王が再び高空へ！『☀️ 真・ビーム』→『👅 真・舌フック』だ！');
      return;
    }
    c.rig.setAlertState(null);
  }

  // 第3形態：嵐の障壁(Lv.2ビーム)＋鉄羽鎧(Lv.2タックル)＋必殺・大竜巻(Lv.2脱皮＋爆発抜け殻)
  if (c.bossPhase === 3) {
    c.rig.setAlertState(c.darkBarrier || c.armorActive ? 'barrier' : null);
    if (!c.darkBarrier && !c.armorActive) {
      c.bossTimer += dt;
      if (c.bossTimer >= 6.0) {
        c.darkBarrier = true;
        c.requiresLv2Beam = true;
        c.armorActive = true;
        c.requiresLv2Tackle = true;
        c.bossTimer = 0;
        game.emitFloatingText('🛡 嵐障壁＆鉄羽再生！真ビーム→真タックル！', c.x, 4.4, c.z, '#fde047', true);
      }
    }
    c.novaCd -= dt;
    if (c.novaCd <= 0) {
      c.novaCd = 11.2;
      game.spawnHazard(bc.x, bc.z, 10.2, 2.2, c.effectiveAttack * 1.45, 0xf97316, { isDarkNova: true, requiresLv2Stealth: true });
      soundEngine.play('windGust');
      game.callbacks.onBanner('🌪️ 必殺・大竜巻！『🌑 真・脱皮ステルス(Lv.2)』ですり抜けろ！');
      return;
    }
  }

  if (c.attackCd <= 0) {
    c.bossAttackCount++;
    if (c.bossAttackCount % 2 === 1 && dist <= 15) {
      c.attackCd = c.bossPhase === 3 ? 1.85 : 2.15;
      spawnFeatherFan(game, tx, tz, c.effectiveAttack * 0.85, c.bossPhase === 1 ? 5 : 6, c.bossPhase === 3 ? 0xef4444 : 0xf59e0b);
      soundEngine.play('bossWarning');
      game.emitFloatingText('🌪️ 烈風の羽嵐！', c.x, 4.2, c.z, '#fb923c', false);
      return;
    }
    if (dist <= c.spec.attackRange + 1.8) {
      c.telegraphLeft = c.bossPhase === 3 ? 0.65 : (c.bossPhase === 2 ? 0.76 : 0.88);
      game.spawnEnemyTelegraph(c, tx, tz, 4.2, 0xef4444);
      return;
    }
  }
  chaseMove(game, c, nx, nz, c.spec.speed * spdMult * (c.bossPhase === 3 ? 1.2 : 1.0), dt);
}

// ============================================================
// ワールド3 ダンジョン⑨・⑩ 中ボス＆ボス（大ヨルガ・毒沼の大ガエル）
// ============================================================
function updateLanternMoth(game, c, tx, tz, dist, nx, nz, dt, spdMult) {
  c.bossTimer += dt;
  if (!c.shadowVeil && c.bossTimer >= 6.5) {
    c.shadowVeil = true;
    c.bossTimer = 0;
    game.emitFloatingText('🌑 闇に紛れた！ひなたかビーム！', c.x, 2.8, c.z, '#c4b5fd', true);
  }
  c.rig.setAlertState(c.shadowVeil ? 'barrier' : null);
  if (c.attackCd <= 0) {
    c.attackCd = 2.0;
    spawnFeatherFan(game, tx, tz, c.effectiveAttack * 0.8, 3, 0xa855f7);
    soundEngine.play('bossWarning');
    return;
  }
  chaseMove(game, c, nx, nz, c.spec.speed * spdMult * (c.shadowVeil ? 1.15 : 0.9), dt);
}

function updateGreatMoth(game, c, tx, tz, dist, nx, nz, dt, spdMult) {
  c.bossTimer += dt;
  const enraged = c.hp <= c.maxHP * 0.5;
  if (enraged && !c.enragedTriggered) {
    c.enragedTriggered = true;
    if (c.rig.bossAuraMesh) c.rig.bossAuraMesh.visible = true;
    soundEngine.play('bossEnrage');
    game.callbacks.onBanner('🦋 大ヨルガが激昂！光で闇のベールを破り『💥タックル』で叩き落とせ！');
  }
  // 闇のベールを定期的に張り直す（ひなた or 太陽ビームで剥がないと無効）
  if (!c.shadowVeil && c.bossTimer >= (enraged ? 5.2 : 6.4)) {
    c.shadowVeil = true;
    c.gimmickShield = true;
    c.bossTimer = 0;
    soundEngine.play('moltStealth');
    game.callbacks.onBanner('🌑 大ヨルガが闇のベールに消えた！『☀️極・太陽ビーム』か『☀️ひなた』で暴け！');
    game.emitFloatingText('🌑 闇のベール展開！', c.x, 3.3, c.z, '#c4b5fd', true);
  }
  c.rig.setAlertState(c.shadowVeil ? 'barrier' : null);

  if (c.attackCd <= 0) {
    c.bossAttackCount++;
    if (c.bossAttackCount % 2 === 1) {
      c.attackCd = enraged ? 1.7 : 2.1;
      spawnFeatherFan(game, tx, tz, c.effectiveAttack * 0.85, enraged ? 5 : 4, 0x818cf8);
      soundEngine.play('bossWarning');
      return;
    }
    c.telegraphLeft = enraged ? 0.72 : 0.86;
    game.spawnEnemyTelegraph(c, tx, tz, 3.6, 0xa855f7);
    return;
  }
  // 光（ひなた）が出ていると光に惹き寄せられて近づく
  const lureMult = game.state.isSunBasking ? 1.25 : 1.0;
  chaseMove(game, c, nx, nz, c.spec.speed * spdMult * lureMult, dt);
}

function updateSporeToad(game, c, tx, tz, dist, nx, nz, dt, spdMult) {
  c.bossTimer += dt;
  if (!c.armorActive && c.bossTimer >= 6.8) {
    c.armorActive = true;
    c.bossTimer = 0;
    game.emitFloatingText('🛡 毒の甲羅再生！極タックルで砕け！', c.x, 2.9, c.z, '#c084fc', true);
  }
  c.rig.setAlertState(c.armorActive ? 'barrier' : null);
  if (c.attackCd <= 0) {
    c.attackCd = 2.2;
    game.spawnHazard(tx, tz, 3.0, 1.05, c.effectiveAttack * 0.85, 0xa855f7);
    soundEngine.play('splash');
    return;
  }
  chaseMove(game, c, nx, nz, c.spec.speed * spdMult, dt);
}

function updateVenomToad(game, c, tx, tz, dist, nx, nz, dt, spdMult) {
  c.bossTimer += dt;
  const enraged = c.hp <= c.maxHP * 0.5;
  if (enraged && !c.enragedTriggered) {
    c.enragedTriggered = true;
    if (c.rig.bossAuraMesh) c.rig.bossAuraMesh.visible = true;
    soundEngine.play('bossEnrage');
    game.callbacks.onBanner('🐸 毒沼の大ガエルが激昂！『💥極・突進タックル(Lv.3)』で毒鎧と胞子霧を吹き飛ばせ！');
  }
  if (!c.armorActive && c.bossTimer >= (enraged ? 5.5 : 6.8)) {
    c.armorActive = true;
    c.requiresLv3Tackle = true;
    c.bossTimer = 0;
    game.emitFloatingText('🛡 毒鎧再生！極・タックル(Lv.3)で砕け！', c.x, 3.4, c.z, '#e9d5ff', true);
  }
  c.rig.setAlertState(c.armorActive ? 'barrier' : null);

  if (c.attackCd <= 0) {
    c.bossAttackCount++;
    if (c.bossAttackCount % 2 === 1) {
      // 胞子霧エリア展開（極タックルの衝撃波で消せる！）
      c.attackCd = enraged ? 2.0 : 2.5;
      for (let i = 0; i < (enraged ? 3 : 2); i++) {
        const ang = (i * Math.PI * 2) / (enraged ? 3 : 2) + game.animClock;
        const hx = tx + Math.cos(ang) * 2.8;
        const hz = tz + Math.sin(ang) * 2.8;
        game.spawnHazard(hx, hz, 2.7, 1.35, c.effectiveAttack * 0.9, 0xa855f7);
      }
      soundEngine.play('splash');
      game.emitFloatingText('🍄 胞子霧！極タックルで吹き消せ！', c.x, 3.4, c.z, '#d8b4fe', false);
      return;
    }
    // 大跳躍プレス攻撃
    c.telegraphLeft = enraged ? 0.78 : 0.92;
    game.spawnEnemyTelegraph(c, tx, tz, 4.2, 0xc084fc);
    return;
  }
  chaseMove(game, c, nx, nz, c.spec.speed * spdMult * (enraged ? 1.15 : 1.0), dt);
}

// ============================================================
// ワールド3 ダンジョン⑪・⑫ 中ボス＆ボス（月影の大グモ・影のフクロウ）
// ============================================================
function updateElderSpider(game, c, tx, tz, dist, nx, nz, dt, spdMult) {
  c.bossTimer += dt;
  if (c.airborne) {
    c.rig.setAlertState('hookTarget');
    if (c.attackCd <= 0) {
      c.attackCd = 1.9;
      spawnFeatherFan(game, tx, tz, c.effectiveAttack * 0.82, 3, 0x818cf8);
      soundEngine.play('bossWarning');
    }
    return;
  }
  if (c.bossTimer >= 6.5) {
    c.airborne = true;
    c.bossTimer = 0;
    game.emitFloatingText('🕸️ 高い枝へ登った！舌フックで落とせ！', c.x, 3.4, c.z, '#f472b6', true);
    return;
  }
  if (c.attackCd <= 0) {
    c.telegraphLeft = 0.82;
    game.spawnEnemyTelegraph(c, tx, tz, 3.4, 0x6366f1);
    return;
  }
  chaseMove(game, c, nx, nz, c.spec.speed * spdMult, dt);
}

function updateMoonSpider(game, c, tx, tz, dist, nx, nz, dt, spdMult) {
  c.bossTimer += dt;
  const enraged = c.hp <= c.maxHP * 0.5;
  if (enraged && !c.enragedTriggered) {
    c.enragedTriggered = true;
    if (c.rig.bossAuraMesh) c.rig.bossAuraMesh.visible = true;
    soundEngine.play('bossEnrage');
    game.callbacks.onBanner('🕷️ 月影の大グモが激昂！『👅極・舌フック(Lv.3)』と『☀️太陽ビーム』で崩せ！');
  }
  if (c.airborne) {
    c.rig.setAlertState(c.darkBarrier ? 'barrier' : 'hookTarget');
    if (c.attackCd <= 0) {
      c.attackCd = enraged ? 1.6 : 1.95;
      spawnFeatherFan(game, tx, tz, c.effectiveAttack * 0.85, enraged ? 5 : 4, 0x818cf8);
      soundEngine.play('bossWarning');
    }
    return;
  }
  c.rig.setAlertState(c.darkBarrier ? 'barrier' : null);
  if (c.bossTimer >= (enraged ? 5.2 : 6.4)) {
    c.airborne = true;
    c.highAltitude = true;
    c.requiresLv3Hook = true;
    c.darkBarrier = true;
    c.gimmickShield = true;
    c.bossTimer = 0;
    soundEngine.play('bossEnrage');
    game.callbacks.onBanner('🕸️ 月影の大グモが月糸で吊り上がった！『👅極・舌フック(Lv.3)』で引き落とせ！');
    return;
  }
  if (c.attackCd <= 0) {
    c.telegraphLeft = enraged ? 0.72 : 0.85;
    game.spawnEnemyTelegraph(c, tx, tz, 3.8, 0x6366f1);
    return;
  }
  chaseMove(game, c, nx, nz, c.spec.speed * spdMult, dt);
}

function updateDuskOwl(game, c, tx, tz, dist, nx, nz, dt, spdMult) {
  c.bossTimer += dt;
  if (!c.shadowVeil && c.bossTimer >= 6.8) {
    c.shadowVeil = true;
    c.bossTimer = 0;
    game.emitFloatingText('🌑 影に溶けた！光で照らせ！', c.x, 3.0, c.z, '#c4b5fd', true);
  }
  c.rig.setAlertState(c.shadowVeil ? 'barrier' : null);
  if (c.attackCd <= 0) {
    c.telegraphLeft = 0.78;
    game.spawnEnemyTelegraph(c, tx, tz, 3.5, 0x818cf8);
    return;
  }
  chaseMove(game, c, nx, nz, c.spec.speed * spdMult, dt);
}

function updateShadowOwl(game, c, tx, tz, dist, nx, nz, dt, spdMult) {
  c.bossTimer += dt;
  const enraged = c.hp <= c.maxHP * 0.5;
  if (enraged && !c.enragedTriggered) {
    c.enragedTriggered = true;
    if (c.rig.bossAuraMesh) c.rig.bossAuraMesh.visible = true;
    soundEngine.play('bossEnrage');
    game.callbacks.onBanner('🦉 影のフクロウが激昂！光でベールを破り、『🌑極・脱皮(Lv.3)』で月蝕波をすり抜けろ！');
  }
  if (!c.shadowVeil && c.bossTimer >= (enraged ? 5.2 : 6.4)) {
    c.shadowVeil = true;
    c.gimmickShield = true;
    c.bossTimer = 0;
    soundEngine.play('moltStealth');
    game.callbacks.onBanner('🌑 影のフクロウが闇のベールに消えた！『☀️極ビーム』か『☀️ひなた』で炙り出せ！');
  }
  c.rig.setAlertState(c.shadowVeil ? 'barrier' : null);

  c.novaCd = Math.max(0, (c.novaCd ?? 10.0) - dt);
  if (c.novaCd <= 0) {
    c.novaCd = enraged ? 9.0 : 11.0;
    game.spawnHazard(c.x, c.z, 9.4, 2.0, c.effectiveAttack * 1.25, 0x6366f1, { isDarkNova: true, requiresLv2Stealth: true });
    soundEngine.play('windGust');
    game.callbacks.onBanner('🌙 月蝕の衝撃波！『🌑極・脱皮ステルス(Lv.3)』ですり抜け、抜け殻大爆発を叩き込め！');
    return;
  }
  if (c.attackCd <= 0) {
    c.bossAttackCount++;
    if (c.bossAttackCount % 2 === 1) {
      c.attackCd = enraged ? 1.65 : 2.0;
      spawnFeatherFan(game, tx, tz, c.effectiveAttack * 0.88, enraged ? 5 : 4, 0x6366f1);
      soundEngine.play('bossWarning');
      return;
    }
    c.telegraphLeft = enraged ? 0.68 : 0.80;
    game.spawnEnemyTelegraph(c, tx, tz, 3.8, 0x818cf8);
    return;
  }
  chaseMove(game, c, nx, nz, c.spec.speed * spdMult * (enraged ? 1.15 : 1.0), dt);
}


// ============================================================
// ワールド4 ダンジョン⑬・⑭ 中ボス＆ボス
// ============================================================
function updateGiantSandCrab(game, c, tx, tz, dist, nx, nz, dt, spdMult) {
  c.bossTimer += dt;
  if (!c.armorActive && c.bossTimer >= 7.0) {
    c.armorActive = true;
    c.requiresLv2Tackle = true;
    c.bossTimer = 0;
    game.emitFloatingText('🛡 砂の鎧再生！真タックルで砕け！', c.x, 3.0, c.z, '#fbbf24', true);
  }
  c.rig.setAlertState(c.armorActive ? 'barrier' : null);
  if (c.attackCd <= 0) {
    c.bossAttackCount++;
    if (c.bossAttackCount % 2 === 1) {
      c.attackCd = 2.3;
      game.spawnHazard(tx, tz, 3.0, 1.0, c.effectiveAttack * 0.85, 0xf59e0b, { linger: 3.0, slow: true });
      soundEngine.play('splash');
      game.emitFloatingText('🏜️ 砂しぶき！', c.x, 3.0, c.z, '#fcd34d', false);
      return;
    }
    c.telegraphLeft = 0.85;
    game.spawnEnemyTelegraph(c, tx, tz, 3.8, 0xf59e0b);
    return;
  }
  chaseMove(game, c, nx, nz, c.spec.speed * spdMult, dt);
}

function updateHermitFortress(game, c, tx, tz, dist, nx, nz, dt, spdMult) {
  c.bossTimer += dt;
  const enraged = c.hp <= c.maxHP * 0.5;
  if (enraged && !c.enragedTriggered) {
    c.enragedTriggered = true;
    if (c.rig.bossAuraMesh) c.rig.bossAuraMesh.visible = true;
    soundEngine.play('bossEnrage');
    game.callbacks.onBanner('🐚 砦ヤドカリが激昂！『💥極・突進タックル(Lv.3)』で砦の殻を砕き続けろ！');
  }
  if (!c.armorActive && c.bossTimer >= (enraged ? 5.5 : 6.8)) {
    c.armorActive = true;
    c.requiresLv3Tackle = true;
    c.bossTimer = 0;
    game.emitFloatingText('🛡 砦の殻再生！極タックルで砕け！', c.x, 3.6, c.z, '#fda4af', true);
  }
  c.rig.setAlertState(c.armorActive ? 'barrier' : null);

  c.summonCd = (c.summonCd ?? 10.0) - dt;
  const minions = game.creatures.filter((m) => m.spec.kind === 'hermitCrab').length;
  if (c.summonCd <= 0 && minions < 2 && c.summonCount < 6) {
    c.summonCd = 11.0;
    c.summonCount++;
    game.spawnCreature('hermitCrab', c.x - 3.4, c.z + 2.2, 0);
    game.spawnCreature('hermitCrab', c.x + 3.4, c.z + 2.2, 0);
    game.emitFloatingText('🐚 ヤドカリ兵を呼んだ！', c.x, 3.6, c.z, '#fda4af', false);
    soundEngine.play('bossWarning');
    return;
  }

  if (c.attackCd <= 0) {
    c.bossAttackCount++;
    if (c.bossAttackCount % 2 === 1) {
      c.attackCd = enraged ? 2.0 : 2.5;
      for (let i = 0; i < (enraged ? 3 : 2); i++) {
        const ang = (i * Math.PI * 2) / (enraged ? 3 : 2) + game.animClock;
        game.spawnHazard(tx + Math.cos(ang) * 2.9, tz + Math.sin(ang) * 2.9, 2.8, 1.3, c.effectiveAttack * 0.9, 0xf59e0b, { linger: 2.6, slow: true });
      }
      soundEngine.play('splash');
      game.emitFloatingText('🏜️ 砂嵐プレス！', c.x, 3.6, c.z, '#fcd34d', false);
      return;
    }
    c.telegraphLeft = enraged ? 0.78 : 0.92;
    game.spawnEnemyTelegraph(c, tx, tz, 4.4, 0xf43f5e);
    return;
  }
  chaseMove(game, c, nx, nz, c.spec.speed * spdMult * (enraged ? 1.15 : 1.0), dt);
}

function updateGiantMoray(game, c, tx, tz, dist, nx, nz, dt, spdMult) {
  c.bossTimer += dt;
  if (c.burrowed) {
    c.gimmickShield = true;
    c.rig.setAlertState('barrier');
    // 脱皮の抜け殻（デコイ）におびき出される
    const decoy = game.activeDecoy || game.moltHusk;
    if (decoy && Math.hypot(c.x - decoy.x, c.z - decoy.z) <= 5.5) {
      c.burrowed = false;
      c.gimmickShield = false;
      c.bossTimer = 0;
      if (c.rig.moundMesh) c.rig.moundMesh.visible = false;
      c.rig.body.visible = true;
      setBossBreak(game, c, 3.0, true);
      soundEngine.play('shatter');
      game.spawnSlashEffect(4.4, 0x2dd4bf, c.x, c.z);
      game.emitFloatingText('🌑 抜け殻に飛びついてブレイク！', c.x, 3.0, c.z, '#5eead4', true);
      game.callbacks.onBanner('💥 大ウツボが抜け殻に騙された！今だ総攻撃！');
      if (game.detonateMoltHusk) game.detonateMoltHusk();
      return;
    }
    // 巣穴から周期的に噛みつき予告（潜んだまま攻撃は通らない）
    if (c.attackCd <= 0 && dist <= 7.5) {
      c.attackCd = 2.6;
      game.spawnHazard(tx, tz, 2.7, 0.95, c.effectiveAttack * 0.85, 0x14b8a6);
      soundEngine.play('bossWarning');
      game.emitFloatingText('⚠️ 巣穴から噛みつき！フックで引きずり出せ！', c.x, 2.6, c.z, '#5eead4', false);
    }
    return;
  }
  // ブレイク後しばらくすると巣穴へ戻る
  if (c.bossTimer >= 7.0) {
    c.bossTimer = 0;
    c.burrowed = true;
    c.gimmickShield = true;
    c.rig.body.visible = false;
    if (c.rig.moundMesh) c.rig.moundMesh.visible = true;
    game.callbacks.onBanner('🐍 大ウツボが巣穴に戻った！『👅舌フック』か『🌑脱皮』の抜け殻で引きずり出せ！');
    return;
  }
  c.rig.setAlertState(null);
  if (c.attackCd <= 0) {
    c.telegraphLeft = 0.82;
    game.spawnEnemyTelegraph(c, tx, tz, 3.7, 0x14b8a6);
    return;
  }
  chaseMove(game, c, nx, nz, c.spec.speed * spdMult, dt);
}

function updateOctopusMonk(game, c, tx, tz, dist, nx, nz, dt, spdMult) {
  c.bossTimer += dt;
  const enraged = c.hp <= c.maxHP * 0.5;
  if (enraged && !c.enragedTriggered) {
    c.enragedTriggered = true;
    if (c.rig.bossAuraMesh) c.rig.bossAuraMesh.visible = true;
    soundEngine.play('bossEnrage');
    game.callbacks.onBanner('🐙 マダコ入道が激昂！墨バリアを『☀️太陽ビーム』で焼き切れ！');
  }
  // 墨バリア再生（満ち潮では海水に流されて再生しない＝潮汐が味方になる）
  const isHighTide = game.state?.tidePhase === 'high';
  if (!c.darkBarrier && c.bossTimer >= (enraged ? 5.5 : 6.8)) {
    if (isHighTide) {
      c.bossTimer = 4.0; // 引き潮に戻るまで再生を遅らせる
      if (!c._tideHintShown) {
        c._tideHintShown = true;
        game.emitFloatingText('🌊 満ち潮で墨が流れた！バリア再生なし！', c.x, 3.6, c.z, '#67e8f9', true);
      }
    } else {
      c._tideHintShown = false;
      c.darkBarrier = true;
      c.requiresLv2Beam = true;
      c.bossTimer = 0;
      game.emitFloatingText('🛡 墨バリア再生！太陽ビームで焼き切れ！', c.x, 3.6, c.z, '#c4b5fd', true);
    }
  }
  c.rig.setAlertState(c.darkBarrier ? 'barrier' : null);

  c.novaCd = Math.max(0, (c.novaCd ?? 11.0) - dt);
  if (c.novaCd <= 0) {
    c.novaCd = enraged ? 9.5 : 11.5;
    game.spawnHazard(c.x, c.z, 9.4, 2.0, c.effectiveAttack * 1.2, 0x312e81, { isDarkNova: true, requiresLv2Stealth: true });
    soundEngine.play('windGust');
    game.callbacks.onBanner('🐙 墨の衝撃波！『🌑真・脱皮ステルス(Lv.2)』以上ですり抜けろ！');
    return;
  }
  if (c.attackCd <= 0) {
    c.bossAttackCount++;
    if (c.bossAttackCount % 2 === 1) {
      c.attackCd = enraged ? 1.9 : 2.4;
      for (let i = 0; i < (enraged ? 3 : 2); i++) {
        const ang = (i * Math.PI * 2) / (enraged ? 3 : 2) + game.animClock * 1.3;
        game.spawnHazard(tx + Math.cos(ang) * 3.0, tz + Math.sin(ang) * 3.0, 2.8, 1.25, c.effectiveAttack * 0.9, 0x4338ca, { linger: 3.2, slow: true });
      }
      soundEngine.play('splash');
      game.emitFloatingText('🐙 触手スラム！', c.x, 3.6, c.z, '#a5b4fc', false);
      return;
    }
    c.telegraphLeft = enraged ? 0.75 : 0.88;
    game.spawnEnemyTelegraph(c, tx, tz, 4.2, 0x6366f1);
    return;
  }
  chaseMove(game, c, nx, nz, c.spec.speed * spdMult * (enraged ? 1.12 : 1.0), dt);
}

// ============================================================
// ワールド4 ダンジョン⑮・⑯ 中ボス＆ボス
// ============================================================
function updateGlowJelly(game, c, tx, tz, dist, nx, nz, dt, spdMult) {
  c.bossTimer += dt;
  if (!c.darkBarrier && c.bossTimer >= 6.8) {
    c.darkBarrier = true;
    c.requiresLv2Beam = true;
    c.bossTimer = 0;
    game.emitFloatingText('🛡 光の膜再生！真ビームで焼き切れ！', c.x, 3.0, c.z, '#67e8f9', true);
  }
  c.rig.setAlertState(c.darkBarrier ? 'barrier' : null);
  if (c.attackCd <= 0) {
    c.bossAttackCount++;
    if (c.bossAttackCount % 2 === 1) {
      c.attackCd = 2.4;
      game.spawnHazard(tx, tz, 2.9, 1.05, c.effectiveAttack * 0.85, 0x22d3ee, { linger: 2.2, slow: true });
      soundEngine.play('splash');
      game.emitFloatingText('🪼 電撃パルス！', c.x, 3.0, c.z, '#a5f3fc', false);
      return;
    }
    c.telegraphLeft = 0.82;
    game.spawnEnemyTelegraph(c, tx, tz, 3.6, 0x06b6d4);
    return;
  }
  chaseMove(game, c, nx, nz, c.spec.speed * spdMult, dt);
}

function updateSpinyLobster(game, c, tx, tz, dist, nx, nz, dt, spdMult) {
  c.bossTimer += dt;
  const enraged = c.hp <= c.maxHP * 0.5;
  if (enraged && !c.enragedTriggered) {
    c.enragedTriggered = true;
    if (c.rig.bossAuraMesh) c.rig.bossAuraMesh.visible = true;
    soundEngine.play('bossEnrage');
    game.callbacks.onBanner('🦞 大イセエビが激昂！『💥極・突進タックル(Lv.3)』で真珠の甲殻を砕き続けろ！');
  }
  if (!c.armorActive && c.bossTimer >= (enraged ? 5.5 : 6.8)) {
    c.armorActive = true;
    c.requiresLv3Tackle = true;
    c.bossTimer = 0;
    game.emitFloatingText('🛡 真珠の甲殻再生！極タックルで砕け！', c.x, 3.6, c.z, '#f5d0fe', true);
  }
  c.rig.setAlertState(c.armorActive ? 'barrier' : null);
  c.novaCd = Math.max(0, (c.novaCd ?? 11.0) - dt);
  if (c.novaCd <= 0) {
    c.novaCd = enraged ? 9.5 : 11.5;
    game.spawnHazard(c.x, c.z, 9.4, 2.0, c.effectiveAttack * 1.2, 0x155e75, { isDarkNova: true, requiresLv2Stealth: true });
    soundEngine.play('windGust');
    game.callbacks.onBanner('🦞 触角の大波動！『🌑真・脱皮ステルス(Lv.2)』以上ですり抜けろ！');
    return;
  }
  if (c.attackCd <= 0) {
    c.bossAttackCount++;
    if (c.bossAttackCount % 2 === 1) {
      c.attackCd = enraged ? 1.9 : 2.4;
      for (let i = 0; i < (enraged ? 3 : 2); i++) {
        const ang = (i * Math.PI * 2) / (enraged ? 3 : 2) + game.animClock * 1.2;
        game.spawnHazard(tx + Math.cos(ang) * 3.0, tz + Math.sin(ang) * 3.0, 2.8, 1.25, c.effectiveAttack * 0.9, 0xdc2626, { linger: 2.6, slow: true });
      }
      soundEngine.play('splash');
      game.emitFloatingText('🦞 触角スラム！', c.x, 3.6, c.z, '#fda4af', false);
      return;
    }
    c.telegraphLeft = enraged ? 0.75 : 0.88;
    game.spawnEnemyTelegraph(c, tx, tz, 4.3, 0xe11d48);
    return;
  }
  chaseMove(game, c, nx, nz, c.spec.speed * spdMult * (enraged ? 1.12 : 1.0), dt);
}

function updateGiantSeagull(game, c, tx, tz, dist, nx, nz, dt, spdMult) {
  c.bossTimer += dt;
  if (c.airborne) {
    c.gimmickShield = true;
    c.rig.setAlertState('hookTarget');
    if (c.attackCd <= 0) {
      c.attackCd = 2.0;
      spawnFeatherFan(game, tx, tz, c.effectiveAttack * 0.8, 3, 0xe2e8f0);
      soundEngine.play('bossWarning');
    }
    chaseMove(game, c, nx, nz, c.spec.speed * 0.72 * spdMult, dt);
    return;
  }
  c.rig.setAlertState(null);
  if (c.bossTimer >= 7.0) {
    c.bossTimer = 0;
    c.airborne = true;
    c.gimmickShield = true;
    game.emitFloatingText('🕊️ 飛び立った！『👅舌フック』で落とせ！', c.x, 3.5, c.z, '#f472b6', true);
    game.callbacks.onBanner('🕊️ 大ウミネコが再び空へ！『👅舌フック』で引きずり下ろせ！');
    return;
  }
  if (c.attackCd <= 0) {
    c.telegraphLeft = 0.78;
    game.spawnEnemyTelegraph(c, tx, tz, 3.7, 0x38bdf8);
    return;
  }
  chaseMove(game, c, nx, nz, c.spec.speed * spdMult, dt);
}

function updateMantisShrimp(game, c, tx, tz, dist, nx, nz, dt, spdMult) {
  c.bossTimer += dt;
  const enraged = c.hp <= c.maxHP * 0.5;
  if (enraged && !c.enragedTriggered) {
    c.enragedTriggered = true;
    if (c.rig.bossAuraMesh) c.rig.bossAuraMesh.visible = true;
    soundEngine.play('bossEnrage');
    game.callbacks.onBanner('🦐 大シャコ拳王が激昂！『🌑脱皮』の抜け殻に拳を受けさせてブレイクしろ！');
  }
  if (!c.armorActive && c.bossTimer >= (enraged ? 5.5 : 6.8)) {
    c.armorActive = true;
    c.requiresLv2Tackle = true;
    c.bossTimer = 0;
    game.emitFloatingText('🛡 拳の構え再生！抜け殻か真タックル！', c.x, 3.6, c.z, '#5eead4', true);
  }
  c.rig.setAlertState(c.armorActive ? 'barrier' : null);
  const decoy = game.activeDecoy || game.moltHusk;
  if (c.armorActive && decoy && Math.hypot(c.x - decoy.x, c.z - decoy.z) <= 5.5) {
    c.armorActive = false;
    c.bossTimer = 0;
    setBossBreak(game, c, 3.0, true);
    soundEngine.play('shatter');
    game.spawnSlashEffect(4.6, 0x2dd4bf, c.x, c.z);
    game.emitFloatingText('🦐 抜け殻に拳が刺さってブレイク！', c.x, 3.6, c.z, '#5eead4', true);
    game.callbacks.onBanner('💥 大シャコ拳王の拳が抜け殻に刺さった！今だ総攻撃！');
    if (game.detonateMoltHusk) game.detonateMoltHusk();
    return;
  }
  c.novaCd = Math.max(0, (c.novaCd ?? 11.0) - dt);
  if (c.novaCd <= 0) {
    c.novaCd = enraged ? 9.5 : 11.5;
    game.spawnHazard(c.x, c.z, 9.4, 2.0, c.effectiveAttack * 1.25, 0x134e4a, { isDarkNova: true, requiresLv2Stealth: true });
    soundEngine.play('windGust');
    game.callbacks.onBanner('🦐 シャコパンチ衝撃波！『🌑真・脱皮ステルス(Lv.2)』以上ですり抜けろ！');
    return;
  }
  if (c.attackCd <= 0) {
    c.bossAttackCount++;
    if (c.bossAttackCount % 2 === 1) {
      c.attackCd = enraged ? 1.85 : 2.35;
      for (let i = -1; i <= 1; i++) {
        const ang = Math.atan2(nz, nx) + i * 0.55;
        game.spawnHazard(c.x + Math.cos(ang) * 4.2, c.z + Math.sin(ang) * 4.2, 2.7, 1.15, c.effectiveAttack * 0.95, 0x14b8a6, { linger: 2.4, slow: true });
      }
      soundEngine.play('splash');
      game.emitFloatingText('🦐 シャコパンチ！', c.x, 3.6, c.z, '#5eead4', false);
      return;
    }
    c.telegraphLeft = enraged ? 0.72 : 0.85;
    game.spawnEnemyTelegraph(c, tx, tz, 4.3, 0x0d9488);
    return;
  }
  chaseMove(game, c, nx, nz, c.spec.speed * spdMult * (enraged ? 1.14 : 1.0), dt);
}

// ============================================================
// ワールド3 最終ボス：大フクロウ王（全4段階・ゼロゴリ押しギミック戦）
//   第1形態(100-75%): 闇のベール（☀️ひなた / ☀️極・太陽ビームで暴く）
//   第2形態(75-50%):  月の羽根（🌑新月中無敵→🌕満月 or ☀️極ビームで月水晶破壊→👅極・舌フック撃墜）
//   第3形態(50-25%):  爪の急降下（古木6本へ誘導激突で爪が刺さり大スタン→💥極タックル）
//   第4形態(25-0%):   月蝕の嵐（闇ベール＋月蝕大波動(🌑極脱皮＆抜け殻爆発)＋急降下＋月水晶）
// ============================================================
function updateOwlKing(game, c, tx, tz, dist, nx, nz, dt, spdMult) {
  if (checkWorldBossReset(game, c, dt)) return;

  const ratio = c.hp / Math.max(1, c.maxHP);
  const bc = getBossArenaCenter(game);
  const elderTrees = getBossElderTrees(game);

  // フェーズ遷移：1 → 2 (<=75%) → 3 (<=50%) → 4 (<=25%)
  if (ratio <= 0.25 && c.bossPhase < 4) {
    c.bossPhase = 4;
    c.airborne = false;
    c.highAltitude = false;
    c.moonInvuln = false;
    c.diveState = null;
    c.shadowVeil = true;
    c.darkBarrier = true;
    c.requiresLv2Beam = true;
    c.armorActive = true;
    c.requiresLv3Tackle = true;
    c.gimmickShield = true;
    c.bossTimer = 0;
    c.novaCd = 7.0;
    if (game.clearBossCrystals) game.clearBossCrystals();
    if (c.rig.bossAuraMesh) c.rig.bossAuraMesh.visible = true;
    soundEngine.play('bossEnrage');
    game.cameraShake = 0.72;
    game.spawnSlashEffect(8.5, 0xa5b4fc, c.x, c.z);
    game.callbacks.onBanner('🌙 最終形態・月蝕の嵐！光・極フック・極タックル・極脱皮の全てで決着をつけろ！');
    game.emitFloatingText('🌙 第4形態：月蝕の嵐！', c.x, 4.8, c.z, '#e0e7ff', true);
  } else if (ratio <= 0.50 && c.bossPhase < 3) {
    c.bossPhase = 3;
    c.airborne = false;
    c.highAltitude = false;
    c.moonInvuln = false;
    c.shadowVeil = false;
    c.darkBarrier = false;
    c.armorActive = true;
    c.requiresLv3Tackle = true;
    c.gimmickShield = false;
    c.bossTimer = 0;
    c.diveState = null;
    if (game.clearBossCrystals) game.clearBossCrystals();
    if (c.rig.bossAuraMesh) c.rig.bossAuraMesh.visible = true;
    soundEngine.play('bossEnrage');
    game.cameraShake = 0.55;
    game.callbacks.onBanner('🌲 第3形態・爪の急降下！古木の陰へ誘導して爪を刺させ、『💥極タックル』を叩き込め！');
    game.emitFloatingText('🦅 第3形態：爪の急降下！', c.x, 4.6, c.z, '#fef08a', true);
  } else if (ratio <= 0.75 && c.bossPhase < 2) {
    c.bossPhase = 2;
    c.shadowVeil = false;
    c.armorActive = false;
    c.airborne = true;
    c.highAltitude = true;
    c.requiresLv3Hook = true;
    c.gimmickShield = true;
    c.bossTimer = 0;
    c.diveState = null;
    spawnArenaCrystals(game, bc.x, bc.z, true);
    if (c.rig.bossAuraMesh) c.rig.bossAuraMesh.visible = true;
    soundEngine.play('bossEnrage');
    game.cameraShake = 0.5;
    game.callbacks.onBanner('🌕 第2形態・月の羽根！新月中は無敵！満月＆『☀️極ビーム』で水晶を砕き『👅極フック』で落とせ！');
    game.emitFloatingText('🌕 第2形態：月の羽根！', c.x, 4.8, c.z, '#c7d2fe', true);
  }

  // ===== 第1形態：闇のベール =====
  if (c.bossPhase === 1) {
    if (!c.shadowVeil) {
      c.bossTimer += dt;
      if (c.bossTimer >= 6.0) {
        c.shadowVeil = true;
        c.gimmickShield = true;
        c.bossTimer = 0;
        soundEngine.play('moltStealth');
        game.callbacks.onBanner('🌑 大フクロウ王が闇のベールに消えた！『☀️ひなた』か『☀️極ビーム』で照らせ！');
        game.emitFloatingText('🌑 闇のベール再展開！', c.x, 4.2, c.z, '#c4b5fd', true);
      }
    }
    c.rig.setAlertState(c.shadowVeil ? 'barrier' : null);
  }

  // ===== 第2形態：月の羽根（新月無敵 / 満月・水晶破壊→極フック撃墜）=====
  if (c.bossPhase === 2) {
    c.bossTimer += dt;
    const isNewMoon = game.state?.moonPhase === 'new';
    const crystalCount = game.bossCrystals?.length || 0;
    // 新月中は無敵バリア展開！満月かつ水晶0個でフック撃墜可能
    c.moonInvuln = isNewMoon && crystalCount > 0;
    c.darkBarrier = c.moonInvuln;

    if (c.airborne) {
      c.rig.setAlertState(crystalCount > 0 || c.moonInvuln ? 'barrier' : 'hookTarget');
      const orbitA = game.animClock * 0.9;
      c.x = bc.x + Math.cos(orbitA) * 5.2;
      c.z = bc.z + Math.sin(orbitA) * 5.2;
      if (c.attackCd <= 0) {
        c.attackCd = isNewMoon ? 1.55 : 1.95;
        spawnFeatherFan(game, tx, tz, c.effectiveAttack * 0.85, isNewMoon ? 6 : 4, isNewMoon ? 0x6366f1 : 0xe0e7ff);
        soundEngine.play('bossWarning');
      }
      return;
    }
    if (c.bossTimer > 5.4) {
      c.airborne = true;
      c.highAltitude = true;
      c.requiresLv3Hook = true;
      c.bossTimer = 0;
      spawnArenaCrystals(game, bc.x, bc.z, true);
      game.callbacks.onBanner('🌕 大フクロウ王が再び月空へ！『☀️極ビーム』で水晶を砕き『👅極フック』で落とせ！');
      return;
    }
    c.rig.setAlertState(null);
  }

  // ===== 第3形態＆第4形態の急降下ギミック（古木激突で爪が刺さり大スタン！）=====
  if (c.bossPhase === 3 || c.bossPhase === 4) {
    if (c.diveState) {
      if (c.diveState.phase === 'windup') {
        c.diveState.left -= dt;
        c.facing = Math.atan2(-c.diveState.dx, -c.diveState.dz);
        if (c.diveState.left <= 0) {
          c.diveState.phase = 'rush';
          c.diveState.left = 0.85;
          soundEngine.play('bossEnrage');
          game.emitFloatingText('🦅 爪の急降下！！', c.x, 3.8, c.z, '#fb7185', true);
        }
        return;
      }
      if (c.diveState.phase === 'rush') {
        c.diveState.left -= dt;
        const rushSpd = 18.5 * spdMult;
        c.x += c.diveState.dx * rushSpd * dt;
        c.z += c.diveState.dz * rushSpd * dt;

        // 古木6本との激突判定！古木に爪が刺さって大スタン＆鎧粉砕！
        for (const tree of elderTrees) {
          if (Math.hypot(c.x - tree.x, c.z - tree.z) <= 2.45) {
            c.diveState = null;
            c.armorActive = false;
            c.shadowVeil = false;
            c.darkBarrier = false;
            c.gimmickShield = false;
            c.bossTimer = 0;
            setBossBreak(game, c, 3.5, true);
            soundEngine.play('shatter');
            game.cameraShake = 0.65;
            game.spawnSlashEffect(5.6, 0xfef08a, c.x, c.z);
            game.spawnVoxelBurst(tree.x, tree.z, 0x34d399, 20);
            game.callbacks.onBanner('🌲 古木に爪が刺さった！大チャンス！『💥極・突進タックル』を叩き込め！');
            game.emitFloatingText('🌲 古木激突＆大スタン！', c.x, 4.2, c.z, '#fde047', true);
            return;
          }
        }
        // プレイヤー命中判定
        if (Math.hypot(c.x - game.playerPos.x, c.z - game.playerPos.z) <= c.spec.radius + 0.9 && !game.state.isMoltStealth) {
          game.damagePlayer(c.effectiveAttack * 1.15, c.x, c.z);
          c.diveState = null;
          c.attackCd = 1.6;
          return;
        }
        const maxDiveDist = game.mapMode === 'bossArena' ? 21.5 : 14.5;
        if (c.diveState.left <= 0 || Math.hypot(c.x - bc.x, c.z - bc.z) > maxDiveDist) {
          c.diveState = null;
          c.attackCd = 1.4;
        }
        return;
      }
    }

    // 第3形態の鎧再生＋急降下開始
    if (c.bossPhase === 3) {
      c.bossTimer += dt;
      if (!c.armorActive && c.bossTimer >= 5.8) {
        c.armorActive = true;
        c.requiresLv3Tackle = true;
        c.bossTimer = 0;
        game.emitFloatingText('🛡 月羽の鎧再生！古木へ誘導か極タックル！', c.x, 4.2, c.z, '#c7d2fe', true);
      }
      c.rig.setAlertState(c.armorActive ? 'barrier' : null);
      if (c.attackCd <= 0) {
        c.attackCd = 3.8;
        c.diveState = { phase: 'windup', left: 0.95, dx: nx, dz: nz };
        game.spawnEnemyTelegraph(c, tx, tz, 3.8, 0xf43f5e);
        game.emitFloatingText('⚠️ 急降下予告！古木の陰へ！', c.x, 4.2, c.z, '#fb7185', true);
        return;
      }
    }

    // 第4形態（激昂・月蝕の嵐）：闇ベール＋月蝕大波動＋急降下の複合波状
    if (c.bossPhase === 4) {
      c.rig.setAlertState(c.shadowVeil || c.darkBarrier || c.armorActive ? 'barrier' : null);
      if (!c.shadowVeil && !c.darkBarrier && !c.armorActive) {
        c.bossTimer += dt;
        if (c.bossTimer >= 6.0) {
          c.shadowVeil = true;
          c.darkBarrier = true;
          c.requiresLv2Beam = true;
          c.armorActive = true;
          c.requiresLv3Tackle = true;
          c.bossTimer = 0;
          game.emitFloatingText('🌙 月蝕の守り再展開！光→古木or極タックル！', c.x, 4.4, c.z, '#e0e7ff', true);
        }
      }
      c.novaCd = Math.max(0, (c.novaCd ?? 9.5) - dt);
      if (c.novaCd <= 0) {
        c.novaCd = 10.5;
        game.spawnHazard(bc.x, bc.z, 10.4, 2.2, c.effectiveAttack * 1.45, 0x6366f1, { isDarkNova: true, requiresLv2Stealth: true });
        soundEngine.play('windGust');
        game.callbacks.onBanner('🌙 必殺・月蝕の大波動！『🌑極・脱皮ステルス(Lv.3)』ですり抜け抜け殻を爆破させろ！');
        return;
      }
      if (c.attackCd <= 0) {
        c.bossAttackCount++;
        if (c.bossAttackCount % 3 === 0) {
          c.attackCd = 3.6;
          c.diveState = { phase: 'windup', left: 0.85, dx: nx, dz: nz };
          game.emitFloatingText('⚠️ 月蝕急降下！古木へ誘導しろ！', c.x, 4.2, c.z, '#fb7185', true);
          return;
        }
      }
    }
  }

  // 通常攻撃（羽根弾ファン / 予告強打）
  if (c.attackCd <= 0) {
    c.bossAttackCount++;
    if (c.bossAttackCount % 2 === 1 && dist <= 16) {
      c.attackCd = c.bossPhase === 4 ? 1.75 : 2.1;
      spawnFeatherFan(game, tx, tz, c.effectiveAttack * 0.85, c.bossPhase >= 4 ? 6 : 5, 0x818cf8);
      soundEngine.play('bossWarning');
      game.emitFloatingText('🌙 月影の羽嵐！', c.x, 4.2, c.z, '#c7d2fe', false);
      return;
    }
    if (dist <= c.spec.attackRange + 1.8) {
      c.telegraphLeft = c.bossPhase >= 4 ? 0.65 : 0.82;
      game.spawnEnemyTelegraph(c, tx, tz, 4.2, 0x6366f1);
      return;
    }
  }
  chaseMove(game, c, nx, nz, c.spec.speed * spdMult * (c.bossPhase >= 4 ? 1.2 : 1.0), dt);
}

// ============================================================
// ワールド4 最終ボス：大イワガニ王（全4段階・ゼロゴリ押しギミック戦）
//   第1形態(100-75%): 岩甲の王（🌑脱皮囮にハサミを刺させ背後タックル / 💥極タックル）
//   第2形態(75-50%):  泡バリア（☀️真ビームで割る / ウニ弾をかいひ・しっぽで弾き返す）
//   第3形態(50-25%):  灯台レンズ（アリーナの鏡貝レンズへ☀️ビーム照射で眩惑ブレイク）
//   第4形態(25-0%):   潮汐の嵐（潮汐加速＋大波動＋突進を岩柱へ誘導激突）
// ============================================================
function updateRockCrabKing(game, c, tx, tz, dist, nx, nz, dt, spdMult) {
  if (checkWorldBossReset(game, c, dt)) return;
  const ratio = c.hp / Math.max(1, c.maxHP);
  const bc = getBossArenaCenter(game);
  const elderTrees = getBossElderTrees(game);
  const decoy = game.activeDecoy || game.moltHusk;

  const setStage = (stage) => {
    c.bossPhase = stage;
    c.bossTimer = 0;
    c.diveState = null;
    c.armorActive = stage === 1 || stage === 4;
    c.requiresLv3Tackle = c.armorActive;
    c.darkBarrier = stage === 2;
    c.requiresLv2Beam = stage === 2;
    c.gimmickShield = stage === 3;
    if (c.rig.bossAuraMesh) c.rig.bossAuraMesh.visible = true;
    soundEngine.play('bossEnrage');
    game.cameraShake = 0.6;
    game.spawnSlashEffect(8.5, 0x22d3ee, c.x, c.z);
  };
  if (ratio <= 0.25 && c.bossPhase < 4) {
    setStage(4);
    c.novaCd = 6.0;
    game.callbacks.onBanner('🌊 最終形態・潮汐の嵐！潮の満ち引きが速まる！突進を岩柱へ誘導して激突させろ！');
    game.emitFloatingText('🌊 第4形態：潮汐の嵐！', c.x, 4.8, c.z, '#a5f3fc', true);
  } else if (ratio <= 0.50 && c.bossPhase < 3) {
    setStage(3);
    game.callbacks.onBanner('🗼 第3形態・灯台レンズ！アリーナの鏡貝レンズへ『☀️太陽ビーム』を照射して眩惑させろ！');
    game.emitFloatingText('🗼 第3形態：灯台レンズ！', c.x, 4.8, c.z, '#fef08a', true);
  } else if (ratio <= 0.75 && c.bossPhase < 2) {
    setStage(2);
    c.urchinCd = 2.5;
    game.callbacks.onBanner('🫧 第2形態・泡バリア！『☀️真・太陽ビーム(Lv.2)』で割るか、ウニ弾を弾き返せ！');
    game.emitFloatingText('🫧 第2形態：泡バリア！', c.x, 4.8, c.z, '#a5f3fc', true);
  }

  // 守りの再生（ブレイク後の猶予つき）
  c.bossTimer += dt;
  const guardDown = !c.armorActive && !c.darkBarrier && !c.gimmickShield;
  if (guardDown && c.bossTimer >= 6.2) {
    c.bossTimer = 0;
    if (c.bossPhase === 1 || c.bossPhase === 4) {
      c.armorActive = true; c.requiresLv3Tackle = true;
      game.emitFloatingText('🛡 岩甲再生！囮か岩柱か極タックル！', c.x, 4.4, c.z, '#fbbf24', true);
    } else if (c.bossPhase === 2) {
      c.darkBarrier = true; c.requiresLv2Beam = true;
      game.emitFloatingText('🫧 泡バリア再生！真ビームかウニ弾き返し！', c.x, 4.4, c.z, '#a5f3fc', true);
    } else if (c.bossPhase === 3) {
      c.gimmickShield = true;
      game.emitFloatingText('🗼 眩惑から回復！レンズへもう一度ビーム！', c.x, 4.4, c.z, '#fef08a', true);
    }
  }
  c.rig.setAlertState(c.armorActive || c.darkBarrier || c.gimmickShield ? 'barrier' : null);

  // 第1形態：脱皮囮にハサミが刺さる
  if (c.bossPhase === 1 && c.armorActive && decoy
      && Math.hypot(c.x - decoy.x, c.z - decoy.z) <= 6.0) {
    c.armorActive = false;
    c.bossTimer = 0;
    setBossBreak(game, c, 3.2, true);
    soundEngine.play('shatter');
    game.cameraShake = 0.55;
    game.spawnSlashEffect(5.2, 0x22d3ee, c.x, c.z);
    game.emitFloatingText('🦀 ハサミが抜け殻に刺さった！', c.x, 4.4, c.z, '#a5f3fc', true);
    game.callbacks.onBanner('💥 大イワガニ王のハサミが囮に刺さった！背後から総攻撃！');
    if (game.detonateMoltHusk) game.detonateMoltHusk();
    return;
  }

  // 第2形態：ウニ弾（かいひ／しっぽムチで弾き返すと泡バリアが割れる）
  if (c.bossPhase === 2) {
    c.urchinCd = Math.max(0, (c.urchinCd ?? 4.0) - dt);
    if (c.urchinCd <= 0) {
      c.urchinCd = 4.6;
      game.spawnHazard(tx, tz, 2.5, 1.05, c.effectiveAttack * 0.95, 0x1f2937, { isUrchin: true, reflectable: true });
      soundEngine.play('bossWarning');
      game.emitFloatingText('🌰 ウニ弾！かいひかしっぽで弾き返せ！', c.x, 4.4, c.z, '#e5e7eb', false);
    }
  }

  // 第4形態：潮汐の嵐（大波動＋突進）
  if (c.bossPhase === 4) {
    c.novaCd = Math.max(0, (c.novaCd ?? 8.0) - dt);
    if (c.novaCd <= 0) {
      c.novaCd = 10.0;
      game.spawnHazard(bc.x, bc.z, 10.4, 2.2, c.effectiveAttack * 1.4, 0x0891b2, { isDarkNova: true, requiresLv2Stealth: true });
      soundEngine.play('windGust');
      game.callbacks.onBanner('🌊 必殺・潮汐の大波！『🌑真・脱皮ステルス(Lv.2)』以上ですり抜けろ！');
      return;
    }
    if (c.diveState) {
      if (c.diveState.phase === 'windup') {
        c.diveState.left -= dt;
        c.facing = Math.atan2(-c.diveState.dx, -c.diveState.dz);
        if (c.diveState.left <= 0) {
          c.diveState.phase = 'rush';
          c.diveState.left = 0.9;
          soundEngine.play('bossEnrage');
          game.emitFloatingText('🦀 岩甲突進！！岩柱へ誘導しろ！', c.x, 4.2, c.z, '#fb7185', true);
        }
        return;
      }
      if (c.diveState.phase === 'rush') {
        c.diveState.left -= dt;
        const rushSpd = 17.5 * spdMult;
        c.x += c.diveState.dx * rushSpd * dt;
        c.z += c.diveState.dz * rushSpd * dt;
        for (const tree of elderTrees) {
          if (Math.hypot(c.x - tree.x, c.z - tree.z) <= 2.6) {
            c.diveState = null;
            c.armorActive = false;
            c.bossTimer = 0;
            setBossBreak(game, c, 3.5, true);
            soundEngine.play('shatter');
            game.cameraShake = 0.7;
            game.spawnSlashEffect(6.0, 0xfef08a, c.x, c.z);
            game.spawnVoxelBurst(tree.x, tree.z, 0x78716c, 22);
            game.callbacks.onBanner('🪨 岩柱に激突！岩甲が砕けた！今だ総攻撃！');
            game.emitFloatingText('🪨 岩柱激突＆大スタン！', c.x, 4.4, c.z, '#fde047', true);
            return;
          }
        }
        if (decoy && Math.hypot(c.x - decoy.x, c.z - decoy.z) <= 2.6) {
          c.diveState = null;
          c.armorActive = false;
          c.bossTimer = 0;
          setBossBreak(game, c, 3.0, true);
          soundEngine.play('shatter');
          game.emitFloatingText('🦀 囮に突進して転倒！', c.x, 4.4, c.z, '#a5f3fc', true);
          if (game.detonateMoltHusk) game.detonateMoltHusk();
          return;
        }
        if (Math.hypot(c.x - game.playerPos.x, c.z - game.playerPos.z) <= c.spec.radius + 0.9 && !game.state.isMoltStealth) {
          game.damagePlayer(c.effectiveAttack * 1.15, c.x, c.z);
          c.diveState = null;
          c.attackCd = 1.6;
          return;
        }
        if (c.diveState.left <= 0 || Math.hypot(c.x - bc.x, c.z - bc.z) > 21.5) {
          c.diveState = null;
          c.attackCd = 1.4;
        }
        return;
      }
    }
    if (c.attackCd <= 0 && c.bossAttackCount % 3 === 2) {
      c.bossAttackCount++;
      c.attackCd = 3.6;
      c.diveState = { phase: 'windup', left: 0.9, dx: nx, dz: nz };
      game.spawnEnemyTelegraph(c, tx, tz, 3.8, 0xf43f5e);
      game.emitFloatingText('⚠️ 突進予告！岩柱の陰へ！', c.x, 4.4, c.z, '#fb7185', true);
      return;
    }
  }

  // 通常攻撃（ハサミ波しぶき / 予告強打）
  if (c.attackCd <= 0) {
    c.bossAttackCount++;
    if (c.bossAttackCount % 2 === 1 && dist <= 16) {
      c.attackCd = c.bossPhase === 4 ? 1.8 : 2.15;
      for (let i = -1; i <= 1; i++) {
        const ang = Math.atan2(nz, nx) + i * 0.55;
        game.spawnHazard(c.x + Math.cos(ang) * 4.6, c.z + Math.sin(ang) * 4.6, 2.8, 1.15, c.effectiveAttack * 0.95, 0x06b6d4, { linger: 2.4, slow: true });
      }
      soundEngine.play('splash');
      game.emitFloatingText('🦀 ハサミ波しぶき！', c.x, 4.2, c.z, '#a5f3fc', false);
      return;
    }
    if (dist <= c.spec.attackRange + 1.8) {
      c.telegraphLeft = c.bossPhase >= 4 ? 0.68 : 0.85;
      game.spawnEnemyTelegraph(c, tx, tz, 4.5, 0x0891b2);
      return;
    }
  }
  chaseMove(game, c, nx, nz, c.spec.speed * spdMult * (c.bossPhase >= 4 ? 1.18 : 1.0), dt);
}
