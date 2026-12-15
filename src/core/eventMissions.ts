import type {
  EventMissionActionType,
  EventMissionDef,
  EventMissionRewardDef,
  GachaPoolId,
  GameDataBundle,
} from '../data/types';
import type {
  EventMissionEntrySave,
  EventMissionsSave,
  SaveData,
} from '../save/saveManager';
import { getEventShopState } from './eventShop';
import { getEventNow, getEventStatus } from './eventSystem';
import { getEventTokenBalance } from './eventTower';
import { recordWeeklyAction } from './weeklyMissions';

export interface EventMissionStatusItem {
  mission: EventMissionDef;
  group: 'daily' | 'eventWide';
  progress: number;
  claimed: boolean;
  claimable: boolean;
}

export interface ClaimMissionOutcome {
  ok: true;
  save: SaveData;
  claimedCount: number;
  rewards: Required<EventMissionRewardDef>;
}

export interface ClaimMissionFailure {
  ok: false;
  reason: string;
}

export function getEventLocalDateKey(nowMs: number = getEventNow()): string {
  const d = new Date(nowMs);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatTimeUntilDailyReset(nowMs: number = getEventNow()): string {
  const d = new Date(nowMs);
  const nextMidnight = new Date(
    d.getFullYear(),
    d.getMonth(),
    d.getDate() + 1,
    0,
    0,
    0,
    0,
  ).getTime();
  const diffSec = Math.max(0, Math.floor((nextMidnight - nowMs) / 1000));
  const hours = Math.floor(diffSec / 3600);
  const mins = Math.floor((diffSec % 3600) / 60);
  return `Reset dalam ${hours}j ${mins}m`;
}

export function getNormalizedEventMissionsState(
  save: SaveData,
  eventId: string,
  nowMs: number = getEventNow(),
): EventMissionsSave {
  const todayKey = getEventLocalDateKey(nowMs);
  const existing = save.eventMissions?.[eventId];
  if (!existing) {
    return {
      lastDailyResetDate: todayKey,
      daily: {},
      eventWide: {},
    };
  }

  if (existing.lastDailyResetDate !== todayKey) {
    return {
      lastDailyResetDate: todayKey,
      daily: {},
      eventWide: { ...existing.eventWide },
    };
  }

  return {
    lastDailyResetDate: existing.lastDailyResetDate,
    daily: { ...existing.daily },
    eventWide: { ...existing.eventWide },
  };
}

export function recordEventAction(
  save: SaveData,
  actionType: EventMissionActionType,
  amount: number,
  data: GameDataBundle,
  detail?: { poolId?: GachaPoolId },
  nowMs: number = getEventNow(),
): SaveData {
  if (amount <= 0) return save;

  const afterWeekly = recordWeeklyAction(save, actionType, amount, data, nowMs);

  const cfg = data.eventMissions;
  const ev = data.events.events.find((e) => e.id === cfg.eventId);
  if (!ev || getEventStatus(ev, nowMs) !== 'active') {
    return afterWeekly;
  }

  const state = getNormalizedEventMissionsState(afterWeekly, cfg.eventId, nowMs);
  let changed = false;

  const updateGroup = (
    missions: EventMissionDef[],
    groupMap: Record<string, EventMissionEntrySave>,
  ): Record<string, EventMissionEntrySave> => {
    const nextMap = { ...groupMap };
    for (const m of missions) {
      if (m.actionType !== actionType) continue;
      if (m.poolFilter && m.poolFilter !== detail?.poolId) continue;
      const prev = nextMap[m.id] ?? { progress: 0, claimed: false };
      const nextProgress = Math.min(m.target, prev.progress + amount);
      if (nextProgress !== prev.progress) {
        nextMap[m.id] = { ...prev, progress: nextProgress };
        changed = true;
      }
    }
    return nextMap;
  };

  const nextDaily = updateGroup(cfg.daily, state.daily);
  const nextEventWide = updateGroup(cfg.eventWide, state.eventWide);

  if (!changed && afterWeekly.eventMissions?.[cfg.eventId]?.lastDailyResetDate === state.lastDailyResetDate) {
    return afterWeekly;
  }

  return {
    ...afterWeekly,
    eventMissions: {
      ...(afterWeekly.eventMissions ?? {}),
      [cfg.eventId]: {
        lastDailyResetDate: state.lastDailyResetDate,
        daily: nextDaily,
        eventWide: nextEventWide,
      },
    },
  };
}

export function canClaimEventMissions(
  eventId: string,
  data: GameDataBundle,
  nowMs: number = getEventNow(),
): boolean {
  const ev = data.events.events.find((e) => e.id === eventId);
  if (!ev || data.eventMissions.eventId !== eventId) return false;
  return getEventShopState(ev, data.eventShop, nowMs).open;
}

export function getEventMissionStatuses(
  save: SaveData,
  eventId: string,
  data: GameDataBundle,
  nowMs: number = getEventNow(),
): EventMissionStatusItem[] {
  const cfg = data.eventMissions;
  if (cfg.eventId !== eventId) return [];

  const state = getNormalizedEventMissionsState(save, eventId, nowMs);
  const canClaimNow = canClaimEventMissions(eventId, data, nowMs);

  const mapGroup = (
    missions: EventMissionDef[],
    group: 'daily' | 'eventWide',
    map: Record<string, EventMissionEntrySave>,
  ): EventMissionStatusItem[] =>
    missions.map((mission) => {
      const entry = map[mission.id] ?? { progress: 0, claimed: false };
      const progress = Math.min(mission.target, entry.progress);
      return {
        mission,
        group,
        progress,
        claimed: entry.claimed,
        claimable: canClaimNow && progress >= mission.target && !entry.claimed,
      };
    });

  return [
    ...mapGroup(cfg.daily, 'daily', state.daily),
    ...mapGroup(cfg.eventWide, 'eventWide', state.eventWide),
  ];
}

export function hasClaimableEventMissions(
  save: SaveData,
  eventId: string,
  data: GameDataBundle,
  nowMs: number = getEventNow(),
): boolean {
  return getEventMissionStatuses(save, eventId, data, nowMs).some(
    (s) => s.claimable,
  );
}

function addMissionRewards(
  totals: Required<EventMissionRewardDef>,
  r: EventMissionRewardDef,
): void {
  totals.tokens += r.tokens ?? 0;
  totals.gem += r.gem ?? 0;
  totals.gachaTicket += r.gachaTicket ?? 0;
  totals.legendTicket += r.legendTicket ?? 0;
}

export function claimEventMission(
  save: SaveData,
  eventId: string,
  missionId: string,
  data: GameDataBundle,
  nowMs: number = getEventNow(),
): ClaimMissionOutcome | ClaimMissionFailure {
  if (!canClaimEventMissions(eventId, data, nowMs)) {
    return { ok: false, reason: 'Misi event tidak dapat diklaim saat ini.' };
  }

  const statuses = getEventMissionStatuses(save, eventId, data, nowMs);
  const target = statuses.find((s) => s.mission.id === missionId);
  if (!target) {
    return { ok: false, reason: 'Misi tidak ditemukan.' };
  }
  if (target.claimed) {
    return { ok: false, reason: 'Hadiah misi sudah diklaim.' };
  }
  if (!target.claimable) {
    return { ok: false, reason: 'Misi belum selesai.' };
  }

  const state = getNormalizedEventMissionsState(save, eventId, nowMs);
  const nextDaily = { ...state.daily };
  const nextEventWide = { ...state.eventWide };

  if (target.group === 'daily') {
    nextDaily[missionId] = { progress: target.progress, claimed: true };
  } else {
    nextEventWide[missionId] = { progress: target.progress, claimed: true };
  }

  const rewards: Required<EventMissionRewardDef> = {
    tokens: 0,
    gem: 0,
    gachaTicket: 0,
    legendTicket: 0,
  };
  addMissionRewards(rewards, target.mission.rewards);

  const nextSave: SaveData = {
    ...save,
    currencies: {
      ...save.currencies,
      gem: save.currencies.gem + rewards.gem,
      gachaTicket: save.currencies.gachaTicket + rewards.gachaTicket,
      legendTicket: save.currencies.legendTicket + rewards.legendTicket,
    },
    eventTokens: {
      ...(save.eventTokens ?? {}),
      [eventId]: getEventTokenBalance(save, eventId) + rewards.tokens,
    },
    eventMissions: {
      ...(save.eventMissions ?? {}),
      [eventId]: {
        lastDailyResetDate: state.lastDailyResetDate,
        daily: nextDaily,
        eventWide: nextEventWide,
      },
    },
  };

  return { ok: true, save: nextSave, claimedCount: 1, rewards };
}

export function claimAllEventMissions(
  save: SaveData,
  eventId: string,
  data: GameDataBundle,
  nowMs: number = getEventNow(),
): ClaimMissionOutcome | ClaimMissionFailure {
  if (!canClaimEventMissions(eventId, data, nowMs)) {
    return { ok: false, reason: 'Misi event tidak dapat diklaim saat ini.' };
  }

  const statuses = getEventMissionStatuses(save, eventId, data, nowMs);
  const claimables = statuses.filter((s) => s.claimable);
  if (claimables.length === 0) {
    return { ok: false, reason: 'Tidak ada misi yang siap diklaim.' };
  }

  const state = getNormalizedEventMissionsState(save, eventId, nowMs);
  const nextDaily = { ...state.daily };
  const nextEventWide = { ...state.eventWide };
  const rewards: Required<EventMissionRewardDef> = {
    tokens: 0,
    gem: 0,
    gachaTicket: 0,
    legendTicket: 0,
  };

  for (const item of claimables) {
    if (item.group === 'daily') {
      nextDaily[item.mission.id] = { progress: item.progress, claimed: true };
    } else {
      nextEventWide[item.mission.id] = {
        progress: item.progress,
        claimed: true,
      };
    }
    addMissionRewards(rewards, item.mission.rewards);
  }

  const nextSave: SaveData = {
    ...save,
    currencies: {
      ...save.currencies,
      gem: save.currencies.gem + rewards.gem,
      gachaTicket: save.currencies.gachaTicket + rewards.gachaTicket,
      legendTicket: save.currencies.legendTicket + rewards.legendTicket,
    },
    eventTokens: {
      ...(save.eventTokens ?? {}),
      [eventId]: getEventTokenBalance(save, eventId) + rewards.tokens,
    },
    eventMissions: {
      ...(save.eventMissions ?? {}),
      [eventId]: {
        lastDailyResetDate: state.lastDailyResetDate,
        daily: nextDaily,
        eventWide: nextEventWide,
      },
    },
  };

  return {
    ok: true,
    save: nextSave,
    claimedCount: claimables.length,
    rewards,
  };
}
