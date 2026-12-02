import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../data/loader';
import { createDefaultSave } from '../../save/saveManager';
import {
  addPlayerExp,
  calculateHeroPower,
  calculateTeamPower,
  getHeroUpgradeCost,
  getMaxAffordableHeroUpgrade,
  getPlayerLevelUpReward,
  getRequiredExpForLevel,
  upgradeHeroLevel,
  upgradeHeroMaxLevel,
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

  it('deducts Gold only (not EXP), increments level, and increases Team Power', () => {
    const save = createDefaultSave(1700000000000);
    const targetHeroId = save.formation[0].heroId;
    const beforeTeamPower = calculateTeamPower(save, data);
    const expectedCost = getHeroUpgradeCost(1, data);
    expect(expectedCost.expMaterial).toBe(0);

    const result = upgradeHeroLevel(save, targetHeroId, data);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.newLevel).toBe(2);
    expect(result.save.currencies.gold).toBe(
      save.currencies.gold - expectedCost.gold,
    );
    expect(result.save.currencies.expMaterial).toBe(save.currencies.expMaterial);

    const afterTeamPower = calculateTeamPower(result.save, data);
    expect(afterTeamPower).toBeGreaterThan(beforeTeamPower);
  });

  it('rejects upgrade when Gold is insufficient', () => {
    const save = createDefaultSave(1700000000000);
    save.currencies.gold = 0;

    const result = upgradeHeroLevel(save, save.heroes[0].heroId, data);
    expect(result.ok).toBe(false);
  });

  it('adds EXP to player level with smooth rewards (1000 Gold, 100 Gem at Lv.2) and slower EXP above Lv.15', () => {
    const save = createDefaultSave(1700000000000);
    // Lv.1 -> Lv.2 requires 100 EXP, Lv.2 -> Lv.3 requires 160 EXP (total 260 EXP)
    const res = addPlayerExp(save, 280);
    expect(res.levelsGained).toBe(2);
    expect(res.newLevel).toBe(3);
    expect(res.save.playerExp).toBe(20);

    const r2 = getPlayerLevelUpReward(2);
    const r3 = getPlayerLevelUpReward(3);
    expect(r2).toEqual({ gold: 1000, gem: 100 });
    expect(r3).toEqual({ gold: 1500, gem: 150 });

    expect(res.save.currencies.gold).toBe(save.currencies.gold + r2.gold + r3.gold);
    expect(res.save.currencies.gem).toBe(save.currencies.gem + r2.gem + r3.gem);
    expect(res.save.currencies.gachaTicket).toBe(save.currencies.gachaTicket);

    // EXP curve: faster/linear through Lv.14, noticeably steeper after Lv.15
    expect(getRequiredExpForLevel(15)).toBeGreaterThan(getRequiredExpForLevel(14));
    expect(getRequiredExpForLevel(20) - getRequiredExpForLevel(15)).toBeGreaterThan(
      getRequiredExpForLevel(10) - getRequiredExpForLevel(5),
    );
  });

  it('upgrades hero to max affordable level based on available Gold', () => {
    const save = createDefaultSave(1700000000000);
    const heroId = save.heroes[0].heroId;
    const c1 = getHeroUpgradeCost(1, data).gold;
    const c2 = getHeroUpgradeCost(2, data).gold;
    save.currencies.gold = c1 + c2 + 10;

    const plan = getMaxAffordableHeroUpgrade(save, heroId, data);
    expect(plan.levelsGained).toBe(2);
    expect(plan.targetLevel).toBe(3);
    expect(plan.totalGold).toBe(c1 + c2);

    const res = upgradeHeroMaxLevel(save, heroId, data);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.newLevel).toBe(3);
    expect(res.save.currencies.gold).toBe(10);
  });
});
