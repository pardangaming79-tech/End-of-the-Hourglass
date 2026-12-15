import afkConfigJson from './afkConfig.json';
import battleRulesJson from './battleRules.json';
import chapterRewardsJson from './chapterRewards.json';
import combosJson from './combos.json';
import dropConfigJson from './dropConfig.json';
import elementsJson from './elements.json';
import eventsJson from './events.json';
import eventLoginJson from './eventLogin.json';
import eventMissionsJson from './eventMissions.json';
import eventShopJson from './eventShop.json';
import eventTowerJson from './eventTower.json';
import gachaConfigJson from './gachaConfig.json';
import heroesJson from './heroes.json';
import powerConfigJson from './powerConfig.json';
import rarityJson from './rarity.json';
import rolesJson from './roles.json';
import shopConfigJson from './shopConfig.json';
import stagesJson from './stages.json';
import weeklyMissionsJson from './weeklyMissions.json';
import type {
  AfkConfigData,
  BattleRulesData,
  ChapterRewardsConfigData,
  CombosData,
  DropConfigData,
  ElementId,
  ElementsData,
  EventLoginConfigData,
  EventMissionActionType,
  EventMissionsConfigData,
  EventShopConfigData,
  EventTabId,
  EventTowerConfigData,
  EventsData,
  GachaConfigData,
  GameDataBundle,
  HeroesData,
  PowerConfigData,
  RarityData,
  RarityId,
  RoleId,
  RolesData,
  ShopConfigData,
  StagesData,
  WeeklyMissionsConfigData,
} from './types';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(`[GameData Validation] ${message}`);
  }
}

function validateElements(data: ElementsData): Set<ElementId> {
  assert(data.elements.length === 7, `Expected 7 elements, got ${data.elements.length}`);
  assert(data.advantageModifier === 0.25, 'advantageModifier must be 0.25');
  assert(data.disadvantageModifier === -0.25, 'disadvantageModifier must be -0.25');

  const ids = new Set(data.elements.map((e) => e.id));
  assert(ids.size === 7, 'Duplicate element IDs found');

  for (const el of data.elements) {
    for (const target of el.counters) {
      assert(ids.has(target), `Element "${el.id}" counters unknown element "${target}"`);
    }
    for (const source of el.counteredBy) {
      assert(ids.has(source), `Element "${el.id}" counteredBy unknown element "${source}"`);
    }
  }
  return ids;
}

function validateCombos(data: CombosData, elementIds: Set<ElementId>): void {
  assert(data.maxActiveCombos === 3, 'maxActiveCombos must be 3');
  assert(data.combos.length === 6, `Expected 6 combos, got ${data.combos.length}`);

  const comboIds = new Set<string>();
  for (const combo of data.combos) {
    assert(!comboIds.has(combo.id), `Duplicate combo id "${combo.id}"`);
    comboIds.add(combo.id);
    assert(combo.batasStack >= 1, `Combo "${combo.id}" batasStack must be >= 1`);
    assert(combo.bonus.percent > 0, `Combo "${combo.id}" bonus.percent must be > 0`);

    if (combo.syarat.type === 'elements') {
      assert(combo.syarat.elements.length >= 2, `Combo "${combo.id}" requires >= 2 elements`);
      for (const el of combo.syarat.elements) {
        assert(elementIds.has(el), `Combo "${combo.id}" references unknown element "${el}"`);
      }
    } else {
      assert(
        combo.syarat.minUniqueElements >= 2 && combo.syarat.minUniqueElements <= 7,
        `Combo "${combo.id}" minUniqueElements out of range`,
      );
    }
  }
}

function validateRoles(data: RolesData): Set<RoleId> {
  assert(data.roles.length === 5, `Expected 5 roles, got ${data.roles.length}`);
  assert(data.teamFormation.totalSlots === 5, 'teamFormation.totalSlots must be 5');
  assert(
    data.teamFormation.frontSlots + data.teamFormation.backSlots === 5,
    'frontSlots + backSlots must equal 5',
  );

  const ids = new Set(data.roles.map((r) => r.id));
  assert(ids.size === 5, 'Duplicate role IDs found');
  return ids;
}

