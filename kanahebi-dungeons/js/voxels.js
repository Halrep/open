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
    kind: 'kanahebi',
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
        6: [0x38bdf8, 0x0284c7],
        7: [0xfef08a, 0xd97706],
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

// マイクラ風ブロック冒険者（剣で戦う主人公スタイル）
export function buildBlockHeroRig() {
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

  // 足元オーラ
  const auraGeo = new THREE.TorusGeometry(0.95, 0.065, 8, 28);
  const auraMat = getMaterial(0x38bdf8, { opacity: 0.45, emissive: 0x38bdf8, emissiveIntensity: 0.9, unique: true });
  const auraMesh = new THREE.Mesh(auraGeo, auraMat);
  auraMesh.rotation.x = Math.PI / 2;
  auraMesh.position.y = 0.08;
  auraMesh.visible = false;
  visual.add(auraMesh);

  // 胴体（腰の少し上を基準に上下にパーツ配置）
  const body = new THREE.Group();
  body.position.set(0, 0.96, 0);
  visual.add(body);

  // 水色シャツ胴体（-Zが正面）
  const torso = pBox(0.64, 0.72, 0.34, 0x0ea5b7);
  body.add(torso);
  // 首元のVネック肌色アクセント
  const neckV = pBox(0.22, 0.10, 0.04, 0xd4a373);
  neckV.position.set(0, 0.31, -0.175);
  body.add(neckV);
  // ベルト
  const belt = pBox(0.66, 0.10, 0.36, 0x334155);
  belt.position.set(0, -0.32, 0);
  body.add(belt);
  // 背中のマント（進化Lv2+で解放・デコイ設置中は一時非表示）
  const cape = pBox(0.56, 0.62, 0.06, 0x0284c7, { emissive: 0x0369a1, emissiveIntensity: 0.25 });
  cape.position.set(0, -0.02, 0.21);
  cape.rotation.x = 0.16;
  cape.visible = false;
  body.add(cape);

  // 頭（四角いボクセルヘッド）
  const head = new THREE.Group();
  head.position.set(0, 0.64, 0);
  body.add(head);

  const face = pBox(0.56, 0.56, 0.56, 0xd4a373);
  head.add(face);
  // 茶色のブロックヘア（頭頂部＋後頭部＋もみあげ）
  const hairTop = pBox(0.59, 0.15, 0.59, 0x4a321f);
  hairTop.position.set(0, 0.23, 0);
  head.add(hairTop);
  const hairBack = pBox(0.59, 0.44, 0.18, 0x4a321f);
  hairBack.position.set(0, 0.06, 0.21);
  head.add(hairBack);
  for (const side of [-1, 1]) {
    const sideHair = pBox(0.08, 0.22, 0.46, 0x4a321f);
    sideHair.position.set(side * 0.27, 0.14, 0.04);
    head.add(sideHair);
    // 目（白目＋青い瞳）
    const eyeW = pBox(0.11, 0.08, 0.04, 0xf8fafc);
    eyeW.position.set(side * 0.15, 0.02, -0.285);
    head.add(eyeW);
    const pupil = pBox(0.07, 0.08, 0.05, 0x2563eb);
    pupil.position.set(side * 0.12, 0.02, -0.29);
    head.add(pupil);
  }
  // 鼻＆ひげ風口元
  const nose = pBox(0.12, 0.07, 0.05, 0xb5835a);
  nose.position.set(0, -0.05, -0.285);
  head.add(nose);
  const mouth = pBox(0.22, 0.07, 0.04, 0x6b442a);
  mouth.position.set(0, -0.15, -0.285);
  head.add(mouth);

  // 進化用クラウン（Lv10+）
  const crown = new THREE.Group();
  crown.visible = false;
  const crownBand = pBox(0.60, 0.10, 0.60, 0xfacc15, { emissive: 0xca8a04, emissiveIntensity: 0.7 });
  crownBand.position.set(0, 0.34, 0);
  crown.add(crownBand);
  for (const side of [-0.18, 0, 0.18]) {
    const gem = pBox(0.10, 0.12, 0.08, 0x38bdf8, { emissive: 0x0284c7, emissiveIntensity: 0.9 });
    gem.position.set(side, 0.42, -0.26);
    crown.add(gem);
  }
  head.add(crown);

  // 左腕（肩ピボット）
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.44, 0.28, 0);
  body.add(leftArm);
  const lSleeve = pBox(0.24, 0.28, 0.24, 0x0ea5b7);
  lSleeve.position.set(0, -0.12, 0);
  const lForearm = pBox(0.22, 0.42, 0.22, 0xd4a373);
  lForearm.position.set(0, -0.44, 0);
  leftArm.add(lSleeve, lForearm);

  // 右腕（肩ピボット＋ボクセル剣を装備！）
  const rightArm = new THREE.Group();
  rightArm.position.set(0.44, 0.28, 0);
  body.add(rightArm);
  const rSleeve = pBox(0.24, 0.28, 0.24, 0x0ea5b7);
  rSleeve.position.set(0, -0.12, 0);
  const rForearm = pBox(0.22, 0.42, 0.22, 0xd4a373);
  rForearm.position.set(0, -0.44, 0);
  rightArm.add(rSleeve, rForearm);

  // ボクセル剣（右手の先に装備・-Z前方へ構える）
  const swordGroup = new THREE.Group();
  swordGroup.position.set(0.02, -0.56, -0.18);
  swordGroup.rotation.set(0.25, 0, 0);
  rightArm.add(swordGroup);

  const hilt = pBox(0.09, 0.09, 0.30, 0x78350f);
  hilt.position.set(0, 0, 0.08);
  const guard = pBox(0.36, 0.11, 0.11, 0x475569);
  guard.position.set(0, 0, -0.09);
  const blade = pBox(0.14, 0.08, 1.02, 0x38bdf8, { emissive: 0x0284c7, emissiveIntensity: 0.45 });
  blade.position.set(0, 0, -0.64);
  const bladeTip = pBox(0.10, 0.07, 0.22, 0x7dd3fc, { emissive: 0x38bdf8, emissiveIntensity: 0.65 });
  bladeTip.position.set(0, 0, -1.20);
  swordGroup.add(hilt, guard, blade, bladeTip);

  // 進化で色が変わる肩当てパーツ
  const shoulderPads = [];
  for (const [arm, sx] of [[leftArm, -0.02], [rightArm, 0.02]]) {
    const pad = pBox(0.29, 0.14, 0.29, 0x94a3b8);
    pad.position.set(sx, 0.02, 0);
    pad.visible = false;
    arm.add(pad);
    shoulderPads.push(pad);
  }

  // 両脚（腰ピボット）
  const legs = [];
  for (const side of [-1, 1]) {
    const legPivot = new THREE.Group();
    legPivot.position.set(side * 0.17, -0.36, 0);
    body.add(legPivot);
    const pants = pBox(0.28, 0.48, 0.28, 0x2f3b8c);
    pants.position.set(0, -0.24, 0);
    const boot = pBox(0.29, 0.16, 0.30, 0x475569);
    boot.position.set(0, -0.52, -0.01);
    legPivot.add(pants, boot);
    legs.push(legPivot);
  }

  let currentOpacity = 1;
  let currentTint = null;
  let capeUnlocked = false;

  const rig = {
    kind: 'swordsman',
    root,
    visual,
    body,
    head,
    jaw: null,
    legs,
    leftArm,
    rightArm,
    swordGroup,
    tailSegments: [],
    auraMesh,
    crown,
    playerMaterials,
    applyEvolution(stage) {
      // 人型は縦に大きいので控えめにスケールアップ（視認性＆迫力バランス）
      const s = 0.86 + (stage.scale - 0.90) * 0.48;
      visual.scale.setScalar(s);

      // 進化段階に応じた剣アップグレード（木→石→鉄→ダイヤ→エンチャント→雷鳴→黄金聖剣）
      const swordTiers = {
        1: { blade: 0xb45309, tip: 0xd97706, emissive: 0x000000, ei: 0, guard: 0x78350f, len: 0.92, pad: 0x94a3b8 },
        2: { blade: 0x94a3b8, tip: 0xcbd5e1, emissive: 0x000000, ei: 0, guard: 0x475569, len: 1.00, pad: 0x94a3b8 },
        3: { blade: 0xe2e8f0, tip: 0xffffff, emissive: 0x38bdf8, ei: 0.25, guard: 0x64748b, len: 1.08, pad: 0xcbd5e1 },
        4: { blade: 0x38bdf8, tip: 0xa5f3fc, emissive: 0x0284c7, ei: 0.72, guard: 0x0f172a, len: 1.15, pad: 0x38bdf8 },
        5: { blade: 0xc084fc, tip: 0xf5d0fe, emissive: 0x9333ea, ei: 0.85, guard: 0xfacc15, len: 1.22, pad: 0xc084fc },
        6: { blade: 0x38bdf8, tip: 0xe0f2fe, emissive: 0x2563eb, ei: 0.95, guard: 0x1e293b, len: 1.28, pad: 0x38bdf8 },
        7: { blade: 0xfef08a, tip: 0xffffff, emissive: 0xf59e0b, ei: 1.05, guard: 0xfacc15, len: 1.35, pad: 0xfacc15 },
      };
      const st = swordTiers[stage.tier] || swordTiers[4];
      swordGroup.scale.set(1, 1, st.len);

      const applyMat = (mesh, hex, emHex, ei) => {
        mesh.material.userData.baseColor = hex;
        mesh.material.userData.baseEmissive = emHex;
        mesh.material.userData.baseEmissiveIntensity = ei;
        mesh.material.color.setHex(hex);
        mesh.material.emissive.setHex(currentTint ?? emHex);
        mesh.material.emissiveIntensity = currentTint != null ? 0.75 : ei;
      };
      applyMat(blade, st.blade, st.emissive, st.ei);
      applyMat(bladeTip, st.tip, st.emissive, Math.min(1.2, st.ei + 0.15));
      applyMat(guard, st.guard, 0x000000, 0);

      shoulderPads.forEach((p) => {
        p.visible = stage.tier >= 3;
        applyMat(p, st.pad, stage.tier >= 4 ? st.emissive : 0x000000, stage.tier >= 4 ? 0.45 : 0);
      });
      capeUnlocked = stage.tier >= 2;
      cape.visible = capeUnlocked;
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
      cape.visible = capeUnlocked && !hidden;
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

// ブロック剣士用のデコイ（防具立て風かかし）
export function buildScarecrowDecoy() {
  const root = new THREE.Group();
  const base = makeBox(0.72, 0.12, 0.72, 0x64748b);
  base.position.y = 0.06;
  const post = makeBox(0.16, 1.05, 0.16, 0x92400e);
  post.position.y = 0.62;
  const arms = makeBox(0.95, 0.16, 0.16, 0x92400e);
  arms.position.y = 1.02;
  const shirt = makeBox(0.52, 0.52, 0.28, 0x0ea5b7);
  shirt.position.y = 0.90;
  const pumpkinHead = makeBox(0.46, 0.46, 0.46, 0xf97316, { emissive: 0xea580c, emissiveIntensity: 0.45 });
  pumpkinHead.position.y = 1.42;
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.82, 0.055, 8, 24),
    getMaterial(0xfacc15, { opacity: 0.8, emissive: 0xfacc15, emissiveIntensity: 1.0 })
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.08;
  root.add(base, post, arms, shirt, pumpkinHead, ring);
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

// ブロック剣士用の透明化デコイ（ホログラム残像）
export function buildHeroHusk() {
  const g = new THREE.Group();
  const torso = makeBox(0.58, 0.68, 0.30, 0xc4b5fd, { opacity: 0.52, emissive: 0x7c3aed, emissiveIntensity: 0.75 });
  torso.position.y = 0.92;
  const head = makeBox(0.50, 0.50, 0.50, 0xddd6fe, { opacity: 0.55, emissive: 0x8b5cf6, emissiveIntensity: 0.8 });
  head.position.y = 1.54;
  const legs = makeBox(0.52, 0.56, 0.26, 0xa78bfa, { opacity: 0.48, emissive: 0x6d28d9, emissiveIntensity: 0.65 });
  legs.position.y = 0.30;
  const sword = makeBox(0.12, 0.08, 0.95, 0x38bdf8, { opacity: 0.68, emissive: 0x38bdf8, emissiveIntensity: 1.0 });
  sword.position.set(0.42, 0.86, -0.58);
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.85, 0.06, 8, 24),
    getMaterial(0xa855f7, { opacity: 0.8, emissive: 0x9333ea, emissiveIntensity: 1.0 })
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.08;
  g.add(torso, head, legs, sword, ring);
  return g;
}

// ============================================================
// 餌・天敵・中ボス・ボス・最終ボスのボクセルモデル（全36種）
// ============================================================
function buildRaptorBase(addPart, body, animParts, opts) {
  const {
    scale = 1.0,
    bodyHex = 0x78350f,
    bellyHex = 0xd6d3d1,
    wingHex = 0x92400e,
    wingTipHex = 0xf59e0b,
    crestHex = 0xfacc15,
    eyeHex = 0xfef08a,
    hasCrown = false,
    forkedTail = false,
  } = opts;
  const g = new THREE.Group();
  g.scale.setScalar(scale);
  body.add(g);

  addPart(1.5, 1.35, 1.9, bodyHex, 0, 1.36, 0, g);
  addPart(1.22, 0.85, 0.62, bellyHex, 0, 1.24, -0.78, g);
  addPart(1.0, 0.92, 1.05, bodyHex, 0, 2.22, -0.82, g);
  // 鋭いかぎ状のくちばし
  addPart(0.42, 0.34, 0.82, 0xf59e0b, 0, 2.12, -1.62, g, { emissive: 0xb45309, emissiveIntensity: 0.3 });
  addPart(0.30, 0.24, 0.28, 0xd97706, 0, 1.92, -1.94, g);
  for (const s of [-1, 1]) {
    addPart(0.18, 0.22, 0.22, eyeHex, s * 0.48, 2.34, -1.04, g, { emissive: eyeHex });
  }
  addPart(0.28, 0.44, 0.56, crestHex, 0, 2.78, -0.68, g, { emissive: crestHex, emissiveIntensity: 0.55 });

  if (hasCrown) {
    addPart(0.92, 0.28, 0.92, 0xfacc15, 0, 2.82, -0.82, g, { emissive: 0xca8a04 });
    for (const [cx, cz] of [[-0.36, -1.16], [0.36, -1.16], [0, -0.46]]) {
      addPart(0.20, 0.40, 0.20, 0xef4444, cx, 3.12, cz, g, { emissive: 0xdc2626 });
    }
  }

  for (const s of [-1, 1]) {
    const wingPivot = new THREE.Group();
    wingPivot.position.set(s * 0.76, 1.62, 0);
    addPart(2.05, 0.22, 1.28, wingHex, s * 1.02, 0, 0.12, wingPivot);
    addPart(0.95, 0.18, 0.98, wingTipHex, s * 2.28, -0.04, 0.22, wingPivot, { emissive: wingTipHex, emissiveIntensity: 0.4 });
    g.add(wingPivot);
    animParts.push(wingPivot);
  }

  if (forkedTail) {
    // トンビ特有の三味線バチ状の尾羽
    for (const s of [-1, 1]) {
      const tip = addPart(0.56, 0.16, 1.35, bodyHex, s * 0.42, 1.05, 1.48, g);
      tip.rotation.set(0.24, s * 0.22, 0);
    }
    addPart(0.52, 0.16, 0.85, wingTipHex, 0, 1.08, 1.18, g);
  } else {
    const tailFan = addPart(1.18, 0.18, 1.08, bodyHex, 0, 1.04, 1.28, g);
    tailFan.rotation.x = 0.28;
  }

  for (const s of [-1, 1]) {
    addPart(0.22, 0.72, 0.22, 0xf59e0b, s * 0.40, 0.36, 0.05, g);
    addPart(0.36, 0.14, 0.48, 0xfbbf24, s * 0.40, 0.07, -0.10, g);
  }
}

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
    case 'bambooBeetle': {
      addPart(0.46, 0.28, 0.62, 0x10b981, 0, 0.22, 0.02, body, { emissive: 0x047857, emissiveIntensity: 0.35 });
      addPart(0.30, 0.20, 0.26, 0x34d399, 0, 0.20, -0.36);
      addPart(0.16, 0.10, 0.16, 0xfef08a, 0, 0.32, -0.44);
      break;
    }
    case 'riverShrimp': {
      for (let i = 0; i < 4; i++) {
        addPart(0.30 - i * 0.04, 0.20 - i * 0.02, 0.22, i % 2 === 0 ? 0x38bdf8 : 0x0ea5e9, 0, 0.22, -0.24 + i * 0.20, body, { emissive: 0x0284c7, emissiveIntensity: 0.3 });
      }
      for (const s of [-1, 1]) {
        addPart(0.05, 0.05, 0.30, 0xe0f2fe, s * 0.10, 0.26, -0.46);
      }
      break;
    }
    case 'thunderCicada': {
      addPart(0.42, 0.30, 0.68, 0xeab308, 0, 0.32, 0, body, { emissive: 0xa16207, emissiveIntensity: 0.45 });
      for (const s of [-1, 1]) {
        const w = addPart(0.44, 0.06, 0.56, 0xfef08a, s * 0.28, 0.42, 0.08, body, { opacity: 0.72, emissive: 0xfacc15, emissiveIntensity: 0.6 });
        w.rotation.z = s * -0.22;
        animParts.push(w);
      }
      break;
    }
    case 'rainbowBeetle': {
      addPart(0.58, 0.34, 0.76, 0x34d399, 0, 0.28, 0.04, body, { emissive: 0x059669, emissiveIntensity: 0.85 });
      addPart(0.50, 0.12, 0.66, 0xf472b6, 0, 0.46, 0.04, body, { emissive: 0xdb2777, emissiveIntensity: 0.85 });
      addPart(0.36, 0.24, 0.30, 0x38bdf8, 0, 0.24, -0.44, body, { emissive: 0x0284c7, emissiveIntensity: 0.85 });
      break;
    }
    case 'bambooMantis':
    case 'giantMantis': {
      const isGiant = kind === 'giantMantis';
      const g = new THREE.Group();
      g.scale.setScalar(isGiant ? 1.55 : 1.0);
      body.add(g);
      const cA = isGiant ? 0x047857 : 0x16a34a;
      const cB = isGiant ? 0x10b981 : 0x4ade80;
      addPart(0.46, 0.36, 1.15, cA, 0, 0.42, 0.18, g);
      addPart(0.28, 0.75, 0.30, cB, 0, 0.82, -0.34, g);
      addPart(0.50, 0.34, 0.38, cB, 0, 1.24, -0.46, g);
      for (const s of [-1, 1]) {
        addPart(0.14, 0.14, 0.12, 0xfacc15, s * 0.24, 1.30, -0.62, g, { emissive: 0xca8a04 });
        const scythe = addPart(0.16, 0.16, 0.92, 0xfef08a, s * 0.40, 0.78, -0.78, g, { emissive: isGiant ? 0x10b981 : 0x000000, emissiveIntensity: 0.45 });
        scythe.rotation.x = 0.42;
        animParts.push(scythe);
        for (const z of [0.0, 0.45]) {
          animParts.push(addPart(0.52, 0.08, 0.08, cA, s * 0.38, 0.18, z, g));
        }
      }
      if (isGiant) {
        armorMesh = new THREE.Mesh(
          new THREE.BoxGeometry(1.5, 1.1, 1.1),
          getMaterial(0x10b981, { opacity: 0.36, emissive: 0x059669, emissiveIntensity: 0.7, unique: true })
        );
        armorMesh.position.set(0, 0.78, -0.68);
        root.add(armorMesh);
      }
      break;
    }
    case 'hornetScout':
    case 'bossHornetQueen': {
      const isQ = kind === 'bossHornetQueen';
      const g = new THREE.Group();
      g.scale.setScalar(isQ ? 1.55 : 0.95);
      body.add(g);
      addPart(0.58, 0.50, 0.62, 0x18181b, 0, 0.96, -0.45, g);
      addPart(0.76, 0.62, 1.05, 0xfacc15, 0, 0.92, 0.38, g, { emissive: 0xb45309, emissiveIntensity: 0.3 });
      addPart(0.80, 0.18, 0.22, 0x18181b, 0, 0.98, 0.18, g);
      addPart(0.80, 0.18, 0.22, 0x18181b, 0, 0.98, 0.58, g);
      addPart(0.20, 0.20, 0.58, 0xef4444, 0, 0.80, 1.08, g, { emissive: 0xb91c1c, emissiveIntensity: 0.55 });
      for (const s of [-1, 1]) {
        addPart(0.14, 0.16, 0.12, 0xef4444, s * 0.26, 1.06, -0.74, g, { emissive: 0xef4444 });
        const wing = addPart(1.15, 0.08, 0.58, 0xfef3c7, s * 0.68, 1.32, 0.02, g, { opacity: 0.72, emissive: 0xfde047, emissiveIntensity: 0.5 });
        animParts.push(wing);
      }
      if (isQ) {
        addPart(0.62, 0.26, 0.62, 0xfacc15, 0, 1.42, -0.45, g, { emissive: 0xca8a04 });
        armorMesh = new THREE.Mesh(
          new THREE.TorusGeometry(2.2, 0.20, 8, 24),
          getMaterial(0xf59e0b, { opacity: 0.72, emissive: 0xd97706, emissiveIntensity: 1.0, unique: true })
        );
        armorMesh.rotation.x = Math.PI / 2;
        armorMesh.position.y = 0.92;
        armorMesh.visible = false;
        root.add(armorMesh);
      }
      break;
    }
    case 'riverCrab':
    case 'giantRiverCrab': {
      const isG = kind === 'giantRiverCrab';
      const g = new THREE.Group();
      g.scale.setScalar(isG ? 1.55 : 1.0);
      body.add(g);
      const shell = isG ? 0x0369a1 : 0xea580c;
      const trim = isG ? 0x38bdf8 : 0xfb923c;
      addPart(1.12, 0.52, 0.88, shell, 0, 0.42, 0, g, isG ? { emissive: 0x0284c7, emissiveIntensity: 0.35 } : {});
      addPart(0.84, 0.16, 0.68, trim, 0, 0.70, 0.04, g);
      for (const s of [-1, 1]) {
        addPart(0.14, 0.22, 0.14, 0xfacc15, s * 0.30, 0.72, -0.46, g, { emissive: 0xca8a04 });
        const claw = addPart(0.46, 0.34, 0.66, isG ? 0xf97316 : 0xc2410c, s * 0.76, 0.44, -0.62, g);
        animParts.push(claw);
        for (const z of [-0.18, 0.18]) {
          animParts.push(addPart(0.56, 0.12, 0.12, shell, s * 0.72, 0.22, z, g));
        }
      }
      if (isG) {
        armorMesh = new THREE.Mesh(
          new THREE.TorusGeometry(2.05, 0.20, 8, 24),
          getMaterial(0x38bdf8, { opacity: 0.72, emissive: 0x0284c7, emissiveIntensity: 1.0, unique: true })
        );
        armorMesh.rotation.x = Math.PI / 2;
        armorMesh.position.y = 0.65;
        armorMesh.visible = false;
        root.add(armorMesh);
      }
      break;
    }
    case 'bossGiantToad': {
      const g = new THREE.Group();
      g.scale.setScalar(1.42);
      body.add(g);
      addPart(1.85, 1.05, 1.75, 0x0f766e, 0, 0.68, 0.12, g);
      addPart(1.45, 0.42, 1.45, 0x99f6e4, 0, 0.24, -0.10, g);
      addPart(1.38, 0.62, 1.02, 0x115e59, 0, 1.15, -0.58, g);
      addPart(0.75, 0.28, 0.75, 0xfacc15, 0, 1.62, -0.56, g, { emissive: 0xca8a04 });
      for (const s of [-1, 1]) {
        addPart(0.32, 0.30, 0.32, 0xfacc15, s * 0.56, 1.50, -0.82, g, { emissive: 0xeab308 });
        addPart(0.14, 0.18, 0.14, 0x09090b, s * 0.56, 1.50, -0.98, g);
        const leg = addPart(0.58, 0.42, 0.85, 0x134e4a, s * 1.02, 0.32, 0.45, g);
        animParts.push(leg);
      }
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
    case 'bossBlueSnake':
    case 'viperScout':
    case 'viperCaptain':
    case 'bossGoldenSnake': {
      const isBlue = kind === 'bossBlueSnake';
      const isGolden = kind === 'bossGoldenSnake';
      const isViperCap = kind === 'viperCaptain';
      const isViper = kind === 'viperScout';
      const g = new THREE.Group();
      g.scale.setScalar(isGolden ? 1.56 : (isBlue ? 1.42 : (isViperCap ? 1.32 : 1.0)));
      body.add(g);
      const headCol = isGolden ? 0xfacc15 : (isBlue ? 0x0d9488 : (isViperCap ? 0x92400e : (isViper ? 0x78350f : 0x6b705c)));
      const bodyA = isGolden ? 0xeab308 : (isBlue ? 0x0f766e : (isViperCap || isViper ? 0x57534e : 0x525b44));
      const bodyB = isGolden ? 0xd97706 : (isBlue ? 0x115e59 : (isViperCap || isViper ? 0x3f3f46 : 0x3d4433));
      const stripeCol = isGolden ? 0x38bdf8 : (isBlue ? 0x5eead4 : (isViperCap ? 0xfacc15 : (isViper ? 0xef4444 : 0x1e293b)));
      addPart(0.72, 0.44, 0.82, headCol, 0, 0.44, -0.75, g, isGolden ? { emissive: 0xb45309, emissiveIntensity: 0.4 } : {});
      for (const s of [-1, 1]) {
        addPart(0.12, 0.16, 0.14, isGolden ? 0x38bdf8 : 0xfacc15, s * 0.34, 0.52, -0.92, g, { emissive: isGolden ? 0x0284c7 : 0xca8a04 });
      }
      addPart(0.12, 0.04, 0.38, 0xef4444, 0, 0.34, -1.28, g, { emissive: 0xb91c1c });
      for (let i = 0; i < 6; i++) {
        const pivot = new THREE.Group();
        pivot.position.set(0, 0.34, -0.15 + i * 0.52);
        const w = Math.max(0.24, 0.64 - i * 0.07);
        addPart(w, w * 0.72, 0.56, i % 2 === 0 ? bodyA : bodyB, 0, 0, 0, pivot, isGolden ? { emissive: 0x92400e, emissiveIntensity: 0.3 } : {});
        addPart(w * 0.32, 0.08, 0.52, stripeCol, 0, w * 0.38, 0, pivot);
        g.add(pivot);
        animParts.push(pivot);
      }
      if (isBlue || isGolden || isViperCap) {
        moundMesh = new THREE.Mesh(
          new THREE.CylinderGeometry(1.1, 1.8, 0.55, 16),
          getMaterial(isGolden ? 0xca8a04 : 0xb45309, { opacity: 0.88, emissive: isGolden ? 0x854d0e : 0x7c2d12, emissiveIntensity: 0.35, unique: true })
        );
        moundMesh.position.y = 0.25;
        moundMesh.visible = false;
        root.add(moundMesh);
      }
      if (isGolden) {
        darkBarrierMesh = new THREE.Mesh(
          new THREE.SphereGeometry(2.8, 18, 14),
          getMaterial(0xfacc15, { opacity: 0.36, emissive: 0xeab308, emissiveIntensity: 1.2, unique: true, doubleSide: true })
        );
        darkBarrierMesh.position.y = 1.4;
        darkBarrierMesh.visible = false;
        root.add(darkBarrierMesh);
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
    case 'falconGuard':
      buildRaptorBase(addPart, body, animParts, { scale: 0.62, bodyHex: 0x334155, bellyHex: 0xe2e8f0, wingHex: 0x475569, wingTipHex: 0x38bdf8, crestHex: 0x0ea5e9, eyeHex: 0xfacc15 });
      break;
    case 'falconTwin':
      buildRaptorBase(addPart, body, animParts, { scale: 0.84, bodyHex: 0x1e293b, bellyHex: 0xf1f5f9, wingHex: 0x0f766e, wingTipHex: 0x38bdf8, crestHex: 0xf97316, eyeHex: 0xfef08a });
      break;
    case 'bossEagleGeneral':
      buildRaptorBase(addPart, body, animParts, { scale: 1.12, bodyHex: 0x451a03, bellyHex: 0xfef3c7, wingHex: 0x78350f, wingTipHex: 0xf59e0b, crestHex: 0xfacc15, eyeHex: 0xfef08a, hasCrown: true });
      break;
    case 'bossKiteKing':
      buildRaptorBase(addPart, body, animParts, {
        scale: 1.32,
        bodyHex: 0x7c2d12,
        bellyHex: 0xfde68a,
        wingHex: 0x991b1b,
        wingTipHex: 0xfacc15,
        crestHex: 0xef4444,
        eyeHex: 0xfef08a,
        hasCrown: true,
        forkedTail: true,
      });
      armorMesh = new THREE.Mesh(
        new THREE.TorusGeometry(2.6, 0.22, 8, 28),
        getMaterial(0xf59e0b, { opacity: 0.72, emissive: 0xd97706, emissiveIntensity: 1.1, unique: true })
      );
      armorMesh.rotation.x = Math.PI / 2;
      armorMesh.position.y = 1.4;
      armorMesh.visible = false;
      root.add(armorMesh);
      darkBarrierMesh = new THREE.Mesh(
        new THREE.SphereGeometry(3.5, 20, 14),
        getMaterial(0xf97316, { opacity: 0.36, emissive: 0xdc2626, emissiveIntensity: 1.25, unique: true, doubleSide: true })
      );
      darkBarrierMesh.position.y = 2.0;
      darkBarrierMesh.visible = false;
      root.add(darkBarrierMesh);
      break;
    case 'beachHopper': {
      addPart(0.30, 0.26, 0.52, 0xfda4af, 0, 0.28, 0);
      addPart(0.22, 0.20, 0.22, 0xfb7185, 0, 0.34, -0.34);
      for (const s of [-1, 1]) {
        addPart(0.08, 0.08, 0.08, 0x1c1917, s * 0.09, 0.44, -0.42);
        const leg = addPart(0.34, 0.07, 0.07, 0xe11d48, s * 0.26, 0.14, 0.14);
        leg.rotation.z = s * -0.5;
        animParts.push(leg);
        addPart(0.05, 0.05, 0.30, 0xfb7185, s * 0.10, 0.52, -0.5);
      }
      break;
    }
    case 'sandCrab': {
      addPart(0.95, 0.42, 0.72, 0xf59e0b, 0, 0.42, 0);
      addPart(0.7, 0.2, 0.5, 0xfbbf24, 0, 0.68, 0);
      for (const s of [-1, 1]) {
        addPart(0.10, 0.34, 0.10, 0x92400e, s * 0.22, 0.82, -0.3);
        addPart(0.14, 0.14, 0.14, 0x1c1917, s * 0.22, 1.02, -0.3);
        const claw = addPart(0.42, 0.34, 0.5, 0xea580c, s * 0.68, 0.42, -0.42);
        animParts.push(claw);
        for (const z of [-0.18, 0.05, 0.28]) {
          const leg = addPart(0.5, 0.07, 0.07, 0xb45309, s * 0.66, 0.2, z);
          leg.rotation.z = s * -0.4;
          animParts.push(leg);
        }
      }
      break;
    }
    case 'seaUrchin': {
      addPart(0.78, 0.62, 0.78, 0x1e1b4b, 0, 0.42, 0);
      for (let i = 0; i < 10; i++) {
        const a = (i * Math.PI * 2) / 10;
        const spike = addPart(0.09, 0.72, 0.09, 0x312e81, Math.cos(a) * 0.42, 0.62, Math.sin(a) * 0.42);
        spike.rotation.z = Math.cos(a) * -0.65;
        spike.rotation.x = Math.sin(a) * 0.65;
        animParts.push(spike);
      }
      addPart(0.12, 0.12, 0.12, 0xf43f5e, -0.16, 0.55, -0.4, body, { emissive: 0xe11d48, emissiveIntensity: 0.9 });
      addPart(0.12, 0.12, 0.12, 0xf43f5e, 0.16, 0.55, -0.4, body, { emissive: 0xe11d48, emissiveIntensity: 0.9 });
      break;
    }
    case 'starfishHunter': {
      addPart(0.55, 0.34, 0.55, 0xf97316, 0, 0.4, 0);
      for (let i = 0; i < 5; i++) {
        const a = (i * Math.PI * 2) / 5 - Math.PI / 2;
        const arm = addPart(0.34, 0.26, 0.85, 0xfb923c, Math.cos(a) * 0.55, 0.36, Math.sin(a) * 0.55);
        arm.rotation.y = -a + Math.PI / 2;
        animParts.push(arm);
        addPart(0.16, 0.12, 0.16, 0xffedd5, Math.cos(a) * 0.92, 0.42, Math.sin(a) * 0.92);
      }
      addPart(0.11, 0.11, 0.11, 0x1c1917, -0.14, 0.62, -0.2);
      addPart(0.11, 0.11, 0.11, 0x1c1917, 0.14, 0.62, -0.2);
      break;
    }
    case 'hermitCrab': {
      addPart(0.85, 0.8, 0.95, 0xfda4af, 0, 0.72, 0.28);
      addPart(0.6, 0.55, 0.6, 0xfb7185, 0, 0.98, 0.42);
      addPart(0.38, 0.36, 0.38, 0xe11d48, 0, 1.22, 0.5, body, { emissive: 0xbe123c, emissiveIntensity: 0.35 });
      addPart(0.55, 0.4, 0.55, 0xea580c, 0, 0.42, -0.42);
      for (const s of [-1, 1]) {
        addPart(0.09, 0.36, 0.09, 0x9a3412, s * 0.16, 0.82, -0.58);
        addPart(0.14, 0.14, 0.14, 0x1c1917, s * 0.16, 1.04, -0.58);
        const claw = addPart(0.4, 0.36, 0.44, s < 0 ? 0xc2410c : 0xf97316, s * 0.52, 0.4, -0.6);
        animParts.push(claw);
        for (const z of [-0.25, 0.05]) {
          const leg = addPart(0.44, 0.07, 0.07, 0x9a3412, s * 0.55, 0.18, z);
          leg.rotation.z = s * -0.4;
          animParts.push(leg);
        }
      }
      break;
    }
    case 'glowBug': {
      addPart(0.34, 0.26, 0.46, 0x365314, 0, 0.26, 0);
      addPart(0.26, 0.24, 0.28, 0xbef264, 0, 0.26, 0.34, body, { emissive: 0xa3e635, emissiveIntensity: 1.3 });
      addPart(0.22, 0.2, 0.2, 0x1a2e05, 0, 0.28, -0.32);
      break;
    }
    case 'nightMoth': {
      addPart(0.36, 0.34, 0.80, 0x4c1d95, 0, 0.42, 0, body, { emissive: 0x6d28d9, emissiveIntensity: 0.35 });
      addPart(0.2, 0.2, 0.2, 0xfde68a, 0, 0.5, -0.5, body, { emissive: 0xfacc15, emissiveIntensity: 0.9 });
      for (const s of [-1, 1]) {
        const w = addPart(0.80, 0.06, 0.74, 0xc4b5fd, s * 0.5, 0.52, 0.04, body, { opacity: 0.8, emissive: 0x8b5cf6, emissiveIntensity: 0.5 });
        w.rotation.z = s * -0.2;
        animParts.push(w);
        addPart(0.22, 0.07, 0.22, 0xfde68a, s * 0.62, 0.55, 0.0, body, { emissive: 0xfacc15, emissiveIntensity: 0.8 });
      }
      break;
    }
    case 'swampToad': {
      addPart(1.0, 0.62, 1.15, 0x4d7c0f, 0, 0.45, 0);
      addPart(0.86, 0.42, 0.56, 0x65a30d, 0, 0.62, -0.56);
      for (const s of [-1, 1]) {
        addPart(0.22, 0.22, 0.22, 0xfacc15, s * 0.32, 0.92, -0.62, body, { emissive: 0xca8a04, emissiveIntensity: 0.5 });
        addPart(0.30, 0.30, 0.60, 0x3f6212, s * 0.54, 0.22, 0.46);
        addPart(0.16, 0.16, 0.16, 0xc084fc, s * 0.28, 0.86, 0.1, body, { emissive: 0x7c3aed, emissiveIntensity: 0.9 });
      }
      break;
    }
    case 'nightSpider': {
      addPart(0.80, 0.55, 1.00, 0x1e1b4b, 0, 0.55, 0.28, body, { emissive: 0x312e81, emissiveIntensity: 0.3 });
      addPart(0.54, 0.42, 0.52, 0x312e81, 0, 0.52, -0.48);
      for (const s of [-1, 1]) {
        addPart(0.12, 0.12, 0.12, 0xf43f5e, s * 0.14, 0.64, -0.76, body, { emissive: 0xe11d48, emissiveIntensity: 1.0 });
        for (const z of [-0.32, -0.08, 0.16, 0.40]) {
          const leg = addPart(0.62, 0.08, 0.08, 0x0f0a2e, s * 0.6, 0.40, z);
          leg.rotation.z = s * -0.35;
          animParts.push(leg);
        }
      }
      break;
    }
    case 'lanternMoth':
    case 'bossGreatMoth': {
      const isMain = kind === 'bossGreatMoth';
      const g = new THREE.Group();
      g.scale.setScalar(isMain ? 1.85 : 1.35);
      body.add(g);
      addPart(0.46, 0.42, 0.96, isMain ? 0x3b0764 : 0x4c1d95, 0, 0.52, 0, g, { emissive: 0x7c3aed, emissiveIntensity: 0.45 });
      addPart(0.32, 0.28, 0.30, 0xfef08a, 0, 0.62, -0.58, g, { emissive: 0xfacc15, emissiveIntensity: 1.1 });
      for (const s of [-1, 1]) {
        const w = addPart(1.15, 0.08, 0.96, isMain ? 0xe0e7ff : 0xc4b5fd, s * 0.72, 0.62, 0.04, g, { opacity: 0.86, emissive: isMain ? 0x818cf8 : 0x8b5cf6, emissiveIntensity: 0.65 });
        w.rotation.z = s * -0.18;
        animParts.push(w);
        addPart(0.28, 0.09, 0.28, 0xbef264, s * 0.90, 0.66, 0.0, g, { emissive: 0xa3e635, emissiveIntensity: 1.1 });
      }
      if (isMain) {
        darkBarrierMesh = new THREE.Mesh(
          new THREE.SphereGeometry(2.6, 18, 12),
          getMaterial(0x6366f1, { opacity: 0.32, emissive: 0x4338ca, emissiveIntensity: 1.1, unique: true, doubleSide: true })
        );
        darkBarrierMesh.position.y = 1.4;
        darkBarrierMesh.visible = false;
        root.add(darkBarrierMesh);
      }
      break;
    }
    case 'sporeToad':
    case 'bossVenomToad': {
      const isMain = kind === 'bossVenomToad';
      const g = new THREE.Group();
      g.scale.setScalar(isMain ? 1.75 : 1.32);
      body.add(g);
      addPart(1.12, 0.72, 1.24, isMain ? 0x3f6212 : 0x4d7c0f, 0, 0.50, 0, g);
      addPart(0.94, 0.48, 0.62, 0x65a30d, 0, 0.68, -0.58, g);
      for (const s of [-1, 1]) {
        addPart(0.26, 0.26, 0.26, 0xfde047, s * 0.34, 1.02, -0.64, g, { emissive: 0xeab308, emissiveIntensity: 0.8 });
        addPart(0.36, 0.34, 0.66, 0x365314, s * 0.60, 0.24, 0.48, g);
        addPart(0.24, 0.24, 0.24, 0xc084fc, s * 0.32, 0.96, 0.14, g, { emissive: 0x9333ea, emissiveIntensity: 1.15 });
      }
      if (isMain) {
        addPart(0.56, 0.26, 0.56, 0xa855f7, 0, 1.04, 0.18, g, { emissive: 0x7e22ce, emissiveIntensity: 1.0 });
      }
      armorMesh = new THREE.Mesh(
        new THREE.SphereGeometry(isMain ? 2.4 : 1.8, 16, 12),
        getMaterial(0xa855f7, { opacity: 0.36, emissive: 0x7c3aed, emissiveIntensity: 0.95, unique: true, doubleSide: true })
      );
      armorMesh.position.y = 1.1;
      armorMesh.visible = false;
      root.add(armorMesh);
      break;
    }
    case 'elderSpider':
    case 'bossMoonSpider': {
      const isMain = kind === 'bossMoonSpider';
      const g = new THREE.Group();
      g.scale.setScalar(isMain ? 1.72 : 1.32);
      body.add(g);
      addPart(0.95, 0.65, 1.15, isMain ? 0x1e1b4b : 0x312e81, 0, 0.60, 0.30, g, { emissive: 0x4338ca, emissiveIntensity: 0.45 });
      addPart(0.62, 0.48, 0.60, 0x312e81, 0, 0.56, -0.52, g);
      addPart(0.38, 0.14, 0.38, 0xe0e7ff, 0, 0.96, 0.32, g, { emissive: 0xa5b4fc, emissiveIntensity: 1.1 });
      for (const s of [-1, 1]) {
        addPart(0.16, 0.16, 0.16, 0xfef08a, s * 0.16, 0.70, -0.84, g, { emissive: 0xfacc15, emissiveIntensity: 1.1 });
        for (const z of [-0.36, -0.10, 0.16, 0.42]) {
          const leg = addPart(0.76, 0.10, 0.10, 0x0f172a, s * 0.72, 0.42, z, g);
          leg.rotation.z = s * -0.35;
          animParts.push(leg);
        }
      }
      if (isMain) {
        darkBarrierMesh = new THREE.Mesh(
          new THREE.SphereGeometry(2.7, 18, 12),
          getMaterial(0x818cf8, { opacity: 0.34, emissive: 0x4f46e5, emissiveIntensity: 1.15, unique: true, doubleSide: true })
        );
        darkBarrierMesh.position.y = 1.4;
        darkBarrierMesh.visible = false;
        root.add(darkBarrierMesh);
      }
      break;
    }
    case 'duskOwl':
    case 'bossShadowOwl': {
      const isMain = kind === 'bossShadowOwl';
      const g = new THREE.Group();
      g.scale.setScalar(isMain ? 1.85 : 1.38);
      body.add(g);
      addPart(0.86, 0.92, 0.88, isMain ? 0x1e1b4b : 0x334155, 0, 0.76, 0, g, { emissive: isMain ? 0x312e81 : 0x1e293b, emissiveIntensity: 0.45 });
      addPart(0.76, 0.62, 0.68, isMain ? 0x312e81 : 0x475569, 0, 1.36, -0.12, g);
      addPart(0.20, 0.18, 0.30, 0xfacc15, 0, 1.24, -0.52, g, { emissive: 0xca8a04, emissiveIntensity: 0.5 });
      for (const s of [-1, 1]) {
        // ミミズク風の羽角＆光る目
        addPart(0.14, 0.32, 0.14, 0xc7d2fe, s * 0.32, 1.78, -0.10, g, { emissive: 0x818cf8, emissiveIntensity: 0.7 });
        addPart(0.20, 0.20, 0.12, 0xfef08a, s * 0.20, 1.40, -0.46, g, { emissive: 0xfacc15, emissiveIntensity: 1.3 });
        const wing = addPart(1.15, 0.14, 0.82, isMain ? 0x4338ca : 0x475569, s * 0.92, 0.92, 0.06, g, { emissive: 0x3730a3, emissiveIntensity: 0.4 });
        animParts.push(wing);
      }
      if (isMain) {
        darkBarrierMesh = new THREE.Mesh(
          new THREE.SphereGeometry(2.8, 18, 12),
          getMaterial(0x6366f1, { opacity: 0.34, emissive: 0x4338ca, emissiveIntensity: 1.2, unique: true, doubleSide: true })
        );
        darkBarrierMesh.position.y = 1.6;
        darkBarrierMesh.visible = false;
        root.add(darkBarrierMesh);
      }
      break;
    }
    case 'giantSandCrab': {
      const g = new THREE.Group();
      g.scale.setScalar(1.8);
      body.add(g);
      addPart(1.05, 0.46, 0.8, 0xd97706, 0, 0.44, 0, g);
      addPart(0.8, 0.22, 0.56, 0xf59e0b, 0, 0.72, 0, g, { emissive: 0x92400e, emissiveIntensity: 0.35 });
      for (const sd of [-1, 1]) {
        addPart(0.11, 0.38, 0.11, 0x92400e, sd * 0.24, 0.88, -0.32, g);
        addPart(0.16, 0.16, 0.16, 0xef4444, sd * 0.24, 1.1, -0.32, g, { emissive: 0xdc2626, emissiveIntensity: 0.9 });
        const claw = addPart(0.52, 0.42, 0.58, 0xea580c, sd * 0.76, 0.44, -0.46, g);
        animParts.push(claw);
        addPart(0.3, 0.18, 0.34, 0xfef3c7, sd * 0.76, 0.68, -0.62, g);
        for (const z of [-0.2, 0.05, 0.3]) {
          const leg = addPart(0.58, 0.08, 0.08, 0xb45309, sd * 0.74, 0.2, z, g);
          leg.rotation.z = sd * -0.4;
          animParts.push(leg);
        }
      }
      armorMesh = new THREE.Mesh(
        new THREE.SphereGeometry(1.95, 16, 12),
        getMaterial(0xf59e0b, { opacity: 0.34, emissive: 0xd97706, emissiveIntensity: 0.95, unique: true, doubleSide: true })
      );
      armorMesh.position.y = 1.0;
      armorMesh.visible = false;
      root.add(armorMesh);
      break;
    }
    case 'bossHermitFortress': {
      const g = new THREE.Group();
      g.scale.setScalar(2.0);
      body.add(g);
      // 砦のような巨大な貝殻（塔・城壁風）
      addPart(1.0, 0.95, 1.1, 0xfda4af, 0, 0.82, 0.3, g);
      addPart(0.72, 0.66, 0.72, 0xfb7185, 0, 1.14, 0.46, g);
      addPart(0.44, 0.44, 0.44, 0xe11d48, 0, 1.46, 0.56, g, { emissive: 0xbe123c, emissiveIntensity: 0.4 });
      addPart(0.3, 0.62, 0.3, 0xfff1f2, -0.42, 1.55, 0.18, g);
      addPart(0.3, 0.62, 0.3, 0xfff1f2, 0.42, 1.55, 0.18, g);
      addPart(0.62, 0.16, 0.16, 0xf43f5e, 0, 1.9, 0.18, g, { emissive: 0xe11d48, emissiveIntensity: 0.7 });
      addPart(0.6, 0.44, 0.6, 0xea580c, 0, 0.46, -0.46, g);
      for (const sd of [-1, 1]) {
        addPart(0.1, 0.42, 0.1, 0x9a3412, sd * 0.18, 0.92, -0.62, g);
        addPart(0.17, 0.17, 0.17, 0xfde047, sd * 0.18, 1.18, -0.62, g, { emissive: 0xeab308, emissiveIntensity: 1.1 });
        const claw = addPart(0.5, 0.44, 0.52, sd < 0 ? 0xc2410c : 0xf97316, sd * 0.6, 0.44, -0.66, g);
        animParts.push(claw);
        for (const z of [-0.28, 0.04]) {
          const leg = addPart(0.52, 0.08, 0.08, 0x9a3412, sd * 0.62, 0.2, z, g);
          leg.rotation.z = sd * -0.4;
          animParts.push(leg);
        }
      }
      armorMesh = new THREE.Mesh(
        new THREE.SphereGeometry(2.55, 18, 12),
        getMaterial(0xfb7185, { opacity: 0.34, emissive: 0xe11d48, emissiveIntensity: 1.0, unique: true, doubleSide: true })
      );
      armorMesh.position.y = 1.5;
      armorMesh.visible = false;
      root.add(armorMesh);
      break;
    }
    case 'giantMoray': {
      const g = new THREE.Group();
      g.scale.setScalar(1.7);
      body.add(g);
      addPart(0.52, 0.52, 1.5, 0x0f766e, 0, 0.5, 0.25, g, { emissive: 0x115e59, emissiveIntensity: 0.35 });
      addPart(0.46, 0.46, 0.62, 0x14b8a6, 0, 0.56, -0.72, g);
      addPart(0.4, 0.18, 0.5, 0x99f6e4, 0, 0.34, -0.78, g);
      for (const sd of [-1, 1]) {
        addPart(0.13, 0.13, 0.1, 0xfde047, sd * 0.16, 0.72, -0.98, g, { emissive: 0xeab308, emissiveIntensity: 1.2 });
        const fin = addPart(0.4, 0.08, 0.62, 0x2dd4bf, sd * 0.42, 0.5, 0.1, g, { opacity: 0.85, emissive: 0x0d9488, emissiveIntensity: 0.5 });
        animParts.push(fin);
      }
      for (let i = 0; i < 4; i++) {
        addPart(0.54, 0.14, 0.16, 0xf0fdfa, 0, 0.72, -0.3 + i * 0.42, g);
      }
      // 巣穴の盛り土（潜伏中のみ表示）
      moundMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(1.5, 1.9, 0.55, 14),
        getMaterial(0x155e75, { emissive: 0x0e7490, emissiveIntensity: 0.4, unique: true })
      );
      moundMesh.position.y = 0.24;
      moundMesh.visible = false;
      root.add(moundMesh);
      break;
    }
    case 'bossOctopusMonk': {
      const g = new THREE.Group();
      g.scale.setScalar(2.0);
      body.add(g);
      addPart(0.95, 1.05, 0.95, 0xbe123c, 0, 1.05, 0, g, { emissive: 0x881337, emissiveIntensity: 0.4 });
      addPart(0.72, 0.5, 0.72, 0xe11d48, 0, 1.72, 0, g);
      addPart(0.5, 0.2, 0.5, 0xfda4af, 0, 2.02, 0, g, { emissive: 0xfb7185, emissiveIntensity: 0.55 });
      for (const sd of [-1, 1]) {
        addPart(0.18, 0.18, 0.1, 0xfef08a, sd * 0.24, 1.3, -0.48, g, { emissive: 0xfacc15, emissiveIntensity: 1.2 });
        addPart(0.34, 0.12, 0.12, 0x881337, sd * 0.24, 1.56, -0.48, g);
      }
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI * 2) / 8;
        const tent = addPart(0.3, 0.34, 1.05, i % 2 ? 0xe11d48 : 0xfb7185, Math.cos(a) * 0.78, 0.34, Math.sin(a) * 0.78, g);
        tent.rotation.y = -a + Math.PI / 2;
        animParts.push(tent);
        addPart(0.18, 0.14, 0.18, 0xfff1f2, Math.cos(a) * 1.28, 0.3, Math.sin(a) * 1.28, g);
      }
      darkBarrierMesh = new THREE.Mesh(
        new THREE.SphereGeometry(2.7, 18, 12),
        getMaterial(0x312e81, { opacity: 0.4, emissive: 0x1e1b4b, emissiveIntensity: 1.1, unique: true, doubleSide: true })
      );
      darkBarrierMesh.position.y = 1.7;
      darkBarrierMesh.visible = false;
      root.add(darkBarrierMesh);
      break;
    }
    case 'glowJelly': {
      const g = new THREE.Group();
      g.scale.setScalar(1.45);
      body.add(g);
      addPart(0.95, 0.55, 0.95, 0x67e8f9, 0, 1.05, 0, g, { opacity: 0.82, emissive: 0x0891b2, emissiveIntensity: 1.1 });
      addPart(0.7, 0.4, 0.7, 0xa5f3fc, 0, 1.38, 0, g, { opacity: 0.9, emissive: 0x22d3ee, emissiveIntensity: 1.25 });
      addPart(0.34, 0.3, 0.34, 0xf0abfc, 0, 1.62, 0, g, { emissive: 0xd946ef, emissiveIntensity: 1.2 });
      for (const sd of [-1, 1]) {
        addPart(0.15, 0.15, 0.1, 0x164e63, sd * 0.22, 1.08, -0.48, g, { emissive: 0x0e7490, emissiveIntensity: 0.8 });
      }
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI * 2) / 6;
        const tent = addPart(0.13, 0.85, 0.13, i % 2 ? 0x22d3ee : 0xf0abfc, Math.cos(a) * 0.38, 0.42, Math.sin(a) * 0.38, g, { opacity: 0.85, emissive: i % 2 ? 0x0891b2 : 0xc026d3, emissiveIntensity: 0.9 });
        animParts.push(tent);
      }
      darkBarrierMesh = new THREE.Mesh(
        new THREE.SphereGeometry(1.95, 16, 12),
        getMaterial(0x22d3ee, { opacity: 0.32, emissive: 0x0891b2, emissiveIntensity: 1.1, unique: true, doubleSide: true })
      );
      darkBarrierMesh.position.y = 1.15;
      darkBarrierMesh.visible = false;
      root.add(darkBarrierMesh);
      break;
    }
    case 'bossSpinyLobster': {
      const g = new THREE.Group();
      g.scale.setScalar(2.05);
      body.add(g);
      addPart(0.72, 0.62, 0.85, 0xb91c1c, 0, 0.62, -0.28, g, { emissive: 0x7f1d1d, emissiveIntensity: 0.35 });
      addPart(0.62, 0.54, 0.6, 0xdc2626, 0, 0.6, 0.38, g);
      addPart(0.52, 0.46, 0.55, 0xf97316, 0, 0.56, 0.92, g);
      addPart(0.66, 0.18, 0.5, 0xfef3c7, 0, 0.5, 1.38, g, { emissive: 0xfde68a, emissiveIntensity: 0.7 });
      for (const z of [-0.45, -0.05, 0.38, 0.8]) {
        addPart(0.2, 0.16, 0.2, 0xfdf4ff, 0, 0.98, z, g, { emissive: 0xf5d0fe, emissiveIntensity: 0.9 });
      }
      for (const sd of [-1, 1]) {
        addPart(0.1, 0.34, 0.1, 0x7f1d1d, sd * 0.2, 0.98, -0.62, g);
        addPart(0.16, 0.16, 0.16, 0xfde047, sd * 0.2, 1.2, -0.62, g, { emissive: 0xeab308, emissiveIntensity: 1.1 });
        const ant = addPart(0.08, 0.08, 1.7, 0xfda4af, sd * 0.42, 1.05, -1.25, g, { emissive: 0xbe123c, emissiveIntensity: 0.45 });
        ant.rotation.y = sd * 0.38;
        animParts.push(ant);
        const claw = addPart(0.34, 0.34, 0.72, 0xea580c, sd * 0.62, 0.44, -0.78, g);
        animParts.push(claw);
        for (const z of [-0.3, 0.05, 0.4]) {
          const leg = addPart(0.56, 0.08, 0.08, 0x991b1b, sd * 0.66, 0.2, z, g);
          leg.rotation.z = sd * -0.4;
          animParts.push(leg);
        }
      }
      armorMesh = new THREE.Mesh(
        new THREE.SphereGeometry(2.6, 18, 12),
        getMaterial(0xf5d0fe, { opacity: 0.3, emissive: 0xd946ef, emissiveIntensity: 0.85, unique: true, doubleSide: true })
      );
      armorMesh.position.y = 1.25;
      armorMesh.visible = false;
      root.add(armorMesh);
      break;
    }
    case 'giantSeagull': {
      const g = new THREE.Group();
      g.scale.setScalar(1.7);
      body.add(g);
      addPart(0.78, 0.68, 1.05, 0xf8fafc, 0, 0.72, 0, g);
      addPart(0.6, 0.54, 0.6, 0xffffff, 0, 1.18, -0.42, g);
      addPart(0.2, 0.16, 0.52, 0xfacc15, 0, 1.1, -0.9, g, { emissive: 0xca8a04, emissiveIntensity: 0.45 });
      addPart(0.14, 0.12, 0.16, 0xef4444, 0, 1.02, -1.08, g, { emissive: 0xdc2626, emissiveIntensity: 0.6 });
      addPart(0.5, 0.14, 0.62, 0xcbd5e1, 0, 0.78, 0.72, g);
      for (const sd of [-1, 1]) {
        addPart(0.15, 0.15, 0.1, 0x0f172a, sd * 0.2, 1.28, -0.7, g, { emissive: 0x334155, emissiveIntensity: 0.7 });
        const wing = addPart(1.35, 0.13, 0.78, 0xe2e8f0, sd * 1.02, 0.95, 0.02, g);
        animParts.push(wing);
        addPart(0.42, 0.11, 0.7, 0x334155, sd * 1.78, 0.95, 0.02, g);
        addPart(0.12, 0.4, 0.12, 0xf59e0b, sd * 0.24, 0.2, 0.1, g);
      }
      break;
    }
    case 'bossMantisShrimp': {
      const g = new THREE.Group();
      g.scale.setScalar(2.05);
      body.add(g);
      addPart(0.66, 0.8, 0.7, 0x0d9488, 0, 0.85, 0.05, g, { emissive: 0x115e59, emissiveIntensity: 0.4 });
      addPart(0.58, 0.62, 0.62, 0x14b8a6, 0, 1.5, -0.08, g, { emissive: 0x0f766e, emissiveIntensity: 0.45 });
      addPart(0.6, 0.2, 0.66, 0xf97316, 0, 1.86, -0.08, g, { emissive: 0xea580c, emissiveIntensity: 0.6 });
      addPart(0.54, 0.5, 0.8, 0x2dd4bf, 0, 0.42, 0.62, g);
      addPart(0.62, 0.16, 0.5, 0xfb7185, 0, 0.34, 1.12, g, { emissive: 0xe11d48, emissiveIntensity: 0.55 });
      for (const sd of [-1, 1]) {
        addPart(0.1, 0.36, 0.1, 0x134e4a, sd * 0.24, 1.98, -0.3, g);
        addPart(0.2, 0.2, 0.2, 0x22c55e, sd * 0.24, 2.2, -0.3, g, { emissive: 0x16a34a, emissiveIntensity: 1.1 });
        const fist = addPart(0.52, 0.58, 0.52, 0xf43f5e, sd * 0.68, 1.15, -0.55, g, { emissive: 0xbe123c, emissiveIntensity: 0.55 });
        animParts.push(fist);
        addPart(0.34, 0.3, 0.3, 0xfda4af, sd * 0.68, 1.48, -0.55, g);
        const arm = addPart(0.2, 0.2, 0.62, 0x0f766e, sd * 0.52, 0.95, -0.18, g);
        arm.rotation.x = 0.5;
        for (const z of [-0.15, 0.2]) {
          const leg = addPart(0.52, 0.08, 0.08, 0x115e59, sd * 0.58, 0.18, z, g);
          leg.rotation.z = sd * -0.4;
          animParts.push(leg);
        }
      }
      armorMesh = new THREE.Mesh(
        new THREE.SphereGeometry(2.65, 18, 12),
        getMaterial(0x2dd4bf, { opacity: 0.3, emissive: 0x0d9488, emissiveIntensity: 0.9, unique: true, doubleSide: true })
      );
      armorMesh.position.y = 1.55;
      armorMesh.visible = false;
      root.add(armorMesh);
      break;
    }
    case 'bossRockCrabKing': {
      const g = new THREE.Group();
      g.scale.setScalar(2.45);
      body.add(g);
      // 岩のような甲羅（ひび割れ模様つき）
      addPart(1.35, 0.62, 1.05, 0x57534e, 0, 0.62, 0, g, { emissive: 0x292524, emissiveIntensity: 0.4 });
      addPart(1.1, 0.42, 0.85, 0x78716c, 0, 1.02, 0.05, g);
      addPart(0.72, 0.34, 0.6, 0x44403c, 0, 1.32, 0.12, g, { emissive: 0x1c1917, emissiveIntensity: 0.5 });
      for (const [cx, cz] of [[-0.4, -0.2], [0.35, 0.25], [0.05, -0.45]]) {
        const crack = addPart(0.1, 0.08, 0.62, 0x22d3ee, cx, 1.26, cz, g, { emissive: 0x06b6d4, emissiveIntensity: 1.15 });
        crack.rotation.y = cx * 1.4;
      }
      // 王冠のような岩の突起
      for (const s of [-1, 0, 1]) {
        addPart(0.22, 0.5, 0.22, 0xfacc15, s * 0.34, 1.72, 0.12, g, { emissive: 0xeab308, emissiveIntensity: 0.9 });
      }
      // サンゴの飾り
      for (const s of [-1, 1]) {
        addPart(0.16, 0.5, 0.16, 0xfb7185, s * 0.78, 1.15, 0.42, g, { emissive: 0xe11d48, emissiveIntensity: 0.65 });
        addPart(0.24, 0.24, 0.24, 0xfda4af, s * 0.78, 1.48, 0.42, g, { emissive: 0xfb7185, emissiveIntensity: 0.8 });
      }
      for (const sd of [-1, 1]) {
        addPart(0.12, 0.44, 0.12, 0x292524, sd * 0.3, 1.12, -0.52, g);
        addPart(0.2, 0.2, 0.14, 0x67e8f9, sd * 0.3, 1.4, -0.52, g, { emissive: 0x22d3ee, emissiveIntensity: 1.4 });
        // 巨大な岩ハサミ
        const claw = addPart(0.78, 0.66, 0.85, 0xdc2626, sd * 1.05, 0.58, -0.62, g, { emissive: 0x7f1d1d, emissiveIntensity: 0.45 });
        animParts.push(claw);
        addPart(0.5, 0.3, 0.5, 0xfef3c7, sd * 1.05, 0.98, -0.85, g);
        addPart(0.34, 0.34, 0.6, 0x991b1b, sd * 0.78, 0.5, -0.28, g);
        for (const z of [-0.32, 0.02, 0.36]) {
          const leg = addPart(0.85, 0.11, 0.11, 0x7f1d1d, sd * 1.0, 0.24, z, g);
          leg.rotation.z = sd * -0.42;
          animParts.push(leg);
        }
      }
      armorMesh = new THREE.Mesh(
        new THREE.SphereGeometry(3.45, 18, 12),
        getMaterial(0x78716c, { opacity: 0.34, emissive: 0x57534e, emissiveIntensity: 0.95, unique: true, doubleSide: true })
      );
      armorMesh.position.y = 1.55;
      armorMesh.visible = false;
      root.add(armorMesh);
      darkBarrierMesh = new THREE.Mesh(
        new THREE.SphereGeometry(3.85, 20, 14),
        getMaterial(0x67e8f9, { opacity: 0.3, emissive: 0x0891b2, emissiveIntensity: 1.15, unique: true, doubleSide: true })
      );
      darkBarrierMesh.position.y = 1.65;
      darkBarrierMesh.visible = false;
      root.add(darkBarrierMesh);
      break;
    }
    case 'bossOwlKing': {
      const g = new THREE.Group();
      g.scale.setScalar(2.35);
      body.add(g);
      // 荘厳な夜紺＋銀白の巨体
      addPart(1.05, 1.15, 1.05, 0x0f172a, 0, 0.85, 0, g, { emissive: 0x1e1b4b, emissiveIntensity: 0.55 });
      addPart(0.92, 0.72, 0.86, 0x1e1b4b, 0, 1.58, -0.10, g, { emissive: 0x312e81, emissiveIntensity: 0.5 });
      // 胸の銀月紋様
      addPart(0.56, 0.62, 0.14, 0xe0e7ff, 0, 0.86, -0.52, g, { emissive: 0xa5b4fc, emissiveIntensity: 0.9 });
      // 鋭い黄金のクチバシ
      addPart(0.24, 0.24, 0.36, 0xfacc15, 0, 1.44, -0.60, g, { emissive: 0xd97706, emissiveIntensity: 0.6 });
      // 頭上の三日月王冠
      addPart(0.74, 0.16, 0.18, 0xfef08a, 0, 2.04, -0.12, g, { emissive: 0xfacc15, emissiveIntensity: 1.25 });
      for (const s of [-1, 1]) {
        addPart(0.16, 0.44, 0.16, 0xfef08a, s * 0.36, 2.22, -0.12, g, { emissive: 0xfacc15, emissiveIntensity: 1.3 });
        addPart(0.24, 0.24, 0.12, 0xfef08a, s * 0.24, 1.62, -0.54, g, { emissive: 0xfde047, emissiveIntensity: 1.5 });
        const wing = addPart(1.55, 0.18, 1.05, 0x312e81, s * 1.18, 1.06, 0.06, g, { emissive: 0x6366f1, emissiveIntensity: 0.55 });
        animParts.push(wing);
        addPart(0.32, 0.10, 0.82, 0xe0e7ff, s * 1.72, 1.08, 0.08, g, { emissive: 0xa5b4fc, emissiveIntensity: 0.9 });
      }
      armorMesh = new THREE.Mesh(
        new THREE.SphereGeometry(3.3, 18, 12),
        getMaterial(0xa5b4fc, { opacity: 0.32, emissive: 0x6366f1, emissiveIntensity: 1.0, unique: true, doubleSide: true })
      );
      armorMesh.position.y = 2.0;
      armorMesh.visible = false;
      root.add(armorMesh);
      darkBarrierMesh = new THREE.Mesh(
        new THREE.SphereGeometry(3.7, 20, 14),
        getMaterial(0x818cf8, { opacity: 0.38, emissive: 0x4338ca, emissiveIntensity: 1.3, unique: true, doubleSide: true })
      );
      darkBarrierMesh.position.y = 2.1;
      darkBarrierMesh.visible = false;
      root.add(darkBarrierMesh);
      break;
    }
    default:
      addPart(0.5, 0.5, 0.5, 0x999999, 0, 0.25, 0);
  }

  // ボスオーラ＆舌フックターゲットリング
  let bossAuraMesh = null;
  if (isBoss) {
    const auraRadius = kind === 'bossRockCrabKing' ? 3.4 : (kind === 'bossOwlKing' ? 3.15 : (kind === 'bossKiteKing' ? 2.95 : (kind === 'bossCrowKing' ? 2.75 : 2.15)));
    const auraGeo = new THREE.TorusGeometry(auraRadius, 0.14, 8, 32);
    const auraCol = kind === 'bossRockCrabKing' ? 0x22d3ee : (kind === 'bossOwlKing' ? 0xa5b4fc : (kind === 'bossKiteKing' ? 0xf97316 : 0xc084fc));
    const auraEmit = kind === 'bossRockCrabKing' ? 0x0891b2 : (kind === 'bossOwlKing' ? 0x6366f1 : (kind === 'bossKiteKing' ? 0xea580c : 0xa855f7));
    const auraMat = getMaterial(auraCol, { opacity: 0.72, emissive: auraEmit, emissiveIntensity: 1.2, unique: true });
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
    const yPos = kind === 'bossKiteKing' ? 4.6 : (kind === 'bossCrowKing' ? 4.4 : (isBoss ? 3.35 : 1.50));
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

export function buildSealedBossBarrier(radius = 8.2, colorHex = 0x7c3aed, ringHex = 0xc084fc) {
  const g = new THREE.Group();
  const dome = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, 4.2, 32, 1, true),
    getMaterial(colorHex, { opacity: 0.24, emissive: colorHex, emissiveIntensity: 0.85, doubleSide: true, unique: true })
  );
  dome.position.y = 2.1;
  g.add(dome);
  const topRing = new THREE.Mesh(
    new THREE.TorusGeometry(radius, 0.18, 8, 36),
    getMaterial(ringHex, { opacity: 0.78, emissive: ringHex, emissiveIntensity: 1.1, unique: true })
  );
  topRing.rotation.x = Math.PI / 2;
  topRing.position.y = 4.0;
  g.add(topRing);
  return g;
}

