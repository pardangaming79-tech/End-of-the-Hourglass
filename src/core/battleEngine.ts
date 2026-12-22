import type {
  ElementId,
  GameDataBundle,
  RoleDef,
  RoleId,
} from '../data/types';
import { evaluateTeamCombos, type ActiveComboSummary } from './comboSystem';
import {
  getElementCounterMultiplier,
  getElementRelation,
  type ElementRelation,
} from './elementSystem';

export type BattleTeamSide = 'player' | 'enemy';
export type BattleStatus = 'ongoing' | 'victory' | 'defeat';

export interface BattleUnitInput {
  instanceId: string;
  heroId: string;
  nama: string;
  element: ElementId;
  role: RoleId;
  slot: number;
  maxHp: number;
  atk: number;
  def: number;
  speed: number;
  ultimateName: string;
}

export interface BattleUnitState {
  instanceId: string;
  heroId: string;
  nama: string;
  side: BattleTeamSide;
  element: ElementId;
  role: RoleId;
  slot: number;
  hp: number;
  maxHp: number;
  shield: number;
  atk: number;
  def: number;
  speed: number;
  mana: number;
  maxMana: number;
  attackInterval: number;
  attackTimer: number;
  isAlive: boolean;
  isUltimateReady: boolean;
  ultimateName: string;
}

export type BattleEvent =
  | {
      type: 'attack';
      attackerId: string;
      targetId: string;
      damage: number;
      relation: ElementRelation;
      isUltimate: boolean;
      shieldGranted?: number;
      defBoosted?: number;
    }
  | {
      type: 'heal';
      sourceId: string;
      targetId: string;
      amount: number;
      isUltimate: boolean;
    }
  | {
      type: 'ultimate_ready';
      unitId: string;
    }
  | {
      type: 'ko';
      unitId: string;
    }
  | {
      type: 'battle_end';
      status: 'victory' | 'defeat';
    };

export interface BattleEngineOptions {
  playerTeam: BattleUnitInput[];
  enemyTeam: BattleUnitInput[];
  data: GameDataBundle;
  autoUlt?: boolean;
}

export class BattleEngine {
  private readonly data: GameDataBundle;
  private readonly roleMap: Map<RoleId, RoleDef>;
  private readonly playerCombos: ActiveComboSummary;
  private readonly enemyCombos: ActiveComboSummary;
  private readonly units: BattleUnitState[];
  private autoUlt: boolean;
  private elapsedTime = 0;
  private status: BattleStatus = 'ongoing';

  constructor(options: BattleEngineOptions) {
    this.data = options.data;
    this.autoUlt = options.autoUlt ?? false;
    this.roleMap = new Map(this.data.roles.roles.map((r) => [r.id, r]));

    this.playerCombos = evaluateTeamCombos(
      options.playerTeam.map((u) => u.element),
      this.data.combos,
    );
    this.enemyCombos = evaluateTeamCombos(
      options.enemyTeam.map((u) => u.element),
      this.data.combos,
    );

    this.units = [
      ...options.playerTeam.map((u) =>
        this.createUnitState(u, 'player', this.playerCombos),
      ),
      ...options.enemyTeam.map((u) =>
        this.createUnitState(u, 'enemy', this.enemyCombos),
      ),
    ];
  }

  private createUnitState(
    input: BattleUnitInput,
    side: BattleTeamSide,
    combos: ActiveComboSummary,
  ): BattleUnitState {
    const rules = this.data.battleRules;
    const hpMult = 1 + combos.hpBonusPercent + combos.allStatBonusPercent;
    const statMult = 1 + combos.allStatBonusPercent;

    const maxHp = Math.max(1, Math.round(input.maxHp * hpMult));
    const atk = Math.max(1, Math.round(input.atk * statMult));
    const def = Math.max(0, Math.round(input.def * statMult));
    const speed = Math.max(1, Math.round(input.speed * statMult));

    const attackInterval = Math.max(
      rules.minAttackIntervalSeconds,
      rules.baseAttackIntervalSeconds * (rules.referenceSpeed / speed),
    );

    return {
      instanceId: input.instanceId,
      heroId: input.heroId,
      nama: input.nama,
      side,
      element: input.element,
      role: input.role,
      slot: input.slot,
      hp: maxHp,
      maxHp,
      shield: 0,
      atk,
      def,
      speed,
      mana: 0,
      maxMana: rules.maxMana,
      attackInterval,
      attackTimer: attackInterval,
      isAlive: true,
      isUltimateReady: false,
      ultimateName: input.ultimateName,
    };
  }

  public getStatus(): BattleStatus {
    return this.status;
  }

  public getElapsedTime(): number {
    return this.elapsedTime;
  }

  public isAutoUlt(): boolean {
    return this.autoUlt;
  }

  public getUnits(side?: BattleTeamSide): readonly BattleUnitState[] {
    if (!side) {
      return this.units;
    }
    return this.units.filter((u) => u.side === side);
  }

