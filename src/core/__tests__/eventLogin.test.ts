import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../data/loader';
import {
  createDefaultSave,
  exportSaveCode,
  importSaveCode,
} from '../../save/saveManager';
import {
  claimEventLoginReward,
  getEventLoginDayStates,
  getEventLoginProgress,
  hasClaimableEventLogin,
  isEventLoginCompleted,
} from '../eventLogin';
import { getEventTokenBalance } from '../eventTower';

const data = loadGameData();
const EVENT_ID = data.eventLogin.eventId;
const ev = data.events.events.find((e) => e.id === EVENT_ID)!;

const DAY1_MS = Date.parse('2026-12-15T10:00:00+07:00');
const DAY2_MS = Date.parse('2026-12-16T10:00:00+07:00');
const DAY4_MS = Date.parse('2026-12-18T10:00:00+07:00'); // skipped day 3
const ENDED_MS = Date.parse(ev.endDate) + 60_000;

describe('Event Login — 7-Day Sequential Calendar Claims & Persistence', () => {
  it('claims day 1, rejects second claim on same day, and advances to day 2 next day', () => {
    const save = createDefaultSave(DAY1_MS);
    expect(hasClaimableEventLogin(save, EVENT_ID, data, DAY1_MS)).toBe(true);

    // Day 1: 20 Token Gerhana + 2000 Gold
    const c1 = claimEventLoginReward(save, EVENT_ID, data, DAY1_MS);
    expect(c1.ok).toBe(true);
    if (!c1.ok) return;
    expect(c1.day).toBe(1);
    expect(getEventTokenBalance(c1.save, EVENT_ID)).toBe(20);
    expect(c1.save.currencies.gold).toBe(save.currencies.gold + 2000);
    expect(hasClaimableEventLogin(c1.save, EVENT_ID, data, DAY1_MS)).toBe(false);

    // Second claim on same calendar day -> rejected
    const c1Again = claimEventLoginReward(c1.save, EVENT_ID, data, DAY1_MS + 3600_000);
    expect(c1Again.ok).toBe(false);

    // Next calendar day -> claims Day 2 (5 EXP material besar)
    expect(hasClaimableEventLogin(c1.save, EVENT_ID, data, DAY2_MS)).toBe(true);
    const c2 = claimEventLoginReward(c1.save, EVENT_ID, data, DAY2_MS);
    expect(c2.ok).toBe(true);
    if (!c2.ok) return;
    expect(c2.day).toBe(2);
    expect(c2.save.currencies.expMaterial).toBe(save.currencies.expMaterial + 5);
  });

  it('continues sequentially if a day is skipped and marks completed after day 7', () => {
    let save = createDefaultSave(DAY1_MS);
    const c1 = claimEventLoginReward(save, EVENT_ID, data, DAY1_MS);
    expect(c1.ok).toBe(true);
    if (!c1.ok) return;
    save = c1.save;

    // Skip Dec 16 & Dec 17, claim on Dec 18 -> must still be Day 2 (not reset to Day 1)
    const c2 = claimEventLoginReward(save, EVENT_ID, data, DAY4_MS);
    expect(c2.ok).toBe(true);
    if (!c2.ok) return;
    expect(c2.day).toBe(2);
    save = c2.save;

    // Claim Days 3 through 7 on consecutive days
    for (let offset = 1; offset <= 5; offset++) {
      const ms = DAY4_MS + offset * 86400 * 1000;
      const res = claimEventLoginReward(save, EVENT_ID, data, ms);
      expect(res.ok).toBe(true);
      if (!res.ok) return;
      save = res.save;
    }

    expect(isEventLoginCompleted(save, EVENT_ID, data)).toBe(true);
    expect(getEventLoginProgress(save, EVENT_ID).claimedCount).toBe(7);
    expect(hasClaimableEventLogin(save, EVENT_ID, data, DAY4_MS + 10 * 86400 * 1000)).toBe(false);
    expect(
      getEventLoginDayStates(save, EVENT_ID, data, DAY4_MS + 10 * 86400 * 1000).every(
        (d) => d.status === 'claimed',
      ),
    ).toBe(true);
    // Day 6 fragments + Day 7 Legend Ticket + tokens
    expect(save.currencies.legendTicket).toBe(1);
    expect(save.heroes.find((h) => h.heroId === 'dawn_vanguard')?.fragments).toBe(10);
    expect(save.heroes.find((h) => h.heroId === 'void_reaper')?.fragments).toBe(10);
    expect(getEventTokenBalance(save, EVENT_ID)).toBe(20 + 30 + 50);
  });

  it('rejects claim when event has ended and persists progress across save/load', () => {
    const save = createDefaultSave(DAY1_MS);
    const endedRes = claimEventLoginReward(save, EVENT_ID, data, ENDED_MS);
    expect(endedRes.ok).toBe(false);

    const c1 = claimEventLoginReward(save, EVENT_ID, data, DAY1_MS);
    expect(c1.ok).toBe(true);
    if (!c1.ok) return;

    const code = exportSaveCode(c1.save);
    const restored = importSaveCode(code);
    expect(getEventLoginProgress(restored, EVENT_ID).claimedCount).toBe(1);
    expect(getEventLoginProgress(restored, EVENT_ID).lastClaimDate).toBe('2026-12-15');
  });
});
