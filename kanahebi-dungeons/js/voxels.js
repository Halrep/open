import * as THREE from '../vendor/three.module.js';

const matCache = new Map();
const boxGeoCache = new Map();
const spriteMatCache = new Map();

export function getMaterial(hex, opts = {}) {
  const {
    opacity = 1,
    emissive = 0x000000,
    emissiveIntensity = 0.65,
    roughness = 0.78,
    unique = false,
    doubleSide = false,
  } = opts;
  const key = `${hex}_${opacity}_${emissive}_${emissiveIntensity}_${roughness}_${doubleSide}`;
  if (!unique && matCache.has(key)) return matCache.get(key);

  const mat = new THREE.MeshStandardMaterial({
    color: hex,
    roughness,
    metalness: 0.06,
    emissive,
    emissiveIntensity: emissive ? emissiveIntensity : 0,
    transparent: opacity < 1,
    opacity,
    side: opacity < 1 || doubleSide ? THREE.DoubleSide : THREE.FrontSide,
  });
  if (unique) {
    mat.userData.unique = true;
  } else {
    mat.userData.cached = true;
    matCache.set(key, mat);
  }
  return mat;
}

export function getBoxGeometry(w, h, l) {
  const key = `${w.toFixed(3)}_${h.toFixed(3)}_${l.toFixed(3)}`;
  let geo = boxGeoCache.get(key);
  if (!geo) {
    geo = new THREE.BoxGeometry(w, h, l);
    geo.userData.cached = true;
    boxGeoCache.set(key, geo);
  }
  return geo;
}

export function disposeObject(obj) {
  if (!obj) return;
  obj.traverse((child) => {
    if (child.geometry && !child.geometry.userData?.cached) {
      child.geometry.dispose();
    }
    if (child.material) {
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      for (const m of mats) {
        if (m && m.userData?.unique && !m.userData?.cached) {
          if (m.map && !m.map.userData?.cached) m.map.dispose();
          m.dispose();
        }
      }
    }
  });
}

export function makeBox(w, h, l, hex, opts = {}) {
  const { castShadow = true, receiveShadow = true } = opts;
  const geo = getBoxGeometry(w, h, l);
  const mesh = new THREE.Mesh(geo, getMaterial(hex, opts));
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  return mesh;
}

// ============================================================
// 頭上ステータスアイコン・スプライト（キャッシュ共有で超軽量）
// ============================================================
function getIconSpriteMaterial(symbol, bgColor = 'rgba(15,23,42,0.82)', borderColor = '#ffffff') {
  const key = `${symbol}_${bgColor}_${borderColor}`;
  if (spriteMatCache.has(key)) return spriteMatCache.get(key);
  if (typeof document === 'undefined') return null;

  const c = document.createElement('canvas');
  c.width = 96;
  c.height = 96;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 96, 96);
  ctx.beginPath();
  ctx.arc(48, 48, 38, 0, Math.PI * 2);
  ctx.fillStyle = bgColor;
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = borderColor;
  ctx.stroke();
  ctx.font = 'bold 48px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(symbol, 48, 52);

  const tex = new THREE.CanvasTexture(c);
  tex.userData = { cached: true };
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  mat.userData.cached = true;
  spriteMatCache.set(key, mat);
  return mat;
}

