import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../data/loader';
import { createDefaultSave } from '../../save/saveManager';
import {
  getPoolHeroes,
  getPoolRates,
  isGachaPoolUnlocked,
  performGachaPull,
  rollRarityFromRates,
} from '../gachaSystem';

const data = loadGameData();

describe('Gacha System — Rates, Pity, Guarantee & Pool Unlocks', () => {
  it('uses 40/30/20/10/0 rates for standard pool, sums to 100% for every pool, and excludes Legend from standard and element pools', () => {
    for (const pool of data.gachaConfig.pools) {
      const rates = getPoolRates(pool, data);
      const sum = rates.reduce((acc, r) => acc + r.rate, 0);
      expect(sum).toBe(100);
    }

    const stdPool = data.gachaConfig.pools.find((p) => p.id === 'standard')!;
    const stdRates = getPoolRates(stdPool, data);
    expect(stdRates.map((r) => r.rate)).toEqual([40, 30, 20, 10, 0]);

    expect(rollRarityFromRates(stdRates, () => 0.0)).toBe('common');
    expect(rollRarityFromRates(stdRates, () => 0.45)).toBe('uncommon');
    expect(rollRarityFromRates(stdRates, () => 0.75)).toBe('rare');
    expect(rollRarityFromRates(stdRates, () => 0.92)).toBe('epic');
    expect(rollRarityFromRates(stdRates, () => 0.99)).toBe('epic');

    const stdHeroes = getPoolHeroes(stdPool, data);
    expect(stdHeroes.some((h) => h.rarity === 'legend')).toBe(false);
    expect(stdHeroes.some((h) => h.nama === 'Aurelia' || h.nama === 'Nyx')).toBe(false);

    const elPool = data.gachaConfig.pools.find((p) => p.id === 'element')!;
    const elHeroes = getPoolHeroes(elPool, data);
    expect(elHeroes.some((h) => h.rarity === 'legend')).toBe(false);

    const legPool = data.gachaConfig.pools.find((p) => p.id === 'legend')!;
    const legHeroes = getPoolHeroes(legPool, data);
    expect(legHeroes.map((h) => h.id)).toEqual(['dawn_vanguard', 'void_reaper']);
    const legRewardSum = data.gachaConfig.legendPoolRewards.reduce(
      (acc, r) => acc + r.rate,
      0,
    );
    expect(legRewardSum).toBe(100);
  });

  it('never drops Legend and disables Legend pity on standard pool, while keeping Epic pity at 10 and Legend pity at 80 on legend pool', () => {
    let save = createDefaultSave(1700000000000);
    save.currencies.gem = 100000;
    save.gachaPity = { pullsSinceEpic: 9, pullsSinceLegend: 79 };

    // On standard pool, Epic pity triggers at 10, Legend pity does NOT trigger, and pullsSinceLegend stays unchanged
    const stdEpicRes = performGachaPull({
      save,
      data,
      poolId: 'standard',
      count: 1,
      currency: 'gem',
      rng: () => 0.0,
    });
    expect(stdEpicRes.ok).toBe(true);
    if (!stdEpicRes.ok) return;
    expect(stdEpicRes.results[0].rarity).toBe('epic');
    expect(stdEpicRes.save.gachaPity?.pullsSinceEpic).toBe(0);
    expect(stdEpicRes.save.gachaPity?.pullsSinceLegend).toBe(79);

    // High roll on standard pool still cannot produce Legend
    const stdHighRoll = performGachaPull({
      save: stdEpicRes.save,
      data,
      poolId: 'standard',
      count: 10,
      currency: 'gem',
      rng: () => 0.999,
    });
    expect(stdHighRoll.ok).toBe(true);
    if (!stdHighRoll.ok) return;
    expect(stdHighRoll.results.every((r) => r.rarity !== 'legend')).toBe(true);

    // On legend pool, 30-pull pity guarantees Legend hero and resets legendPoolPullsSinceLegend
    save = {
      ...stdEpicRes.save,
      currencies: { ...stdEpicRes.save.currencies, legendTicket: 1 },
      gachaPity: {
        pullsSinceEpic: 9,
        pullsSinceLegend: 0,
        legendPoolPullsSinceLegend: 29,
      },
    };
    const legendRes = performGachaPull({
      save,
      data,
      poolId: 'legend',
      count: 1,
      currency: 'legendTicket',
      rng: () => 0.5,
    });
    expect(legendRes.ok).toBe(true);
    if (!legendRes.ok) return;
    expect(legendRes.results[0].hero).toBeDefined();
    expect(legendRes.results[0].rarity).toBe('legend');
    expect(legendRes.save.gachaPity?.legendPoolPullsSinceLegend).toBe(0);
  });

  it('guarantees at least 1 Rare+ in 10x pull and converts duplicates into fragments', () => {
    const save = createDefaultSave(1700000000000);
    save.currencies.gachaTicket = 10;

    // Roll 0.0 every time -> first 9 are Common (duplicates become fragments), 10th hits Epic pity (Rare+)
    const res = performGachaPull({
      save,
      data,
      poolId: 'standard',
      count: 10,
      currency: 'ticket',
      rng: () => 0.0,
    });
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.save.currencies.gachaTicket).toBe(0);
    expect(res.results.length).toBe(10);
    expect(
      res.results.some((r) => r.rarity === 'rare' || r.rarity === 'epic' || r.rarity === 'legend'),
    ).toBe(true);
    expect(res.results.some((r) => r.isDuplicate && r.fragmentsAdded > 0)).toBe(true);
  });

  it('unlocks Standard, Element, and Legend pools from the start without stage requirements', () => {
    const save = createDefaultSave(1700000000000);
    save.currencies.gachaTicket = 2;
    save.currencies.legendTicket = 1;
    const stdPool = data.gachaConfig.pools.find((p) => p.id === 'standard')!;
    const elPool = data.gachaConfig.pools.find((p) => p.id === 'element')!;
    const legPool = data.gachaConfig.pools.find((p) => p.id === 'legend')!;

    expect(isGachaPoolUnlocked(stdPool, save)).toBe(true);
    expect(isGachaPoolUnlocked(elPool, save)).toBe(true);
    expect(isGachaPoolUnlocked(legPool, save)).toBe(true);

    const elPull = performGachaPull({
      save,
      data,
      poolId: 'element',
      count: 1,
      currency: 'ticket',
      focusElement: 'api',
      rng: () => 0.5,
    });
    expect(elPull.ok).toBe(true);

    const legPull = performGachaPull({
      save,
      data,
      poolId: 'legend',
      count: 1,
      currency: 'legendTicket',
      rng: () => 0.5,
    });
    expect(legPull.ok).toBe(true);
  });

  it('requires Legend Ticket for Legend pool, deducts tickets, and rejects insufficient tickets or Gem/standard ticket', () => {
    const save = createDefaultSave(1700000000000);
    expect(save.currencies.legendTicket).toBe(0);

    // Rejects 1x and 10x when legendTicket is insufficient
    const fail1 = performGachaPull({
      save,
      data,
      poolId: 'legend',
      count: 1,
      currency: 'legendTicket',
      rng: () => 0.5,
    });
    expect(fail1.ok).toBe(false);

    save.currencies.legendTicket = 9;
    const fail10 = performGachaPull({
      save,
      data,
      poolId: 'legend',
      count: 10,
      currency: 'legendTicket',
      rng: () => 0.5,
    });
    expect(fail10.ok).toBe(false);

    // Rejects Gem and normal Ticket on Legend pool
    save.currencies.gem = 10000;
    save.currencies.gachaTicket = 10;
    const failGem = performGachaPull({
      save,
      data,
      poolId: 'legend',
      count: 1,
      currency: 'gem',
      rng: () => 0.5,
    });
    expect(failGem.ok).toBe(false);

    const failTicket = performGachaPull({
      save,
      data,
      poolId: 'legend',
      count: 1,
      currency: 'ticket',
      rng: () => 0.5,
    });
    expect(failTicket.ok).toBe(false);

    // Deducts 1 legendTicket for 1x pull
    save.currencies.legendTicket = 12;
    const ok1 = performGachaPull({
      save,
      data,
      poolId: 'legend',
      count: 1,
      currency: 'legendTicket',
      rng: () => 0.5,
    });
    expect(ok1.ok).toBe(true);
    if (!ok1.ok) return;
    expect(ok1.save.currencies.legendTicket).toBe(11);

    // Deducts 10 legendTickets for 10x pull
    const ok10 = performGachaPull({
      save: ok1.save,
      data,
      poolId: 'legend',
      count: 10,
      currency: 'legendTicket',
      rng: () => 0.5,
    });
    expect(ok10.ok).toBe(true);
    if (!ok10.ok) return;
    expect(ok10.save.currencies.legendTicket).toBe(1);
  });

  it('implements Legend pool 30-pull pity, natural reset, unowned hero priority, duplicate fragments, and side rewards', () => {
    // 1. 29 pulls with non-hero RNG (0.5 -> EXP/Gold) do not trigger pity; 30th pull guarantees Legend hero
    let save = createDefaultSave(1700000000000);
    save.currencies.legendTicket = 30;

    const pull29 = performGachaPull({
      save,
      data,
      poolId: 'legend',
      count: 10,
      currency: 'legendTicket',
      rng: () => 0.5,
    });
    expect(pull29.ok).toBe(true);
    if (!pull29.ok) return;
    expect(pull29.results.every((r) => !r.hero && Boolean(r.bonusReward))).toBe(true);
    expect(pull29.save.gachaPity?.legendPoolPullsSinceLegend).toBe(10);

    // Advance to 29 pulls without Legend
    save = {
      ...pull29.save,
      gachaPity: {
        pullsSinceEpic: 0,
        pullsSinceLegend: 0,
        legendPoolPullsSinceLegend: 29,
      },
    };
    const pull30 = performGachaPull({
      save,
      data,
      poolId: 'legend',
      count: 1,
      currency: 'legendTicket',
      rng: () => 0.99, // would be Gem without pity, but 30th pull forces Legend hero
    });
    expect(pull30.ok).toBe(true);
    if (!pull30.ok) return;
    expect(pull30.results[0].hero?.rarity).toBe('legend');
    expect(pull30.save.gachaPity?.legendPoolPullsSinceLegend).toBe(0);

    // 2. Natural 4% Legend roll (rng = 0.01) resets pity counter from 15 to 0
    save = {
      ...createDefaultSave(1700000000000),
      currencies: { ...createDefaultSave(1700000000000).currencies, legendTicket: 5 },
      gachaPity: {
        pullsSinceEpic: 0,
        pullsSinceLegend: 0,
        legendPoolPullsSinceLegend: 15,
      },
    };
    const naturalLegend = performGachaPull({
      save,
      data,
      poolId: 'legend',
      count: 1,
      currency: 'legendTicket',
      rng: () => 0.01,
    });
    expect(naturalLegend.ok).toBe(true);
    if (!naturalLegend.ok) return;
    expect(naturalLegend.results[0].hero?.rarity).toBe('legend');
    expect(naturalLegend.save.gachaPity?.legendPoolPullsSinceLegend).toBe(0);

    // 3. Unowned hero priority: if player owns Aurelia (dawn_vanguard), next Legend MUST be Nyx (void_reaper)
    const firstHeroId = naturalLegend.results[0].hero!.id;
    const expectedSecondId =
      firstHeroId === 'dawn_vanguard' ? 'void_reaper' : 'dawn_vanguard';
    const secondLegend = performGachaPull({
      save: naturalLegend.save,
      data,
      poolId: 'legend',
      count: 1,
      currency: 'legendTicket',
      rng: () => 0.01, // even with rng = 0.01 (first index), must pick the unowned hero
    });
    expect(secondLegend.ok).toBe(true);
    if (!secondLegend.ok) return;
    expect(secondLegend.results[0].hero?.id).toBe(expectedSecondId);
    expect(secondLegend.results[0].isDuplicate).toBe(false);

    // 4. Duplicate conversion: once player owns both Aurelia and Nyx, next Legend converts to 50 fragments
    const thirdLegend = performGachaPull({
      save: secondLegend.save,
      data,
      poolId: 'legend',
      count: 1,
      currency: 'legendTicket',
      rng: () => 0.01,
    });
    expect(thirdLegend.ok).toBe(true);
    if (!thirdLegend.ok) return;
    expect(thirdLegend.results[0].isDuplicate).toBe(true);
    expect(thirdLegend.results[0].fragmentsAdded).toBe(
      data.gachaConfig.duplicateFragmentsByRarity.legend,
    );
  });
});