function validateRarity(data: RarityData): Set<RarityId> {
  assert(data.rarities.length === 5, `Expected 5 rarities, got ${data.rarities.length}`);
  const totalRate = data.rarities.reduce((sum, r) => sum + r.gachaRate, 0);
  assert(totalRate === 100, `Gacha rates must sum to 100, got ${totalRate}`);

  const ids = new Set(data.rarities.map((r) => r.id));
  assert(ids.size === 5, 'Duplicate rarity IDs found');
  return ids;
}

function validateHeroes(
  data: HeroesData,
  elementIds: Set<ElementId>,
  roleIds: Set<RoleId>,
  rarityIds: Set<RarityId>,
): Set<string> {
  assert(data.heroes.length === 14, `Expected 14 heroes, got ${data.heroes.length}`);

  const heroIds = new Set<string>();
  const elementCounts = new Map<ElementId, number>();

  for (const hero of data.heroes) {
    assert(!heroIds.has(hero.id), `Duplicate hero id "${hero.id}"`);
    heroIds.add(hero.id);
    assert(elementIds.has(hero.element), `Hero "${hero.id}" has invalid element "${hero.element}"`);
    assert(roleIds.has(hero.role), `Hero "${hero.id}" has invalid role "${hero.role}"`);
    assert(rarityIds.has(hero.rarity), `Hero "${hero.id}" has invalid rarity "${hero.rarity}"`);

    const { hp, atk, def, speed } = hero.baseStats;
    assert(hp > 0 && atk > 0 && def > 0 && speed > 0, `Hero "${hero.id}" has non-positive stats`);

    elementCounts.set(hero.element, (elementCounts.get(hero.element) ?? 0) + 1);
  }

  for (const el of elementIds) {
    assert(
      elementCounts.get(el) === 2,
      `Element "${el}" must have 2 heroes, got ${elementCounts.get(el) ?? 0}`,
    );
  }

  return heroIds;
}

function validateStages(data: StagesData, heroIds: Set<string>): void {
  assert(data.chapters.length === 3, `Expected 3 chapters, got ${data.chapters.length}`);

  const stageIds = new Set<string>();
  for (const chapter of data.chapters) {
    assert(
      chapter.stages.length === 10,
      `Chapter ${chapter.chapter} must have 10 stages, got ${chapter.stages.length}`,
    );

    chapter.stages.forEach((stage, idx) => {
      assert(!stageIds.has(stage.id), `Duplicate stage id "${stage.id}"`);
      stageIds.add(stage.id);
      assert(stage.stageNumber === idx + 1, `Stage "${stage.id}" has mismatched stageNumber`);
      assert(stage.recommendedPower > 0, `Stage "${stage.id}" recommendedPower must be > 0`);
      assert(stage.enemies.length > 0, `Stage "${stage.id}" must have at least 1 enemy`);

      if (stage.stageNumber === 10) {
        assert(stage.isBoss === true, `Stage "${stage.id}" (last stage) must have isBoss=true`);
      }

      for (const enemy of stage.enemies) {
        assert(heroIds.has(enemy.heroId), `Stage "${stage.id}" references unknown hero "${enemy.heroId}"`);
        assert(enemy.level >= 1, `Stage "${stage.id}" enemy level must be >= 1`);
        assert(enemy.slot >= 0 && enemy.slot <= 4, `Stage "${stage.id}" enemy slot must be 0..4`);
      }
    });
  }
}

function validateBattleRules(data: BattleRulesData): void {
  assert(data.maxMana > 0, 'battleRules.maxMana must be > 0');
  assert(data.manaOnAttack > 0, 'battleRules.manaOnAttack must be > 0');
  assert(data.manaOnHit >= 0, 'battleRules.manaOnHit must be >= 0');
  assert(data.baseAttackIntervalSeconds > 0, 'battleRules.baseAttackIntervalSeconds must be > 0');
  assert(data.ultimateDamageMultiplier > 0, 'battleRules.ultimateDamageMultiplier must be > 0');
}

function validatePowerConfig(data: PowerConfigData): void {
  assert(data.hpWeight > 0, 'powerConfig.hpWeight must be > 0');
  assert(data.atkWeight > 0, 'powerConfig.atkWeight must be > 0');
  assert(data.defWeight > 0, 'powerConfig.defWeight must be > 0');
  assert(data.speedWeight > 0, 'powerConfig.speedWeight must be > 0');
  assert(data.upgradeBaseGoldCost >= 0, 'powerConfig.upgradeBaseGoldCost must be >= 0');
  assert(data.upgradeBaseExpCost >= 0, 'powerConfig.upgradeBaseExpCost must be >= 0');
}

