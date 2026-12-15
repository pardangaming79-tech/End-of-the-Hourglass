import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../data/loader';
import { createDefaultSave, exportSaveCode, importSaveCode } from '../../save/saveManager';
import {
  applyTowerVictoryRewards,
  generateTowerFloor,
  getEventTokenBalance,
  getEventTowerProgress,
  getTowerTargetPower,
  isTowerFloorUnlocked,
} from '../eventTower';

const data = loadGameData();
const cfg = data.eventTower;
const EVENT_ID = cfg.eventId;
const ACTIVE_MS = Date.parse('2026-12-20T12:00:00+07:00');
const ENDED_MS = Date.parse('2027-02-05T12:00:00+07:00');
const UPCOMING_MS = Date.parse('2026-12-10T12:00:00+07:00');

describe('Event Tower — Power Curve, Deterministic Floors, Bosses, Rewards & Locks', () => {
  it('has a monotonically increasing Power curve from floor 1 to 250', () => {
    let prev = 0;
    for (let floor = 1; floor <= cfg.totalFloors; floor++) {
      const p = getTowerTargetPower(floor, cfg);
      expect(p).toBeGreaterThan(prev);
      prev = p;
    }
    expect(getTowerTargetPower(1, cfg)).toBe(cfg.basePower);
    expect(getTowerTargetPower(250, cfg)).toBeGreaterThan(150000);
  });

  it('generates deterministic 5-enemy lineups per floor and places bosses every 10 floors with final boss at 250', () => {
    const f1a = generateTowerFloor(1, data);
    const f1b = generateTowerFloor(1, data);
    expect(f1a).toEqual(f1b);
    expect(f1a.enemies.length).toBe(5);
    expect(f1a.isBoss).toBe(false);

    const f10 = generateTowerFloor(10, data);
    expect(f10.isBoss).toBe(true);
    expect(f10.isFinalBoss).toBe(false);
    expect(f10.enemyPreviews.some((e) => e.isBoss)).toBe(true);

    const f250 = generateTowerFloor(250, data);
    expect(f250.isBoss).toBe(true);
    expect(f250.isFinalBoss).toBe(true);
    expect(f250.isMilestone).toBe(true);
  });

  it('grants first-clear tokens once, milestone rewards once, and no rewards on replay without touching Campaign', () => {
    let save = createDefaultSave(ACTIVE_MS);
    const initialClearedCampaign = [...save.stageProgress.clearedStageIds];

    // Floor 1 first clear -> +10 Token Gerhana
    const res1 = applyTowerVictoryRewards(save, EVENT_ID, 1, data, ACTIVE_MS);
    expect(res1.ok).toBe(true);
    if (!res1.ok) return;
    expect(res1.isFirstClear).toBe(true);
    expect(res1.tokensEarned).toBe(cfg.rewards.normalFloorToken);
    expect(getEventTokenBalance(res1.save, EVENT_ID)).toBe(10);
    expect(res1.save.stageProgress.clearedStageIds).toEqual(initialClearedCampaign);

    // Replay floor 1 -> 0 tokens
    const replay1 = applyTowerVictoryRewards(res1.save, EVENT_ID, 1, data, ACTIVE_MS);
    expect(replay1.ok).toBe(true);
    if (!replay1.ok) return;
    expect(replay1.isFirstClear).toBe(false);
    expect(replay1.tokensEarned).toBe(0);
    expect(getEventTokenBalance(replay1.save, EVENT_ID)).toBe(10);

    // Sequential check: cannot clear floor 3 before floor 2
    expect(isTowerFloorUnlocked(3, replay1.save, EVENT_ID, cfg.totalFloors)).toBe(false);
    const skipFail = applyTowerVictoryRewards(replay1.save, EVENT_ID, 3, data, ACTIVE_MS);
    expect(skipFail.ok).toBe(false);

    // Progress through floor 10 (boss) and floor 25 (milestone)
    save = replay1.save;
    for (let f = 2; f <= 25; f++) {
      const r = applyTowerVictoryRewards(save, EVENT_ID, f, data, ACTIVE_MS);
      expect(r.ok).toBe(true);
      if (!r.ok) return;
      save = r.save;
      if (f === 10) {
        expect(r.tokensEarned).toBe(cfg.rewards.bossFloorToken);
      }
      if (f === 25) {
        expect(r.milestoneReached).toBe(25);
        expect(r.legendTicketsEarned).toBe(cfg.rewards.milestoneLegendTickets);
        expect(r.gemEarned).toBe(cfg.rewards.milestoneGem);
      }
    }

    expect(save.currencies.legendTicket).toBe(cfg.rewards.milestoneLegendTickets);
    expect(save.currencies.gem).toBe(300 + cfg.rewards.milestoneGem);
    expect(getEventTowerProgress(save, EVENT_ID).highestClearedFloor).toBe(25);
    expect(getEventTowerProgress(save, EVENT_ID).claimedMilestones).toEqual([25]);

    // Replaying floor 25 grants 0 milestone & 0 tokens
    const replay25 = applyTowerVictoryRewards(save, EVENT_ID, 25, data, ACTIVE_MS);
    expect(replay25.ok).toBe(true);
    if (!replay25.ok) return;
    expect(replay25.tokensEarned).toBe(0);
    expect(replay25.milestoneReached).toBeNull();
    expect(replay25.legendTicketsEarned).toBe(0);
  });

  it('locks tower when event is upcoming or ended and preserves token & progress across save/load', () => {
    const save = createDefaultSave(ACTIVE_MS);
    const clear1 = applyTowerVictoryRewards(save, EVENT_ID, 1, data, ACTIVE_MS);
    expect(clear1.ok).toBe(true);
    if (!clear1.ok) return;

    // Locked when upcoming or ended
    const failUpcoming = applyTowerVictoryRewards(
      clear1.save,
      EVENT_ID,
      2,
      data,
      UPCOMING_MS,
    );
    expect(failUpcoming.ok).toBe(false);

    const failEnded = applyTowerVictoryRewards(
      clear1.save,
      EVENT_ID,
      2,
      data,
      ENDED_MS,
    );
    expect(failEnded.ok).toBe(false);

    // Token & tower progress survive exportSaveCode -> importSaveCode
    const code = exportSaveCode(clear1.save);
    const restored = importSaveCode(code);
    expect(getEventTokenBalance(restored, EVENT_ID)).toBe(cfg.rewards.normalFloorToken);
    expect(getEventTowerProgress(restored, EVENT_ID).highestClearedFloor).toBe(1);
  });
});
