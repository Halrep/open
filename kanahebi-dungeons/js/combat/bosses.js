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

function spawnFeatherFan(game, tx, tz, damage, count) {
  for (let i = 0; i < count; i++) {
    const ang = (i * Math.PI * 2) / Math.max(1, count) + game.animClock * 0.5;
    const rad = i === 0 ? 0 : 3.2;
    game.spawnHazard(tx + Math.cos(ang) * rad, tz + Math.sin(ang) * rad, 2.25, 0.88 + i * 0.2, damage, 0xa855f7);
  }
}
