// セーブデータ管理（バージョン付き・v1図鑑データの自動引き継ぎ・オート/手動スロット）
const LEGACY_META_KEY = 'kanahebi-dungeons-save-v1';
export const META_KEY = 'kanahebi-dungeons-meta-v2';
export const AUTO_SAVE_KEY = 'kanahebi-dungeons-slot-auto-v2';
export const MANUAL_SAVE_KEY = 'kanahebi-dungeons-slot-manual-v2';
export const CURRENT_SCHEMA_VERSION = 2;

const DUNGEON_IDS = ['antLabyrinth', 'rottingCavern', 'lavaCavern', 'crowTower'];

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

export function loadMeta(storageArg) {
  const storage = getStorage(storageArg);
  const fallback = {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    bestClearSeconds: null,
    bestClearDifficulty: null,
    totalWins: 0,
    highestLevel: 1,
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
      highestLevel: typeof parsed.highestLevel === 'number' ? parsed.highestLevel : 1,
      encyclopedia: parsed.encyclopedia && typeof parsed.encyclopedia === 'object' ? { ...parsed.encyclopedia } : {},
    };
    if (!storage.getItem(META_KEY)) {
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
    unlockedSkills: Array.isArray(snapshot.unlockedSkills) ? [...snapshot.unlockedSkills] : [],
    activeSkill: typeof snapshot.activeSkill === 'string' ? snapshot.activeSkill : null,
    crests: Array.isArray(snapshot.crests) ? [...snapshot.crests] : [],
    dungeonProgress: normalizeDungeonProgress(snapshot.dungeonProgress),
    location: snapshot.location && typeof snapshot.location === 'object'
      ? {
          mode: snapshot.location.mode === 'dungeon' ? 'dungeon' : 'overworld',
          dungeonId: snapshot.location.dungeonId || null,
          roomIndex: Number.isInteger(snapshot.location.roomIndex) ? snapshot.location.roomIndex : 0,
          x: typeof snapshot.location.x === 'number' ? snapshot.location.x : -14,
          z: typeof snapshot.location.z === 'number' ? snapshot.location.z : 16,
          label: typeof snapshot.location.label === 'string' ? snapshot.location.label : 'はじまりの草むら',
        }
      : { mode: 'overworld', dungeonId: null, roomIndex: 0, x: -14, z: 16, label: 'はじまりの草むら' },
    lastShrine: snapshot.lastShrine && typeof snapshot.lastShrine === 'object'
      ? {
          mode: snapshot.lastShrine.mode === 'dungeon' ? 'dungeon' : 'overworld',
          dungeonId: snapshot.lastShrine.dungeonId || null,
          roomIndex: Number.isInteger(snapshot.lastShrine.roomIndex) ? snapshot.lastShrine.roomIndex : 0,
          x: typeof snapshot.lastShrine.x === 'number' ? snapshot.lastShrine.x : -12,
          z: typeof snapshot.lastShrine.z === 'number' ? snapshot.lastShrine.z : 22,
          label: typeof snapshot.lastShrine.label === 'string' ? snapshot.lastShrine.label : '草むらの祠',
        }
      : { mode: 'overworld', dungeonId: null, roomIndex: 0, x: -12, z: 22, label: '草むらの祠' },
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
    if (!parsed || parsed.schemaVersion !== CURRENT_SCHEMA_VERSION) return null;
    return {
      ...parsed,
      enchantRanks: parsed.enchantRanks && typeof parsed.enchantRanks === 'object' ? { ...parsed.enchantRanks } : {},
      unlockedSkills: Array.isArray(parsed.unlockedSkills) ? [...parsed.unlockedSkills] : [],
      crests: Array.isArray(parsed.crests) ? [...parsed.crests] : [],
      dungeonProgress: normalizeDungeonProgress(parsed.dungeonProgress),
    };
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
      crestsCount: Array.isArray(slot.crests) ? slot.crests.length : 0,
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
