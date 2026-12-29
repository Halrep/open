import { KanahebiGame } from './game.js';
import { soundEngine } from './sound.js';

// DOM参照
const $ = (id) => document.getElementById(id);
const canvas = $('game-canvas');
const floatingLayer = $('floating-layer');
const hud = $('hud');
const titleOverlay = $('title-overlay');
const levelUpModal = $('levelup-modal');
const victoryOverlay = $('victory-overlay');
const gameOverOverlay = $('gameover-overlay');
const bannerEl = $('banner');
const minimapCanvas = $('minimap');
const minimapCtx = minimapCanvas.getContext('2d');

let bannerTimer = null;

function showBanner(msg) {
  bannerEl.textContent = msg;
  bannerEl.classList.remove('hidden');
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => {
    bannerEl.classList.add('hidden');
  }, 2600);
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
  const ctx = minimapCtx;
  const w = minimapCanvas.width;
  const h = minimapCanvas.height;
  const half = w / 2;

  // 4エリアの色分け背景
  ctx.fillStyle = '#2e7d32'; ctx.fillRect(0, 0, half, half);          // 北西：切り株の森
  ctx.fillStyle = '#4b4453'; ctx.fillRect(half, 0, half, half);       // 北東：カラスのなわばり
  ctx.fillStyle = '#5dbb47'; ctx.fillRect(0, half, half, half);       // 南西：はじまりの草むら
  ctx.fillStyle = '#b89f74'; ctx.fillRect(half, half, half, half);    // 南東：日向ぼっこ岩場

  // 生き物ドット
  for (const d of mm.dots) {
    const px = half + d.x * (half - 10);
    const pz = half + d.z * (half - 10);
    ctx.beginPath();
    if (d.kind === 'boss') {
      ctx.fillStyle = '#c084fc';
      ctx.arc(px, pz, 8, 0, Math.PI * 2);
    } else if (d.kind === 'enemy') {
      ctx.fillStyle = '#ef4444';
      ctx.arc(px, pz, 4.5, 0, Math.PI * 2);
    } else if (d.kind === 'decoy') {
      ctx.fillStyle = '#facc15';
      ctx.arc(px, pz, 5, 0, Math.PI * 2);
    } else {
      ctx.fillStyle = '#bef264';
      ctx.arc(px, pz, 3.8, 0, Math.PI * 2);
    }
    ctx.fill();
  }

  // プレイヤー位置
  const ux = half + mm.playerX * (half - 10);
  const uz = half + mm.playerZ * (half - 10);
  ctx.beginPath();
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#15803d';
  ctx.lineWidth = 4;
  ctx.arc(ux, uz, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

function renderStats(targetEl, state) {
  targetEl.innerHTML = `
    <div class="stat-cell"><small>到達レベル</small><b>Lv.${state.level}</b></div>
    <div class="stat-cell"><small>食べた虫</small><b>${state.eatenBugs} 匹</b></div>
    <div class="stat-cell"><small>たおした天敵</small><b>${state.defeatedEnemies} 匹</b></div>
    <div class="stat-cell"><small>ぼうけん時間</small><b>${state.playSeconds} 秒</b></div>
  `;
}

let lastPhase = 'title';

function syncUI(state) {
  const isPlayingOrLevelUp = state.phase === 'playing' || state.phase === 'levelUpSelection';
  hud.classList.toggle('hidden', !isPlayingOrLevelUp);
  titleOverlay.classList.toggle('hidden', state.phase !== 'title');
  levelUpModal.classList.toggle('hidden', state.phase !== 'levelUpSelection');
  victoryOverlay.classList.toggle('hidden', state.phase !== 'victory');
  gameOverOverlay.classList.toggle('hidden', state.phase !== 'gameOver');

  if (state.phase === 'levelUpSelection' && lastPhase !== 'levelUpSelection') {
    $('levelup-title').textContent = `✨ レベルアップ！ Lv.${state.level} ✨`;
    const container = $('levelup-cards');
    container.innerHTML = '';
    for (const enc of state.levelUpChoices) {
      const rank = state.enchantRanks[enc.id] || 0;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'enchant-card';
      btn.style.borderColor = enc.accent;
      btn.innerHTML = `
        <span class="enc-icon">${enc.icon}</span>
        <span class="enc-title">${enc.title}</span>
        <span class="enc-rank">ランク ${rank} → ${rank + 1}</span>
        <span class="enc-desc">${enc.desc}</span>
      `;
      btn.addEventListener('click', () => game.selectEnchantment(enc.id));
      container.appendChild(btn);
    }
  }

  if (state.phase === 'victory' && lastPhase !== 'victory') {
    renderStats($('victory-stats'), state);
  }
  if (state.phase === 'gameOver' && lastPhase !== 'gameOver') {
    renderStats($('gameover-stats'), state);
  }
  lastPhase = state.phase;

  // ステータスバー更新
  $('hud-level').textContent = `Lv.${state.level}`;
  $('hud-evo').textContent = state.evolution.title;
  $('hud-sun-badge').classList.toggle('hidden', !state.isSunBasking);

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
  $('hud-quest-text').textContent = state.questText;
  $('hud-quest-prog').textContent = `目標: ${state.questProgress}`;

  const areaBadge = $('hud-area-badge');
  areaBadge.textContent = state.currentArea.name;
  areaBadge.style.background = state.currentArea.badgeColor;

  // ボスバー
  $('boss-bar').classList.toggle('hidden', !state.bossVisible);
  if (state.bossVisible) {
    $('boss-name').textContent = `👑 ${state.bossName}`;
    const bRatio = Math.max(0, Math.min(1, state.bossHP / Math.max(1, state.bossMaxHP)));
    $('boss-hp-fill').style.width = `${bRatio * 100}%`;
  }

  // クールタイム・状態反映
  $('cd-dodge').style.height = `${state.dodgeCdRatio * 100}%`;
  $('cd-tailwhip').style.height = `${state.tailWhipCdRatio * 100}%`;
  $('cd-sunbask').style.height = `${state.sunBaskCdRatio * 100}%`;
  $('cd-taildrop').style.height = `${state.tailDropCdRatio * 100}%`;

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
});

