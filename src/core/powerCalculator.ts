import type { GameDataBundle, HeroBaseStats } from '../data/types';
import type { OwnedHeroSave, SaveData } from '../save/saveManager';
import { recordEventAction } from './eventMissions';
import { trackQuestProgress } from './questSystem';

export interface UpgradeCost {
  gold: number;
  expMaterial: number;
}

export function getHeroStatsAtLevel(
  owned: OwnedHeroSave,
  data: GameDataBundle,
): HeroBaseStats | null {
  const heroDef = data.heroes.heroes.find((h) => h.id === owned.heroId);
  if (!heroDef) {
    return null;
  }

  const rarityDef = data.rarity.rarities.find((r) => r.id === heroDef.rarity);
  const rarityMult = rarityDef?.statMultiplier ?? 1;
  const levelMult =
    1 + (owned.level - 1) * data.powerConfig.levelStatGrowthPerLevel;
  const scale = rarityMult * levelMult;

  return {
    hp: Math.round(heroDef.baseStats.hp * scale),
    atk: Math.round(heroDef.baseStats.atk * scale),
    def: Math.round(heroDef.baseStats.def * scale),
    speed: heroDef.baseStats.speed,
  };
}

/**
 * Computes a single owned hero's Power using constants from powerConfig.json:
 * Power = (HP * hpWeight) + (ATK * atkWeight) + (DEF * defWeight) + (Speed * speedWeight) + Bonus Skill + Bonus Gear
 */
export function calculateHeroPower(
  owned: OwnedHeroSave,
  data: GameDataBundle,
): number {
  const stats = getHeroStatsAtLevel(owned, data);
  if (!stats) {
    return 0;
  }

  const cfg = data.powerConfig;
  const skillBonus = (owned.skillLevel - 1) * cfg.skillBonusPerLevel;
  const gearBonus = 0;

  return Math.round(
    stats.hp * cfg.hpWeight +
      stats.atk * cfg.atkWeight +
      stats.def * cfg.defWeight +
      stats.speed * cfg.speedWeight +
      skillBonus +
      gearBonus,
  );
}

/**
 * Computes total Power for the active formation in SaveData.
 */
export function calculateTeamPower(
  save: SaveData,
  data: GameDataBundle,
): number {
  const ownedMap = new Map(save.heroes.map((h) => [h.heroId, h]));
  let total = 0;

  for (const slot of save.formation) {
    const owned = ownedMap.get(slot.heroId);
    if (owned) {
      total += calculateHeroPower(owned, data);
    }
  }
  return total;
}

export function getHeroMaxLevel(
  heroId: string,
  data: GameDataBundle,
): number {
  const heroDef = data.heroes.heroes.find((h) => h.id === heroId);
  if (!heroDef) {
    return 1;
  }
  const rarityDef = data.rarity.rarities.find((r) => r.id === heroDef.rarity);
  return rarityDef?.maxLevel ?? 40;
}

export function getHeroUpgradeCost(
  currentLevel: number,
  data: GameDataBundle,
): UpgradeCost {
  const cfg = data.powerConfig;
  return {
    gold: cfg.upgradeBaseGoldCost + (currentLevel - 1) * cfg.upgradeGoldCostPerLevel,
    expMaterial: 0,
  };
}

export type UpgradeResult =
  | { ok: true; save: SaveData; newLevel: number; cost: UpgradeCost }
  | { ok: false; reason: string };

/**
 * Upgrades a hero's level by 1 if resources and maxLevel allow, returning a new SaveData.
 */
export function upgradeHeroLevel(
  save: SaveData,
  heroId: string,
  data: GameDataBundle,
): UpgradeResult {
  const heroIdx = save.heroes.findIndex((h) => h.heroId === heroId);
  if (heroIdx === -1) {
    return { ok: false, reason: 'Hero tidak ditemukan di koleksi.' };
  }

  const owned = save.heroes[heroIdx];
  const maxLevel = getHeroMaxLevel(heroId, data);
  if (owned.level >= maxLevel) {
    return { ok: false, reason: `Sudah mencapai level maksimal (${maxLevel}).` };
  }

  const cost = getHeroUpgradeCost(owned.level, data);
  if (save.currencies.gold < cost.gold) {
    return { ok: false, reason: `Gold tidak cukup (butuh ${cost.gold}).` };
  }

  const updatedHeroes = save.heroes.map((h, idx) =>
    idx === heroIdx ? { ...h, level: h.level + 1 } : h,
  );

  const nextSave: SaveData = {
    ...save,
    currencies: {
      ...save.currencies,
      gold: save.currencies.gold - cost.gold,
    },
    heroes: updatedHeroes,
  };

  return {
    ok: true,
    save: recordEventAction(
      trackQuestProgress(nextSave, 'hero_upgrade', 1),
      'heroUpgrade',
      1,
      data,
    ),
    newLevel: owned.level + 1,
    cost,
  };
}

