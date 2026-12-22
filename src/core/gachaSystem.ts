import type {
  ElementId,
  GachaPoolDef,
  GachaPoolId,
  GameDataBundle,
  HeroDef,
  LegendPoolRewardDef,
  LegendPoolRewardKind,
  RarityId,
} from '../data/types';
import type {
  GearInventorySave,
  OwnedHeroSave,
  SaveData,
} from '../save/saveManager';
import { recordEventAction } from './eventMissions';
import { trackQuestProgress } from './questSystem';

export interface GachaBonusRewardInfo {
  rewardId: string;
  kind: LegendPoolRewardKind;
  nama: string;
  amount: number;
  heroId?: string;
  heroName?: string;
}

export interface GachaPullResultItem {
  hero?: HeroDef;
  rarity: RarityId;
  isDuplicate: boolean;
  fragmentsAdded: number;
  bonusReward?: GachaBonusRewardInfo;
}

export type GachaPullOutcome =
  | {
      ok: true;
      save: SaveData;
      results: GachaPullResultItem[];
    }
  | {
      ok: false;
      reason: string;
    };

const RARITY_ORDER: RarityId[] = ['common', 'uncommon', 'rare', 'epic', 'legend'];

function isRareOrHigher(rarity: RarityId): boolean {
  return rarity === 'rare' || rarity === 'epic' || rarity === 'legend';
}

export function isGachaPoolUnlocked(
  _pool: GachaPoolDef,
  _save: SaveData,
): boolean {
  return true;
}

export function getPoolHeroes(
  pool: GachaPoolDef,
  data: GameDataBundle,
): HeroDef[] {
  if (!pool.heroIds || pool.heroIds.length === 0) {
    return data.heroes.heroes;
  }
  const allowed = new Set(pool.heroIds);
  return data.heroes.heroes.filter((h) => allowed.has(h.id));
}

export function getPoolRates(
  pool: GachaPoolDef,
  data: GameDataBundle,
): { rarity: RarityId; rate: number }[] {
  return RARITY_ORDER.map((r) => {
    const baseRate =
      data.rarity.rarities.find((def) => def.id === r)?.gachaRate ?? 0;
    const rate = pool.rateOverrides ? pool.rateOverrides[r] : baseRate;
    return { rarity: r, rate };
  });
}

export function rollRarityFromRates(
  rates: { rarity: RarityId; rate: number }[],
  rng: () => number,
): RarityId {
  const total = rates.reduce((sum, item) => sum + item.rate, 0);
  const roll = rng() * total;
  let acc = 0;
  for (const item of rates) {
    acc += item.rate;
    if (roll < acc) {
      return item.rarity;
    }
  }
  return rates[rates.length - 1].rarity;
}

function pickHeroForPull(
  rarity: RarityId,
  pool: GachaPoolDef,
  focusElement: ElementId | undefined,
  data: GameDataBundle,
  rng: () => number,
): HeroDef {
  const poolHeroes = getPoolHeroes(pool, data);
  let candidates = poolHeroes.filter((h) => h.rarity === rarity);

  if (candidates.length === 0) {
    const fallbackOrder: RarityId[] = ['epic', 'rare', 'uncommon', 'common'];
    for (const r of fallbackOrder) {
      const alt = poolHeroes.filter((h) => h.rarity === r);
      if (alt.length > 0) {
        candidates = alt;
        break;
      }
    }
  }

  if (pool.id === 'element' && focusElement) {
    const exactMatch = candidates.filter((h) => h.element === focusElement);
    if (exactMatch.length > 0) {
      candidates = exactMatch;
    } else if (rarity === 'common' || rarity === 'uncommon') {
      const elementHeroes = poolHeroes.filter((h) => h.element === focusElement);
      if (elementHeroes.length > 0) {
        candidates = elementHeroes;
      }
    }
  }

  const idx = Math.min(
    candidates.length - 1,
    Math.floor(rng() * candidates.length),
  );
  return candidates[idx];
}

export interface PerformGachaOptions {
  save: SaveData;
  data: GameDataBundle;
  poolId: GachaPoolId;
  count: 1 | 10;
  currency: 'ticket' | 'gem' | 'legendTicket';
  focusElement?: ElementId;
  rng?: () => number;
}

function rollLegendPoolReward(
  rewards: LegendPoolRewardDef[],
  rng: () => number,
): LegendPoolRewardDef {
  const total = rewards.reduce((sum, r) => sum + r.rate, 0);
  const roll = rng() * total;
  let acc = 0;
  for (const reward of rewards) {
    acc += reward.rate;
    if (roll < acc) {
      return reward;
    }
  }
  return rewards[rewards.length - 1];
}

function pickLegendPoolHero(
  candidateIds: string[],
  ownedHeroes: OwnedHeroSave[],
  data: GameDataBundle,
  rng: () => number,
): HeroDef {
  const ownedSet = new Set(ownedHeroes.map((h) => h.heroId));
  const unownedIds = candidateIds.filter((id) => !ownedSet.has(id));
  const poolIds = unownedIds.length > 0 ? unownedIds : candidateIds;
  const idx = Math.min(poolIds.length - 1, Math.floor(rng() * poolIds.length));
  const chosenId = poolIds[idx];
  return data.heroes.heroes.find((h) => h.id === chosenId)!;
}

