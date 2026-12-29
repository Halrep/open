import { CREATURE_SPECS, ENCHANTMENTS } from './config.js';
import { KanahebiGame } from './game.js';
import { soundEngine } from './sound.js';

// DOM参照
const $ = (id) => document.getElementById(id);
const canvas = $('game-canvas');
const damageFlashEl = $('damage-flash');
const floatingLayer = $('floating-layer');
const hud = $('hud');
const titleOverlay = $('title-overlay');
const levelUpModal = $('levelup-modal');
const pauseModal = $('pause-modal');
const encyclopediaModal = $('encyclopedia-modal');
const victoryOverlay = $('victory-overlay');
const gameOverOverlay = $('gameover-overlay');
const bannerEl = $('banner');
const minimapCanvas = $('minimap');
const minimapCtx = minimapCanvas.getContext('2d');

let bannerTimer = null;
let flashTimer = null;
let currentState = null;

function showBanner(msg) {
  bannerEl.textContent = msg;
  bannerEl.classList.remove('hidden');
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => {
    bannerEl.classList.add('hidden');
  }, 2800);
}

function triggerDamageFlash() {
  damageFlashEl.classList.add('active');
  clearTimeout(flashTimer);
  flashTimer = setTimeout(() => {
    damageFlashEl.classList.remove('active');
  }, 140);
}

function addFloatingText({ text, x, y, color, isLarge }) {
  const el = document.createElement('div');
  el.className = 'float-text';
  el.textContent = text;
  el.style.left = `${Math.max(32, Math.min(window.innerWidth - 32, x))}px`;
  el.style.top = `${Math.max(40, Math.min(window.innerHeight - 60, y))}px`;
  el.style.color = color;
  el.style.fontSize = isLarge ? '22px' : '16px';
  floatingLayer.appendChild(el);
  setTimeout(() => el.remove(), 860);
}

