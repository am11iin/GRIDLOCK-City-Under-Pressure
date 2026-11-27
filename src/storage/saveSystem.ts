import type { MissionId, MissionProgress, SaveDataV2, SeasonId } from '../types/game';

const STORAGE_KEY_V2 = 'gridlock_save_v2';
const LEGACY_KEYS = ['gridlock_save_v1', 'gridlock_save', 'gridlock_progress'];

function emptyMissionProgress(): MissionProgress {
  return {
    completed: false,
    bestTimeSec: null,
    stars: 0,
    predictionCorrect: null,
    optimalFound: false,
  };
}

export function createDefaultSave(): SaveDataV2 {
  return {
    version: 2,
    season: 'summer',
    muted: false,
    unlockedMission: 1,
    missions: {
      1: emptyMissionProgress(),
      2: emptyMissionProgress(),
      3: emptyMissionProgress(),
      4: emptyMissionProgress(),
    },
    totalScore: 0,
  };
}

function isValidSeason(val: unknown): val is SeasonId {
  return val === 'spring' || val === 'summer' || val === 'autumn' || val === 'winter';
}

function clampMissionId(val: unknown): MissionId {
  if (val === 2 || val === 3 || val === 4) return val;
  return 1;
}

function sanitizeMissionProgress(raw: unknown): MissionProgress {
  if (typeof raw !== 'object' || raw === null) return emptyMissionProgress();
  const obj = raw as Record<string, unknown>;
  const stars = obj.stars === 1 || obj.stars === 2 || obj.stars === 3 ? obj.stars : 0;
  return {
    completed: obj.completed === true,
    bestTimeSec: typeof obj.bestTimeSec === 'number' && Number.isFinite(obj.bestTimeSec) ? obj.bestTimeSec : null,
    stars,
    predictionCorrect: typeof obj.predictionCorrect === 'boolean' ? obj.predictionCorrect : null,
    optimalFound: obj.optimalFound === true,
  };
}

function migrateLegacyIfAvailable(): SaveDataV2 | null {
  try {
    for (const key of LEGACY_KEYS) {
      const raw = window.localStorage.getItem(key);
      if (!raw) continue;
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      const migrated = createDefaultSave();
      if (Array.isArray(parsed.completedMissions)) {
        let maxDone = 0;
        for (const m of parsed.completedMissions as unknown[]) {
          if (m === 1 || m === 2 || m === 3 || m === 4) {
            const id: MissionId = m;
            migrated.missions[id].completed = true;
            migrated.missions[id].stars = 1;
            if (id > maxDone) maxDone = id;
          }
        }
        migrated.unlockedMission = clampMissionId(Math.min(4, maxDone + 1));
      }
      if (typeof parsed.totalScore === 'number' && Number.isFinite(parsed.totalScore)) {
        migrated.totalScore = Math.max(0, Math.round(parsed.totalScore));
      }
      window.localStorage.removeItem(key);
      persistSave(migrated);
      return migrated;
    }
  } catch {
    // Ignore corrupt legacy storage
  }
  return null;
}

export function loadSave(): SaveDataV2 {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY_V2);
    if (!raw) {
      return migrateLegacyIfAvailable() ?? createDefaultSave();
    }
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (parsed.version !== 2) {
      return createDefaultSave();
    }
    const rawMissions = (typeof parsed.missions === 'object' && parsed.missions !== null
      ? parsed.missions
      : {}) as Record<string, unknown>;

    return {
      version: 2,
      season: isValidSeason(parsed.season) ? parsed.season : 'summer',
      muted: parsed.muted === true,
      unlockedMission: clampMissionId(parsed.unlockedMission),
      missions: {
        1: sanitizeMissionProgress(rawMissions['1']),
        2: sanitizeMissionProgress(rawMissions['2']),
        3: sanitizeMissionProgress(rawMissions['3']),
        4: sanitizeMissionProgress(rawMissions['4']),
      },
      totalScore:
        typeof parsed.totalScore === 'number' && Number.isFinite(parsed.totalScore)
          ? Math.max(0, Math.round(parsed.totalScore))
          : 0,
    };
  } catch {
    return createDefaultSave();
  }
}

export function persistSave(data: SaveDataV2): void {
  try {
    window.localStorage.setItem(STORAGE_KEY_V2, JSON.stringify(data));
  } catch {
    // Storage quota or private mode; silently degrade
  }
}

export function resetSave(): SaveDataV2 {
  const fresh = createDefaultSave();
  try {
    window.localStorage.removeItem(STORAGE_KEY_V2);
    for (const key of LEGACY_KEYS) {
      window.localStorage.removeItem(key);
    }
    window.localStorage.setItem(STORAGE_KEY_V2, JSON.stringify(fresh));
  } catch {
    // Ignore
  }
  return fresh;
}
