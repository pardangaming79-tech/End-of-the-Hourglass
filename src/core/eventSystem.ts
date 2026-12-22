import type { GameEventDef } from '../data/types';
import type { SaveData } from '../save/saveManager';

export type EventStatus = 'upcoming' | 'active' | 'ended';

let nowProvider: () => number = () => Date.now();
let devTimeOffsetMs = 0;

export function getEventNow(): number {
  return nowProvider() + devTimeOffsetMs;
}

export function setEventNowProvider(provider: (() => number) | null): void {
  nowProvider = provider ?? (() => Date.now());
}

export function shiftEventDevDays(days: number): void {
  devTimeOffsetMs += days * 24 * 60 * 60 * 1000;
}

export function resetEventDevTime(): void {
  devTimeOffsetMs = 0;
}

export function getEventStatus(
  event: GameEventDef,
  nowMs: number = getEventNow(),
): EventStatus {
  const startMs = Date.parse(event.startDate);
  const endMs = Date.parse(event.endDate);
  if (nowMs < startMs) return 'upcoming';
  if (nowMs > endMs) return 'ended';
  return 'active';
}

function formatDurationParts(diffMs: number): string {
  const totalSeconds = Math.max(0, Math.floor(diffMs / 1000));
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (days > 0) {
    return `${days}h ${hours}j`;
  }
  if (hours > 0) {
    return `${hours}j ${minutes}m`;
  }
  if (minutes > 0) {
    return `${minutes}m ${seconds}d`;
  }
  return `${seconds}d`;
}

export function formatEventCountdown(
  event: GameEventDef,
  nowMs: number = getEventNow(),
): string {
  const status = getEventStatus(event, nowMs);
  if (status === 'upcoming') {
    const startMs = Date.parse(event.startDate);
    return `Dimulai dalam ${formatDurationParts(startMs - nowMs)}`;
  }
  if (status === 'active') {
    const endMs = Date.parse(event.endDate);
    return `Event berakhir dalam ${formatDurationParts(endMs - nowMs)}`;
  }
  return 'Selesai';
}

const STATUS_PRIORITY: Record<EventStatus, number> = {
  active: 0,
  upcoming: 1,
  ended: 2,
};

export function sortEventsForSidebar(
  events: GameEventDef[],
  nowMs: number = getEventNow(),
): GameEventDef[] {
  return [...events].sort((a, b) => {
    const sa = STATUS_PRIORITY[getEventStatus(a, nowMs)];
    const sb = STATUS_PRIORITY[getEventStatus(b, nowMs)];
    if (sa !== sb) return sa - sb;
    return Date.parse(a.startDate) - Date.parse(b.startDate);
  });
}

export function hasUnseenActiveEvents(
  events: GameEventDef[],
  save: SaveData,
  nowMs: number = getEventNow(),
): boolean {
  const seen = new Set(save.seenEventIds ?? []);
  return events.some(
    (ev) => getEventStatus(ev, nowMs) === 'active' && !seen.has(ev.id),
  );
}

export function markEventAsSeen(save: SaveData, eventId: string): SaveData {
  const seen = save.seenEventIds ?? [];
  if (seen.includes(eventId)) {
    return save;
  }
  return {
    ...save,
    seenEventIds: [...seen, eventId],
  };
}

export function markActiveEventsAsSeen(
  events: GameEventDef[],
  save: SaveData,
  nowMs: number = getEventNow(),
): SaveData {
  const seen = new Set(save.seenEventIds ?? []);
  let changed = false;
  for (const ev of events) {
    if (getEventStatus(ev, nowMs) === 'active' && !seen.has(ev.id)) {
      seen.add(ev.id);
      changed = true;
    }
  }
  if (!changed) {
    return save;
  }
  return {
    ...save,
    seenEventIds: [...seen],
  };
}
