import {
  CREATURE_SPECS,
  CRESTS,
  CREST_ORDER,
  WORLD2_CRESTS,
  WORLD2_CREST_ORDER,
  SPECIAL_SKILLS,
  SPECIAL_SKILL_ORDER,
} from './config.js';
import { KanahebiGame } from './core/game.js';
import { soundEngine } from './sound.js';
import { drawMinimap } from './ui/minimap.js';
import {
  formatPlayTime,
  renderDifficultySelector,
  renderContinueButtons,
  renderStats,
  renderPauseModal,
  renderEncyclopedia,
  renderRespawnModal,
} from './ui/menus.js';

const $ = (id) => document.getElementById(id);
const canvas = $('game-canvas');
const damageFlashEl = $('damage-flash');
const fadeOverlayEl = $('fade-overlay');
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
  }, 3200);
}

function triggerDamageFlash() {
  damageFlashEl.classList.add('active');
  clearTimeout(flashTimer);
  flashTimer = setTimeout(() => {
    damageFlashEl.classList.remove('active');
  }, 140);
}

function setFade(active) {
  if (!fadeOverlayEl) return;
  fadeOverlayEl.classList.toggle('active', !!active);
}

function addFloatingText({ text, x, y, color, isLarge }) {
  const el = document.createElement('div');
  el.className = 'float-text';
  el.textContent = text;
  el.style.left = `${Math.max(32, Math.min(window.innerWidth - 32, x))}px`;
  el.style.top = `${Math.max(40, Math.min(window.innerHeight - 60, y))}px`;
  el.style.color = color;
  el.style.fontSize = isLarge ? '26px' : '19px';
  floatingLayer.appendChild(el);
  setTimeout(() => el.remove(), 860);
}

function updateCooldownButton(curtainId, textId, ratio, secondsLeft) {
  const curtain = $(curtainId);
  const textEl = $(textId);
  if (curtain) curtain.style.height = `${ratio * 100}%`;
  if (!textEl) return;
  if (secondsLeft > 0) {
    textEl.textContent = `${secondsLeft}`;
    textEl.classList.remove('hidden');
  } else {
    textEl.classList.add('hidden');
  }
}

let lastPhase = 'title';
let lastSkillsSig = '';

