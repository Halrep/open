import {
  CREATURE_SPECS,
  CRESTS,
  CREST_ORDER,
  WORLD2_CRESTS,
  WORLD2_CREST_ORDER,
  WORLD3_CRESTS,
  WORLD3_CREST_ORDER,
  WORLD4_CRESTS,
  WORLD4_CREST_ORDER,
  SPECIAL_SKILLS,
  SPECIAL_SKILL_ORDER,
} from './config.js';
import { KanahebiGame } from './core/game.js';
import { soundEngine } from './sound.js';
import { drawMinimap } from './ui/minimap.js';
import {
  formatPlayTime,
  renderHeroSelector,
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
const cinematicOverlayEl = $('cinematic-overlay');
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
let cinematicTimer = null;
let cinematicHideTimer = null;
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

function setFade(active, mode = null) {
  if (!fadeOverlayEl) return;
  if (active) {
    fadeOverlayEl.classList.remove('fade-portal', 'fade-light');
    if (mode === 'portal') fadeOverlayEl.classList.add('fade-portal');
    else if (mode === 'light') fadeOverlayEl.classList.add('fade-light');
    fadeOverlayEl.classList.add('active');
  } else {
    fadeOverlayEl.classList.remove('active');
  }
}

function showCinematic(payload) {
  if (!cinematicOverlayEl || !payload) return;
  clearTimeout(cinematicTimer);
  clearTimeout(cinematicHideTimer);
  const {
    theme = 'enter',
    kicker = '',
    icon = '',
    title = '',
    sub = '',
    accent = '#facc15',
    durationMs = 1500,
  } = payload;
  cinematicOverlayEl.className = `cinematic-overlay theme-${theme}`;
  const card = cinematicOverlayEl.querySelector('.cinematic-card');
  if (card) card.style.borderTopColor = accent;
  const kEl = $('cinematic-kicker'); if (kEl) kEl.textContent = kicker;
  const iEl = $('cinematic-icon'); if (iEl) iEl.textContent = icon;
  const tEl = $('cinematic-title'); if (tEl) tEl.textContent = title;
  const sEl = $('cinematic-sub'); if (sEl) sEl.textContent = sub;
  void cinematicOverlayEl.offsetWidth;
  cinematicOverlayEl.classList.add('show');
  cinematicTimer = setTimeout(() => {
    cinematicOverlayEl.classList.remove('show');
    cinematicHideTimer = setTimeout(() => {
      cinematicOverlayEl.classList.add('hidden');
    }, 300);
  }, Math.max(600, durationMs));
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

function syncSpecialSkillUI(state) {
  const unlocked = state.unlockedSkills || [];
  const levels = state.skillLevels || {};
  const cds = state.specialCds || {};
  const arcCluster = document.querySelector('.attack-arc-cluster');
  if (arcCluster) {
    arcCluster.classList.toggle('has-skills', unlocked.length > 0);
  }

  for (const sid of SPECIAL_SKILL_ORDER) {
    const btn = $(`btn-sp-${sid}`);
    if (!btn) continue;
    const sk = SPECIAL_SKILLS[sid];
    const has = unlocked.includes(sid);
    const lv = levels[sid] || (has ? 1 : 0);
    const iconEl = $(`icon-sp-${sid}`);
    const labelEl = $(`label-sp-${sid}`);

    if (!has) {
      btn.classList.add('hidden');
      btn.classList.remove('lv2', 'lv3');
      btn.style.background = '';
      updateCooldownButton(`cd-sp-${sid}`, `cd-text-sp-${sid}`, 0, 0);
    } else {
      btn.classList.remove('hidden', 'locked');
      btn.classList.toggle('lv2', lv === 2);
      btn.classList.toggle('lv3', lv >= 3);
      btn.style.background = lv >= 3
        ? `linear-gradient(180deg, #b8c4e8, ${sk.color} 45%, #343866)`
        : (lv >= 2
          ? `linear-gradient(180deg, #f2c94c, ${sk.color} 55%, #3a2d18)`
          : `linear-gradient(180deg, ${sk.color}, #2a241e)`);
      if (iconEl) iconEl.textContent = sk.icon;
      const isSword = state.heroSkin === 'swordsman';
      const swordShort = {
        tackle: lv >= 3 ? '極突進斬' : (lv >= 2 ? '真突進斬' : '突進斬り'),
        tongueHook: lv >= 3 ? '極フック' : (lv >= 2 ? '真フック' : 'フック'),
        sunBeam: lv >= 3 ? '極剣気' : (lv >= 2 ? '真剣気' : '剣気波'),
        moltStealth: lv >= 3 ? '極透明化' : (lv >= 2 ? '真透明化' : '透明化'),
      };
      if (labelEl) {
        labelEl.textContent = isSword
          ? (swordShort[sid] || sk.shortName)
          : (lv >= 3 ? (sk.lv3ShortName || sk.lv2ShortName) : (lv >= 2 ? sk.lv2ShortName : sk.shortName));
      }
      const cd = cds[sid] || { ratio: 0, left: 0 };
      updateCooldownButton(`cd-sp-${sid}`, `cd-text-sp-${sid}`, cd.ratio || 0, cd.left || 0);
    }
  }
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
    if (rec?.world3TotalWins > 0) parts.push(`🦉 W3制覇 ${rec.world3TotalWins}回`);
    if (rec?.world4TotalWins > 0) parts.push(`🦀 W4制覇 ${rec.world4TotalWins}回`);
    if (rec?.bestLoopLevel > 0) parts.push(`🔁 最高 Loop+${rec.bestLoopLevel}`);
    if (found > 0) parts.push(`📖 図鑑 ${found}/${totalSpecies}`);
    const recEl = $('title-record');
    if (parts.length > 0) {
      recEl.textContent = parts.join('  ・  ');
      recEl.classList.remove('hidden');
    } else {
      recEl.classList.add('hidden');
    }
    renderHeroSelector(state.heroSkin || 'kanahebi', (skinId) => game.setHeroSkin(skinId));
    renderDifficultySelector(state.difficulty, (diffId) => game.setDifficulty(diffId));
    renderContinueButtons(state.saveSummaries, (slot) => game.loadFromSlot(slot));
  }

  if (state.phase === 'levelUpSelection' && lastPhase !== 'levelUpSelection') {
    if (state.levelUpReason === 'scale') {
      $('levelup-title').textContent = 'ウロコ覚醒！';
      $('levelup-sub').textContent = '集めたウロコの力で パワーアップを 1つ えらぼう';
    } else {
      $('levelup-title').textContent = `レベルアップ！ Lv.${state.level}`;
      $('levelup-sub').textContent = 'パワーアップを 1つ えらぼう';
    }
    const container = $('levelup-cards');
    container.innerHTML = '';
    state.levelUpChoices.forEach((enc, idx) => {
      const rank = state.enchantRanks[enc.id] || 0;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'enchant-card';
      btn.style.borderTopColor = enc.accent;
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
    const isW4Win = state.lastVictoryWorld === 'world4';
    const isW3Win = state.lastVictoryWorld === 'world3';
    const isW2Win = state.lastVictoryWorld === 'world2';
    $('victory-new-record').classList.toggle('hidden', !state.isNewRecord);
    const vTitle = $('victory-title');
    const vSub = $('victory-sub');
    const w2Btn = $('btn-goto-world2');
    const w3Btn = $('btn-goto-world3');
    const w4Btn = $('btn-goto-world4');
    const loopBtn = $('btn-next-loop');
    const nextLoop = (state.loopLevel || 0) + 1;
    if (isW4Win) {
      if (vTitle) vTitle.textContent = '大イワガニ王をたおした！';
      if (vSub) vSub.textContent = '潮騒の磯に穏やかな波が戻った！全ワールド制覇、しんわの王者カナヘビだ！';
      if (w2Btn) w2Btn.classList.add('hidden');
      if (w3Btn) w3Btn.classList.add('hidden');
      if (w4Btn) w4Btn.classList.add('hidden');
      if (loopBtn) {
        loopBtn.classList.remove('hidden');
        loopBtn.textContent = `異界ループ +${nextLoop} へ挑む！`;
      }
    } else if (isW3Win) {
      if (vTitle) vTitle.textContent = '大フクロウ王をたおした！';
      if (vSub) vSub.textContent = `月影の樹海に朝が来た！真夏の海辺『潮騒の磯とタイドプール（ワールド4）』への潮騒ゲートが開いた！`;
      if (w2Btn) w2Btn.classList.add('hidden');
      if (w3Btn) w3Btn.classList.add('hidden');
      if (w4Btn) w4Btn.classList.remove('hidden');
      if (loopBtn) {
        loopBtn.classList.remove('hidden');
        loopBtn.textContent = `異界ループ +${nextLoop} へ挑む！`;
      }
    } else if (isW2Win) {
      if (vTitle) vTitle.textContent = '大トンビ王をたおした！';
      if (vSub) vSub.textContent = '新たな世界『月影の樹海（ワールド3）』への月のゲートが開いた！';
      if (w2Btn) w2Btn.classList.add('hidden');
      if (w3Btn) w3Btn.classList.remove('hidden');
      if (w4Btn) w4Btn.classList.add('hidden');
      if (loopBtn) loopBtn.classList.add('hidden');
    } else {
      if (vTitle) vTitle.textContent = '大カラス王をたおした！';
      if (vSub) vSub.textContent = '新たな世界『裏山と大渓谷（ワールド2）』へのゲートが開いた！';
      if (w2Btn) w2Btn.classList.remove('hidden');
      if (w3Btn) w3Btn.classList.add('hidden');
      if (w4Btn) w4Btn.classList.add('hidden');
      if (loopBtn) loopBtn.classList.add('hidden');
    }
    renderStats($('victory-stats'), state, true);
  }
  if (state.phase === 'gameOver' && lastPhase !== 'gameOver') {
    renderRespawnModal(state);
  }
  lastPhase = state.phase;

  // ステータスバー更新（すっきり表示）
  $('hud-level').textContent = `Lv.${state.level}`;
  const evoEl = $('hud-evo');
  if (evoEl) evoEl.textContent = state.evolution.title;
  $('hud-sun-badge').classList.toggle('hidden', !state.isSunBasking);
  $('hud-slab-badge').classList.toggle('hidden', !(state.onSunSlab || state.onSunTile));
  $('hud-water-badge').classList.toggle('hidden', !state.isWaterBoosted);

  const loopBadge = $('hud-loop-badge');
  if (loopBadge) {
    const lv = state.loopLevel || 0;
    loopBadge.classList.toggle('hidden', lv <= 0);
    if (lv > 0) {
      loopBadge.textContent = state.loopThemeName ? `Loop+${lv} ${state.loopThemeName}` : `Loop+${lv}`;
      if (state.loopThemeAccent) loopBadge.style.borderColor = state.loopThemeAccent;
    }
  }

  const moonBadge = $('hud-moon-badge');
  if (moonBadge) {
    if (state.worldId === 'world4') {
      const isHigh = state.tidePhase === 'high';
      moonBadge.textContent = isHigh ? '🌊 満ち潮' : '🏖️ 引き潮';
      moonBadge.className = `buff-badge ${isHigh ? 'buff-tide-high' : 'buff-tide-low'}`;
    } else if (state.worldId === 'world3') {
      const isNew = state.moonPhase === 'new';
      moonBadge.textContent = isNew ? '新月' : '満月';
      moonBadge.className = `buff-badge ${isNew ? 'buff-moon-new' : 'buff-moon-full'}`;
    } else {
      moonBadge.className = 'buff-badge hidden';
    }
  }

  const hideBadge = $('hud-hide-badge');
  if (state.isMoltStealth) {
    hideBadge.textContent = 'とうめい';
    hideBadge.className = 'buff-badge buff-molt';
  } else if (state.isHidden) {
    hideBadge.textContent = 'かくれ中';
    hideBadge.className = 'buff-badge buff-hide';
  } else {
    hideBadge.className = 'buff-badge hidden';
  }

  const hpRatio = Math.max(0, Math.min(1, state.hp / Math.max(1, state.maxHP)));
  const hpFill = $('hud-hp-fill');
  hpFill.style.width = `${hpRatio * 100}%`;
  hpFill.classList.toggle('low', hpRatio <= 0.35);
  $('hud-hp-text').textContent = `${state.hp} / ${state.maxHP}`;

  const xpRatio = Math.max(0, Math.min(1, state.xp / Math.max(1, state.xpToNext)));
  $('hud-xp-fill').style.width = `${xpRatio * 100}%`;

  // 現在ワールドの4つの紋章ミニトラッカー
  const crestEl = $('hud-crests');
  if (crestEl) {
    const isW4 = state.worldId === 'world4';
    const isW3 = state.worldId === 'world3';
    const isW2 = state.worldId === 'world2';
    const order = isW4 ? WORLD4_CREST_ORDER : (isW3 ? WORLD3_CREST_ORDER : (isW2 ? WORLD2_CREST_ORDER : CREST_ORDER));
    const dict = isW4 ? WORLD4_CRESTS : (isW3 ? WORLD3_CRESTS : (isW2 ? WORLD2_CRESTS : CRESTS));
    const owned = isW4 ? (state.world4Crests || []) : (isW3 ? (state.world3Crests || []) : (isW2 ? (state.world2Crests || []) : (state.crests || [])));
    crestEl.innerHTML = order.map((cid) => {
      const has = owned.includes(cid);
      return `<span class="crest-dot ${has ? 'got' : ''}" title="${dict[cid].name}">${has ? dict[cid].icon : '・'}</span>`;
    }).join('');
  }

  const bugsEl = $('hud-bugs');
  if (bugsEl) bugsEl.textContent = state.eatenBugs;
  const enemiesEl = $('hud-enemies');
  if (enemiesEl) enemiesEl.textContent = state.defeatedEnemies;
  $('hud-scales').textContent = state.scales;
  $('hud-scale-cost').textContent = state.scaleUpgradeCost;
  $('btn-scale-upgrade').classList.toggle('ready', state.canScaleUpgrade);
  $('hud-scale-ready').classList.toggle('hidden', !state.canScaleUpgrade);

  const questBar = $('hud-quest-bar');
  if (questBar) questBar.classList.toggle('hidden', !!state.bossVisible);
  $('hud-quest-text').textContent = state.questText;
  const questProgEl = $('hud-quest-prog');
  if (questProgEl) questProgEl.textContent = state.questProgress;

  const areaBadge = $('hud-area-badge');
  const wPrefix = state.worldId === 'world4' ? 'W4 ' : (state.worldId === 'world3' ? 'W3 ' : (state.worldId === 'world2' ? 'W2 ' : ''));
  areaBadge.textContent = `${wPrefix}${state.currentArea.name}`;
  areaBadge.style.borderBottomColor = state.currentArea.badgeColor;

  // ボスHPバー
  const bossBar = $('boss-bar');
  bossBar.classList.toggle('hidden', !state.bossVisible);
  bossBar.classList.toggle('enraged', !!state.bossEnraged);
  if (state.bossVisible) {
    const phaseTag = state.bossPhase >= 2 ? `（第${state.bossPhase}形態）` : '';
    $('boss-name').textContent = `${state.bossName}${phaseTag}`;
    const bRatio = Math.max(0, Math.min(1, state.bossHP / Math.max(1, state.bossMaxHP)));
    $('boss-hp-fill').style.width = `${bRatio * 100}%`;
  }

  // クールタイム・状態反映
  updateCooldownButton('cd-dodge', 'cd-text-dodge', state.dodgeCdRatio, state.dodgeCdLeft);
  updateCooldownButton('cd-tailwhip', 'cd-text-tailwhip', state.tailWhipCdRatio, state.tailWhipCdLeft);
  updateCooldownButton('cd-sunbask', 'cd-text-sunbask', state.sunBaskCdRatio, state.sunBaskCdLeft);
  updateCooldownButton('cd-taildrop', 'cd-text-taildrop', state.tailDropCdRatio, state.tailDropCdLeft);
  syncSpecialSkillUI(state);

  const isSword = state.heroSkin === 'swordsman';
  $('btn-sunbask').classList.toggle('highlighted', state.isSunBasking);
  $('btn-taildrop').classList.toggle('highlighted', state.isTailDropped);
  if ($('label-tailwhip')) $('label-tailwhip').textContent = isSword ? '回転斬り' : 'ムチ';
  if ($('icon-sunbask')) $('icon-sunbask').textContent = isSword ? '✨' : '☀️';
  if ($('label-sunbask')) $('label-sunbask').textContent = isSword ? '光溜め' : 'ひなた';
  if ($('icon-taildrop')) $('icon-taildrop').textContent = isSword ? '🪵' : '✂️';
  $('label-taildrop').textContent = state.isTailDropped ? (isSword ? '準備中' : '再生中') : (isSword ? 'デコイ' : 'しっぽ');

  const potionBtn = $('btn-potion');
  potionBtn.classList.toggle('empty', state.potionCharge <= 0);
  $('label-potion').textContent = `回復×${state.potionCharge}`;

  const atkBtn = $('btn-attack');
  atkBtn.classList.toggle('finisher', state.comboStep === 3);
  $('icon-attack').textContent = state.comboStep === 3 ? (isSword ? '💥' : '🔥') : (isSword ? '⚔️' : '⚡');
  $('label-attack').textContent = state.comboStep === 3 ? (isSword ? '大回転斬り' : 'フィニッシュ') : (isSword ? '剣で斬る' : 'かみつく');

  drawMinimap(minimapCanvas, minimapCtx, state.minimap);
}

// ゲーム初期化
const game = new KanahebiGame(canvas, {
  onStateChange: syncUI,
  onBanner: showBanner,
  onFloatingText: addFloatingText,
  onDamageFlash: triggerDamageFlash,
  onFade: setFade,
  onCinematic: showCinematic,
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
bindInstantTap('btn-sp-tackle', () => game.triggerSpecialSkill('tackle'));
bindInstantTap('btn-sp-tongueHook', () => game.triggerSpecialSkill('tongueHook'));
bindInstantTap('btn-sp-sunBeam', () => game.triggerSpecialSkill('sunBeam'));
bindInstantTap('btn-sp-moltStealth', () => game.triggerSpecialSkill('moltStealth'));
bindInstantTap('btn-potion', () => game.triggerPotion());
bindInstantTap('btn-scale-upgrade', () => game.triggerScaleUpgrade());
bindInstantTap('btn-pause', () => game.togglePause());

const soundBtn = $('btn-sound');
const bgmBtn = $('btn-bgm');
bindInstantTap('btn-sound', () => {
  soundEngine.setEnabled(!soundEngine.enabled);
  const onIcon = soundBtn.querySelector('.px-sound-on');
  const offIcon = soundBtn.querySelector('.px-sound-off');
  if (onIcon) onIcon.classList.toggle('hidden', !soundEngine.enabled);
  if (offIcon) offIcon.classList.toggle('hidden', soundEngine.enabled);
  soundBtn.classList.toggle('muted', !soundEngine.enabled);
});
bindInstantTap('btn-bgm', () => {
  soundEngine.setBgmEnabled(!soundEngine.bgmEnabled);
  bgmBtn.classList.toggle('muted', !soundEngine.bgmEnabled);
});

let bookWorldFilter = 'all';
function syncBookTabs() {
  document.querySelectorAll('#book-tabs .book-tab').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.world === bookWorldFilter);
  });
}
function openEncyclopedia() {
  soundEngine.play('uiClick');
  syncBookTabs();
  renderEncyclopedia(currentState?.records, bookWorldFilter);
  encyclopediaModal.classList.remove('hidden');
}
function closeEncyclopedia() {
  soundEngine.play('uiClick');
  encyclopediaModal.classList.add('hidden');
}

const bookTabsEl = $('book-tabs');
if (bookTabsEl) {
  bookTabsEl.addEventListener('click', (e) => {
    const tab = e.target.closest('.book-tab');
    if (!tab || !tab.dataset.world) return;
    soundEngine.play('uiClick');
    bookWorldFilter = tab.dataset.world;
    syncBookTabs();
    renderEncyclopedia(currentState?.records, bookWorldFilter);
    const scroller = encyclopediaModal.querySelector('.book-scroll');
    if (scroller) scroller.scrollTop = 0;
  });
}

$('btn-start').addEventListener('click', () => game.startNewGame());
$('btn-title-book').addEventListener('click', openEncyclopedia);
$('btn-pause-resume').addEventListener('click', () => game.resumeGame());
const pauseHeroBtn = $('btn-pause-hero');
if (pauseHeroBtn) pauseHeroBtn.addEventListener('click', () => game.toggleHeroSkin());
$('btn-pause-save').addEventListener('click', () => game.saveManual());
$('btn-pause-switch-world').addEventListener('click', () => game.switchWorldFromPause());
const pauseNextLoopBtn = $('btn-pause-next-loop');
if (pauseNextLoopBtn) pauseNextLoopBtn.addEventListener('click', () => game.enterNextLoop());
$('btn-pause-exit-dungeon').addEventListener('click', () => game.exitDungeonFromPause());
$('btn-pause-book').addEventListener('click', openEncyclopedia);
$('btn-pause-title').addEventListener('click', () => game.returnToTitle());
$('btn-book-close').addEventListener('click', closeEncyclopedia);
const bookCloseX = $('btn-book-close-x');
if (bookCloseX) bookCloseX.addEventListener('click', closeEncyclopedia);
$('btn-goto-world2').addEventListener('click', () => game.enterWorld2FromVictory());
const gotoW3Btn = $('btn-goto-world3');
if (gotoW3Btn) gotoW3Btn.addEventListener('click', () => game.enterWorld3FromVictory());
const gotoW4Btn = $('btn-goto-world4');
if (gotoW4Btn) gotoW4Btn.addEventListener('click', () => game.enterWorld4FromVictory());
const nextLoopBtn = $('btn-next-loop');
if (nextLoopBtn) nextLoopBtn.addEventListener('click', () => game.enterNextLoop());
$('btn-endless').addEventListener('click', () => game.continueEndless());
$('btn-victory-restart').addEventListener('click', () => game.startNewGame());
$('btn-respawn').addEventListener('click', () => game.respawnAtLastShrine());
$('btn-gameover-title').addEventListener('click', () => game.returnToTitle());

// ============================================================
// PC向けキーボード操作（WASD・Space・1-3・4-7/F/G/C/V・Q・E・P）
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
  else if (e.code === 'Digit4' || e.code === 'KeyF') game.triggerSpecialSkill('tackle');
  else if (e.code === 'Digit5' || e.code === 'KeyG') game.triggerSpecialSkill('tongueHook');
  else if (e.code === 'Digit6' || e.code === 'KeyC') game.triggerSpecialSkill('sunBeam');
  else if (e.code === 'Digit7' || e.code === 'KeyV') game.triggerSpecialSkill('moltStealth');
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
