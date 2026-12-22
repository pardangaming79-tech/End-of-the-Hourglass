import type { BattleUnitInput } from './battleEngine';
import { recordEventAction } from './eventMissions';
import { getEventNow, getEventStatus } from './eventSystem';
import type {
  ElementId,
  EventTowerConfigData,
  GameDataBundle,
  HeroDef,
  RoleId,
} from '../data/types';
import type { EventTowerProgressSave, SaveData } from '../save/saveManager';

export interface TowerEnemyPreview {
  heroId: string;
  nama: string;
  element: ElementId;
  role: RoleId;
  slot: number;
  isBoss: boolean;
}

export interface TowerFloorPlan {
  floor: number;
  isBoss: boolean;
  isFinalBoss: boolean;
  isMilestone: boolean;
  targetPower: number;
  totalPower: number;
  enemies: BattleUnitInput[];
  enemyPreviews: TowerEnemyPreview[];
}

export interface TowerVictoryOutcome {
  ok: true;
  save: SaveData;
  floor: number;
  isFirstClear: boolean;
  tokensEarned: number;
  milestoneReached: number | null;
  legendTicketsEarned: number;
  gemEarned: number;
  nextFloor: number | null;
  towerCompleted: boolean;
}

export interface TowerActionFailure {
  ok: false;
  reason: string;
}

/**
 * Deterministic PRNG (Mulberry32) seeded by floor number.
 */