export interface MaxAffordableUpgrade {
  targetLevel: number;
  levelsGained: number;
  totalGold: number;
}

/**
 * Calculates the maximum hero level affordable with current Gold up to maxLevel.
 */
export function getMaxAffordableHeroUpgrade(
  save: SaveData,
  heroId: string,
  data: GameDataBundle,
): MaxAffordableUpgrade {
  const owned = save.heroes.find((h) => h.heroId === heroId);
  if (!owned) {
    return { targetLevel: 1, levelsGained: 0, totalGold: 0 };
  }

  const maxLevel = getHeroMaxLevel(heroId, data);
  let level = owned.level;
  let remainingGold = save.currencies.gold;
  let totalGold = 0;

  while (level < maxLevel) {
    const stepCost = getHeroUpgradeCost(level, data);
    if (remainingGold < stepCost.gold) break;
    remainingGold -= stepCost.gold;
    totalGold += stepCost.gold;
    level += 1;
  }

  return {
    targetLevel: level,
    levelsGained: level - owned.level,
    totalGold,
  };
}

/**
 * Upgrades a hero as many levels as affordable with current Gold (up to maxLevel).
 */
export function upgradeHeroMaxLevel(
  save: SaveData,
  heroId: string,
  data: GameDataBundle,
): UpgradeResult {
  const heroIdx = save.heroes.findIndex((h) => h.heroId === heroId);
  if (heroIdx === -1) {
    return { ok: false, reason: 'Hero tidak ditemukan di koleksi.' };
  }

  const owned = save.heroes[heroIdx];
  const maxLevel = getHeroMaxLevel(heroId, data);
  if (owned.level >= maxLevel) {
    return { ok: false, reason: `Sudah mencapai level maksimal (${maxLevel}).` };
  }

  const plan = getMaxAffordableHeroUpgrade(save, heroId, data);
  if (plan.levelsGained <= 0) {
    const nextCost = getHeroUpgradeCost(owned.level, data);
    return { ok: false, reason: `Gold tidak cukup (butuh ${nextCost.gold}).` };
  }

  const updatedHeroes = save.heroes.map((h, idx) =>
    idx === heroIdx ? { ...h, level: plan.targetLevel } : h,
  );

  const nextSave: SaveData = {
    ...save,
    currencies: {
      ...save.currencies,
      gold: save.currencies.gold - plan.totalGold,
    },
    heroes: updatedHeroes,
  };

  return {
    ok: true,
    save: recordEventAction(
      trackQuestProgress(nextSave, 'hero_upgrade', plan.levelsGained),
      'heroUpgrade',
      plan.levelsGained,
      data,
    ),
    newLevel: plan.targetLevel,
    cost: { gold: plan.totalGold, expMaterial: 0 },
  };
}

export interface PlayerLevelUpReward {
  gold: number;
  gem: number;
}

/**
 * Computes smooth, level-scaled rewards when reaching `newLevel` (Lv.2+):
 * Lv.2 grants 1,000 Gold and 100 Gem, increasing gradually each level.
 */
export function getPlayerLevelUpReward(newLevel: number): PlayerLevelUpReward {
  const step = Math.max(0, newLevel - 2);
  return {
    gold: 1000 + step * 500,
    gem: 100 + step * 50,
  };
}

export interface PlayerExpResult {
  save: SaveData;
  levelsGained: number;
  newLevel: number;
  rewardsEarned: PlayerLevelUpReward;
}

/**
 * Adds EXP to the player account, handling multi-level ups and granting
 * level-scaled Gold and Gem rewards for each level gained.
 */
export function addPlayerExp(save: SaveData, expAmount: number): PlayerExpResult {
  const added = Math.max(0, Math.floor(expAmount));
  let level = save.playerLevel;
  let exp = save.playerExp + added;
  let levelsGained = 0;
  let goldBonus = 0;
  let gemBonus = 0;

  while (exp >= getRequiredExpForLevel(level)) {
    exp -= getRequiredExpForLevel(level);
    level += 1;
    levelsGained += 1;
    const reward = getPlayerLevelUpReward(level);
    goldBonus += reward.gold;
    gemBonus += reward.gem;
  }

  const rewardsEarned: PlayerLevelUpReward = {
    gold: goldBonus,
    gem: gemBonus,
  };

  const nextSave: SaveData = {
    ...save,
    playerLevel: level,
    playerExp: exp,
    currencies: {
      ...save.currencies,
      gold: save.currencies.gold + rewardsEarned.gold,
      gem: save.currencies.gem + rewardsEarned.gem,
    },
  };

  return {
    save: nextSave,
    levelsGained,
    newLevel: level,
    rewardsEarned,
  };
}

export function getRequiredExpForLevel(level: number): number {
  if (level <= 14) {
    return 100 + (level - 1) * 60;
  }
  const over = level - 14;
  return 880 + over * 180 + over * over * 12;
}
