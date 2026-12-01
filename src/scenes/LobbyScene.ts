import Phaser from 'phaser';
import {
  calculateAfkPreview,
  claimAfkChest,
  formatAfkDuration,
  hasUnclaimedAfkRewards,
} from '../core/afkSystem';
import { GAME_HEIGHT, GAME_WIDTH, SceneKey } from '../core/constants';
import {
  calculateTeamPower,
  getRequiredExpForLevel,
} from '../core/powerCalculator';
import { loadGameData } from '../data/loader';
import type { GameDataBundle } from '../data/types';
import {
  loadSave,
  saveProgress,
  type SaveData,
} from '../save/saveManager';
import { createBottomNavBar } from '../ui/SceneNav';
import { createRpgButton, drawRpgPanel } from '../ui/rpgPrimitives';

export class LobbyScene extends Phaser.Scene {
  private saveData!: SaveData;
  private gameData!: GameDataBundle;
  private modalContainer?: Phaser.GameObjects.Container;
  private toastText?: Phaser.GameObjects.Text;

  constructor() {
    super(SceneKey.Lobby);
  }

  create(): void {
    this.saveData = loadSave();
    this.gameData = loadGameData();
    this.modalContainer = undefined;

    this.renderFantasyCityBackdrop();
    this.renderTopLeftHud();
    this.renderTopRightCurrencies();
    this.renderLeftSideButtons();
    this.renderRightSideButtons();
    this.renderBottomNavBar();
  }

  /**
   * Flat-shaded 2D fantasy town & river backdrop with open center (no character).
   */
  private renderFantasyCityBackdrop(): void {
    if (this.textures.exists('lobby-bg')) {
      const bg = this.add.image(GAME_WIDTH / 2, GAME_HEIGHT / 2, 'lobby-bg');
      const scale = Math.max(
        GAME_WIDTH / bg.frame.width,
        GAME_HEIGHT / bg.frame.height,
      );
      bg.setScale(scale);
      this.renderFountainHotspot();
      this.renderShopHotspot();
      return;
    }

    // Sky gradient bands
    this.add.rectangle(GAME_WIDTH / 2, 180, GAME_WIDTH, 360, 0x1b2b4b);
    this.add.rectangle(GAME_WIDTH / 2, 310, GAME_WIDTH, 180, 0x263f6a);

    // Distant hills
    this.add.triangle(220, 390, 0, 140, 220, 0, 440, 140, 0x1e354d);
    this.add.triangle(640, 380, 0, 160, 300, 0, 600, 160, 0x223d57);
    this.add.triangle(1060, 390, 0, 140, 220, 0, 440, 140, 0x1c3148);

    // Castle silhouette on left-back
    this.add.rectangle(290, 290, 130, 120, 0x2e3f61);
    this.add.rectangle(240, 250, 36, 150, 0x384d75);
    this.add.rectangle(340, 250, 36, 150, 0x384d75);
    this.add.triangle(240, 165, 0, 30, 22, 0, 44, 30, 0x4b638f);
    this.add.triangle(340, 165, 0, 30, 22, 0, 44, 30, 0x4b638f);

    // Village houses on right-back
    this.add.rectangle(940, 325, 84, 64, 0x3a4966);
    this.add.triangle(940, 280, 0, 32, 48, 0, 96, 32, 0x7c4d5b);
    this.add.rectangle(1035, 335, 72, 54, 0x33415c);
    this.add.triangle(1035, 296, 0, 28, 42, 0, 84, 28, 0x8d5b4c);

    // Grassy plains
    this.add.rectangle(GAME_WIDTH / 2, 535, GAME_WIDTH, 370, 0x1f473e);

    // River & stone bridge
    this.add.rectangle(GAME_WIDTH / 2, 465, GAME_WIDTH, 68, 0x1d6a8a);
    this.add.rectangle(GAME_WIDTH / 2, 465, 190, 82, 0x5c677d).setStrokeStyle(2, 0x8d99ae);
    this.add.rectangle(GAME_WIDTH / 2 - 90, 465, 14, 86, 0x4a5568);
    this.add.rectangle(GAME_WIDTH / 2 + 90, 465, 14, 86, 0x4a5568);
  }