function validateGachaConfig(data: GachaConfigData, rarityIds: Set<RarityId>): void {
  assert(data.ticketCostPerPull > 0, 'gachaConfig.ticketCostPerPull must be > 0');
  assert(
    data.legendTicketCostPerPull > 0,
    'gachaConfig.legendTicketCostPerPull must be > 0',
  );
  assert(data.gemCostPerPull > 0, 'gachaConfig.gemCostPerPull must be > 0');
  assert(data.epicPityPulls === 10, 'gachaConfig.epicPityPulls must be 10');
  assert(data.legendPityPulls === 80, 'gachaConfig.legendPityPulls must be 80');
  assert(
    data.legendPoolPityPulls > 0,
    'gachaConfig.legendPoolPityPulls must be > 0',
  );
  assert(
    Array.isArray(data.legendPoolRewards) && data.legendPoolRewards.length > 0,
    'gachaConfig.legendPoolRewards must not be empty',
  );
  const legendRewardSum = data.legendPoolRewards.reduce(
    (sum, r) => sum + r.rate,
    0,
  );
  assert(
    legendRewardSum === 100,
    `gachaConfig.legendPoolRewards rates must sum to 100, got ${legendRewardSum}`,
  );
  for (const reward of data.legendPoolRewards) {
    assert(reward.amount > 0, `legendPoolRewards "${reward.id}" amount must be > 0`);
    assert(
      rarityIds.has(reward.rarity),
      `legendPoolRewards "${reward.id}" invalid rarity "${reward.rarity}"`,
    );
  }
  assert(data.pools.length === 3, `Expected 3 gacha pools, got ${data.pools.length}`);

  for (const rId of rarityIds) {
    assert(
      typeof data.duplicateFragmentsByRarity[rId] === 'number' &&
        data.duplicateFragmentsByRarity[rId] > 0,
      `Missing duplicateFragmentsByRarity for "${rId}"`,
    );
  }

  for (const pool of data.pools) {
    if (pool.rateOverrides) {
      const sum = Object.values(pool.rateOverrides).reduce((a, b) => a + b, 0);
      assert(sum === 100, `Pool "${pool.id}" rateOverrides must sum to 100, got ${sum}`);
    }
  }
}

function validateShopConfig(data: ShopConfigData): void {
  assert(
    data.dailyItemCount >= 6 && data.dailyItemCount <= 8,
    `shopConfig.dailyItemCount must be 6..8, got ${data.dailyItemCount}`,
  );
  assert(
    data.maxManualRefreshPerDay === 3,
    'shopConfig.maxManualRefreshPerDay must be 3',
  );
  assert(data.manualRefreshGemCost > 0, 'shopConfig.manualRefreshGemCost must be > 0');
  assert(data.dailyFreePool.length > 0, 'shopConfig.dailyFreePool must not be empty');
  assert(
    data.dailyPaidPool.length >= data.dailyItemCount - 1,
    'shopConfig.dailyPaidPool must have enough items',
  );
  assert(data.regularItems.length > 0, 'shopConfig.regularItems must not be empty');
}

function validateDropConfig(data: DropConfigData): void {
  assert(
    data.normalStage.gearDropChance >= 0 && data.normalStage.gearDropChance <= 1,
    'dropConfig.normalStage.gearDropChance out of range',
  );
  assert(
    data.bossStage.rareGearDropChance >= 0 && data.bossStage.rareGearDropChance <= 1,
    'dropConfig.bossStage.rareGearDropChance out of range',
  );
  assert(data.normalStage.gearPool.length > 0, 'normalStage.gearPool must not be empty');
  assert(data.bossStage.rareGearPool.length > 0, 'bossStage.rareGearPool must not be empty');
}

