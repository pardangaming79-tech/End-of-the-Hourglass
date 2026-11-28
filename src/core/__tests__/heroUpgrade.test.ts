import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../data/loader';
import { createDefaultSave } from '../../save/saveManager';
import {
  calculateHeroPower,
  calculateTeamPower,
  getHeroUpgradeCost,
  upgradeHeroLevel,
} from '../powerCalculator';

const data = loadGameData();

describe('Power Calculator & Hero Level Upgrade', () => {
  it('computes Hero Power using GDD section 9 weights from powerConfig.json', () => {
    const save = createDefaultSave(1700000000000);
    const initialPower = calculateHeroPower(save.heroes[0], data);
    expect(initialPower).toBeGreaterThan(0);

    const teamPower = calculateTeamPower(save, data);
    expect(teamPower).toBeGreaterThan(initialPower);
  });

  it('deducts Gold + EXP material, increments level, and increases Team Power', () => {
    const save = createDefaultSave(1700000000000);
    const targetHeroId = save.formation[0].heroId;
    const beforeTeamPower = calculateTeamPower(save, data);
    const expectedCost = getHeroUpgradeCost(1, data);

    const result = upgradeHeroLevel(save, targetHeroId, data);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.newLevel).toBe(2);
    expect(result.save.currencies.gold).toBe(
      save.currencies.gold - expectedCost.gold,
    );
    expect(result.save.currencies.expMaterial).toBe(
      save.currencies.expMaterial - expectedCost.expMaterial,
    );

    const afterTeamPower = calculateTeamPower(result.save, data);
    expect(afterTeamPower).toBeGreaterThan(beforeTeamPower);
  });

  it('rejects upgrade when Gold or EXP material is insufficient', () => {
    const save = createDefaultSave(1700000000000);
    save.currencies.gold = 0;

    const result = upgradeHeroLevel(save, save.heroes[0].heroId, data);
    expect(result.ok).toBe(false);
  });
});
