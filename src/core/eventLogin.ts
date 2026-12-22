import type {
  EventLoginDayDef,
  EventLoginRewardsDef,
  GameDataBundle,
} from '../data/types';
import type {
  EventLoginProgressSave,
  GearInventorySave,
  OwnedHeroSave,
  SaveData,
} from '../save/saveManager';
import { getEventLocalDateKey } from './eventMissions';
import { getEventNow, getEventStatus } from './eventSystem';
import { getEventTokenBalance } from './eventTower';

export type EventLoginDayStatus = 'claimed' | 'claimable' | 'locked';

export interface EventLoginDayState {
  dayDef: EventLoginDayDef;
  status: EventLoginDayStatus;
}

export interface EventLoginClaimOutcome {
  ok: true;
  save: SaveData;
  day: number;
  rewards: EventLoginRewardsDef;
  completed: boolean;
}

export interface EventLoginClaimFailure {
  ok: false;
  reason: string;
}

export function getEventLoginProgress(
  save: SaveData,
  eventId: string,
): EventLoginProgressSave {
  return (
    save.eventLogins?.[eventId] ?? {
      claimedCount: 0,
      lastClaimDate: null,
    }
  );
}

export function isEventLoginCompleted(
  save: SaveData,
  eventId: string,
  data: GameDataBundle,
): boolean {
  const prog = getEventLoginProgress(save, eventId);
  return prog.claimedCount >= data.eventLogin.days.length;
}

export function canClaimEventLoginToday(
  save: SaveData,
  eventId: string,
  data: GameDataBundle,
  nowMs: number = getEventNow(),
): boolean {
  const cfg = data.eventLogin;
  if (cfg.eventId !== eventId) return false;
  const ev = data.events.events.find((e) => e.id === eventId);
  if (!ev || getEventStatus(ev, nowMs) !== 'active') {
    return false;
  }

  const prog = getEventLoginProgress(save, eventId);
  if (prog.claimedCount >= cfg.days.length) {
    return false;
  }

  const todayKey = getEventLocalDateKey(nowMs);
  return prog.lastClaimDate !== todayKey;
}

export function hasClaimableEventLogin(
  save: SaveData,
  eventId: string,
  data: GameDataBundle,
  nowMs: number = getEventNow(),
): boolean {
  return canClaimEventLoginToday(save, eventId, data, nowMs);
}

export function getEventLoginDayStates(
  save: SaveData,
  eventId: string,
  data: GameDataBundle,
  nowMs: number = getEventNow(),
): EventLoginDayState[] {
  const prog = getEventLoginProgress(save, eventId);
  const canClaimToday = canClaimEventLoginToday(save, eventId, data, nowMs);

  return data.eventLogin.days.map((dayDef) => {
    if (dayDef.day <= prog.claimedCount) {
      return { dayDef, status: 'claimed' };
    }
    if (dayDef.day === prog.claimedCount + 1 && canClaimToday) {
      return { dayDef, status: 'claimable' };
    }
    return { dayDef, status: 'locked' };
  });
}

export function claimEventLoginReward(
  save: SaveData,
  eventId: string,
  data: GameDataBundle,
  nowMs: number = getEventNow(),
): EventLoginClaimOutcome | EventLoginClaimFailure {
  const cfg = data.eventLogin;
  if (cfg.eventId !== eventId) {
    return { ok: false, reason: 'Data login event tidak ditemukan.' };
  }

  const ev = data.events.events.find((e) => e.id === eventId);
  if (!ev || getEventStatus(ev, nowMs) !== 'active') {
    return { ok: false, reason: 'Event tidak aktif.' };
  }

  const prog = getEventLoginProgress(save, eventId);
  if (prog.claimedCount >= cfg.days.length) {
    return { ok: false, reason: 'Semua hadiah login 7 hari sudah diklaim.' };
  }

  const todayKey = getEventLocalDateKey(nowMs);
  if (prog.lastClaimDate === todayKey) {
    return { ok: false, reason: 'Hadiah login hari ini sudah diklaim.' };
  }

  const dayDef = cfg.days[prog.claimedCount];
  const r = dayDef.rewards;

  const nextCurrencies = {
    ...save.currencies,
    gold: save.currencies.gold + (r.gold ?? 0),
    expMaterial: save.currencies.expMaterial + (r.expMaterial ?? 0),
    gem: save.currencies.gem + (r.gem ?? 0),
    gachaTicket: save.currencies.gachaTicket + (r.gachaTicket ?? 0),
    legendTicket: save.currencies.legendTicket + (r.legendTicket ?? 0),
  };

  const nextHeroes: OwnedHeroSave[] = save.heroes.map((h) => ({ ...h }));
  if (r.fragments) {
    for (const frag of r.fragments) {
      const existing = nextHeroes.find((h) => h.heroId === frag.heroId);
      if (existing) {
        existing.fragments += frag.amount;
      } else {
        nextHeroes.push({
          heroId: frag.heroId,
          level: 1,
          skillLevel: 1,
          fragments: frag.amount,
        });
      }
    }
  }

  const nextGears: GearInventorySave[] = (save.gears ?? []).map((g) => ({
    ...g,
  }));
  if (r.gearMaterial && r.gearMaterial > 0) {
    const gearId = 'material_gear';
    const existingGear = nextGears.find((g) => g.id === gearId);
    if (existingGear) {
      existingGear.count += r.gearMaterial;
    } else {
      nextGears.push({
        id: gearId,
        nama: 'Material Gear',
        rarity: 'rare',
        count: r.gearMaterial,
      });
    }
  }

  const nextClaimedCount = prog.claimedCount + 1;

  const nextSave: SaveData = {
    ...save,
    currencies: nextCurrencies,
    heroes: nextHeroes,
    gears: nextGears,
    eventTokens: {
      ...(save.eventTokens ?? {}),
      [eventId]: getEventTokenBalance(save, eventId) + (r.tokens ?? 0),
    },
    eventLogins: {
      ...(save.eventLogins ?? {}),
      [eventId]: {
        claimedCount: nextClaimedCount,
        lastClaimDate: todayKey,
      },
    },
  };

  return {
    ok: true,
    save: nextSave,
    day: dayDef.day,
    rewards: r,
    completed: nextClaimedCount >= cfg.days.length,
  };
}
