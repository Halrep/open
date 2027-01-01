// タイトル・ポーズ・生き物図鑑・復活・クリア画面のレンダリング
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
  DIFFICULTIES,
  DIFFICULTY_ORDER,
  HERO_SKINS,
  HERO_SKIN_ORDER,
  ENCHANTMENTS,
  GAME_CONFIG,
  SPECIAL_SKILLS,
  SPECIAL_SKILL_ORDER,
  SYNERGY_CRESTS,
} from '../config.js';

const $ = (id) => document.getElementById(id);

export function formatPlayTime(sec) {
  const s = Math.max(0, Math.floor(sec || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return m > 0 ? `${m}分${r}秒` : `${r}秒`;
}

export function renderHeroSelector(selectedId, onSelect) {
  const container = $('hero-selector');
  if (!container) return;
  container.innerHTML = '';
  for (const id of HERO_SKIN_ORDER) {
    const h = HERO_SKINS[id];
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.dataset.heroSkin = id;
    btn.className = `hero-pill ${selectedId === id ? 'active' : ''}`;
    btn.innerHTML = `<span>${h.icon} ${h.name}</span><small>${h.desc}</small>`;
    btn.addEventListener('click', () => onSelect(id));
    container.appendChild(btn);
  }
}

export function renderDifficultySelector(selectedId, onSelect) {
  const container = $('difficulty-selector');
  if (!container) return;
  container.innerHTML = '';
  for (const id of DIFFICULTY_ORDER) {
    const d = DIFFICULTIES[id];
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `diff-pill ${selectedId === id ? 'active' : ''}`;
    btn.innerHTML = `<span>${d.name}</span><small>${d.desc}</small>`;
    btn.addEventListener('click', () => onSelect(id));
    container.appendChild(btn);
  }
}

export function renderContinueButtons(summaries, onLoad) {
  const autoBtn = $('btn-continue-auto');
  const manualBtn = $('btn-continue-manual');
  if (!autoBtn || !manualBtn) return;

  const formatSlotSub = (s) => {
    const loopTag = s.loopLevel > 0 ? `Loop+${s.loopLevel} ・ ` : '';
    const wTag = s.worldId === 'world4'
      ? `W4 ・ 紋章${s.world4CrestsCount || 0}/4`
      : (s.worldId === 'world3'
        ? `W3 ・ 紋章${s.world3CrestsCount || 0}/4${s.world4Unlocked ? ' (W4解放)' : ''}`
        : (s.worldId === 'world2'
          ? `W2 ・ 紋章${s.world2CrestsCount || 0}/4${s.world3Unlocked ? ' (W3解放)' : ''}`
          : (s.world4Unlocked
            ? `W1 ・ 紋章${s.crestsCount}/4 (W4解放)`
            : (s.world3Unlocked
              ? `W1 ・ 紋章${s.crestsCount}/4 (W3解放)`
              : (s.world2Unlocked ? `W1 ・ 紋章${s.crestsCount}/4 (W2解放)` : `紋章${s.crestsCount}/4`)))));
    return `${loopTag}Lv.${s.level} ・ ${wTag} ・ ${s.locationLabel} ・ ${formatPlayTime(s.playSeconds)}`;
  };

  if (summaries?.auto) {
    autoBtn.classList.remove('hidden');
    autoBtn.innerHTML = `つづきから（オート）<small>${formatSlotSub(summaries.auto)}</small>`;
    autoBtn.onclick = () => onLoad('auto');
  } else {
    autoBtn.classList.add('hidden');
  }

  if (summaries?.manual) {
    manualBtn.classList.remove('hidden');
    manualBtn.innerHTML = `手動セーブから<small>${formatSlotSub(summaries.manual)}</small>`;
    manualBtn.onclick = () => onLoad('manual');
  } else {
    manualBtn.classList.add('hidden');
  }
}

export function renderStats(targetEl, state, includeBest = false) {
  const diff = DIFFICULTIES[state.difficulty] || DIFFICULTIES.normal;
  const isW4 = state.lastVictoryWorld === 'world4' || state.worldId === 'world4';
  const isW3 = !isW4 && (state.lastVictoryWorld === 'world3' || state.worldId === 'world3');
  const isW2 = !isW4 && !isW3 && (state.lastVictoryWorld === 'world2' || state.worldId === 'world2');
  const bestSec = isW4
    ? state.records?.world4BestClearSeconds
    : (isW3
    ? state.records?.world3BestClearSeconds
    : (isW2 ? state.records?.world2BestClearSeconds : state.records?.bestClearSeconds));
  const bestHtml = includeBest && bestSec != null
    ? `<div class="stat-cell"><small>最速クリア</small><b>${formatPlayTime(bestSec)}</b></div>`
    : '';
  const loopHtml = (state.loopLevel || 0) > 0
    ? `<div class="stat-cell"><small>異界ループ</small><b>Loop +${state.loopLevel}${state.loopThemeName ? ` (${state.loopThemeName})` : ''}</b></div>`
    : '';
  const crestHtml = state.world4Unlocked
    ? `<div class="stat-cell"><small>紋章(W1/W2/W3/W4)</small><b>${state.crests?.length || 0}/4 ・ ${state.world2Crests?.length || 0}/4 ・ ${state.world3Crests?.length || 0}/4 ・ ${state.world4Crests?.length || 0}/4</b></div>`
    : (state.world3Unlocked
    ? `<div class="stat-cell"><small>紋章(W1/W2/W3)</small><b>${state.crests?.length || 0}/4 ・ ${state.world2Crests?.length || 0}/4 ・ ${state.world3Crests?.length || 0}/4</b></div>`
    : (state.world2Unlocked
      ? `<div class="stat-cell"><small>紋章(W1/W2)</small><b>${state.crests?.length || 0}/4 ・ ${state.world2Crests?.length || 0}/4</b></div>`
        : `<div class="stat-cell"><small>紋章</small><b>${state.crests?.length || 0} / 4</b></div>`));
  targetEl.innerHTML = `
    <div class="stat-cell"><small>難易度</small><b>${diff.icon} ${diff.name}</b></div>
    <div class="stat-cell"><small>到達レベル</small><b>Lv.${state.level}</b></div>
    ${loopHtml}
    ${crestHtml}
    <div class="stat-cell"><small>たおした天敵</small><b>${state.defeatedEnemies} 匹</b></div>
    <div class="stat-cell"><small>ぼうけん時間</small><b>${formatPlayTime(state.playSeconds)}</b></div>
    ${bestHtml}
  `;
}

export function renderPauseModal(state) {
  const diff = DIFFICULTIES[state.difficulty] || DIFFICULTIES.normal;
  const diffEl = $('pause-diff-badge');
  diffEl.textContent = diff.name;
  diffEl.style.background = diff.color;
  diffEl.style.color = '#14110e';

  const worldBadge = $('pause-world-badge');
  if (worldBadge) {
    worldBadge.textContent = state.worldId === 'world4'
      ? 'W4 潮騒の磯とタイドプール'
      : (state.worldId === 'world3'
        ? 'W3 月影の樹海'
        : (state.worldId === 'world2' ? 'W2 裏山と大渓谷' : 'W1 はじまりの庭'));
    worldBadge.classList.toggle('w2', state.worldId === 'world2');
    worldBadge.classList.toggle('w3', state.worldId === 'world3');
    worldBadge.classList.toggle('w4', state.worldId === 'world4');
  }

  $('pause-stats').innerHTML = `
    <div class="stat-cell"><small>こうげき</small><b>${state.stats.attack}</b></div>
    <div class="stat-cell"><small>ぼうぎょ</small><b>${state.stats.defense}</b></div>
    <div class="stat-cell"><small>スピード</small><b>${state.stats.speed}</b></div>
    <div class="stat-cell"><small>会心率</small><b>${state.stats.critPct}%</b></div>
  `;

  // W1 4つの紋章
  const crestRow = $('pause-crests');
  crestRow.innerHTML = '';
  for (const cid of CREST_ORDER) {
    const c = CRESTS[cid];
    const has = state.crests?.includes(cid);
    const el = document.createElement('span');
    el.className = `crest-pill ${has ? 'got' : ''}`;
    el.textContent = has ? `${c.icon} ${c.name}` : `・ ${c.name}`;
    crestRow.appendChild(el);
  }

  // W2 4つの紋章（解放後表示）
  const w2Sec = $('pause-crests-w2-sec');
  const w2Row = $('pause-crests-w2');
  if (w2Sec && w2Row) {
    w2Sec.classList.toggle('hidden', !state.world2Unlocked);
    w2Row.innerHTML = '';
    for (const cid of WORLD2_CREST_ORDER) {
      const c = WORLD2_CRESTS[cid];
      const has = state.world2Crests?.includes(cid);
      const el = document.createElement('span');
      el.className = `crest-pill ${has ? 'got' : ''}`;
      el.textContent = has ? `${c.icon} ${c.name}` : `・ ${c.name}`;
      w2Row.appendChild(el);
    }
  }

  // W3 4つの紋章（解放後表示）
  const w3Sec = $('pause-crests-w3-sec');
  const w3Row = $('pause-crests-w3');
  if (w3Sec && w3Row) {
    w3Sec.classList.toggle('hidden', !state.world3Unlocked);
    w3Row.innerHTML = '';
    for (const cid of WORLD3_CREST_ORDER) {
      const c = WORLD3_CRESTS[cid];
      const has = state.world3Crests?.includes(cid);
      const el = document.createElement('span');
      el.className = `crest-pill ${has ? 'got' : ''}`;
      el.textContent = has ? `${c.icon} ${c.name}` : `・ ${c.name}`;
      w3Row.appendChild(el);
    }
  }

  // W4 4つの紋章（解放後表示）
  const w4Sec = $('pause-crests-w4-sec');
  const w4Row = $('pause-crests-w4');
  if (w4Sec && w4Row) {
    w4Sec.classList.toggle('hidden', !state.world4Unlocked);
    w4Row.innerHTML = '';
    for (const cid of WORLD4_CREST_ORDER) {
      const c = WORLD4_CRESTS[cid];
      const has = state.world4Crests?.includes(cid);
      const el = document.createElement('span');
      el.className = `crest-pill ${has ? 'got' : ''}`;
      el.textContent = has ? `${c.icon} ${c.name}` : `・ ${c.name}`;
      w4Row.appendChild(el);
    }
  }

  // 連携覚醒（シナジー紋章・W4紋章で解放）
  const synSec = $('pause-synergy-sec');
  const synRow = $('pause-synergy');
  if (synSec && synRow) {
    synSec.classList.toggle('hidden', !state.world4Unlocked);
    synRow.innerHTML = '';
    for (const d of SYNERGY_CRESTS) {
      const has = state.world4Crests?.includes(d.crestId);
      const el = document.createElement('span');
      el.className = `crest-pill ${has ? 'got' : ''}`;
      el.textContent = has ? `${d.icon} ${d.name}` : `・ ${d.name}`;
      el.title = d.desc;
      synRow.appendChild(el);
    }
  }

  // 習得スペシャル技（Lv.1 / Lv.2 / Lv.3）
  const skillRow = $('pause-skills');
  skillRow.innerHTML = '';
  for (const sid of SPECIAL_SKILL_ORDER) {
    const s = SPECIAL_SKILLS[sid];
    const lv = state.skillLevels?.[sid] || (state.unlockedSkills?.includes(sid) ? 1 : 0);
    const el = document.createElement('span');
    el.className = `enc-pill ${lv > 0 ? '' : 'locked'} ${lv >= 2 ? 'lv2' : ''}`;
    if (lv >= 3) el.textContent = `${s.icon} ${s.lv3Name || s.lv2Name} Lv.3`;
    else if (lv >= 2) el.textContent = `${s.icon} ${s.lv2Name} Lv.2`;
    else if (lv === 1) el.textContent = `${s.icon} ${s.name} Lv.1`;
    else el.textContent = `・ ${s.shortName}`;
    skillRow.appendChild(el);
  }

  // パワーアップ（上限MAX表示）
  const pills = $('pause-enchants');
  pills.innerHTML = '';
  const entries = Object.entries(state.enchantRanks || {}).filter(([, rank]) => rank > 0);
  if (entries.length === 0) {
    pills.innerHTML = '<span class="enc-empty">まだパワーアップを覚えていません</span>';
  } else {
    for (const [id, rank] of entries) {
      const enc = ENCHANTMENTS.find((e) => e.id === id);
      if (!enc) continue;
      const span = document.createElement('span');
      const isMax = rank >= GAME_CONFIG.maxEnchantRankFor(state.loopLevel || 0);
      span.className = `enc-pill ${isMax ? 'lv2' : ''}`;
      span.textContent = `${enc.icon} ${enc.title} ${isMax ? 'MAX' : `Lv.${rank}`}`;
      pills.appendChild(span);
    }
  }

  // 主人公スタイル切替・セーブ・ダンジョン脱出・ワールド切替ボタン
  const heroBtn = $('btn-pause-hero');
  if (heroBtn) {
    heroBtn.textContent = state.heroSkin === 'swordsman'
      ? 'カナヘビにチェンジ'
      : 'ブロック剣士にチェンジ';
  }

  const saveBtn = $('btn-pause-save');
  saveBtn.disabled = !state.canManualSave;
  saveBtn.textContent = state.canManualSave ? 'セーブする' : 'ボス戦中は不可';

  const exitBtn = $('btn-pause-exit-dungeon');
  const canExitHere = (state.mapMode === 'dungeon' && state.canManualSave) || state.mapMode === 'bossArena';
  exitBtn.classList.toggle('hidden', !canExitHere);
  exitBtn.textContent = state.mapMode === 'bossArena'
    ? (state.canManualSave ? 'ワールドへ戻る' : 'ワールドへ退却')
    : 'ダンジョンを出る';

  const warpBtn = $('btn-pause-switch-world');
  if (warpBtn) {
    warpBtn.classList.toggle('hidden', !state.world2Unlocked || !state.canManualSave);
    const unlockedWorlds = ['world1'];
    if (state.world2Unlocked) unlockedWorlds.push('world2');
    if (state.world3Unlocked) unlockedWorlds.push('world3');
    if (state.world4Unlocked) unlockedWorlds.push('world4');
    const curIdx = unlockedWorlds.indexOf(state.worldId || 'world1');
    const nextW = unlockedWorlds[(curIdx + 1) % unlockedWorlds.length];
    warpBtn.textContent = nextW === 'world4'
      ? 'W4の磯へ'
      : (nextW === 'world3'
        ? 'W3の樹海へ'
        : (nextW === 'world2' ? 'W2の渓谷へ' : 'W1の庭へ'));
  }

  const nextLoopBtn = $('btn-pause-next-loop');
  if (nextLoopBtn) {
    const canLoop = !!state.world3FinalBossDefeated && !!state.canManualSave;
    nextLoopBtn.classList.toggle('hidden', !canLoop);
    nextLoopBtn.textContent = `異界ループ +${(state.loopLevel || 0) + 1} へ！`;
  }
}

export function renderEncyclopedia(records, worldFilter = 'all') {
  const encData = records?.encyclopedia || {};
  const allSpecs = Object.values(CREATURE_SPECS);
  const specs = worldFilter === 'all'
    ? allSpecs
    : allSpecs.filter((s) => (s.world || 'world1') === worldFilter);
  const discoveredCount = specs.filter((s) => (encData[s.kind]?.count || 0) > 0).length;
  $('book-progress').textContent = `${discoveredCount} / ${specs.length}`;

  const grid = $('book-grid');
  grid.innerHTML = '';
  const roleLabel = { prey: 'えさ', enemy: '天敵', midboss: '中ボス', boss: 'ボス', finalBoss: '最終ボス' };

  for (const spec of specs) {
    const count = encData[spec.kind]?.count || 0;
    const discovered = count > 0;
    const isW4 = spec.world === 'world4';
    const isW3 = spec.world === 'world3';
    const isW2 = spec.world === 'world2';
    const card = document.createElement('div');
    const roleClass = spec.isFinalBoss ? 'final' : (spec.isBoss ? 'boss' : (spec.isPrey ? 'prey' : 'enemy'));
    card.className = `book-card ${discovered ? roleClass : 'locked'}`;
    const wCls = isW4 ? 'w4' : (isW3 ? 'w3' : (isW2 ? 'w2' : 'w1'));
    const wTxt = isW4 ? 'W4' : (isW3 ? 'W3' : (isW2 ? 'W2' : 'W1'));
    const wTag = `<span class="book-world-tag ${wCls}">${wTxt}</span>`;
    if (discovered) {
      const verb = spec.isPrey ? '食べた' : 'たおした';
      card.innerHTML = `
        <div class="book-card-head">
          <span class="book-icon">${spec.icon} ${wTag}</span>
          <span class="book-count">${verb} ${count}</span>
        </div>
        <div class="book-name">${spec.name}</div>
        <div class="book-trivia">${spec.trivia}</div>
      `;
    } else {
      const hint = isW4
        ? '潮騒の磯とタイドプール（W4）に生息しているらしい…'
        : (isW3
          ? '月影の樹海（W3）に生息しているらしい…'
          : (isW2 ? '裏山と大渓谷（W2）に生息しているらしい…' : '庭やダンジョン（W1）に生息しているらしい…'));
      card.innerHTML = `
        <div class="book-card-head">
          <span class="book-icon">[?] ${wTag}</span>
          <span class="book-count">${roleLabel[spec.role] || '未発見'}</span>
        </div>
        <div class="book-name">？？？</div>
        <div class="book-trivia">${hint}</div>
      `;
    }
    grid.appendChild(card);
  }
}

export function renderRespawnModal(state) {
  const info = state.respawnInfo || { shrineLabel: '草むらの祠', scalesLost: 0, remainingScales: state.scales };
  $('respawn-sub').textContent = `『${info.shrineLabel}』からHP全回復で復活します（ウロコ -${info.scalesLost}、のこり ${info.remainingScales}）`;
  renderStats($('gameover-stats'), state, false);
}