  public getUnit(unitId: string): BattleUnitState | undefined {
    return this.units.find((u) => u.instanceId === unitId);
  }

  public getCombos(side: BattleTeamSide): ActiveComboSummary {
    return side === 'player' ? this.playerCombos : this.enemyCombos;
  }

  public setAutoUlt(enabled: boolean): BattleEvent[] {
    this.autoUlt = enabled;
    const events: BattleEvent[] = [];
    if (enabled && this.status === 'ongoing') {
      for (const unit of this.units) {
        if (
          unit.side === 'player' &&
          unit.isAlive &&
          unit.isUltimateReady &&
          unit.mana >= unit.maxMana
        ) {
          const evt = this.executeUltimate(unit);
          if (evt) {
            events.push(evt);
          }
          this.checkBattleEnd(events);
          if (this.status !== 'ongoing') {
            break;
          }
        }
      }
    }
    return events;
  }

  public triggerUltimate(unitId: string): BattleEvent[] {
    if (this.status !== 'ongoing') {
      return [];
    }
    const unit = this.getUnit(unitId);
    if (
      !unit ||
      unit.side !== 'player' ||
      !unit.isAlive ||
      unit.mana < unit.maxMana
    ) {
      return [];
    }

    const events: BattleEvent[] = [];
    const evt = this.executeUltimate(unit);
    if (evt) {
      events.push(evt);
    }
    this.checkBattleEnd(events);
    return events;
  }

  public step(dtSeconds: number): BattleEvent[] {
    if (this.status !== 'ongoing' || dtSeconds <= 0) {
      return [];
    }

    this.elapsedTime += dtSeconds;
    const events: BattleEvent[] = [];

    const orderedAlive = this.units
      .filter((u) => u.isAlive)
      .sort((a, b) => b.speed - a.speed || a.slot - b.slot);

    for (const unit of orderedAlive) {
      if (!unit.isAlive || this.status !== 'ongoing') {
        continue;
      }

      if (unit.mana >= unit.maxMana) {
        this.handleFullMana(unit, events);
        this.checkBattleEnd(events);
        if (this.status !== 'ongoing') {
          break;
        }
      }

      unit.attackTimer -= dtSeconds;
      if (unit.attackTimer <= 0) {
        unit.attackTimer += unit.attackInterval;
        this.performBasicAction(unit, events);
        this.checkBattleEnd(events);
        if (this.status !== 'ongoing') {
          break;
        }
      }
    }

    return events;
  }

  private performBasicAction(
    unit: BattleUnitState,
    events: BattleEvent[],
  ): void {
    const rules = this.data.battleRules;
    const roleDef = this.roleMap.get(unit.role);

    if (roleDef?.targetPriority === 'lowest_hp_ally') {
      const ally = this.selectLowestHpAlly(unit.side);
      if (ally) {
        const healAmount = Math.max(
          1,
          Math.round(unit.atk * rules.supportAttackHealMultiplier),
        );
        ally.hp = Math.min(ally.maxHp, ally.hp + healAmount);
        events.push({
          type: 'heal',
          sourceId: unit.instanceId,
          targetId: ally.instanceId,
          amount: healAmount,
          isUltimate: false,
        });
      }
      this.addMana(unit, rules.manaOnAttack, events);
      return;
    }

    const target = this.selectEnemyTarget(unit);
    if (!target) {
      return;
    }

    this.applyDamage(unit, target, 1, false, events);
    this.addMana(unit, rules.manaOnAttack, events);
  }

  private executeUltimate(unit: BattleUnitState): BattleEvent | null {
    const rules = this.data.battleRules;
    const roleDef = this.roleMap.get(unit.role);

    unit.mana = 0;
    unit.isUltimateReady = false;

    if (roleDef?.targetPriority === 'lowest_hp_ally') {
      const ally = this.selectLowestHpAlly(unit.side);
      if (!ally) {
        return null;
      }
      const healAmount = Math.max(
        1,
        Math.round(unit.atk * rules.supportUltimateHealMultiplier),
      );
      ally.hp = Math.min(ally.maxHp, ally.hp + healAmount);
      return {
        type: 'heal',
        sourceId: unit.instanceId,
        targetId: ally.instanceId,
        amount: healAmount,
        isUltimate: true,
      };
    }

    const target = this.selectEnemyTarget(unit);
    if (!target) {
      return null;
    }

    const tempEvents: BattleEvent[] = [];
    const isWarden = unit.role === 'warden';
    let shieldGranted: number | undefined;
    let defBoosted: number | undefined;

    if (isWarden) {
      defBoosted = Math.max(10, Math.round(unit.def * 0.3));
      unit.def += defBoosted;
      shieldGranted = Math.max(50, Math.round(unit.maxHp * 0.22));
      unit.shield += shieldGranted;
    }

    this.applyDamage(
      unit,
      target,
      isWarden ? Math.max(1.15, rules.ultimateDamageMultiplier * 0.7) : rules.ultimateDamageMultiplier,
      true,
      tempEvents,
    );
    const evt = tempEvents[0];
    if (evt && evt.type === 'attack' && isWarden) {
      evt.shieldGranted = shieldGranted;
      evt.defBoosted = defBoosted;
    }
    return evt ?? null;
  }