export function buildBambooCluster() {
  const g = new THREE.Group();
  const offsets = [[-0.45, -0.35, 3.9], [0.42, -0.22, 4.5], [-0.15, 0.42, 3.4], [0.35, 0.45, 3.7]];
  for (const [bx, bz, bh] of offsets) {
    const stalk = makeBox(0.28, bh, 0.28, 0x16a34a);
    stalk.position.set(bx, bh * 0.5, bz);
    g.add(stalk);
    for (let y = 0.9; y < bh; y += 0.9) {
      const joint = makeBox(0.34, 0.08, 0.34, 0x15803d);
      joint.position.set(bx, y, bz);
      g.add(joint);
    }
    const leaf = makeBox(0.95, 0.14, 0.45, 0x4ade80, { castShadow: false });
    leaf.position.set(bx + (bx >= 0 ? 0.25 : -0.25), bh - 0.15, bz);
    g.add(leaf);
  }
  return g;
}

export function buildWorldGate(colorHex = 0xfacc15, labelText = '') {
  const g = new THREE.Group();
  const pillarL = makeBox(0.95, 4.1, 0.95, 0x78350f);
  pillarL.position.set(-2.05, 2.05, 0);
  const pillarR = makeBox(0.95, 4.1, 0.95, 0x78350f);
  pillarR.position.set(2.05, 2.05, 0);
  const capL = makeBox(1.2, 0.35, 1.2, colorHex, { emissive: colorHex, emissiveIntensity: 0.9 });
  capL.position.set(-2.05, 4.2, 0);
  const capR = makeBox(1.2, 0.35, 1.2, colorHex, { emissive: colorHex, emissiveIntensity: 0.9 });
  capR.position.set(2.05, 4.2, 0);
  const lintel = makeBox(5.4, 0.78, 1.25, colorHex, { emissive: colorHex, emissiveIntensity: 0.75 });
  lintel.position.set(0, 4.45, 0);
  const veil = makeBox(3.1, 3.6, 0.20, colorHex, { opacity: 0.56, emissive: colorHex, emissiveIntensity: 1.2, doubleSide: true });
  veil.position.set(0, 1.8, 0);
  veil.name = 'worldGateVeil';
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(2.15, 0.12, 8, 32),
    getMaterial(colorHex, { opacity: 0.9, emissive: colorHex, emissiveIntensity: 1.2 })
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.10;
  g.add(pillarL, pillarR, capL, capR, lintel, veil, ring);
  if (labelText) {
    const label = buildLabelSprite(labelText, 'rgba(30,27,75,0.92)', '#fef08a');
    label.position.set(0, 5.65, 0);
    g.add(label);
  }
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

export function buildIronWall(w, h, d) {
  const g = new THREE.Group();
  const block = makeBox(w, h, d, 0x334155);
  block.position.y = h * 0.5;
  g.add(block);
  const rivet = makeBox(w + 0.06, 0.22, d + 0.06, 0x64748b, { castShadow: false });
  rivet.position.y = h - 0.3;
  const crack = makeBox(w * 0.65, 0.20, d + 0.10, 0xfacc15, { emissive: 0xf59e0b, emissiveIntensity: 1.0, castShadow: false });
  crack.position.set(0, h * 0.5, 0);
  crack.rotation.z = -0.32;
  const crack2 = makeBox(Math.min(w * 0.45, 0.8), h * 0.78, d + 0.09, 0x0f172a, { castShadow: false });
  crack2.position.set(0, h * 0.5, 0);
  crack2.rotation.z = 0.24;
  g.add(rivet, crack2, crack);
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

export function buildGrapplePost(tier = 1) {
  const lv = tier === true ? 2 : (tier || 1);
  const g = new THREE.Group();
  const baseColor = lv >= 3 ? 0x312e81 : (lv === 2 ? 0x78350f : 0x57534e);
  const postColor = lv >= 3 ? 0x6366f1 : (lv === 2 ? 0xd97706 : 0x92400e);
  const postOpts = lv >= 3
    ? { emissive: 0x4338ca, emissiveIntensity: 0.45 }
    : (lv === 2 ? { emissive: 0x92400e, emissiveIntensity: 0.35 } : {});
  const ringRadius = lv >= 3 ? 0.54 : (lv === 2 ? 0.52 : 0.42);
  const ringColor = lv >= 3 ? 0xc7d2fe : (lv === 2 ? 0xfacc15 : 0xf472b6);
  const ringEmissive = lv >= 3 ? 0x818cf8 : 0xec4899;
  const ringIntensity = lv >= 3 ? 1.35 : 1.25;

  const base = makeBox(0.95, 0.35, 0.95, baseColor);
  base.position.y = 0.175;
  const post = makeBox(0.45, 1.65, 0.45, postColor, postOpts);
  post.position.y = 1.0;
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(ringRadius, 0.10, 8, 20),
    getMaterial(ringColor, { emissive: ringEmissive, emissiveIntensity: ringIntensity })
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 1.9;
  g.add(base, post, ring);
  if (lv >= 2) {
    const capSize = lv >= 3 ? 0.34 : 0.32;
    const capColor = lv >= 3 ? 0xe0e7ff : 0xfef08a;
    const capEmissive = lv >= 3 ? 0x818cf8 : 0xfacc15;
    const cap = makeBox(capSize, capSize, capSize, capColor, { emissive: capEmissive, emissiveIntensity: lv >= 3 ? 1.2 : 1.1 });
    cap.position.y = 2.25;
    cap.rotation.set(0.6, 0.6, 0);
    g.add(cap);
  }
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

export function buildCursedCrystal() {
  const g = new THREE.Group();
  const base = makeBox(1.25, 0.48, 1.25, 0x1e1b4b);
  base.position.y = 0.24;
  const mat = getMaterial(0x9333ea, { emissive: 0x581c87, emissiveIntensity: 1.1, opacity: 0.92, unique: true });
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.78, 0), mat);
  gem.position.y = 1.35;
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.95, 0.08, 6, 20),
    getMaterial(0xf43f5e, { opacity: 0.85, emissive: 0xe11d48, emissiveIntensity: 1.1 })
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 1.35;
  g.add(base, gem, ring);
  return { root: g, gem, mat };
}