function performLegendPoolPull(
  save: SaveData,
  data: GameDataBundle,
  pool: GachaPoolDef,
  count: 1 | 10,
  cost: number,
  rng: () => number,
): GachaPullOutcome {
  const cfg = data.gachaConfig;
  const rewards = cfg.legendPoolRewards;
  const heroRewardDef = rewards.find((r) => r.kind === 'hero')!;
  const poolHeroIds =
    pool.heroIds && pool.heroIds.length > 0
      ? pool.heroIds
      : heroRewardDef.heroIds ?? ['dawn_vanguard', 'void_reaper'];

  let legendPoolPullsSinceLegend =
    save.gachaPity?.legendPoolPullsSinceLegend ?? 0;

  const nextCurrencies = {
    ...save.currencies,
    legendTicket: save.currencies.legendTicket - cost,
  };
  const nextHeroes: OwnedHeroSave[] = save.heroes.map((h) => ({ ...h }));
  const nextGears: GearInventorySave[] = (save.gears ?? []).map((g) => ({
    ...g,
  }));
  const results: GachaPullResultItem[] = [];

  for (let i = 0; i < count; i++) {
    legendPoolPullsSinceLegend++;

    const reward =
      legendPoolPullsSinceLegend >= cfg.legendPoolPityPulls
        ? heroRewardDef
        : rollLegendPoolReward(rewards, rng);

    if (reward.kind === 'hero') {
      legendPoolPullsSinceLegend = 0;
      const hero = pickLegendPoolHero(poolHeroIds, nextHeroes, data, rng);
      const existing = nextHeroes.find((h) => h.heroId === hero.id);

      if (existing) {
        const frags = cfg.duplicateFragmentsByRarity[hero.rarity];
        existing.fragments += frags;
        results.push({
          hero,
          rarity: hero.rarity,
          isDuplicate: true,
          fragmentsAdded: frags,
        });
      } else {
        nextHeroes.push({
          heroId: hero.id,
          level: 1,
          skillLevel: 1,
          fragments: 0,
        });
        results.push({
          hero,
          rarity: hero.rarity,
          isDuplicate: false,
          fragmentsAdded: 0,
        });
      }
    } else if (reward.kind === 'legendFragment') {
      const fragIds = reward.heroIds ?? poolHeroIds;
      const idx = Math.min(fragIds.length - 1, Math.floor(rng() * fragIds.length));
      const targetId = fragIds[idx];
      const targetHero = data.heroes.heroes.find((h) => h.id === targetId);
      const existing = nextHeroes.find((h) => h.heroId === targetId);

      if (existing) {
        existing.fragments += reward.amount;
      } else {
        nextHeroes.push({
          heroId: targetId,
          level: 1,
          skillLevel: 1,
          fragments: reward.amount,
        });
      }

      results.push({
        rarity: reward.rarity,
        isDuplicate: false,
        fragmentsAdded: reward.amount,
        bonusReward: {
          rewardId: reward.id,
          kind: reward.kind,
          nama: reward.nama,
          amount: reward.amount,
          heroId: targetId,
          heroName: targetHero?.nama ?? targetId,
        },
      });
    } else {
      if (reward.kind === 'expMaterial') {
        nextCurrencies.expMaterial += reward.amount;
      } else if (reward.kind === 'gold') {
        nextCurrencies.gold += reward.amount;
      } else if (reward.kind === 'gachaTicket') {
        nextCurrencies.gachaTicket += reward.amount;
      } else if (reward.kind === 'gem') {
        nextCurrencies.gem += reward.amount;
      } else if (reward.kind === 'gearMaterial') {
        const gearId = 'material_gear';
        const existingGear = nextGears.find((g) => g.id === gearId);
        if (existingGear) {
          existingGear.count += reward.amount;
        } else {
          nextGears.push({
            id: gearId,
            nama: reward.nama,
            rarity: reward.rarity,
            count: reward.amount,
          });
        }
      }

      results.push({
        rarity: reward.rarity,
        isDuplicate: false,
        fragmentsAdded: 0,
        bonusReward: {
          rewardId: reward.id,
          kind: reward.kind,
          nama: reward.nama,
          amount: reward.amount,
        },
      });
    }
  }

  const legendSave: SaveData = {
    ...save,
    currencies: nextCurrencies,
    heroes: nextHeroes,
    gears: nextGears,
    gachaPity: {
      pullsSinceEpic: save.gachaPity?.pullsSinceEpic ?? 0,
      pullsSinceLegend: save.gachaPity?.pullsSinceLegend ?? 0,
      legendPoolPullsSinceLegend,
    },
  };

  return {
    ok: true,
    save: recordEventAction(
      trackQuestProgress(legendSave, 'gacha_pull', count),
      'summon',
      count,
      data,
      { poolId: pool.id },
    ),
    results,
  };
}

