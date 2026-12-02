import type { ElementId, RarityId, RoleId } from '../data/types';

export type HeroListTab = 'list' | 'gallery';
export type HeroSortKey = 'rarity' | 'power' | 'level' | 'element';

export interface HeroNavigationState {
  tab: HeroListTab;
  elementFilter: ElementId | 'all';
  roleFilter: RoleId | 'all';
  rarityFilter: RarityId | 'all';
  sortBy: HeroSortKey;
  scrollY: number;
  selectedHeroId: string | null;
  orderedHeroIds: string[];
}

export const heroNavigationState: HeroNavigationState = {
  tab: 'list',
  elementFilter: 'all',
  roleFilter: 'all',
  rarityFilter: 'all',
  sortBy: 'rarity',
  scrollY: 0,
  selectedHeroId: null,
  orderedHeroIds: [],
};