  private renderTopLeftHud(): void {
    const teamPower = calculateTeamPower(this.saveData, this.gameData);
    const reqExp = getRequiredExpForLevel(this.saveData.playerLevel);
    const expRatio = Phaser.Math.Clamp(this.saveData.playerExp / reqExp, 0, 1);

    drawRpgPanel(this, 188, 54, 344, 78, {
      borderColor: 0x6b5839,
      radius: 12,
      corners: true,
    });

    // Player portrait frame
    drawRpgPanel(this, 58, 54, 54, 54, {
      fill: 0x243b6b,
      shadeColor: 0x162442,
      borderColor: 0xc99a49,
      borderWidth: 2,
      radius: 10,
      shadow: false,
    });
    this.add
      .text(58, 54, 'P', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '24px',
        fontStyle: 'bold',
        color: '#fef3c7',
      })
      .setOrigin(0.5);

    // Level & EXP progress bar
    this.add
      .text(98, 32, `Lv.${this.saveData.playerLevel}`, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '18px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0, 0.5);

    const barW = 148;
    drawRpgPanel(this, 262, 32, barW, 12, {
      fill: 0x0d1017,
      borderColor: 0x3b4459,
      borderWidth: 1,
      radius: 6,
      shadow: false,
    });
    this.add
      .rectangle(262 - barW / 2 + 2, 32, Math.max(0, barW - 4), 8, 0x38bdf8)
      .setOrigin(0, 0.5)
      .setScale(expRatio, 1);
    this.add
      .text(262, 46, `EXP ${this.saveData.playerExp}/${reqExp}`, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#94a3b8',
      })
      .setOrigin(0.5);

