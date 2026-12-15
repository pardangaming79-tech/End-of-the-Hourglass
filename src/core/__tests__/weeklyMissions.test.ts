import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../data/loader';
import {
  createDefaultSave,
  exportSaveCode,
  importSaveCode,
} from '../../save/saveManager';
import { recordEventAction } from '../eventMissions';
import {
  claimWeeklyBonus,
  claimWeeklyMission,
  getWeeklyMissionStatuses,
  hasClaimableWeeklyMissions,
} from '../weeklyMissions';

const data = loadGameData();

// 2026-12-13 is Sunday, 2026-12-14 is Monday (00:00 reset)
const SUNDAY_NIGHT_MS = Date.parse('2026-12-13T23:59:00+07:00');
const MONDAY_RESET_MS = Date.parse('2026-12-14T00:00:00+07:00');
const NEXT_MONDAY_MS = Date.parse('2026-12-21T00:00:00+07:00');

describe('Weekly Missions — Monday 00:00 Reset, Completion Bonus & Persistence', () => {
  it('tracks actions year-round (even outside events) and resets exactly on Monday 00:00', () => {
    // 2026-12-13 is before eclipse-01 starts (2026-12-15), yet weekly missions must still track!
    let save = createDefaultSave(SUNDAY_NIGHT_MS);
    save = recordEventAction(save, 'campaignWin', 20, data, undefined, SUNDAY_NIGHT_MS);
    save = recordEventAction(save, 'afkClaim', 5, data, undefined, SUNDAY_NIGHT_MS);

    const sunStatuses = getWeeklyMissionStatuses(save, data, SUNDAY_NIGHT_MS);
    expect(
      sunStatuses.missions.find((m) => m.mission.id === 'weekly_campaign_20')
        ?.progress,
    ).toBe(20);
    expect(
      sunStatuses.missions.find((m) => m.mission.id === 'weekly_afk_5')?.progress,
    ).toBe(5);
    expect(hasClaimableWeeklyMissions(save, data, SUNDAY_NIGHT_MS)).toBe(true);

    // At Monday 00:00:00, weekly progress resets to 0
    const monStatuses = getWeeklyMissionStatuses(save, data, MONDAY_RESET_MS);
    expect(monStatuses.missions.every((m) => m.progress === 0 && !m.claimed)).toBe(
      true,
    );
    expect(hasClaimableWeeklyMissions(save, data, MONDAY_RESET_MS)).toBe(false);
  });

  it('requires all 4 missions completed before claiming bonus and grants rewards once per week', () => {
    let save = createDefaultSave(MONDAY_RESET_MS);
    save = recordEventAction(save, 'campaignWin', 20, data, undefined, MONDAY_RESET_MS);
    save = recordEventAction(
      save,
      'summon',
      10,
      data,
      { poolId: 'standard' },
      MONDAY_RESET_MS,
    );
    save = recordEventAction(save, 'heroUpgrade', 10, data, undefined, MONDAY_RESET_MS);

    // Only 3 of 4 done -> bonus cannot be claimed yet
    expect(claimWeeklyBonus(save, data, MONDAY_RESET_MS).ok).toBe(false);

    // Complete 4th mission (afkClaim)
    save = recordEventAction(save, 'afkClaim', 5, data, undefined, MONDAY_RESET_MS);

    // Claim individual mission once
    const cCamp = claimWeeklyMission(save, 'weekly_campaign_20', data, MONDAY_RESET_MS);
    expect(cCamp.ok).toBe(true);
    if (!cCamp.ok) return;
    expect(cCamp.rewards.gold).toBe(5000);
    expect(
      claimWeeklyMission(cCamp.save, 'weekly_campaign_20', data, MONDAY_RESET_MS).ok,
    ).toBe(false);

    // Now bonus can be claimed once
    const cBonus = claimWeeklyBonus(cCamp.save, data, MONDAY_RESET_MS);
    expect(cBonus.ok).toBe(true);
    if (!cBonus.ok) return;
    expect(cBonus.rewards.legendTicket).toBe(1);
    expect(cBonus.rewards.gem).toBe(100);
    expect(cBonus.save.currencies.legendTicket).toBe(1);
    expect(claimWeeklyBonus(cBonus.save, data, MONDAY_RESET_MS).ok).toBe(false);

    // Persist through save/load
    const code = exportSaveCode(cBonus.save);
    const restored = importSaveCode(code);
    const restoredStatuses = getWeeklyMissionStatuses(restored, data, MONDAY_RESET_MS);
    expect(
      restoredStatuses.missions.find((m) => m.mission.id === 'weekly_campaign_20')
        ?.claimed,
    ).toBe(true);
    expect(restoredStatuses.bonus.claimed).toBe(true);

    // Next Monday resets bonusClaimed as well
    const nextWeekStatuses = getWeeklyMissionStatuses(restored, data, NEXT_MONDAY_MS);
    expect(nextWeekStatuses.bonus.claimed).toBe(false);
    expect(nextWeekStatuses.bonus.allCompleted).toBe(false);
  });
});
