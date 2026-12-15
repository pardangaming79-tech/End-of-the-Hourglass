import type {
  ElementId,
  GachaPoolDef,
  GachaPoolId,
  GameDataBundle,
  HeroDef,
  RarityId,
} from '../data/types';
import type { OwnedHeroSave, SaveData } from '../save/saveManager';
import { trackQuestProgress } from './questSystem';

export interface GachaPullResultItem {
  hero: HeroDef;
  rarity: RarityId;
  isDuplicate: boolean;
  fragmentsAdded: number;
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
  pool: GachaPoolDef,
  save: SaveData,
): boolean {
  if (!pool.requiredClearedStageId) {
    return true;
  }
  return save.stageProgress.clearedStageIds.includes(pool.requiredClearedStageId);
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
  poolId: GachaPoolId,
  focusElement: ElementId | undefined,
  data: GameDataBundle,
  rng: () => number,
): HeroDef {
  const allHeroes = data.heroes.heroes;
  let candidates = allHeroes.filter((h) => h.rarity === rarity);

  if (poolId === 'element' && focusElement) {
    const exactMatch = candidates.filter((h) => h.element === focusElement);
    if (exactMatch.length > 0) {
      candidates = exactMatch;
    } else if (rarity === 'common' || rarity === 'uncommon') {
      const elementHeroes = allHeroes.filter((h) => h.element === focusElement);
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
  currency: 'ticket' | 'gem';
  focusElement?: ElementId;
  rng?: () => number;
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

  if (!isGachaPoolUnlocked(pool, save)) {
    return {
      ok: false,
      reason: `Pool terkunci. Selesaikan stage ${pool.requiredClearedStageId} terlebih dahulu.`,
    };
  }

  const cost =
    currency === 'ticket'
      ? cfg.ticketCostPerPull * count
      : cfg.gemCostPerPull * count;

  if (currency === 'ticket' && save.currencies.gachaTicket < cost) {
    return { ok: false, reason: `Ticket tidak cukup (butuh ${cost}).` };
  }
  if (currency === 'gem' && save.currencies.gem < cost) {
    return { ok: false, reason: `Gem tidak cukup (butuh ${cost}).` };
  }

  const rates = getPoolRates(pool, data);
  let pullsSinceEpic = save.gachaPity?.pullsSinceEpic ?? 0;
  let pullsSinceLegend = save.gachaPity?.pullsSinceLegend ?? 0;
  let hasRarePlusInBatch = false;

  const nextHeroes: OwnedHeroSave[] = save.heroes.map((h) => ({ ...h }));
  const results: GachaPullResultItem[] = [];

  for (let i = 0; i < count; i++) {
    pullsSinceEpic++;
    pullsSinceLegend++;

    let rarity = rollRarityFromRates(rates, rng);

    if (pullsSinceLegend >= cfg.legendPityPulls) {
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

    if (rarity === 'legend') {
      pullsSinceLegend = 0;
      pullsSinceEpic = 0;
    } else if (rarity === 'epic') {
      pullsSinceEpic = 0;
    }

    const hero = pickHeroForPull(rarity, poolId, focusElement, data, rng);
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
      gem:
        currency === 'gem' ? save.currencies.gem - cost : save.currencies.gem,
    },
    heroes: nextHeroes,
    gachaPity: {
      pullsSinceEpic,
      pullsSinceLegend,
    },
  };

  return {
    ok: true,
    save: trackQuestProgress(nextSave, 'gacha_pull', count),
    results,
  };
}
