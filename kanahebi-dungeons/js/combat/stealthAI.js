// 敵のステルス検知AI（うろうろ → ❓あやしむ → ❗追いかける → 🔍探す → うろうろ）
import { soundEngine } from '../sound.js';
import { isPlayerStealthHidden } from '../world/hiding.js';

function lerpAngle(a, b, t) {
  let diff = ((b - a) % (Math.PI * 2));
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

export function canEnemySeePlayer(c, playerPos, playerHidden, visionMult = 1.0, isMoltStealth = false) {
  const dx = playerPos.x - c.x;
  const dz = playerPos.z - c.z;
  const dist = Math.hypot(dx, dz);

  // 脱皮ステルス中は完全に見えない
  if (isMoltStealth) return { seen: false, instant: false, dist };

  // 隠れ場所に入っているときは極近距離（ぶつかりそうな距離）以外見えない
  if (playerHidden) {
    if (dist < 1.35) return { seen: true, instant: true, dist };
    return { seen: false, instant: false, dist };
  }

  const maxRange = (c.spec.visionRange || c.spec.aggroRadius || 9.5) * visionMult;
  if (dist > maxRange) return { seen: false, instant: false, dist };

  // 背面からの接近（2.4m以内）は気づきやすく、その外なら不意打ちチャンス！
  if (dist < 2.15) return { seen: true, instant: false, dist };

  const fwdX = -Math.sin(c.facing);
  const fwdZ = -Math.cos(c.facing);
  const ux = dist > 0.001 ? dx / dist : 0;
  const uz = dist > 0.001 ? dz / dist : -1;
  const dot = fwdX * ux + fwdZ * uz;
  const halfAngle = (c.spec.visionAngle || Math.PI * 0.65) * 0.5;
  const inCone = dot >= Math.cos(halfAngle);

  if (!inCone) return { seen: false, instant: false, dist };
  return {
    seen: true,
    instant: dist <= maxRange * 0.62,
    dist,
  };
}

export function alertNearbyPack(creatures, source, tx, tz) {
  const rad = source.spec.packAlertRadius || 0;
  if (rad <= 0) return;
  for (const ally of creatures) {
    if (ally === source || ally.spec.isPrey || ally.spec.isBoss) continue;
    if (ally.aiState === 'chase') continue;
    if (Math.hypot(ally.x - source.x, ally.z - source.z) <= rad) {
      ally.aiState = 'chase';
      ally.suspicion = 1;
      ally.lastKnownX = tx;
      ally.lastKnownZ = tz;
      ally.searchTimer = 3.2;
      ally.attackCd = Math.min(ally.attackCd, 0.35 + Math.random() * 0.45);
      ally.rig.setAlertState('chase');
    }
  }
}

export function isBackstabHit(c, playerPos) {
  if (c.spec.isPrey || c.spec.isBoss) return false;
  if (c.aiState !== 'chase') return true;
  const fwdX = -Math.sin(c.facing);
  const fwdZ = -Math.cos(c.facing);
  const dx = playerPos.x - c.x;
  const dz = playerPos.z - c.z;
  const len = Math.hypot(dx, dz) || 1;
  const dot = fwdX * (dx / len) + fwdZ * (dz / len);
  return dot < -0.35;
}

export function updateStealthEnemyAI(game, c, dt) {
  if (c.stunTimer > 0) {
    c.stunTimer = Math.max(0, c.stunTimer - dt);
    c.rig.setAlertState('stunned');
    return;
  }

  const diff = game.currentDifficulty;
  const decoy = game.activeDecoy || game.moltHusk;
  const isHidden = isPlayerStealthHidden(game);
  const targetPos = decoy ? { x: decoy.x, z: decoy.z } : game.playerPos;

  // ワールド3の月位相による視界変化（満月: 視界広 / 新月: 暗闇で隠れやすい、ひなた発光中は見られやすい）
  let moonVisionMult = 1.0;
  if (game.currentWorldId === 'world3') {
    if (game.state?.moonPhase === 'new') {
      moonVisionMult = game.state?.isSunBasking ? 1.05 : 0.72;
    } else {
      moonVisionMult = 1.25;
    }
  }
  const effectiveVisionMult = (diff.visionMult || 1.0) * moonVisionMult;

  let sight = decoy
    ? { seen: Math.hypot(decoy.x - c.x, decoy.z - c.z) < 12, instant: true, dist: Math.hypot(decoy.x - c.x, decoy.z - c.z) }
    : canEnemySeePlayer(c, game.playerPos, isHidden, effectiveVisionMult, game.state.isMoltStealth);

  // ヨルガは「ひなた」の光に反応して近寄ってくる
  if (!decoy && !sight.seen && c.spec.kind === 'nightMoth' && game.state?.isSunBasking && !game.state?.isMoltStealth) {
    const dLight = Math.hypot(game.playerPos.x - c.x, game.playerPos.z - c.z);
    if (dLight < 13.5) {
      sight = { seen: true, instant: false, dist: dLight };
    }
  }

  const prevState = c.aiState || 'wander';

  // 状態遷移
  if (sight.seen) {
    c.lastKnownX = targetPos.x;
    c.lastKnownZ = targetPos.z;
    if (sight.instant || prevState === 'chase' || decoy) {
      c.suspicion = 1;
      if (prevState !== 'chase') {
        c.aiState = 'chase';
        soundEngine.play('alert');
        game.emitFloatingText('!', c.x, 1.9, c.z, '#fb7185', true);
        if (!decoy) alertNearbyPack(game.creatures, c, targetPos.x, targetPos.z);
      }
      c.searchTimer = 3.2;
    } else {
      c.suspicion = Math.min(1, (c.suspicion || 0) + dt * 1.45);
      if (c.suspicion >= 1) {
        c.aiState = 'chase';
        c.searchTimer = 3.2;
        soundEngine.play('alert');
        game.emitFloatingText('!', c.x, 1.9, c.z, '#fb7185', true);
        alertNearbyPack(game.creatures, c, targetPos.x, targetPos.z);
      } else if (prevState === 'wander' || prevState === 'search') {
        c.aiState = 'suspicious';
        soundEngine.play('suspicious');
      }
    }
  } else {
    if (prevState === 'chase') {
      c.aiState = 'search';
      c.searchTimer = 3.2;
    } else if (prevState === 'suspicious') {
      c.suspicion = Math.max(0, (c.suspicion || 0) - dt * 0.65);
      if (c.suspicion <= 0) c.aiState = 'wander';
    } else if (prevState === 'search') {
      c.searchTimer -= dt;
      if (c.searchTimer <= 0) {
        c.aiState = 'wander';
        c.suspicion = 0;
      }
    }
  }

  // 頭上マーカー更新
  if (c.aiState === 'suspicious') c.rig.setAlertState('suspicious');
  else if (c.aiState === 'chase') c.rig.setAlertState('chase');
  else if (c.aiState === 'search') c.rig.setAlertState('search');
  else c.rig.setAlertState(null);

  const spdMult = diff.enemySpeedMult;

  if (c.aiState === 'chase') {
    const tx = decoy ? decoy.x : c.lastKnownX;
    const tz = decoy ? decoy.z : c.lastKnownZ;
    const dx = tx - c.x;
    const dz = tz - c.z;
    const dist = Math.hypot(dx, dz);
    const nx = dist > 0.01 ? dx / dist : 0;
    const nz = dist > 0.01 ? dz / dist : -1;
    c.facing = lerpAngle(c.facing, Math.atan2(-nx, -nz), Math.min(1, dt * 9));

    if (dist <= c.spec.attackRange && c.attackCd <= 0) {
      if (c.spec.usesTelegraph) {
        c.telegraphTargetX = tx;
        c.telegraphTargetZ = tz;
        c.telegraphLeft = 0.85;
        game.spawnEnemyTelegraph(c, tx, tz, 2.35, 0xef4444);
      } else {
        c.attackCd = 0.95 + Math.random() * 0.25;
        const lunge = game.resolveMovement(c.x, c.z, nx * 0.65, nz * 0.65, c.spec.radius);
        c.x = lunge.x;
        c.z = lunge.z;
        if (!decoy && Math.hypot(game.playerPos.x - c.x, game.playerPos.z - c.z) <= c.spec.attackRange + 0.62) {
          game.damagePlayer(c.effectiveAttack, c.x, c.z);
        }
      }
    } else if (dist > c.spec.attackRange * 0.68) {
      // 群れの回り込みオフセット（全員が同じ線に並ばないようにする）
      const bias = dist > 3.2 ? (c.spec.flankBias || 0) * (c.flankSign || 1) : 0;
      const moveX = nx - nz * bias;
      const moveZ = nz + nx * bias;
      const mLen = Math.hypot(moveX, moveZ) || 1;
      const spd = c.spec.speed * spdMult * 1.06 * dt;
      const next = game.resolveMovement(c.x, c.z, (moveX / mLen) * spd, (moveZ / mLen) * spd, c.spec.radius);
      c.x = next.x;
      c.z = next.z;
    }
    return;
  }

  if (c.aiState === 'suspicious') {
    const dx = c.lastKnownX - c.x;
    const dz = c.lastKnownZ - c.z;
    if (Math.hypot(dx, dz) > 0.1) {
      c.facing = lerpAngle(c.facing, Math.atan2(-dx, -dz), Math.min(1, dt * 6));
    }
    return;
  }

  if (c.aiState === 'search') {
    const dx = c.lastKnownX - c.x;
    const dz = c.lastKnownZ - c.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 1.2) {
      const spd = c.spec.speed * spdMult * 0.72 * dt;
      const next = game.resolveMovement(c.x, c.z, (dx / dist) * spd, (dz / dist) * spd, c.spec.radius);
      c.x = next.x;
      c.z = next.z;
      c.facing = lerpAngle(c.facing, Math.atan2(-dx, -dz), Math.min(1, dt * 7));
    } else {
      c.facing += Math.sin(game.animClock * 3.4 + c.animPhase) * dt * 2.4;
    }
    return;
  }

  // うろうろ巡回
  c.wanderTimer -= dt;
  if (c.wanderTimer <= 0) {
    c.wanderTimer = 2.0 + Math.random() * 2.2;
    const hx = c.homeX - c.x;
    const hz = c.homeZ - c.z;
    const hDist = Math.hypot(hx, hz);
    if (hDist > 7.5) {
      c.wanderX = hx / hDist;
      c.wanderZ = hz / hDist;
    } else {
      const a = Math.random() * Math.PI * 2;
      c.wanderX = Math.cos(a) * 0.55;
      c.wanderZ = Math.sin(a) * 0.55;
    }
  }
  if (Math.hypot(c.wanderX, c.wanderZ) > 0.05) {
    const spd = c.spec.speed * spdMult * 0.50 * dt;
    const next = game.resolveMovement(c.x, c.z, c.wanderX * spd, c.wanderZ * spd, c.spec.radius);
    c.x = next.x;
    c.z = next.z;
    c.facing = lerpAngle(c.facing, Math.atan2(-c.wanderX, -c.wanderZ), Math.min(1, dt * 6));
  }
}
