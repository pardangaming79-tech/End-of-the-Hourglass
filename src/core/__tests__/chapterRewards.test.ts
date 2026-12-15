import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../data/loader';
import {
  createDefaultSave,
  exportSaveCode,
  importSaveCode,
  migrateSaveData,
} from '../../save/saveManager';
import {
  claimChapterReward,
  getChapterRewardStatus,
  hasClaimableChapterRewards,
} from '../chapterRewards';

const data = loadGameData();

describe('Chapter Rewards — Boss Requirement, Once-Only Claim & Legacy Save', () => {
  it('blocks chapter reward until boss stage 10 is cleared and allows claiming once', () => {
    const save = createDefaultSave(1700000000000);
    expect(hasClaimableChapterRewards(save, data)).toBe(false);
    expect(claimChapterReward(save, 1, data).ok).toBe(false);

    // Clear 1-10 boss
    save.stageProgress.clearedStageIds.push('1-10');
    expect(hasClaimableChapterRewards(save, data)).toBe(true);
    expect(getChapterRewardStatus(save, 1, data)?.claimable).toBe(true);

    const c1 = claimChapterReward(save, 1, data);
    expect(c1.ok).toBe(true);
    if (!c1.ok) return;
    expect(c1.legendTicket).toBe(1);
    expect(c1.gem).toBe(100);
    expect(c1.save.currencies.legendTicket).toBe(1);
    expect(c1.save.currencies.gem).toBe(save.currencies.gem + 100);
    expect(hasClaimableChapterRewards(c1.save, data)).toBe(false);

    // Second claim fails
    expect(claimChapterReward(c1.save, 1, data).ok).toBe(false);

    // Persist through save/load
    const code = exportSaveCode(c1.save);
    const restored = importSaveCode(code);
    expect(restored.claimedChapterRewards).toEqual([1]);
    expect(claimChapterReward(restored, 1, data).ok).toBe(false);
  });

  it('allows old saves that already cleared chapters to claim chapter rewards after migration', () => {
    const legacySave = {
      ...createDefaultSave(1700000000000),
      stageProgress: {
        highestClearedStageId: '3-10',
        clearedStageIds: ['1-10', '2-10', '3-10'],
      },
    };
    delete (legacySave as Record<string, unknown>).claimedChapterRewards;

    const migrated = migrateSaveData(legacySave);
    expect(migrated.claimedChapterRewards).toEqual([]);
    expect(hasClaimableChapterRewards(migrated, data)).toBe(true);

    const c3 = claimChapterReward(migrated, 3, data);
    expect(c3.ok).toBe(true);
    if (!c3.ok) return;
    expect(c3.legendTicket).toBe(2);
    expect(c3.gem).toBe(300);
  });
});
