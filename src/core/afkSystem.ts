import type { GameDataBundle } from '../data/types';
import type { SaveData } from '../save/saveManager';
import { getAllStagesInOrder } from './campaignProgress';
import { recordEventAction } from './eventMissions';
import { trackQuestProgress } from './questSystem';
import { getLocalDateKey } from './shopSystem';

export type AfkChestPhase = 1 | 2 | 3 | 4;

export interface AfkRates {
  goldPerHour: number;
  gemPerHour: number;
  stageProgressCount: number;
  highestStageLabel: string;
}

export interface AfkPreview {
  rates: AfkRates;
  rawElapsedSeconds: number;
  clampedSeconds: number;
  maxSeconds: number;
  isCapped: boolean;
  phase: AfkChestPhase;
  goldEarned: number;
  gemEarned: number;
}

/**
 * Returns the visual chest phase (1..4), advancing every 3 hours of AFK time:
 * Phase 1: 0-3j, Phase 2: 3-6j, Phase 3: 6-9j, Phase 4: 9-12j.
 */
export function getAfkChestPhase(clampedSeconds: number): AfkChestPhase {
  const idx = Math.floor(Math.max(0, clampedSeconds) / (3 * 3600)) + 1;
  return Math.min(4, Math.max(1, idx)) as AfkChestPhase;
}

export function getAfkRates(save: SaveData, data: GameDataBundle): AfkRates {
  const cfg = data.afkConfig;
  const allStages = getAllStagesInOrder(data);
  const highestId = save.stageProgress.highestClearedStageId;
  const idx = highestId ? allStages.findIndex((s) => s.id === highestId) : -1;
  const stageProgressCount = idx >= 0 ? idx + 1 : 0;

  return {
    goldPerHour: cfg.baseGoldPerHour + stageProgressCount * cfg.goldPerHourPerStage,
    gemPerHour: 4 + Math.floor(stageProgressCount * 0.5),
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
    phase: getAfkChestPhase(clampedSeconds),
    goldEarned: Math.floor(rates.goldPerHour * hours),
    gemEarned: Math.floor(rates.gemPerHour * hours),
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
  return `${hrs}h ${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s`;
}

export type AfkClaimResult =
  | {
      ok: true;
      save: SaveData;
      durationSeconds: number;
      goldEarned: number;
      gemEarned: number;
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
      reason: `Not enough AFK time yet (min ${data.afkConfig.minClaimSeconds}s).`,
    };
  }

  const todayKey = getLocalDateKey(now);
  const prevQbDate = save.afkChest?.quickBattleDate ?? todayKey;
  const prevQbCount =
    prevQbDate === todayKey ? (save.afkChest?.quickBattleCount ?? 0) : 0;

  const updatedSave: SaveData = {
    ...save,
    currencies: {
      ...save.currencies,
      gold: save.currencies.gold + preview.goldEarned,
      gem: save.currencies.gem + preview.gemEarned,
    },
    afkChest: {
      lastClaimedAt: now,
      quickBattleDate: todayKey,
      quickBattleCount: prevQbCount,
    },
  };

  return {
    ok: true,
    save: recordEventAction(
      trackQuestProgress(updatedSave, 'afk_claim', 1, now),
      'afkClaim',
      1,
      data,
    ),
    durationSeconds: preview.clampedSeconds,
    goldEarned: preview.goldEarned,
    gemEarned: preview.gemEarned,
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
  const gemEarned = Math.floor(rates.gemPerHour * cfg.quickBattleHours);

  const prevCount =
    save.afkChest?.quickBattleDate === todayKey
      ? save.afkChest.quickBattleCount
      : 0;

  const updatedSave: SaveData = {
    ...save,
    currencies: {
      ...save.currencies,
      gold: save.currencies.gold + goldEarned,
      gem: save.currencies.gem - cfg.quickBattleGemCost + gemEarned,
    },
    afkChest: {
      lastClaimedAt: getAfkLastClaimedAt(save),
      quickBattleDate: todayKey,
      quickBattleCount: prevCount + 1,
    },
  };

  return {
    ok: true,
    save: updatedSave,
    durationSeconds: cfg.quickBattleHours * 3600,
    goldEarned,
    gemEarned,
  };
}
