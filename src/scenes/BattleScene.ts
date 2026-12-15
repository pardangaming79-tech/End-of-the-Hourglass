import Phaser from 'phaser';
import {
  BattleEngine,
  type BattleEvent,
  type BattleTeamSide,
  type BattleUnitState,
} from '../core/battleEngine';
import { createSampleBattleTeams } from '../core/battleFactory';
import {
  applyStageVictoryRewards,
  buildEnemyTeamFromStage,
  buildPlayerTeamFromSave,
  findStageById,
  type StageVictoryOutcome,
} from '../core/campaignProgress';
import {
  applyTowerVictoryRewards,
  generateTowerFloor,
  type TowerFloorPlan,
  type TowerVictoryOutcome,
} from '../core/eventTower';
import { GAME_HEIGHT, GAME_WIDTH, SceneKey } from '../core/constants';
import { getElementRelation } from '../core/elementSystem';
import { calculateTeamPower } from '../core/powerCalculator';
import { loadGameData } from '../data/loader';
import type { ElementId, GameDataBundle, StageDef } from '../data/types';
import { loadSave, saveProgress, type SaveData } from '../save/saveManager';
import {
  createRpgButton,
  drawRpgPanel,
  type RpgButtonVariant,
} from '../ui/rpgPrimitives';

interface UnitVisual {
  container: Phaser.GameObjects.Container;
  body: Phaser.GameObjects.Rectangle;
  visualNode: Phaser.GameObjects.Image | Phaser.GameObjects.Sprite | Phaser.GameObjects.Rectangle;
  visualBaseScale: number;
  visualBaseY: number;
  sprite?: Phaser.GameObjects.Sprite;
  heroId: string;
  hpFill: Phaser.GameObjects.Rectangle;
  shieldFill?: Phaser.GameObjects.Rectangle;
  manaFill: Phaser.GameObjects.Rectangle;
  readyRing?: Phaser.GameObjects.Ellipse;
  counterArrow?: Phaser.GameObjects.Text;
  actionTimer?: Phaser.Time.TimerEvent;
  koPlayed?: boolean;
  baseX: number;
  baseY: number;
  anchorX: number;
  anchorY: number;
}

interface PortraitVisual {
  container: Phaser.GameObjects.Container;
  border: Phaser.GameObjects.Rectangle;
  readyGlow: Phaser.GameObjects.Rectangle;
  hpFill: Phaser.GameObjects.Rectangle;
  shieldFill?: Phaser.GameObjects.Rectangle;
  manaFill: Phaser.GameObjects.Rectangle;
  ultBadge: Phaser.GameObjects.Text;
  blinkTween?: Phaser.Tweens.Tween;
}

export interface BattleSceneInitData {
  stageId?: string;
  eventTower?: {
    eventId: string;
    floor: number;
  };
}

const SPEED_OPTIONS = [1, 2, 3] as const;

export class BattleScene extends Phaser.Scene {
  private dataBundle!: GameDataBundle;
  private saveData!: SaveData;
  private activeStage?: StageDef;
  private requestedStageId?: string;
  private requestedEventTower?: { eventId: string; floor: number };
  private activeTowerFloorPlan?: TowerFloorPlan;

  private engine!: BattleEngine;
  private unitVisuals = new Map<string, UnitVisual>();
  private portraitVisuals = new Map<string, PortraitVisual>();
  private elementColorMap = new Map<ElementId, number>();

  private speedIndex = 0;
  private isPaused = false;
  private battleStarted = false;
  private endOverlayShown = false;
  private endModalContainer?: Phaser.GameObjects.Container;

  private autoUltBtnText!: Phaser.GameObjects.Text;
  private speedBtnText!: Phaser.GameObjects.Text;
  private pauseBtnText!: Phaser.GameObjects.Text;

  constructor() {
    super(SceneKey.Battle);
  }

  init(data?: BattleSceneInitData): void {
    this.requestedStageId = data?.stageId;
    this.requestedEventTower = data?.eventTower;
  }

  create(): void {
    this.unitVisuals.clear();
    this.portraitVisuals.clear();
    this.speedIndex = 0;
    this.isPaused = false;
    this.battleStarted = false;
    this.endOverlayShown = false;
    this.endModalContainer = undefined;
    this.activeStage = undefined;
    this.activeTowerFloorPlan = undefined;

    this.dataBundle = loadGameData();
    this.saveData = loadSave();

    this.elementColorMap.clear();
    for (const el of this.dataBundle.elements.elements) {
      this.elementColorMap.set(
        el.id,
        Phaser.Display.Color.HexStringToColor(el.color).color,
      );
    }

    let playerTeam = buildPlayerTeamFromSave(this.saveData, this.dataBundle);
    let enemyTeam: ReturnType<typeof buildEnemyTeamFromStage> = [];
    let stageName = 'Battle';

    if (this.requestedEventTower) {
      const floorPlan = generateTowerFloor(
        this.requestedEventTower.floor,
        this.dataBundle,
      );
      this.activeTowerFloorPlan = floorPlan;
      enemyTeam = floorPlan.enemies;
      stageName = `Menara Gerhana • Lt. ${floorPlan.floor}${floorPlan.isBoss ? ' (BOSS)' : ''}`;
    } else {
      const stageId = this.requestedStageId ?? '1-1';
      this.activeStage = findStageById(stageId, this.dataBundle);
      enemyTeam = this.activeStage
        ? buildEnemyTeamFromStage(this.activeStage, this.dataBundle)
        : [];
      stageName = this.activeStage
        ? `${this.activeStage.id} • ${this.activeStage.nama}`
        : 'Battle';
    }

    if (playerTeam.length === 0 || enemyTeam.length === 0) {
      const sample = createSampleBattleTeams(this.dataBundle);
      playerTeam = sample.playerTeam;
      enemyTeam = sample.enemyTeam;
      stageName = sample.stageName;
    }

    this.engine = new BattleEngine({
      playerTeam,
      enemyTeam,
      data: this.dataBundle,
      autoUlt: false,
    });

    this.renderBackdrop(stageName);
    this.renderTopControls();
    this.renderArenaUnits();
    this.renderPortraitPanel();
    this.syncAllVisuals();
    this.playBattleIntro();
  }

  update(_time: number, delta: number): void {
    if (!this.battleStarted || this.isPaused || this.engine.getStatus() !== 'ongoing') {
      return;
    }

    const speedMult = SPEED_OPTIONS[this.speedIndex];
    const dtSeconds = (delta / 1000) * speedMult * 0.72;
    const events = this.engine.step(dtSeconds);

    if (events.length > 0) {
      this.handleBattleEvents(events);
    }
    this.syncAllVisuals();
    this.checkAndShowEndOverlay();
  }

  private renderBackdrop(stageName: string): void {
    this.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x101728)
      .setOrigin(0.5);

    this.add
      .rectangle(GAME_WIDTH / 2, 354, GAME_WIDTH - 80, 370, 0x18233a)
      .setStrokeStyle(2, 0x2a395c);

    this.add
      .line(0, 0, GAME_WIDTH / 2, 175, GAME_WIDTH / 2, 535, 0x2a395c, 0.7)
      .setOrigin(0);

    const activeNames = this.engine
      .getCombos('player')
      .activeCombos.map((c) => c.nama)
      .join(', ');

    const displayTitle =
      stageName.length > 48 ? `${stageName.slice(0, 45)}...` : stageName;

