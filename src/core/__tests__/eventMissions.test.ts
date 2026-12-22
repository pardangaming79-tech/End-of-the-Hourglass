import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../data/loader';
import {
  createDefaultSave,
  exportSaveCode,
  importSaveCode,
} from '../../save/saveManager';
import {
  claimAllEventMissions,
  claimEventMission,
  getEventMissionStatuses,
  hasClaimableEventMissions,
  recordEventAction,
} from '../eventMissions';
import { getEventTokenBalance } from '../eventTower';

const data = loadGameData();
const cfg = data.eventMissions;
const EVENT_ID = cfg.eventId;
const ev = data.events.events.find((e) => e.id === EVENT_ID)!;

const DAY1_MS = Date.parse('2026-12-20T12:00:00+07:00');
const DAY2_MS = Date.parse('2026-12-21T08:00:00+07:00');
const UPCOMING_MS = Date.parse('2026-12-10T12:00:00+07:00');
const GRACE_MS = Date.parse(ev.endDate) + 2 * 86400 * 1000;
const AFTER_GRACE_MS = Date.parse(ev.endDate) + 4 * 86400 * 1000;

describe('Event Missions — Tracking, Daily Reset, Pool Filter, Grace Claim & Persistence', () => {
  it('records progress only while event is active and filters summon pool correctly', () => {
    let save = createDefaultSave(DAY1_MS);

    // Upcoming -> ignored
    save = recordEventAction(save, 'towerWin', 3, data, undefined, UPCOMING_MS);
    expect(
      getEventMissionStatuses(save, EVENT_ID, data, DAY1_MS).find(
        (s) => s.mission.id === 'daily_tower_3',
      )?.progress,
    ).toBe(0);

    // Ended -> ignored
    save = recordEventAction(save, 'towerWin', 3, data, undefined, GRACE_MS);
    expect(
      getEventMissionStatuses(save, EVENT_ID, data, DAY1_MS).find(
        (s) => s.mission.id === 'daily_tower_3',
      )?.progress,
    ).toBe(0);

    // Summon 10x on standard pool -> counts for daily_summon_5 & event_summon_30, NOT event_summon_legend_10
    save = recordEventAction(save, 'summon', 10, data, { poolId: 'standard' }, DAY1_MS);
    const statuses1 = getEventMissionStatuses(save, EVENT_ID, data, DAY1_MS);
    expect(statuses1.find((s) => s.mission.id === 'daily_summon_5')?.progress).toBe(5);
    expect(statuses1.find((s) => s.mission.id === 'event_summon_30')?.progress).toBe(10);
    expect(
      statuses1.find((s) => s.mission.id === 'event_summon_legend_10')?.progress,
    ).toBe(0);

    // Summon 10x on legend pool -> counts for event_summon_legend_10 too
    save = recordEventAction(save, 'summon', 10, data, { poolId: 'legend' }, DAY1_MS);
    const statuses2 = getEventMissionStatuses(save, EVENT_ID, data, DAY1_MS);
    expect(statuses2.find((s) => s.mission.id === 'event_summon_30')?.progress).toBe(20);
    expect(
      statuses2.find((s) => s.mission.id === 'event_summon_legend_10')?.progress,
    ).toBe(10);
  });

  it('resets daily missions on new day while keeping event-wide progress', () => {
    let save = createDefaultSave(DAY1_MS);
    save = recordEventAction(save, 'towerWin', 3, data, undefined, DAY1_MS);

    const day1Statuses = getEventMissionStatuses(save, EVENT_ID, data, DAY1_MS);
    expect(day1Statuses.find((s) => s.mission.id === 'daily_tower_3')?.progress).toBe(3);
    expect(day1Statuses.find((s) => s.mission.id === 'event_tower_30')?.progress).toBe(3);

    // Next day: daily resets to 0, event-wide stays at 3
    const day2Statuses = getEventMissionStatuses(save, EVENT_ID, data, DAY2_MS);
    expect(day2Statuses.find((s) => s.mission.id === 'daily_tower_3')?.progress).toBe(0);
    expect(day2Statuses.find((s) => s.mission.id === 'event_tower_30')?.progress).toBe(3);
  });

  it('grants mission rewards only once and clears claimable red dot after claiming all', () => {
    let save = createDefaultSave(DAY1_MS);
    save = recordEventAction(save, 'towerWin', 3, data, undefined, DAY1_MS);
    save = recordEventAction(save, 'campaignWin', 3, data, undefined, DAY1_MS);

    expect(hasClaimableEventMissions(save, EVENT_ID, data, DAY1_MS)).toBe(true);

    const claimOne = claimEventMission(save, EVENT_ID, 'daily_tower_3', data, DAY1_MS);
    expect(claimOne.ok).toBe(true);
    if (!claimOne.ok) return;
    expect(getEventTokenBalance(claimOne.save, EVENT_ID)).toBe(15);

    // Re-claiming same mission fails
    const reclaim = claimEventMission(
      claimOne.save,
      EVENT_ID,
      'daily_tower_3',
      data,
      DAY1_MS,
    );
    expect(reclaim.ok).toBe(false);

    // Claim All claims remaining claimable mission(s)
    const claimAll = claimAllEventMissions(claimOne.save, EVENT_ID, data, DAY1_MS);
    expect(claimAll.ok).toBe(true);
    if (!claimAll.ok) return;
    expect(claimAll.claimedCount).toBe(1);
    expect(getEventTokenBalance(claimAll.save, EVENT_ID)).toBe(30);
    expect(hasClaimableEventMissions(claimAll.save, EVENT_ID, data, DAY1_MS)).toBe(
      false,
    );
  });

  it('allows claiming completed event-wide missions during grace period and rejects after grace', () => {
    let save = createDefaultSave(DAY1_MS);
    save = recordEventAction(save, 'summon', 10, data, { poolId: 'legend' }, DAY1_MS);

    // Claim during grace period succeeds
    const graceClaim = claimEventMission(
      save,
      EVENT_ID,
      'event_summon_legend_10',
      data,
      GRACE_MS,
    );
    expect(graceClaim.ok).toBe(true);
    if (!graceClaim.ok) return;
    expect(getEventTokenBalance(graceClaim.save, EVENT_ID)).toBe(50);
    expect(graceClaim.save.currencies.legendTicket).toBe(1);

    // Claim after grace period fails
    const lateClaim = claimEventMission(
      save,
      EVENT_ID,
      'event_summon_legend_10',
      data,
      AFTER_GRACE_MS,
    );
    expect(lateClaim.ok).toBe(false);
  });

  it('persists mission progress and claim status across export/import Save Code', () => {
    let save = createDefaultSave(DAY1_MS);
    save = recordEventAction(save, 'heroUpgrade', 5, data, undefined, DAY1_MS);
    const claimed = claimEventMission(save, EVENT_ID, 'daily_upgrade_3', data, DAY1_MS);
    expect(claimed.ok).toBe(true);
    if (!claimed.ok) return;

    const code = exportSaveCode(claimed.save);
    const restored = importSaveCode(code);
    const statuses = getEventMissionStatuses(restored, EVENT_ID, data, DAY1_MS);
    expect(statuses.find((s) => s.mission.id === 'daily_upgrade_3')?.claimed).toBe(true);
    expect(statuses.find((s) => s.mission.id === 'event_upgrade_20')?.progress).toBe(5);
  });
});
