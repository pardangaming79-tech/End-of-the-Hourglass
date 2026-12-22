import type {
  EventShopConfigData,
  EventShopItemDef,
  GameDataBundle,
  GameEventDef,
} from '../data/types';
import type {
  GearInventorySave,
  OwnedHeroSave,
  SaveData,
} from '../save/saveManager';
import { getEventNow, getEventStatus } from './eventSystem';
import { getEventTokenBalance } from './eventTower';

export type EventShopState =
  | {
      open: true;
      inGracePeriod: boolean;
      graceDaysRemaining: number;
    }
  | {
      open: false;
      reason: 'upcoming' | 'closed';
      graceDaysRemaining: 0;
    };

export type EventShopPurchaseOutcome =
  | {
      ok: true;
      save: SaveData;
      item: EventShopItemDef;
      purchasedCount: number;
      remainingTokens: number;
    }
  | {
      ok: false;
      reason: string;
    };

export function getEventShopState(
  event: GameEventDef,
  shopCfg: EventShopConfigData,
  nowMs: number = getEventNow(),
): EventShopState {
  const status = getEventStatus(event, nowMs);
  if (status === 'upcoming') {
    return { open: false, reason: 'upcoming', graceDaysRemaining: 0 };
  }
  if (status === 'active') {
    return {
      open: true,
      inGracePeriod: false,
      graceDaysRemaining: shopCfg.shopGraceDays,
    };
  }

  const endMs = Date.parse(event.endDate);
  const graceEndMs = endMs + shopCfg.shopGraceDays * 86400 * 1000;
  if (nowMs <= graceEndMs) {
    const daysLeft = Math.max(
      1,
      Math.ceil((graceEndMs - nowMs) / (86400 * 1000)),
    );
    return {
      open: true,
      inGracePeriod: true,
      graceDaysRemaining: daysLeft,
    };
  }

  return { open: false, reason: 'closed', graceDaysRemaining: 0 };
}

export function getEventShopPurchasedCount(
  save: SaveData,
  eventId: string,
  itemId: string,
): number {
  return save.eventShopPurchases?.[eventId]?.[itemId] ?? 0;
}

export function purchaseEventShopItem(
  save: SaveData,
  eventId: string,
  itemId: string,
  data: GameDataBundle,
  nowMs: number = getEventNow(),
): EventShopPurchaseOutcome {
  const ev = data.events.events.find((e) => e.id === eventId);
  const shopCfg = data.eventShop;
  if (!ev || shopCfg.eventId !== eventId) {
    return { ok: false, reason: 'Toko event tidak ditemukan.' };
  }

  const shopState = getEventShopState(ev, shopCfg, nowMs);
  if (!shopState.open) {
    return {
      ok: false,
      reason:
        shopState.reason === 'upcoming'
          ? 'Toko belum dibuka karena event belum dimulai.'
          : 'Toko event sudah ditutup.',
    };
  }

  const item = shopCfg.items.find((i) => i.id === itemId);
  if (!item) {
    return { ok: false, reason: 'Item tidak ditemukan di toko event.' };
  }

  const purchased = getEventShopPurchasedCount(save, eventId, itemId);
  if (purchased >= item.maxPurchases) {
    return { ok: false, reason: 'Batas pembelian item ini sudah habis.' };
  }

  const currentTokens = getEventTokenBalance(save, eventId);
  if (currentTokens < item.price) {
    return {
      ok: false,
      reason: `Token Gerhana tidak cukup (butuh ${item.price}).`,
    };
  }

  const nextCurrencies = { ...save.currencies };
  const nextHeroes: OwnedHeroSave[] = save.heroes.map((h) => ({ ...h }));
  const nextGears: GearInventorySave[] = (save.gears ?? []).map((g) => ({
    ...g,
  }));

  if (item.rewardType === 'legendTicket') {
    nextCurrencies.legendTicket += item.amount;
  } else if (item.rewardType === 'gachaTicket') {
    nextCurrencies.gachaTicket += item.amount;
  } else if (item.rewardType === 'gem') {
    nextCurrencies.gem += item.amount;
  } else if (item.rewardType === 'gold') {
    nextCurrencies.gold += item.amount;
  } else if (item.rewardType === 'expMaterial') {
    nextCurrencies.expMaterial += item.amount;
  } else if (item.rewardType === 'gearMaterial') {
    const gearId = 'material_gear';
    const existingGear = nextGears.find((g) => g.id === gearId);
    if (existingGear) {
      existingGear.count += item.amount;
    } else {
      nextGears.push({
        id: gearId,
        nama: item.nama,
        rarity: 'rare',
        count: item.amount,
      });
    }
  } else if (item.rewardType === 'fragment' && item.heroId) {
    const existingHero = nextHeroes.find((h) => h.heroId === item.heroId);
    if (existingHero) {
      existingHero.fragments += item.amount;
    } else {
      nextHeroes.push({
        heroId: item.heroId,
        level: 1,
        skillLevel: 1,
        fragments: item.amount,
      });
    }
  }

  const remainingTokens = currentTokens - item.price;
  const nextPurchasedCount = purchased + 1;

  const nextSave: SaveData = {
    ...save,
    currencies: nextCurrencies,
    heroes: nextHeroes,
    gears: nextGears,
    eventTokens: {
      ...(save.eventTokens ?? {}),
      [eventId]: remainingTokens,
    },
    eventShopPurchases: {
      ...(save.eventShopPurchases ?? {}),
      [eventId]: {
        ...(save.eventShopPurchases?.[eventId] ?? {}),
        [itemId]: nextPurchasedCount,
      },
    },
  };

  return {
    ok: true,
    save: nextSave,
    item,
    purchasedCount: nextPurchasedCount,
    remainingTokens,
  };
}
