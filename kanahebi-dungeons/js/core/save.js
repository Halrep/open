// セーブデータ管理（バージョン付き・v1/v2データの自動引き継ぎ・オート/手動スロット）
const LEGACY_META_KEY = 'kanahebi-dungeons-save-v1';
export const META_KEY = 'kanahebi-dungeons-meta-v2';
export const AUTO_SAVE_KEY = 'kanahebi-dungeons-slot-auto-v2';
export const MANUAL_SAVE_KEY = 'kanahebi-dungeons-slot-manual-v2';
export const CURRENT_SCHEMA_VERSION = 4;

const VALID_WORLD_IDS = new Set(['world1', 'world2', 'world3', 'world4']);
function normalizeWorldId(raw, fallback = 'world1') {
  return VALID_WORLD_IDS.has(raw) ? raw : fallback;
}

const DUNGEON_IDS = [
  'antLabyrinth',
  'rottingCavern',
  'lavaCavern',
  'crowTower',
  'bambooManor',
  'waterfallCave',
  'thunderTemple',
  'windSpire',
  'fireflyGrotto',
  'toxicSwamp',
  'elderMaze',
  'moonAltar',
  'hermitFortress',
  'coralTideCorridor',
  'pearlCavern',
  'lighthouseSteps',
];

const SKILL_IDS = ['tackle', 'tongueHook', 'sunBeam', 'moltStealth'];

function getStorage(storageArg) {
  if (storageArg) return storageArg;
  if (typeof localStorage !== 'undefined') return localStorage;
  return null;
}

export function createEmptyDungeonProgress() {
  const progress = {};
  for (const id of DUNGEON_IDS) {
    progress[id] = {
      visitedRooms: [],
      solvedRooms: [],
      brokenWalls: [],
      meltedIce: [],
      flippedLevers: [],
      altarClaimed: false,
      midBossDefeated: false,
      bossDefeated: false,
      shrineActivated: false,
    };
  }
  return progress;
}

export function normalizeDungeonProgress(raw) {
  const base = createEmptyDungeonProgress();
  if (!raw || typeof raw !== 'object') return base;
  for (const id of DUNGEON_IDS) {
    const src = raw[id];
    if (!src || typeof src !== 'object') continue;
    base[id] = {
      visitedRooms: Array.isArray(src.visitedRooms) ? [...src.visitedRooms] : [],
      solvedRooms: Array.isArray(src.solvedRooms) ? [...src.solvedRooms] : [],
      brokenWalls: Array.isArray(src.brokenWalls) ? [...src.brokenWalls] : [],
      meltedIce: Array.isArray(src.meltedIce) ? [...src.meltedIce] : [],
      flippedLevers: Array.isArray(src.flippedLevers) ? [...src.flippedLevers] : [],
      altarClaimed: !!src.altarClaimed,
      midBossDefeated: !!src.midBossDefeated,
      bossDefeated: !!src.bossDefeated,
      shrineActivated: !!src.shrineActivated,
    };
  }
  return base;
}

export function normalizeSkillLevels(rawLevels, unlockedSkills = []) {
  const levels = {};
  const unlockedSet = new Set(Array.isArray(unlockedSkills) ? unlockedSkills : []);
  for (const sid of SKILL_IDS) {
    const rawVal = rawLevels && typeof rawLevels[sid] === 'number' ? rawLevels[sid] : 0;
    const minVal = unlockedSet.has(sid) ? 1 : 0;
    levels[sid] = Math.max(minVal, Math.min(3, Math.floor(rawVal)));
  }
  return levels;
}

