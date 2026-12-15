import { afterEach, describe, expect, it } from 'vitest';
import { loadGameData } from '../../data/loader';
import { createDefaultSave } from '../../save/saveManager';
import {
  formatEventCountdown,
  getEventNow,
  getEventStatus,
  hasUnseenActiveEvents,
  markActiveEventsAsSeen,
  resetEventDevTime,
  setEventNowProvider,
  shiftEventDevDays,
  sortEventsForSidebar,
} from '../eventSystem';

const data = loadGameData();
const eclipseEvent = data.events.events.find((e) => e.id === 'eclipse-01')!;

afterEach(() => {
  setEventNowProvider(null);
  resetEventDevTime();
});

describe('Event System — Status, Countdown & Red Dot Notification', () => {
  it('determines event status as upcoming, active, or ended based on current time', () => {
    const startMs = Date.parse(eclipseEvent.startDate);
    const endMs = Date.parse(eclipseEvent.endDate);

    expect(getEventStatus(eclipseEvent, startMs - 60_000)).toBe('upcoming');
    expect(getEventStatus(eclipseEvent, startMs)).toBe('active');
    expect(getEventStatus(eclipseEvent, startMs + 3600_000)).toBe('active');
    expect(getEventStatus(eclipseEvent, endMs)).toBe('active');
    expect(getEventStatus(eclipseEvent, endMs + 1)).toBe('ended');
  });

  it('formats countdown text for upcoming, active, and ended events', () => {
    const startMs = Date.parse(eclipseEvent.startDate);
    const endMs = Date.parse(eclipseEvent.endDate);

    // 2 days and 3 hours before start
    const beforeStart = startMs - (2 * 86400 + 3 * 3600) * 1000;
    expect(formatEventCountdown(eclipseEvent, beforeStart)).toBe(
      'Dimulai dalam 2h 3j',
    );

    // 19 hours and 20 minutes before end
    const beforeEnd = endMs - (19 * 3600 + 20 * 60) * 1000;
    expect(formatEventCountdown(eclipseEvent, beforeEnd)).toBe(
      'Event berakhir dalam 19j 20m',
    );

    // After end
    expect(formatEventCountdown(eclipseEvent, endMs + 1000)).toBe('Selesai');
  });

  it('supports injectable clock provider and dev day shift without mutating save', () => {
    const baseMs = Date.parse('2026-12-15T12:00:00+07:00');
    setEventNowProvider(() => baseMs);
    expect(getEventNow()).toBe(baseMs);
    expect(getEventStatus(eclipseEvent)).toBe('active');

    shiftEventDevDays(60);
    expect(getEventStatus(eclipseEvent)).toBe('ended');

    resetEventDevTime();
    expect(getEventStatus(eclipseEvent)).toBe('active');
  });

  it('shows red dot only when an active event has not been seen and clears it after viewing', () => {
    const activeMs = Date.parse('2026-12-20T12:00:00+07:00');
    const upcomingMs = Date.parse('2026-12-10T12:00:00+07:00');
    const endedMs = Date.parse('2027-02-05T12:00:00+07:00');

    const save = createDefaultSave(activeMs);

    // Not active yet -> no red dot
    expect(hasUnseenActiveEvents([eclipseEvent], save, upcomingMs)).toBe(false);

    // Active and unseen -> shows red dot
    expect(hasUnseenActiveEvents([eclipseEvent], save, activeMs)).toBe(true);

    // After opening EventScene -> marked seen, red dot disappears
    const seenSave = markActiveEventsAsSeen([eclipseEvent], save, activeMs);
    expect(seenSave.seenEventIds).toContain('eclipse-01');
    expect(hasUnseenActiveEvents([eclipseEvent], seenSave, activeMs)).toBe(false);

    // Ended -> no red dot even on a fresh save
    expect(hasUnseenActiveEvents([eclipseEvent], save, endedMs)).toBe(false);
  });

  it('sorts active events above upcoming and ended events in sidebar', () => {
    const nowMs = Date.parse('2026-12-20T12:00:00+07:00');
    const endedEv = {
      ...eclipseEvent,
      id: 'past',
      startDate: '2026-10-01T00:00:00+07:00',
      endDate: '2026-10-15T00:00:00+07:00',
    };
    const upcomingEv = {
      ...eclipseEvent,
      id: 'future',
      startDate: '2027-03-01T00:00:00+07:00',
      endDate: '2027-03-15T00:00:00+07:00',
    };
    const sorted = sortEventsForSidebar([endedEv, upcomingEv, eclipseEvent], nowMs);
    expect(sorted.map((e) => e.id)).toEqual(['eclipse-01', 'future', 'past']);
  });
});