function drawMinimap(mm) {
  if (!mm) return;
  const ctx = minimapCtx;
  const w = minimapCanvas.width;
  const h = minimapCanvas.height;
  const half = w / 2;
  const mapRadius = half - 8;
  const toX = (nx) => half + nx * mapRadius;
  const toZ = (nz) => half + nz * mapRadius;

  // 正確なバイオーム境界（x = 4, z = -4）で4エリア色分け
  const splitPxX = toX(mm.splitX ?? 0);
  const splitPxZ = toZ(mm.splitZ ?? 0);

  ctx.fillStyle = '#2e7d32'; ctx.fillRect(0, 0, splitPxX, splitPxZ);                     // 北西：切り株の森
  ctx.fillStyle = '#4b4453'; ctx.fillRect(splitPxX, 0, w - splitPxX, splitPxZ);          // 北東：カラスのなわばり
  ctx.fillStyle = '#5dbb47'; ctx.fillRect(0, splitPxZ, splitPxX, h - splitPxZ);          // 南西：はじまりの草むら
  ctx.fillStyle = '#b89f74'; ctx.fillRect(splitPxX, splitPxZ, w - splitPxX, h - splitPxZ); // 南東：日向ぼっこ岩場

  // 十字の道
  ctx.fillStyle = 'rgba(196, 164, 124, 0.85)';
  ctx.fillRect(splitPxX - 4, 0, 8, h);
  ctx.fillRect(0, splitPxZ - 4, w, 8);

  // 池（水色）
  if (mm.pond) {
    const pw = mm.pond.w * mapRadius;
    const ph = mm.pond.h * mapRadius;
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(toX(mm.pond.x) - pw / 2, toZ(mm.pond.z) - ph / 2, pw, ph);
  }

  // 日向ぼっこ岩（暖かい金色）
  if (mm.sunSlabs) {
    ctx.fillStyle = '#fde047';
    for (const s of mm.sunSlabs) {
      ctx.beginPath();
      ctx.arc(toX(s.x), toZ(s.z), 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // ボスアリーナリング
  if (mm.bossArena) {
    ctx.beginPath();
    ctx.strokeStyle = 'rgba(192, 132, 252, 0.85)';
    ctx.lineWidth = 2.5;
    ctx.arc(toX(mm.bossArena.x), toZ(mm.bossArena.z), 20, 0, Math.PI * 2);
    ctx.stroke();
  }

  // 生き物ドット
  for (const d of mm.dots) {
    const px = toX(d.x);
    const pz = toZ(d.z);
    ctx.beginPath();
    if (d.kind === 'boss') {
      ctx.fillStyle = '#c084fc';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.arc(px, pz, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      continue;
    } else if (d.kind === 'enemy') {
      ctx.fillStyle = '#ef4444';
      ctx.arc(px, pz, 4.5, 0, Math.PI * 2);
    } else if (d.kind === 'decoy') {
      ctx.fillStyle = '#facc15';
      ctx.arc(px, pz, 5.2, 0, Math.PI * 2);
    } else {
      ctx.fillStyle = '#bef264';
      ctx.arc(px, pz, 3.6, 0, Math.PI * 2);
    }
    ctx.fill();
  }

  // プレイヤー位置＆向いている方向の三角矢印
  const ux = toX(mm.playerX);
  const uz = toZ(mm.playerZ);
  const facing = mm.playerFacing || 0;
  const fx = -Math.sin(facing);
  const fz = -Math.cos(facing);
  const rx = -fz;
  const rz = fx;

  ctx.beginPath();
  ctx.moveTo(ux + fx * 11, uz + fz * 11);
  ctx.lineTo(ux - fx * 6 + rx * 7, uz - fz * 6 + rz * 7);
  ctx.lineTo(ux - fx * 6 - rx * 7, uz - fz * 6 - rz * 7);
  ctx.closePath();
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#15803d';
  ctx.lineWidth = 3;
  ctx.fill();
  ctx.stroke();
}

function renderStats(targetEl, state, includeBest = false) {
  const bestHtml = includeBest && state.records?.bestClearSeconds != null
    ? `<div class="stat-cell"><small>最速クリア</small><b>${state.records.bestClearSeconds} 秒</b></div>`
    : '';
  targetEl.innerHTML = `
    <div class="stat-cell"><small>到達レベル</small><b>Lv.${state.level}</b></div>
    <div class="stat-cell"><small>食べた虫</small><b>${state.eatenBugs} 匹</b></div>
    <div class="stat-cell"><small>たおした天敵</small><b>${state.defeatedEnemies} 匹</b></div>
    <div class="stat-cell"><small>ぼうけん時間</small><b>${state.playSeconds} 秒</b></div>
    ${bestHtml}
  `;
}

function renderPauseModal(state) {
  $('pause-stats').innerHTML = `
    <div class="stat-cell"><small>こうげき</small><b>${state.stats.attack}</b></div>
    <div class="stat-cell"><small>ぼうぎょ</small><b>${state.stats.defense}</b></div>
    <div class="stat-cell"><small>スピード</small><b>${state.stats.speed}</b></div>
    <div class="stat-cell"><small>会心率</small><b>${state.stats.critPct}%</b></div>
  `;

  const pills = $('pause-enchants');
  pills.innerHTML = '';
  const entries = Object.entries(state.enchantRanks || {}).filter(([, rank]) => rank > 0);
  if (entries.length === 0) {
    pills.innerHTML = '<span class="enc-empty">まだパワーアップを覚えていません</span>';
    return;
  }
  for (const [id, rank] of entries) {
    const enc = ENCHANTMENTS.find((e) => e.id === id);
    if (!enc) continue;
    const span = document.createElement('span');
    span.className = 'enc-pill';
    span.style.borderColor = enc.accent;
    span.textContent = `${enc.icon} ${enc.title} Lv.${rank}`;
    pills.appendChild(span);
  }
}

function renderEncyclopedia(records) {
  const encData = records?.encyclopedia || {};
  const specs = Object.values(CREATURE_SPECS);
  const discoveredCount = specs.filter((s) => (encData[s.kind]?.count || 0) > 0).length;
  $('book-progress').textContent = `${discoveredCount} / ${specs.length}`;

  const grid = $('book-grid');
  grid.innerHTML = '';
  for (const spec of specs) {
    const count = encData[spec.kind]?.count || 0;
    const discovered = count > 0;
    const card = document.createElement('div');
    const roleClass = spec.isBoss ? 'boss' : (spec.isPrey ? 'prey' : 'enemy');
    card.className = `book-card ${discovered ? roleClass : 'locked'}`;
    if (discovered) {
      const verb = spec.isPrey ? '食べた' : 'たおした';
      card.innerHTML = `
        <div class="book-card-head">
          <span class="book-icon">${spec.icon}</span>
          <span class="book-count">${verb} ${count}</span>
        </div>
        <div class="book-name">${spec.name}</div>
        <div class="book-trivia">${spec.trivia}</div>
      `;
    } else {
      card.innerHTML = `
        <div class="book-card-head">
          <span class="book-icon">❓</span>
          <span class="book-count">未発見</span>
        </div>
        <div class="book-name">？？？</div>
        <div class="book-trivia">庭のどこかに生息しているらしい…</div>
      `;
    }
    grid.appendChild(card);
  }
}

function updateCooldownButton(curtainId, textId, ratio, secondsLeft) {
  $(curtainId).style.height = `${ratio * 100}%`;
  const textEl = $(textId);
  if (secondsLeft > 0) {
    textEl.textContent = `${secondsLeft}`;
    textEl.classList.remove('hidden');
  } else {
    textEl.classList.add('hidden');
  }
}

let lastPhase = 'title';

function syncUI(state) {
  currentState = state;
  const isPlayingOrModal =
    state.phase === 'playing' || state.phase === 'levelUpSelection' || state.phase === 'paused';
  hud.classList.toggle('hidden', !isPlayingOrModal);
  titleOverlay.classList.toggle('hidden', state.phase !== 'title');
  levelUpModal.classList.toggle('hidden', state.phase !== 'levelUpSelection');
  pauseModal.classList.toggle('hidden', state.phase !== 'paused');
  victoryOverlay.classList.toggle('hidden', state.phase !== 'victory');
  gameOverOverlay.classList.toggle('hidden', state.phase !== 'gameOver');

  // タイトルのベスト記録バッジ更新
  if (state.phase === 'title') {
    const rec = state.records;
    const totalSpecies = Object.keys(CREATURE_SPECS).length;
    const found = Object.values(rec?.encyclopedia || {}).filter((e) => e.count > 0).length;
    const parts = [];
    if (rec?.bestClearSeconds != null) parts.push(`🏆 最速クリア ${rec.bestClearSeconds}秒`);
    if (rec?.totalWins > 0) parts.push(`👑 討伐 ${rec.totalWins}回`);
    if (found > 0) parts.push(`📖 図鑑 ${found}/${totalSpecies}`);
    const recEl = $('title-record');
    if (parts.length > 0) {
      recEl.textContent = parts.join('  ・  ');
      recEl.classList.remove('hidden');
    } else {
      recEl.classList.add('hidden');
    }
  }

  if (state.phase === 'levelUpSelection' && lastPhase !== 'levelUpSelection') {
    if (state.levelUpReason === 'scale') {
      $('levelup-title').textContent = '💎 ウロコ覚醒！ 💎';
      $('levelup-sub').textContent = '集めたウロコの力で パワーアップを 1つ えらぼう！';
    } else {
      $('levelup-title').textContent = `✨ レベルアップ！ Lv.${state.level} ✨`;
      $('levelup-sub').textContent = 'カナヘビのパワーアップを 1つ えらぼう！';
    }
    const container = $('levelup-cards');
    container.innerHTML = '';
    state.levelUpChoices.forEach((enc, idx) => {
      const rank = state.enchantRanks[enc.id] || 0;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'enchant-card';
      btn.style.borderColor = enc.accent;
      btn.innerHTML = `
        <span class="key-hint">${idx + 1}</span>
        <span class="enc-icon">${enc.icon}</span>
        <span class="enc-title">${enc.title}</span>
        <span class="enc-rank">ランク ${rank} → ${rank + 1}</span>
        <span class="enc-desc">${enc.desc}</span>
      `;
      btn.addEventListener('click', () => game.selectEnchantment(enc.id));
      container.appendChild(btn);
    });
  }

  if (state.phase === 'paused' && lastPhase !== 'paused') {
    renderPauseModal(state);
  }

  if (state.phase === 'victory' && lastPhase !== 'victory') {
    $('victory-new-record').classList.toggle('hidden', !state.isNewRecord);
    renderStats($('victory-stats'), state, true);
  }
  if (state.phase === 'gameOver' && lastPhase !== 'gameOver') {
    renderStats($('gameover-stats'), state, true);
  }
  lastPhase = state.phase;

  // ステータスバー更新
  $('hud-level').textContent = `Lv.${state.level}`;
  $('hud-evo').textContent = state.evolution.title;
  $('hud-sun-badge').classList.toggle('hidden', !state.isSunBasking);
  $('hud-slab-badge').classList.toggle('hidden', !state.onSunSlab);
  $('hud-water-badge').classList.toggle('hidden', !state.isWaterBoosted);

  const hpRatio = Math.max(0, Math.min(1, state.hp / Math.max(1, state.maxHP)));
  const hpFill = $('hud-hp-fill');
  hpFill.style.width = `${hpRatio * 100}%`;
  hpFill.classList.toggle('low', hpRatio <= 0.35);
  $('hud-hp-text').textContent = `HP ${state.hp} / ${state.maxHP}`;

  const xpRatio = Math.max(0, Math.min(1, state.xp / Math.max(1, state.xpToNext)));
  $('hud-xp-fill').style.width = `${xpRatio * 100}%`;

  $('hud-bugs').textContent = state.eatenBugs;
  $('hud-enemies').textContent = state.defeatedEnemies;
  $('hud-scales').textContent = state.scales;
  $('hud-scale-cost').textContent = state.scaleUpgradeCost;
  $('btn-scale-upgrade').classList.toggle('ready', state.canScaleUpgrade);
  $('hud-scale-ready').classList.toggle('hidden', !state.canScaleUpgrade);

  $('hud-quest-text').textContent = state.questText;
  $('hud-quest-prog').textContent = `目標: ${state.questProgress}`;

  const areaBadge = $('hud-area-badge');
  areaBadge.textContent = state.currentArea.name;
  areaBadge.style.background = state.currentArea.badgeColor;

  // ボスバー
  const bossBar = $('boss-bar');
  bossBar.classList.toggle('hidden', !state.bossVisible);
  bossBar.classList.toggle('enraged', !!state.bossEnraged);
  if (state.bossVisible) {
    $('boss-name').textContent = state.bossEnraged
      ? `🔥 怒りの${state.bossName}`
      : `👑 ${state.bossName}`;
    const bRatio = Math.max(0, Math.min(1, state.bossHP / Math.max(1, state.bossMaxHP)));
    $('boss-hp-fill').style.width = `${bRatio * 100}%`;
  }

  // クールタイム・状態反映
  updateCooldownButton('cd-dodge', 'cd-text-dodge', state.dodgeCdRatio, state.dodgeCdLeft);
  updateCooldownButton('cd-tailwhip', 'cd-text-tailwhip', state.tailWhipCdRatio, state.tailWhipCdLeft);
  updateCooldownButton('cd-sunbask', 'cd-text-sunbask', state.sunBaskCdRatio, state.sunBaskCdLeft);
  updateCooldownButton('cd-taildrop', 'cd-text-taildrop', state.tailDropCdRatio, state.tailDropCdLeft);

  $('btn-sunbask').classList.toggle('highlighted', state.isSunBasking);
  $('btn-taildrop').classList.toggle('highlighted', state.isTailDropped);
  $('label-taildrop').textContent = state.isTailDropped ? '再生まち' : 'しっぽ切り';

  const potionBtn = $('btn-potion');
  potionBtn.classList.toggle('empty', state.potionCharge <= 0);
  $('label-potion').textContent = `回復×${state.potionCharge}`;

  const atkBtn = $('btn-attack');
  atkBtn.classList.toggle('finisher', state.comboStep === 3);
  $('icon-attack').textContent = state.comboStep === 3 ? '🔥' : '⚡';
  $('label-attack').textContent = state.comboStep === 3 ? 'フィニッシュ!' : 'かみつく';

  drawMinimap(state.minimap);
}

// ゲーム初期化
const game = new KanahebiGame(canvas, {
  onStateChange: syncUI,
  onBanner: showBanner,
  onFloatingText: addFloatingText,
  onDamageFlash: triggerDamageFlash,
});

// ============================================================
// iOS Safari ダブルタップズーム・ピンチズーム完全ブロック
// ============================================================
let lastTouchEndTime = 0;

for (const evt of ['gesturestart', 'gesturechange', 'gestureend']) {
  document.addEventListener(evt, (e) => e.preventDefault(), { passive: false });
}

document.addEventListener('dblclick', (e) => {
  e.preventDefault();
}, { passive: false });

document.addEventListener('touchend', (e) => {
  const now = Date.now();
  if (now - lastTouchEndTime <= 350) {
    if (!e.target.closest('.overlay button')) {
      e.preventDefault();
    }
  }
  lastTouchEndTime = now;
}, { passive: false });

canvas.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
canvas.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });

// ============================================================
// マルチタッチ対応バーチャルジョイスティック（Touch + Mouse両対応）
// ============================================================
const joyZone = $('joystick-zone');
const joyBase = $('joystick-base');
const joyKnob = $('joystick-knob');
let activeJoyTouchId = null;
let mouseJoyActive = false;

function updateJoystick(clientX, clientY) {
  const rect = joyBase.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const maxDist = rect.width * 0.42;

  const dx = clientX - cx;
  const dy = clientY - cy;
  const dist = Math.hypot(dx, dy);
  const clamped = Math.min(dist, maxDist);
  const angle = Math.atan2(dy, dx);
  const nx = Math.cos(angle) * clamped;
  const ny = Math.sin(angle) * clamped;

  joyKnob.style.transform = `translate(${nx}px, ${ny}px)`;
  game.setMoveInput(nx / maxDist, ny / maxDist);
}

function resetJoystick() {
  activeJoyTouchId = null;
  mouseJoyActive = false;
  joyBase.classList.remove('active');
  joyKnob.style.transform = 'translate(0px, 0px)';
  game.setMoveInput(0, 0);
}

joyZone.addEventListener('touchstart', (e) => {
  e.preventDefault();
  soundEngine.unlock();
  if (activeJoyTouchId !== null) return;
  const touch = e.changedTouches[0];
  if (!touch) return;
  activeJoyTouchId = touch.identifier;
  joyBase.classList.add('active');
  updateJoystick(touch.clientX, touch.clientY);
}, { passive: false });

window.addEventListener('touchmove', (e) => {
  if (activeJoyTouchId === null) return;
  for (const touch of e.changedTouches) {
    if (touch.identifier === activeJoyTouchId) {
      e.preventDefault();
      updateJoystick(touch.clientX, touch.clientY);
      break;
    }
  }
}, { passive: false });

const handleJoyTouchEnd = (e) => {
  if (activeJoyTouchId === null) return;
  for (const touch of e.changedTouches) {
    if (touch.identifier === activeJoyTouchId) {
      e.preventDefault();
      resetJoystick();
      break;
    }
  }
};
window.addEventListener('touchend', handleJoyTouchEnd, { passive: false });
window.addEventListener('touchcancel', handleJoyTouchEnd, { passive: false });

joyZone.addEventListener('mousedown', (e) => {
  e.preventDefault();
  soundEngine.unlock();
  mouseJoyActive = true;
  joyBase.classList.add('active');
  updateJoystick(e.clientX, e.clientY);
});

window.addEventListener('mousemove', (e) => {
  if (!mouseJoyActive) return;
  updateJoystick(e.clientX, e.clientY);
});

window.addEventListener('mouseup', () => {
  if (mouseJoyActive) resetJoystick();
});

// ============================================================
// アクションボタン（iOS Safariで超連打してもズームせず遅延ゼロ反応！）
// ============================================================
function bindInstantTap(id, handler) {
  const el = $(id);
  el.addEventListener('touchstart', (e) => {
    e.preventDefault();
    soundEngine.unlock();
    el.classList.add('pressed');
    handler();
  }, { passive: false });

  el.addEventListener('touchend', (e) => {
    e.preventDefault();
    el.classList.remove('pressed');
  }, { passive: false });

  el.addEventListener('touchcancel', () => {
    el.classList.remove('pressed');
  });

  el.addEventListener('mousedown', (e) => {
    e.preventDefault();
    soundEngine.unlock();
    handler();
  });
}

bindInstantTap('btn-attack', () => game.triggerBasicAttack());
bindInstantTap('btn-dodge', () => game.triggerDodge());
bindInstantTap('btn-tailwhip', () => game.triggerTailWhip());
bindInstantTap('btn-sunbask', () => game.triggerSunBask());
bindInstantTap('btn-taildrop', () => game.triggerTailDrop());
bindInstantTap('btn-potion', () => game.triggerPotion());
bindInstantTap('btn-scale-upgrade', () => game.triggerScaleUpgrade());
bindInstantTap('btn-pause', () => game.togglePause());

const soundBtn = $('btn-sound');
const bgmBtn = $('btn-bgm');
const toggleSound = () => {
  soundEngine.setEnabled(!soundEngine.enabled);
  soundBtn.textContent = soundEngine.enabled ? '🔊' : '🔇';
  soundBtn.classList.toggle('muted', !soundEngine.enabled);
};
const toggleBgm = () => {
  soundEngine.setBgmEnabled(!soundEngine.bgmEnabled);
  bgmBtn.classList.toggle('muted', !soundEngine.bgmEnabled);
};
bindInstantTap('btn-sound', toggleSound);
bindInstantTap('btn-bgm', toggleBgm);

// 図鑑開閉
function openEncyclopedia() {
  soundEngine.play('uiClick');
  renderEncyclopedia(currentState?.records);
  encyclopediaModal.classList.remove('hidden');
}
function closeEncyclopedia() {
  soundEngine.play('uiClick');
  encyclopediaModal.classList.add('hidden');
}

$('btn-start').addEventListener('click', () => game.startNewGame());
$('btn-title-book').addEventListener('click', openEncyclopedia);
$('btn-pause-resume').addEventListener('click', () => game.resumeGame());
$('btn-pause-book').addEventListener('click', openEncyclopedia);
$('btn-pause-restart').addEventListener('click', () => game.startNewGame());
$('btn-book-close').addEventListener('click', closeEncyclopedia);
$('btn-endless').addEventListener('click', () => game.continueEndless());
$('btn-victory-restart').addEventListener('click', () => game.startNewGame());
$('btn-gameover-restart').addEventListener('click', () => game.startNewGame());

// ============================================================
// Mac / PC向けキーボード操作サポート
// ============================================================
const keys = new Set();

function syncKeyboardMove() {
  let x = 0;
  let z = 0;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
  if (keys.has('KeyW') || keys.has('ArrowUp')) z -= 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) z += 1;
  game.setMoveInput(x, z);
}

window.addEventListener('keydown', (e) => {
  if (!encyclopediaModal.classList.contains('hidden')) {
    if (e.code === 'Escape') {
      closeEncyclopedia();
    }
    return;
  }

  if (currentState?.phase === 'title') {
    if (!e.repeat && (e.code === 'Enter' || e.code === 'Space')) {
      e.preventDefault();
      game.startNewGame();
    }
    return;
  }

  if (currentState?.phase === 'levelUpSelection') {
    if (!e.repeat) {
      const pickIdx = e.code === 'Digit1' ? 0 : (e.code === 'Digit2' ? 1 : (e.code === 'Digit3' ? 2 : -1));
      if (pickIdx >= 0 && currentState.levelUpChoices[pickIdx]) {
        game.selectEnchantment(currentState.levelUpChoices[pickIdx].id);
      }
    }
    return;
  }

  if (!e.repeat && (e.code === 'Escape' || e.code === 'KeyP')) {
    game.togglePause();
    return;
  }

  if (currentState?.phase !== 'playing') return;

  keys.add(e.code);
  syncKeyboardMove();
  if (e.repeat) return;
  if (e.code === 'Space') { e.preventDefault(); game.triggerBasicAttack(); }
  else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyX') game.triggerDodge();
  else if (e.code === 'Digit1' || e.code === 'KeyJ') game.triggerTailWhip();
  else if (e.code === 'Digit2' || e.code === 'KeyK') game.triggerSunBask();
  else if (e.code === 'Digit3' || e.code === 'KeyL') game.triggerTailDrop();
  else if (e.code === 'KeyQ' || e.code === 'KeyR') game.triggerPotion();
  else if (e.code === 'KeyE') game.triggerScaleUpgrade();
});

window.addEventListener('keyup', (e) => {
  keys.delete(e.code);
  syncKeyboardMove();
});

window.addEventListener('blur', () => {
  keys.clear();
  resetJoystick();
});

// PWA Service Worker 登録
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}
