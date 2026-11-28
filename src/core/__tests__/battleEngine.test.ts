import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../data/loader';
import type { ElementId, RoleId } from '../../data/types';
import { BattleEngine, type BattleUnitInput } from '../battleEngine';
import { evaluateTeamCombos } from '../comboSystem';
import { getElementCounterMultiplier, getElementRelation } from '../elementSystem';

const data = loadGameData();

function makeUnit(
  id: string,
  overrides: Partial<BattleUnitInput> = {},
): BattleUnitInput {
  return {
    instanceId: id,
    heroId: 'test_hero',
    nama: id,
    element: 'api' as ElementId,
    role: 'vanguard' as RoleId,
    slot: 0,
    maxHp: 2000,
    atk: 100,
    def: 50,
    speed: 100,
    ultimateName: 'Test Ult',
    ...overrides,
  };
}

describe('Element Counter System', () => {
  it('applies +25% advantage and -25% disadvantage across the 5-element cycle', () => {
    expect(getElementRelation('api', 'daun', data.elements)).toBe('advantage');
    expect(getElementCounterMultiplier('api', 'daun', data.elements)).toBe(1.25);

    expect(getElementRelation('daun', 'api', data.elements)).toBe('disadvantage');
    expect(getElementCounterMultiplier('daun', 'api', data.elements)).toBe(0.75);

    expect(getElementRelation('daun', 'tanah', data.elements)).toBe('advantage');
    expect(getElementRelation('tanah', 'listrik', data.elements)).toBe('advantage');
    expect(getElementRelation('listrik', 'air', data.elements)).toBe('advantage');
    expect(getElementRelation('air', 'api', data.elements)).toBe('advantage');
  });

  it('treats Cahaya and Dark as mutual counters (+25% both ways) and unrelated as neutral', () => {
    expect(getElementCounterMultiplier('cahaya', 'dark', data.elements)).toBe(1.25);
    expect(getElementCounterMultiplier('dark', 'cahaya', data.elements)).toBe(1.25);
    expect(getElementRelation('api', 'listrik', data.elements)).toBe('neutral');
    expect(getElementCounterMultiplier('api', 'listrik', data.elements)).toBe(1);
  });
});

describe('Elemental Combo System', () => {
  it('activates Scald, Deepwood, Eclipse, and Elemental Nexus based on team elements', () => {
    const scald = evaluateTeamCombos(['api', 'air'], data.combos);
    expect(scald.activeCombos.map((c) => c.id)).toEqual(['scald']);
    expect(scald.damageBonusPercent).toBeCloseTo(0.1);

    const eclipse = evaluateTeamCombos(['cahaya', 'dark'], data.combos);
    expect(eclipse.activeCombos.map((c) => c.id)).toEqual(['eclipse']);
    expect(eclipse.damageBonusPercent).toBeCloseTo(0.15);

    const deepwood = evaluateTeamCombos(['daun', 'tanah'], data.combos);
    expect(deepwood.activeCombos.map((c) => c.id)).toEqual(['deepwood']);
    expect(deepwood.hpBonusPercent).toBeCloseTo(0.1);
  });

  it('caps active combos at maxActiveCombos (3) even when 5 elements satisfy 4+ combos', () => {
    // Api, Air, Listrik, Daun, Tanah satisfies: Scald, Thunderstorm, Kathula, Deepwood, Elemental Nexus (5 combos)
    const summary = evaluateTeamCombos(
      ['api', 'air', 'listrik', 'daun', 'tanah'],
      data.combos,
    );
    expect(summary.activeCombos.length).toBe(data.combos.maxActiveCombos);
    expect(summary.activeCombos.length).toBe(3);
  });
});