export function buildLabelSprite(text, bgColor = 'rgba(15,23,42,0.86)', textColor = '#fef08a') {
  if (typeof document === 'undefined') return new THREE.Group();
  const c = document.createElement('canvas');
  const fontSize = 38;
  c.width = Math.max(180, Math.min(640, text.length * 38 + 52));
  c.height = 76;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bgColor;
  ctx.beginPath();
  if (ctx.roundRect) {
    ctx.roundRect(4, 6, c.width - 8, c.height - 12, 18);
  } else {
    ctx.rect(4, 6, c.width - 8, c.height - 12);
  }
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = textColor;
  ctx.stroke();
  ctx.font = `900 ${fontSize}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = textColor;
  ctx.fillText(text, c.width / 2, c.height / 2 + 1);

  const tex = new THREE.CanvasTexture(c);
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  mat.userData.unique = true;
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(c.width / 56, c.height / 56, 1);
  return sprite;
}

// ============================================================
// 主人公：ニホンカナヘビ（5段階進化・5節しっぽ・安全透過対応）
// ============================================================
export function buildKanahebiRig() {
  const root = new THREE.Group();
  const visual = new THREE.Group();
  root.add(visual);
  const playerMaterials = [];

  const pBox = (w, h, l, hex, opts = {}) => {
    const m = makeBox(w, h, l, hex, { ...opts, unique: true });
    m.material.userData.baseColor = hex;
    m.material.userData.baseEmissive = opts.emissive || 0x000000;
    m.material.userData.baseEmissiveIntensity = opts.emissive ? (opts.emissiveIntensity ?? 0.65) : 0;
    playerMaterials.push(m.material);
    return m;
  };

  // 足元の進化＆ひなたぼっこオーラ
  const auraGeo = new THREE.TorusGeometry(0.95, 0.065, 8, 28);
  const auraMat = getMaterial(0x7ed957, { opacity: 0.45, emissive: 0x7ed957, emissiveIntensity: 0.9, unique: true });
  const auraMesh = new THREE.Mesh(auraGeo, auraMat);
  auraMesh.rotation.x = Math.PI / 2;
  auraMesh.position.y = 0.08;
  auraMesh.visible = false;
  visual.add(auraMesh);

  // 胴体
  const body = new THREE.Group();
  body.position.set(0, 0.34, 0);
  visual.add(body);

  body.add(pBox(0.56, 0.34, 1.05, 0x8d6e49));
  const belly = pBox(0.48, 0.12, 0.96, 0xe9dfc3);
  belly.position.set(0, -0.14, 0);
  body.add(belly);

  // 背中の側線（進化で色が変わる）
  const dorsalStripes = [];
  for (const side of [-1, 1]) {
    const stripe = pBox(0.09, 0.08, 0.94, 0xd4b483);
    stripe.position.set(side * 0.22, 0.15, 0);
    body.add(stripe);
    dorsalStripes.push(stripe);
  }
  const ridge = pBox(0.12, 0.07, 0.85, 0x6f5436);
  ridge.position.set(0, 0.17, 0);
  body.add(ridge);
  dorsalStripes.push(ridge);

  // 頭（-Zが正面）
  const head = new THREE.Group();
  head.position.set(0, 0.06, -0.68);
  body.add(head);

  const cranium = pBox(0.48, 0.28, 0.56, 0x9b7b52);
  cranium.position.set(0, 0.06, -0.08);
  head.add(cranium);

  const snout = pBox(0.36, 0.20, 0.36, 0x8b6c47);
  snout.position.set(0, 0.02, -0.44);
  head.add(snout);

  for (const side of [-1, 1]) {
    const eyeW = pBox(0.11, 0.12, 0.13, 0xf8fafc);
    eyeW.position.set(side * 0.23, 0.10, -0.22);
    head.add(eyeW);
    const pupil = pBox(0.05, 0.08, 0.08, 0x111827);
    pupil.position.set(side * 0.27, 0.10, -0.24);
    head.add(pupil);
  }

  // 下アゴ＆赤い舌
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.07, -0.18);
  head.add(jaw);
  const lowerJaw = pBox(0.34, 0.10, 0.52, 0xe6d7b3);
  lowerJaw.position.set(0, 0, -0.18);
  jaw.add(lowerJaw);
  const tongue = pBox(0.09, 0.03, 0.20, 0xf43f5e, { castShadow: false });
  tongue.position.set(0, 0.04, -0.46);
  jaw.add(tongue);

  // Lv10+ おうごん龍・しんわ龍用の角
  const crown = new THREE.Group();
  crown.visible = false;
  for (const side of [-1, 1]) {
    const horn = pBox(0.08, 0.26, 0.08, 0xfacc15, { emissive: 0xca8a04 });
    horn.position.set(side * 0.15, 0.28, 0.04);
    horn.rotation.set(-0.35, 0, side * -0.25);
    crown.add(horn);
  }
  head.add(crown);

  // 4本足
  const legOffsets = [
    [-0.38, -0.08, -0.34],
    [0.38, -0.08, -0.34],
    [-0.38, -0.08, 0.34],
    [0.38, -0.08, 0.34],
  ];
  const legs = [];
  for (const [lx, ly, lz] of legOffsets) {
    const pivot = new THREE.Group();
    pivot.position.set(lx, ly, lz);
    const upper = pBox(0.26, 0.13, 0.16, 0x7a5e3e);
    upper.position.set(lx > 0 ? 0.08 : -0.08, -0.04, 0);
    const foot = pBox(0.18, 0.09, 0.24, 0x6b5035);
    foot.position.set(lx > 0 ? 0.16 : -0.16, -0.14, -0.05);
    pivot.add(upper, foot);
    body.add(pivot);
    legs.push(pivot);
  }

  // 長い5節しっぽ
  const tailSegments = [];
  let parentTail = body;
  const tailSpecs = [
    [0.38, 0.24, 0.44, 0x8a6b46],
    [0.30, 0.20, 0.46, 0x826441],
    [0.23, 0.16, 0.48, 0x785b3b],
    [0.16, 0.12, 0.48, 0x6f5335],
    [0.10, 0.08, 0.46, 0x63492e],
  ];
  tailSpecs.forEach(([w, h, l, hex], idx) => {
    const pivot = new THREE.Group();
    pivot.position.set(0, idx === 0 ? -0.02 : -0.01, idx === 0 ? 0.52 : 0.42);
    const seg = pBox(w, h, l, hex);
    seg.position.set(0, 0, l * 0.5);
    pivot.add(seg);
    parentTail.add(pivot);
    tailSegments.push(pivot);
    parentTail = pivot;
  });

  let currentOpacity = 1;
  let currentTint = null;

  const rig = {
    root,
    visual,
    body,
    head,
    jaw,
    legs,
    tailSegments,
    auraMesh,
    dorsalStripes,
    crown,
    playerMaterials,
    applyEvolution(stage) {
      visual.scale.setScalar(stage.scale);
      const colors = {
        1: [0xd4b483, 0x000000],
        2: [0xa3e635, 0x1a3300],
        3: [0x38bdf8, 0x0c4a6e],
        4: [0xfacc15, 0xa16207],
        5: [0xf472b6, 0xbe185d],
      }[stage.tier] || [0xfacc15, 0xa16207];

      dorsalStripes.forEach((s) => {
        s.material.userData.baseColor = colors[0];
        s.material.userData.baseEmissive = colors[1];
        s.material.userData.baseEmissiveIntensity = stage.tier > 1 ? 0.65 : 0;
        s.material.color.setHex(colors[0]);
        s.material.emissive.setHex(currentTint ?? colors[1]);
        s.material.emissiveIntensity = currentTint != null ? 0.75 : (stage.tier > 1 ? 0.65 : 0);
      });
      crown.visible = stage.tier >= 4;
      if (stage.auraColor) {
        auraMesh.visible = true;
        auraMesh.material.color.setHex(stage.auraColor);
        auraMesh.material.emissive.setHex(stage.auraColor);
      } else {
        auraMesh.visible = false;
      }
    },
    setTailHidden(hidden) {
      tailSegments.forEach((seg, idx) => {
        if (idx >= 1) seg.visible = !hidden;
      });
    },
    setOpacity(alpha, tintHex = null) {
      if (Math.abs(currentOpacity - alpha) < 0.01 && currentTint === tintHex) return;
      currentOpacity = alpha;
      currentTint = tintHex;
      const isTransparent = alpha < 0.99;
      for (const m of playerMaterials) {
        m.transparent = isTransparent;
        m.opacity = alpha;
        m.depthWrite = !isTransparent;
        if (tintHex != null) {
          m.emissive.setHex(tintHex);
          m.emissiveIntensity = 0.72;
        } else {
          m.emissive.setHex(m.userData.baseEmissive || 0x000000);
          m.emissiveIntensity = m.userData.baseEmissiveIntensity || 0;
        }
        m.needsUpdate = true;
      }
    },
  };

  return rig;
}

export function buildTailDecoy() {
  const root = new THREE.Group();
  const widths = [0.28, 0.22, 0.16, 0.10];
  let zPos = 0;
  widths.forEach((w, i) => {
    const seg = makeBox(w, w * 0.75, 0.42, i % 2 === 0 ? 0x8a6b46 : 0x745839);
    seg.position.set(0, 0.14, zPos);
    root.add(seg);
    zPos += 0.38;
  });
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.78, 0.055, 8, 24),
    getMaterial(0xfacc15, { opacity: 0.75, emissive: 0xfacc15, emissiveIntensity: 1.0 })
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.set(0, 0.08, 0.5);
  root.add(ring);
  return root;
}

export function buildMoltHusk() {
  const g = new THREE.Group();
  const body = makeBox(0.54, 0.30, 1.0, 0xc4b5fd, { opacity: 0.55, emissive: 0x7c3aed, emissiveIntensity: 0.7 });
  body.position.y = 0.32;
  const head = makeBox(0.44, 0.24, 0.48, 0xddd6fe, { opacity: 0.55, emissive: 0x8b5cf6, emissiveIntensity: 0.7 });
  head.position.set(0, 0.38, -0.62);
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.85, 0.06, 8, 24),
    getMaterial(0xa855f7, { opacity: 0.75, emissive: 0x9333ea, emissiveIntensity: 1.0 })
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.08;
  g.add(body, head, ring);
  return g;
}

// ============================================================
// 餌・天敵・中ボス・ボス・最終ボスのボクセルモデル（全18種）
// ============================================================
function buildCrowBase(addPart, body, animParts, opts) {
  const { scale = 1.0, bodyHex = 0x18181b, wingTipHex = 0x312e81, crestHex = 0x7c3aed, eyeHex = 0xef4444, hasCrown = false } = opts;
  const g = new THREE.Group();
  g.scale.setScalar(scale);
  body.add(g);

  addPart(1.4, 1.35, 1.8, bodyHex, 0, 1.28, 0, g);
  addPart(1.18, 0.85, 0.55, 0x27272a, 0, 1.18, -0.78, g);
  addPart(1.0, 0.9, 1.0, 0x09090b, 0, 2.15, -0.76, g);
  addPart(0.38, 0.32, 0.86, 0x3f3f46, 0, 2.06, -1.58, g);
  for (const s of [-1, 1]) {
    addPart(0.16, 0.22, 0.22, eyeHex, s * 0.48, 2.28, -0.96, g, { emissive: eyeHex });
  }
  addPart(0.24, 0.42, 0.52, crestHex, 0, 2.75, -0.66, g, { emissive: crestHex });

  if (hasCrown) {
    addPart(0.86, 0.26, 0.86, 0xfacc15, 0, 2.72, -0.76, g, { emissive: 0xca8a04 });
    for (const [cx, cz] of [[-0.32, -1.08], [0.32, -1.08], [0, -0.44]]) {
      addPart(0.18, 0.34, 0.18, 0xfde047, cx, 2.98, cz, g, { emissive: 0xeab308 });
    }
  }

  for (const s of [-1, 1]) {
    const wingPivot = new THREE.Group();
    wingPivot.position.set(s * 0.72, 1.56, 0);
    addPart(1.85, 0.20, 1.18, bodyHex, s * 0.92, 0, 0.10, wingPivot);
    addPart(0.80, 0.16, 0.90, wingTipHex, s * 2.05, -0.04, 0.20, wingPivot, { emissive: wingTipHex });
    g.add(wingPivot);
    animParts.push(wingPivot);
  }

  const tailFan = addPart(1.12, 0.18, 1.0, 0x09090b, 0, 1.02, 1.25, g);
  tailFan.rotation.x = 0.28;
  for (const s of [-1, 1]) {
    addPart(0.20, 0.68, 0.20, 0x52525b, s * 0.38, 0.34, 0.05, g);
    addPart(0.32, 0.12, 0.42, 0x71717a, s * 0.38, 0.06, -0.08, g);
  }
}

export function buildCreatureRig(kind, isPrey, isBoss) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const animParts = [];
  const flashMeshes = [];

  const addPart = (w, h, l, hex, x, y, z, parent = body, opts = {}) => {
    const m = makeBox(w, h, l, hex, { ...opts, unique: true });
    m.position.set(x, y, z);
    parent.add(m);
    flashMeshes.push({ mesh: m, baseEmissive: opts.emissive || 0x000000, baseIntensity: opts.emissive ? (opts.emissiveIntensity ?? 0.65) : 0 });
    return m;
  };

  let armorMesh = null;
  let darkBarrierMesh = null;
  let hookRingMesh = null;
  let moundMesh = null;

  switch (kind) {
    case 'ant': {
      addPart(0.24, 0.20, 0.24, 0x292524, 0, 0.18, -0.26);
      addPart(0.18, 0.16, 0.24, 0x3f3a36, 0, 0.16, 0);
      addPart(0.28, 0.24, 0.34, 0x1c1917, 0, 0.20, 0.28);
      for (const s of [-1, 1]) {
        addPart(0.04, 0.04, 0.18, 0x1c1917, s * 0.08, 0.26, -0.42);
        for (const z of [-0.12, 0, 0.12]) {
          animParts.push(addPart(0.22, 0.05, 0.05, 0x1c1917, s * 0.18, 0.08, z));
        }
      }
      break;
    }
    case 'soldierAnt':
    case 'antCaptain': {
      const isCap = kind === 'antCaptain';
      const g = new THREE.Group();
      g.scale.setScalar(isCap ? 1.85 : 1.15);
      body.add(g);
      const colA = isCap ? 0x991b1b : 0x7c2d12;
      const colB = isCap ? 0x450a0a : 0x431407;
      addPart(0.46, 0.36, 0.44, colA, 0, 0.32, -0.42, g);
      addPart(0.32, 0.28, 0.44, colB, 0, 0.28, 0, g);
      addPart(0.50, 0.40, 0.58, colB, 0, 0.36, 0.46, g);
      for (const s of [-1, 1]) {
        addPart(0.10, 0.10, 0.08, 0xfacc15, s * 0.18, 0.38, -0.62, g, { emissive: 0xca8a04 });
        addPart(0.09, 0.09, 0.28, 0xfef3c7, s * 0.14, 0.24, -0.74, g);
        for (const z of [-0.18, 0, 0.18]) {
          animParts.push(addPart(0.36, 0.08, 0.08, 0x1c1917, s * 0.30, 0.14, z, g));
        }
      }
      if (isCap) {
        addPart(0.38, 0.18, 0.40, 0xfacc15, 0, 0.58, -0.42, g, { emissive: 0xb45309 });
        armorMesh = new THREE.Mesh(
          new THREE.BoxGeometry(1.35, 1.0, 1.1),
          getMaterial(0xf59e0b, { opacity: 0.34, emissive: 0xd97706, emissiveIntensity: 0.7, unique: true })
        );
        armorMesh.position.set(0, 0.65, -0.55);
        root.add(armorMesh);
      }
      break;
    }
    case 'bossQueenAnt': {
      const g = new THREE.Group();
      g.scale.setScalar(1.35);
      body.add(g);
      addPart(0.82, 0.62, 0.78, 0x9a3412, 0, 0.58, -0.78, g);
      addPart(0.64, 0.50, 0.78, 0x7c2d12, 0, 0.50, -0.05, g);
      addPart(1.18, 0.96, 1.38, 0xd97706, 0, 0.72, 0.95, g, { emissive: 0x92400e, emissiveIntensity: 0.35 });
      addPart(0.95, 0.20, 0.28, 0x451a03, 0, 0.98, 0.72, g);
      addPart(0.95, 0.20, 0.28, 0x451a03, 0, 0.98, 1.24, g);
      addPart(0.68, 0.28, 0.68, 0xfacc15, 0, 1.02, -0.78, g, { emissive: 0xca8a04 });
      for (const s of [-1, 1]) {
        addPart(0.16, 0.16, 0.10, 0xef4444, s * 0.34, 0.64, -1.16, g, { emissive: 0xef4444 });
        addPart(0.14, 0.14, 0.42, 0xfef3c7, s * 0.24, 0.40, -1.28, g);
        for (const z of [-0.35, 0, 0.35]) {
          animParts.push(addPart(0.58, 0.12, 0.12, 0x292524, s * 0.54, 0.24, z, g));
        }
      }
      armorMesh = new THREE.Mesh(
        new THREE.TorusGeometry(2.1, 0.20, 8, 24),
        getMaterial(0xf59e0b, { opacity: 0.68, emissive: 0xd97706, emissiveIntensity: 1.0, unique: true })
      );
      armorMesh.rotation.x = Math.PI / 2;
      armorMesh.position.y = 0.72;
      armorMesh.visible = false;
      root.add(armorMesh);
      break;
    }
    case 'pillbug': {
      const colors = [0x64748b, 0x475569, 0x64748b, 0x475569];
      colors.forEach((c, i) => {
        addPart(0.44 - Math.abs(i - 1.5) * 0.06, 0.24, 0.18, c, 0, 0.16, -0.24 + i * 0.16);
      });
      for (const s of [-1, 1]) {
        addPart(0.06, 0.06, 0.06, 0x0f172a, s * 0.12, 0.18, -0.34);
      }
      break;
    }
    case 'grasshopper': {
      addPart(0.34, 0.28, 0.84, 0x65a30d, 0, 0.30, 0);
      addPart(0.32, 0.30, 0.28, 0x84cc16, 0, 0.36, -0.48);
      addPart(0.38, 0.10, 0.72, 0xa3e635, 0, 0.44, 0.08);
      for (const s of [-1, 1]) {
        addPart(0.08, 0.10, 0.08, 0xfde047, s * 0.16, 0.42, -0.54);
        const leg = addPart(0.10, 0.42, 0.16, 0x4d7c0f, s * 0.24, 0.34, 0.18);
        leg.rotation.x = -0.45;
        animParts.push(leg);
      }
      break;
    }
    case 'goldenBeetle': {
      addPart(0.56, 0.34, 0.72, 0xfacc15, 0, 0.26, 0.04, body, { emissive: 0xb45309 });
      addPart(0.34, 0.22, 0.28, 0xeab308, 0, 0.22, -0.42, body, { emissive: 0xa16207 });
      addPart(0.10, 0.20, 0.12, 0xfef08a, 0, 0.34, -0.52, body, { emissive: 0xca8a04 });
      break;
    }
    case 'spider':
    case 'venomSpider':
    case 'bossGreatSpider': {
      const sc = kind === 'bossGreatSpider' ? 1.85 : (kind === 'venomSpider' ? 1.38 : 1.0);
      const stripe = kind === 'venomSpider' ? 0x4ade80 : (kind === 'bossGreatSpider' ? 0xfbbf24 : 0xfacc15);
      const abd = kind === 'venomSpider' ? 0x3b0764 : (kind === 'bossGreatSpider' ? 0x111827 : 0x1f2937);
      const g = new THREE.Group();
      g.scale.setScalar(sc);
      body.add(g);
      addPart(0.78, 0.62, 0.88, abd, 0, 0.52, 0.38, g);
      addPart(0.82, 0.18, 0.20, stripe, 0, 0.60, 0.24, g, { emissive: kind !== 'spider' ? stripe : 0x000000, emissiveIntensity: 0.45 });
      addPart(0.82, 0.18, 0.20, stripe, 0, 0.60, 0.58, g, { emissive: kind !== 'spider' ? stripe : 0x000000, emissiveIntensity: 0.45 });
      addPart(0.52, 0.42, 0.52, 0x111827, 0, 0.42, -0.32, g);
      for (const s of [-1, 1]) {
        const eyeCol = kind === 'venomSpider' ? 0x84cc16 : 0xef4444;
        addPart(0.12, 0.12, 0.08, eyeCol, s * 0.14, 0.48, -0.58, g, { emissive: eyeCol });
        for (let i = 0; i < 4; i++) {
          const pivot = new THREE.Group();
          pivot.position.set(s * 0.26, 0.36, -0.25 + i * 0.22);
          const seg = addPart(0.72, 0.10, 0.10, 0x1e293b, s * 0.34, -0.10, 0, pivot);
          seg.rotation.z = s * -0.45;
          g.add(pivot);
          animParts.push(pivot);
        }
      }
      break;
    }
    case 'centipede':
    case 'lavaCentipede': {
      const isLava = kind === 'lavaCentipede';
      const g = new THREE.Group();
      g.scale.setScalar(isLava ? 1.45 : 1.0);
      body.add(g);
      for (let i = 0; i < 6; i++) {
        const pivot = new THREE.Group();
        pivot.position.set(0, 0.28, -0.65 + i * 0.36);
        const col = isLava
          ? (i % 2 === 0 ? 0xea580c : 0xdc2626)
          : (i === 0 ? 0x991b1b : i % 2 === 0 ? 0x7f1d1d : 0xb91c1c);
        addPart(0.52, 0.30, 0.34, col, 0, 0, 0, pivot, isLava ? { emissive: 0xc2410c, emissiveIntensity: 0.7 } : {});
        for (const s of [-1, 1]) {
          addPart(0.34, 0.08, 0.08, isLava ? 0xfef08a : 0xf59e0b, s * 0.36, -0.10, 0, pivot);
        }
        if (i === 0) {
          for (const s of [-1, 1]) {
            addPart(0.10, 0.10, 0.28, 0xfde047, s * 0.18, 0, -0.28, pivot, { emissive: 0xb45309 });
          }
        }
        g.add(pivot);
        animParts.push(pivot);
      }
      break;
    }
    case 'snake':
    case 'bossBlueSnake': {
      const isBlue = kind === 'bossBlueSnake';
      const g = new THREE.Group();
      g.scale.setScalar(isBlue ? 1.42 : 1.0);
      body.add(g);
      const headCol = isBlue ? 0x0d9488 : 0x6b705c;
      const bodyA = isBlue ? 0x0f766e : 0x525b44;
      const bodyB = isBlue ? 0x115e59 : 0x3d4433;
      addPart(0.72, 0.44, 0.82, headCol, 0, 0.44, -0.75, g);
      for (const s of [-1, 1]) {
        addPart(0.12, 0.16, 0.14, 0xfacc15, s * 0.34, 0.52, -0.92, g, { emissive: 0xca8a04 });
      }
      addPart(0.12, 0.04, 0.38, 0xef4444, 0, 0.34, -1.28, g, { emissive: 0xb91c1c });
      for (let i = 0; i < 6; i++) {
        const pivot = new THREE.Group();
        pivot.position.set(0, 0.34, -0.15 + i * 0.52);
        const w = Math.max(0.24, 0.64 - i * 0.07);
        addPart(w, w * 0.72, 0.56, i % 2 === 0 ? bodyA : bodyB, 0, 0, 0, pivot);
        addPart(w * 0.32, 0.08, 0.52, isBlue ? 0x5eead4 : 0x1e293b, 0, w * 0.38, 0, pivot);
        g.add(pivot);
        animParts.push(pivot);
      }
      if (isBlue) {
        moundMesh = new THREE.Mesh(
          new THREE.CylinderGeometry(1.1, 1.8, 0.55, 16),
          getMaterial(0xb45309, { opacity: 0.88, emissive: 0x7c2d12, emissiveIntensity: 0.35, unique: true })
        );
        moundMesh.position.y = 0.25;
        moundMesh.visible = false;
        root.add(moundMesh);
      }
      break;
    }
    case 'crowScout':
      buildCrowBase(addPart, body, animParts, { scale: 0.58, bodyHex: 0x27272a, wingTipHex: 0x4c1d95, crestHex: 0xa855f7 });
      break;
    case 'crowSentinel':
      buildCrowBase(addPart, body, animParts, { scale: 0.78, bodyHex: 0x18181b, wingTipHex: 0x6b21a8, crestHex: 0xe11d48 });
      break;
    case 'bossTwinCrow':
      buildCrowBase(addPart, body, animParts, { scale: 0.92, bodyHex: 0x0f172a, wingTipHex: 0x7e22ce, crestHex: 0xf43f5e, eyeHex: 0xfacc15 });
      break;
    case 'bossCrowKing':
    case 'bossCrow':
      buildCrowBase(addPart, body, animParts, {
        scale: 1.24,
        bodyHex: 0x09090b,
        wingTipHex: 0x581c87,
        crestHex: 0x9333ea,
        eyeHex: 0xf43f5e,
        hasCrown: true,
      });
      darkBarrierMesh = new THREE.Mesh(
        new THREE.SphereGeometry(3.2, 20, 14),
        getMaterial(0x7c3aed, { opacity: 0.38, emissive: 0x581c87, emissiveIntensity: 1.2, unique: true, doubleSide: true })
      );
      darkBarrierMesh.position.y = 1.9;
      darkBarrierMesh.visible = false;
      root.add(darkBarrierMesh);
      break;
    default:
      addPart(0.5, 0.5, 0.5, 0x999999, 0, 0.25, 0);
  }

  // ボスオーラ＆舌フックターゲットリング
  let bossAuraMesh = null;
  if (isBoss) {
    const auraRadius = kind === 'bossCrowKing' ? 2.75 : 2.15;
    const auraGeo = new THREE.TorusGeometry(auraRadius, 0.14, 8, 32);
    const auraMat = getMaterial(0xc084fc, { opacity: 0.72, emissive: 0xa855f7, emissiveIntensity: 1.2, unique: true });
    bossAuraMesh = new THREE.Mesh(auraGeo, auraMat);
    bossAuraMesh.rotation.x = Math.PI / 2;
    bossAuraMesh.position.y = 0.14;
    bossAuraMesh.visible = false;
    root.add(bossAuraMesh);

    const hRingGeo = new THREE.TorusGeometry(1.5, 0.14, 8, 24);
    const hRingMat = getMaterial(0xf472b6, { opacity: 0.9, emissive: 0xec4899, emissiveIntensity: 1.2, unique: true });
    hookRingMesh = new THREE.Mesh(hRingGeo, hRingMat);
    hookRingMesh.position.set(0, 2.2, 0);
    hookRingMesh.visible = false;
    root.add(hookRingMesh);
  }

  // 天敵の頭上HPバー＆ステルス警告アイコン
  let hpBarGroup = null;
  let hpFillMesh = null;
  let hpBarWidth = 0;
  let alertSprite = null;
  if (!isPrey) {
    const bw = isBoss ? 2.7 : 1.15;
    const bh = isBoss ? 0.20 : 0.14;
    const yPos = kind === 'bossCrowKing' ? 4.4 : (isBoss ? 3.35 : 1.50);
    hpBarWidth = bw;
    hpBarGroup = new THREE.Group();
    hpBarGroup.position.set(0, yPos, 0);

    const bg = makeBox(bw + 0.08, bh + 0.06, 0.04, 0x0f172a, { castShadow: false, receiveShadow: false });
    hpBarGroup.add(bg);

    hpFillMesh = makeBox(bw, bh, 0.06, isBoss ? 0xa855f7 : 0xef4444, {
      castShadow: false,
      receiveShadow: false,
      emissive: isBoss ? 0x7e22ce : 0xb91c1c,
    });
    hpBarGroup.add(hpFillMesh);
    root.add(hpBarGroup);

    const defMat = getIconSpriteMaterial('❓', 'rgba(15,23,42,0.85)', '#facc15');
    if (defMat) {
      alertSprite = new THREE.Sprite(defMat);
      alertSprite.position.set(0, yPos + 0.78, 0);
      alertSprite.scale.set(0.92, 0.92, 1);
      alertSprite.visible = false;
      root.add(alertSprite);
    }
  }

  const stateMatMap = {
    suspicious: () => getIconSpriteMaterial('?', 'rgba(120,53,15,0.9)', '#fde047'),
    chase: () => getIconSpriteMaterial('!', 'rgba(153,27,27,0.92)', '#fda4af'),
    search: () => getIconSpriteMaterial('…', 'rgba(30,58,138,0.9)', '#93c5fd'),
    stunned: () => getIconSpriteMaterial('★', 'rgba(113,63,18,0.92)', '#facc15'),
    hookTarget: () => getIconSpriteMaterial('🎯', 'rgba(131,24,67,0.92)', '#f472b6'),
    barrier: () => getIconSpriteMaterial('🛡', 'rgba(88,28,135,0.92)', '#d8b4fe'),
  };

  return {
    root,
    body,
    animParts,
    hpBarGroup,
    hpFillMesh,
    bossAuraMesh,
    armorMesh,
    darkBarrierMesh,
    hookRingMesh,
    moundMesh,
    alertSprite,
    setHP(ratio) {
      if (!hpFillMesh || hpBarWidth <= 0) return;
      const r = Math.max(0.01, Math.min(1, ratio));
      hpFillMesh.scale.x = r;
      hpFillMesh.position.x = -hpBarWidth * (1 - r) * 0.5;
    },
    setAlertState(st) {
      if (!alertSprite) return;
      const fn = stateMatMap[st];
      if (!fn) {
        alertSprite.visible = false;
        return;
      }
      const mat = fn();
      if (mat) {
        alertSprite.material = mat;
        alertSprite.visible = true;
      }
    },
    setFlash(active) {
      for (const item of flashMeshes) {
        if (active) {
          item.mesh.material.emissive.setHex(0xffffff);
          item.mesh.material.emissiveIntensity = 0.9;
        } else {
          item.mesh.material.emissive.setHex(item.baseEmissive);
          item.mesh.material.emissiveIntensity = item.baseIntensity;
        }
      }
    },
  };
}

// ============================================================
// エフェクト・ドロップ・地形小物
// ============================================================
export function buildXPOrb(isScaleGem) {
  const size = isScaleGem ? 0.30 : 0.24;
  const col = isScaleGem ? 0x38bdf8 : 0x4ade80;
  const emit = isScaleGem ? 0x0284c7 : 0x16a34a;
  const mesh = makeBox(size, size, size, col, { castShadow: false, receiveShadow: false, emissive: emit });
  mesh.rotation.set(0.7, 0.7, 0);
  return mesh;
}

export function buildTelegraphRing(radius, colorHex = 0xef4444) {
  const geo = new THREE.CylinderGeometry(radius, radius, 0.05, 32);
  const mat = getMaterial(colorHex, { opacity: 0.42, emissive: colorHex, emissiveIntensity: 0.95, unique: true });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.05;
  return mesh;
}

export function buildSlashRing(radius, colorHex) {
  const geo = new THREE.TorusGeometry(radius, 0.14, 8, 28);
  const mat = getMaterial(colorHex, { opacity: 0.85, emissive: colorHex, emissiveIntensity: 1.0, unique: true });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = Math.PI / 2;
  return mesh;
}

export function buildTargetRing() {
  const geo = new THREE.TorusGeometry(0.85, 0.06, 8, 24);
  const mat = getMaterial(0xfacc15, { opacity: 0.78, emissive: 0xf59e0b, emissiveIntensity: 1.0, unique: true });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = Math.PI / 2;
  mesh.position.y = 0.06;
  mesh.visible = false;
  return mesh;
}

export function buildCompassArrow() {
  const group = new THREE.Group();
  const coneGeo = new THREE.ConeGeometry(0.26, 0.56, 4);
  const mat = getMaterial(0xc084fc, { opacity: 0.9, emissive: 0xa855f7, emissiveIntensity: 1.1, unique: true });
  const tip = new THREE.Mesh(coneGeo, mat);
  tip.rotation.x = -Math.PI / 2;
  tip.position.set(0, 0.55, -1.9);
  group.add(tip);
  group.visible = false;
  return group;
}

export function buildAmbientMote() {
  const mat = getMaterial(0xfef08a, { opacity: 0.65, emissive: 0xfacc15, emissiveIntensity: 1.0, unique: true });
  const mesh = new THREE.Mesh(getBoxGeometry(0.12, 0.12, 0.12), mat);
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  return mesh;
}

export function buildVoxelTree(height = 3.2, leafHex = 0x2e7d32) {
  const g = new THREE.Group();
  const trunk = makeBox(0.9, height, 0.9, 0x6d4c41);
  trunk.position.y = height * 0.5;
  const c1 = makeBox(2.8, 1.5, 2.8, leafHex);
  c1.position.y = height + 0.5;
  const c2 = makeBox(1.9, 1.1, 1.9, leafHex);
  c2.position.y = height + 1.5;
  g.add(trunk, c1, c2);
  return g;
}

export function buildStump() {
  const g = new THREE.Group();
  const bark = makeBox(1.6, 0.95, 1.6, 0x6d4c41);
  bark.position.y = 0.475;
  const top = makeBox(1.32, 0.10, 1.32, 0xd7b899);
  top.position.y = 0.96;
  g.add(bark, top);
  return g;
}

export function buildMossyRock(scale = 1.0, hex = 0x78716c) {
  const g = new THREE.Group();
  const base = makeBox(1.8 * scale, 1.1 * scale, 1.6 * scale, hex);
  base.position.y = 0.55 * scale;
  const top = makeBox(1.2 * scale, 0.65 * scale, 1.1 * scale, 0x57534e);
  top.position.set(0.15 * scale, 1.25 * scale, -0.1 * scale);
  const moss = makeBox(1.1 * scale, 0.14 * scale, 0.9 * scale, 0x4d7c0f);
  moss.position.set(0.15 * scale, 1.60 * scale, -0.1 * scale);
  g.add(base, top, moss);
  return g;
}

export function buildSunStoneSlab() {
  const g = new THREE.Group();
  const b = makeBox(3.4, 0.32, 2.6, 0xd6c7a9);
  b.position.y = 0.16;
  const inner = makeBox(2.4, 0.22, 1.8, 0xe7dbc3);
  inner.position.y = 0.38;
  const sunRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.95, 0.05, 6, 24),
    getMaterial(0xfacc15, { opacity: 0.72, emissive: 0xf59e0b, emissiveIntensity: 1.0 })
  );
  sunRing.rotation.x = Math.PI / 2;
  sunRing.position.y = 0.52;
  g.add(b, inner, sunRing);
  return g;
}

export function buildStonePillar() {
  const g = new THREE.Group();
  const base = makeBox(1.5, 0.5, 1.5, 0x3f3f46);
  base.position.y = 0.25;
  const shaft = makeBox(1.05, 2.8, 1.05, 0x52525b);
  shaft.position.y = 1.85;
  const gem = makeBox(0.45, 0.45, 0.45, 0xa855f7, { emissive: 0x7e22ce });
  gem.position.y = 3.55;
  gem.rotation.set(0.7, 0.7, 0);
  g.add(base, shaft, gem);
  return g;
}

export function buildFlower(colorHex) {
  const g = new THREE.Group();
  const stem = makeBox(0.08, 0.28, 0.08, 0x16a34a, { castShadow: false });
  stem.position.y = 0.14;
  const petal = makeBox(0.24, 0.12, 0.24, colorHex, { castShadow: false });
  petal.position.y = 0.30;
  g.add(stem, petal);
  return g;
}

export function buildGrassTuft() {
  const g = new THREE.Group();
  for (const [x, z, h] of [[-0.12, 0, 0.34], [0.10, -0.08, 0.28], [0.04, 0.12, 0.38]]) {
    const b = makeBox(0.09, h, 0.09, 0x4d9a2a, { castShadow: false });
    b.position.set(x, h * 0.5, z);
    g.add(b);
  }
  return g;
}

// ============================================================
// 隠れ場所（背の高い草・くぐれる倒木・岩のすき間）
// ============================================================
export function buildTallGrassHide() {
  const g = new THREE.Group();
  const pad = makeBox(2.9, 0.06, 2.9, 0x166534, { opacity: 0.48, castShadow: false });
  pad.position.y = 0.03;
  g.add(pad);
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(1.45, 0.06, 6, 24),
    getMaterial(0x4ade80, { opacity: 0.55, emissive: 0x22c55e, emissiveIntensity: 0.5 })
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.08;
  g.add(ring);

  const offsets = [
    [-0.95, -0.85, 1.35], [-0.45, -1.05, 1.15], [0.25, -0.95, 1.4], [0.95, -0.75, 1.2],
    [-1.05, -0.1, 1.25], [1.05, -0.05, 1.3],
    [-0.9, 0.85, 1.1], [-0.2, 1.0, 1.0], [0.5, 0.9, 1.15], [0.95, 0.75, 1.2],
  ];
  for (const [bx, bz, bh] of offsets) {
    const blade = makeBox(0.28, bh, 0.22, bh > 1.25 ? 0x15803d : 0x16a34a, { opacity: 0.82, castShadow: false });
    blade.position.set(bx, bh * 0.5, bz);
    blade.rotation.z = (bx > 0 ? 1 : -1) * 0.08;
    g.add(blade);
  }
  return g;
}

export function buildHollowLogHide() {
  const g = new THREE.Group();
  const base = makeBox(3.0, 0.06, 2.2, 0x451a03, { opacity: 0.5, castShadow: false });
  base.position.y = 0.03;
  g.add(base);
  const sideA = makeBox(2.6, 0.95, 0.34, 0x78350f, { opacity: 0.88 });
  sideA.position.set(0, 0.48, -0.95);
  const sideB = makeBox(2.6, 0.95, 0.34, 0x78350f, { opacity: 0.88 });
  sideB.position.set(0, 0.48, 0.95);
  const roof = makeBox(2.6, 0.32, 2.2, 0x92400e, { opacity: 0.65 });
  roof.position.set(0, 1.06, 0);
  const moss = makeBox(1.8, 0.14, 1.0, 0x4d7c0f, { opacity: 0.8 });
  moss.position.set(-0.2, 1.26, -0.35);
  g.add(sideA, sideB, roof, moss);
  return g;
}

export function buildRockCreviceHide() {
  const g = new THREE.Group();
  const pad = makeBox(2.8, 0.06, 2.8, 0x1e293b, { opacity: 0.45, castShadow: false });
  pad.position.y = 0.03;
  g.add(pad);
  const wallA = makeBox(0.45, 1.35, 2.4, 0x57534e, { opacity: 0.9 });
  wallA.position.set(-1.18, 0.68, 0);
  const wallB = makeBox(0.45, 1.35, 2.4, 0x57534e, { opacity: 0.9 });
  wallB.position.set(1.18, 0.68, 0);
  const arch = makeBox(2.85, 0.38, 1.9, 0x78716c, { opacity: 0.58 });
  arch.position.set(0, 1.45, -0.15);
  g.add(wallA, wallB, arch);
  return g;
}

// ============================================================
// セーブの祠・ダンジョン入口・最終ボス封印
// ============================================================
export function buildSaveShrine() {
  const g = new THREE.Group();
  const base = makeBox(2.1, 0.28, 2.1, 0x334155);
  base.position.y = 0.14;
  const plinth = makeBox(1.3, 0.72, 1.3, 0x475569);
  plinth.position.y = 0.64;
  const cap = makeBox(1.5, 0.18, 1.5, 0x94a3b8);
  cap.position.y = 1.06;
  const crystal = makeBox(0.55, 0.95, 0.55, 0x38bdf8, { emissive: 0x0ea5e9, emissiveIntensity: 1.15, opacity: 0.92, unique: true });
  crystal.position.y = 1.85;
  crystal.rotation.y = Math.PI / 4;
  crystal.name = 'shrineCrystal';
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(1.55, 0.06, 8, 28),
    getMaterial(0x38bdf8, { opacity: 0.68, emissive: 0x0284c7, emissiveIntensity: 0.9 })
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.08;
  g.add(base, plinth, cap, crystal, ring);
  return g;
}

export function buildDungeonPortal(colorHex, labelText = '') {
  const g = new THREE.Group();
  const pillarL = makeBox(0.75, 3.2, 0.85, 0x475569);
  pillarL.position.set(-1.65, 1.6, 0);
  const pillarR = makeBox(0.75, 3.2, 0.85, 0x475569);
  pillarR.position.set(1.65, 1.6, 0);
  const lintel = makeBox(4.3, 0.75, 1.05, 0x334155);
  lintel.position.set(0, 3.35, 0);
  const crestGem = makeBox(0.65, 0.65, 0.45, colorHex, { emissive: colorHex, emissiveIntensity: 1.1 });
  crestGem.position.set(0, 3.45, 0.45);
  crestGem.rotation.z = Math.PI / 4;
  const veil = makeBox(2.5, 2.8, 0.16, colorHex, { opacity: 0.52, emissive: colorHex, emissiveIntensity: 0.95, doubleSide: true });
  veil.position.set(0, 1.4, 0);
  veil.name = 'portalVeil';
  const pad = new THREE.Mesh(
    new THREE.TorusGeometry(1.6, 0.08, 8, 28),
    getMaterial(colorHex, { opacity: 0.8, emissive: colorHex, emissiveIntensity: 1.0 })
  );
  pad.rotation.x = Math.PI / 2;
  pad.position.y = 0.08;
  g.add(pillarL, pillarR, lintel, crestGem, veil, pad);

  if (labelText) {
    const label = buildLabelSprite(labelText, 'rgba(15,23,42,0.88)', '#fef08a');
    label.position.set(0, 4.55, 0);
    g.add(label);
  }
  return g;
}

export function buildSealedBossBarrier(radius = 8.2) {
  const g = new THREE.Group();
  const dome = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, 4.2, 32, 1, true),
    getMaterial(0x7c3aed, { opacity: 0.24, emissive: 0x6d28d9, emissiveIntensity: 0.85, doubleSide: true, unique: true })
  );
  dome.position.y = 2.1;
  g.add(dome);
  const topRing = new THREE.Mesh(
    new THREE.TorusGeometry(radius, 0.18, 8, 36),
    getMaterial(0xc084fc, { opacity: 0.78, emissive: 0x9333ea, emissiveIntensity: 1.1, unique: true })
  );
  topRing.rotation.x = Math.PI / 2;
  topRing.position.y = 4.0;
  g.add(topRing);
  return g;
}

// ============================================================
// ダンジョンギミック用ボクセルオブジェクト
// ============================================================
export function buildPushBlock(colorHex = 0x94a3b8) {
  const g = new THREE.Group();
  const box = makeBox(1.55, 1.25, 1.55, colorHex);
  box.position.y = 0.63;
  const trim = makeBox(1.66, 0.16, 1.66, 0xe2e8f0);
  trim.position.y = 0.62;
  const mark = makeBox(0.55, 0.08, 0.55, 0xfacc15, { emissive: 0xd97706, emissiveIntensity: 0.5 });
  mark.position.y = 1.28;
  g.add(box, trim, mark);
  return g;
}

export function buildPressurePlate(active = false) {
  const g = new THREE.Group();
  const frame = makeBox(1.85, 0.09, 1.85, 0x334155, { castShadow: false });
  frame.position.y = 0.045;
  const plateMat = getMaterial(active ? 0x4ade80 : 0x64748b, {
    emissive: active ? 0x22c55e : 0x000000,
    emissiveIntensity: 0.9,
    unique: true,
  });
  const plate = new THREE.Mesh(getBoxGeometry(1.42, 0.14, 1.42), plateMat);
  plate.position.y = active ? 0.08 : 0.13;
  plate.receiveShadow = true;
  g.add(frame, plate);
  return { root: g, plate, plateMat };
}

export function buildCrackedWall(w, h, d, colorHex = 0x9a3412) {
  const g = new THREE.Group();
  const block = makeBox(w, h, d, colorHex);
  block.position.y = h * 0.5;
  g.add(block);
  // ひび割れ表現（明るいオレンジの亀裂線）
  const crack1 = makeBox(Math.min(w * 0.65, 0.9), h * 0.72, d + 0.08, 0x451a03, { castShadow: false });
  crack1.position.set(0, h * 0.52, 0);
  crack1.rotation.z = 0.28;
  const crack2 = makeBox(w * 0.5, 0.16, d + 0.10, 0xfb923c, { emissive: 0xea580c, emissiveIntensity: 0.7, castShadow: false });
  crack2.position.set(0, h * 0.5, 0);
  crack2.rotation.z = -0.35;
  g.add(crack1, crack2);
  return g;
}

export function buildRollingBoulder() {
  const geo = new THREE.DodecahedronGeometry(0.92, 0);
  const mesh = new THREE.Mesh(geo, getMaterial(0x78716c));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.position.y = 0.92;
  return mesh;
}

export function buildMossSwitch(orderNum) {
  const g = new THREE.Group();
  const base = makeBox(1.5, 0.16, 1.5, 0x365314, { castShadow: false });
  base.position.y = 0.08;
  const glowMat = getMaterial(0x4d7c0f, { emissive: 0x1a2e05, emissiveIntensity: 0.5, unique: true });
  const pad = new THREE.Mesh(getBoxGeometry(1.15, 0.18, 1.15), glowMat);
  pad.position.y = 0.16;
  g.add(base, pad);
  const label = buildLabelSprite(`${orderNum}`, 'rgba(20,83,45,0.9)', '#bef264');
  label.scale.set(0.85, 0.85, 1);
  label.position.set(0, 1.05, 0);
  g.add(label);
  return { root: g, pad, glowMat, label };
}

export function buildGrapplePost() {
  const g = new THREE.Group();
  const base = makeBox(0.95, 0.35, 0.95, 0x57534e);
  base.position.y = 0.175;
  const post = makeBox(0.45, 1.65, 0.45, 0x92400e);
  post.position.y = 1.0;
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.42, 0.09, 8, 20),
    getMaterial(0xf472b6, { emissive: 0xec4899, emissiveIntensity: 1.15 })
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 1.9;
  g.add(base, post, ring);
  return g;
}

export function buildRemoteLever() {
  const g = new THREE.Group();
  const base = makeBox(1.0, 0.35, 1.0, 0x334155);
  base.position.y = 0.175;
  const pivot = new THREE.Group();
  pivot.position.y = 0.35;
  const stick = makeBox(0.20, 1.2, 0.20, 0x94a3b8);
  stick.position.y = 0.55;
  const knobMat = getMaterial(0xef4444, { emissive: 0xdc2626, emissiveIntensity: 1.0, unique: true });
  const knob = new THREE.Mesh(getBoxGeometry(0.46, 0.46, 0.46), knobMat);
  knob.position.y = 1.2;
  pivot.add(stick, knob);
  pivot.rotation.z = 0.45;
  g.add(base, pivot);
  return { root: g, pivot, knobMat };
}

export function buildMirror() {
  const g = new THREE.Group();
  const base = makeBox(1.15, 0.35, 1.15, 0x475569);
  base.position.y = 0.175;
  const stand = new THREE.Group();
  stand.position.y = 1.05;
  const frame = makeBox(1.45, 1.3, 0.22, 0xd97706);
  const glass = makeBox(1.25, 1.08, 0.26, 0xbae6fd, { emissive: 0x38bdf8, emissiveIntensity: 0.75, opacity: 0.9 });
  stand.add(frame, glass);
  g.add(base, stand);
  return { root: g, stand };
}

export function buildLightEmitter() {
  const g = new THREE.Group();
  const ped = makeBox(1.2, 1.0, 1.2, 0x451a03);
  ped.position.y = 0.5;
  const orb = makeBox(0.75, 0.75, 0.75, 0xfef08a, { emissive: 0xfacc15, emissiveIntensity: 1.35 });
  orb.position.y = 1.25;
  orb.rotation.set(0.4, 0.7, 0);
  g.add(ped, orb);
  return g;
}

export function buildSunCrystal() {
  const g = new THREE.Group();
  const base = makeBox(1.15, 0.42, 1.15, 0x334155);
  base.position.y = 0.21;
  const mat = getMaterial(0x64748b, { emissive: 0x0f172a, emissiveIntensity: 0.4, opacity: 0.92, unique: true });
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.68, 0), mat);
  gem.position.y = 1.25;
  g.add(base, gem);
  return { root: g, gem, mat };
}

export function buildIcePillar() {
  const g = new THREE.Group();
  const m1 = makeBox(1.85, 2.5, 1.2, 0x7dd3fc, { opacity: 0.76, emissive: 0x0284c7, emissiveIntensity: 0.5 });
  m1.position.y = 1.25;
  const m2 = makeBox(1.1, 1.4, 0.95, 0xe0f2fe, { opacity: 0.84, emissive: 0x38bdf8, emissiveIntensity: 0.6 });
  m2.position.set(0.2, 2.2, 0.1);
  g.add(m1, m2);
  return g;
}

export function buildSunTile() {
  const g = new THREE.Group();
  const tile = makeBox(3.0, 0.08, 3.0, 0xfde047, { opacity: 0.65, emissive: 0xf59e0b, emissiveIntensity: 0.85, castShadow: false });
  tile.position.y = 0.04;
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(1.2, 0.06, 6, 24),
    getMaterial(0xfef08a, { opacity: 0.9, emissive: 0xfacc15, emissiveIntensity: 1.1 })
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.10;
  g.add(tile, ring);
  return g;
}

export function buildWatcher(range = 6.2, angle = 0.65) {
  const g = new THREE.Group();
  const pole = makeBox(0.55, 2.4, 0.55, 0x1e1b4b);
  pole.position.y = 1.2;
  const head = new THREE.Group();
  head.position.y = 2.45;
  const eye = makeBox(0.75, 0.55, 0.75, 0x09090b);
  const pupil = makeBox(0.32, 0.32, 0.15, 0xf43f5e, { emissive: 0xef4444, emissiveIntensity: 1.3 });
  pupil.position.set(0, 0, -0.38);
  head.add(eye, pupil);

  // 視界コーン（-Z方向へ扇形）
  const coneGeo = new THREE.CircleGeometry(range, 20, Math.PI / 2 - angle / 2, angle);
  const coneMat = getMaterial(0xef4444, { opacity: 0.28, emissive: 0xdc2626, emissiveIntensity: 0.8, doubleSide: true, unique: true });
  const cone = new THREE.Mesh(coneGeo, coneMat);
  cone.rotation.x = -Math.PI / 2;
  cone.rotation.z = Math.PI;
  cone.position.y = -2.35;
  head.add(cone);

  g.add(pole, head);
  return { root: g, head, coneMat };
}

export function buildLightBarrier(w, d) {
  const g = new THREE.Group();
  const wall = makeBox(w, 2.6, d, 0xc084fc, { opacity: 0.45, emissive: 0x9333ea, emissiveIntensity: 1.2, doubleSide: true });
  wall.position.y = 1.3;
  g.add(wall);
  const bar = makeBox(w + 0.2, 0.16, d + 0.2, 0xf5d0fe, { emissive: 0xd946ef, emissiveIntensity: 1.4 });
  bar.position.y = 1.35;
  g.add(bar);
  return g;
}

export function buildSkillAltar(colorHex) {
  const g = new THREE.Group();
  const ped = makeBox(2.2, 0.5, 2.2, 0x334155);
  ped.position.y = 0.25;
  const col = makeBox(1.2, 1.0, 1.2, 0x475569);
  col.position.y = 0.95;
  const orb = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.65, 0),
    getMaterial(colorHex, { emissive: colorHex, emissiveIntensity: 1.3, unique: true })
  );
  orb.position.y = 2.05;
  orb.name = 'altarOrb';
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(1.65, 0.08, 8, 28),
    getMaterial(colorHex, { opacity: 0.78, emissive: colorHex, emissiveIntensity: 1.0 })
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.12;
  g.add(ped, col, orb, ring);
  return g;
}

export function buildResetPad() {
  const g = new THREE.Group();
  const base = makeBox(1.4, 0.08, 1.4, 0x0284c7, { emissive: 0x0369a1, emissiveIntensity: 0.65, castShadow: false });
  base.position.y = 0.04;
  const label = buildLabelSprite('やり直し', 'rgba(12,74,110,0.88)', '#bae6fd');
  label.scale.set(1.85, 0.72, 1);
  label.position.y = 0.9;
  g.add(base, label);
  return g;
}

export function buildDoorFrame(dir, locked, colorHex = 0x94a3b8) {
  const g = new THREE.Group();
  const horizontal = dir === 'N' || dir === 'S';
  const pOffset = horizontal ? 1.55 : 1.55;
  const p1 = makeBox(0.6, 2.7, 0.7, colorHex);
  const p2 = makeBox(0.6, 2.7, 0.7, colorHex);
  p1.position.set(-pOffset, 1.35, 0);
  p2.position.set(pOffset, 1.35, 0);
  const top = makeBox(3.7, 0.6, 0.85, 0x334155);
  top.position.set(0, 2.7, 0);

  const gateMat = getMaterial(locked ? 0xef4444 : 0x4ade80, {
    opacity: locked ? 0.82 : 0.25,
    emissive: locked ? 0x991b1b : 0x16a34a,
    emissiveIntensity: locked ? 0.8 : 0.5,
    unique: true,
    doubleSide: true,
  });
  const gate = new THREE.Mesh(new THREE.BoxGeometry(2.5, 2.35, 0.3), gateMat);
  gate.position.set(0, 1.18, 0);
  g.add(p1, p2, top, gate);

  if (!horizontal) {
    g.rotation.y = Math.PI / 2;
  }
  return { root: g, gate, gateMat };
}

export function buildExitPortal(colorHex = 0x38bdf8) {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(1.3, 0.12, 8, 28),
    getMaterial(colorHex, { emissive: colorHex, emissiveIntensity: 1.2 })
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.12;
  const glow = makeBox(2.0, 0.08, 2.0, colorHex, { opacity: 0.45, emissive: colorHex, emissiveIntensity: 0.9, castShadow: false });
  glow.position.y = 0.05;
  const label = buildLabelSprite('外へ出る', 'rgba(15,23,42,0.86)', '#bae6fd');
  label.position.set(0, 1.55, 0);
  g.add(ring, glow, label);
  return g;
}

export function buildHintSign(text) {
  const g = new THREE.Group();
  const post = makeBox(0.18, 0.9, 0.18, 0x78350f);
  post.position.y = 0.45;
  const board = makeBox(0.95, 0.58, 0.12, 0xb45309);
  board.position.y = 0.95;
  g.add(post, board);
  const label = buildLabelSprite(text, 'rgba(30,41,59,0.9)', '#fde047');
  label.scale.set(2.95, 0.85, 1);
  label.position.set(0, 1.9, 0);
  g.add(label);
  return g;
}
