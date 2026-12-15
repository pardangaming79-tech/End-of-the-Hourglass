import type {
  EventMissionActionType,
  GameDataBundle,
  WeeklyMissionDef,
  WeeklyMissionRewardDef,
  WeeklyMissionsConfigData,
} from '../data/types';
import type {
  EventMissionEntrySave,
  SaveData,
  WeeklyMissionsSave,
} from '../save/saveManager';
import { getEventNow } from './eventSystem';

export interface WeeklyMissionStatusItem {
  mission: WeeklyMissionDef;
  progress: number;
  claimed: boolean;
  claimable: boolean;
}

export interface WeeklyBonusStatus {
  id: string;
  nama: string;
  rewards: WeeklyMissionRewardDef;
  allCompleted: boolean;
  claimed: boolean;
  claimable: boolean;
}

export interface ClaimWeeklyOutcome {
  ok: true;
  save: SaveData;
  rewards: Required<WeeklyMissionRewardDef>;
}

export interface ClaimWeeklyFailure {
  ok: false;
  reason: string;
}

function getLatestResetBoundaryMs(
  cfg: WeeklyMissionsConfigData,
  nowMs: number,
): number {
  const d = new Date(nowMs);
  const currentDay = d.getDay();
  const daysSinceResetDay = (currentDay - cfg.resetDayOfWeek + 7) % 7;

  const candidate = new Date(
    d.getFullYear(),
    d.getMonth(),
    d.getDate() - daysSinceResetDay,
    cfg.resetHour,
    0,
    0,
    0,
  );

  if (candidate.getTime() > nowMs) {
    candidate.setDate(candidate.getDate() - 7);
  }
  return candidate.getTime();
}

