import type { ComboDef, CombosData, ElementId } from '../data/types';

export interface ActiveComboSummary {
  activeCombos: ComboDef[];
  damageBonusPercent: number;
  hpBonusPercent: number;
  allStatBonusPercent: number;
}

export function isComboSatisfied(
  combo: ComboDef,
  teamElements: ElementId[],
): boolean {
  if (teamElements.length === 0) {
    return false;
  }

  const uniqueElements = new Set(teamElements);
  if (combo.syarat.type === 'elements') {
    return combo.syarat.elements.every((el) => uniqueElements.has(el));
  }
  return uniqueElements.size >= combo.syarat.minUniqueElements;
}

/**
 * Evaluates active elemental combos for a team, respecting maxActiveCombos
 * from combos.json.
 */
export function evaluateTeamCombos(
  teamElements: ElementId[],
  combosData: CombosData,
): ActiveComboSummary {
  const activeCombos: ComboDef[] = [];

  for (const combo of combosData.combos) {
    if (activeCombos.length >= combosData.maxActiveCombos) {
      break;
    }
    if (isComboSatisfied(combo, teamElements)) {
      activeCombos.push(combo);
    }
  }

  let damageBonusPercent = 0;
  let hpBonusPercent = 0;
  let allStatBonusPercent = 0;

  for (const combo of activeCombos) {
    if (combo.bonus.stat === 'damage') {
      damageBonusPercent += combo.bonus.percent;
    } else if (combo.bonus.stat === 'hp') {
      hpBonusPercent += combo.bonus.percent;
    } else if (combo.bonus.stat === 'all') {
      allStatBonusPercent += combo.bonus.percent;
    }
  }

  return {
    activeCombos,
    damageBonusPercent,
    hpBonusPercent,
    allStatBonusPercent,
  };
}