function validateAfkConfig(data: AfkConfigData): void {
  assert(data.maxAccumulationHours === 12, 'afkConfig.maxAccumulationHours must be 12');
  assert(data.minClaimSeconds > 0, 'afkConfig.minClaimSeconds must be > 0');
  assert(data.baseGoldPerHour > 0, 'afkConfig.baseGoldPerHour must be > 0');
  assert(data.baseExpPerHour > 0, 'afkConfig.baseExpPerHour must be > 0');
  assert(data.quickBattleHours === 2, 'afkConfig.quickBattleHours must be 2');
  assert(data.maxQuickBattlePerDay > 0, 'afkConfig.maxQuickBattlePerDay must be > 0');
}

const VALID_EVENT_TABS = new Set<EventTabId>(['stage', 'toko', 'misi', 'login']);

function validateEvents(data: EventsData, elementIds: Set<ElementId>): void {
  assert(
    Array.isArray(data.events) && data.events.length > 0,
    'events.json must contain at least 1 event',
  );
  const seenIds = new Set<string>();
  for (const ev of data.events) {
    assert(typeof ev.id === 'string' && ev.id.length > 0, 'Event id must be non-empty');
    assert(!seenIds.has(ev.id), `Duplicate event id "${ev.id}"`);
    seenIds.add(ev.id);

    assert(typeof ev.nama === 'string' && ev.nama.length > 0, `Event "${ev.id}" nama required`);
    assert(
      typeof ev.deskripsi === 'string' && ev.deskripsi.length > 0,
      `Event "${ev.id}" deskripsi required`,
    );

    const startMs = Date.parse(ev.startDate);
    const endMs = Date.parse(ev.endDate);
    assert(!Number.isNaN(startMs), `Event "${ev.id}" has invalid startDate "${ev.startDate}"`);
    assert(!Number.isNaN(endMs), `Event "${ev.id}" has invalid endDate "${ev.endDate}"`);
    assert(endMs > startMs, `Event "${ev.id}" endDate must be after startDate`);

    assert(
      Array.isArray(ev.tema) && ev.tema.length > 0,
      `Event "${ev.id}" must have at least one tema element`,
    );
    for (const el of ev.tema) {
      assert(elementIds.has(el), `Event "${ev.id}" references unknown element "${el}"`);
    }

    assert(
      Array.isArray(ev.tabs) && ev.tabs.length > 0,
      `Event "${ev.id}" must have at least one tab`,
    );
    for (const tab of ev.tabs) {
      assert(VALID_EVENT_TABS.has(tab), `Event "${ev.id}" has invalid tab "${tab}"`);
    }
  }
}

function validateEventTower(
  data: EventTowerConfigData,
  eventsData: EventsData,
  heroIds: Set<string>,
): void {
  assert(
    eventsData.events.some((e) => e.id === data.eventId),
    `eventTower.eventId "${data.eventId}" not found in events.json`,
  );
  assert(data.totalFloors >= 1, 'eventTower.totalFloors must be >= 1');
  assert(data.basePower > 0, 'eventTower.basePower must be > 0');
  assert(data.bossEvery >= 1, 'eventTower.bossEvery must be >= 1');
  assert(
    data.enemyTemplates.lightDark.length > 0,
    'eventTower.enemyTemplates.lightDark must not be empty',
  );
  assert(
    data.enemyTemplates.bossIds.length > 0,
    'eventTower.enemyTemplates.bossIds must not be empty',
  );
  for (const id of [
    ...data.enemyTemplates.lightDark,
    ...data.enemyTemplates.accent,
    ...data.enemyTemplates.bossIds,
  ]) {
    assert(heroIds.has(id), `eventTower references unknown hero "${id}"`);
  }
  assert(data.rewards.normalFloorToken > 0, 'normalFloorToken must be > 0');
  assert(data.rewards.bossFloorToken > 0, 'bossFloorToken must be > 0');
  assert(data.rewards.milestoneEvery > 0, 'milestoneEvery must be > 0');
  assert(data.rewards.milestoneLegendTickets >= 0, 'milestoneLegendTickets must be >= 0');
  assert(data.rewards.milestoneGem >= 0, 'milestoneGem must be >= 0');
}

