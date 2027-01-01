// オーバーワールド＆ダンジョンのミニマップ描画

export function drawMinimap(minimapCanvas, ctx, mm) {
  if (!mm || !ctx) return;
  const w = minimapCanvas.width;
  const h = minimapCanvas.height;
  ctx.clearRect(0, 0, w, h);

  if (mm.mode === 'dungeon') {
    drawDungeonMinimap(ctx, w, h, mm);
  } else if (mm.mode === 'bossArena') {
    drawBossArenaMinimap(ctx, w, h, mm);
  } else {
    drawOverworldMinimap(ctx, w, h, mm);
  }
}

function drawDungeonMinimap(ctx, w, h, mm) {
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, w, h);

  const rooms = mm.rooms || [];
  const total = rooms.length || 6;
  const cellW = 54;
  const cellH = 26;
  const gap = 6;
  const startY = h - 22 - cellH;
  const cx = w / 2;

  // 縦に連なる6部屋（0:下 → 5:上ボス）をゼルダ風に表示
  for (let i = 0; i < total; i++) {
    const r = rooms[i];
    const rx = cx - cellW / 2;
    const ry = startY - i * (cellH + gap);

    if (i < total - 1) {
      ctx.fillStyle = r.visited || rooms[i + 1]?.visited ? '#94a3b8' : '#334155';
      ctx.fillRect(cx - 5, ry - gap, 10, gap);
    }

    ctx.fillStyle = r.current
      ? (mm.badgeColor || '#38bdf8')
      : (r.visited ? '#334155' : '#1e293b');
    ctx.strokeStyle = r.current ? '#fef08a' : (r.visited ? '#94a3b8' : '#475569');
    ctx.lineWidth = r.current ? 3 : 1.5;
    ctx.fillRect(rx, ry, cellW, cellH);
    ctx.strokeRect(rx, ry, cellW, cellH);

    // 部屋マーク
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (r.isBoss) {
      ctx.fillStyle = '#facc15';
      ctx.fillText('👑', rx + cellW - 14, ry + cellH / 2 + 1);
    } else if (r.hasAltar) {
      ctx.fillStyle = '#fde047';
      ctx.fillText('★', rx + cellW - 14, ry + cellH / 2 + 1);
    } else if (r.hasShrine) {
      ctx.fillStyle = '#38bdf8';
      ctx.fillText('◆', rx + cellW - 14, ry + cellH / 2 + 1);
    } else if (r.isMidBoss) {
      ctx.fillStyle = '#fb7185';
      ctx.fillText('⚔', rx + cellW - 14, ry + cellH / 2 + 1);
    }

    // プレイヤー位置ドット
    if (r.current) {
      const px = cx + (mm.playerRoomX || 0) * (cellW * 0.36);
      const pz = ry + cellH / 2 + (mm.playerRoomZ || 0) * (cellH * 0.32);
      ctx.beginPath();
      ctx.arc(px, pz, 5.2, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      ctx.fill();
      ctx.stroke();
    }
  }
}

