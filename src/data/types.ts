export type ElementId =
  | 'api'
  | 'daun'
  | 'tanah'
  | 'listrik'
  | 'air'
  | 'cahaya'
  | 'dark';

export type RoleId =
  | 'warden'
  | 'vanguard'
  | 'reaper'
  | 'deadeye'
  | 'support';

export type RarityId =
  | 'common'
  | 'uncommon'
  | 'rare'
  | 'epic'
  | 'legend';

export interface ElementDef {
  id: ElementId;
  nama: string;
  color: string;
  counters: ElementId[];
  counteredBy: ElementId[];
}

export interface ElementsData {
  advantageModifier: number;
  disadvantageModifier: number;
  elements: ElementDef[];
}

export type ComboSyarat =
  | {
      type: 'elements';
      elements: ElementId[];
    }
  | {
      type: 'unique_elements';
      minUniqueElements: number;
    };

export interface ComboBonus {
  stat: 'damage' | 'hp' | 'all';
  percent: number;
  label: string;
}

export interface ComboDef {
  id: string;
  nama: string;
  syarat: ComboSyarat;
  bonus: ComboBonus;
  batasStack: number;
}

export interface CombosData {
  defaultBonusPercent: number;
  maxActiveCombos: number;
  combos: ComboDef[];
}

export interface RoleDef {
  id: RoleId;
  nama: string;
  classicRole: string;
  preferredRow: 'front' | 'back';
  targetPriority: 'front' | 'lowest_hp_or_back' | 'lowest_hp_ally';
  fungsi: string;
}

export interface RolesData {
  teamFormation: {
    totalSlots: number;
    frontSlots: number;
    backSlots: number;
  };
  roles: RoleDef[];
}

export interface RarityDef {
  id: RarityId;
  nama: string;
  warna: string;
  colorHex: string;
  glowHex?: string;
  bgTopHex?: string;
  bgBottomHex?: string;
  stars?: number;
  gachaRate: number;
  maxLevel: number;
  gearSlots: number;
  statMultiplier: number;
  catatan: string;
}

export interface RarityData {
  rarities: RarityDef[];
}

export interface HeroBaseStats {
  hp: number;
  atk: number;
  def: number;
  speed: number;
}

export interface HeroDef {
  id: string;
  nama: string;
  element: ElementId;
  role: RoleId;
  rarity: RarityId;
  baseStats: HeroBaseStats;
  ultimateName: string;
  ultimateDescription: string;
  artworkUrl?: string;
}

export interface HeroesData {
  heroes: HeroDef[];
}

export interface StageEnemyDef {
  heroId: string;
  level: number;
  slot: number;
}

export interface StageRewardsDef {
  gold: number;
  expMaterial: number;
  firstClearGem?: number;
}

export interface StageDef {
  id: string;
  chapter: number;
  stageNumber: number;
  nama: string;
  isBoss: boolean;
  bossMechanic?: string;
  recommendedPower: number;
  enemies: StageEnemyDef[];
  rewards: StageRewardsDef;
}

export interface ChapterDef {
  chapter: number;
  nama: string;
  stages: StageDef[];
}

export interface StagesData {
  chapters: ChapterDef[];
}

export interface BattleRulesData {
  maxMana: number;
  manaOnAttack: number;
  manaOnHit: number;
  baseAttackIntervalSeconds: number;
  referenceSpeed: number;
  minAttackIntervalSeconds: number;
  ultimateDamageMultiplier: number;
  supportAttackHealMultiplier: number;
  supportUltimateHealMultiplier: number;
  defMitigationConstant: number;
  minDamage: number;
}

export interface PowerConfigData {
  hpWeight: number;
  atkWeight: number;
  defWeight: number;
  speedWeight: number;
  skillBonusPerLevel: number;
  gearBonusPerLevel: number;
  levelStatGrowthPerLevel: number;
  upgradeBaseGoldCost: number;
  upgradeGoldCostPerLevel: number;
  upgradeBaseExpCost: number;
  upgradeExpCostPerLevel: number;
}

export type GachaPoolId = 'standard' | 'element' | 'legend';

export interface GachaPoolDef {
  id: GachaPoolId;
  nama: string;
  requiredClearedStageId: string | null;
  description: string;
  rateOverrides: Record<RarityId, number> | null;
  heroIds?: string[];
  legendPityEnabled?: boolean;
  pullCurrency?: 'standard' | 'legendTicket';
}

export type LegendPoolRewardKind =
  | 'hero'
  | 'legendFragment'
  | 'expMaterial'
  | 'gold'
  | 'gearMaterial'
  | 'gachaTicket'
  | 'gem';

export interface LegendPoolRewardDef {
  id: string;
  kind: LegendPoolRewardKind;
  nama: string;
  rate: number;
  amount: number;
  rarity: RarityId;
  heroIds?: string[];
}

export interface GachaConfigData {
  ticketCostPerPull: number;
  legendTicketCostPerPull: number;
  gemCostPerPull: number;
  epicPityPulls: number;
  legendPityPulls: number;
  legendPoolPityPulls: number;
  duplicateFragmentsByRarity: Record<RarityId, number>;
  legendPoolRewards: LegendPoolRewardDef[];
  pools: GachaPoolDef[];
}

export type ShopRewardType = 'gold' | 'expMaterial' | 'gachaTicket' | 'fragment';
export type ShopCurrencyType = 'gold' | 'gem' | 'free';

export interface ShopItemTemplate {
  templateId: string;
  nama: string;
  rewardType: ShopRewardType;
  heroId?: string;
  amount: number;
  currency: ShopCurrencyType;
  price: number;
}