function validateEventShop(
  data: EventShopConfigData,
  eventsData: EventsData,
  heroIds: Set<string>,
): void {
  assert(
    eventsData.events.some((e) => e.id === data.eventId),
    `eventShop.eventId "${data.eventId}" not found in events.json`,
  );
  assert(
    typeof data.shopGraceDays === 'number' && data.shopGraceDays >= 0,
    'eventShop.shopGraceDays must be >= 0',
  );
  assert(
    Array.isArray(data.items) && data.items.length > 0,
    'eventShop.items must not be empty',
  );
  const seenIds = new Set<string>();
  for (const item of data.items) {
    assert(typeof item.id === 'string' && item.id.length > 0, 'eventShop item id required');
    assert(!seenIds.has(item.id), `Duplicate eventShop item id "${item.id}"`);
    seenIds.add(item.id);
    assert(item.amount > 0, `eventShop "${item.id}" amount must be > 0`);
    assert(item.price > 0, `eventShop "${item.id}" price must be > 0`);
    assert(item.maxPurchases > 0, `eventShop "${item.id}" maxPurchases must be > 0`);
    if (item.rewardType === 'fragment') {
      assert(
        typeof item.heroId === 'string' && heroIds.has(item.heroId),
        `eventShop "${item.id}" references unknown heroId "${String(item.heroId)}"`,
      );
    }
  }
}

const VALID_MISSION_ACTIONS = new Set<EventMissionActionType>([
  'towerWin',
  'campaignWin',
  'summon',
  'heroUpgrade',
  'afkClaim',
]);

function validateEventMissions(
  data: EventMissionsConfigData,
  eventsData: EventsData,
): void {
  assert(
    eventsData.events.some((e) => e.id === data.eventId),
    `eventMissions.eventId "${data.eventId}" not found in events.json`,
  );
  const all = [...data.daily, ...data.eventWide];
  assert(all.length > 0, 'eventMissions must not be empty');
  const seenIds = new Set<string>();
  for (const m of all) {
    assert(typeof m.id === 'string' && m.id.length > 0, 'Mission id required');
    assert(!seenIds.has(m.id), `Duplicate eventMission id "${m.id}"`);
    seenIds.add(m.id);
    assert(VALID_MISSION_ACTIONS.has(m.actionType), `Invalid actionType "${m.actionType}"`);
    assert(m.target > 0, `Mission "${m.id}" target must be > 0`);
    const totalReward =
      (m.rewards.tokens ?? 0) +
      (m.rewards.gem ?? 0) +
      (m.rewards.gachaTicket ?? 0) +
      (m.rewards.legendTicket ?? 0);
    assert(totalReward > 0, `Mission "${m.id}" must have at least one positive reward`);
  }
}

function validateEventLogin(
  data: EventLoginConfigData,
  eventsData: EventsData,
  heroIds: Set<string>,
): void {
  assert(
    eventsData.events.some((e) => e.id === data.eventId),
    `eventLogin.eventId "${data.eventId}" not found in events.json`,
  );
  assert(
    Array.isArray(data.days) && data.days.length === 7,
    'eventLogin.days must have exactly 7 days',
  );
  data.days.forEach((d, idx) => {
    assert(d.day === idx + 1, `eventLogin day at index ${idx} must be ${idx + 1}`);
    const r = d.rewards;
    const fragSum = (r.fragments ?? []).reduce((sum, f) => {
      assert(heroIds.has(f.heroId), `eventLogin day ${d.day} unknown heroId "${f.heroId}"`);
      assert(f.amount > 0, `eventLogin day ${d.day} fragment amount must be > 0`);
      return sum + f.amount;
    }, 0);
    const total =
      (r.tokens ?? 0) +
      (r.gold ?? 0) +
      (r.expMaterial ?? 0) +
      (r.gem ?? 0) +
      (r.gearMaterial ?? 0) +
      (r.gachaTicket ?? 0) +
      (r.legendTicket ?? 0) +
      fragSum;
    assert(total > 0, `eventLogin day ${d.day} must have at least one positive reward`);
  });
}

function validateChapterRewards(
  data: ChapterRewardsConfigData,
  stagesData: StagesData,
): void {
  assert(
    Array.isArray(data.chapters) && data.chapters.length > 0,
    'chapterRewards.chapters must not be empty',
  );
  const stageIds = new Set(
    stagesData.chapters.flatMap((c) => c.stages.map((s) => s.id)),
  );
  const seenChapters = new Set<number>();
  for (const ch of data.chapters) {
    assert(
      !seenChapters.has(ch.chapter),
      `Duplicate chapterRewards chapter ${ch.chapter}`,
    );
    seenChapters.add(ch.chapter);
    assert(
      stageIds.has(ch.requiredBossStageId),
      `chapterRewards chapter ${ch.chapter} unknown stage "${ch.requiredBossStageId}"`,
    );
    assert(
      ch.rewards.legendTicket >= 0 && ch.rewards.gem >= 0,
      `chapterRewards chapter ${ch.chapter} rewards must be >= 0`,
    );
  }
}