    // Team Power from save system
    this.add
      .text(98, 66, `Power: ${teamPower.toLocaleString('id-ID')}`, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '18px',
        fontStyle: 'bold',
        color: '#ffd166',
      })
      .setOrigin(0, 0.5);
  }

  private renderTopRightCurrencies(): void {
    const items: {
      key: 'gem' | 'gold' | 'ticket';
      label: string;
      value: number;
      color: string;
      borderColor: number;
    }[] = [
      {
        key: 'gem',
        label: 'Gem',
        value: this.saveData.currencies.gem,
        color: '#c4b5fd',
        borderColor: 0x5b4b7a,
      },
      {
        key: 'gold',
        label: 'Gold',
        value: this.saveData.currencies.gold,
        color: '#ffd166',
        borderColor: 0x8a6d3b,
      },
      {
        key: 'ticket',
        label: 'Ticket',
        value: this.saveData.currencies.gachaTicket,
        color: '#7dd3fc',
        borderColor: 0x3b5f7a,
      },
    ];

    const pillW = 160;
    const pillH = 40;
    const gap = 12;
    const startX = GAME_WIDTH - 24 - pillW / 2 - (items.length - 1) * (pillW + gap);

    items.forEach((item, idx) => {
      const x = startX + idx * (pillW + gap);
      const y = 44;
      const left = x - pillW / 2;
      const top = y - pillH / 2;

      const boxGfx = this.add.graphics();
      // Drop shadow
      boxGfx.fillStyle(0x05070c, 0.55);
      boxGfx.fillRoundedRect(left + 1, top + 3, pillW, pillH, 10);
      // Base dark frame
      boxGfx.fillStyle(0x161a24, 0.95);
      boxGfx.fillRoundedRect(left, top, pillW, pillH, 10);
      // Subtle lower-half shading for depth
      boxGfx.fillStyle(0x0d1017, 0.45);
      boxGfx.fillRoundedRect(left + 2, y, pillW - 4, pillH / 2 - 2, {
        tl: 0,
        tr: 0,
        bl: 8,
        br: 8,
      });
      // Subtle top inner highlight
      boxGfx.lineStyle(1, 0xffffff, 0.08);
      boxGfx.strokeRoundedRect(left + 1.5, top + 1.5, pillW - 3, pillH - 3, 9);
      // Outer trim
      boxGfx.lineStyle(1.5, item.borderColor, 0.85);
      boxGfx.strokeRoundedRect(left, top, pillW, pillH, 10);

      if (item.key === 'gold' && this.textures.exists('gold-icon')) {
        this.add
          .image(left + 22, y - 1, 'gold-icon')
          .setDisplaySize(30, 30);
      } else if (item.key === 'ticket' && this.textures.exists('ticket-icon')) {
        this.add
          .image(left + 23, y, 'ticket-icon')
          .setDisplaySize(32, 32);
      } else if (item.key === 'gem' && this.textures.exists('gem-icon')) {
        this.add
          .image(left + 23, y, 'gem-icon')
          .setDisplaySize(32, 32);
      } else {
        this.add
          .text(left + 12, y, `${item.label}:`, {
            fontFamily: 'system-ui, sans-serif',
            fontSize: '13px',
            fontStyle: 'bold',
            color: item.color,
          })
          .setOrigin(0, 0.5);
      }

      this.add
        .text(x + 32, y, item.value.toLocaleString('id-ID'), {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '15px',
          fontStyle: 'bold',
          color: '#f1f5f9',
        })
        .setOrigin(1, 0.5);

      const btnX = x + pillW / 2 - 19;
      const btnSize = 24;
      const btnGfx = this.add.graphics();
      const drawPlusBtn = (hovered: boolean): void => {
        btnGfx.clear();
        btnGfx.fillStyle(hovered ? 0x3b465e : 0x283042, 1);
        btnGfx.fillRoundedRect(btnX - btnSize / 2, y - btnSize / 2, btnSize, btnSize, 6);
        btnGfx.lineStyle(1, hovered ? 0x94a3b8 : 0x52607a, 0.8);
        btnGfx.strokeRoundedRect(btnX - btnSize / 2, y - btnSize / 2, btnSize, btnSize, 6);
      };
      drawPlusBtn(false);

      const plusHit = this.add
        .rectangle(btnX, y, btnSize, btnSize, 0x000000, 0)
        .setInteractive({ useHandCursor: true });

      this.add
        .text(btnX, y - 1, '+', {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '16px',
          fontStyle: 'bold',
          color: '#e2e8f0',
        })
        .setOrigin(0.5);

      plusHit.on('pointerover', () => drawPlusBtn(true));
      plusHit.on('pointerout', () => drawPlusBtn(false));
      plusHit.on('pointerdown', () => {
        this.showToast(`Top-up / claim ${item.label} available in Shop & Quests.`);
      });
    });
  }

  private renderLeftSideButtons(): void {
    this.createSideButton(76, 178, 'Event', 'side-event', true, () => {
      this.showToast('Fractured Time Event is live!');
    });

    const afkPreview = calculateAfkPreview(this.saveData, this.gameData);
    let currentPhase = afkPreview.phase;
    const chestRes = this.createSideButton(
      76,
      292,
      formatAfkDuration(afkPreview.clampedSeconds),
      `chest-phase-${currentPhase}`,
      hasUnclaimedAfkRewards(this.saveData, this.gameData),
      () => {
        this.claimAfkAndShowPopup();
      },
    );

    // Update AFK duration text and chest phase texture live every second
    this.time.addEvent({
      delay: 1000,
      loop: true,
      callback: () => {
        if (!chestRes.labelText.scene) return;
        const livePreview = calculateAfkPreview(this.saveData, this.gameData);
        chestRes.labelText.setText(formatAfkDuration(livePreview.clampedSeconds));
        if (
          livePreview.phase !== currentPhase &&
          chestRes.iconObj instanceof Phaser.GameObjects.Image
        ) {
          currentPhase = livePreview.phase;
          const nextKey = `chest-phase-${currentPhase}`;
          if (this.textures.exists(nextKey)) {
            chestRes.iconObj.setTexture(nextKey);
            const frame = chestRes.iconObj.frame;
            const scale = Math.min(60 / frame.width, 50 / frame.height);
            chestRes.iconObj.setScale(scale);
          }
        }
      },
    });
  }

  private renderRightSideButtons(): void {
    const x = GAME_WIDTH - 76;

    // Dark vertical capsule backdrop for Misi & Tas
    const panelGfx = this.add.graphics();
    panelGfx.fillStyle(0x28323c, 0.88);
    panelGfx.fillRoundedRect(x - 44, 134, 88, 224, 44);
    panelGfx.lineStyle(1.5, 0x64748b, 0.45);
    panelGfx.strokeRoundedRect(x - 44, 134, 88, 224, 44);

    this.createSideButton(x, 184, 'Quests', 'side-misi', true, () => {
      this.showToast('Daily quests are ready to claim!');
    }, false);

    this.createSideButton(x, 298, 'Bag', 'side-tas', true, () => {
      this.showToast('Bag contains upgrade materials & gear.');
    }, false);
  }

  private createSideButton(
    x: number,
    y: number,
    label: string,
    iconKey: string,
    hasRedDot: boolean,
    onClick: () => void,
    withBg = true,
  ): {
    iconObj: Phaser.GameObjects.Image | Phaser.GameObjects.Graphics;
    labelText: Phaser.GameObjects.Text;
  } {
    const gfx = this.add.graphics();
    const drawBtn = (hovered: boolean): void => {
      gfx.clear();
      if (withBg) {
        gfx.fillStyle(hovered ? 0x3b4856 : 0x2c3641, 0.9);
        gfx.fillCircle(x, y - 8, 34);
        gfx.lineStyle(1.5, hovered ? 0x94a3b8 : 0x64748b, 0.55);
        gfx.strokeCircle(x, y - 8, 34);

        gfx.fillStyle(hovered ? 0x3b4856 : 0x2c3641, 0.95);
        gfx.fillRoundedRect(x - 46, y + 14, 92, 26, 13);
        gfx.lineStyle(1, hovered ? 0x94a3b8 : 0x64748b, 0.5);
        gfx.strokeRoundedRect(x - 46, y + 14, 92, 26, 13);
      } else if (hovered) {
        gfx.fillStyle(0xffffff, 0.08);
        gfx.fillCircle(x, y - 8, 34);
      }
    };
    drawBtn(false);

    let iconObj: Phaser.GameObjects.Image | Phaser.GameObjects.Graphics;
    if (this.textures.exists(iconKey)) {
      const img = this.add.image(x, y - 8, iconKey);
      const scale = Math.min(60 / img.frame.width, 50 / img.frame.height);
      img.setScale(scale);
      iconObj = img;
    } else {
      // Placeholder RPG icon until user provides custom images
      const iconGfx = this.add.graphics();
      if (iconKey === 'side-event' || iconKey === 'side-misi') {
        // Scroll icon
        iconGfx.fillStyle(0xf5e6c8, 1);
        iconGfx.fillRoundedRect(x - 14, y - 24, 28, 30, 4);
        iconGfx.fillStyle(0xd4b483, 1);
        iconGfx.fillRoundedRect(x - 17, y - 26, 34, 6, 3);
        iconGfx.fillRoundedRect(x - 17, y + 2, 34, 6, 3);
        iconGfx.lineStyle(2, 0x8a6d3b, 0.8);
        iconGfx.lineBetween(x - 8, y - 15, x + 8, y - 15);
        iconGfx.lineBetween(x - 8, y - 9, x + 6, y - 9);
        iconGfx.lineBetween(x - 8, y - 3, x + 8, y - 3);
      } else if (iconKey === 'side-chest') {
        // Treasure chest icon
        iconGfx.fillStyle(0x9c5a2d, 1);
        iconGfx.fillRoundedRect(x - 20, y - 22, 40, 28, 6);
        iconGfx.fillStyle(0xe5c17b, 1);
        iconGfx.fillRect(x - 20, y - 10, 40, 4);
        iconGfx.fillRect(x - 4, y - 13, 8, 10);
      } else {
        // Backpack / Tas icon
        iconGfx.fillStyle(0xe8dcc4, 1);
        iconGfx.fillRoundedRect(x - 15, y - 22, 30, 30, 8);
        iconGfx.fillStyle(0xcbb793, 1);
        iconGfx.fillRoundedRect(x - 15, y - 22, 30, 13, { tl: 8, tr: 8, bl: 4, br: 4 });
        iconGfx.fillStyle(0x7c5e3c, 1);
        iconGfx.fillRect(x - 3, y - 11, 6, 6);
      }
      iconObj = iconGfx;
    }

    const labelText = this.add
      .text(x, y + 27, label, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#f8fafc',
      })
      .setOrigin(0.5);

    if (hasRedDot) {
      this.add
        .circle(x + 26, y - 32, 10, 0xdc2626)
        .setStrokeStyle(1.5, 0xfef2f2);
      this.add
        .text(x + 26, y - 32, '!', {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '13px',
          fontStyle: 'bold',
          color: '#ffffff',
        })
        .setOrigin(0.5);
    }

    const hit = this.add
      .rectangle(x, y + 2, 92, 86, 0x000000, 0)
      .setInteractive({ useHandCursor: true });
    hit.on('pointerover', () => drawBtn(true));
    hit.on('pointerout', () => drawBtn(false));
    hit.on('pointerdown', onClick);
    return { iconObj, labelText };
  }

  /**
   * Makes the central blue-crystal fountain in the city backdrop clickable,
   * revealing its label on hover and navigating directly to Gacha.
   */
  private renderFountainHotspot(): void {
    const fx = 648;
    const fy = 502;
    const fw = 180;
    const fh = 150;

    const badge = this.add
      .text(fx, fy - 82, 'Gacha Fountain', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#ffd166',
        backgroundColor: '#0f172ae6',
        padding: { x: 12, y: 6 },
      })
      .setOrigin(0.5)
      .setAlpha(0);

    const hit = this.add
      .rectangle(fx, fy, fw, fh, 0x000000, 0)
      .setInteractive({ useHandCursor: true });

    let badgeTween: Phaser.Tweens.Tween | undefined;
    hit.on('pointerover', () => {
      badgeTween?.stop();
      badgeTween = this.tweens.add({
        targets: badge,
        alpha: 1,
        scale: 1.05,
        duration: 150,
        ease: 'Sine.easeOut',
      });
    });
    hit.on('pointerout', () => {
      badgeTween?.stop();
      badgeTween = this.tweens.add({
        targets: badge,
        alpha: 0,
        scale: 1,
        duration: 150,
        ease: 'Sine.easeIn',
      });
    });
    hit.on('pointerdown', () => {
      this.scene.start(SceneKey.Gacha);
    });
  }

  /**
   * Makes the windmill & village shop buildings in the city backdrop clickable,
   * revealing its label on hover and navigating directly to Shop.
   */
  private renderShopHotspot(): void {
    const sx = 412;
    const sy = 296;
    const sw = 220;
    const sh = 155;

    const badge = this.add
      .text(408, 192, 'Shop', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#ffd166',
        backgroundColor: '#0f172ae6',
        padding: { x: 12, y: 6 },
      })
      .setOrigin(0.5)
      .setAlpha(0);

    const hit = this.add
      .rectangle(sx, sy, sw, sh, 0x000000, 0)
      .setInteractive({ useHandCursor: true });

    let badgeTween: Phaser.Tweens.Tween | undefined;
    hit.on('pointerover', () => {
      badgeTween?.stop();
      badgeTween = this.tweens.add({
        targets: badge,
        alpha: 1,
        scale: 1.05,
        duration: 150,
        ease: 'Sine.easeOut',
      });
    });
    hit.on('pointerout', () => {
      badgeTween?.stop();
      badgeTween = this.tweens.add({
        targets: badge,
        alpha: 0,
        scale: 1,
        duration: 150,
        ease: 'Sine.easeIn',
      });
    });
    hit.on('pointerdown', () => {
      this.scene.start(SceneKey.Shop);
    });
  }

  private renderBottomNavBar(): void {
    createBottomNavBar(this, 'City');
  }

  private claimAfkAndShowPopup(): void {
    const res = claimAfkChest(this.saveData, this.gameData);
    if (!res.ok) {
      this.showToast(res.reason);
      return;
    }

    this.saveData = saveProgress(res.save);
    this.openAfkClaimPopup(res.goldEarned, res.gemEarned, res.durationSeconds);
  }

  private openAfkClaimPopup(
    goldEarned: number,
    gemEarned: number,
    durationSeconds: number,
  ): void {
    if (this.modalContainer) {
      this.modalContainer.destroy();
    }

    const container = this.add.container(0, 0).setDepth(100);
    this.modalContainer = container;

    const backdrop = this.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x050811, 0.78)
      .setInteractive();
    const panel = drawRpgPanel(this, GAME_WIDTH / 2, GAME_HEIGHT / 2, 420, 260, {
      fill: 0x161b26,
      borderColor: 0xc99a49,
      borderWidth: 2,
      radius: 14,
      corners: true,
    });

    const title = this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT / 2 - 92, 'AFK Chest Rewards', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '22px',
        fontStyle: 'bold',
        color: '#ffd166',
      })
      .setOrigin(0.5);

    const durTxt = this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT / 2 - 58, `AFK Duration: ${formatAfkDuration(durationSeconds)}`, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '14px',
        color: '#cbd5e1',
      })
      .setOrigin(0.5);

    const rewardItems: Phaser.GameObjects.GameObject[] = [];
    const rowY = GAME_HEIGHT / 2 - 4;

    if (this.textures.exists('gold-icon')) {
      rewardItems.push(this.add.image(GAME_WIDTH / 2 - 110, rowY, 'gold-icon').setDisplaySize(32, 32));
    }
    rewardItems.push(
      this.add
        .text(GAME_WIDTH / 2 - 84, rowY, `+${goldEarned.toLocaleString('id-ID')}`, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '20px',
          fontStyle: 'bold',
          color: '#ffd166',
        })
        .setOrigin(0, 0.5),
    );

    if (this.textures.exists('gem-icon')) {
      rewardItems.push(this.add.image(GAME_WIDTH / 2 + 44, rowY, 'gem-icon').setDisplaySize(32, 32));
    }
    rewardItems.push(
      this.add
        .text(GAME_WIDTH / 2 + 70, rowY, `+${gemEarned.toLocaleString('id-ID')}`, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '20px',
          fontStyle: 'bold',
          color: '#c4b5fd',
        })
        .setOrigin(0, 0.5),
    );

    container.add([backdrop, panel, title, durTxt, ...rewardItems]);

    createRpgButton(
      this,
      GAME_WIDTH / 2,
      GAME_HEIGHT / 2 + 78,
      160,
      44,
      'OK',
      {
        variant: 'success',
        fontSize: '16px',
        container,
        onClick: () => {
          container.destroy();
          this.modalContainer = undefined;
          this.scene.restart();
        },
      },
    );
  }

  private showToast(message: string): void {
    if (this.toastText) {
      this.toastText.destroy();
    }

    const txt = this.add
      .text(GAME_WIDTH / 2, 130, message, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '15px',
        fontStyle: 'bold',
        color: '#ffffff',
        backgroundColor: '#0f172aee',
        padding: { x: 16, y: 8 },
      })
      .setOrigin(0.5)
      .setDepth(200);

    this.toastText = txt;
    this.time.delayedCall(2000, () => {
      if (this.toastText === txt) {
        txt.destroy();
        this.toastText = undefined;
      }
    });
  }
}