function syncSpecialSkillUI(state) {
  const unlocked = state.unlockedSkills || [];
  const levels = state.skillLevels || {};
  const activeId = state.activeSkill;
  const specBtn = $('btn-special');
  const selector = $('special-selector');

  if (unlocked.length === 0) {
    specBtn.classList.add('locked');
    specBtn.classList.remove('lv2');
    specBtn.style.background = '';
    $('icon-special').textContent = '🔒';
    $('label-special').textContent = 'スペシャル';
    selector.classList.add('hidden');
  } else {
    specBtn.classList.remove('locked');
    const resolvedId = activeId || unlocked[0];
    const sk = SPECIAL_SKILLS[resolvedId];
    const lv = levels[resolvedId] || 1;
    specBtn.classList.toggle('lv2', lv >= 2);
    specBtn.style.background = lv >= 2
      ? `linear-gradient(180deg, #facc15, ${sk.color})`
      : `linear-gradient(180deg, ${sk.color}, #1e293b)`;
    $('icon-special').textContent = sk.icon;
    $('label-special').textContent = lv >= 2 ? sk.lv2ShortName : sk.shortName;

    const sig = `${unlocked.map((id) => `${id}:${levels[id] || 1}`).join(',')}|${resolvedId}`;
    if (sig !== lastSkillsSig) {
      lastSkillsSig = sig;
      selector.innerHTML = '';
      for (const sid of SPECIAL_SKILL_ORDER) {
        if (!unlocked.includes(sid)) continue;
        const s = SPECIAL_SKILLS[sid];
        const sLv = levels[sid] || 1;
        const b = document.createElement('button');
        b.type = 'button';
        b.className = `sp-chip ${sid === resolvedId ? 'active' : ''} ${sLv >= 2 ? 'lv2' : ''}`;
        b.style.borderColor = sid === resolvedId ? '#fef08a' : (sLv >= 2 ? '#facc15' : s.color);
        b.textContent = sLv >= 2 ? `${s.icon}` : s.icon;
        b.title = sLv >= 2 ? `★${s.lv2Name} Lv.2（${s.lv2Desc}）` : `${s.name} Lv.1（${s.desc}）`;
        b.addEventListener('touchstart', (e) => { e.preventDefault(); game.selectSpecialSkill(sid); }, { passive: false });
        b.addEventListener('mousedown', (e) => { e.preventDefault(); game.selectSpecialSkill(sid); });
        selector.appendChild(b);
      }
    }
    selector.classList.toggle('hidden', unlocked.length <= 1);
  }
  updateCooldownButton('cd-special', 'cd-text-special', state.specialCdRatio || 0, state.specialCdLeft || 0);
}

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

  if (state.phase === 'title') {
    const rec = state.records;
    const totalSpecies = Object.keys(CREATURE_SPECS).length;
    const found = Object.values(rec?.encyclopedia || {}).filter((e) => e.count > 0).length;
    const parts = [];
    if (rec?.bestClearSeconds != null) parts.push(`🏆 W1最速 ${formatPlayTime(rec.bestClearSeconds)}`);
    if (rec?.totalWins > 0) parts.push(`👑 W1討伐 ${rec.totalWins}回`);
    if (rec?.world2TotalWins > 0) parts.push(`🦅 W2制覇 ${rec.world2TotalWins}回`);
    if (found > 0) parts.push(`📖 図鑑 ${found}/${totalSpecies}`);
    const recEl = $('title-record');
    if (parts.length > 0) {
      recEl.textContent = parts.join('  ・  ');
      recEl.classList.remove('hidden');
    } else {
      recEl.classList.add('hidden');
    }
    renderDifficultySelector(state.difficulty, (diffId) => game.setDifficulty(diffId));
    renderContinueButtons(state.saveSummaries, (slot) => game.loadFromSlot(slot));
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

  if (state.phase === 'paused') {
    renderPauseModal(state);
  }
  if (state.phase === 'victory' && lastPhase !== 'victory') {
    const isW2Win = state.lastVictoryWorld === 'world2';
    $('victory-new-record').classList.toggle('hidden', !state.isNewRecord);
    const vTitle = $('victory-title');
    const vSub = $('victory-sub');
    const w2Btn = $('btn-goto-world2');
    if (isW2Win) {
      if (vTitle) vTitle.textContent = '🦅 大トンビ王をたおした！ 🦅';
      if (vSub) vSub.textContent = '2つの世界と8つの迷宮を完全制覇した、真の天空覇王カナヘビだ！';
      if (w2Btn) w2Btn.classList.add('hidden');
    } else {
      if (vTitle) vTitle.textContent = '👑 大カラス王をたおした！ 👑';
      if (vSub) vSub.textContent = '新たな世界『裏山と大渓谷（ワールド2）』へのゲートが開いたぞ！';
      if (w2Btn) w2Btn.classList.remove('hidden');
    }
    renderStats($('victory-stats'), state, true);
  }
  if (state.phase === 'gameOver' && lastPhase !== 'gameOver') {
    renderRespawnModal(state);
  }
  lastPhase = state.phase;

  // ステータスバー更新
  $('hud-level').textContent = `Lv.${state.level}`;
  $('hud-evo').textContent = state.evolution.title;
  $('hud-sun-badge').classList.toggle('hidden', !state.isSunBasking);
  $('hud-slab-badge').classList.toggle('hidden', !(state.onSunSlab || state.onSunTile));
  $('hud-water-badge').classList.toggle('hidden', !state.isWaterBoosted);

  const hideBadge = $('hud-hide-badge');
  if (state.isMoltStealth) {
    hideBadge.textContent = '🌑 とうめい';
    hideBadge.className = 'buff-badge buff-molt';
  } else if (state.isHidden) {
    hideBadge.textContent = '🌿 かくれ中';
    hideBadge.className = 'buff-badge buff-hide';
  } else {
    hideBadge.className = 'buff-badge hidden';
  }

  const hpRatio = Math.max(0, Math.min(1, state.hp / Math.max(1, state.maxHP)));
  const hpFill = $('hud-hp-fill');
  hpFill.style.width = `${hpRatio * 100}%`;
  hpFill.classList.toggle('low', hpRatio <= 0.35);
  $('hud-hp-text').textContent = `HP ${state.hp} / ${state.maxHP}`;

  const xpRatio = Math.max(0, Math.min(1, state.xp / Math.max(1, state.xpToNext)));
  $('hud-xp-fill').style.width = `${xpRatio * 100}%`;

  // 現在ワールドの4つの紋章ミニトラッカー
  const crestEl = $('hud-crests');
  if (crestEl) {
    const order = state.worldId === 'world2' ? WORLD2_CREST_ORDER : CREST_ORDER;
    const dict = state.worldId === 'world2' ? WORLD2_CRESTS : CRESTS;
    const owned = state.worldId === 'world2' ? (state.world2Crests || []) : (state.crests || []);
    crestEl.innerHTML = order.map((cid) => {
      const has = owned.includes(cid);
      return `<span class="crest-dot ${has ? 'got' : ''}" title="${dict[cid].name}">${has ? dict[cid].icon : '◇'}</span>`;
    }).join('');
  }

  $('hud-bugs').textContent = state.eatenBugs;
  $('hud-enemies').textContent = state.defeatedEnemies;
  $('hud-scales').textContent = state.scales;
  $('hud-scale-cost').textContent = state.scaleUpgradeCost;
  $('btn-scale-upgrade').classList.toggle('ready', state.canScaleUpgrade);
  $('hud-scale-ready').classList.toggle('hidden', !state.canScaleUpgrade);

  $('hud-quest-text').textContent = state.questText;
  $('hud-quest-prog').textContent = state.questProgress;

  const areaBadge = $('hud-area-badge');
  areaBadge.textContent = state.worldId === 'world2' ? `W2 ${state.currentArea.name}` : state.currentArea.name;
  areaBadge.style.background = state.currentArea.badgeColor;

  // ボスHPバー
  const bossBar = $('boss-bar');
  bossBar.classList.toggle('hidden', !state.bossVisible);
  bossBar.classList.toggle('enraged', !!state.bossEnraged);
  if (state.bossVisible) {
    const phaseTag = state.bossPhase >= 2 ? `（第${state.bossPhase}形態）` : '';
    $('boss-name').textContent = `👑 ${state.bossName}${phaseTag}`;
    const bRatio = Math.max(0, Math.min(1, state.bossHP / Math.max(1, state.bossMaxHP)));
    $('boss-hp-fill').style.width = `${bRatio * 100}%`;
  }

  // クールタイム・状態反映
  updateCooldownButton('cd-dodge', 'cd-text-dodge', state.dodgeCdRatio, state.dodgeCdLeft);
  updateCooldownButton('cd-tailwhip', 'cd-text-tailwhip', state.tailWhipCdRatio, state.tailWhipCdLeft);
  updateCooldownButton('cd-sunbask', 'cd-text-sunbask', state.sunBaskCdRatio, state.sunBaskCdLeft);
  updateCooldownButton('cd-taildrop', 'cd-text-taildrop', state.tailDropCdRatio, state.tailDropCdLeft);
  syncSpecialSkillUI(state);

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

  drawMinimap(minimapCanvas, minimapCtx, state.minimap);
}

