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
  hpFill: Phaser.GameObjects.Rectangle;
  manaFill: Phaser.GameObjects.Rectangle;
  counterArrow?: Phaser.GameObjects.Text;
  baseX: number;
  baseY: number;
}

interface PortraitVisual {
  container: Phaser.GameObjects.Container;
  border: Phaser.GameObjects.Rectangle;
  readyGlow: Phaser.GameObjects.Rectangle;
  hpFill: Phaser.GameObjects.Rectangle;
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
  }

  update(_time: number, delta: number): void {
    if (this.isPaused || this.engine.getStatus() !== 'ongoing') {
      return;
    }

    const speedMult = SPEED_OPTIONS[this.speedIndex];
    const dtSeconds = (delta / 1000) * speedMult;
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

      const body = this.add
        .rectangle(0, 0, 56, 56, elColor)
        .setStrokeStyle(2.5, unit.side === 'player' ? 0xffffff : 0x111827);

      const roleTag = this.add
        .text(0, 0, unit.role.slice(0, 3).toUpperCase(), {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '12px',
          fontStyle: 'bold',
          color: '#0b101c',
        })
        .setOrigin(0.5);

      const nameText = this.add
        .text(0, 38, unit.nama, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '12px',
          fontStyle: 'bold',
          color: '#e2e8f0',
        })
        .setOrigin(0.5);

      const barW = 68;
      const hpBg = this.add.rectangle(0, -42, barW, 8, 0x0f172a).setOrigin(0.5);
      const hpFill = this.add
        .rectangle(-barW / 2, -42, barW, 8, unit.side === 'player' ? 0x06d6a0 : 0xef476f)
        .setOrigin(0, 0.5);

      const manaBg = this.add
        .rectangle(0, -34, barW, 4, 0x0f172a)
        .setStrokeStyle(0.5, 0x334155)
        .setOrigin(0.5);
      const manaFill = this.add
        .rectangle(-barW / 2, -34, barW, 4, 0x38bdf8)
        .setOrigin(0, 0.5)
        .setScale(0, 1);

      const children: Phaser.GameObjects.GameObject[] = [
        body,
        roleTag,
        nameText,
        hpBg,
        hpFill,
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

      container.add(children);
      this.unitVisuals.set(unit.instanceId, {
        container,
        body,
        hpFill,
        manaFill,
        counterArrow,
        baseX: x,
        baseY: y,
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

      const avatar = this.add
        .rectangle(-62, -6, 44, 44, elColor)
        .setStrokeStyle(2, 0xffffff);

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
        if (this.isPaused || this.engine.getStatus() !== 'ongoing') {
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
    for (const evt of events) {
      if (evt.type === 'attack') {
        const attackerVis = this.unitVisuals.get(evt.attackerId);
        const targetVis = this.unitVisuals.get(evt.targetId);
        if (attackerVis) {
          const offsetX = attackerVis.baseX < GAME_WIDTH / 2 ? 14 : -14;
          this.tweens.add({
            targets: attackerVis.container,
            x: attackerVis.baseX + offsetX,
            duration: 70,
            yoyo: true,
          });
        }
        if (targetVis) {
          const color = evt.isUltimate
            ? '#ffd166'
            : evt.relation === 'advantage'
              ? '#06d6a0'
              : evt.relation === 'disadvantage'
                ? '#ef476f'
                : '#ffffff';
          this.spawnFloatingText(
            targetVis.baseX,
            targetVis.baseY - 45,
            `${evt.isUltimate ? 'ULT ' : ''}-${evt.damage}`,
            color,
          );
        }
      } else if (evt.type === 'heal') {
        const targetVis = this.unitVisuals.get(evt.targetId);
        if (targetVis) {
          this.spawnFloatingText(
            targetVis.baseX,
            targetVis.baseY - 45,
            `+${evt.amount}`,
            '#4ade80',
          );
        }
      }
    }
  }

  private spawnFloatingText(
    x: number,
    y: number,
    text: string,
    color: string,
  ): void {
    const txt = this.add
      .text(x, y, text, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '14px',
        fontStyle: 'bold',
        color,
      })
      .setOrigin(0.5);

    this.tweens.add({
      targets: txt,
      y: y - 28,
      alpha: 0,
      duration: 550,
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
        const manaRatio = Phaser.Math.Clamp(unit.mana / unit.maxMana, 0, 1);
        vis.hpFill.setScale(hpRatio, 1);
        vis.manaFill.setScale(manaRatio, 1);
        vis.manaFill.setFillStyle(0x38bdf8);
        vis.container.setAlpha(unit.isAlive ? 1 : 0.25);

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
