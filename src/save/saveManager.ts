export const CURRENT_SAVE_VERSION = 2;
const STORAGE_KEY = 'end_of_the_hourglass_save';
const SAVE_CODE_PREFIX = 'EOTH1';

export interface CurrenciesSave {
  gold: number;
  expMaterial: number;
  gem: number;
  gachaTicket: number;
  legendTicket: number;
}

export interface OwnedHeroSave {
  heroId: string;
  level: number;
  skillLevel: number;
  fragments: number;
}

export interface FormationSlotSave {
  heroId: string;
  slot: number;
}

export interface StageProgressSave {
  highestClearedStageId: string | null;
  clearedStageIds: string[];
}

export interface GachaPitySave {
  pullsSinceEpic: number;
  pullsSinceLegend: number;
  legendPoolPullsSinceLegend?: number;
}

export interface DailyShopItemSave {
  slotIndex: number;
  templateId: string;
  nama: string;
  rewardType: 'gold' | 'expMaterial' | 'gachaTicket' | 'fragment';
  heroId?: string;
  amount: number;
  currency: 'gold' | 'gem' | 'free';
  price: number;
  purchased: boolean;
}

export interface DailyShopSave {
  lastResetDate: string;
  freeClaimedDate: string | null;
  manualRefreshCount: number;
  items: DailyShopItemSave[];
}

export interface GearInventorySave {
  id: string;
  nama: string;
  rarity: string;
  count: number;
}

export interface AfkChestSave {
  lastClaimedAt: number;
  quickBattleDate: string;
  quickBattleCount: number;
}

export interface WeeklyMissionsSave {
  lastResetWeekKey: string;
  missions: Record<string, EventMissionEntrySave>;
  bonusClaimed: boolean;
}

export interface EventLoginProgressSave {
  claimedCount: number;
  lastClaimDate: string | null;
}

export interface EventMissionEntrySave {
  progress: number;
  claimed: boolean;
}

export interface EventMissionsSave {
  lastDailyResetDate: string;
  daily: Record<string, EventMissionEntrySave>;
  eventWide: Record<string, EventMissionEntrySave>;
}

export interface EventTowerProgressSave {
  highestClearedFloor: number;
  claimedMilestones: number[];
}

export interface QuestItemSave {
  id: string;
  type: 'battle_win' | 'gacha_pull' | 'hero_upgrade' | 'afk_claim' | 'shop_buy' | 'login_day';
  title: string;
  progress: number;
  target: number;
  rewardGold: number;
  rewardGem: number;
  rewardTicket: number;
  claimed: boolean;
}

export interface DailyMilestoneSave {
  id: string;
  requiredCount: number;
  label: string;
  rewardGold: number;
  rewardGem: number;
  rewardTicket: number;
  claimed: boolean;
}

export interface QuestStateSave {
  dailyDateKey: string;
  dailyStreakDay: number;
  dailyItems: QuestItemSave[];
  dailyMilestones?: DailyMilestoneSave[];
  weeklyKey: string;
  lastLoginTrackedDate: string;
  weeklyItems: QuestItemSave[];
}

export interface SaveData {
  version: number;
  playerLevel: number;
  playerExp: number;
  currencies: CurrenciesSave;
  heroes: OwnedHeroSave[];
  formation: FormationSlotSave[];
  stageProgress: StageProgressSave;
  gachaPity?: GachaPitySave;
  dailyShop?: DailyShopSave;
  gears?: GearInventorySave[];
  afkChest?: AfkChestSave;
  favoriteHeroIds?: string[];
  seenEventIds?: string[];
  eventTokens?: Record<string, number>;
  eventTowers?: Record<string, EventTowerProgressSave>;
  eventShopPurchases?: Record<string, Record<string, number>>;
  eventMissions?: Record<string, EventMissionsSave>;
  eventLogins?: Record<string, EventLoginProgressSave>;
  claimedChapterRewards?: number[];
  weeklyMissions?: WeeklyMissionsSave;
  quests?: QuestStateSave;
  lastOnlineAt: number;
  updatedAt: number;
}