// ゲーム初期化
const game = new KanahebiGame(canvas, {
  onStateChange: syncUI,
  onBanner: showBanner,
  onFloatingText: addFloatingText,
  onDamageFlash: triggerDamageFlash,
  onFade: setFade,
});

// ============================================================
// iOS Safari ズームブロック
// ============================================================
let lastTouchEndTime = 0;
for (const evt of ['gesturestart', 'gesturechange', 'gestureend']) {
  document.addEventListener(evt, (e) => e.preventDefault(), { passive: false });
}
document.addEventListener('dblclick', (e) => e.preventDefault(), { passive: false });
document.addEventListener('touchend', (e) => {
  const now = Date.now();
  if (now - lastTouchEndTime <= 350 && !e.target.closest('.overlay button')) {
    e.preventDefault();
  }
  lastTouchEndTime = now;
}, { passive: false });
canvas.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
canvas.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });

// ============================================================
// マルチタッチ対応バーチャルジョイスティック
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
  if (mouseJoyActive) updateJoystick(e.clientX, e.clientY);
});
window.addEventListener('mouseup', () => {
  if (mouseJoyActive) resetJoystick();
});

// ============================================================
// アクションボタン
// ============================================================
function bindInstantTap(id, handler) {
  const el = $(id);
  if (!el) return;
  el.addEventListener('touchstart', (e) => {
    e.preventDefault();
    soundEngine.unlock();
    el.classList.add('pressed');
    handler();
  }, { passive: false });
  el.addEventListener('touchend', (e) => { e.preventDefault(); el.classList.remove('pressed'); }, { passive: false });
  el.addEventListener('touchcancel', () => el.classList.remove('pressed'));
  el.addEventListener('mousedown', (e) => { e.preventDefault(); soundEngine.unlock(); handler(); });
}