// ============================================================
// iOS Safari ダブルタップズーム・ピンチズーム完全ブロック
// ============================================================
let lastTouchEndTime = 0;

// iOS Safari 固有のピンチズームイベントを無効化
for (const evt of ['gesturestart', 'gesturechange', 'gestureend']) {
  document.addEventListener(evt, (e) => e.preventDefault(), { passive: false });
}

document.addEventListener('dblclick', (e) => {
  e.preventDefault();
}, { passive: false });

// 350ms以内の連続タップ（ボタン連打など）でのダブルタップズームを防止
document.addEventListener('touchend', (e) => {
  const now = Date.now();
  if (now - lastTouchEndTime <= 350) {
    // オーバーレイの通常ボタン以外なら確実に既定動作（ズーム）を止める
    if (!e.target.closest('.overlay button')) {
      e.preventDefault();
    }
  }
  lastTouchEndTime = now;
}, { passive: false });

// 3Dキャンバス上でのスクロールやズームを防止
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

// iPhone / iPad タッチ操作（右手の連打と完全独立して動作）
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

// Mac / PC マウス操作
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

const soundBtn = $('btn-sound');
const toggleSound = () => {
  soundEngine.enabled = !soundEngine.enabled;
  soundBtn.textContent = soundEngine.enabled ? '🔊' : '🔇';
};
soundBtn.addEventListener('touchstart', (e) => {
  e.preventDefault();
  toggleSound();
}, { passive: false });
soundBtn.addEventListener('mousedown', (e) => {
  e.preventDefault();
  toggleSound();
});

$('btn-start').addEventListener('click', () => game.startNewGame());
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
  keys.add(e.code);
  syncKeyboardMove();
  if (e.repeat) return;
  if (e.code === 'Space') { e.preventDefault(); game.triggerBasicAttack(); }
  else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyX') game.triggerDodge();
  else if (e.code === 'Digit1' || e.code === 'KeyJ') game.triggerTailWhip();
  else if (e.code === 'Digit2' || e.code === 'KeyK') game.triggerSunBask();
  else if (e.code === 'Digit3' || e.code === 'KeyL') game.triggerTailDrop();
  else if (e.code === 'KeyQ' || e.code === 'KeyR') game.triggerPotion();
});

window.addEventListener('keyup', (e) => {
  keys.delete(e.code);
  syncKeyboardMove();
});

// PWA Service Worker 登録
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}