describe('BattleEngine Mana, Ultimate & Targeting', () => {
  it('grants +manaOnAttack per attack and +manaOnHit when hit, holding player Ultimate in manual mode', () => {
    const engine = new BattleEngine({
      data,
      autoUlt: false,
      playerTeam: [makeUnit('p1', { speed: 100, maxHp: 5000, atk: 50 })],
      enemyTeam: [makeUnit('e1', { speed: 100, maxHp: 5000, atk: 50 })],
    });

    // Step once past attackInterval (1.2s): both attack once (+10) and get hit once (+5) = 15 mana
    engine.step(1.21);
    const p1 = engine.getUnit('p1')!;
    const e1 = engine.getUnit('e1')!;
    expect(p1.mana).toBe(data.battleRules.manaOnAttack + data.battleRules.manaOnHit);
    expect(e1.mana).toBe(data.battleRules.manaOnAttack + data.battleRules.manaOnHit);

    // Advance until mana reaches 100 (7 attacks * 15 = 105 -> capped at 100)
    for (let i = 0; i < 6; i++) {
      engine.step(1.2);
    }

    // Player holds Ultimate (mana = 100, isUltimateReady = true)
    expect(p1.mana).toBe(data.battleRules.maxMana);
    expect(p1.isUltimateReady).toBe(true);

    // Enemy fires Ultimate automatically and resets mana to 0
    expect(e1.mana).toBe(0);
    expect(e1.isUltimateReady).toBe(false);

    // Manual trigger fires player Ultimate and resets mana to 0
    const ultEvents = engine.triggerUltimate('p1');
    expect(ultEvents.some((e) => e.type === 'attack' && e.isUltimate)).toBe(true);
    expect(p1.mana).toBe(0);
    expect(p1.isUltimateReady).toBe(false);
  });

  it('fires player Ultimate automatically when Auto-Ult is enabled', () => {
    const engine = new BattleEngine({
      data,
      autoUlt: true,
      playerTeam: [makeUnit('p1', { speed: 100, maxHp: 5000, atk: 50 })],
      enemyTeam: [makeUnit('e1', { speed: 100, maxHp: 5000, atk: 50 })],
    });

    let playerUltFired = false;
    for (let i = 0; i < 8; i++) {
      const events = engine.step(1.2);
      if (
        events.some(
          (e) => e.type === 'attack' && e.attackerId === 'p1' && e.isUltimate,
        )
      ) {
        playerUltFired = true;
      }
    }

    expect(playerUltFired).toBe(true);
    expect(engine.getUnit('p1')!.mana).toBeLessThan(data.battleRules.maxMana);
  });

  it('targets front row first, Reaper targets back/lowest HP, and Support heals lowest HP ally', () => {
    const engine = new BattleEngine({
      data,
      playerTeam: [
        makeUnit('p_front_vanguard', { role: 'vanguard', slot: 0, speed: 120 }),
        makeUnit('p_reaper', { role: 'reaper', slot: 2, speed: 110 }),
        makeUnit('p_support', { role: 'support', slot: 3, speed: 105, atk: 200 }),
      ],
      enemyTeam: [
        makeUnit('e_front_warden', { role: 'warden', slot: 0, speed: 50, maxHp: 3000 }),
        makeUnit('e_back_deadeye', { role: 'deadeye', slot: 2, speed: 50, maxHp: 900 }),
      ],
    });

    // Injure p_front_vanguard so support has a clear lowest-HP ally
    engine.getUnit('p_front_vanguard')!.hp = 500;

    const events = engine.step(1.25);

    const vanguardAtk = events.find(
      (e) => e.type === 'attack' && e.attackerId === 'p_front_vanguard',
    );
    expect(vanguardAtk?.type === 'attack' && vanguardAtk.targetId).toBe('e_front_warden');

    const reaperAtk = events.find(
      (e) => e.type === 'attack' && e.attackerId === 'p_reaper',
    );
    expect(reaperAtk?.type === 'attack' && reaperAtk.targetId).toBe('e_back_deadeye');

    const supportHeal = events.find(
      (e) => e.type === 'heal' && e.sourceId === 'p_support',
    );
    expect(supportHeal?.type === 'heal' && supportHeal.targetId).toBe('p_front_vanguard');
  });
});
