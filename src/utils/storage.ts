import { DiscoveredEndingRecord } from '../types/game';

const ENDINGS_STORAGE_KEY = 'terdampar_discovered_endings_v1';
const BEST_DAY_STORAGE_KEY = 'terdampar_best_day_v1';
const MUTE_STORAGE_KEY = 'terdampar_muted_v1';
const PLAYER_NAME_STORAGE_KEY = 'terdampar_player_name_v1';

export function loadDiscoveredEndings(): Record<string, DiscoveredEndingRecord> {
  try {
    const raw = localStorage.getItem(ENDINGS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return typeof parsed === 'object' && parsed !== null ? parsed : {};
  } catch {
    return {};
  }
}

export function recordDiscoveredEnding(endingId: string): {
  records: Record<string, DiscoveredEndingRecord>;
  isNew: boolean;
} {
  const existing = loadDiscoveredEndings();
  const prev = existing[endingId];
  const isNew = !prev;

  const updated: Record<string, DiscoveredEndingRecord> = {
    ...existing,
    [endingId]: {
      id: endingId,
      count: prev ? prev.count + 1 : 1,
      firstDiscoveredAt: prev ? prev.firstDiscoveredAt : new Date().toISOString(),
    },
  };

  try {
    localStorage.setItem(ENDINGS_STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // Ignore quota errors
  }

  return { records: updated, isNew };
}

export function clearDiscoveredEndings(): Record<string, DiscoveredEndingRecord> {
  try {
    localStorage.removeItem(ENDINGS_STORAGE_KEY);
    localStorage.removeItem(BEST_DAY_STORAGE_KEY);
  } catch {
    // Ignore
  }
  return {};
}

export function loadBestDay(): number {
  try {
    const raw = localStorage.getItem(BEST_DAY_STORAGE_KEY);
    const num = raw ? parseInt(raw, 10) : 0;
    return Number.isFinite(num) && num >= 0 ? num : 0;
  } catch {
    return 0;
  }
}

export function saveBestDay(day: number): { bestDay: number; isNewBest: boolean } {
  const prev = loadBestDay();
  const safeDay = Number.isFinite(day) ? Math.max(0, Math.floor(day)) : 0;
  const isNewBest = safeDay > prev;
  const next = isNewBest ? safeDay : prev;
  try {
    localStorage.setItem(BEST_DAY_STORAGE_KEY, String(next));
  } catch {
    // Ignore
  }
  return { bestDay: next, isNewBest };
}

export function loadMutedPreference(): boolean {
  try {
    return localStorage.getItem(MUTE_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function saveMutedPreference(muted: boolean): void {
  try {
    localStorage.setItem(MUTE_STORAGE_KEY, String(muted));
  } catch {
    // Ignore
  }
}

export function loadPlayerName(): string {
  try {
    return (localStorage.getItem(PLAYER_NAME_STORAGE_KEY) || '').slice(0, 24);
  } catch {
    return '';
  }
}

export function savePlayerName(name: string): void {
  try {
    const clean = name.trim().slice(0, 24);
    if (clean) {
      localStorage.setItem(PLAYER_NAME_STORAGE_KEY, clean);
    }
  } catch {
    // Ignore
  }
}
