import type { GameDataBundle, ShopItemTemplate } from '../data/types';
import type { DailyShopItemSave, SaveData } from '../save/saveManager';
import { addPlayerExp } from './powerCalculator';
import { trackQuestProgress } from './questSystem';

export function getLocalDateKey(now: number = Date.now()): string {
  const d = new Date(now);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function pickRandom<T>(arr: readonly T[], rng: () => number): T {
  const idx = Math.min(arr.length - 1, Math.floor(rng() * arr.length));
  return arr[idx];
}

function shuffleWithRng<T>(arr: readonly T[], rng: () => number): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function generatePaidItems(
  data: GameDataBundle,
  rng: () => number,
  startSlotIndex: number = 1,
): DailyShopItemSave[] {
  const cfg = data.shopConfig;
  const paidCount = Math.max(0, cfg.dailyItemCount - 1);
  const shuffledPaid = shuffleWithRng(cfg.dailyPaidPool, rng).slice(0, paidCount);

  return shuffledPaid.map((tpl, idx) => ({
    slotIndex: startSlotIndex + idx,
    templateId: tpl.templateId,
    nama: tpl.nama,
    rewardType: tpl.rewardType,
    heroId: tpl.heroId,
    amount: tpl.amount,
    currency: tpl.currency,
    price: tpl.price,
    purchased: false,
  }));
}

function generateDailyItems(
  data: GameDataBundle,
  rng: () => number,
): DailyShopItemSave[] {
  const cfg = data.shopConfig;
  const freeItem = pickRandom(cfg.dailyFreePool, rng);
  const freeSlot: DailyShopItemSave = {
    slotIndex: 0,
    templateId: freeItem.templateId,
    nama: freeItem.nama,
    rewardType: freeItem.rewardType,
    heroId: freeItem.heroId,
    amount: freeItem.amount,
    currency: freeItem.currency,
    price: freeItem.price,
    purchased: false,
  };
  return [freeSlot, ...generatePaidItems(data, rng, 1)];
}

/**
 * Ensures the daily shop is initialized and resets it at 00:00 local date change.
 */
export function ensureDailyShopState(
  save: SaveData,
  data: GameDataBundle,
  now: number = Date.now(),
  rng: () => number = Math.random,
): { save: SaveData; didReset: boolean } {
  const todayKey = getLocalDateKey(now);
  if (save.dailyShop && save.dailyShop.lastResetDate === todayKey) {
    return { save, didReset: false };
  }

  const nextSave: SaveData = {
    ...save,
    dailyShop: {
      lastResetDate: todayKey,
      freeClaimedDate: null,
      manualRefreshCount: 0,
      items: generateDailyItems(data, rng),
    },
  };
  return { save: nextSave, didReset: true };
}

/**
 * Returns true if the Lobby red dot for Toko Harian should be shown
 * (i.e. daily free item has not been claimed today).
 */
export function hasUnclaimedDailyShopFreeItem(
  save: SaveData,
  data: GameDataBundle,
  now: number = Date.now(),
): boolean {
  const todayKey = getLocalDateKey(now);
  if (!save.dailyShop || save.dailyShop.lastResetDate !== todayKey) {
    return data.shopConfig.dailyFreePool.length > 0;
  }
  if (save.dailyShop.freeClaimedDate === todayKey) {
    return false;
  }
  return save.dailyShop.items.some(
    (item) => item.currency === 'free' && !item.purchased,
  );
}

function applyShopReward(
  save: SaveData,
  item: Pick<ShopItemTemplate, 'rewardType' | 'heroId' | 'amount'>,
): SaveData {
  const currencies = { ...save.currencies };
  const heroes = save.heroes.map((h) => ({ ...h }));

  let gainedPlayerExp = 0;
  if (item.rewardType === 'gold') {
    currencies.gold += item.amount;
  } else if (item.rewardType === 'expMaterial') {
    gainedPlayerExp = item.amount;
  } else if (item.rewardType === 'gachaTicket') {
    currencies.gachaTicket += item.amount;
  } else if (item.rewardType === 'fragment' && item.heroId) {
    const existing = heroes.find((h) => h.heroId === item.heroId);
    if (existing) {
      existing.fragments += item.amount;
    } else {
      heroes.push({
        heroId: item.heroId,
        level: 1,
        skillLevel: 1,
        fragments: item.amount,
      });
    }
  }

  const nextSave: SaveData = { ...save, currencies, heroes };
  return gainedPlayerExp > 0 ? addPlayerExp(nextSave, gainedPlayerExp).save : nextSave;
}

export type ShopActionResult =
  | { ok: true; save: SaveData; message: string }
  | { ok: false; reason: string };

export function buyDailyShopItem(
  save: SaveData,
  slotIndex: number,
  data: GameDataBundle,
  now: number = Date.now(),
): ShopActionResult {
  const todayKey = getLocalDateKey(now);
  const { save: synced } = ensureDailyShopState(save, data, now);
  const daily = synced.dailyShop!;
  const item = daily.items.find((i) => i.slotIndex === slotIndex);
  if (!item) {
    return { ok: false, reason: 'Item tidak ditemukan.' };
  }
  if (item.purchased || (item.currency === 'free' && daily.freeClaimedDate === todayKey)) {
    return { ok: false, reason: 'Item sudah dibeli.' };
  }

  if (item.currency === 'gold' && synced.currencies.gold < item.price) {
    return { ok: false, reason: `Gold tidak cukup (butuh ${item.price}).` };
  }
  if (item.currency === 'gem' && synced.currencies.gem < item.price) {
    return { ok: false, reason: `Gem tidak cukup (butuh ${item.price}).` };
  }

  let nextSave = applyShopReward(synced, item);
  if (item.currency === 'gold') {
    nextSave = {
      ...nextSave,
      currencies: {
        ...nextSave.currencies,
        gold: nextSave.currencies.gold - item.price,
      },
    };
  } else if (item.currency === 'gem') {
    nextSave = {
      ...nextSave,
      currencies: {
        ...nextSave.currencies,
        gem: nextSave.currencies.gem - item.price,
      },
    };
  }

  nextSave = {
    ...nextSave,
    dailyShop: {
      ...daily,
      freeClaimedDate: item.currency === 'free' ? todayKey : daily.freeClaimedDate,
      items: daily.items.map((i) =>
        i.slotIndex === slotIndex ? { ...i, purchased: true } : i,
      ),
    },
  };

  return {
    ok: true,
    save: trackQuestProgress(nextSave, 'shop_buy', 1, now),
    message: `Berhasil mendapatkan ${item.nama}!`,
  };
}

export function refreshDailyShopManual(
  save: SaveData,
  data: GameDataBundle,
  now: number = Date.now(),
  rng: () => number = Math.random,
): ShopActionResult {
  const todayKey = getLocalDateKey(now);
  const { save: synced } = ensureDailyShopState(save, data, now, rng);
  const daily = synced.dailyShop!;
  const cfg = data.shopConfig;

  if (daily.manualRefreshCount >= cfg.maxManualRefreshPerDay) {
    return {
      ok: false,
      reason: `Batas refresh harian (${cfg.maxManualRefreshPerDay}x) sudah tercapai.`,
    };
  }
  if (synced.currencies.gem < cfg.manualRefreshGemCost) {
    return {
      ok: false,
      reason: `Gem tidak cukup (butuh ${cfg.manualRefreshGemCost} Gem).`,
    };
  }

  // Keep the free item slot untouched (preserving its claimed state) and only refresh paid items
  const existingFree = daily.items.find((i) => i.currency === 'free');
  const isFreeClaimed = daily.freeClaimedDate === todayKey;
  const freeSlot: DailyShopItemSave = existingFree
    ? { ...existingFree, slotIndex: 0, purchased: existingFree.purchased || isFreeClaimed }
    : {
        ...generateDailyItems(data, rng)[0],
        purchased: isFreeClaimed,
      };
  const refreshedPaid = generatePaidItems(data, rng, 1);

  const nextSave: SaveData = {
    ...synced,
    currencies: {
      ...synced.currencies,
      gem: synced.currencies.gem - cfg.manualRefreshGemCost,
    },
    dailyShop: {
      ...daily,
      manualRefreshCount: daily.manualRefreshCount + 1,
      items: [freeSlot, ...refreshedPaid],
    },
  };

  return { ok: true, save: nextSave, message: 'Shop Harian berhasil di-refresh!' };
}

export function buyRegularShopItem(
  save: SaveData,
  templateId: string,
  data: GameDataBundle,
): ShopActionResult {
  const item = data.shopConfig.regularItems.find(
    (i) => i.templateId === templateId,
  );
  if (!item) {
    return { ok: false, reason: 'Item toko reguler tidak ditemukan.' };
  }

  if (item.currency === 'gold' && save.currencies.gold < item.price) {
    return { ok: false, reason: `Gold tidak cukup (butuh ${item.price}).` };
  }
  if (item.currency === 'gem' && save.currencies.gem < item.price) {
    return { ok: false, reason: `Gem tidak cukup (butuh ${item.price}).` };
  }

  let nextSave = applyShopReward(save, item);
  if (item.currency === 'gold') {
    nextSave = {
      ...nextSave,
      currencies: {
        ...nextSave.currencies,
        gold: nextSave.currencies.gold - item.price,
      },
    };
  } else if (item.currency === 'gem') {
    nextSave = {
      ...nextSave,
      currencies: {
        ...nextSave.currencies,
        gem: nextSave.currencies.gem - item.price,
      },
    };
  }

  return {
    ok: true,
    save: trackQuestProgress(nextSave, 'shop_buy', 1),
    message: `Berhasil membeli ${item.nama}!`,
  };
}