function drawOverworldMinimap(ctx, w, h, mm) {
  const half = w / 2;
  const mapRadius = half - 8;
  const toX = (nx) => half + nx * mapRadius;
  const toZ = (nz) => half + nz * mapRadius;

  const splitPxX = toX(mm.splitX ?? 0);
  const splitPxZ = toZ(mm.splitZ ?? 0);

  const cols = mm.minimapColors || {
    nw: '#2e7d32',
    ne: '#4b4453',
    sw: '#5dbb47',
    se: '#b89f74',
    path: 'rgba(196, 164, 124, 0.85)',
  };
  ctx.fillStyle = cols.nw; ctx.fillRect(0, 0, splitPxX, splitPxZ);
  ctx.fillStyle = cols.ne; ctx.fillRect(splitPxX, 0, w - splitPxX, splitPxZ);
  ctx.fillStyle = cols.sw; ctx.fillRect(0, splitPxZ, splitPxX, h - splitPxZ);
  ctx.fillStyle = cols.se; ctx.fillRect(splitPxX, splitPxZ, w - splitPxX, h - splitPxZ);

  // 十字の道
  ctx.fillStyle = cols.path;
  ctx.fillRect(splitPxX - 4, 0, 8, h);
  ctx.fillRect(0, splitPxZ - 4, w, 8);

  // 池
  if (mm.pond) {
    const pw = mm.pond.w * mapRadius;
    const ph = mm.pond.h * mapRadius;
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(toX(mm.pond.x) - pw / 2, toZ(mm.pond.z) - ph / 2, pw, ph);
  }

  // 日向ぼっこ岩
  if (mm.sunSlabs) {
    ctx.fillStyle = '#fde047';
    for (const s of mm.sunSlabs) {
      ctx.beginPath();
      ctx.arc(toX(s.x), toZ(s.z), 4.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 隠れ場所（小さな濃い緑/茶の丸）
  if (mm.hidingSpots) {
    for (const hs of mm.hidingSpots) {
      ctx.fillStyle = hs.type === 'tallGrass' ? 'rgba(20, 83, 45, 0.88)' : 'rgba(67, 20, 7, 0.8)';
      ctx.beginPath();
      ctx.arc(toX(hs.x), toZ(hs.z), 3.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // セーブの祠（シアン色のひし形）
  if (mm.shrines) {
    for (const sh of mm.shrines) {
      const sx = toX(sh.x);
      const sz = toZ(sh.z);
      ctx.fillStyle = '#38bdf8';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(sx, sz - 5.5);
      ctx.lineTo(sx + 5.5, sz);
      ctx.lineTo(sx, sz + 5.5);
      ctx.lineTo(sx - 5.5, sz);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

  // 4つのダンジョン入口ポータル（色付き四角）
  if (mm.portals) {
    for (const p of mm.portals) {
      const px = toX(p.x);
      const pz = toZ(p.z);
      ctx.fillStyle = p.color || '#facc15';
      ctx.strokeStyle = p.cleared ? '#fef08a' : '#ffffff';
      ctx.lineWidth = p.cleared ? 2.5 : 1.8;
      ctx.fillRect(px - 6.5, pz - 6.5, 13, 13);
      ctx.strokeRect(px - 6.5, pz - 6.5, 13, 13);
    }
  }

  // ワールド間ゲート（W2:黄金 / W3:月影 / W1:緑の星印）
  const allGates = [mm.worldGate, ...(mm.extraGates || [])].filter((g) => g && g.visible);
  for (const gate of allGates) {
    const gx = toX(gate.x);
    const gz = toZ(gate.z);
    ctx.fillStyle = gate.targetWorld === 'world4'
      ? '#22d3ee'
      : (gate.targetWorld === 'world3'
        ? '#a5b4fc'
        : (gate.targetWorld === 'world2' ? '#facc15' : '#4ade80'));
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(gx, gz, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#0f172a';
    ctx.fillText(gate.targetWorld === 'world4' ? '🌊' : (gate.targetWorld === 'world3' ? '🌙' : '★'), gx, gz + 0.5);
  }

  // ボスアリーナ封印/リング
  if (mm.bossArena) {
    ctx.beginPath();
    ctx.strokeStyle = mm.bossArena.sealed ? 'rgba(168, 85, 247, 0.9)' : '#facc15';
    ctx.lineWidth = 2.6;
    ctx.arc(toX(mm.bossArena.x), toZ(mm.bossArena.z), 18, 0, Math.PI * 2);
    ctx.stroke();
  }

  // 生き物ドット（警告状態に応じて色分け）
  for (const d of mm.dots || []) {
    const px = toX(d.x);
    const pz = toZ(d.z);
    ctx.beginPath();
    if (d.kind === 'boss') {
      ctx.fillStyle = '#c084fc';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.arc(px, pz, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      continue;
    } else if (d.kind === 'enemy') {
      ctx.fillStyle = d.aiState === 'chase' ? '#f43f5e' : (d.aiState === 'suspicious' ? '#facc15' : '#ea580c');
      ctx.arc(px, pz, d.aiState === 'chase' ? 5.2 : 4.2, 0, Math.PI * 2);
    } else if (d.kind === 'decoy') {
      ctx.fillStyle = '#facc15';
      ctx.arc(px, pz, 5.0, 0, Math.PI * 2);
    } else {
      ctx.fillStyle = '#bef264';
      ctx.arc(px, pz, 3.2, 0, Math.PI * 2);
    }
    ctx.fill();
  }

  // プレイヤー矢印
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

function drawBossArenaMinimap(ctx, w, h, mm) {
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, w, h);

  const cx = w / 2;
  const cy = h / 2;
  const mapR = Math.min(w, h) * 0.41;
  const toX = (nx) => cx + nx * mapR;
  const toZ = (nz) => cy + nz * mapR;

  // 円形アリーナ床＆外周リング
  ctx.beginPath();
  ctx.arc(cx, cy, mapR, 0, Math.PI * 2);
  ctx.fillStyle = '#1e293b';
  ctx.fill();
  ctx.strokeStyle = mm.accent || '#a855f7';
  ctx.lineWidth = 3;
  ctx.stroke();

  // 内側バトルリング
  ctx.beginPath();
  ctx.arc(cx, cy, mapR * 0.5, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // 日向石3基
  ctx.fillStyle = '#fde047';
  for (const s of mm.sunSlabs || []) {
    ctx.beginPath();
    ctx.arc(toX(s.x), toZ(s.z), 4.6, 0, Math.PI * 2);
    ctx.fill();
  }

  // ギミック石柱／古木6本
  ctx.fillStyle = '#94a3b8';
  for (const p of mm.pillars || []) {
    ctx.beginPath();
    ctx.arc(toX(p.x), toZ(p.z), 4.0, 0, Math.PI * 2);
    ctx.fill();
  }

  // 闇・呪い水晶
  ctx.fillStyle = '#e879f9';
  for (const cr of mm.crystals || []) {
    const crx = toX(cr.x);
    const crz = toZ(cr.z);
    ctx.fillRect(crx - 3.5, crz - 3.5, 7, 7);
  }

  // 南の帰還ポータル
  if (mm.exitPortal) {
    const ex = toX(mm.exitPortal.x);
    const ez = toZ(mm.exitPortal.z);
    ctx.fillStyle = mm.cleared ? '#facc15' : '#38bdf8';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.fillRect(ex - 7.5, ez - 5, 15, 10);
    ctx.strokeRect(ex - 7.5, ez - 5, 15, 10);
  }

  // ボス＆雑魚ドット
  for (const d of mm.dots || []) {
    const px = toX(d.x);
    const pz = toZ(d.z);
    ctx.beginPath();
    if (d.kind === 'boss') {
      ctx.fillStyle = '#c084fc';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.2;
      ctx.arc(px, pz, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (d.kind === 'decoy') {
      ctx.fillStyle = '#facc15';
      ctx.arc(px, pz, 4.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#fb7185';
      ctx.arc(px, pz, 4.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // プレイヤー矢印
  const ux = toX(mm.playerX || 0);
  const uz = toZ(mm.playerZ || 0);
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
