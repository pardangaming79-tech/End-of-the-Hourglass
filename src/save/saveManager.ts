export interface SaveData {
  version: number;
  updatedAt: number;
}

const STORAGE_KEY = 'end_of_the_hourglass_save';

export function createDefaultSave(): SaveData {
  return {
    version: 1,
    updatedAt: Date.now(),
  };
}

export function loadSave(): SaveData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultSave();
    return JSON.parse(raw) as SaveData;
  } catch {
    return createDefaultSave();
  }
}

export function saveProgress(data: SaveData): void {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({ ...data, updatedAt: Date.now() }),
  );
}
