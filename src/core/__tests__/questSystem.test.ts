import { describe, expect, it } from 'vitest';
import { createDefaultSave } from '../../save/saveManager';
import {
  claimDailyMilestone,
  claimQuestReward,
  ensureQuestState,
  getCompletedDailyCount,
  hasClaimableQuests,
  trackQuestProgress,
} from '../questSystem';

describe('Quest System — Daily Rotating/Scaling & Multi-Day Weekly Quests', () => {
  it('rotates daily quests each day and increases difficulty with each day streak', () => {
    const day1 = new Date(2026, 11, 1, 10, 0, 0).getTime();
    const day2 = new Date(2026, 11, 2, 10, 0, 0).getTime();
    const day4 = new Date(2026, 11, 4, 10, 0, 0).getTime();

    const save0 = createDefaultSave(day1);
    const e1 = ensureQuestState(save0, day1);
    expect(e1.state.dailyStreakDay).toBe(1);
    expect(e1.state.dailyItems).toHaveLength(4);

    // Day 2: rotates quests & increases targets
    const e2 = ensureQuestState(e1.save, day2);
    expect(e2.didReset).toBe(true);
    expect(e2.state.dailyStreakDay).toBe(2);
    expect(e2.state.dailyItems.map((q) => q.id)).not.toEqual(
      e1.state.dailyItems.map((q) => q.id),
    );

    // Day 3+: targets & rewards are higher than Day 1
    const e3 = ensureQuestState(e2.save, day4);
    expect(e3.state.dailyStreakDay).toBe(3);
    const d1Battle = e1.state.dailyItems.find((q) => q.type === 'battle_win');
    const d3Battle = e3.state.dailyItems.find((q) => q.type === 'battle_win');
    if (d1Battle && d3Battle) {
      expect(d3Battle.target).toBeGreaterThan(d1Battle.target);
      expect(d3Battle.rewardGold).toBeGreaterThan(d1Battle.rewardGold);
    }
  });

  it('prevents weekly multi-day login quest from finishing in 1 day and advances across days', () => {
    const day1 = new Date(2026, 11, 1, 9, 0, 0).getTime();
    const day1Later = new Date(2026, 11, 1, 21, 0, 0).getTime();
    const day2 = new Date(2026, 11, 2, 9, 0, 0).getTime();

    const save0 = createDefaultSave(day1);
    const e1 = ensureQuestState(save0, day1);
    const loginQ1 = e1.state.weeklyItems.find((q) => q.type === 'login_day')!;
    expect(loginQ1.progress).toBe(1);
    expect(loginQ1.target).toBe(4);
    expect(loginQ1.progress).toBeLessThan(loginQ1.target);

    // Same day later -> still 1/4
    const e1Later = ensureQuestState(e1.save, day1Later);
    expect(e1Later.state.weeklyItems.find((q) => q.type === 'login_day')!.progress).toBe(1);

    // Next day -> increments to 2/4
    const e2 = ensureQuestState(e1Later.save, day2);
    expect(e2.state.weeklyItems.find((q) => q.type === 'login_day')!.progress).toBe(2);
  });

  it('tracks quest progress and grants Gold, Gem, and Ticket on claim', () => {
    const day1 = new Date(2026, 11, 1, 10, 0, 0).getTime();
    let save = createDefaultSave(day1);
    const ensured = ensureQuestState(save, day1);
    save = ensured.save;

    const battleQuest = ensured.state.dailyItems.find((q) => q.type === 'battle_win')!;
    save = trackQuestProgress(save, 'battle_win', battleQuest.target, day1);

    const claimRes = claimQuestReward(save, 'daily', battleQuest.id, day1);
    expect(claimRes.ok).toBe(true);
    if (!claimRes.ok) return;

    expect(claimRes.save.currencies.gold).toBe(save.currencies.gold + battleQuest.rewardGold);
    expect(claimRes.save.currencies.gem).toBe(save.currencies.gem + battleQuest.rewardGem);
    expect(claimRes.save.currencies.gachaTicket).toBe(
      save.currencies.gachaTicket + battleQuest.rewardTicket,
    );

    // Cannot claim twice
    const secondClaim = claimQuestReward(claimRes.save, 'daily', battleQuest.id, day1);
    expect(secondClaim.ok).toBe(false);
  });

  it('unlocks and claims daily milestone rewards at 2 completed quests and all daily quests', () => {
    const day1 = new Date(2026, 11, 1, 10, 0, 0).getTime();
    const day2 = new Date(2026, 11, 2, 10, 0, 0).getTime();

    let save = createDefaultSave(day1);
    const ensured = ensureQuestState(save, day1);
    save = ensured.save;

    const milestones = ensured.state.dailyMilestones ?? [];
    expect(milestones).toHaveLength(2);
    expect(milestones[0].requiredCount).toBe(2);
    expect(milestones[1].requiredCount).toBe(ensured.state.dailyItems.length);

    // Cannot claim 2-quest milestone when 0 quests are completed
    const earlyClaim = claimDailyMilestone(save, 'daily_milestone_2', day1);
    expect(earlyClaim.ok).toBe(false);

    // Complete 2 daily quests and claim both individual quests
    const firstTwo = ensured.state.dailyItems.slice(0, 2);
    for (const q of firstTwo) {
      save = trackQuestProgress(save, q.type, q.target, day1);
      const qClaim = claimQuestReward(save, 'daily', q.id, day1);
      expect(qClaim.ok).toBe(true);
      if (qClaim.ok) save = qClaim.save;
    }

    expect(getCompletedDailyCount(save.quests!)).toBe(2);
    // Milestone 2 should still make hasClaimableQuests true even after individual claims
    expect(hasClaimableQuests(save, day1)).toBe(true);

    const m2Claim = claimDailyMilestone(save, 'daily_milestone_2', day1);
    expect(m2Claim.ok).toBe(true);
    if (!m2Claim.ok) return;
    expect(m2Claim.save.currencies.gold).toBe(save.currencies.gold + milestones[0].rewardGold);
    expect(m2Claim.save.currencies.gem).toBe(save.currencies.gem + milestones[0].rewardGem);
    expect(m2Claim.save.currencies.gachaTicket).toBe(
      save.currencies.gachaTicket + milestones[0].rewardTicket,
    );
    save = m2Claim.save;

    // Cannot claim 2-quest milestone twice, and all-daily milestone is still locked
    expect(claimDailyMilestone(save, 'daily_milestone_2', day1).ok).toBe(false);
    expect(claimDailyMilestone(save, 'daily_milestone_all', day1).ok).toBe(false);

    // Complete remaining daily quests
    const remaining = ensured.state.dailyItems.slice(2);
    for (const q of remaining) {
      save = trackQuestProgress(save, q.type, q.target, day1);
    }
    expect(getCompletedDailyCount(save.quests!)).toBe(ensured.state.dailyItems.length);

    const mAllClaim = claimDailyMilestone(save, 'daily_milestone_all', day1);
    expect(mAllClaim.ok).toBe(true);
    if (!mAllClaim.ok) return;
    expect(mAllClaim.save.currencies.gem).toBe(save.currencies.gem + milestones[1].rewardGem);
    expect(mAllClaim.save.currencies.gachaTicket).toBe(
      save.currencies.gachaTicket + milestones[1].rewardTicket,
    );

    // Resets milestones on next day
    const nextDay = ensureQuestState(mAllClaim.save, day2);
    expect(nextDay.state.dailyMilestones?.every((m) => !m.claimed)).toBe(true);
  });
});

