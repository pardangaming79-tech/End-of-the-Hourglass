import Phaser from 'phaser';
import {
  BattleEngine,
  type BattleEvent,
  type BattleTeamSide,
  type BattleUnitState,
} from '../core/battleEngine';
import { createSampleBattleTeams } from '../core/battleFactory';
import { GAME_HEIGHT, GAME_WIDTH, SceneKey } from '../core/constants';
import { getElementRelation } from '../core/elementSystem';
import { loadGameData } from '../data/loader';
import type { ElementId, GameDataBundle } from '../data/types';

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

const SPEED_OPTIONS = [1, 2, 3] as const;

export class BattleScene extends Phaser.Scene {
  private dataBundle!: GameDataBundle;
  private engine!: BattleEngine;
  private unitVisuals = new Map<string, UnitVisual>();
  private portraitVisuals = new Map<string, PortraitVisual>();
  private elementColorMap = new Map<ElementId, number>();

  private speedIndex = 0;
  private isPaused = false;
  private endOverlayShown = false;

  private autoUltBtnBg!: Phaser.GameObjects.Rectangle;
  private autoUltBtnText!: Phaser.GameObjects.Text;
  private speedBtnText!: Phaser.GameObjects.Text;
  private pauseBtnText!: Phaser.GameObjects.Text;

  constructor() {
    super(SceneKey.Battle);
  }

  create(): void {
    this.unitVisuals.clear();
    this.portraitVisuals.clear();
    this.speedIndex = 0;
    this.isPaused = false;
    this.endOverlayShown = false;

    this.dataBundle = loadGameData();
    this.elementColorMap.clear();
    for (const el of this.dataBundle.elements.elements) {
      this.elementColorMap.set(el.id, Phaser.Display.Color.HexStringToColor(el.color).color);
    }

    const { playerTeam, enemyTeam, stageName } = createSampleBattleTeams(this.dataBundle);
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
    this.createControlButton(76, 30, 112, 36, '← Lobby', 0x253252, () => {
      this.scene.start(SceneKey.Lobby);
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
        this.autoUltBtnBg.setFillStyle(next ? 0x2b6cb0 : 0x1e2942);
        if (events.length > 0) {
          this.handleBattleEvents(events);
        }
        this.syncAllVisuals();
        this.checkAndShowEndOverlay();
      },
    );
    this.autoUltBtnBg = autoBtn.bg;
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
  ): { bg: Phaser.GameObjects.Rectangle; label: Phaser.GameObjects.Text } {
    const bg = this.add
      .rectangle(x, y, width, height, fillColor)
      .setStrokeStyle(1.5, 0x4b5e8a)
      .setInteractive({ useHandCursor: true });

    const label = this.add
      .text(x, y, text, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '15px',
        fontStyle: 'bold',
        color: '#f4f6fb',
      })
      .setOrigin(0.5);

    bg.on('pointerdown', onClick);
    return { bg, label };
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
    this.add
      .rectangle(GAME_WIDTH / 2, panelY, GAME_WIDTH, 140, 0x0b101c, 0.94)
      .setStrokeStyle(1.5, 0x2b3654);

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

    const isVictory = status === 'victory';
    this.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x050811, 0.72);

    this.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, 420, 220, 0x162038)
      .setStrokeStyle(2.5, isVictory ? 0x06d6a0 : 0xef476f);

    this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT / 2 - 58, isVictory ? 'VICTORY!' : 'DEFEAT', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '38px',
        fontStyle: 'bold',
        color: isVictory ? '#06d6a0' : '#ef476f',
      })
      .setOrigin(0.5);

    this.add
      .text(
        GAME_WIDTH / 2,
        GAME_HEIGHT / 2 - 14,
        isVictory
          ? 'Tim berhasil menaklukkan stage ini!'
          : 'Coba upgrade Power, ubah formasi, atau atur timing Ult.',
        {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '14px',
          color: '#cbd5e1',
          align: 'center',
          wordWrap: { width: 360 },
        },
      )
      .setOrigin(0.5);

    this.createControlButton(GAME_WIDTH / 2 - 86, GAME_HEIGHT / 2 + 54, 148, 42, 'Ulangi', 0x2b6cb0, () => {
      this.scene.restart();
    });
    this.createControlButton(GAME_WIDTH / 2 + 86, GAME_HEIGHT / 2 + 54, 148, 42, 'Ke Lobby', 0x253252, () => {
      this.scene.start(SceneKey.Lobby);
    });
  }
}