function createFloorRng(floor: number): () => number {
  let state = (floor * 2654435761) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function getTowerTargetPower(
  floor: number,
  cfg: EventTowerConfigData,
): number {
  const f = Math.max(1, Math.min(cfg.totalFloors, Math.floor(floor)));
  const n = f - 1;
  const mult =
    1 +
    n * cfg.growth.linearPerFloor +
    Math.pow(n, cfg.growth.steepExponent) * cfg.growth.steepFactor;
  return Math.round(cfg.basePower * mult);
}

export function calculateUnitPower(
  stats: { maxHp: number; atk: number; def: number; speed: number },
  data: GameDataBundle,
): number {
  const cfg = data.powerConfig;
  return Math.round(
    stats.maxHp * cfg.hpWeight +
      stats.atk * cfg.atkWeight +
      stats.def * cfg.defWeight +
      stats.speed * cfg.speedWeight,
  );
}

export function generateTowerFloor(
  floor: number,
  data: GameDataBundle,
): TowerFloorPlan {
  const cfg = data.eventTower;
  const clampedFloor = Math.max(1, Math.min(cfg.totalFloors, Math.floor(floor)));
  const rng = createFloorRng(clampedFloor);

  const isBoss = clampedFloor % cfg.bossEvery === 0;
  const isFinalBoss = clampedFloor === cfg.totalFloors;
  const isMilestone = clampedFloor % cfg.rewards.milestoneEvery === 0;
  const targetPower = getTowerTargetPower(clampedFloor, cfg);

  const heroMap = new Map(data.heroes.heroes.map((h) => [h.id, h]));
  const rarityMap = new Map(
    data.rarity.rarities.map((r) => [r.id, r.statMultiplier]),
  );

  const pickFrom = (ids: string[]): HeroDef => {
    const idx = Math.min(ids.length - 1, Math.floor(rng() * ids.length));
    return heroMap.get(ids[idx])!;
  };

  // Build 5 deterministic enemies: mix Cahaya & Dark with 1-2 accent elements
  const chosen: { def: HeroDef; unitScale: number; isBossUnit: boolean }[] = [];

  if (isBoss) {
    const bossId =
      cfg.enemyTemplates.bossIds[
        Math.floor(clampedFloor / cfg.bossEvery) % cfg.enemyTemplates.bossIds.length
      ];
    const bossDef = heroMap.get(bossId)!;
    const bossMult = isFinalBoss
      ? cfg.finalBossScaleMultiplier
      : cfg.bossScaleMultiplier;
    chosen.push({ def: bossDef, unitScale: bossMult, isBossUnit: true });
  } else {
    chosen.push({
      def: pickFrom(cfg.enemyTemplates.lightDark),
      unitScale: 1,
      isBossUnit: false,
    });
  }

  const accentCount = cfg.enemyTemplates.accent.length > 0 ? (rng() < 0.5 ? 1 : 2) : 0;
  for (let i = 1; i < 5; i++) {
    const useAccent = i >= 5 - accentCount;
    const pool = useAccent
      ? cfg.enemyTemplates.accent
      : cfg.enemyTemplates.lightDark;
    chosen.push({
      def: pickFrom(pool),
      unitScale: 1,
      isBossUnit: false,
    });
  }

  // Compute unscaled power using rarity multipliers
  const rawUnits = chosen.map((entry, slot) => {
    const rMult = rarityMap.get(entry.def.rarity) ?? 1;
    const base = {
      hp: entry.def.baseStats.hp * rMult * entry.unitScale,
      atk: entry.def.baseStats.atk * rMult * entry.unitScale,
      def: entry.def.baseStats.def * rMult * entry.unitScale,
      speed: entry.def.baseStats.speed,
    };
    const rawPower =
      base.hp * data.powerConfig.hpWeight +
      base.atk * data.powerConfig.atkWeight +
      base.def * data.powerConfig.defWeight +
      base.speed * data.powerConfig.speedWeight;
    return { entry, base, rawPower, slot };
  });

  const speedPowerSum = rawUnits.reduce(
    (sum, u) => sum + u.base.speed * data.powerConfig.speedWeight,
    0,
  );
  const scalablePowerSum = rawUnits.reduce(
    (sum, u) => sum + (u.rawPower - u.base.speed * data.powerConfig.speedWeight),
    0,
  );

  const statScale =
    scalablePowerSum > 0
      ? Math.max(0.15, (targetPower - speedPowerSum) / scalablePowerSum)
      : 1;

  const enemies: BattleUnitInput[] = rawUnits.map((u) => {
    const maxHp = Math.max(10, Math.round(u.base.hp * statScale));
    const atk = Math.max(5, Math.round(u.base.atk * statScale));
    const def = Math.max(2, Math.round(u.base.def * statScale));
    const speed = Math.round(u.base.speed);

    return {
      instanceId: `tower_${clampedFloor}_e_${u.slot}`,
      heroId: u.entry.def.id,
      nama: u.entry.isBossUnit ? `${u.entry.def.nama} (Boss)` : u.entry.def.nama,
      element: u.entry.def.element,
      role: u.entry.def.role,
      slot: u.slot,
      maxHp,
      atk,
      def,
      speed,
      ultimateName: u.entry.def.ultimateName,
    };
  });

  const totalPower = enemies.reduce(
    (sum, e) => sum + calculateUnitPower(e, data),
    0,
  );

  const enemyPreviews: TowerEnemyPreview[] = rawUnits.map((u) => ({
    heroId: u.entry.def.id,
    nama: u.entry.isBossUnit ? `${u.entry.def.nama} (Boss)` : u.entry.def.nama,
    element: u.entry.def.element,
    role: u.entry.def.role,
    slot: u.slot,
    isBoss: u.entry.isBossUnit,
  }));

  return {
    floor: clampedFloor,
    isBoss,
    isFinalBoss,
    isMilestone,
    targetPower,
    totalPower,
    enemies,
    enemyPreviews,
  };
}

export function getEventTokenBalance(save: SaveData, eventId: string): number {
  return save.eventTokens?.[eventId] ?? 0;
}

export function getEventTowerProgress(
  save: SaveData,
  eventId: string,
): EventTowerProgressSave {
  return (
    save.eventTowers?.[eventId] ?? {
      highestClearedFloor: 0,
      claimedMilestones: [],
    }
  );
}

export function getNextPlayableTowerFloor(
  save: SaveData,
  eventId: string,
  totalFloors: number,
): number {
  const prog = getEventTowerProgress(save, eventId);
  return Math.min(totalFloors, prog.highestClearedFloor + 1);
}

export function isTowerFloorUnlocked(
  floor: number,
  save: SaveData,
  eventId: string,
  totalFloors: number,
): boolean {
  if (floor < 1 || floor > totalFloors) return false;
  const prog = getEventTowerProgress(save, eventId);
  return floor <= prog.highestClearedFloor + 1;
}

export function getNextMilestoneFloor(
  highestClearedFloor: number,
  cfg: EventTowerConfigData,
): number | null {
  if (highestClearedFloor >= cfg.totalFloors) return null;
  const step = cfg.rewards.milestoneEvery;
  const next = (Math.floor(highestClearedFloor / step) + 1) * step;
  return next <= cfg.totalFloors ? next : null;
}

export function applyTowerVictoryRewards(
  save: SaveData,
  eventId: string,
  floor: number,
  data: GameDataBundle,
  nowMs: number = getEventNow(),
): TowerVictoryOutcome | TowerActionFailure {
  const ev = data.events.events.find((e) => e.id === eventId);
  if (!ev || getEventStatus(ev, nowMs) !== 'active') {
    return { ok: false, reason: 'Event tidak aktif.' };
  }

  const cfg = data.eventTower;
  if (floor < 1 || floor > cfg.totalFloors) {
    return { ok: false, reason: 'Nomor lantai tidak valid.' };
  }

  const prog = getEventTowerProgress(save, eventId);
  if (floor > prog.highestClearedFloor + 1) {
    return {
      ok: false,
      reason: `Selesaikan lantai ${prog.highestClearedFloor + 1} terlebih dahulu.`,
    };
  }

  const isFirstClear = floor > prog.highestClearedFloor;
  const isBoss = floor % cfg.bossEvery === 0;
  const tokensEarned = isFirstClear
    ? isBoss
      ? cfg.rewards.bossFloorToken
      : cfg.rewards.normalFloorToken
    : 0;

  const isMilestoneFloor = floor % cfg.rewards.milestoneEvery === 0;
  const alreadyClaimed = prog.claimedMilestones.includes(floor);
  const grantMilestone = isMilestoneFloor && !alreadyClaimed;

  const legendTicketsEarned = grantMilestone
    ? cfg.rewards.milestoneLegendTickets
    : 0;
  const gemEarned = grantMilestone ? cfg.rewards.milestoneGem : 0;

  const nextHighest = Math.max(prog.highestClearedFloor, floor);
  const nextClaimed = grantMilestone
    ? [...prog.claimedMilestones, floor]
    : [...prog.claimedMilestones];

  const nextSave: SaveData = {
    ...save,
    currencies: {
      ...save.currencies,
      gem: save.currencies.gem + gemEarned,
      legendTicket: save.currencies.legendTicket + legendTicketsEarned,
    },
    eventTokens: {
      ...(save.eventTokens ?? {}),
      [eventId]: getEventTokenBalance(save, eventId) + tokensEarned,
    },
    eventTowers: {
      ...(save.eventTowers ?? {}),
      [eventId]: {
        highestClearedFloor: nextHighest,
        claimedMilestones: nextClaimed,
      },
    },
  };

  const trackedSave = recordEventAction(
    nextSave,
    'towerWin',
    1,
    data,
    undefined,
    nowMs,
  );

  return {
    ok: true,
    save: trackedSave,
    floor,
    isFirstClear,
    tokensEarned,
    milestoneReached: grantMilestone ? floor : null,
    legendTicketsEarned,
    gemEarned,
    nextFloor: floor < cfg.totalFloors ? floor + 1 : null,
    towerCompleted: nextHighest >= cfg.totalFloors,
  };
}
