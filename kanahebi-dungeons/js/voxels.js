import * as THREE from '../vendor/three.module.js';

const matCache = new Map();
const boxGeoCache = new Map();

export function getMaterial(hex, opts = {}) {
  const { opacity = 1, emissive = 0x000000, emissiveIntensity = 0.65, roughness = 0.78, unique = false } = opts;
  const key = `${hex}_${opacity}_${emissive}_${emissiveIntensity}_${roughness}`;
  if (!unique && matCache.has(key)) return matCache.get(key);

  const mat = new THREE.MeshStandardMaterial({
    color: hex,
    roughness,
    metalness: 0.06,
    emissive,
    emissiveIntensity: emissive ? emissiveIntensity : 0,
    transparent: opacity < 1,
    opacity,
    side: opacity < 1 ? THREE.DoubleSide : THREE.FrontSide,
  });
  if (unique) {
    mat.userData.unique = true;
  } else {
    matCache.set(key, mat);
  }
  return mat;
}

function getBoxGeometry(w, h, l) {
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
        if (m && m.userData?.unique) {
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
// 主人公：ニホンカナヘビ（4段階進化・5節しっぽ・開閉アゴ）
// ============================================================
export function buildKanahebiRig() {
  const root = new THREE.Group();
  const visual = new THREE.Group();
  root.add(visual);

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

  body.add(makeBox(0.56, 0.34, 1.05, 0x8d6e49));
  const belly = makeBox(0.48, 0.12, 0.96, 0xe9dfc3);
  belly.position.set(0, -0.14, 0);
  body.add(belly);

  // 背中の側線（進化で色が変わる）
  const dorsalStripes = [];
  for (const side of [-1, 1]) {
    const stripe = makeBox(0.09, 0.08, 0.94, 0xd4b483, { unique: true });
    stripe.position.set(side * 0.22, 0.15, 0);
    body.add(stripe);
    dorsalStripes.push(stripe);
  }
  const ridge = makeBox(0.12, 0.07, 0.85, 0x6f5436, { unique: true });
  ridge.position.set(0, 0.17, 0);
  body.add(ridge);
  dorsalStripes.push(ridge);

  // 頭（-Zが正面）
  const head = new THREE.Group();
  head.position.set(0, 0.06, -0.68);
  body.add(head);

  const cranium = makeBox(0.48, 0.28, 0.56, 0x9b7b52);
  cranium.position.set(0, 0.06, -0.08);
  head.add(cranium);

  const snout = makeBox(0.36, 0.20, 0.36, 0x8b6c47);
  snout.position.set(0, 0.02, -0.44);
  head.add(snout);

  for (const side of [-1, 1]) {
    const eyeW = makeBox(0.11, 0.12, 0.13, 0xf8fafc);
    eyeW.position.set(side * 0.23, 0.10, -0.22);
    head.add(eyeW);
    const pupil = makeBox(0.05, 0.08, 0.08, 0x111827);
    pupil.position.set(side * 0.27, 0.10, -0.24);
    head.add(pupil);
  }

  // 下アゴ＆赤い舌
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.07, -0.18);
  head.add(jaw);
  const lowerJaw = makeBox(0.34, 0.10, 0.52, 0xe6d7b3);
  lowerJaw.position.set(0, 0, -0.18);
  jaw.add(lowerJaw);
  const tongue = makeBox(0.09, 0.03, 0.20, 0xf43f5e, { castShadow: false });
  tongue.position.set(0, 0.04, -0.46);
  jaw.add(tongue);

  // Lv8 おうごん龍カナヘビ用の金の角
  const crown = new THREE.Group();
  crown.visible = false;
  for (const side of [-1, 1]) {
    const horn = makeBox(0.08, 0.26, 0.08, 0xfacc15, { emissive: 0xca8a04 });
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
    const upper = makeBox(0.26, 0.13, 0.16, 0x7a5e3e);
    upper.position.set(lx > 0 ? 0.08 : -0.08, -0.04, 0);
    const foot = makeBox(0.18, 0.09, 0.24, 0x6b5035);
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
    const seg = makeBox(w, h, l, hex);
    seg.position.set(0, 0, l * 0.5);
    pivot.add(seg);
    parentTail.add(pivot);
    tailSegments.push(pivot);
    parentTail = pivot;
  });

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
    applyEvolution(stage) {
      visual.scale.setScalar(stage.scale);
      const colors = {
        1: [0xd4b483, 0x000000],
        2: [0xa3e635, 0x1a3300],
        3: [0x38bdf8, 0x0c4a6e],
        4: [0xfacc15, 0xa16207],
      }[stage.tier] || [0xfacc15, 0xa16207];

      dorsalStripes.forEach((s) => {
        s.material.color.setHex(colors[0]);
        s.material.emissive.setHex(colors[1]);
        s.material.emissiveIntensity = stage.tier > 1 ? 0.65 : 0;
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

// ============================================================
// 餌・天敵のボクセルモデル
// ============================================================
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
    flashMeshes.push({ mesh: m, baseEmissive: opts.emissive || 0x000000, baseIntensity: opts.emissive ? 0.65 : 0 });
    return m;
  };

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
    case 'spider': {
      addPart(0.78, 0.62, 0.88, 0x1f2937, 0, 0.52, 0.38);
      addPart(0.82, 0.18, 0.20, 0xfacc15, 0, 0.60, 0.24);
      addPart(0.82, 0.18, 0.20, 0xfacc15, 0, 0.60, 0.58);
      addPart(0.52, 0.42, 0.52, 0x111827, 0, 0.42, -0.32);
      for (const s of [-1, 1]) {
        addPart(0.12, 0.12, 0.08, 0xef4444, s * 0.14, 0.48, -0.58, body, { emissive: 0xdc2626 });
        for (let i = 0; i < 4; i++) {
          const pivot = new THREE.Group();
          pivot.position.set(s * 0.26, 0.36, -0.25 + i * 0.22);
          const seg = addPart(0.72, 0.10, 0.10, 0x1e293b, s * 0.34, -0.10, 0, pivot);
          seg.rotation.z = s * -0.45;
          body.add(pivot);
          animParts.push(pivot);
        }
      }
      break;
    }
    case 'centipede': {
      for (let i = 0; i < 6; i++) {
        const pivot = new THREE.Group();
        pivot.position.set(0, 0.28, -0.65 + i * 0.36);
        const col = i === 0 ? 0x991b1b : i % 2 === 0 ? 0x7f1d1d : 0xb91c1c;
        addPart(0.52, 0.30, 0.34, col, 0, 0, 0, pivot);
        for (const s of [-1, 1]) {
          addPart(0.34, 0.08, 0.08, 0xf59e0b, s * 0.36, -0.10, 0, pivot);
        }
        if (i === 0) {
          for (const s of [-1, 1]) {
            addPart(0.10, 0.10, 0.28, 0xfde047, s * 0.18, 0, -0.28, pivot, { emissive: 0xb45309 });
          }
        }
        body.add(pivot);
        animParts.push(pivot);
      }
      break;
    }
    case 'snake': {
      addPart(0.72, 0.44, 0.82, 0x6b705c, 0, 0.44, -0.75);
      for (const s of [-1, 1]) {
        addPart(0.12, 0.16, 0.14, 0xfacc15, s * 0.34, 0.52, -0.92, body, { emissive: 0xca8a04 });
      }
      addPart(0.12, 0.04, 0.38, 0xef4444, 0, 0.34, -1.28, body, { emissive: 0xb91c1c });
      for (let i = 0; i < 6; i++) {
        const pivot = new THREE.Group();
        pivot.position.set(0, 0.34, -0.15 + i * 0.52);
        const w = Math.max(0.24, 0.64 - i * 0.07);
        addPart(w, w * 0.72, 0.56, i % 2 === 0 ? 0x525b44 : 0x3d4433, 0, 0, 0, pivot);
        addPart(w * 0.32, 0.08, 0.52, 0x1e293b, 0, w * 0.38, 0, pivot);
        body.add(pivot);
        animParts.push(pivot);
      }
      break;
    }
    case 'bossCrow': {
      addPart(1.50, 1.45, 1.95, 0x18181b, 0, 1.35, 0);
      addPart(1.26, 0.90, 0.60, 0x27272a, 0, 1.25, -0.82);
      addPart(1.05, 0.95, 1.05, 0x09090b, 0, 2.25, -0.82);
      addPart(0.42, 0.34, 0.92, 0x3f3f46, 0, 2.15, -1.68);
      for (const s of [-1, 1]) {
        addPart(0.16, 0.22, 0.22, 0xef4444, s * 0.52, 2.38, -1.04, body, { emissive: 0xef4444 });
      }
      addPart(0.26, 0.44, 0.55, 0x7c3aed, 0, 2.86, -0.70, body, { emissive: 0x6d28d9 });

      // 羽ばたく巨大な翼
      for (const s of [-1, 1]) {
        const wingPivot = new THREE.Group();
        wingPivot.position.set(s * 0.80, 1.65, 0);
        addPart(1.95, 0.22, 1.25, 0x18181b, s * 0.96, 0, 0.10, wingPivot);
        addPart(0.85, 0.16, 0.95, 0x312e81, s * 2.15, -0.05, 0.20, wingPivot, { emissive: 0x312e81 });
        body.add(wingPivot);
        animParts.push(wingPivot);
      }

      const tailFan = addPart(1.20, 0.18, 1.10, 0x09090b, 0, 1.10, 1.35);
      tailFan.rotation.x = 0.28;
      for (const s of [-1, 1]) {
        addPart(0.22, 0.72, 0.22, 0x52525b, s * 0.42, 0.36, 0.05);
        addPart(0.36, 0.12, 0.46, 0x71717a, s * 0.42, 0.06, -0.08);
      }
      break;
    }
    default:
      addPart(0.5, 0.5, 0.5, 0x999999, 0, 0.25, 0);
  }

  // ボス第2形態オーラ
  let bossAuraMesh = null;
  if (isBoss) {
    const auraGeo = new THREE.TorusGeometry(2.35, 0.14, 8, 32);
    const auraMat = getMaterial(0xc084fc, { opacity: 0.72, emissive: 0xa855f7, emissiveIntensity: 1.2, unique: true });
    bossAuraMesh = new THREE.Mesh(auraGeo, auraMat);
    bossAuraMesh.rotation.x = Math.PI / 2;
    bossAuraMesh.position.y = 0.14;
    bossAuraMesh.visible = false;
    root.add(bossAuraMesh);
  }

  // 天敵の頭上HPバー（左詰め減少）
  let hpBarGroup = null;
  let hpFillMesh = null;
  let hpBarWidth = 0;
  if (!isPrey) {
    const bw = isBoss ? 2.6 : 1.15;
    const bh = isBoss ? 0.20 : 0.14;
    const yPos = isBoss ? 3.65 : 1.45;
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
  }

  return {
    root,
    body,
    animParts,
    hpBarGroup,
    hpFillMesh,
    bossAuraMesh,
    setHP(ratio) {
      if (!hpFillMesh || hpBarWidth <= 0) return;
      const r = Math.max(0.01, Math.min(1, ratio));
      hpFillMesh.scale.x = r;
      hpFillMesh.position.x = -hpBarWidth * (1 - r) * 0.5;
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