export function loadMeta(storageArg) {
  const storage = getStorage(storageArg);
  const fallback = {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    bestClearSeconds: null,
    bestClearDifficulty: null,
    totalWins: 0,
    world2TotalWins: 0,
    world2BestClearSeconds: null,
    world2BestClearDifficulty: null,
    world3TotalWins: 0,
    world3BestClearSeconds: null,
    world3BestClearDifficulty: null,
    world4TotalWins: 0,
    world4BestClearSeconds: null,
    world4BestClearDifficulty: null,
    highestLevel: 1,
    bestLoopLevel: 0,
    heroSkin: 'kanahebi',
    encyclopedia: {},
  };
  if (!storage) return fallback;
  try {
    let raw = storage.getItem(META_KEY);
    if (!raw) {
      // v1セーブからの図鑑・記録マイグレーション
      raw = storage.getItem(LEGACY_META_KEY);
    }
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    const migrated = {
      schemaVersion: CURRENT_SCHEMA_VERSION,
      bestClearSeconds: typeof parsed.bestClearSeconds === 'number' ? parsed.bestClearSeconds : null,
      bestClearDifficulty: typeof parsed.bestClearDifficulty === 'string' ? parsed.bestClearDifficulty : null,
      totalWins: typeof parsed.totalWins === 'number' ? parsed.totalWins : 0,
      world2TotalWins: typeof parsed.world2TotalWins === 'number' ? parsed.world2TotalWins : 0,
      world2BestClearSeconds: typeof parsed.world2BestClearSeconds === 'number' ? parsed.world2BestClearSeconds : null,
      world2BestClearDifficulty: typeof parsed.world2BestClearDifficulty === 'string' ? parsed.world2BestClearDifficulty : null,
      world3TotalWins: typeof parsed.world3TotalWins === 'number' ? parsed.world3TotalWins : 0,
      world3BestClearSeconds: typeof parsed.world3BestClearSeconds === 'number' ? parsed.world3BestClearSeconds : null,
      world3BestClearDifficulty: typeof parsed.world3BestClearDifficulty === 'string' ? parsed.world3BestClearDifficulty : null,
      world4TotalWins: typeof parsed.world4TotalWins === 'number' ? parsed.world4TotalWins : 0,
      world4BestClearSeconds: typeof parsed.world4BestClearSeconds === 'number' ? parsed.world4BestClearSeconds : null,
      world4BestClearDifficulty: typeof parsed.world4BestClearDifficulty === 'string' ? parsed.world4BestClearDifficulty : null,
      highestLevel: typeof parsed.highestLevel === 'number' ? parsed.highestLevel : 1,
      bestLoopLevel: typeof parsed.bestLoopLevel === 'number' ? Math.max(0, Math.floor(parsed.bestLoopLevel)) : 0,
      heroSkin: parsed.heroSkin === 'swordsman' ? 'swordsman' : 'kanahebi',
      encyclopedia: parsed.encyclopedia && typeof parsed.encyclopedia === 'object' ? { ...parsed.encyclopedia } : {},
    };
    if (!storage.getItem(META_KEY) || parsed.schemaVersion !== CURRENT_SCHEMA_VERSION) {
      storage.setItem(META_KEY, JSON.stringify(migrated));
    }
    return migrated;
  } catch {
    return fallback;
  }
}

export function saveMeta(meta, storageArg) {
  const storage = getStorage(storageArg);
  if (!storage) return false;
  try {
    storage.setItem(META_KEY, JSON.stringify({
      ...meta,
      schemaVersion: CURRENT_SCHEMA_VERSION,
    }));
    return true;
  } catch {
    return false;
  }
}

function slotKey(slotType) {
  return slotType === 'manual' ? MANUAL_SAVE_KEY : AUTO_SAVE_KEY;
}