export function buildIcePillar(w = 1.85, d = 1.2) {
  const g = new THREE.Group();
  const m1 = makeBox(w, 2.3, d, 0x7dd3fc, { opacity: 0.76, emissive: 0x0284c7, emissiveIntensity: 0.5 });
  m1.position.y = 1.15;
  const m2 = makeBox(w * 0.62, 1.3, d * 0.78, 0xe0f2fe, { opacity: 0.84, emissive: 0x38bdf8, emissiveIntensity: 0.6 });
  m2.position.set(w * 0.1, 2.05, 0.08);
  g.add(m1, m2);
  return g;
}

export function buildBigIceWall(w = 4.4, d = 1.5) {
  const g = new THREE.Group();
  const main = makeBox(w, 2.9, d, 0x0284c7, { opacity: 0.78, emissive: 0x0369a1, emissiveIntensity: 0.85 });
  main.position.y = 1.45;
  const core = makeBox(w * 0.65, 2.1, d + 0.14, 0x7dd3fc, { opacity: 0.68, emissive: 0x38bdf8, emissiveIntensity: 0.9, castShadow: false });
  core.position.y = 1.45;
  const spireL = makeBox(0.9, 1.4, d * 0.75, 0xe0f2fe, { opacity: 0.88, emissive: 0x38bdf8, emissiveIntensity: 0.7 });
  spireL.position.set(-w * 0.28, 2.9, 0);
  const spireR = makeBox(0.9, 1.2, d * 0.75, 0xe0f2fe, { opacity: 0.88, emissive: 0x38bdf8, emissiveIntensity: 0.7 });
  spireR.position.set(w * 0.28, 2.8, 0);
  g.add(main, core, spireL, spireR);
  return g;
}

