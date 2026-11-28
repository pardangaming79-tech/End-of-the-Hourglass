import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../data/loader';
import { createDefaultSave } from '../../save/saveManager';
import {
  applyStageVictoryRewards,
  findStageById,
  isStageUnlocked,
} from '../campaignProgress';

const data = loadGameData();

describe('Campaign Progress & Stage Rewards', () => {
  it('unlocks 1-1 initially and unlocks next stages sequentially across chapters', () => {
    let save = createDefaultSave(1700000000000);
    expect(isStageUnlocked('1-1', save, data)).toBe(true);
    expect(isStageUnlocked('1-2', save, data)).toBe(false);
    expect(isStageUnlocked('2-1', save, data)).toBe(false);

    const stage11 = findStageById('1-1', data)!;
    save = applyStageVictoryRewards(save, stage11, data).save;
    expect(isStageUnlocked('1-2', save, data)).toBe(true);
    expect(save.stageProgress.highestClearedStageId).toBe('1-1');

    // Clearing boss 1-10 unlocks 2-1 and grants firstClearGem once
    const boss110 = findStageById('1-10', data)!;
    const firstBossOutcome = applyStageVictoryRewards(save, boss110, data);
    expect(firstBossOutcome.gemEarned).toBe(boss110.rewards.firstClearGem);
    expect(isStageUnlocked('2-1', firstBossOutcome.save, data)).toBe(true);

    const repeatBossOutcome = applyStageVictoryRewards(
      firstBossOutcome.save,
      boss110,
      data,
    );
    expect(repeatBossOutcome.gemEarned).toBe(0);
  });
});
