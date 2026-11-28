import type { ElementId, ElementsData } from '../data/types';

export type ElementRelation = 'advantage' | 'disadvantage' | 'neutral';

export function getElementRelation(
  attacker: ElementId,
  defender: ElementId,
  elementsData: ElementsData,
): ElementRelation {
  const attackerDef = elementsData.elements.find((e) => e.id === attacker);
  if (!attackerDef) {
    return 'neutral';
  }
  if (attackerDef.counters.includes(defender)) {
    return 'advantage';
  }
  if (attackerDef.counteredBy.includes(defender)) {
    return 'disadvantage';
  }
  return 'neutral';
}

export function getElementCounterMultiplier(
  attacker: ElementId,
  defender: ElementId,
  elementsData: ElementsData,
): number {
  const relation = getElementRelation(attacker, defender, elementsData);
  if (relation === 'advantage') {
    return 1 + elementsData.advantageModifier;
  }
  if (relation === 'disadvantage') {
    return 1 + elementsData.disadvantageModifier;
  }
  return 1;
}