bindInstantTap('btn-attack', () => game.triggerBasicAttack());
bindInstantTap('btn-dodge', () => game.triggerDodge());
bindInstantTap('btn-tailwhip', () => game.triggerTailWhip());
bindInstantTap('btn-sunbask', () => game.triggerSunBask());
bindInstantTap('btn-taildrop', () => game.triggerTailDrop());
bindInstantTap('btn-special', () => game.triggerSpecialSkill());
bindInstantTap('btn-potion', () => game.triggerPotion());
bindInstantTap('btn-scale-upgrade', () => game.triggerScaleUpgrade());
bindInstantTap('btn-pause', () => game.togglePause());

const soundBtn = $('btn-sound');
const bgmBtn = $('btn-bgm');
bindInstantTap('btn-sound', () => {
  soundEngine.setEnabled(!soundEngine.enabled);
  soundBtn.textContent = soundEngine.enabled ? '🔊' : '🔇';
  soundBtn.classList.toggle('muted', !soundEngine.enabled);
});
bindInstantTap('btn-bgm', () => {
  soundEngine.setBgmEnabled(!soundEngine.bgmEnabled);
  bgmBtn.classList.toggle('muted', !soundEngine.bgmEnabled);
});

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
$('btn-pause-save').addEventListener('click', () => game.saveManual());
$('btn-pause-switch-world').addEventListener('click', () => game.switchWorldFromPause());
$('btn-pause-exit-dungeon').addEventListener('click', () => game.exitDungeonFromPause());
$('btn-pause-book').addEventListener('click', openEncyclopedia);
$('btn-pause-title').addEventListener('click', () => game.returnToTitle());
$('btn-book-close').addEventListener('click', closeEncyclopedia);
$('btn-goto-world2').addEventListener('click', () => game.enterWorld2FromVictory());
$('btn-endless').addEventListener('click', () => game.continueEndless());
$('btn-victory-restart').addEventListener('click', () => game.startNewGame());
$('btn-respawn').addEventListener('click', () => game.respawnAtLastShrine());
$('btn-gameover-title').addEventListener('click', () => game.returnToTitle());

// ============================================================
// PC向けキーボード操作（WASD・Space・1-3・F/4・Tab/C・Q・E・P）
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
    if (e.code === 'Escape') closeEncyclopedia();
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
  else if (e.code === 'KeyF' || e.code === 'Digit4') game.triggerSpecialSkill();
  else if (e.code === 'Tab' || e.code === 'KeyC') { e.preventDefault(); game.cycleSpecialSkill(); }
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

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}