export function createDefaultSave(now: number = Date.now()): SaveData {
  return {
    version: CURRENT_SAVE_VERSION,
    playerLevel: 1,
    playerExp: 0,
    currencies: {
      gold: 500,
      expMaterial: 200,
      gem: 300,
      gachaTicket: 5,
      legendTicket: 0,
    },
    heroes: [
      { heroId: 'ignis_warden', level: 1, skillLevel: 1, fragments: 0 },
      { heroId: 'tide_vanguard', level: 1, skillLevel: 1, fragments: 0 },
      { heroId: 'thorn_reaper', level: 1, skillLevel: 1, fragments: 0 },
      { heroId: 'spark_deadeye', level: 1, skillLevel: 1, fragments: 0 },
      { heroId: 'sylva_support', level: 1, skillLevel: 1, fragments: 0 },
    ],
    formation: [
      { heroId: 'ignis_warden', slot: 0 },
      { heroId: 'tide_vanguard', slot: 1 },
      { heroId: 'thorn_reaper', slot: 2 },
      { heroId: 'spark_deadeye', slot: 3 },
      { heroId: 'sylva_support', slot: 4 },
    ],
    stageProgress: {
      highestClearedStageId: null,
      clearedStageIds: [],
    },
    gachaPity: {
      pullsSinceEpic: 0,
      pullsSinceLegend: 0,
      legendPoolPullsSinceLegend: 0,
    },
    seenEventIds: [],
    eventTokens: {},
    eventTowers: {},
    eventShopPurchases: {},
    eventMissions: {},
    eventLogins: {},
    claimedChapterRewards: [],
    weeklyMissions: {
      lastResetWeekKey: '',
      missions: {},
      bonusClaimed: false,
    },
    lastOnlineAt: now,
    updatedAt: now,
  };
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonNegativeInt(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

function isPositiveInt(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 1;
}

/**
 * Migrates older save schemas to CURRENT_SAVE_VERSION.
 */
export function migrateSaveData(raw: unknown): SaveData {
  if (!isPlainObject(raw)) {
    throw new Error('Format data save tidak valid.');
  }

  const version = raw.version;
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) {
    throw new Error('Versi skema save tidak valid.');
  }
  if (version > CURRENT_SAVE_VERSION) {
    throw new Error(`Versi skema save (${version}) lebih baru dari versi aplikasi.`);
  }

  if (version === 1) {
    const timestamp =
      typeof raw.updatedAt === 'number' && Number.isFinite(raw.updatedAt)
        ? raw.updatedAt
        : Date.now();
    return createDefaultSave(timestamp);
  }

  let normalized = raw;
  if (isPlainObject(raw.currencies) && raw.currencies.legendTicket === undefined) {
    normalized = {
      ...normalized,
      currencies: {
        ...raw.currencies,
        legendTicket: 0,
      },
    };
  }
  if (isPlainObject(normalized.gachaPity)) {
    if (normalized.gachaPity.legendPoolPullsSinceLegend === undefined) {
      normalized = {
        ...normalized,
        gachaPity: {
          ...normalized.gachaPity,
          legendPoolPullsSinceLegend: 0,
        },
      };
    }
  } else if (normalized.gachaPity === undefined) {
    normalized = {
      ...normalized,
      gachaPity: {
        pullsSinceEpic: 0,
        pullsSinceLegend: 0,
        legendPoolPullsSinceLegend: 0,
      },
    };
  }
  if (normalized.seenEventIds === undefined) {
    normalized = {
      ...normalized,
      seenEventIds: [],
    };
  }
  if (normalized.eventTokens === undefined) {
    normalized = {
      ...normalized,
      eventTokens: {},
    };
  }
  if (normalized.eventTowers === undefined) {
    normalized = {
      ...normalized,
      eventTowers: {},
    };
  }
  if (normalized.eventShopPurchases === undefined) {
    normalized = {
      ...normalized,
      eventShopPurchases: {},
    };
  }
  if (normalized.eventMissions === undefined) {
    normalized = {
      ...normalized,
      eventMissions: {},
    };
  }
  if (normalized.eventLogins === undefined) {
    normalized = {
      ...normalized,
      eventLogins: {},
    };
  }
  if (normalized.claimedChapterRewards === undefined) {
    normalized = {
      ...normalized,
      claimedChapterRewards: [],
    };
  }
  if (normalized.weeklyMissions === undefined) {
    normalized = {
      ...normalized,
      weeklyMissions: {
        lastResetWeekKey: '',
        missions: {},
        bonusClaimed: false,
      },
    };
  }

  const candidate = normalized as unknown as SaveData;
  validateSaveData(candidate);
  return candidate;
}

/**
 * Validates all required fields and invariants of a v2 SaveData object.
 */
export function validateSaveData(data: unknown): asserts data is SaveData {
  if (!isPlainObject(data)) {
    throw new Error('Save data harus berupa objek.');
  }

  if (data.version !== CURRENT_SAVE_VERSION) {
    throw new Error(`Versi save tidak sesuai (${String(data.version)}).`);
  }
  if (!isPositiveInt(data.playerLevel)) {
    throw new Error('playerLevel tidak valid.');
  }
  if (!isNonNegativeInt(data.playerExp)) {
    throw new Error('playerExp tidak valid.');
  }
  if (!isPositiveInt(data.lastOnlineAt) || !isPositiveInt(data.updatedAt)) {
    throw new Error('Timestamp save tidak valid.');
  }

  if (!isPlainObject(data.currencies)) {
    throw new Error('Data mata uang tidak valid.');
  }
  const { gold, expMaterial, gem, gachaTicket, legendTicket } = data.currencies;
  if (
    !isNonNegativeInt(gold) ||
    !isNonNegativeInt(expMaterial) ||
    !isNonNegativeInt(gem) ||
    !isNonNegativeInt(gachaTicket) ||
    !isNonNegativeInt(legendTicket)
  ) {
    throw new Error('Nilai mata uang harus berupa angka >= 0.');
  }

  if (!Array.isArray(data.heroes)) {
    throw new Error('Koleksi hero harus berupa array.');
  }
  const ownedIds = new Set<string>();
  for (const h of data.heroes) {
    if (
      !isPlainObject(h) ||
      typeof h.heroId !== 'string' ||
      h.heroId.length === 0 ||
      !isPositiveInt(h.level) ||
      !isPositiveInt(h.skillLevel) ||
      !isNonNegativeInt(h.fragments)
    ) {
      throw new Error('Entri hero pada save tidak valid.');
    }
    if (ownedIds.has(h.heroId)) {
      throw new Error(`Duplikat heroId "${h.heroId}" pada save.`);
    }
    ownedIds.add(h.heroId);
  }

  if (!Array.isArray(data.formation) || data.formation.length > 5) {
    throw new Error('Formasi tim tidak valid (maksimal 5 slot).');
  }
  const usedSlots = new Set<number>();
  for (const f of data.formation) {
    if (
      !isPlainObject(f) ||
      typeof f.heroId !== 'string' ||
      typeof f.slot !== 'number' ||
      !Number.isInteger(f.slot) ||
      f.slot < 0 ||
      f.slot > 4
    ) {
      throw new Error('Slot formasi pada save tidak valid.');
    }
    if (usedSlots.has(f.slot)) {
      throw new Error(`Duplikat slot formasi ${f.slot}.`);
    }
    usedSlots.add(f.slot);
  }

  if (!isPlainObject(data.stageProgress)) {
    throw new Error('Data progres stage tidak valid.');
  }
  const { highestClearedStageId, clearedStageIds } = data.stageProgress;
  if (
    highestClearedStageId !== null &&
    typeof highestClearedStageId !== 'string'
  ) {
    throw new Error('highestClearedStageId tidak valid.');
  }
  if (
    !Array.isArray(clearedStageIds) ||
    !clearedStageIds.every((id) => typeof id === 'string' && id.length > 0)
  ) {
    throw new Error('clearedStageIds tidak valid.');
  }
  if (
    data.seenEventIds !== undefined &&
    (!Array.isArray(data.seenEventIds) ||
      !data.seenEventIds.every((id) => typeof id === 'string' && id.length > 0))
  ) {
    throw new Error('seenEventIds tidak valid.');
  }
  if (data.eventTokens !== undefined) {
    if (!isPlainObject(data.eventTokens)) {
      throw new Error('eventTokens tidak valid.');
    }
    for (const val of Object.values(data.eventTokens)) {
      if (!isNonNegativeInt(val)) {
        throw new Error('Nilai eventTokens harus >= 0.');
      }
    }
  }
  if (data.eventTowers !== undefined) {
    if (!isPlainObject(data.eventTowers)) {
      throw new Error('eventTowers tidak valid.');
    }
    for (const entry of Object.values(data.eventTowers)) {
      if (
        !isPlainObject(entry) ||
        !isNonNegativeInt(entry.highestClearedFloor) ||
        !Array.isArray(entry.claimedMilestones) ||
        !entry.claimedMilestones.every((m) => isPositiveInt(m))
      ) {
        throw new Error('Entri progres menara event tidak valid.');
      }
    }
  }
  if (data.eventShopPurchases !== undefined) {
    if (!isPlainObject(data.eventShopPurchases)) {
      throw new Error('eventShopPurchases tidak valid.');
    }
    for (const eventEntry of Object.values(data.eventShopPurchases)) {
      if (!isPlainObject(eventEntry)) {
        throw new Error('Entri eventShopPurchases tidak valid.');
      }
      for (const count of Object.values(eventEntry)) {
        if (!isNonNegativeInt(count)) {
          throw new Error('Jumlah pembelian toko event harus >= 0.');
        }
      }
    }
  }
  if (data.eventMissions !== undefined) {
    if (!isPlainObject(data.eventMissions)) {
      throw new Error('eventMissions tidak valid.');
    }
    for (const evMission of Object.values(data.eventMissions)) {
      if (
        !isPlainObject(evMission) ||
        typeof evMission.lastDailyResetDate !== 'string' ||
        !isPlainObject(evMission.daily) ||
        !isPlainObject(evMission.eventWide)
      ) {
        throw new Error('Entri eventMissions tidak valid.');
      }
    }
  }
  if (data.eventLogins !== undefined) {
    if (!isPlainObject(data.eventLogins)) {
      throw new Error('eventLogins tidak valid.');
    }
    for (const entry of Object.values(data.eventLogins)) {
      if (
        !isPlainObject(entry) ||
        !isNonNegativeInt(entry.claimedCount) ||
        (entry.lastClaimDate !== null && typeof entry.lastClaimDate !== 'string')
      ) {
        throw new Error('Entri eventLogins tidak valid.');
      }
    }
  }
  if (data.claimedChapterRewards !== undefined) {
    if (
      !Array.isArray(data.claimedChapterRewards) ||
      !data.claimedChapterRewards.every((c) => isPositiveInt(c))
    ) {
      throw new Error('claimedChapterRewards tidak valid.');
    }
  }
  if (data.weeklyMissions !== undefined) {
    const wm = data.weeklyMissions;
    if (
      !isPlainObject(wm) ||
      typeof wm.lastResetWeekKey !== 'string' ||
      !isPlainObject(wm.missions) ||
      typeof wm.bonusClaimed !== 'boolean'
    ) {
      throw new Error('weeklyMissions tidak valid.');
    }
  }
}

/**
 * Computes an 8-character FNV-1a 32-bit hex checksum for a string.
 */
export function computeChecksum(payload: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < payload.length; i++) {
    hash ^= payload.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

function encodeBase64Utf8(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function decodeBase64Utf8(base64: string): string {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

/**
 * Exports SaveData into a checksum-protected base64 Save Code:
 * `EOTH1.<base64>.<checksum>`
 */
export function exportSaveCode(data: SaveData): string {
  validateSaveData(data);
  const json = JSON.stringify(data);
  const encoded = encodeBase64Utf8(json);
  const checksum = computeChecksum(encoded);
  return `${SAVE_CODE_PREFIX}.${encoded}.${checksum}`;
}

/**
 * Imports and validates a Save Code, verifying format, checksum, and schema.
 */
export function importSaveCode(code: string): SaveData {
  const trimmed = code.trim();
  const parts = trimmed.split('.');
  if (parts.length !== 3 || parts[0] !== SAVE_CODE_PREFIX) {
    throw new Error('Format Save Code tidak dikenali.');
  }

  const [, encoded, checksum] = parts;
  if (!encoded || !/^[0-9a-f]{8}$/i.test(checksum)) {
    throw new Error('Struktur Save Code tidak lengkap.');
  }

  const expectedChecksum = computeChecksum(encoded);
  if (checksum.toLowerCase() !== expectedChecksum) {
    throw new Error('Checksum Save Code tidak valid (kode rusak atau dimodifikasi).');
  }

  let parsed: unknown;
  try {
    const json = decodeBase64Utf8(encoded);
    parsed = JSON.parse(json);
  } catch {
    throw new Error('Gagal mendekode payload Save Code.');
  }

  return migrateSaveData(parsed);
}

export function loadSave(): SaveData {
  try {
    if (typeof localStorage === 'undefined') {
      return createDefaultSave();
    }
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return createDefaultSave();
    }
    const parsed = JSON.parse(raw) as unknown;
    return migrateSaveData(parsed);
  } catch {
    return createDefaultSave();
  }
}

export function saveProgress(data: SaveData): SaveData {
  const now = Date.now();
  const updated: SaveData = {
    ...data,
    version: CURRENT_SAVE_VERSION,
    lastOnlineAt: now,
    updatedAt: now,
  };
  validateSaveData(updated);
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  }
  return updated;
}

export function resetSave(): SaveData {
  const fresh = createDefaultSave();
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
  }
  return fresh;
}