  private applyDamage(
    attacker: BattleUnitState,
    target: BattleUnitState,
    skillMultiplier: number,
    isUltimate: boolean,
    events: BattleEvent[],
  ): void {
    const rules = this.data.battleRules;
    const combos =
      attacker.side === 'player' ? this.playerCombos : this.enemyCombos;
    const comboDamageMult =
      1 + combos.damageBonusPercent + combos.allStatBonusPercent;

    const relation = getElementRelation(
      attacker.element,
      target.element,
      this.data.elements,
    );
    const counterMult = getElementCounterMultiplier(
      attacker.element,
      target.element,
      this.data.elements,
    );

    const defFactor =
      rules.defMitigationConstant / (rules.defMitigationConstant + target.def);
    const rawDamage =
      attacker.atk *
      skillMultiplier *
      defFactor *
      counterMult *
      comboDamageMult;
    const damage = Math.max(rules.minDamage, Math.round(rawDamage));

    const absorbed = Math.min(target.shield, damage);
    target.shield -= absorbed;
    const hpDamage = damage - absorbed;
    target.hp = Math.max(0, target.hp - hpDamage);
    events.push({
      type: 'attack',
      attackerId: attacker.instanceId,
      targetId: target.instanceId,
      damage,
      relation,
      isUltimate,
    });

    if (target.hp <= 0) {
      target.isAlive = false;
      target.isUltimateReady = false;
      events.push({ type: 'ko', unitId: target.instanceId });
    } else {
      this.addMana(target, rules.manaOnHit, events);
    }
  }

  private addMana(
    unit: BattleUnitState,
    amount: number,
    events: BattleEvent[],
  ): void {
    if (!unit.isAlive || amount <= 0) {
      return;
    }
    const prevMana = unit.mana;
    unit.mana = Math.min(unit.maxMana, unit.mana + amount);
    if (unit.mana >= unit.maxMana && prevMana < unit.maxMana) {
      this.handleFullMana(unit, events);
    }
  }

  private handleFullMana(unit: BattleUnitState, events: BattleEvent[]): void {
    if (unit.side === 'enemy' || this.autoUlt) {
      const evt = this.executeUltimate(unit);
      if (evt) {
        events.push(evt);
        if (evt.type === 'attack') {
          const target = this.getUnit(evt.targetId);
          if (target && !target.isAlive) {
            events.push({ type: 'ko', unitId: target.instanceId });
          }
        }
      }
      return;
    }

    if (!unit.isUltimateReady) {
      unit.isUltimateReady = true;
      events.push({ type: 'ultimate_ready', unitId: unit.instanceId });
    }
  }

  private selectEnemyTarget(attacker: BattleUnitState): BattleUnitState | null {
    const enemySide: BattleTeamSide =
      attacker.side === 'player' ? 'enemy' : 'player';
    const aliveEnemies = this.units.filter(
      (u) => u.side === enemySide && u.isAlive,
    );
    if (aliveEnemies.length === 0) {
      return null;
    }

    const frontLimit = this.data.roles.teamFormation.frontSlots;
    const roleDef = this.roleMap.get(attacker.role);

    if (roleDef?.targetPriority === 'lowest_hp_or_back') {
      const backRow = aliveEnemies.filter((u) => u.slot >= frontLimit);
      const pool = backRow.length > 0 ? backRow : aliveEnemies;
      return [...pool].sort((a, b) => a.hp - b.hp || a.slot - b.slot)[0];
    }

    const frontRow = aliveEnemies.filter((u) => u.slot < frontLimit);
    const pool = frontRow.length > 0 ? frontRow : aliveEnemies;
    return [...pool].sort((a, b) => a.slot - b.slot)[0];
  }

  private selectLowestHpAlly(side: BattleTeamSide): BattleUnitState | null {
    const aliveAllies = this.units.filter((u) => u.side === side && u.isAlive);
    if (aliveAllies.length === 0) {
      return null;
    }
    return [...aliveAllies].sort(
      (a, b) => a.hp / a.maxHp - b.hp / b.maxHp || a.slot - b.slot,
    )[0];
  }

  private checkBattleEnd(events: BattleEvent[]): void {
    if (this.status !== 'ongoing') {
      return;
    }
    const playerAlive = this.units.some(
      (u) => u.side === 'player' && u.isAlive,
    );
    const enemyAlive = this.units.some((u) => u.side === 'enemy' && u.isAlive);

    if (!enemyAlive) {
      this.status = 'victory';
      events.push({ type: 'battle_end', status: 'victory' });
    } else if (!playerAlive) {
      this.status = 'defeat';
      events.push({ type: 'battle_end', status: 'defeat' });
    }
  }
}
