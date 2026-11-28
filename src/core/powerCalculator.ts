import type { GameDataBundle } from '../data/types';
import type { OwnedHeroSave, SaveData } from '../save/saveManager';

/**
 * Computes a single owned hero's Power using the GDD section 9 formula:
 * Power = (HP * 0.2) + (ATK * 4) + (DEF * 3) + (Speed * 2) + Skill Bonus
 */
export function calculateHeroPower(
  owned: OwnedHeroSave,
  data: GameDataBundle,
): number {
  const heroDef = data.heroes.heroes.find((h) => h.id === owned.heroId);
  if (!heroDef) {
    return 0;
  }

  const rarityDef = data.rarity.rarities.find((r) => r.id === heroDef.rarity);
  const rarityMult = rarityDef?.statMultiplier ?? 1;
  const levelMult = 1 + (owned.level - 1) * 0.08;
  const scale = rarityMult * levelMult;

  const hp = heroDef.baseStats.hp * scale;
  const atk = heroDef.baseStats.atk * scale;
  const def = heroDef.baseStats.def * scale;
  const speed = heroDef.baseStats.speed;
  const skillBonus = (owned.skillLevel - 1) * 35;

  return Math.round(hp * 0.2 + atk * 4 + def * 3 + speed * 2 + skillBonus);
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

export function getRequiredExpForLevel(level: number): number {
  return 100 + (level - 1) * 50;
}
