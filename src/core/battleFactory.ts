import type { GameDataBundle, HeroDef } from '../data/types';
import type { BattleUnitInput } from './battleEngine';

export function heroToBattleUnit(
  hero: HeroDef,
  slot: number,
  level: number,
  instanceId: string,
  data: GameDataBundle,
): BattleUnitInput {
  const rarityDef = data.rarity.rarities.find((r) => r.id === hero.rarity);
  const rarityMult = rarityDef?.statMultiplier ?? 1;
  const levelMult = 1 + (level - 1) * 0.08;
  const scale = rarityMult * levelMult;

  return {
    instanceId,
    heroId: hero.id,
    nama: hero.nama,
    element: hero.element,
    role: hero.role,
    slot,
    maxHp: Math.round(hero.baseStats.hp * scale),
    atk: Math.round(hero.baseStats.atk * scale),
    def: Math.round(hero.baseStats.def * scale),
    speed: hero.baseStats.speed,
    ultimateName: hero.ultimateName,
  };
}

/**
 * Builds a sample 5v5 matchup using heroes and stage data from src/data.
 */
export function createSampleBattleTeams(data: GameDataBundle): {
  playerTeam: BattleUnitInput[];
  enemyTeam: BattleUnitInput[];
  stageName: string;
} {
  const heroMap = new Map(data.heroes.heroes.map((h) => [h.id, h]));

  const playerSpecs: { heroId: string; slot: number; level: number }[] = [
    { heroId: 'ignis_warden', slot: 0, level: 10 },
    { heroId: 'dawn_vanguard', slot: 1, level: 10 },
    { heroId: 'volt_reaper', slot: 2, level: 10 },
    { heroId: 'ember_deadeye', slot: 3, level: 10 },
    { heroId: 'mist_support', slot: 4, level: 10 },
  ];

  const playerTeam = playerSpecs
    .map((spec, idx) => {
      const hero = heroMap.get(spec.heroId);
      if (!hero) return null;
      return heroToBattleUnit(hero, spec.slot, spec.level, `p_${idx}`, data);
    })
    .filter((u): u is BattleUnitInput => u !== null);

  const sampleStage = data.stages.chapters[0].stages[9];
  const enemyTeam = sampleStage.enemies
    .map((enemy, idx) => {
      const hero = heroMap.get(enemy.heroId);
      if (!hero) return null;
      return heroToBattleUnit(hero, enemy.slot, enemy.level, `e_${idx}`, data);
    })
    .filter((u): u is BattleUnitInput => u !== null);

  return {
    playerTeam,
    enemyTeam,
    stageName: `${sampleStage.id} • ${sampleStage.nama}`,
  };
}
