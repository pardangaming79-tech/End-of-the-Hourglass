import type {
  DailyMilestoneSave,
  QuestItemSave,
  QuestStateSave,
  SaveData,
} from '../save/saveManager';
import { getLocalDateKey } from './shopSystem';

export type QuestActionType = QuestItemSave['type'];

/**
 * Returns an ISO-style week key (YYYY-Www) in local time so weekly quests
 * reset once per calendar week.
 */
export function getLocalWeekKey(timestamp: number = Date.now()): string {
  const d = new Date(timestamp);
  const utc = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const dayNum = utc.getUTCDay() || 7;
  utc.setUTCDate(utc.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((utc.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${utc.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

interface DailyTemplate {
  id: string;
  type: QuestActionType;
  label: (target: number) => string;
  baseTarget: number;
  stepPerDay: number;
  baseGold: number;
  baseGem: number;
  baseTicket: number;
}

const DAILY_POOL: DailyTemplate[] = [
  {
    id: 'daily_battle',
    type: 'battle_win',
    label: (t) => `Win ${t} Campaign Battles`,
    baseTarget: 2,
    stepPerDay: 1.5,
    baseGold: 600,
    baseGem: 40,
    baseTicket: 0,
  },
  {
    id: 'daily_gacha',
    type: 'gacha_pull',
    label: (t) => `Summon ${t} Heroes`,
    baseTarget: 1,
    stepPerDay: 1,
    baseGold: 500,
    baseGem: 50,
    baseTicket: 0,
  },
  {
    id: 'daily_upgrade',
    type: 'hero_upgrade',
    label: (t) => `Upgrade Hero Levels ${t}x`,
    baseTarget: 2,
    stepPerDay: 1.5,
    baseGold: 700,
    baseGem: 45,
    baseTicket: 0,
  },
  {
    id: 'daily_afk',
    type: 'afk_claim',
    label: (t) => `Claim AFK Chest ${t}x`,
    baseTarget: 1,
    stepPerDay: 0.5,
    baseGold: 400,
    baseGem: 35,
    baseTicket: 0,
  },
  {
    id: 'daily_shop',
    type: 'shop_buy',
    label: (t) => `Purchase ${t} Shop Item${t > 1 ? 's' : ''}`,
    baseTarget: 1,
    stepPerDay: 0.5,
    baseGold: 500,
    baseGem: 40,
    baseTicket: 1,
  },
];

function generateDailyQuests(streakDay: number): QuestItemSave[] {
  const dayOffset = Math.max(0, streakDay - 1);
  // Rotate 4 out of 5 templates each day so daily quests change every day
  const picked: DailyTemplate[] = [];
  for (let i = 0; i < 4; i++) {
    picked.push(DAILY_POOL[(dayOffset + i) % DAILY_POOL.length]);
  }

  return picked.map((tpl) => {
    const target = Math.max(1, Math.floor(tpl.baseTarget + dayOffset * tpl.stepPerDay));
    const rewardScale = 1 + dayOffset * 0.25;
    return {
      id: `${tpl.id}_d${streakDay}`,
      type: tpl.type,
      title: tpl.label(target),
      progress: 0,
      target,
      rewardGold: Math.round(tpl.baseGold * rewardScale),
      rewardGem: Math.round(tpl.baseGem * rewardScale),
      rewardTicket: tpl.baseTicket + (dayOffset >= 2 && tpl.id === 'daily_battle' ? 1 : 0),
      claimed: false,
    };
  });
}

function generateDailyMilestones(totalDailyCount: number): DailyMilestoneSave[] {
  return [
    {
      id: 'daily_milestone_2',
      requiredCount: Math.min(2, totalDailyCount),
      label: '2 Quests',
      rewardGold: 1000,
      rewardGem: 120,
      rewardTicket: 1,
      claimed: false,
    },
    {
      id: 'daily_milestone_all',
      requiredCount: totalDailyCount,
      label: `All (${totalDailyCount}/${totalDailyCount})`,
      rewardGold: 2500,
      rewardGem: 300,
      rewardTicket: 2,
      claimed: false,
    },
  ];
}

export function getCompletedDailyCount(state: QuestStateSave): number {
  return state.dailyItems.filter((q) => q.progress >= q.target).length;
}

function generateWeeklyQuests(weekKey: string): QuestItemSave[] {
  // Weekly quests are intentionally multi-day and cannot be completed in a single day
  return [
    {
      id: `weekly_login_${weekKey}`,
      type: 'login_day',
      title: 'Play on 4 Different Days',
      progress: 1,
      target: 4,
      rewardGold: 5000,
      rewardGem: 350,
      rewardTicket: 3,
      claimed: false,
    },
    {
      id: `weekly_battle_${weekKey}`,
      type: 'battle_win',
      title: 'Win 25 Campaign Battles',
      progress: 0,
      target: 25,
      rewardGold: 4500,
      rewardGem: 250,
      rewardTicket: 2,
      claimed: false,
    },
    {
      id: `weekly_gacha_${weekKey}`,
      type: 'gacha_pull',
      title: 'Perform 20 Hero Summons',
      progress: 0,
      target: 20,
      rewardGold: 3500,
      rewardGem: 300,
      rewardTicket: 3,
      claimed: false,
    },
    {
      id: `weekly_upgrade_${weekKey}`,
      type: 'hero_upgrade',
      title: 'Upgrade Hero Levels 20x',
      progress: 0,
      target: 20,
      rewardGold: 4000,
      rewardGem: 200,
      rewardTicket: 2,
      claimed: false,
    },
    {
      id: `weekly_shop_${weekKey}`,
      type: 'shop_buy',
      title: 'Purchase 10 Shop Items',
      progress: 0,
      target: 10,
      rewardGold: 3000,
      rewardGem: 200,
      rewardTicket: 1,
      claimed: false,
    },
  ];
}

export function ensureQuestState(
  save: SaveData,
  now: number = Date.now(),
): { save: SaveData; state: QuestStateSave; didReset: boolean } {
  const todayKey = getLocalDateKey(now);
  const weekKey = getLocalWeekKey(now);
  const existing = save.quests;

  if (!existing) {
    const dailyItems = generateDailyQuests(1);
    const state: QuestStateSave = {
      dailyDateKey: todayKey,
      dailyStreakDay: 1,
      dailyItems,
      dailyMilestones: generateDailyMilestones(dailyItems.length),
      weeklyKey: weekKey,
      lastLoginTrackedDate: todayKey,
      weeklyItems: generateWeeklyQuests(weekKey),
    };
    return { save: { ...save, quests: state }, state, didReset: true };
  }

  let didReset = false;
  let dailyDateKey = existing.dailyDateKey;
  let dailyStreakDay = existing.dailyStreakDay;
  let dailyItems = existing.dailyItems;
  let dailyMilestones = existing.dailyMilestones;

  if (dailyDateKey !== todayKey) {
    dailyDateKey = todayKey;
    dailyStreakDay = existing.dailyStreakDay + 1;
    dailyItems = generateDailyQuests(dailyStreakDay);
    dailyMilestones = generateDailyMilestones(dailyItems.length);
    didReset = true;
  } else if (!dailyMilestones || dailyMilestones.length === 0) {
    dailyMilestones = generateDailyMilestones(dailyItems.length);
    didReset = true;
  }

  let nextWeeklyKey = existing.weeklyKey;
  let lastLoginTrackedDate = existing.lastLoginTrackedDate;
  let weeklyItems = existing.weeklyItems;

  if (nextWeeklyKey !== weekKey) {
    nextWeeklyKey = weekKey;
    lastLoginTrackedDate = todayKey;
    weeklyItems = generateWeeklyQuests(weekKey);
    didReset = true;
  } else if (lastLoginTrackedDate !== todayKey) {
    lastLoginTrackedDate = todayKey;
    weeklyItems = weeklyItems.map((q) =>
      q.type === 'login_day'
        ? { ...q, progress: Math.min(q.target, q.progress + 1) }
        : q,
    );
    didReset = true;
  }

  if (!didReset) {
    return { save, state: existing, didReset: false };
  }

  const nextState: QuestStateSave = {
    dailyDateKey,
    dailyStreakDay,
    dailyItems,
    dailyMilestones,
    weeklyKey: nextWeeklyKey,
    lastLoginTrackedDate,
    weeklyItems,
  };
  return { save: { ...save, quests: nextState }, state: nextState, didReset: true };
}

export function trackQuestProgress(
  save: SaveData,
  action: QuestActionType,
  amount: number = 1,
  now: number = Date.now(),
): SaveData {
  if (amount <= 0) return save;
  const ensured = ensureQuestState(save, now);
  const st = ensured.state;

  const updateList = (list: QuestItemSave[]): QuestItemSave[] =>
    list.map((q) =>
      q.type === action
        ? { ...q, progress: Math.min(q.target, q.progress + amount) }
        : q,
    );

  return {
    ...ensured.save,
    quests: {
      ...st,
      dailyItems: updateList(st.dailyItems),
      weeklyItems: updateList(st.weeklyItems),
    },
  };
}

export type QuestClaimResult =
  | {
      ok: true;
      save: SaveData;
      gold: number;
      gem: number;
      ticket: number;
    }
  | {
      ok: false;
      reason: string;
    };

export function claimQuestReward(
  save: SaveData,
  scope: 'daily' | 'weekly',
  questId: string,
  now: number = Date.now(),
): QuestClaimResult {
  const ensured = ensureQuestState(save, now);
  const st = ensured.state;
  const list = scope === 'daily' ? st.dailyItems : st.weeklyItems;
  const target = list.find((q) => q.id === questId);

  if (!target) {
    return { ok: false, reason: 'Quest not found.' };
  }
  if (target.claimed) {
    return { ok: false, reason: 'Quest already claimed.' };
  }
  if (target.progress < target.target) {
    return { ok: false, reason: 'Quest not completed yet.' };
  }

  const updatedList = list.map((q) =>
    q.id === questId ? { ...q, claimed: true } : q,
  );

  const nextSave: SaveData = {
    ...ensured.save,
    currencies: {
      ...ensured.save.currencies,
      gold: ensured.save.currencies.gold + target.rewardGold,
      gem: ensured.save.currencies.gem + target.rewardGem,
      gachaTicket: ensured.save.currencies.gachaTicket + target.rewardTicket,
    },
    quests: {
      ...st,
      dailyItems: scope === 'daily' ? updatedList : st.dailyItems,
      weeklyItems: scope === 'weekly' ? updatedList : st.weeklyItems,
    },
  };

  return {
    ok: true,
    save: nextSave,
    gold: target.rewardGold,
    gem: target.rewardGem,
    ticket: target.rewardTicket,
  };
}

export function claimDailyMilestone(
  save: SaveData,
  milestoneId: string,
  now: number = Date.now(),
): QuestClaimResult {
  const ensured = ensureQuestState(save, now);
  const st = ensured.state;
  const milestones = st.dailyMilestones ?? generateDailyMilestones(st.dailyItems.length);
  const target = milestones.find((m) => m.id === milestoneId);

  if (!target) {
    return { ok: false, reason: 'Milestone not found.' };
  }
  if (target.claimed) {
    return { ok: false, reason: 'Milestone already claimed.' };
  }

  const completedCount = getCompletedDailyCount(st);
  if (completedCount < target.requiredCount) {
    return {
      ok: false,
      reason: `Complete ${target.requiredCount} daily quests first (${completedCount}/${target.requiredCount}).`,
    };
  }

  const updatedMilestones = milestones.map((m) =>
    m.id === milestoneId ? { ...m, claimed: true } : m,
  );

  const nextSave: SaveData = {
    ...ensured.save,
    currencies: {
      ...ensured.save.currencies,
      gold: ensured.save.currencies.gold + target.rewardGold,
      gem: ensured.save.currencies.gem + target.rewardGem,
      gachaTicket: ensured.save.currencies.gachaTicket + target.rewardTicket,
    },
    quests: {
      ...st,
      dailyMilestones: updatedMilestones,
    },
  };

  return {
    ok: true,
    save: nextSave,
    gold: target.rewardGold,
    gem: target.rewardGem,
    ticket: target.rewardTicket,
  };
}

export function hasClaimableQuests(
  save: SaveData,
  now: number = Date.now(),
): boolean {
  const ensured = ensureQuestState(save, now);
  const all = [...ensured.state.dailyItems, ...ensured.state.weeklyItems];
  if (all.some((q) => !q.claimed && q.progress >= q.target)) {
    return true;
  }
  const completedDaily = getCompletedDailyCount(ensured.state);
  const milestones = ensured.state.dailyMilestones ?? [];
  return milestones.some((m) => !m.claimed && completedDaily >= m.requiredCount);
}