export function getWeeklyResetBoundaryKey(
  cfg: WeeklyMissionsConfigData,
  nowMs: number = getEventNow(),
): string {
  const boundary = new Date(getLatestResetBoundaryMs(cfg, nowMs));
  const y = boundary.getFullYear();
  const m = String(boundary.getMonth() + 1).padStart(2, '0');
  const day = String(boundary.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatTimeUntilWeeklyReset(
  cfg: WeeklyMissionsConfigData,
  nowMs: number = getEventNow(),
): string {
  const latestMs = getLatestResetBoundaryMs(cfg, nowMs);
  const nextResetMs = latestMs + 7 * 86400 * 1000;
  const diffSec = Math.max(0, Math.floor((nextResetMs - nowMs) / 1000));
  const days = Math.floor(diffSec / 86400);
  const hours = Math.floor((diffSec % 86400) / 3600);
  const mins = Math.floor((diffSec % 3600) / 60);

  if (days > 0) {
    return `Reset dalam ${days}h ${hours}j`;
  }
  return `Reset dalam ${hours}j ${mins}m`;
}

export function getNormalizedWeeklyMissionsState(
  save: SaveData,
  cfg: WeeklyMissionsConfigData,
  nowMs: number = getEventNow(),
): WeeklyMissionsSave {
  const currentKey = getWeeklyResetBoundaryKey(cfg, nowMs);
  const existing = save.weeklyMissions;
  if (!existing || existing.lastResetWeekKey !== currentKey) {
    return {
      lastResetWeekKey: currentKey,
      missions: {},
      bonusClaimed: false,
    };
  }
  return {
    lastResetWeekKey: existing.lastResetWeekKey,
    missions: { ...existing.missions },
    bonusClaimed: existing.bonusClaimed,
  };
}

export function recordWeeklyAction(
  save: SaveData,
  actionType: EventMissionActionType,
  amount: number,
  data: GameDataBundle,
  nowMs: number = getEventNow(),
): SaveData {
  if (amount <= 0) return save;
  const cfg = data.weeklyMissions;
  const state = getNormalizedWeeklyMissionsState(save, cfg, nowMs);
  const nextMissions: Record<string, EventMissionEntrySave> = {
    ...state.missions,
  };
  let changed = false;

  for (const m of cfg.missions) {
    if (m.actionType !== actionType) continue;
    const prev = nextMissions[m.id] ?? { progress: 0, claimed: false };
    const nextProgress = Math.min(m.target, prev.progress + amount);
    if (nextProgress !== prev.progress) {
      nextMissions[m.id] = { ...prev, progress: nextProgress };
      changed = true;
    }
  }

  if (
    !changed &&
    save.weeklyMissions?.lastResetWeekKey === state.lastResetWeekKey
  ) {
    return save;
  }

  return {
    ...save,
    weeklyMissions: {
      lastResetWeekKey: state.lastResetWeekKey,
      missions: nextMissions,
      bonusClaimed: state.bonusClaimed,
    },
  };
}

export function getWeeklyMissionStatuses(
  save: SaveData,
  data: GameDataBundle,
  nowMs: number = getEventNow(),
): {
  missions: WeeklyMissionStatusItem[];
  bonus: WeeklyBonusStatus;
} {
  const cfg = data.weeklyMissions;
  const state = getNormalizedWeeklyMissionsState(save, cfg, nowMs);

  const missions: WeeklyMissionStatusItem[] = cfg.missions.map((mission) => {
    const entry = state.missions[mission.id] ?? { progress: 0, claimed: false };
    const progress = Math.min(mission.target, entry.progress);
    return {
      mission,
      progress,
      claimed: entry.claimed,
      claimable: progress >= mission.target && !entry.claimed,
    };
  });

  const allCompleted = missions.every((m) => m.progress >= m.mission.target);
  const bonus: WeeklyBonusStatus = {
    id: cfg.completionBonus.id,
    nama: cfg.completionBonus.nama,
    rewards: cfg.completionBonus.rewards,
    allCompleted,
    claimed: state.bonusClaimed,
    claimable: allCompleted && !state.bonusClaimed,
  };

  return { missions, bonus };
}

export function hasClaimableWeeklyMissions(
  save: SaveData,
  data: GameDataBundle,
  nowMs: number = getEventNow(),
): boolean {
  const { missions, bonus } = getWeeklyMissionStatuses(save, data, nowMs);
  return bonus.claimable || missions.some((m) => m.claimable);
}

function applyWeeklyRewardToSave(
  save: SaveData,
  r: WeeklyMissionRewardDef,
  weeklyMissions: WeeklyMissionsSave,
): { save: SaveData; rewards: Required<WeeklyMissionRewardDef> } {
  const rewards: Required<WeeklyMissionRewardDef> = {
    gold: r.gold ?? 0,
    expMaterial: r.expMaterial ?? 0,
    gem: r.gem ?? 0,
    gachaTicket: r.gachaTicket ?? 0,
    legendTicket: r.legendTicket ?? 0,
  };

  const nextSave: SaveData = {
    ...save,
    currencies: {
      ...save.currencies,
      gold: save.currencies.gold + rewards.gold,
      expMaterial: save.currencies.expMaterial + rewards.expMaterial,
      gem: save.currencies.gem + rewards.gem,
      gachaTicket: save.currencies.gachaTicket + rewards.gachaTicket,
      legendTicket: save.currencies.legendTicket + rewards.legendTicket,
    },
    weeklyMissions,
  };

  return { save: nextSave, rewards };
}

export function claimWeeklyMission(
  save: SaveData,
  missionId: string,
  data: GameDataBundle,
  nowMs: number = getEventNow(),
): ClaimWeeklyOutcome | ClaimWeeklyFailure {
  const cfg = data.weeklyMissions;
  const { missions } = getWeeklyMissionStatuses(save, data, nowMs);
  const target = missions.find((m) => m.mission.id === missionId);
  if (!target) {
    return { ok: false, reason: 'Misi mingguan tidak ditemukan.' };
  }
  if (target.claimed) {
    return { ok: false, reason: 'Hadiah misi mingguan sudah diklaim.' };
  }
  if (!target.claimable) {
    return { ok: false, reason: 'Misi mingguan belum selesai.' };
  }

  const state = getNormalizedWeeklyMissionsState(save, cfg, nowMs);
  const nextState: WeeklyMissionsSave = {
    ...state,
    missions: {
      ...state.missions,
      [missionId]: { progress: target.progress, claimed: true },
    },
  };

  const { save: nextSave, rewards } = applyWeeklyRewardToSave(
    save,
    target.mission.rewards,
    nextState,
  );
  return { ok: true, save: nextSave, rewards };
}

export function claimWeeklyBonus(
  save: SaveData,
  data: GameDataBundle,
  nowMs: number = getEventNow(),
): ClaimWeeklyOutcome | ClaimWeeklyFailure {
  const cfg = data.weeklyMissions;
  const { bonus } = getWeeklyMissionStatuses(save, data, nowMs);
  if (bonus.claimed) {
    return { ok: false, reason: 'Bonus mingguan sudah diklaim.' };
  }
  if (!bonus.allCompleted) {
    return {
      ok: false,
      reason: 'Selesaikan seluruh misi mingguan terlebih dahulu.',
    };
  }

  const state = getNormalizedWeeklyMissionsState(save, cfg, nowMs);
  const nextState: WeeklyMissionsSave = {
    ...state,
    bonusClaimed: true,
  };

  const { save: nextSave, rewards } = applyWeeklyRewardToSave(
    save,
    cfg.completionBonus.rewards,
    nextState,
  );
  return { ok: true, save: nextSave, rewards };
}
