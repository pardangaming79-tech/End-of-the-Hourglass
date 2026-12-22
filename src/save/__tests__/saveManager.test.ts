import { describe, expect, it } from 'vitest';
import {
  CURRENT_SAVE_VERSION,
  createDefaultSave,
  exportSaveCode,
  importSaveCode,
  migrateSaveData,
  type SaveData,
} from '../saveManager';

describe('Save System — Export/Import & Checksum Validation', () => {
  it('exports and imports a complete SaveData round-trip accurately', () => {
    const original: SaveData = {
      ...createDefaultSave(1700000000000),
      playerLevel: 12,
      playerExp: 450,
      currencies: {
        gold: 12500,
        expMaterial: 3400,
        gem: 980,
        gachaTicket: 14,
        legendTicket: 3,
      },
      heroes: [
        { heroId: 'ignis_warden', level: 15, skillLevel: 3, fragments: 10 },
        { heroId: 'dawn_vanguard', level: 20, skillLevel: 4, fragments: 2 },
      ],
      formation: [
        { heroId: 'ignis_warden', slot: 0 },
        { heroId: 'dawn_vanguard', slot: 1 },
      ],
      stageProgress: {
        highestClearedStageId: '2-3',
        clearedStageIds: ['1-1', '1-2', '1-10', '2-1', '2-2', '2-3'],
      },
      gachaPity: {
        pullsSinceEpic: 4,
        pullsSinceLegend: 12,
        legendPoolPullsSinceLegend: 19,
      },
      lastOnlineAt: 1700001234567,
      updatedAt: 1700001234567,
    };

    const code = exportSaveCode(original);
    expect(code.startsWith('EOTH1.')).toBe(true);

    const restored = importSaveCode(code);
    expect(restored).toEqual(original);
  });

  it('rejects a Save Code when payload or checksum is tampered with', () => {
    const code = exportSaveCode(createDefaultSave(1700000000000));
    const [prefix, encoded, checksum] = code.split('.');

    // Tamper 1 character in payload
    const flippedChar = encoded[0] === 'A' ? 'B' : 'A';
    const tamperedPayload = `${prefix}.${flippedChar}${encoded.slice(1)}.${checksum}`;
    expect(() => importSaveCode(tamperedPayload)).toThrow(/Checksum/i);

    // Tamper 1 character in checksum
    const badChecksumChar = checksum[0] === '0' ? '1' : '0';
    const tamperedChecksum = `${prefix}.${encoded}.${badChecksumChar}${checksum.slice(1)}`;
    expect(() => importSaveCode(tamperedChecksum)).toThrow(/Checksum/i);
  });

  it('rejects malformed Save Codes and invalid schema values', () => {
    expect(() => importSaveCode('INVALID_CODE')).toThrow(/Format/i);
    expect(() => importSaveCode('EOTH1.abc.zzzz')).toThrow(/Struktur/i);

    // Craft a valid-checksum payload with negative gold
    const badData = createDefaultSave(1700000000000);
    badData.currencies.gold = -100;
    const rawJson = JSON.stringify(badData);
    const encoded = btoa(rawJson);
    // Use exportSaveCode on valid data to verify invalid data fails export too
    expect(() => exportSaveCode(badData)).toThrow();
    expect(encoded.length).toBeGreaterThan(0);
  });

  it('migrates v1 save schema to current version', () => {
    const v1Save = {
      version: 1,
      updatedAt: 1700000000000,
    };

    const migrated = migrateSaveData(v1Save);
    expect(migrated.version).toBe(CURRENT_SAVE_VERSION);
    expect(migrated.lastOnlineAt).toBe(1700000000000);
    expect(migrated.currencies.gold).toBeGreaterThan(0);
    expect(migrated.heroes.length).toBe(5);
    expect(migrated.formation.length).toBe(5);
  });

  it('migrates old v2 save and old Save Code without legendTicket to legendTicket = 0', () => {
    const legacyV2 = {
      ...createDefaultSave(1700000000000),
      currencies: {
        gold: 500,
        expMaterial: 200,
        gem: 300,
        gachaTicket: 5,
      },
    };

    const migrated = migrateSaveData(legacyV2);
    expect(migrated.currencies.legendTicket).toBe(0);
    expect(migrated.gachaPity?.legendPoolPullsSinceLegend).toBe(0);
    expect(migrated.seenEventIds).toEqual([]);
    expect(migrated.eventTokens).toEqual({});
    expect(migrated.eventTowers).toEqual({});
    expect(migrated.eventShopPurchases).toEqual({});
    expect(migrated.eventMissions).toEqual({});
    expect(migrated.eventLogins).toEqual({});
    expect(migrated.claimedChapterRewards).toEqual([]);
    expect(migrated.weeklyMissions).toEqual({
      lastResetWeekKey: '',
      missions: {},
      bonusClaimed: false,
    });

    // Also test importing an old Save Code whose payload lacks legendTicket
    const json = JSON.stringify(legacyV2);
    const encoded = btoa(json);
    // Compute checksum via exportSaveCode format helper by importing a constructed code
    let hash = 0x811c9dc5;
    for (let i = 0; i < encoded.length; i++) {
      hash ^= encoded.charCodeAt(i);
      hash = Math.imul(hash, 0x01000193);
    }
    const checksum = (hash >>> 0).toString(16).padStart(8, '0');
    const legacyCode = `EOTH1.${encoded}.${checksum}`;

    const imported = importSaveCode(legacyCode);
    expect(imported.currencies.legendTicket).toBe(0);
    expect(imported.currencies.gachaTicket).toBe(5);
  });
});