export interface ShopConfigData {
  dailyItemCount: number;
  maxManualRefreshPerDay: number;
  manualRefreshGemCost: number;
  dailyFreePool: ShopItemTemplate[];
  dailyPaidPool: ShopItemTemplate[];
  regularItems: ShopItemTemplate[];
}

export interface DropGearDef {
  id: string;
  nama: string;
  rarity: RarityId;
}

export interface DropConfigData {
  normalStage: {
    gearDropChance: number;
    fragmentDropChance: number;
    fragmentAmount: number;
    gearPool: DropGearDef[];
  };
  bossStage: {
    rareGearDropChance: number;
    fragmentDropChance: number;
    fragmentAmount: number;
    rareGearPool: DropGearDef[];
  };
}

export interface AfkConfigData {
  maxAccumulationHours: number;
  minClaimSeconds: number;
  baseGoldPerHour: number;
  goldPerHourPerStage: number;
  baseExpPerHour: number;
  expPerHourPerStage: number;
  quickBattleHours: number;
  maxQuickBattlePerDay: number;
  quickBattleGemCost: number;
}

export type EventTabId = 'stage' | 'toko' | 'misi' | 'login';

export interface GameEventDef {
  id: string;
  nama: string;
  deskripsi: string;
  tema: ElementId[];
  bannerUrl?: string | null;
  startDate: string;
  endDate: string;
  tabs: EventTabId[];
}

export interface EventsData {
  events: GameEventDef[];
}

export interface EventTowerGrowthDef {
  linearPerFloor: number;
  steepFactor: number;
  steepExponent: number;
}

export interface EventTowerEnemyTemplatesDef {
  lightDark: string[];
  accent: string[];
  bossIds: string[];
}

export interface EventTowerRewardsDef {
  tokenId: string;
  tokenName: string;
  normalFloorToken: number;
  bossFloorToken: number;
  milestoneEvery: number;
  milestoneLegendTickets: number;
  milestoneGem: number;
}

export interface EventTowerConfigData {
  eventId: string;
  totalFloors: number;
  basePower: number;
  growth: EventTowerGrowthDef;
  bossEvery: number;
  bossScaleMultiplier: number;
  finalBossScaleMultiplier: number;
  enemyTemplates: EventTowerEnemyTemplatesDef;
  rewards: EventTowerRewardsDef;
}

export type EventShopRewardType =
  | 'legendTicket'
  | 'fragment'
  | 'expMaterial'
  | 'gearMaterial'
  | 'gem'
  | 'gold'
  | 'gachaTicket';

export interface EventShopItemDef {
  id: string;
  nama: string;
  rewardType: EventShopRewardType;
  heroId?: string;
  amount: number;
  price: number;
  maxPurchases: number;
}

export interface EventShopConfigData {
  eventId: string;
  shopGraceDays: number;
  items: EventShopItemDef[];
}

export type EventMissionActionType =
  | 'towerWin'
  | 'campaignWin'
  | 'summon'
  | 'heroUpgrade'
  | 'afkClaim';

export interface EventMissionRewardDef {
  tokens?: number;
  gem?: number;
  gachaTicket?: number;
  legendTicket?: number;
}

export interface EventMissionDef {
  id: string;
  nama: string;
  actionType: EventMissionActionType;
  poolFilter?: GachaPoolId;
  target: number;
  rewards: EventMissionRewardDef;
}

export interface EventMissionsConfigData {
  eventId: string;
  daily: EventMissionDef[];
  eventWide: EventMissionDef[];
}

export interface EventLoginFragmentReward {
  heroId: string;
  amount: number;
}

export interface EventLoginRewardsDef {
  tokens?: number;
  gold?: number;
  expMaterial?: number;
  gem?: number;
  gearMaterial?: number;
  gachaTicket?: number;
  legendTicket?: number;
  fragments?: EventLoginFragmentReward[];
}

export interface EventLoginDayDef {
  day: number;
  label: string;
  rewards: EventLoginRewardsDef;
}

export interface EventLoginConfigData {
  eventId: string;
  days: EventLoginDayDef[];
}

export interface ChapterRewardDef {
  chapter: number;
  requiredBossStageId: string;
  rewards: {
    legendTicket: number;
    gem: number;
  };
}

export interface ChapterRewardsConfigData {
  chapters: ChapterRewardDef[];
}

export interface WeeklyMissionRewardDef {
  gold?: number;
  expMaterial?: number;
  gem?: number;
  gachaTicket?: number;
  legendTicket?: number;
}

export interface WeeklyMissionDef {
  id: string;
  nama: string;
  actionType: EventMissionActionType;
  target: number;
  rewards: WeeklyMissionRewardDef;
}

export interface WeeklyMissionsConfigData {
  resetDayOfWeek: number;
  resetHour: number;
  missions: WeeklyMissionDef[];
  completionBonus: {
    id: string;
    nama: string;
    rewards: WeeklyMissionRewardDef;
  };
}

export interface GameDataBundle {
  elements: ElementsData;
  combos: CombosData;
  roles: RolesData;
  rarity: RarityData;
  heroes: HeroesData;
  stages: StagesData;
  battleRules: BattleRulesData;
  powerConfig: PowerConfigData;
  gachaConfig: GachaConfigData;
  shopConfig: ShopConfigData;
  dropConfig: DropConfigData;
  afkConfig: AfkConfigData;
  events: EventsData;
  eventTower: EventTowerConfigData;
  eventShop: EventShopConfigData;
  eventMissions: EventMissionsConfigData;
  eventLogin: EventLoginConfigData;
  chapterRewards: ChapterRewardsConfigData;
  weeklyMissions: WeeklyMissionsConfigData;
}
