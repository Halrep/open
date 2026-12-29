// 中ボス4種・ダンジョンボス4種・3段階最終ボス（大カラス王）の行動コントローラー
import { soundEngine } from '../sound.js';

function lerpAngle(a, b, t) {
  let diff = ((b - a) % (Math.PI * 2));
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

export function updateBossAI(game, c, dt) {
  if (c.stunTimer > 0) {
    c.stunTimer = Math.max(0, c.stunTimer - dt);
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

  if (dist > c.spec.aggroRadius + 4 && !c.spec.isMidBoss && game.mapMode === 'overworld') {
    c.rig.setAlertState(null);
    return;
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
    default:
      break;
  }
}

function chaseMove(game, c, nx, nz, speed, dt) {
  const next = game.resolveMovement(c.x, c.z, nx * speed * dt, nz * speed * dt, c.spec.radius);
  c.x = next.x;
  c.z = next.z;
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

function updateQueenAnt(game, c, tx, tz, dist, nx, nz, dt, spdMult) {
  const enraged = c.hp <= c.maxHP * 0.7;
  if (enraged && !c.enragedTriggered) {
    c.enragedTriggered = true;
    c.armorActive = true;
    if (c.rig.bossAuraMesh) c.rig.bossAuraMesh.visible = true;
    soundEngine.play('bossEnrage');
    game.callbacks.onBanner('👑 女王アリが硬い殻をまとった！『💥 突進タックル』で砕け！');
    game.emitFloatingText('🛡 甲殻展開！', c.x, 3.2, c.z, '#facc15', true);
  }
  c.rig.setAlertState(c.armorActive ? 'barrier' : null);

  // 兵隊アリを最大2体召喚
  c.bossTimer += dt;
  const minions = game.creatures.filter((m) => m.spec.kind === 'soldierAnt').length;
  if (c.bossTimer > 11.0 && minions < 2 && c.summonCount < 4) {
    c.bossTimer = 0;
    c.summonCount++;
    game.spawnCreature('soldierAnt', c.x + 2.5, c.z, 1.2);
    game.emitFloatingText('🐜 子分を呼んだ！', c.x, 3.0, c.z, '#fb923c', false);
  }

  if (c.attackCd <= 0) {
    c.bossAttackCount++;
    if (c.bossAttackCount % 3 === 0) {
      c.attackCd = 2.6;
      game.spawnHazard(c.x, c.z, 4.4, 1.05, c.effectiveAttack * 0.9, 0xd97706);
      soundEngine.play('bossWarning');
      return;
    }
    c.telegraphLeft = enraged ? 0.85 : 1.05;
    game.spawnEnemyTelegraph(c, tx, tz, 3.2, 0xef4444);
    return;
  }
  chaseMove(game, c, nx, nz, c.spec.speed * spdMult, dt);
}

function updateGreatSpider(game, c, tx, tz, dist, nx, nz, dt, spdMult) {
  c.bossTimer += dt;
  if (c.airborne) {
    c.rig.setAlertState('hookTarget');
    if (c.attackCd <= 0) {
      c.attackCd = 1.9;
      game.spawnHazard(tx, tz, 2.5, 0.85, c.effectiveAttack * 0.85, 0x4ade80, { linger: 3.0, slow: true });
      game.emitFloatingText('🕸️ 毒糸弾！', c.x, 5.2, c.z, '#4ade80', false);
    }
    if (c.bossTimer >= 7.5) {
      c.airborne = false;
      c.bossTimer = 0;
    }
    return;
  }

  c.rig.setAlertState(null);
  if (c.hp <= c.maxHP * 0.8 && c.bossTimer >= 10.5) {
    c.airborne = true;
    c.bossTimer = 0;
    soundEngine.play('bossEnrage');
    game.callbacks.onBanner('🕸️ 大ジョロウグモが高い巣に上がった！『👅 舌フック』で引きずり下ろせ！');
    return;
  }

  if (c.attackCd <= 0) {
    c.bossAttackCount++;
    if (c.bossAttackCount % 2 === 1) {
      c.attackCd = 2.4;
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
    chaseMove(game, c, nx, nz, c.spec.speed * spdMult * 1.45, dt);
    if (Math.random() < 0.35) game.spawnVoxelBurst(c.x, c.z, 0xb45309, 1);
    if (c.bossTimer >= 3.2 || dist < 2.2) {
      c.bossTimer = 0;
      c.telegraphLeft = 0.92;
      game.spawnEnemyTelegraph(c, c.x, c.z, 3.8, 0xef4444);
      soundEngine.play('bossWarning');
      game.emitFloatingText('⚠️ 突き上げ注意！', c.x, 2.2, c.z, '#f97316', true);
    }
    return;
  }

  c.rig.setAlertState(null);
  if (c.bossTimer >= 8.0) {
    c.bossTimer = 0;
    c.burrowed = true;
    c.rig.body.visible = false;
    if (c.rig.moundMesh) c.rig.moundMesh.visible = true;
    game.callbacks.onBanner('🐍 アオダイショウが潜った！『☀️ 太陽ビーム』で引きずり出せる！');
    return;
  }

  if (c.attackCd <= 0) {
    c.telegraphLeft = 0.85;
    game.spawnEnemyTelegraph(c, tx, tz, 3.4, 0x0d9488);
    return;
  }
  chaseMove(game, c, nx, nz, c.spec.speed * spdMult, dt);
}

function updateTwinCrow(game, c, tx, tz, dist, nx, nz, dt, spdMult) {
  c.bossTimer += dt;
  const enraged = c.hp <= c.maxHP * 0.5;
  if (c.airborne) {
    c.rig.setAlertState('hookTarget');
    if (c.attackCd <= 0) {
      c.attackCd = 2.2;
      game.spawnHazard(tx, tz, 2.4, 0.85, c.effectiveAttack * 0.85, 0xa855f7);
    }
    if (c.bossTimer >= 6.5) {
      c.airborne = false;
      c.bossTimer = 0;
    }
    return;
  }

  c.rig.setAlertState(null);
  if (c.twinRole === 'hover' && c.bossTimer >= 9.0) {
    c.airborne = true;
    c.bossTimer = 0;
    game.emitFloatingText('👅 舌フックで落とせ！', c.x, 3.2, c.z, '#f472b6', false);
    return;
  }

  if (enraged && c.novaCd <= 0) {
    c.novaCd = 13.0;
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

function updateCrowKing(game, c, tx, tz, dist, nx, nz, dt, spdMult) {
  const ratio = c.hp / Math.max(1, c.maxHP);

  // フェーズ判定：第1 (100-66%) → 第2 (66-33%) → 第3 (33-0%)
  if (ratio <= 0.33 && c.bossPhase < 3) {
    c.bossPhase = 3;
    c.airborne = false;
    c.darkBarrier = true;
    c.darkBarrierTimer = 0;
    c.novaCd = 9.0;
    if (c.rig.bossAuraMesh) c.rig.bossAuraMesh.visible = true;
    soundEngine.play('bossEnrage');
    game.cameraShake = 0.55;
    game.spawnSlashEffect(7.0, 0x9333ea, c.x, c.z);
    game.callbacks.onBanner('🌑 最終形態！『☀️ 太陽ビーム』で闇のバリアを砕け！');
    game.emitFloatingText('🌑 第3形態：闇のバリア！', c.x, 4.2, c.z, '#d8b4fe', true);
  } else if (ratio <= 0.66 && c.bossPhase < 2) {
    c.bossPhase = 2;
    c.airborne = true;
    c.bossTimer = 0;
    if (c.rig.bossAuraMesh) c.rig.bossAuraMesh.visible = true;
    soundEngine.play('bossEnrage');
    game.cameraShake = 0.45;
    game.callbacks.onBanner('🐦‍⬛ 第2形態！空を飛んだ！『👅 舌フック』で引きずり下ろせ！');
    game.emitFloatingText('🕊️ 飛翔！', c.x, 4.4, c.z, '#f472b6', true);
  }

  // 第2形態：飛行中は舌フックで落とすまで地上攻撃無効＆羽根の雨
  if (c.bossPhase === 2) {
    c.bossTimer += dt;
    if (c.airborne) {
      c.rig.setAlertState('hookTarget');
      // アリーナ上空を旋回
      const orbitA = game.animClock * 0.7;
      const bc = game.overworld.bossArenaCenter;
      c.x = bc.x + Math.cos(orbitA) * 4.5;
      c.z = bc.z + Math.sin(orbitA) * 4.5;
      if (c.attackCd <= 0) {
        c.attackCd = 2.0;
        spawnFeatherFan(game, tx, tz, c.effectiveAttack * 0.8, 3);
        soundEngine.play('bossWarning');
      }
      if (c.bossTimer > 12.0) {
        c.bossTimer = 0;
        c.airborne = false;
      }
      return;
    }
    // 引きずり下ろされた後に再び飛び上がる
    if (c.bossTimer > 8.5) {
      c.airborne = true;
      c.bossTimer = 0;
      game.callbacks.onBanner('🐦‍⬛ 大カラス王が再び舞い上がった！『👅 舌フック』だ！');
      return;
    }
  }

  // 第3形態：闇のバリア再生＋必殺・闇の嵐（脱皮ステルスで回避）
  if (c.bossPhase === 3) {
    c.rig.setAlertState(c.darkBarrier ? 'barrier' : null);
    if (!c.darkBarrier && c.darkBarrierTimer > 0) {
      c.darkBarrierTimer -= dt;
      if (c.darkBarrierTimer <= 0) {
        c.darkBarrier = true;
        game.emitFloatingText('🛡 バリア再生！太陽ビーム！', c.x, 4.0, c.z, '#d8b4fe', true);
      }
    }
    c.novaCd -= dt;
    if (c.novaCd <= 0) {
      c.novaCd = 12.5;
      const bc = game.overworld.bossArenaCenter;
      game.spawnHazard(bc.x, bc.z, 9.8, 2.2, c.effectiveAttack * 1.4, 0x7c3aed, { isDarkNova: true });
      soundEngine.play('bossWarning');
      game.callbacks.onBanner('⚠️ 必殺・闇の嵐！『🌑 脱皮ステルス』ですり抜けろ！');
      return;
    }
  } else {
    c.rig.setAlertState(null);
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
  const enraged = c.hp <= c.maxHP * 0.7;
  if (enraged && !c.enragedTriggered) {
    c.enragedTriggered = true;
    c.armorActive = true;
    c.requiresLv2Tackle = true;
    if (c.rig.bossAuraMesh) c.rig.bossAuraMesh.visible = true;
    soundEngine.play('bossEnrage');
    game.callbacks.onBanner('👑 オオスズメバチ女王が鉄針の殻をまとった！『💥 真・突進タックル(Lv.2)』で砕け！');
    game.emitFloatingText('🛡 鉄殻展開！', c.x, 3.4, c.z, '#facc15', true);
  }
  c.rig.setAlertState(c.armorActive ? 'barrier' : null);

  c.bossTimer += dt;
  const minions = game.creatures.filter((m) => m.spec.kind === 'hornetScout').length;
  if (c.bossTimer > 10.5 && minions < 2 && c.summonCount < 5) {
    c.bossTimer = 0;
    c.summonCount++;
    game.spawnCreature('hornetScout', c.x + 2.6, c.z, 1.2);
    game.emitFloatingText('🐝 スズメバチ兵を呼んだ！', c.x, 3.0, c.z, '#facc15', false);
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
  if (c.airborne) {
    c.rig.setAlertState('hookTarget');
    if (c.attackCd <= 0) {
      c.attackCd = 1.75;
      game.spawnHazard(tx, tz, 2.9, 0.85, c.effectiveAttack * 0.85, 0x22c55e, { linger: 3.6, slow: true });
      game.emitFloatingText('🐸 猛毒弾！', c.x, 5.2, c.z, '#4ade80', false);
    }
    if (c.bossTimer >= 8.0) {
      c.airborne = false;
      c.highAltitude = false;
      c.bossTimer = 0;
    }
    return;
  }
  c.rig.setAlertState(null);
  if (c.hp <= c.maxHP * 0.85 && c.bossTimer >= 9.5) {
    c.airborne = true;
    c.highAltitude = true;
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
  c.bossTimer += dt;
  const enraged = c.hp <= c.maxHP * 0.7;
  if (enraged && !c.enragedTriggered) {
    c.enragedTriggered = true;
    c.darkBarrier = true;
    c.requiresLv2Beam = true;
    c.darkBarrierTimer = 0;
    if (c.rig.bossAuraMesh) c.rig.bossAuraMesh.visible = true;
    soundEngine.play('bossEnrage');
    game.callbacks.onBanner('🐉 黄金ヤマカガシが雷障壁を展開！『☀️ 真・太陽ビーム(Lv.2)』で焼き切れ！');
  }
  if (c.enragedTriggered && !c.darkBarrier && c.darkBarrierTimer > 0) {
    c.darkBarrierTimer -= dt;
    if (c.darkBarrierTimer <= 0) {
      c.darkBarrier = true;
      c.requiresLv2Beam = true;
      game.emitFloatingText('🛡 雷障壁再生！', c.x, 3.4, c.z, '#fde047', true);
    }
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
  if (c.bossTimer >= 8.5) {
    c.bossTimer = 0;
    c.burrowed = true;
    c.rig.body.visible = false;
    if (c.rig.moundMesh) c.rig.moundMesh.visible = true;
    game.callbacks.onBanner('🐉 黄金ヤマカガシが潜った！『☀️ 真・太陽ビーム』で叩き起こせ！');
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
  if (c.airborne) {
    c.rig.setAlertState('hookTarget');
    if (c.attackCd <= 0) {
      c.attackCd = 1.8;
      spawnFeatherFan(game, tx, tz, c.effectiveAttack * 0.85, 5, 0xf59e0b);
      soundEngine.play('bossWarning');
    }
    if (c.bossTimer >= 8.5) {
      c.airborne = false;
      c.highAltitude = false;
      c.bossTimer = 0;
    }
    return;
  }
  c.rig.setAlertState(null);
  if (c.bossTimer >= 10.0) {
    c.airborne = true;
    c.highAltitude = true;
    c.bossTimer = 0;
    soundEngine.play('bossEnrage');
    game.callbacks.onBanner('🦅 イヌワシ将軍が高空へ舞い上がった！『👅 真・舌フック(Lv.2)』だ！');
    return;
  }
  if (enraged && c.novaCd <= 0) {
    c.novaCd = 12.0;
    game.spawnHazard(c.x, c.z, 9.2, 2.0, c.effectiveAttack * 1.25, 0xf97316, { isDarkNova: true, requiresLv2Stealth: true });
    soundEngine.play('windGust');
    game.callbacks.onBanner('🌪️ 将軍の暴風波！『🌑 真・脱皮ステルス(Lv.2)』ですり抜けろ！');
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

function updateKiteKing(game, c, tx, tz, dist, nx, nz, dt, spdMult) {
  const ratio = c.hp / Math.max(1, c.maxHP);

  // フェーズ判定：第1 (100-66%) → 第2 (66-33%) → 第3 (33-0%)
  if (ratio <= 0.33 && c.bossPhase < 3) {
    c.bossPhase = 3;
    c.airborne = false;
    c.highAltitude = false;
    c.armorActive = false;
    c.darkBarrier = true;
    c.requiresLv2Beam = true;
    c.darkBarrierTimer = 0;
    c.novaCd = 8.0;
    if (c.rig.bossAuraMesh) c.rig.bossAuraMesh.visible = true;
    soundEngine.play('bossEnrage');
    game.cameraShake = 0.65;
    game.spawnSlashEffect(8.0, 0xf97316, c.x, c.z);
    game.callbacks.onBanner('🔥 最終形態！『☀️ 真・太陽ビーム(Lv.2)』で嵐の障壁を焼き切れ！');
    game.emitFloatingText('🔥 第3形態：天空の嵐！', c.x, 4.6, c.z, '#fde047', true);
  } else if (ratio <= 0.66 && c.bossPhase < 2) {
    c.bossPhase = 2;
    c.armorActive = false;
    c.airborne = true;
    c.highAltitude = true;
    c.bossTimer = 0;
    if (c.rig.bossAuraMesh) c.rig.bossAuraMesh.visible = true;
    soundEngine.play('bossEnrage');
    game.cameraShake = 0.5;
    game.callbacks.onBanner('🦅 第2形態！大トンビ王が高空旋回！『👅 真・舌フック(Lv.2)』で落とせ！');
    game.emitFloatingText('🌪️ 高空飛翔！', c.x, 4.8, c.z, '#facc15', true);
  }

  // 第1形態：鉄羽ガード（真・突進タックルで砕く）
  if (c.bossPhase === 1) {
    c.bossTimer += dt;
    if (!c.armorActive && c.bossTimer >= 9.0) {
      c.armorActive = true;
      c.requiresLv2Tackle = true;
      c.bossTimer = 0;
      game.emitFloatingText('🛡 鉄羽ガード！真タックル！', c.x, 4.2, c.z, '#fde047', true);
    }
    c.rig.setAlertState(c.armorActive ? 'barrier' : null);
  }

  // 第2形態：高空旋回（真・舌フックで引きずり下ろす）＋落雷＆羽嵐
  if (c.bossPhase === 2) {
    c.bossTimer += dt;
    if (c.airborne) {
      c.rig.setAlertState('hookTarget');
      const orbitA = game.animClock * 0.85;
      const bc = game.overworld.bossArenaCenter;
      c.x = bc.x + Math.cos(orbitA) * 5.0;
      c.z = bc.z + Math.sin(orbitA) * 5.0;
      if (c.attackCd <= 0) {
        c.attackCd = 1.75;
        spawnFeatherFan(game, tx, tz, c.effectiveAttack * 0.85, 4, 0xf97316);
        soundEngine.play('thunder');
      }
      if (c.bossTimer > 12.5) {
        c.bossTimer = 0;
        c.airborne = false;
        c.highAltitude = false;
      }
      return;
    }
    if (c.bossTimer > 7.8) {
      c.airborne = true;
      c.highAltitude = true;
      c.bossTimer = 0;
      game.callbacks.onBanner('🦅 大トンビ王が再び高空へ！『👅 真・舌フック(Lv.2)』だ！');
      return;
    }
  }

  // 第3形態：嵐の障壁再生（真・太陽ビーム）＋必殺・大竜巻（真・脱皮ステルス）
  if (c.bossPhase === 3) {
    c.rig.setAlertState(c.darkBarrier ? 'barrier' : null);
    if (!c.darkBarrier && c.darkBarrierTimer > 0) {
      c.darkBarrierTimer -= dt;
      if (c.darkBarrierTimer <= 0) {
        c.darkBarrier = true;
        c.requiresLv2Beam = true;
        game.emitFloatingText('🛡 嵐障壁再生！真ビーム！', c.x, 4.4, c.z, '#fde047', true);
      }
    }
    c.novaCd -= dt;
    if (c.novaCd <= 0) {
      c.novaCd = 11.5;
      const bc = game.overworld.bossArenaCenter;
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
