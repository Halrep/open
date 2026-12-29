// タイトル・ポーズ・生き物図鑑・復活・クリア画面のレンダリング
import {
  CREATURE_SPECS,
  CRESTS,
  CREST_ORDER,
  DIFFICULTIES,
  DIFFICULTY_ORDER,
  ENCHANTMENTS,
  SPECIAL_SKILLS,
  SPECIAL_SKILL_ORDER,
} from '../config.js';

const $ = (id) => document.getElementById(id);

export function formatPlayTime(sec) {
  const s = Math.max(0, Math.floor(sec || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return m > 0 ? `${m}分${r}秒` : `${r}秒`;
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
    btn.style.borderColor = selectedId === id ? d.color : 'rgba(255,255,255,0.28)';
    btn.innerHTML = `<span>${d.icon} ${d.name}</span><small>${d.desc}</small>`;
    btn.addEventListener('click', () => onSelect(id));
    container.appendChild(btn);
  }
}

export function renderContinueButtons(summaries, onLoad) {
  const autoBtn = $('btn-continue-auto');
  const manualBtn = $('btn-continue-manual');
  if (!autoBtn || !manualBtn) return;

  if (summaries?.auto) {
    const a = summaries.auto;
    autoBtn.classList.remove('hidden');
    autoBtn.innerHTML = `▶ つづきから（オート）<small>Lv.${a.level} ・ 紋章${a.crestsCount}/4 ・ ${a.locationLabel} ・ ${formatPlayTime(a.playSeconds)}</small>`;
    autoBtn.onclick = () => onLoad('auto');
  } else {
    autoBtn.classList.add('hidden');
  }

  if (summaries?.manual) {
    const m = summaries.manual;
    manualBtn.classList.remove('hidden');
    manualBtn.innerHTML = `💾 手動セーブから<small>Lv.${m.level} ・ 紋章${m.crestsCount}/4 ・ ${m.locationLabel} ・ ${formatPlayTime(m.playSeconds)}</small>`;
    manualBtn.onclick = () => onLoad('manual');
  } else {
    manualBtn.classList.add('hidden');
  }
}

export function renderStats(targetEl, state, includeBest = false) {
  const diff = DIFFICULTIES[state.difficulty] || DIFFICULTIES.normal;
  const bestHtml = includeBest && state.records?.bestClearSeconds != null
    ? `<div class="stat-cell"><small>最速クリア</small><b>${formatPlayTime(state.records.bestClearSeconds)}</b></div>`
    : '';
  targetEl.innerHTML = `
    <div class="stat-cell"><small>難易度</small><b>${diff.icon} ${diff.name}</b></div>
    <div class="stat-cell"><small>到達レベル</small><b>Lv.${state.level}</b></div>
    <div class="stat-cell"><small>紋章</small><b>${state.crests?.length || 0} / 4</b></div>
    <div class="stat-cell"><small>たおした天敵</small><b>${state.defeatedEnemies} 匹</b></div>
    <div class="stat-cell"><small>ぼうけん時間</small><b>${formatPlayTime(state.playSeconds)}</b></div>
    ${bestHtml}
  `;
}

export function renderPauseModal(state) {
  const diff = DIFFICULTIES[state.difficulty] || DIFFICULTIES.normal;
  $('pause-diff-badge').textContent = `${diff.icon} ${diff.name}`;
  $('pause-diff-badge').style.background = diff.color;

  $('pause-stats').innerHTML = `
    <div class="stat-cell"><small>こうげき</small><b>${state.stats.attack}</b></div>
    <div class="stat-cell"><small>ぼうぎょ</small><b>${state.stats.defense}</b></div>
    <div class="stat-cell"><small>スピード</small><b>${state.stats.speed}</b></div>
    <div class="stat-cell"><small>会心率</small><b>${state.stats.critPct}%</b></div>
  `;

  // 4つの紋章
  const crestRow = $('pause-crests');
  crestRow.innerHTML = '';
  for (const cid of CREST_ORDER) {
    const c = CRESTS[cid];
    const has = state.crests?.includes(cid);
    const el = document.createElement('span');
    el.className = `crest-pill ${has ? 'got' : ''}`;
    el.style.borderColor = has ? c.color : 'rgba(148,163,184,0.35)';
    el.textContent = has ? `${c.icon} ${c.name}` : `🔒 ${c.name}`;
    crestRow.appendChild(el);
  }

  // 習得スペシャル技
  const skillRow = $('pause-skills');
  skillRow.innerHTML = '';
  for (const sid of SPECIAL_SKILL_ORDER) {
    const s = SPECIAL_SKILLS[sid];
    const has = state.unlockedSkills?.includes(sid);
    const el = document.createElement('span');
    el.className = `enc-pill ${has ? '' : 'locked'}`;
    el.style.borderColor = has ? s.color : 'rgba(148,163,184,0.3)';
    el.textContent = has ? `${s.icon} ${s.name}` : `🔒 ${s.shortName}`;
    skillRow.appendChild(el);
  }

  // パワーアップ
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
      span.className = 'enc-pill';
      span.style.borderColor = enc.accent;
      span.textContent = `${enc.icon} ${enc.title} Lv.${rank}`;
      pills.appendChild(span);
    }
  }

  // セーブ＆ダンジョン脱出ボタン状態
  const saveBtn = $('btn-pause-save');
  saveBtn.disabled = !state.canManualSave;
  saveBtn.textContent = state.canManualSave ? '💾 セーブする' : '💾 ボス戦中は不可';

  const exitBtn = $('btn-pause-exit-dungeon');
  exitBtn.classList.toggle('hidden', state.mapMode !== 'dungeon' || !state.canManualSave);
}

export function renderEncyclopedia(records) {
  const encData = records?.encyclopedia || {};
  const specs = Object.values(CREATURE_SPECS);
  const discoveredCount = specs.filter((s) => (encData[s.kind]?.count || 0) > 0).length;
  $('book-progress').textContent = `${discoveredCount} / ${specs.length}`;

  const grid = $('book-grid');
  grid.innerHTML = '';
  const roleLabel = { prey: 'えさ', enemy: '天敵', midboss: '中ボス', boss: 'ボス', finalBoss: '最終ボス' };

  for (const spec of specs) {
    const count = encData[spec.kind]?.count || 0;
    const discovered = count > 0;
    const card = document.createElement('div');
    const roleClass = spec.isFinalBoss ? 'final' : (spec.isBoss ? 'boss' : (spec.isPrey ? 'prey' : 'enemy'));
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
          <span class="book-count">${roleLabel[spec.role] || '未発見'}</span>
        </div>
        <div class="book-name">？？？</div>
        <div class="book-trivia">庭やダンジョンのどこかに生息しているらしい…</div>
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