    this.add
      .text(GAME_WIDTH / 2, 74, displayTitle, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '19px',
        fontStyle: 'bold',
        color: '#ffd166',
      })
      .setOrigin(0.5);

    if (activeNames) {
      this.add
        .text(GAME_WIDTH / 2, 98, `Kombo Tim: ${activeNames}`, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '13px',
          color: '#8ecae6',
        })
        .setOrigin(0.5);
    }
  }

  private renderTopControls(): void {
    this.createControlButton(76, 30, 122, 36, '← Campaign', 0x253252, () => {
      this.scene.start(SceneKey.Campaign);
    });

    const autoBtn = this.createControlButton(
      850,
      30,
      138,
      36,
      'Auto-Ult: OFF',
      0x1e2942,
      () => {
        const next = !this.engine.isAutoUlt();
        const events = this.engine.setAutoUlt(next);
        this.autoUltBtnText.setText(`Auto-Ult: ${next ? 'ON' : 'OFF'}`);
        autoBtn.setVariant(next ? 'primary' : 'neutral');
        if (events.length > 0) {
          this.handleBattleEvents(events);
        }
        this.syncAllVisuals();
        this.checkAndShowEndOverlay();
      },
    );
    this.autoUltBtnText = autoBtn.label;

    const speedBtn = this.createControlButton(980, 30, 98, 36, 'x1', 0x1e2942, () => {
      this.speedIndex = (this.speedIndex + 1) % SPEED_OPTIONS.length;
      this.speedBtnText.setText(`x${SPEED_OPTIONS[this.speedIndex]}`);
    });
    this.speedBtnText = speedBtn.label;

    const pauseBtn = this.createControlButton(1090, 30, 98, 36, 'Pause', 0x1e2942, () => {
      this.isPaused = !this.isPaused;
      this.pauseBtnText.setText(this.isPaused ? 'Resume' : 'Pause');
    });
    this.pauseBtnText = pauseBtn.label;

    this.createControlButton(1198, 30, 94, 36, 'Skip', 0x4a2c40, () => {
      this.skipBattle();
    });
  }

  private createControlButton(
    x: number,
    y: number,
    width: number,
    height: number,
    text: string,
    fillColor: number,
    onClick: () => void,
  ): {
    gfx: Phaser.GameObjects.Graphics;
    bg: Phaser.GameObjects.Rectangle;
    label: Phaser.GameObjects.Text;
    setVariant: (variant: RpgButtonVariant) => void;
  } {
    const variant: RpgButtonVariant =
      fillColor === 0x059669
        ? 'success'
        : fillColor === 0x2b6cb0
          ? 'primary'
          : fillColor === 0x7c3aed
            ? 'violet'
            : fillColor === 0x4a2c40
              ? 'danger'
              : 'neutral';

    const btn = createRpgButton(this, x, y, width, height, text, {
      variant,
      fontSize: '14px',
      radius: 8,
      onClick,
    });
    return {
      gfx: btn.gfx,
      bg: btn.hitArea,
      label: btn.labelText,
      setVariant: btn.setVariant,
    };
  }

  private renderArenaUnits(): void {
    const getUnitPosition = (side: BattleTeamSide, slot: number): { x: number; y: number } => {
      const isFront = slot < 2;
      if (side === 'player') {
        const x = isFront ? 470 : 255;
        const y = isFront ? 265 + slot * 145 : 210 + (slot - 2) * 125;
        return { x, y };
      }
      const x = isFront ? 810 : 1025;
      const y = isFront ? 265 + slot * 145 : 210 + (slot - 2) * 125;
      return { x, y };
    };

    for (const unit of this.engine.getUnits()) {
      const { x, y } = getUnitPosition(unit.side, unit.slot);
      const elColor = this.elementColorMap.get(unit.element) ?? 0x8899aa;
      const container = this.add.container(x, y);

      const heroKey = `hero-${unit.heroId}`;
      const idleAnimKey = `hero-${unit.heroId}-idle`;
      const hasAnimSprite = this.anims.exists(idleAnimKey);
      const hasPortrait = hasAnimSprite || this.textures.exists(heroKey);

      const body = hasPortrait
        ? this.add.rectangle(0, 0, 56, 56, elColor, 0)
        : this.add
            .rectangle(0, 0, 56, 56, elColor)
            .setStrokeStyle(2.5, unit.side === 'player' ? 0xffffff : 0x111827);

      let portrait: Phaser.GameObjects.Image | Phaser.GameObjects.Sprite | undefined;
      let animSprite: Phaser.GameObjects.Sprite | undefined;
      let visualBaseScale = 1;
      let visualBaseY = 0;
      if (hasAnimSprite) {
        animSprite = this.add.sprite(0, 32, idleAnimKey).setOrigin(0.5, 0.85);
        animSprite.play(idleAnimKey);
        visualBaseScale = 84 / animSprite.frame.height;
        visualBaseY = 32;
        animSprite.setScale(visualBaseScale);
        if (unit.side === 'enemy') {
          animSprite.setFlipX(true);
        }
        portrait = animSprite;
      } else if (hasPortrait) {
        const img = this.add.image(0, 32, heroKey).setOrigin(0.5, 0.85);
        visualBaseScale = 80 / img.frame.height;
        visualBaseY = 32;
        img.setScale(visualBaseScale);
        if (unit.side === 'enemy') {
          img.setFlipX(true);
        }
        portrait = img;
      }
      const visualNode = portrait ?? body;

      const roleTag = this.add
        .text(0, 0, unit.role.slice(0, 3).toUpperCase(), {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '12px',
          fontStyle: 'bold',
          color: '#0b101c',
        })
        .setOrigin(0.5)
        .setVisible(!hasPortrait);

      const nameText = this.add
        .text(0, hasPortrait ? 46 : 38, unit.nama, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '12px',
          fontStyle: 'bold',
          color: '#e2e8f0',
        })
        .setOrigin(0.5);

      const barW = 68;
      const barY = hasPortrait ? -50 : -42;
      const hpBg = this.add.rectangle(0, barY, barW, 8, 0x0f172a).setOrigin(0.5);
      const hpFill = this.add
        .rectangle(-barW / 2, barY, barW, 8, unit.side === 'player' ? 0x06d6a0 : 0xef476f)
        .setOrigin(0, 0.5);
      const shieldFill = this.add
        .rectangle(-barW / 2, barY - 4, barW, 3, 0xfbbf24)
        .setOrigin(0, 0.5)
        .setScale(0, 1);

      const manaBg = this.add
        .rectangle(0, barY + 8, barW, 4, 0x0f172a)
        .setStrokeStyle(0.5, 0x334155)
        .setOrigin(0.5);
      const manaFill = this.add
        .rectangle(-barW / 2, barY + 8, barW, 4, 0x38bdf8)
        .setOrigin(0, 0.5)
        .setScale(0, 1);

      const shadow = this.add.ellipse(0, 38, 56, 14, 0x000000, 0.35);
      const readyRing = this.add
        .ellipse(0, 38, 66, 18, 0xffd166, 0.14)
        .setStrokeStyle(2, 0xffd166, 0.9)
        .setVisible(false);

      const children: Phaser.GameObjects.GameObject[] = [
        shadow,
        readyRing,
        body,
        ...(portrait ? [portrait] : []),
        roleTag,
        nameText,
        hpBg,
        hpFill,
        shieldFill,
        manaBg,
        manaFill,
      ];

      let counterArrow: Phaser.GameObjects.Text | undefined;
      if (unit.side === 'enemy') {
        counterArrow = this.add
          .text(0, -56, '', {
            fontFamily: 'system-ui, sans-serif',
            fontSize: '16px',
            fontStyle: 'bold',
            color: '#06d6a0',
          })
          .setOrigin(0.5);
        children.push(counterArrow);
      }

      container.setDepth(10);
      container.add(children);
      this.unitVisuals.set(unit.instanceId, {
        container,
        body,
        visualNode,
        visualBaseScale,
        visualBaseY,
        sprite: animSprite,
        heroId: unit.heroId,
        hpFill,
        shieldFill,
        manaFill,
        readyRing,
        counterArrow,
        actionTimer: undefined,
        koPlayed: false,
        baseX: x,
        baseY: y,
        anchorX: x,
        anchorY: y,
      });
    }
  }

  private renderPortraitPanel(): void {
    const panelY = GAME_HEIGHT - 82;
    drawRpgPanel(this, GAME_WIDTH / 2, panelY, GAME_WIDTH + 4, 140, {
      fill: 0x0e1118,
      fillAlpha: 0.96,
      shadeColor: 0x07090d,
      borderColor: 0x454f66,
      radius: 0,
      shadow: false,
    });

    const playerUnits = this.engine.getUnits('player');
    const cardW = 196;
    const gap = 20;
    const totalW = playerUnits.length * cardW + (playerUnits.length - 1) * gap;
    const startX = (GAME_WIDTH - totalW) / 2 + cardW / 2;

    playerUnits.forEach((unit, idx) => {
      const x = startX + idx * (cardW + gap);
      const elColor = this.elementColorMap.get(unit.element) ?? 0x8899aa;
      const container = this.add.container(x, panelY);

      const readyGlow = this.add
        .rectangle(0, 0, cardW + 10, 108, 0xffd166, 0)
        .setStrokeStyle(3, 0xffd166, 0);

      const border = this.add
        .rectangle(0, 0, cardW, 98, 0x1a243b)
        .setStrokeStyle(2, 0x3b4d75)
        .setInteractive({ useHandCursor: true });

      const heroKey = `hero-${unit.heroId}`;
      let avatar: Phaser.GameObjects.Image | Phaser.GameObjects.Rectangle;
      if (this.textures.exists(heroKey)) {
        avatar = this.add.image(-62, -6, heroKey);
        avatar.setScale(48 / avatar.frame.height);
      } else {
        avatar = this.add
          .rectangle(-62, -6, 44, 44, elColor)
          .setStrokeStyle(2, 0xffffff);
      }

      const nameLabel = this.add
        .text(-30, -24, unit.nama, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '15px',
          fontStyle: 'bold',
          color: '#ffffff',
        })
        .setOrigin(0, 0.5);

      const roleLabel = this.add
        .text(-30, -4, `${unit.element.toUpperCase()} • ${unit.role}`, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '11px',
          color: '#94a3b8',
        })
        .setOrigin(0, 0.5);

      const ultBadge = this.add
        .text(0, 36, 'ULT SIAP — TAP!', {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '11px',
          fontStyle: 'bold',
          color: '#ffd166',
        })
        .setOrigin(0.5)
        .setVisible(false);

      const barW = 104;
      const hpBg = this.add.rectangle(22, 12, barW, 7, 0x0f172a).setOrigin(0.5);
      const hpFill = this.add
        .rectangle(22 - barW / 2, 12, barW, 7, 0x06d6a0)
        .setOrigin(0, 0.5);

      const manaBg = this.add.rectangle(22, 22, barW, 5, 0x0f172a).setOrigin(0.5);
      const manaFill = this.add
        .rectangle(22 - barW / 2, 22, barW, 5, 0x38bdf8)
        .setOrigin(0, 0.5)
        .setScale(0, 1);

      border.on('pointerdown', () => {
        if (!this.battleStarted || this.isPaused || this.engine.getStatus() !== 'ongoing') {
          return;
        }
        const events = this.engine.triggerUltimate(unit.instanceId);
        if (events.length > 0) {
          this.handleBattleEvents(events);
          this.syncAllVisuals();
          this.checkAndShowEndOverlay();
        }
      });

      container.add([
        readyGlow,
        border,
        avatar,
        nameLabel,
        roleLabel,
        hpBg,
        hpFill,
        manaBg,
        manaFill,
        ultBadge,
      ]);

      this.portraitVisuals.set(unit.instanceId, {
        container,
        border,
        readyGlow,
        hpFill,
        manaFill,
        ultBadge,
      });
    });
  }

  private handleBattleEvents(events: BattleEvent[]): void {
    const unitMap = new Map(this.engine.getUnits().map((u) => [u.instanceId, u]));
    const ultCastDone = new Set<string>();

    for (const evt of events) {
      if (evt.type === 'attack') {
        const attacker = unitMap.get(evt.attackerId);
        const attackerVis = this.unitVisuals.get(evt.attackerId);
        const targetVis = this.unitVisuals.get(evt.targetId);
        const elColor = attacker
          ? (this.elementColorMap.get(attacker.element) ?? 0xffd166)
          : 0xffd166;

        const isMeleeDasher =
          attacker?.role === 'warden' ||
          attacker?.role === 'vanguard' ||
          attacker?.role === 'reaper';
        const isReaper = attacker?.role === 'reaper';
        const speedFactor = 1 / Math.min(2.2, SPEED_OPTIONS[this.speedIndex]);
        let dashInMs = 0;
        if (isMeleeDasher && attackerVis && targetVis) {
          const { x: strikeX, y: strikeY } = this.resolveEngagePosition(
            evt.attackerId,
            attackerVis,
            targetVis,
            Boolean(isReaper),
          );
          const dist = Math.hypot(
            strikeX - attackerVis.container.x,
            strikeY - attackerVis.container.y,
          );
          dashInMs = !isReaper && dist < 14 ? 0 : Math.round((isReaper ? 220 : 340) * speedFactor);
        }

        if (evt.isUltimate) {
          if (attackerVis && attacker && !ultCastDone.has(evt.attackerId)) {
            ultCastDone.add(evt.attackerId);
            this.playUnitAnimation(attackerVis, 'ultimate');
            this.playUltimateCasterFx(
              attackerVis,
              attacker.nama,
              attacker.ultimateName,
              elColor,
              attacker.role === 'warden',
            );
            if (evt.shieldGranted && evt.shieldGranted > 0) {
              this.spawnFloatingText(
                attackerVis.anchorX,
                attackerVis.anchorY - 62,
                `+SHIELD ${evt.shieldGranted}  +DEF`,
                '#fbbf24',
                '13px',
              );
            }
            if (isMeleeDasher && targetVis) {
              this.dashUnitToTarget(
                evt.attackerId,
                attackerVis,
                targetVis,
                true,
                isReaper,
                elColor,
                speedFactor,
              );
            }
          }
          if (targetVis) {
            this.time.delayedCall(dashInMs, () => {
              if (this.scene.isActive()) {
                this.playUltimateImpactFx(targetVis, elColor);
              }
            });
          }
        } else {
          if (attackerVis && targetVis && isMeleeDasher) {
            this.dashUnitToTarget(
              evt.attackerId,
              attackerVis,
              targetVis,
              false,
              isReaper,
              elColor,
              speedFactor,
            );
            if (!attackerVis.sprite) {
              this.time.delayedCall(dashInMs, () => {
                if (!this.scene.isActive()) return;
                const dir = attackerVis.baseX < GAME_WIDTH / 2 ? 1 : -1;
                this.playWeaponSwingFx(
                  targetVis.anchorX - dir * 34,
                  targetVis.anchorY - 4,
                  dir,
                  elColor,
                  false,
                );
              });
            }
          } else if (attackerVis) {
            this.playUnitAnimation(attackerVis, 'attack');
            const dir = attackerVis.baseX < GAME_WIDTH / 2 ? 1 : -1;
            attackerVis.actionTimer?.remove(false);
            this.tweens.killTweensOf(attackerVis.container);
            attackerVis.container
              .setPosition(attackerVis.baseX, attackerVis.baseY)
              .setScale(1)
              .setAngle(0);
            this.tweens.add({
              targets: attackerVis.container,
              x: attackerVis.baseX + dir * 16,
              scale: 1.05,
              duration: Math.round(170 * speedFactor),
              yoyo: true,
              ease: 'Sine.easeInOut',
              onComplete: () => {
                if (attackerVis.container.scene) {
                  this.startIdleMotion(attackerVis, 0);
                }
              },
            });
            if (!attackerVis.sprite) {
              this.playWeaponSwingFx(
                attackerVis.baseX + dir * 18,
                attackerVis.baseY - 4,
                dir,
                elColor,
                attacker?.role === 'support' || attacker?.role === 'deadeye',
              );
            }
          }

          if (attackerVis && targetVis && attacker) {
            const isRanged = attacker.role === 'deadeye' || attacker.role === 'support';
            this.time.delayedCall(dashInMs, () => {
              if (!this.scene.isActive()) return;
              this.playBasicAttackFx(
                attackerVis.baseX,
                attackerVis.baseY,
                targetVis,
                elColor,
                isRanged,
              );
            });
          }
        }

        if (targetVis) {
          const color = evt.isUltimate
            ? '#ffd166'
            : evt.relation === 'advantage'
              ? '#06d6a0'
              : evt.relation === 'disadvantage'
                ? '#ef476f'
                : '#ffffff';
          this.time.delayedCall(dashInMs, () => {
            if (!this.scene.isActive()) return;
            this.spawnFloatingText(
              targetVis.anchorX,
              targetVis.anchorY - (evt.isUltimate ? 56 : 45),
              `${evt.isUltimate ? 'ULT ' : ''}-${evt.damage}`,
              color,
              evt.isUltimate ? '18px' : '14px',
            );
          });
        }
      } else if (evt.type === 'heal') {
        const targetVis = this.unitVisuals.get(evt.targetId);
        if (targetVis) {
          this.playHealFx(targetVis.anchorX, targetVis.anchorY);
          this.spawnFloatingText(
            targetVis.anchorX,
            targetVis.anchorY - 45,
            `+${evt.amount}`,
            '#4ade80',
            '15px',
          );
        }
      }
    }
  }

  /**
   * Animates a sword/staff swing arc right in front of the attacking hero.
   */
  private playWeaponSwingFx(
    x: number,
    y: number,
    dir: number,
    elColor: number,
    isStaffOrBow: boolean,
  ): void {
    const swing = this.add.container(x, y).setDepth(41);
    const gfx = this.add.graphics();
    if (isStaffOrBow) {
      // Staff / bow forward thrust & glowing crescent
      gfx.lineStyle(4, elColor, 0.95);
      gfx.lineBetween(0, 14, dir * 22, -26);
      gfx.fillStyle(0xffffff, 0.9);
      gfx.fillCircle(dir * 22, -26, 5);
    } else {
      // Sword / scythe sweeping slash arc
      gfx.lineStyle(5, 0xffffff, 0.95);
      gfx.lineBetween(0, 12, dir * 34, -28);
      gfx.lineStyle(8, elColor, 0.65);
      gfx.beginPath();
      gfx.arc(0, 0, 36, dir > 0 ? -1.1 : 2.0, dir > 0 ? 0.9 : 4.2, false);
      gfx.strokePath();
    }
    swing.add(gfx);
    swing.setAngle(dir * -45);

    this.tweens.add({
      targets: swing,
      angle: dir * 55,
      alpha: 0,
      duration: 180,
      ease: 'Cubic.easeOut',
      onComplete: () => swing.destroy(),
    });
  }

  private playBasicAttackFx(
    fromX: number,
    fromY: number,
    targetVis: UnitVisual,
    elColor: number,
    isRanged: boolean,
  ): void {
    const tx = targetVis.anchorX;
    const ty = targetVis.anchorY;

    const triggerHit = (): void => {
      if (!targetVis.container.scene) return;
      const knockDir = tx > GAME_WIDTH / 2 ? 1 : -1;
      this.tweens.add({
        targets: targetVis.container,
        x: tx + knockDir * 7,
        duration: 65,
        yoyo: true,
        ease: 'Sine.easeOut',
      });
      this.playHitReaction(targetVis, knockDir);

      // Slash arc or impact ring
      const fx = this.add.graphics().setDepth(40);
      if (!isRanged) {
        fx.lineStyle(4, elColor, 0.95);
        fx.lineBetween(tx - 24, ty - 24, tx + 24, ty + 24);
        fx.lineStyle(2, 0xffffff, 0.9);
        fx.lineBetween(tx - 20, ty - 20, tx + 20, ty + 20);
      } else {
        fx.lineStyle(3, elColor, 0.9);
        fx.strokeCircle(tx, ty, 18);
      }
      this.tweens.add({
        targets: fx,
        alpha: 0,
        scale: 1.35,
        duration: 160,
        onComplete: () => fx.destroy(),
      });
    };

    if (isRanged) {
      const bolt = this.add
        .circle(fromX, fromY - 6, 7, elColor)
        .setStrokeStyle(2, 0xffffff)
        .setDepth(40);
      this.tweens.add({
        targets: bolt,
        x: tx,
        y: ty,
        duration: 180,
        ease: 'Cubic.easeIn',
        onComplete: () => {
          bolt.destroy();
          triggerHit();
        },
      });
    } else {
      triggerHit();
    }
  }

  private resolveEngagePosition(
    attackerId: string,
    attackerVis: UnitVisual,
    targetVis: UnitVisual,
    isReaper: boolean,
  ): { x: number; y: number } {
    const isPlayer = attackerVis.baseX < GAME_WIDTH / 2;
    const dir = isPlayer ? 1 : -1;

    if (isReaper) {
      return {
        x: targetVis.anchorX - dir * 72,
        y: targetVis.anchorY,
      };
    }

    // Clamp melee frontliners to their side of the center clash line so opposing teams never overlap
    const rawX = targetVis.anchorX - dir * 108;
    const clashBoundX = isPlayer ? GAME_WIDTH / 2 - 64 : GAME_WIDTH / 2 + 64;
    const clampedX = isPlayer ? Math.min(rawX, clashBoundX) : Math.max(rawX, clashBoundX);
    const baseTargetY = targetVis.anchorY;

    // Avoid overlapping with any other alive unit's resting anchor
    const isFree = (cx: number, cy: number): boolean => {
      for (const u of this.engine.getUnits()) {
        if (u.instanceId === attackerId || !u.isAlive) continue;
        const other = this.unitVisuals.get(u.instanceId);
        if (!other) continue;
        if (Math.abs(other.anchorX - cx) < 82 && Math.abs(other.anchorY - cy) < 86) {
          return false;
        }
      }
      return true;
    };

    const candidates: Array<{ x: number; y: number }> = [
      { x: clampedX, y: baseTargetY },
      { x: clampedX, y: attackerVis.baseY },
      { x: clampedX, y: Math.max(205, baseTargetY - 96) },
      { x: clampedX, y: Math.min(445, baseTargetY + 96) },
      { x: clampedX - dir * 88, y: baseTargetY },
      { x: clampedX - dir * 88, y: attackerVis.baseY },
    ];

    for (const c of candidates) {
      if (isFree(c.x, c.y)) {
        return c;
      }
    }
    return { x: clampedX - dir * 88, y: attackerVis.baseY };
  }

  private dashUnitToTarget(
    attackerId: string,
    attackerVis: UnitVisual,
    targetVis: UnitVisual,
    isUltimate: boolean,
    isReaper: boolean,
    elColor: number,
    speedFactor: number,
  ): void {
    attackerVis.actionTimer?.remove(false);
    this.tweens.killTweensOf(attackerVis.container);
    attackerVis.container.setDepth(25).setAngle(0).setScale(1);

    const dir = attackerVis.baseX < GAME_WIDTH / 2 ? 1 : -1;
    const { x: strikeX, y: strikeY } = this.resolveEngagePosition(
      attackerId,
      attackerVis,
      targetVis,
      isReaper,
    );
    const startX = attackerVis.container.x;
    const startY = attackerVis.container.y;
    const dist = Math.hypot(strikeX - startX, strikeY - startY);

    // Warden & Vanguard stay at the frontline after advancing; only Reaper returns to base
    if (!isReaper) {
      attackerVis.anchorX = strikeX;
      attackerVis.anchorY = strikeY;
    }

    const dashInMs = !isReaper && dist < 14 ? 0 : Math.round((isReaper ? 220 : 340) * speedFactor);
    const holdMs = Math.round((isUltimate ? 640 : 420) * speedFactor);
    const dashBackMs = Math.round(280 * speedFactor);

    // Already engaged right in front of the target (Warden/Vanguard): smooth local strike
    if (dashInMs === 0) {
      if (!isUltimate) {
        this.playUnitAnimation(attackerVis, 'attack');
      }
      this.tweens.add({
        targets: attackerVis.container,
        x: strikeX + dir * (isUltimate ? 14 : 12),
        scaleX: isUltimate ? 1.08 : 1.03,
        scaleY: isUltimate ? 0.96 : 0.98,
        duration: Math.round((isUltimate ? 320 : 210) * speedFactor),
        yoyo: true,
        ease: 'Sine.easeInOut',
        onComplete: () => {
          if (attackerVis.container.scene) {
            attackerVis.container.setDepth(10);
            this.startIdleMotion(attackerVis, 0);
          }
        },
      });
      return;
    }

    // Reaper: fast assassin dash with trail & return
    if (isReaper) {
      if (!isUltimate) {
        this.playUnitAnimation(attackerVis, 'attack');
      }
      const trail = this.add
        .ellipse(startX, startY + 8, 52, 22, elColor, 0.38)
        .setDepth(9);
      this.tweens.add({
        targets: trail,
        x: strikeX,
        y: strikeY + 8,
        alpha: 0,
        scaleX: 1.5,
        duration: dashInMs + 60,
        ease: 'Cubic.easeOut',
        onComplete: () => trail.destroy(),
      });

      this.tweens.add({
        targets: attackerVis.container,
        x: strikeX,
        y: strikeY,
        scale: isUltimate ? 1.12 : 1.05,
        duration: dashInMs,
        ease: 'Cubic.easeOut',
        onComplete: () => {
          if (!attackerVis.container.scene) return;
          attackerVis.actionTimer = this.time.delayedCall(holdMs, () => {
            if (!attackerVis.container.scene) return;
            this.tweens.add({
              targets: attackerVis.container,
              x: attackerVis.baseX,
              y: attackerVis.baseY,
              scale: 1,
              duration: dashBackMs,
              ease: 'Cubic.easeInOut',
              onComplete: () => {
                if (attackerVis.container.scene) {
                  attackerVis.container.setDepth(10);
                  this.startIdleMotion(attackerVis, 0);
                }
              },
            });
          });
        },
      });
      return;
    }

    // Warden & Vanguard: natural stepping walk to the frontline, then plant feet & strike
    this.playWalkMotion(attackerVis, startX, startY, strikeX, strikeY, dashInMs, dir, () => {
      if (!attackerVis.container.scene) return;
      if (!isUltimate) {
        this.playUnitAnimation(attackerVis, 'attack');
      }
      attackerVis.actionTimer = this.time.delayedCall(holdMs, () => {
        if (attackerVis.container.scene) {
          attackerVis.container.setDepth(10);
          this.startIdleMotion(attackerVis, 0);
        }
      });
    });
  }

  private playWalkMotion(
    vis: UnitVisual,
    fromX: number,
    fromY: number,
    toX: number,
    toY: number,
    durationMs: number,
    dir: number,
    onArrive: () => void,
  ): void {
    const dist = Math.hypot(toX - fromX, toY - fromY);
    const steps = Math.max(2, Math.min(4, Math.round(dist / 75)));
    let lastStepIdx = -1;

    this.playUnitAnimation(vis, 'walk');

    this.tweens.addCounter({
      from: 0,
      to: 1,
      duration: durationMs,
      ease: 'Sine.easeInOut',
      onUpdate: (tw) => {
        if (!vis.container.scene) return;
        const t = tw.getValue() ?? 0;
        const x = Phaser.Math.Linear(fromX, toX, t);
        const baseLineY = Phaser.Math.Linear(fromY, toY, t);
        const stepPhase = Math.abs(Math.sin(t * Math.PI * steps));
        const lift = -7 * stepPhase;
        const lean = dir * 3.5 * Math.sin(t * Math.PI);
        const scaleY = 1 - 0.04 * (1 - stepPhase) * Math.sin(t * Math.PI);

        vis.container.setPosition(x, baseLineY + lift).setAngle(lean).setScale(1, scaleY);

        const stepIdx = Math.floor(t * steps);
        if (stepIdx > lastStepIdx && t > 0.08 && t < 0.92) {
          lastStepIdx = stepIdx;
          this.spawnFootstepDust(x - dir * 8, baseLineY + 36, dir);
        }
      },
      onComplete: () => {
        if (!vis.container.scene) return;
        vis.container.setPosition(toX, toY).setAngle(0).setScale(1);
        this.playUnitAnimation(vis, 'idle');
        onArrive();
      },
    });
  }

  private spawnFootstepDust(x: number, y: number, dir: number): void {
    const puff = this.add.circle(x, y, 5, 0x94a3b8, 0.35).setDepth(8);
    this.tweens.add({
      targets: puff,
      x: x - dir * 14,
      y: y - 5,
      scale: 1.7,
      alpha: 0,
      duration: 240,
      ease: 'Quad.easeOut',
      onComplete: () => puff.destroy(),
    });
  }

  private playBattleIntro(): void {
    const units = this.engine.getUnits();
    units.forEach((unit, idx) => {
      const vis = this.unitVisuals.get(unit.instanceId);
      if (!vis) return;
      const dir = unit.side === 'player' ? 1 : -1;
      const startX = vis.baseX - dir * 165;
      vis.container
        .setPosition(startX, vis.baseY)
        .setAlpha(0)
        .setScale(0.95);

      const delay = (idx % 4) * 65;
      this.tweens.add({
        targets: vis.container,
        alpha: 1,
        duration: 180,
        delay,
      });

      this.time.delayedCall(delay, () => {
        if (!vis.container.scene) return;
        this.playWalkMotion(vis, startX, vis.baseY, vis.baseX, vis.baseY, 420, dir, () => {
          if (vis.container.scene) {
            this.startIdleMotion(vis, idx);
          }
        });
      });
    });

    const banner = this.add
      .text(GAME_WIDTH / 2, 330, 'BATTLE START!', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '34px',
        fontStyle: 'bold',
        color: '#ffd166',
        stroke: '#0b1020',
        strokeThickness: 6,
      })
      .setOrigin(0.5)
      .setDepth(65)
      .setScale(1.3)
      .setAlpha(0);

    this.tweens.add({
      targets: banner,
      alpha: 1,
      scale: 1,
      duration: 220,
      ease: 'Back.easeOut',
      onComplete: () => {
        this.time.delayedCall(260, () => {
          if (!banner.scene) return;
          this.tweens.add({
            targets: banner,
            alpha: 0,
            scale: 0.92,
            duration: 180,
            onComplete: () => banner.destroy(),
          });
        });
      },
    });

    this.time.delayedCall(620, () => {
      this.battleStarted = true;
      this.startAmbientElementMotes();
    });
  }

  private startAmbientElementMotes(): void {
    this.time.addEvent({
      delay: 420,
      loop: true,
      callback: () => {
        if (!this.scene.isActive() || this.isPaused || this.engine.getStatus() !== 'ongoing') {
          return;
        }
        const alive = this.engine.getUnits().filter((u) => u.isAlive);
        if (alive.length === 0) return;
        const picked = alive[Math.floor(Math.random() * alive.length)];
        const vis = this.unitVisuals.get(picked.instanceId);
        if (!vis || !vis.container.scene) return;
        const elColor = this.elementColorMap.get(picked.element) ?? 0xffd166;
        const ox = (Math.random() - 0.5) * 44;
        const mote = this.add
          .circle(vis.anchorX + ox, vis.anchorY + 24, 2.6, elColor, 0.75)
          .setDepth(12);
        this.tweens.add({
          targets: mote,
          y: vis.anchorY - 26,
          x: vis.anchorX + ox + (Math.random() - 0.5) * 14,
          alpha: 0,
          scale: 0.4,
          duration: 900,
          ease: 'Sine.easeOut',
          onComplete: () => mote.destroy(),
        });
      },
    });
  }

  private playHitReaction(targetVis: UnitVisual, knockDir: number): void {
    const node = targetVis.visualNode;
    if (!node || !node.scene) return;
    if ('setTint' in node && typeof node.setTint === 'function') {
      node.setTint(0xff9e9e);
      this.time.delayedCall(95, () => {
        if (node.scene && 'clearTint' in node && typeof node.clearTint === 'function') {
          node.clearTint();
        }
      });
    }
    this.tweens.add({
      targets: node,
      angle: knockDir * 7,
      scaleX: targetVis.visualBaseScale * 0.93,
      scaleY: targetVis.visualBaseScale * 1.05,
      duration: 85,
      yoyo: true,
      ease: 'Quad.easeOut',
    });
  }

  private startIdleMotion(vis: UnitVisual, staggerIndex: number): void {
    this.tweens.killTweensOf(vis.container);
    this.tweens.killTweensOf(vis.visualNode);
    vis.container.setPosition(vis.anchorX, vis.anchorY).setScale(1).setAngle(0);
    vis.visualNode
      .setPosition(0, vis.visualBaseY)
      .setScale(vis.visualBaseScale)
      .setAngle(0);

    const dir = vis.baseX < GAME_WIDTH / 2 ? 1 : -1;
    const duration = (vis.sprite ? 1050 : 840) + (staggerIndex % 4) * 110;

    // Animate the character body itself (keeping HP bar & name steady)
    this.tweens.add({
      targets: vis.visualNode,
      scaleX: vis.visualBaseScale * 0.985,
      scaleY: vis.visualBaseScale * 1.032,
      angle: dir * 1.5,
      duration,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  private playUnitAnimation(
    vis: UnitVisual,
    state: 'idle' | 'walk' | 'attack' | 'ultimate',
  ): void {
    if (!vis.sprite) return;
    const animKey = `hero-${vis.heroId}-${state}`;
    if (!this.anims.exists(animKey)) return;

    vis.sprite.off(Phaser.Animations.Events.ANIMATION_COMPLETE);
    vis.sprite.play(animKey, state === 'idle' || state === 'walk');
    const nextScale = 84 / vis.sprite.frame.height;
    vis.visualBaseScale = nextScale;
    vis.sprite.setScale(nextScale);

    if (state === 'attack' || state === 'ultimate') {
      vis.sprite.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => {
        if (vis.sprite && vis.sprite.scene) {
          this.playUnitAnimation(vis, 'idle');
        }
      });
    }
  }

  private playUltimateCasterFx(
    casterVis: UnitVisual,
    heroName: string,
    ultimateName: string,
    elColor: number,
    isWarden: boolean = false,
  ): void {
    // Brief arena dim & camera shake
    const dim = this.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x03060f, 0.34)
      .setDepth(35);
    this.tweens.add({
      targets: dim,
      alpha: 0,
      duration: 380,
      onComplete: () => dim.destroy(),
    });
    this.cameras.main.shake(170, 0.005);

    // Caster scale surge + elemental shockwave ring
    this.tweens.killTweensOf(casterVis.container);
    casterVis.container.setPosition(casterVis.anchorX, casterVis.anchorY).setScale(1);
    this.tweens.add({
      targets: casterVis.container,
      scale: 1.24,
      duration: 140,
      yoyo: true,
      ease: 'Back.easeOut',
      onComplete: () => {
        if (casterVis.container.scene) {
          this.startIdleMotion(casterVis, 0);
        }
      },
    });

    const ring = this.add
      .circle(casterVis.anchorX, casterVis.anchorY, 16, elColor, 0.25)
      .setStrokeStyle(4, 0xffd166, 0.95)
      .setDepth(42);
    this.tweens.add({
      targets: ring,
      scale: 2.8,
      alpha: 0,
      duration: 340,
      ease: 'Cubic.easeOut',
      onComplete: () => ring.destroy(),
    });

    if (isWarden) {
      const dome = this.add
        .circle(casterVis.anchorX, casterVis.anchorY - 4, 44, 0xfbbf24, 0.16)
        .setStrokeStyle(3, 0xfde047, 0.9)
        .setDepth(43)
        .setScale(0.6);
      this.tweens.add({
        targets: dome,
        scale: 1.25,
        alpha: 0,
        duration: 580,
        ease: 'Cubic.easeOut',
        onComplete: () => dome.destroy(),
      });
    }

    // Ultimate banner callout across top-center
    const banner = this.add.container(GAME_WIDTH / 2, 114).setDepth(60).setAlpha(0);
    const bg = this.add
      .rectangle(0, 0, 420, 40, 0x0b1020, 0.9)
      .setStrokeStyle(2, 0xffd166);
    const lbl = this.add
      .text(0, 0, `${heroName} — ${ultimateName.toUpperCase()}!`, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '15px',
        fontStyle: 'bold',
        color: '#ffd166',
      })
      .setOrigin(0.5);
    banner.add([bg, lbl]);

    this.tweens.add({
      targets: banner,
      alpha: 1,
      y: 122,
      duration: 140,
      ease: 'Back.easeOut',
      onComplete: () => {
        this.time.delayedCall(480, () => {
          if (!banner.scene) return;
          this.tweens.add({
            targets: banner,
            alpha: 0,
            y: 108,
            duration: 180,
            onComplete: () => banner.destroy(),
          });
        });
      },
    });
  }

  private playUltimateImpactFx(targetVis: UnitVisual, elColor: number): void {
    const tx = targetVis.anchorX;
    const ty = targetVis.anchorY;
    const knockDir = tx > GAME_WIDTH / 2 ? 1 : -1;

    this.tweens.add({
      targets: targetVis.container,
      x: tx + knockDir * 14,
      duration: 80,
      yoyo: true,
    });
    this.playHitReaction(targetVis, knockDir);

    // Cross-slash + vertical energy pillar
    const fx = this.add.graphics().setDepth(45);
    fx.fillStyle(elColor, 0.45);
    fx.fillRect(tx - 18, ty - 95, 36, 130);
    fx.lineStyle(5, 0xffd166, 0.95);
    fx.lineBetween(tx - 34, ty - 34, tx + 34, ty + 34);
    fx.lineBetween(tx + 34, ty - 34, tx - 34, ty + 34);
    fx.lineStyle(3, 0xffffff, 0.95);
    fx.strokeCircle(tx, ty, 28);

    this.tweens.add({
      targets: fx,
      alpha: 0,
      scale: 1.3,
      duration: 280,
      ease: 'Cubic.easeOut',
      onComplete: () => fx.destroy(),
    });
  }

  private playHealFx(x: number, y: number): void {
    const ring = this.add
      .circle(x, y, 14, 0x4ade80, 0.22)
      .setStrokeStyle(2.5, 0x4ade80, 0.9)
      .setDepth(40);
    this.tweens.add({
      targets: ring,
      y: y - 16,
      scale: 1.9,
      alpha: 0,
      duration: 320,
      ease: 'Sine.easeOut',
      onComplete: () => ring.destroy(),
    });
  }

  private spawnFloatingText(
    x: number,
    y: number,
    text: string,
    color: string,
    fontSize: string = '14px',
  ): void {
    const txt = this.add
      .text(x, y, text, {
        fontFamily: 'system-ui, sans-serif',
        fontSize,
        fontStyle: 'bold',
        color,
      })
      .setOrigin(0.5)
      .setDepth(50);

    this.tweens.add({
      targets: txt,
      y: y - 32,
      alpha: 0,
      duration: 580,
      onComplete: () => txt.destroy(),
    });
  }

  private syncAllVisuals(): void {
    const alivePlayerUnits = this.engine
      .getUnits('player')
      .filter((u) => u.isAlive);

    for (const unit of this.engine.getUnits()) {
      const vis = this.unitVisuals.get(unit.instanceId);
      if (vis) {
        const hpRatio = Phaser.Math.Clamp(unit.hp / unit.maxHp, 0, 1);
        const shieldRatio = Phaser.Math.Clamp(unit.shield / unit.maxHp, 0, 1);
        const manaRatio = Phaser.Math.Clamp(unit.mana / unit.maxMana, 0, 1);
        vis.hpFill.setScale(hpRatio, 1);
        vis.shieldFill?.setScale(shieldRatio, 1);
        vis.manaFill.setScale(manaRatio, 1);
        vis.manaFill.setFillStyle(0x38bdf8);

        if (vis.readyRing) {
          const showReady = unit.isAlive && unit.isUltimateReady;
          vis.readyRing.setVisible(showReady);
          if (showReady) {
            const pulse = 0.95 + 0.1 * Math.sin(this.time.now * 0.008);
            vis.readyRing.setScale(pulse);
          }
        }

        if (!unit.isAlive && !vis.koPlayed) {
          vis.koPlayed = true;
          this.tweens.killTweensOf(vis.container);
          this.tweens.killTweensOf(vis.visualNode);
          const dir = vis.baseX < GAME_WIDTH / 2 ? 1 : -1;
          this.tweens.add({
            targets: vis.visualNode,
            angle: -dir * 26,
            y: vis.visualBaseY + 8,
            duration: 240,
            ease: 'Quad.easeIn',
          });
          this.tweens.add({
            targets: vis.container,
            alpha: 0.25,
            duration: 240,
          });
        } else if (unit.isAlive) {
          vis.container.setAlpha(1);
        }

        if (vis.counterArrow) {
          this.updateEnemyCounterArrow(vis.counterArrow, unit, alivePlayerUnits);
        }
      }

      if (unit.side === 'player') {
        const portrait = this.portraitVisuals.get(unit.instanceId);
        if (portrait) {
          const hpRatio = Phaser.Math.Clamp(unit.hp / unit.maxHp, 0, 1);
          const manaRatio = Phaser.Math.Clamp(unit.mana / unit.maxMana, 0, 1);
          portrait.hpFill.setScale(hpRatio, 1);
          portrait.manaFill.setScale(manaRatio, 1);
          portrait.manaFill.setFillStyle(
            unit.mana >= unit.maxMana ? 0xffd166 : 0x38bdf8,
          );
          portrait.container.setAlpha(unit.isAlive ? 1 : 0.35);

          this.updatePortraitReadyState(portrait, unit.isAlive && unit.isUltimateReady);
        }
      }
    }
  }

  private updateEnemyCounterArrow(
    arrow: Phaser.GameObjects.Text,
    enemy: BattleUnitState,
    alivePlayerUnits: BattleUnitState[],
  ): void {
    if (!enemy.isAlive || alivePlayerUnits.length === 0) {
      arrow.setText('');
      return;
    }

    let hasAdvantage = false;
    let hasDisadvantage = false;
    for (const pUnit of alivePlayerUnits) {
      const rel = getElementRelation(pUnit.element, enemy.element, this.dataBundle.elements);
      if (rel === 'advantage') hasAdvantage = true;
      if (rel === 'disadvantage') hasDisadvantage = true;
    }

    if (hasAdvantage) {
      arrow.setText('▲').setColor('#06d6a0');
    } else if (hasDisadvantage) {
      arrow.setText('▼').setColor('#ef476f');
    } else {
      arrow.setText('');
    }
  }

  private updatePortraitReadyState(
    portrait: PortraitVisual,
    ready: boolean,
  ): void {
    portrait.ultBadge.setVisible(ready);

    if (ready && !portrait.blinkTween) {
      portrait.border.setStrokeStyle(3, 0xffd166);
      portrait.readyGlow.setStrokeStyle(3, 0xffd166, 0.9);
      portrait.readyGlow.setFillStyle(0xffd166, 0.16);
      portrait.blinkTween = this.tweens.add({
        targets: portrait.readyGlow,
        alpha: { from: 0.25, to: 1 },
        duration: 420,
        yoyo: true,
        repeat: -1,
      });
    } else if (!ready && portrait.blinkTween) {
      portrait.blinkTween.stop();
      portrait.blinkTween = undefined;
      portrait.readyGlow.setAlpha(0);
      portrait.border.setStrokeStyle(2, 0x3b4d75);
    }
  }

  private skipBattle(): void {
    if (this.engine.getStatus() !== 'ongoing') {
      return;
    }
    this.isPaused = false;
    let safety = 0;
    while (this.engine.getStatus() === 'ongoing' && safety < 600) {
      this.engine.step(0.5);
      safety++;
    }
    this.syncAllVisuals();
    this.checkAndShowEndOverlay();
  }

  private checkAndShowEndOverlay(): void {
    const status = this.engine.getStatus();
    if (status === 'ongoing' || this.endOverlayShown) {
      return;
    }
    this.endOverlayShown = true;

    if (status === 'victory') {
      if (this.requestedEventTower) {
        const res = applyTowerVictoryRewards(
          this.saveData,
          this.requestedEventTower.eventId,
          this.requestedEventTower.floor,
          this.dataBundle,
        );
        if (res.ok) {
          this.saveData = saveProgress(res.save);
        }
        this.showTowerVictoryOverlay(res.ok ? res : undefined);
        return;
      }

      let outcome: StageVictoryOutcome | undefined;
      if (this.activeStage) {
        outcome = applyStageVictoryRewards(
          this.saveData,
          this.activeStage,
          this.dataBundle,
        );
        this.saveData = saveProgress(outcome.save);
      }

      if (this.activeStage?.isBoss) {
        this.showBossPostBattleDialogue(this.activeStage, outcome);
      } else {
        this.showVictoryOverlay(outcome);
      }
    } else {
      this.showDefeatOverlay();
    }
  }

  private showBossPostBattleDialogue(
    stage: StageDef,
    outcome: StageVictoryOutcome | undefined,
  ): void {
    this.clearEndModal();
    const container = this.add.container(0, 0).setDepth(120);
    this.endModalContainer = container;

    const backdrop = this.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x050811, 0.8)
      .setInteractive();
    const box = drawRpgPanel(this, GAME_WIDTH / 2, GAME_HEIGHT / 2 + 40, 740, 230, {
      fill: 0x161b26,
      borderColor: 0x4aa380,
      borderWidth: 2,
      radius: 14,
      corners: true,
    });

    const speaker = this.add
      .text(GAME_WIDTH / 2 - 330, GAME_HEIGHT / 2 - 42, `${stage.nama} [DRAFT]`, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '18px',
        fontStyle: 'bold',
        color: '#06d6a0',
      })
      .setOrigin(0, 0.5);

    const line = this.add
      .text(
        GAME_WIDTH / 2 - 330,
        GAME_HEIGHT / 2 + 12,
        '"Mustahil... jam pasir waktu kembali berputar. Teruskan perjalanan kalian menuju inti menara!"',
        {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '16px',
          color: '#f8fafc',
          wordWrap: { width: 660 },
        },
      )
      .setOrigin(0, 0.5);

    const btn = this.createControlButton(
      GAME_WIDTH / 2 + 230,
      GAME_HEIGHT / 2 + 106,
      190,
      42,
      'Lihat Hadiah →',
      0x059669,
      () => this.showVictoryOverlay(outcome),
    );

    container.add([backdrop, box, speaker, line, btn.gfx, btn.bg, btn.label]);
  }

  private showVictoryOverlay(outcome: StageVictoryOutcome | undefined): void {
    this.clearEndModal();
    const container = this.add.container(0, 0).setDepth(120);
    this.endModalContainer = container;

    const backdrop = this.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x050811, 0.76)
      .setInteractive();
    const panel = drawRpgPanel(this, GAME_WIDTH / 2, GAME_HEIGHT / 2, 520, 280, {
      fill: 0x161b26,
      borderColor: 0x4aa380,
      borderWidth: 2,
      radius: 14,
      corners: true,
    });

    const title = this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT / 2 - 96, 'VICTORY!', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '38px',
        fontStyle: 'bold',
        color: '#06d6a0',
      })
      .setOrigin(0.5);

    const dropLines: string[] = [];
    if (outcome) {
      dropLines.push(`+${outcome.goldEarned} Gold   •   +${outcome.expEarned} EXP`);
      if (outcome.playerLevelUp) {
        const lu = outcome.playerLevelUp;
        dropLines.push(
          `NAIK LEVEL! Lv.${lu.newLevel} (+${lu.rewardsEarned.gold.toLocaleString('id-ID')} Gold, +${lu.rewardsEarned.gem.toLocaleString('id-ID')} Gem)`,
        );
      }
      if (outcome.gemEarned > 0) {
        dropLines.push(`First Clear Boss: +${outcome.gemEarned} Gem`);
      }
      if (outcome.droppedGear) {
        dropLines.push(`Drop Gear: ${outcome.droppedGear.nama} (${outcome.droppedGear.rarity.toUpperCase()})`);
      }
      if (outcome.droppedFragment) {
        dropLines.push(
          `Drop Fragmen: ${outcome.droppedFragment.heroName} x${outcome.droppedFragment.amount}`,
        );
      }
      if (outcome.unlockedNextStage) {
        dropLines.push(`Stage ${outcome.unlockedNextStage.id} terbuka!`);
      }
    }

    const dropTxt = this.add
      .text(
        GAME_WIDTH / 2,
        GAME_HEIGHT / 2 - 18,
        dropLines.join('\n') || 'Stage berhasil diselesaikan!',
        {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '15px',
          fontStyle: 'bold',
          color: '#ffd166',
          align: 'center',
        },
      )
      .setOrigin(0.5);

    const nextStageId = outcome?.unlockedNextStage?.id;
    const nextBtn = this.createControlButton(
      GAME_WIDTH / 2 - 155,
      GAME_HEIGHT / 2 + 86,
      138,
      44,
      'Lanjut',
      0x059669,
      () => {
        if (nextStageId) {
          this.scene.restart({ stageId: nextStageId });
        } else {
          this.scene.start(SceneKey.Campaign);
        }
      },
    );

    const retryBtn = this.createControlButton(
      GAME_WIDTH / 2,
      GAME_HEIGHT / 2 + 86,
      138,
      44,
      'Ulangi',
      0x2b6cb0,
      () => {
        this.scene.restart({ stageId: this.activeStage?.id });
      },
    );

    const lobbyBtn = this.createControlButton(
      GAME_WIDTH / 2 + 155,
      GAME_HEIGHT / 2 + 86,
      138,
      44,
      'Lobby',
      0x253252,
      () => {
        this.scene.start(SceneKey.Lobby);
      },
    );

    container.add([
      backdrop,
      panel,
      title,
      dropTxt,
      nextBtn.gfx,
      nextBtn.bg,
      nextBtn.label,
      retryBtn.gfx,
      retryBtn.bg,
      retryBtn.label,
      lobbyBtn.gfx,
      lobbyBtn.bg,
      lobbyBtn.label,
    ]);
  }

  private showTowerVictoryOverlay(outcome: TowerVictoryOutcome | undefined): void {
    this.clearEndModal();
    const container = this.add.container(0, 0).setDepth(120);
    this.endModalContainer = container;

    const backdrop = this.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x050811, 0.76)
      .setInteractive();
    const panel = drawRpgPanel(this, GAME_WIDTH / 2, GAME_HEIGHT / 2, 540, 290, {
      fill: 0x161b26,
      borderColor: 0x4aa380,
      borderWidth: 2,
      radius: 14,
      corners: true,
    });

    const title = this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT / 2 - 100, 'VICTORY!', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '38px',
        fontStyle: 'bold',
        color: '#06d6a0',
      })
      .setOrigin(0.5);

    const lines: string[] = [];
    if (outcome) {
      if (outcome.tokensEarned > 0) {
        lines.push(
          `+${outcome.tokensEarned} ${this.dataBundle.eventTower.rewards.tokenName}`,
        );
      } else {
        lines.push('Lantai sudah pernah diselesaikan (Tanpa Reward)');
      }
      if (outcome.milestoneReached !== null) {
        lines.push(
          `Milestone Lt. ${outcome.milestoneReached}: +${outcome.legendTicketsEarned} Tiket Legenda, +${outcome.gemEarned} Gem!`,
        );
      }
      if (outcome.towerCompleted) {
        lines.push('Selamat! Seluruh 250 lantai Menara selesai!');
      }
    }

    const dropTxt = this.add
      .text(
        GAME_WIDTH / 2,
        GAME_HEIGHT / 2 - 18,
        lines.join('\n') || 'Lantai Menara berhasil diselesaikan!',
        {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '15px',
          fontStyle: 'bold',
          color: '#ffd166',
          align: 'center',
          wordWrap: { width: 480 },
        },
      )
      .setOrigin(0.5);

    const nextFloor = outcome?.nextFloor ?? null;
    const nextBtn = this.createControlButton(
      GAME_WIDTH / 2 - 168,
      GAME_HEIGHT / 2 + 90,
      142,
      44,
      'Lanjut',
      0x059669,
      () => {
        if (nextFloor && this.requestedEventTower) {
          this.scene.restart({
            eventTower: {
              eventId: this.requestedEventTower.eventId,
              floor: nextFloor,
            },
          });
        } else {
          this.scene.start(SceneKey.Event, { initialTab: 'stage' });
        }
      },
    );

    const retryBtn = this.createControlButton(
      GAME_WIDTH / 2 - 14,
      GAME_HEIGHT / 2 + 90,
      132,
      44,
      'Ulangi',
      0x2b6cb0,
      () => {
        this.scene.restart({ eventTower: this.requestedEventTower });
      },
    );

    const backBtn = this.createControlButton(
      GAME_WIDTH / 2 + 158,
      GAME_HEIGHT / 2 + 90,
      176,
      44,
      'Kembali ke Menara',
      0x253252,
      () => {
        this.scene.start(SceneKey.Event, { initialTab: 'stage' });
      },
    );

    container.add([
      backdrop,
      panel,
      title,
      dropTxt,
      nextBtn.gfx,
      nextBtn.bg,
      nextBtn.label,
      retryBtn.gfx,
      retryBtn.bg,
      retryBtn.label,
      backBtn.gfx,
      backBtn.bg,
      backBtn.label,
    ]);
  }

  private showDefeatOverlay(): void {
    this.clearEndModal();
    const container = this.add.container(0, 0).setDepth(120);
    this.endModalContainer = container;

    const backdrop = this.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x050811, 0.76)
      .setInteractive();
    const panel = drawRpgPanel(this, GAME_WIDTH / 2, GAME_HEIGHT / 2, 540, 290, {
      fill: 0x161b26,
      borderColor: 0xb3525b,
      borderWidth: 2,
      radius: 14,
      corners: true,
    });

    const title = this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT / 2 - 104, 'DEFEAT', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '36px',
        fontStyle: 'bold',
        color: '#ef476f',
      })
      .setOrigin(0.5);

    const teamPower = calculateTeamPower(this.saveData, this.dataBundle);
    const recPower =
      this.activeTowerFloorPlan?.totalPower ??
      this.activeStage?.recommendedPower ??
      0;
    const tips: string[] = [];
    if (recPower > 0 && teamPower < recPower) {
      tips.push(
        `• Power tim (${teamPower.toLocaleString('id-ID')}) di bawah rekomendasi (${recPower.toLocaleString('id-ID')}) — upgrade level di Hero.`,
      );
    } else {
      tips.push('• Tingkatkan Power hero dengan upgrade level & skill.');
    }
    tips.push('• Ubah formasi tim atau manfaatkan counter & kombo elemen.');
    tips.push('• Atur ulang timing Manual Ultimate di momen krusial.');

    const adviceTxt = this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT / 2 - 12, tips.join('\n'), {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '14px',
        color: '#e2e8f0',
        align: 'left',
        wordWrap: { width: 480 },
      })
      .setOrigin(0.5);

    const retryBtn = this.createControlButton(
      GAME_WIDTH / 2 - 155,
      GAME_HEIGHT / 2 + 94,
      138,
      44,
      'Ulangi',
      0x2b6cb0,
      () => {
        if (this.requestedEventTower) {
          this.scene.restart({ eventTower: this.requestedEventTower });
        } else {
          this.scene.restart({ stageId: this.activeStage?.id });
        }
      },
    );

    const heroBtn = this.createControlButton(
      GAME_WIDTH / 2,
      GAME_HEIGHT / 2 + 94,
      138,
      44,
      'Ke Hero',
      0x7c3aed,
      () => {
        this.scene.start(SceneKey.Hero);
      },
    );

    const lobbyBtn = this.createControlButton(
      GAME_WIDTH / 2 + 155,
      GAME_HEIGHT / 2 + 94,
      138,
      44,
      this.requestedEventTower ? 'Menara' : 'Lobby',
      0x253252,
      () => {
        if (this.requestedEventTower) {
          this.scene.start(SceneKey.Event, { initialTab: 'stage' });
        } else {
          this.scene.start(SceneKey.Lobby);
        }
      },
    );

    container.add([
      backdrop,
      panel,
      title,
      adviceTxt,
      retryBtn.gfx,
      retryBtn.bg,
      retryBtn.label,
      heroBtn.gfx,
      heroBtn.bg,
      heroBtn.label,
      lobbyBtn.gfx,
      lobbyBtn.bg,
      lobbyBtn.label,
    ]);
  }

  private clearEndModal(): void {
    if (this.endModalContainer) {
      this.endModalContainer.destroy();
      this.endModalContainer = undefined;
    }
  }
}
