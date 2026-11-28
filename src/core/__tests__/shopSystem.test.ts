import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../data/loader';
import { createDefaultSave } from '../../save/saveManager';
import {
  buyDailyShopItem,
  buyRegularShopItem,
  ensureDailyShopState,
  getLocalDateKey,
  hasUnclaimedDailyShopFreeItem,
  refreshDailyShopManual,
} from '../shopSystem';

const data = loadGameData();

describe('Shop System — Daily Reset, Free Item & Refresh Limit', () => {
  it('resets daily shop at 00:00 local date change and replaces unbought items', () => {
    const day1 = new Date(2026, 10, 28, 23, 50, 0).getTime();
    const day2 = new Date(2026, 10, 29, 0, 5, 0).getTime();

    const save0 = createDefaultSave(day1);
    const init = ensureDailyShopState(save0, data, day1, () => 0.1);
    expect(init.didReset).toBe(true);
    expect(init.save.dailyShop?.items.length).toBe(data.shopConfig.dailyItemCount);
    expect(init.save.dailyShop?.lastResetDate).toBe(getLocalDateKey(day1));

    // Claim free item on day 1 -> red dot disappears
    expect(hasUnclaimedDailyShopFreeItem(init.save, data, day1)).toBe(true);
    const claimRes = buyDailyShopItem(init.save, 0, data, day1);
    expect(claimRes.ok).toBe(true);
    if (!claimRes.ok) return;
    expect(hasUnclaimedDailyShopFreeItem(claimRes.save, data, day1)).toBe(false);

    // Cross midnight to day 2 -> resets purchased flags, manualRefreshCount, and brings back free item
    const nextDay = ensureDailyShopState(claimRes.save, data, day2, () => 0.9);
    expect(nextDay.didReset).toBe(true);
    expect(nextDay.save.dailyShop?.lastResetDate).toBe(getLocalDateKey(day2));
    expect(nextDay.save.dailyShop?.manualRefreshCount).toBe(0);
    expect(nextDay.save.dailyShop?.items.every((i) => !i.purchased)).toBe(true);
    expect(hasUnclaimedDailyShopFreeItem(nextDay.save, data, day2)).toBe(true);
  });

  it('enforces max 3 manual refreshes per day and deducts Gem per refresh', () => {
    const now = new Date(2026, 10, 28, 12, 0, 0).getTime();
    let save = createDefaultSave(now);
    save.currencies.gem = 500;
    save = ensureDailyShopState(save, data, now).save;

    for (let i = 1; i <= data.shopConfig.maxManualRefreshPerDay; i++) {
      const res = refreshDailyShopManual(save, data, now);
      expect(res.ok).toBe(true);
      if (!res.ok) return;
      save = res.save;
      expect(save.dailyShop?.manualRefreshCount).toBe(i);
    }

    expect(save.currencies.gem).toBe(
      500 - data.shopConfig.maxManualRefreshPerDay * data.shopConfig.manualRefreshGemCost,
    );

    // 4th manual refresh on the same day must be rejected
    const fourth = refreshDailyShopManual(save, data, now);
    expect(fourth.ok).toBe(false);
  });

  it('prevents re-claiming free item after manual refreshes (3x) and F5 reload, then unlocks on next day', () => {
    const day1 = new Date(2026, 10, 28, 10, 0, 0).getTime();
    const day2 = new Date(2026, 10, 29, 0, 1, 0).getTime();

    let save = createDefaultSave(day1);
    save.currencies.gem = 500;
    save = ensureDailyShopState(save, data, day1).save;

    const initialFreeItem = save.dailyShop!.items[0];
    expect(initialFreeItem.currency).toBe('free');

    // Claim free item once
    const claimRes = buyDailyShopItem(save, 0, data, day1);
    expect(claimRes.ok).toBe(true);
    if (!claimRes.ok) return;
    save = claimRes.save;
    expect(save.dailyShop?.freeClaimedDate).toBe(getLocalDateKey(day1));
    expect(hasUnclaimedDailyShopFreeItem(save, data, day1)).toBe(false);

    // Refresh 3x on the same day: free slot stays the same, stays purchased, and cannot be claimed again
    for (let i = 0; i < 3; i++) {
      const ref = refreshDailyShopManual(save, data, day1);
      expect(ref.ok).toBe(true);
      if (!ref.ok) return;
      save = ref.save;

      expect(save.dailyShop!.items[0].templateId).toBe(initialFreeItem.templateId);
      expect(save.dailyShop!.items[0].purchased).toBe(true);
      expect(hasUnclaimedDailyShopFreeItem(save, data, day1)).toBe(false);

      const reClaim = buyDailyShopItem(save, 0, data, day1);
      expect(reClaim.ok).toBe(false);
    }

    // Simulate F5 reload on same day via JSON round-trip
    const reloadedSave = JSON.parse(JSON.stringify(save)) as typeof save;
    const afterReload = ensureDailyShopState(reloadedSave, data, day1);
    expect(afterReload.didReset).toBe(false);
    expect(afterReload.save.dailyShop?.items[0].purchased).toBe(true);
    expect(hasUnclaimedDailyShopFreeItem(afterReload.save, data, day1)).toBe(false);

    // Next day at 00:01 -> resets freeClaimedDate and allows claiming again
    const nextDay = ensureDailyShopState(afterReload.save, data, day2);
    expect(nextDay.didReset).toBe(true);
    expect(nextDay.save.dailyShop?.freeClaimedDate).toBeNull();
    expect(hasUnclaimedDailyShopFreeItem(nextDay.save, data, day2)).toBe(true);

    const claimDay2 = buyDailyShopItem(nextDay.save, 0, data, day2);
    expect(claimDay2.ok).toBe(true);
  });

  it('supports purchasing regular shop items with Gold or Gem', () => {
    const save = createDefaultSave(1700000000000);
    const firstReg = data.shopConfig.regularItems[0];
    const res = buyRegularShopItem(save, firstReg.templateId, data);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.save.currencies.gold).toBe(save.currencies.gold - firstReg.price);
    expect(res.save.currencies.expMaterial).toBe(
      save.currencies.expMaterial + firstReg.amount,
    );
  });
});
