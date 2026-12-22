import type { ChapterRewardDef, GameDataBundle } from '../data/types';
import type { SaveData } from '../save/saveManager';

export interface ChapterRewardStatus {
  def: ChapterRewardDef;
  bossCleared: boolean;
  claimed: boolean;
  claimable: boolean;
}

export interface ClaimChapterRewardOutcome {
  ok: true;
  save: SaveData;
  chapter: number;
  legendTicket: number;
  gem: number;
}

export interface ClaimChapterRewardFailure {
  ok: false;
  reason: string;
}

export function getChapterRewardStatus(
  save: SaveData,
  chapter: number,
  data: GameDataBundle,
): ChapterRewardStatus | undefined {
  const def = data.chapterRewards.chapters.find((c) => c.chapter === chapter);
  if (!def) return undefined;

  const bossCleared = save.stageProgress.clearedStageIds.includes(
    def.requiredBossStageId,
  );
  const claimed = (save.claimedChapterRewards ?? []).includes(chapter);

  return {
    def,
    bossCleared,
    claimed,
    claimable: bossCleared && !claimed,
  };
}

export function hasClaimableChapterRewards(
  save: SaveData,
  data: GameDataBundle,
): boolean {
  return data.chapterRewards.chapters.some((ch) => {
    const st = getChapterRewardStatus(save, ch.chapter, data);
    return Boolean(st?.claimable);
  });
}

export function claimChapterReward(
  save: SaveData,
  chapter: number,
  data: GameDataBundle,
): ClaimChapterRewardOutcome | ClaimChapterRewardFailure {
  const status = getChapterRewardStatus(save, chapter, data);
  if (!status) {
    return { ok: false, reason: 'Hadiah chapter tidak ditemukan.' };
  }
  if (!status.bossCleared) {
    return {
      ok: false,
      reason: `Kalahkan boss stage ${status.def.requiredBossStageId} terlebih dahulu.`,
    };
  }
  if (status.claimed) {
    return { ok: false, reason: 'Hadiah chapter ini sudah diklaim.' };
  }

  const { legendTicket, gem } = status.def.rewards;
  const nextClaimed = [...(save.claimedChapterRewards ?? []), chapter];

  const nextSave: SaveData = {
    ...save,
    currencies: {
      ...save.currencies,
      legendTicket: save.currencies.legendTicket + legendTicket,
      gem: save.currencies.gem + gem,
    },
    claimedChapterRewards: nextClaimed,
  };

  return {
    ok: true,
    save: nextSave,
    chapter,
    legendTicket,
    gem,
  };
}
