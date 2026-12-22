import type { DropGearDef, GameDataBundle, StageDef } from '../data/types';
import type { SaveData } from '../save/saveManager';
import type { BattleUnitInput } from './battleEngine';
import { heroToBattleUnit } from './battleFactory';
import { recordEventAction } from './eventMissions';
import { addPlayerExp, type PlayerExpResult } from './powerCalculator';
import { trackQuestProgress } from './questSystem';

export function getAllStagesInOrder(data: GameDataBundle): StageDef[] {
  return data.stages.chapters.flatMap((c) => c.stages);
}

export function findStageById(
  stageId: string,
  data: GameDataBundle,
): StageDef | undefined {
  for (const ch of data.stages.chapters) {
    const found = ch.stages.find((s) => s.id === stageId);
    if (found) return found;
  }
  return undefined;
}

export function getNextStage(
  stageId: string,
  data: GameDataBundle,
): StageDef | undefined {
  const all = getAllStagesInOrder(data);
  const idx = all.findIndex((s) => s.id === stageId);
  if (idx === -1 || idx + 1 >= all.length) {
    return undefined;
  }
  return all[idx + 1];
}

export function isStageUnlocked(
  stageId: string,
  save: SaveData,
  data: GameDataBundle,
): boolean {
  const all = getAllStagesInOrder(data);
  const idx = all.findIndex((s) => s.id === stageId);
  if (idx === -1) return false;
  if (idx === 0) return true;

  const cleared = new Set(save.stageProgress.clearedStageIds);
  if (cleared.has(stageId)) return true;

  const prevStage = all[idx - 1];
  return cleared.has(prevStage.id);
}

export interface StageVictoryOutcome {
  save: SaveData;
  goldEarned: number;
  expEarned: number;
  gemEarned: number;
  droppedGear?: DropGearDef;
  droppedFragment?: { heroId: string; heroName: string; amount: number };
  unlockedNextStage?: StageDef;
  playerLevelUp?: PlayerExpResult;
}

/**
 * Applies stage clear rewards (including first-clear Gem on boss stages,
 * gear drops, and hero fragment drops) and updates stageProgress in SaveData.
 */
export function applyStageVictoryRewards(
  save: SaveData,
  stage: StageDef,
  data: GameDataBundle,
  rng: () => number = Math.random,
): StageVictoryOutcome {
  const clearedSet = new Set(save.stageProgress.clearedStageIds);
  const isFirstClear = !clearedSet.has(stage.id);
  clearedSet.add(stage.id);

  const goldEarned = stage.rewards.gold;
  const expEarned = stage.rewards.expMaterial;
  const gemEarned =
    isFirstClear && stage.rewards.firstClearGem ? stage.rewards.firstClearGem : 0;

  const dropCfg = data.dropConfig;
  const gearChance = stage.isBoss
    ? dropCfg.bossStage.rareGearDropChance
    : dropCfg.normalStage.gearDropChance;
  const gearPool = stage.isBoss
    ? dropCfg.bossStage.rareGearPool
    : dropCfg.normalStage.gearPool;
  const fragChance = stage.isBoss
    ? dropCfg.bossStage.fragmentDropChance
    : dropCfg.normalStage.fragmentDropChance;
  const fragAmount = stage.isBoss
    ? dropCfg.bossStage.fragmentAmount
    : dropCfg.normalStage.fragmentAmount;

  let droppedGear: DropGearDef | undefined;
  const nextGears = (save.gears ?? []).map((g) => ({ ...g }));
  if (rng() < gearChance && gearPool.length > 0) {
    const gIdx = Math.min(gearPool.length - 1, Math.floor(rng() * gearPool.length));
    droppedGear = gearPool[gIdx];
    const existingGear = nextGears.find((g) => g.id === droppedGear!.id);
    if (existingGear) {
      existingGear.count += 1;
    } else {
      nextGears.push({
        id: droppedGear.id,
        nama: droppedGear.nama,
        rarity: droppedGear.rarity,
        count: 1,
      });
    }
  }

  let droppedFragment:
    | { heroId: string; heroName: string; amount: number }
    | undefined;
  const nextHeroes = save.heroes.map((h) => ({ ...h }));
  if (rng() < fragChance && stage.enemies.length > 0) {
    const eIdx = Math.min(
      stage.enemies.length - 1,
      Math.floor(rng() * stage.enemies.length),
    );
    const targetHeroId = stage.enemies[eIdx].heroId;
    const heroDef = data.heroes.heroes.find((h) => h.id === targetHeroId);
    const existingHero = nextHeroes.find((h) => h.heroId === targetHeroId);
    if (existingHero) {
      existingHero.fragments += fragAmount;
    } else {
      nextHeroes.push({
        heroId: targetHeroId,
        level: 1,
        skillLevel: 1,
        fragments: fragAmount,
      });
    }
    droppedFragment = {
      heroId: targetHeroId,
      heroName: heroDef?.nama ?? targetHeroId,
      amount: fragAmount,
    };
  }

  const all = getAllStagesInOrder(data);
  const orderedCleared = all
    .filter((s) => clearedSet.has(s.id))
    .map((s) => s.id);
  const highestClearedStageId =
    orderedCleared.length > 0
      ? orderedCleared[orderedCleared.length - 1]
      : save.stageProgress.highestClearedStageId;

  const baseSave: SaveData = {
    ...save,
    currencies: {
      ...save.currencies,
      gold: save.currencies.gold + goldEarned,
      gem: save.currencies.gem + gemEarned,
    },
    heroes: nextHeroes,
    gears: nextGears,
    stageProgress: {
      highestClearedStageId,
      clearedStageIds: orderedCleared,
    },
  };

  const expResult = addPlayerExp(baseSave, expEarned);
  const trackedSave = recordEventAction(
    trackQuestProgress(expResult.save, 'battle_win', 1),
    'campaignWin',
    1,
    data,
  );
  const nextStage = getNextStage(stage.id, data);
  return {
    save: trackedSave,
    goldEarned,
    expEarned,
    gemEarned,
    droppedGear,
    droppedFragment,
    unlockedNextStage: isFirstClear ? nextStage : undefined,
    playerLevelUp: expResult.levelsGained > 0 ? expResult : undefined,
  };
}

export function buildPlayerTeamFromSave(
  save: SaveData,
  data: GameDataBundle,
): BattleUnitInput[] {
  const heroMap = new Map(data.heroes.heroes.map((h) => [h.id, h]));
  const ownedMap = new Map(save.heroes.map((h) => [h.heroId, h]));

  return save.formation
    .map((slotEntry, idx) => {
      const def = heroMap.get(slotEntry.heroId);
      const owned = ownedMap.get(slotEntry.heroId);
      if (!def || !owned) return null;
      return heroToBattleUnit(def, slotEntry.slot, owned.level, `p_${idx}`, data);
    })
    .filter((u): u is BattleUnitInput => u !== null);
}

export function buildEnemyTeamFromStage(
  stage: StageDef,
  data: GameDataBundle,
): BattleUnitInput[] {
  const heroMap = new Map(data.heroes.heroes.map((h) => [h.id, h]));
  return stage.enemies
    .map((enemy, idx) => {
      const def = heroMap.get(enemy.heroId);
      if (!def) return null;
      return heroToBattleUnit(def, enemy.slot, enemy.level, `e_${idx}`, data);
    })
    .filter((u): u is BattleUnitInput => u !== null);
}