export function buildWindZone(w, d, fx = 0, fz = 1) {
  const g = new THREE.Group();
  const pad = makeBox(w, 0.08, d, 0xbae6fd, { opacity: 0.34, emissive: 0x38bdf8, emissiveIntensity: 0.45, castShadow: false });
  pad.position.y = 0.04;
  g.add(pad);
  const ang = Math.atan2(fx, fz);
  const cols = Math.max(1, Math.min(4, Math.floor(w / 4.5)));
  for (let i = 0; i < cols; i++) {
    const ox = -w * 0.35 + (cols === 1 ? w * 0.35 : (i * w * 0.7) / (cols - 1));
    const chevron = makeBox(0.32, 0.10, 1.35, 0xe0f2fe, { opacity: 0.75, emissive: 0x7dd3fc, emissiveIntensity: 0.9, castShadow: false });
    chevron.position.set(ox, 0.14, 0);
    chevron.rotation.y = ang;
    g.add(chevron);
  }
  return g;
}

export function buildRotatingLaser(length = 8.0) {
  const g = new THREE.Group();
  const base = makeBox(1.1, 0.9, 1.1, 0x1e293b);
  base.position.y = 0.45;
  const turret = makeBox(0.7, 0.7, 0.7, 0xf43f5e, { emissive: 0xe11d48, emissiveIntensity: 1.0 });
  turret.position.y = 1.1;
  const pivot = new THREE.Group();
  pivot.position.y = 1.05;
  const beam = makeBox(0.34, 0.34, length, 0xf472b6, { opacity: 0.86, emissive: 0xe11d48, emissiveIntensity: 1.5, castShadow: false });
  beam.position.set(0, 0, length * 0.5);
  pivot.add(beam);
  g.add(base, turret, pivot);
  return { root: g, pivot, beam };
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

  // 視界コーン（-Z方向へ扇形：目の向き・当たり判定と完全一致）
  const coneGeo = new THREE.CircleGeometry(range, 20, Math.PI / 2 - angle / 2, angle);
  const coneMat = getMaterial(0xef4444, { opacity: 0.32, emissive: 0xdc2626, emissiveIntensity: 0.9, doubleSide: true, unique: true });
  const cone = new THREE.Mesh(coneGeo, coneMat);
  cone.rotation.x = -Math.PI / 2;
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

export function buildSkillAltar(colorHex, isLv2 = false) {
  const g = new THREE.Group();
  const ped = makeBox(2.2, 0.5, 2.2, isLv2 ? 0x78350f : 0x334155);
  ped.position.y = 0.25;
  const col = makeBox(1.2, 1.0, 1.2, isLv2 ? 0xb45309 : 0x475569);
  col.position.y = 0.95;
  const orb = new THREE.Mesh(
    new THREE.OctahedronGeometry(isLv2 ? 0.78 : 0.65, 0),
    getMaterial(colorHex, { emissive: colorHex, emissiveIntensity: isLv2 ? 1.5 : 1.3, unique: true })
  );
  orb.position.y = 2.05;
  orb.name = 'altarOrb';
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(1.65, 0.08, 8, 28),
    getMaterial(isLv2 ? 0xfacc15 : colorHex, { opacity: 0.85, emissive: isLv2 ? 0xf59e0b : colorHex, emissiveIntensity: 1.1 })
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.12;
  g.add(ped, col, orb, ring);
  if (isLv2) {
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(1.2, 0.08, 8, 24),
      getMaterial(0xfef08a, { opacity: 0.92, emissive: 0xfacc15, emissiveIntensity: 1.3 })
    );
    halo.rotation.x = Math.PI / 2;
    halo.position.y = 2.05;
    g.add(halo);
  }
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