export function saveGameSlot(slotType, snapshot, storageArg) {
  const storage = getStorage(storageArg);
  if (!storage || !snapshot) return false;
  const unlockedSkills = Array.isArray(snapshot.unlockedSkills) ? [...snapshot.unlockedSkills] : [];
  const worldId = normalizeWorldId(snapshot.worldId, 'world1');
  const payload = {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    slotType,
    savedAt: Date.now(),
    difficulty: snapshot.difficulty || 'normal',
    playSeconds: Math.max(0, Math.floor(snapshot.playSeconds || 0)),
    level: Math.max(1, Math.floor(snapshot.level || 1)),
    xp: Math.max(0, Math.floor(snapshot.xp || 0)),
    maxHP: Math.max(50, Math.floor(snapshot.maxHP || 100)),
    hp: Math.max(1, Math.floor(snapshot.hp || 100)),
    scales: Math.max(0, Math.floor(snapshot.scales || 0)),
    scaleUpgradeCount: Math.max(0, Math.floor(snapshot.scaleUpgradeCount || 0)),
    potionCharge: Math.max(0, Math.floor(snapshot.potionCharge ?? 1)),
    eatenBugs: Math.max(0, Math.floor(snapshot.eatenBugs || 0)),
    defeatedEnemies: Math.max(0, Math.floor(snapshot.defeatedEnemies || 0)),
    enchantRanks: snapshot.enchantRanks && typeof snapshot.enchantRanks === 'object' ? { ...snapshot.enchantRanks } : {},
    unlockedSkills,
    skillLevels: normalizeSkillLevels(snapshot.skillLevels, unlockedSkills),
    activeSkill: typeof snapshot.activeSkill === 'string' ? snapshot.activeSkill : null,
    crests: Array.isArray(snapshot.crests) ? [...snapshot.crests] : [],
    world2Crests: Array.isArray(snapshot.world2Crests) ? [...snapshot.world2Crests] : [],
    world3Crests: Array.isArray(snapshot.world3Crests) ? [...snapshot.world3Crests] : [],
    world4Crests: Array.isArray(snapshot.world4Crests) ? [...snapshot.world4Crests] : [],
    worldId,
    world2Unlocked: !!(snapshot.world2Unlocked || snapshot.finalBossDefeated),
    world2FinalBossDefeated: !!snapshot.world2FinalBossDefeated,
    world3Unlocked: !!(snapshot.world3Unlocked || snapshot.world2FinalBossDefeated),
    world3FinalBossDefeated: !!snapshot.world3FinalBossDefeated,
    world4Unlocked: !!(snapshot.world4Unlocked || snapshot.world3FinalBossDefeated),
    world4FinalBossDefeated: !!snapshot.world4FinalBossDefeated,
    loopLevel: Math.max(0, Math.floor(snapshot.loopLevel || 0)),
    dungeonProgress: normalizeDungeonProgress(snapshot.dungeonProgress),
    location: snapshot.location && typeof snapshot.location === 'object'
      ? {
          worldId: normalizeWorldId(snapshot.location.worldId, worldId),
          mode: snapshot.location.mode === 'dungeon' ? 'dungeon' : 'overworld',
          dungeonId: snapshot.location.dungeonId || null,
          roomIndex: Number.isInteger(snapshot.location.roomIndex) ? snapshot.location.roomIndex : 0,
          x: typeof snapshot.location.x === 'number' ? snapshot.location.x : -14,
          z: typeof snapshot.location.z === 'number' ? snapshot.location.z : 16,
          label: typeof snapshot.location.label === 'string' ? snapshot.location.label : 'はじまりの草むら',
        }
      : { worldId: 'world1', mode: 'overworld', dungeonId: null, roomIndex: 0, x: -14, z: 16, label: 'はじまりの草むら' },
    lastShrine: snapshot.lastShrine && typeof snapshot.lastShrine === 'object'
      ? {
          worldId: normalizeWorldId(snapshot.lastShrine.worldId, worldId),
          mode: snapshot.lastShrine.mode === 'dungeon' ? 'dungeon' : 'overworld',
          dungeonId: snapshot.lastShrine.dungeonId || null,
          roomIndex: Number.isInteger(snapshot.lastShrine.roomIndex) ? snapshot.lastShrine.roomIndex : 0,
          x: typeof snapshot.lastShrine.x === 'number' ? snapshot.lastShrine.x : -12,
          z: typeof snapshot.lastShrine.z === 'number' ? snapshot.lastShrine.z : 22,
          label: typeof snapshot.lastShrine.label === 'string' ? snapshot.lastShrine.label : '草むらの祠',
        }
      : { worldId: 'world1', mode: 'overworld', dungeonId: null, roomIndex: 0, x: -12, z: 22, label: '草むらの祠' },
    healedShrines: Array.isArray(snapshot.healedShrines) ? [...snapshot.healedShrines] : [],
    finalBossDefeated: !!snapshot.finalBossDefeated,
  };
  try {
    storage.setItem(slotKey(slotType), JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

export function loadGameSlot(slotType, storageArg) {
  const storage = getStorage(storageArg);
  if (!storage) return null;
  try {
    const raw = storage.getItem(slotKey(slotType));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || ![2, 3, CURRENT_SCHEMA_VERSION].includes(parsed.schemaVersion)) {
      return null;
    }
    const unlockedSkills = Array.isArray(parsed.unlockedSkills) ? [...parsed.unlockedSkills] : [];
    const worldId = normalizeWorldId(parsed.worldId, 'world1');
    const finalBossDefeated = !!parsed.finalBossDefeated;
    const world2FinalBossDefeated = !!parsed.world2FinalBossDefeated;
    const migrated = {
      ...parsed,
      schemaVersion: CURRENT_SCHEMA_VERSION,
      worldId,
      world2Unlocked: !!(parsed.world2Unlocked || finalBossDefeated),
      world2FinalBossDefeated,
      world3Unlocked: !!(parsed.world3Unlocked || world2FinalBossDefeated),
      world3FinalBossDefeated: !!parsed.world3FinalBossDefeated,
      world4Unlocked: !!(parsed.world4Unlocked || parsed.world3FinalBossDefeated),
      world4FinalBossDefeated: !!parsed.world4FinalBossDefeated,
      loopLevel: typeof parsed.loopLevel === 'number' ? Math.max(0, Math.floor(parsed.loopLevel)) : 0,
      enchantRanks: parsed.enchantRanks && typeof parsed.enchantRanks === 'object' ? { ...parsed.enchantRanks } : {},
      unlockedSkills,
      skillLevels: normalizeSkillLevels(parsed.skillLevels, unlockedSkills),
      crests: Array.isArray(parsed.crests) ? [...parsed.crests] : [],
      world2Crests: Array.isArray(parsed.world2Crests) ? [...parsed.world2Crests] : [],
      world3Crests: Array.isArray(parsed.world3Crests) ? [...parsed.world3Crests] : [],
      world4Crests: Array.isArray(parsed.world4Crests) ? [...parsed.world4Crests] : [],
      dungeonProgress: normalizeDungeonProgress(parsed.dungeonProgress),
      location: parsed.location && typeof parsed.location === 'object'
        ? {
            ...parsed.location,
            worldId: normalizeWorldId(parsed.location.worldId, worldId),
          }
        : { worldId: 'world1', mode: 'overworld', dungeonId: null, roomIndex: 0, x: -12, z: 22, label: 'はじまりの草むら' },
      lastShrine: parsed.lastShrine && typeof parsed.lastShrine === 'object'
        ? {
            ...parsed.lastShrine,
            worldId: normalizeWorldId(parsed.lastShrine.worldId, 'world1'),
          }
        : { worldId: 'world1', mode: 'overworld', dungeonId: null, roomIndex: 0, x: -12, z: 22, label: '草むらの祠' },
      healedShrines: Array.isArray(parsed.healedShrines) ? [...parsed.healedShrines] : [],
    };
    return migrated;
  } catch {
    return null;
  }
}

export function getSaveSummaries(storageArg) {
  const summarize = (slot) => {
    if (!slot) return null;
    return {
      savedAt: slot.savedAt || 0,
      level: slot.level || 1,
      worldId: slot.worldId || 'world1',
      world2Unlocked: !!slot.world2Unlocked,
      world3Unlocked: !!slot.world3Unlocked,
      world4Unlocked: !!slot.world4Unlocked,
      loopLevel: slot.loopLevel || 0,
      crestsCount: Array.isArray(slot.crests) ? slot.crests.length : 0,
      world2CrestsCount: Array.isArray(slot.world2Crests) ? slot.world2Crests.length : 0,
      world3CrestsCount: Array.isArray(slot.world3Crests) ? slot.world3Crests.length : 0,
      world4CrestsCount: Array.isArray(slot.world4Crests) ? slot.world4Crests.length : 0,
      skillsCount: Array.isArray(slot.unlockedSkills) ? slot.unlockedSkills.length : 0,
      difficulty: slot.difficulty || 'normal',
      locationLabel: slot.location?.label || slot.lastShrine?.label || 'はじまりの草むら',
      playSeconds: slot.playSeconds || 0,
    };
  };
  return {
    auto: summarize(loadGameSlot('auto', storageArg)),
    manual: summarize(loadGameSlot('manual', storageArg)),
  };
}

export function clearSaveSlots(storageArg) {
  const storage = getStorage(storageArg);
  if (!storage) return;
  try {
    storage.removeItem(AUTO_SAVE_KEY);
    storage.removeItem(MANUAL_SAVE_KEY);
  } catch {
    // ignore
  }
}
