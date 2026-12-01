import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../data/loader';
import { createDefaultSave } from '../../save/saveManager';
import {
  calculateAfkPreview,
  claimAfkChest,
  claimQuickBattle,
  getAfkChestPhase,
  getAfkRates,
  getQuickBattleRemaining,
  hasUnclaimedAfkRewards,
} from '../afkSystem';

const data = loadGameData();

describe('AFK Chest System — Duration, 12h Cap, 4 Phases & Quick Battle Limit', () => {
  it('calculates offline duration, 4 phases every 3 hours, and caps accumulation at 12 hours', () => {
    const start = new Date(2026, 10, 28, 0, 0, 0).getTime();
    const save = createDefaultSave(start);

    // 4 phases advancing every 3 hours
    expect(getAfkChestPhase(0)).toBe(1);
    expect(getAfkChestPhase(2 * 3600)).toBe(1);
    expect(getAfkChestPhase(3 * 3600)).toBe(2);
    expect(getAfkChestPhase(6 * 3600)).toBe(3);
    expect(getAfkChestPhase(9 * 3600)).toBe(4);
    expect(getAfkChestPhase(12 * 3600)).toBe(4);

    // 3 hours offline -> 3 hours reward (Gold + small Gem, no EXP)
    const threeHoursLater = start + 3 * 3600 * 1000;
    const preview3h = calculateAfkPreview(save, data, threeHoursLater);
    expect(preview3h.clampedSeconds).toBe(3 * 3600);
    expect(preview3h.isCapped).toBe(false);
    expect(preview3h.phase).toBe(2);
    expect(preview3h.goldEarned).toBe(preview3h.rates.goldPerHour * 3);
    expect(preview3h.gemEarned).toBe(preview3h.rates.gemPerHour * 3);

    // 20 hours offline -> capped at 12 hours (Phase 4)
    const twentyHoursLater = start + 20 * 3600 * 1000;
    const preview20h = calculateAfkPreview(save, data, twentyHoursLater);
    expect(preview20h.clampedSeconds).toBe(12 * 3600);
    expect(preview20h.isCapped).toBe(true);
    expect(preview20h.phase).toBe(4);
    expect(preview20h.goldEarned).toBe(preview20h.rates.goldPerHour * 12);
    expect(preview20h.gemEarned).toBe(preview20h.rates.gemPerHour * 12);
  });

  it('increases AFK rate as highest cleared stage progresses, grants Gold+Gem only, and clears red dot after claim', () => {
    const start = new Date(2026, 10, 28, 0, 0, 0).getTime();
    const save0 = createDefaultSave(start);
    const baseRates = getAfkRates(save0, data);

    const saveProg = {
      ...save0,
      stageProgress: {
        highestClearedStageId: '1-5',
        clearedStageIds: ['1-1', '1-2', '1-3', '1-4', '1-5'],
      },
    };
    const progRates = getAfkRates(saveProg, data);
    expect(progRates.goldPerHour).toBeGreaterThan(baseRates.goldPerHour);
    expect(progRates.gemPerHour).toBeGreaterThan(baseRates.gemPerHour);

    // Claim after 2 hours -> grants Gold + Gem, does not alter playerExp/playerLevel
    const claimAt = start + 2 * 3600 * 1000;
    expect(hasUnclaimedAfkRewards(saveProg, data, claimAt)).toBe(true);
    const res = claimAfkChest(saveProg, data, claimAt);
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.save.currencies.gold).toBe(saveProg.currencies.gold + res.goldEarned);
    expect(res.save.currencies.gem).toBe(saveProg.currencies.gem + res.gemEarned);
    expect(res.save.playerExp).toBe(saveProg.playerExp);
    expect(res.save.playerLevel).toBe(saveProg.playerLevel);

    expect(hasUnclaimedAfkRewards(res.save, data, claimAt)).toBe(false);
    expect(
      hasUnclaimedAfkRewards(
        res.save,
        data,
        claimAt + data.afkConfig.minClaimSeconds * 1000,
      ),
    ).toBe(true);
  });

  it('grants 2 hours of rewards for Quick Battle and enforces daily limit', () => {
    const day1 = new Date(2026, 10, 28, 12, 0, 0).getTime();
    const day2 = new Date(2026, 10, 29, 0, 5, 0).getTime();
    let save = createDefaultSave(day1);

    const maxQb = data.afkConfig.maxQuickBattlePerDay;
    expect(getQuickBattleRemaining(save, data, day1)).toBe(maxQb);

    for (let i = 0; i < maxQb; i++) {
      const res = claimQuickBattle(save, data, day1);
      expect(res.ok).toBe(true);
      if (!res.ok) return;
      expect(res.durationSeconds).toBe(data.afkConfig.quickBattleHours * 3600);
      save = res.save;
    }

    expect(getQuickBattleRemaining(save, data, day1)).toBe(0);
    const extra = claimQuickBattle(save, data, day1);
    expect(extra.ok).toBe(false);

    // Next day resets daily Quick Battle limit
    expect(getQuickBattleRemaining(save, data, day2)).toBe(maxQb);
    const day2Res = claimQuickBattle(save, data, day2);
    expect(day2Res.ok).toBe(true);
  });
});
