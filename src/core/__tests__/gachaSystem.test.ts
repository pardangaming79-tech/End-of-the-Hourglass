import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../data/loader';
import { createDefaultSave } from '../../save/saveManager';
import {
  getPoolRates,
  isGachaPoolUnlocked,
  performGachaPull,
  rollRarityFromRates,
} from '../gachaSystem';

const data = loadGameData();

describe('Gacha System — Rates, Pity, Guarantee & Pool Unlocks', () => {
  it('uses rarity.json rates (40/30/20/8/2) for standard pool and boosted rates for legend pool', () => {
    const stdPool = data.gachaConfig.pools.find((p) => p.id === 'standard')!;
    const stdRates = getPoolRates(stdPool, data);
    expect(stdRates.map((r) => r.rate)).toEqual([40, 30, 20, 8, 2]);

    expect(rollRarityFromRates(stdRates, () => 0.0)).toBe('common');
    expect(rollRarityFromRates(stdRates, () => 0.45)).toBe('uncommon');
    expect(rollRarityFromRates(stdRates, () => 0.75)).toBe('rare');
    expect(rollRarityFromRates(stdRates, () => 0.92)).toBe('epic');
    expect(rollRarityFromRates(stdRates, () => 0.99)).toBe('legend');

    const legPool = data.gachaConfig.pools.find((p) => p.id === 'legend')!;
    const legRates = getPoolRates(legPool, data);
    expect(legRates.find((r) => r.rarity === 'legend')?.rate).toBeGreaterThan(2);
  });

  it('triggers Epic pity at 10 pulls and Legend pity at 80 pulls, resetting counters', () => {
    let save = createDefaultSave(1700000000000);
    save.currencies.gem = 100000;
    save.gachaPity = { pullsSinceEpic: 9, pullsSinceLegend: 9 };

    // Always roll 0.0 (Common), so 10th pull must be forced to Epic
    const epicRes = performGachaPull({
      save,
      data,
      poolId: 'standard',
      count: 1,
      currency: 'gem',
      rng: () => 0.0,
    });
    expect(epicRes.ok).toBe(true);
    if (!epicRes.ok) return;
    expect(epicRes.results[0].rarity).toBe('epic');
    expect(epicRes.save.gachaPity?.pullsSinceEpic).toBe(0);
    expect(epicRes.save.gachaPity?.pullsSinceLegend).toBe(10);

    // Set pullsSinceLegend = 79 -> next pull must be forced to Legend
    save = {
      ...epicRes.save,
      gachaPity: { pullsSinceEpic: 9, pullsSinceLegend: 79 },
    };
    const legendRes = performGachaPull({
      save,
      data,
      poolId: 'standard',
      count: 1,
      currency: 'gem',
      rng: () => 0.0,
    });
    expect(legendRes.ok).toBe(true);
    if (!legendRes.ok) return;
    expect(legendRes.results[0].rarity).toBe('legend');
    expect(legendRes.save.gachaPity?.pullsSinceLegend).toBe(0);
    expect(legendRes.save.gachaPity?.pullsSinceEpic).toBe(0);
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
      currency: 'ticket',
      rng: () => 0.5,
    });
    expect(legPull.ok).toBe(true);
  });
});
