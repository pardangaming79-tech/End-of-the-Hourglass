import type { GameDataBundle } from '../data/types';
import type { SaveData } from '../save/saveManager';
import { getAllStagesInOrder } from './campaignProgress';
import { getLocalDateKey } from './shopSystem';

export interface AfkRates {
  goldPerHour: number;
  expPerHour: number;
  stageProgressCount: number;
  highestStageLabel: string;
}

export interface AfkPreview {
  rates: AfkRates;
  rawElapsedSeconds: number;
  clampedSeconds: number;
  maxSeconds: number;
  isCapped: boolean;
  goldEarned: number;
  expEarned: number;
}

export function getAfkRates(save: SaveData, data: GameDataBundle): AfkRates {
  const cfg = data.afkConfig;
  const allStages = getAllStagesInOrder(data);
  const highestId = save.stageProgress.highestClearedStageId;
  const idx = highestId ? allStages.findIndex((s) => s.id === highestId) : -1;
  const stageProgressCount = idx >= 0 ? idx + 1 : 0;

  return {
    goldPerHour: cfg.baseGoldPerHour + stageProgressCount * cfg.goldPerHourPerStage,
    expPerHour: cfg.baseExpPerHour + stageProgressCount * cfg.expPerHourPerStage,
    stageProgressCount,
    highestStageLabel: highestId ?? 'Belum ada (Dasar)',
  };
}

export function getAfkLastClaimedAt(save: SaveData): number {
  return save.afkChest?.lastClaimedAt ?? save.lastOnlineAt;
}

export function calculateAfkPreview(
  save: SaveData,
  data: GameDataBundle,
  now: number = Date.now(),
): AfkPreview {
  const cfg = data.afkConfig;
  const rates = getAfkRates(save, data);
  const maxSeconds = cfg.maxAccumulationHours * 3600;
  const lastClaimed = getAfkLastClaimedAt(save);
  const rawElapsedSeconds = Math.max(0, Math.floor((now - lastClaimed) / 1000));
  const clampedSeconds = Math.min(maxSeconds, rawElapsedSeconds);
  const hours = clampedSeconds / 3600;

  return {
    rates,
    rawElapsedSeconds,
    clampedSeconds,
    maxSeconds,
    isCapped: rawElapsedSeconds >= maxSeconds,
    goldEarned: Math.floor(rates.goldPerHour * hours),
    expEarned: Math.floor(rates.expPerHour * hours),
  };
}

export function hasUnclaimedAfkRewards(
  save: SaveData,
  data: GameDataBundle,
  now: number = Date.now(),
): boolean {
  const preview = calculateAfkPreview(save, data, now);
  return preview.clampedSeconds >= data.afkConfig.minClaimSeconds;
}

export function formatAfkDuration(totalSeconds: number): string {
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  return `${hrs}j ${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}d`;
}

export type AfkClaimResult =
  | {
      ok: true;
      save: SaveData;
      durationSeconds: number;
      goldEarned: number;
      expEarned: number;
    }
  | {
      ok: false;
      reason: string;
    };

export function claimAfkChest(
  save: SaveData,
  data: GameDataBundle,
  now: number = Date.now(),
): AfkClaimResult {
  const preview = calculateAfkPreview(save, data, now);
  if (preview.clampedSeconds < data.afkConfig.minClaimSeconds) {
    return {
      ok: false,
      reason: `Reward belum cukup (minimal ${data.afkConfig.minClaimSeconds} detik).`,
    };
  }

  const todayKey = getLocalDateKey(now);
  const prevQbDate = save.afkChest?.quickBattleDate ?? todayKey;
  const prevQbCount =
    prevQbDate === todayKey ? (save.afkChest?.quickBattleCount ?? 0) : 0;

  const nextSave: SaveData = {
    ...save,
    currencies: {
      ...save.currencies,
      gold: save.currencies.gold + preview.goldEarned,
      expMaterial: save.currencies.expMaterial + preview.expEarned,
    },
    afkChest: {
      lastClaimedAt: now,
      quickBattleDate: todayKey,
      quickBattleCount: prevQbCount,
    },
  };

  return {
    ok: true,
    save: nextSave,
    durationSeconds: preview.clampedSeconds,
    goldEarned: preview.goldEarned,
    expEarned: preview.expEarned,
  };
}

export function getQuickBattleRemaining(
  save: SaveData,
  data: GameDataBundle,
  now: number = Date.now(),
): number {
  const todayKey = getLocalDateKey(now);
  const max = data.afkConfig.maxQuickBattlePerDay;
  if (!save.afkChest || save.afkChest.quickBattleDate !== todayKey) {
    return max;
  }
  return Math.max(0, max - save.afkChest.quickBattleCount);
}

export function claimQuickBattle(
  save: SaveData,
  data: GameDataBundle,
  now: number = Date.now(),
): AfkClaimResult {
  const cfg = data.afkConfig;
  const todayKey = getLocalDateKey(now);
  const remaining = getQuickBattleRemaining(save, data, now);

  if (remaining <= 0) {
    return {
      ok: false,
      reason: `Batas Quick Battle harian (${cfg.maxQuickBattlePerDay}x) sudah habis.`,
    };
  }
  if (cfg.quickBattleGemCost > 0 && save.currencies.gem < cfg.quickBattleGemCost) {
    return {
      ok: false,
      reason: `Gem tidak cukup (butuh ${cfg.quickBattleGemCost} Gem).`,
    };
  }

  const rates = getAfkRates(save, data);
  const goldEarned = Math.floor(rates.goldPerHour * cfg.quickBattleHours);
  const expEarned = Math.floor(rates.expPerHour * cfg.quickBattleHours);

  const prevCount =
    save.afkChest?.quickBattleDate === todayKey
      ? save.afkChest.quickBattleCount
      : 0;

  const nextSave: SaveData = {
    ...save,
    currencies: {
      ...save.currencies,
      gold: save.currencies.gold + goldEarned,
      expMaterial: save.currencies.expMaterial + expEarned,
      gem: save.currencies.gem - cfg.quickBattleGemCost,
    },
    afkChest: {
      lastClaimedAt: getAfkLastClaimedAt(save),
      quickBattleDate: todayKey,
      quickBattleCount: prevCount + 1,
    },
  };

  return {
    ok: true,
    save: nextSave,
    durationSeconds: cfg.quickBattleHours * 3600,
    goldEarned,
    expEarned,
  };
}