function validateWeeklyMissions(data: WeeklyMissionsConfigData): void {
  assert(
    data.resetDayOfWeek >= 0 && data.resetDayOfWeek <= 6,
    'weeklyMissions.resetDayOfWeek must be 0..6',
  );
  assert(
    data.resetHour >= 0 && data.resetHour <= 23,
    'weeklyMissions.resetHour must be 0..23',
  );
  assert(
    Array.isArray(data.missions) && data.missions.length > 0,
    'weeklyMissions.missions must not be empty',
  );
  const seenIds = new Set<string>();
  for (const m of data.missions) {
    assert(!seenIds.has(m.id), `Duplicate weeklyMission id "${m.id}"`);
    seenIds.add(m.id);
    assert(VALID_MISSION_ACTIONS.has(m.actionType), `Invalid actionType "${m.actionType}"`);
    assert(m.target > 0, `weeklyMission "${m.id}" target must be > 0`);
  }
  assert(
    typeof data.completionBonus.id === 'string' &&
      data.completionBonus.id.length > 0,
    'weeklyMissions.completionBonus.id required',
  );
}

let cachedBundle: GameDataBundle | null = null;

/**
 * Loads and validates all static game data JSON files.
 * Throws an Error if any schema or referential integrity check fails.
 */
export function loadGameData(): GameDataBundle {
  if (cachedBundle) {
    return cachedBundle;
  }

  const elements = elementsJson as ElementsData;
  const combos = combosJson as CombosData;
  const roles = rolesJson as RolesData;
  const rarity = rarityJson as RarityData;
  const heroes = heroesJson as HeroesData;
  const stages = stagesJson as StagesData;
  const battleRules = battleRulesJson as BattleRulesData;
  const powerConfig = powerConfigJson as PowerConfigData;
  const gachaConfig = gachaConfigJson as GachaConfigData;
  const shopConfig = shopConfigJson as ShopConfigData;
  const dropConfig = dropConfigJson as DropConfigData;
  const afkConfig = afkConfigJson as AfkConfigData;
  const events = eventsJson as EventsData;
  const eventTower = eventTowerJson as EventTowerConfigData;
  const eventShop = eventShopJson as EventShopConfigData;
  const eventMissions = eventMissionsJson as EventMissionsConfigData;
  const eventLogin = eventLoginJson as EventLoginConfigData;
  const chapterRewards = chapterRewardsJson as ChapterRewardsConfigData;
  const weeklyMissions = weeklyMissionsJson as WeeklyMissionsConfigData;

  const elementIds = validateElements(elements);
  validateCombos(combos, elementIds);
  const roleIds = validateRoles(roles);
  const rarityIds = validateRarity(rarity);
  const heroIds = validateHeroes(heroes, elementIds, roleIds, rarityIds);
  validateStages(stages, heroIds);
  validateBattleRules(battleRules);
  validatePowerConfig(powerConfig);
  validateGachaConfig(gachaConfig, rarityIds);
  validateShopConfig(shopConfig);
  validateDropConfig(dropConfig);
  validateAfkConfig(afkConfig);
  validateEvents(events, elementIds);
  validateEventTower(eventTower, events, heroIds);
  validateEventShop(eventShop, events, heroIds);
  validateEventMissions(eventMissions, events);
  validateEventLogin(eventLogin, events, heroIds);
  validateChapterRewards(chapterRewards, stages);
  validateWeeklyMissions(weeklyMissions);

  cachedBundle = {
    elements,
    combos,
    roles,
    rarity,
    heroes,
    stages,
    battleRules,
    powerConfig,
    gachaConfig,
    shopConfig,
    dropConfig,
    afkConfig,
    events,
    eventTower,
    eventShop,
    eventMissions,
    eventLogin,
    chapterRewards,
    weeklyMissions,
  };
  return cachedBundle;
}