/**
 * Executes 1x or 10x gacha pull with pity (Epic=10, Legend=80),
 * 10x Rare+ guarantee, and duplicate-to-fragment conversion.
 */
export function performGachaPull(options: PerformGachaOptions): GachaPullOutcome {
  const {
    save,
    data,
    poolId,
    count,
    currency,
    focusElement,
    rng = Math.random,
  } = options;

  const cfg = data.gachaConfig;
  const pool = cfg.pools.find((p) => p.id === poolId);
  if (!pool) {
    return { ok: false, reason: 'Pool gacha tidak ditemukan.' };
  }

  const isLegendTicketPool = pool.pullCurrency === 'legendTicket';

  if (isLegendTicketPool && currency !== 'legendTicket') {
    return {
      ok: false,
      reason: 'Pool Legenda hanya dapat ditarik menggunakan Tiket Legenda.',
    };
  }
  if (!isLegendTicketPool && currency === 'legendTicket') {
    return {
      ok: false,
      reason: 'Tiket Legenda hanya dapat digunakan di Pool Legenda.',
    };
  }

  const cost =
    currency === 'legendTicket'
      ? cfg.legendTicketCostPerPull * count
      : currency === 'ticket'
        ? cfg.ticketCostPerPull * count
        : cfg.gemCostPerPull * count;

  if (currency === 'legendTicket' && save.currencies.legendTicket < cost) {
    return { ok: false, reason: `Tiket Legenda tidak cukup (butuh ${cost}).` };
  }
  if (currency === 'ticket' && save.currencies.gachaTicket < cost) {
    return { ok: false, reason: `Ticket tidak cukup (butuh ${cost}).` };
  }
  if (currency === 'gem' && save.currencies.gem < cost) {
    return { ok: false, reason: `Gem tidak cukup (butuh ${cost}).` };
  }

  if (pool.id === 'legend') {
    return performLegendPoolPull(save, data, pool, count, cost, rng);
  }

  const rates = getPoolRates(pool, data);
  const legendPityEnabled = pool.legendPityEnabled ?? true;
  let pullsSinceEpic = save.gachaPity?.pullsSinceEpic ?? 0;
  let pullsSinceLegend = save.gachaPity?.pullsSinceLegend ?? 0;
  let hasRarePlusInBatch = false;

  const nextHeroes: OwnedHeroSave[] = save.heroes.map((h) => ({ ...h }));
  const results: GachaPullResultItem[] = [];

  for (let i = 0; i < count; i++) {
    pullsSinceEpic++;
    if (legendPityEnabled) {
      pullsSinceLegend++;
    }

    let rarity = rollRarityFromRates(rates, rng);

    if (legendPityEnabled && pullsSinceLegend >= cfg.legendPityPulls) {
      rarity = 'legend';
    } else if (
      pullsSinceEpic >= cfg.epicPityPulls &&
      rarity !== 'epic' &&
      rarity !== 'legend'
    ) {
      rarity = 'epic';
    }

    if (
      count === 10 &&
      i === 9 &&
      !hasRarePlusInBatch &&
      !isRareOrHigher(rarity)
    ) {
      rarity = 'rare';
    }

    if (isRareOrHigher(rarity)) {
      hasRarePlusInBatch = true;
    }

    const hero = pickHeroForPull(rarity, pool, focusElement, data, rng);

    if (hero.rarity === 'legend') {
      pullsSinceLegend = 0;
      pullsSinceEpic = 0;
    } else if (hero.rarity === 'epic') {
      pullsSinceEpic = 0;
    }
    const existing = nextHeroes.find((h) => h.heroId === hero.id);

    if (existing) {
      const frags = cfg.duplicateFragmentsByRarity[hero.rarity];
      existing.fragments += frags;
      results.push({
        hero,
        rarity: hero.rarity,
        isDuplicate: true,
        fragmentsAdded: frags,
      });
    } else {
      nextHeroes.push({
        heroId: hero.id,
        level: 1,
        skillLevel: 1,
        fragments: 0,
      });
      results.push({
        hero,
        rarity: hero.rarity,
        isDuplicate: false,
        fragmentsAdded: 0,
      });
    }
  }

  const nextSave: SaveData = {
    ...save,
    currencies: {
      ...save.currencies,
      gachaTicket:
        currency === 'ticket'
          ? save.currencies.gachaTicket - cost
          : save.currencies.gachaTicket,
      legendTicket:
        currency === 'legendTicket'
          ? save.currencies.legendTicket - cost
          : save.currencies.legendTicket,
      gem:
        currency === 'gem' ? save.currencies.gem - cost : save.currencies.gem,
    },
    heroes: nextHeroes,
    gachaPity: {
      pullsSinceEpic,
      pullsSinceLegend,
      legendPoolPullsSinceLegend:
        save.gachaPity?.legendPoolPullsSinceLegend ?? 0,
    },
  };

  return {
    ok: true,
    save: recordEventAction(
      trackQuestProgress(nextSave, 'gacha_pull', count),
      'summon',
      count,
      data,
      { poolId: pool.id },
    ),
    results,
  };
}
