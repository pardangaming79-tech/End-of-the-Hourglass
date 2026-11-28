import type { GameDataBundle, HeroBaseStats } from '../data/types';
import type { OwnedHeroSave, SaveData } from '../save/saveManager';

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
    expMaterial:
      cfg.upgradeBaseExpCost + (currentLevel - 1) * cfg.upgradeExpCostPerLevel,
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
  if (save.currencies.expMaterial < cost.expMaterial) {
    return {
      ok: false,
      reason: `EXP Material tidak cukup (butuh ${cost.expMaterial}).`,
    };
  }

  const updatedHeroes = save.heroes.map((h, idx) =>
    idx === heroIdx ? { ...h, level: h.level + 1 } : h,
  );

  const nextSave: SaveData = {
    ...save,
    currencies: {
      ...save.currencies,
      gold: save.currencies.gold - cost.gold,
      expMaterial: save.currencies.expMaterial - cost.expMaterial,
    },
    heroes: updatedHeroes,
  };

  return { ok: true, save: nextSave, newLevel: owned.level + 1, cost };
}

export function getRequiredExpForLevel(level: number): number {
  return 100 + (level - 1) * 50;
}
