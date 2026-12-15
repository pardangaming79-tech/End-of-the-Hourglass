import Phaser from 'phaser';
import {
  calculateAfkPreview,
  claimAfkChest,
  formatAfkDuration,
  hasUnclaimedAfkRewards,
} from '../core/afkSystem';
import { GAME_HEIGHT, GAME_WIDTH, SceneKey } from '../core/constants';
import { hasClaimableChapterRewards } from '../core/chapterRewards';
import { hasClaimableEventLogin } from '../core/eventLogin';
import { hasClaimableEventMissions } from '../core/eventMissions';
import { hasUnseenActiveEvents } from '../core/eventSystem';
import {
  claimWeeklyBonus,
  claimWeeklyMission,
  formatTimeUntilWeeklyReset,
  getNormalizedWeeklyMissionsState,
  getWeeklyMissionStatuses,
  hasClaimableWeeklyMissions,
} from '../core/weeklyMissions';
import {
  calculateHeroPower,
  calculateTeamPower,
  getRequiredExpForLevel,
} from '../core/powerCalculator';
import {
  claimDailyMilestone,
  claimQuestReward,
  ensureQuestState,
  getCompletedDailyCount,
  hasClaimableQuests,
} from '../core/questSystem';
import { loadGameData } from '../data/loader';
import type { GameDataBundle } from '../data/types';
import {
  loadSave,
  saveProgress,
  type SaveData,
} from '../save/saveManager';
import { RARITY_ORDER } from '../ui/gachaRevealOverlay';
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
    const ensuredQuests = ensureQuestState(this.saveData);
    if (ensuredQuests.didReset) {
      this.saveData = saveProgress(ensuredQuests.save);
    }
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

    // Player portrait frame (shows 1st favorite hero initial & element color if set)
    const favId = this.saveData.favoriteHeroIds?.[0];
    const favDef = favId
      ? this.gameData.heroes.heroes.find((h) => h.id === favId)
      : undefined;
    const favElColor = favDef
      ? Phaser.Display.Color.HexStringToColor(
          this.gameData.elements.elements.find((e) => e.id === favDef.element)?.color ?? '#243b6b',
        ).color
      : 0x243b6b;

    drawRpgPanel(this, 58, 54, 54, 54, {
      fill: favElColor,
      shadeColor: 0x162442,
      borderColor: 0xc99a49,
      borderWidth: 2,
      radius: 10,
      shadow: false,
    });
    if (favDef && this.textures.exists(`hero-${favDef.id}`)) {
      const img = this.add.image(58, 54, `hero-${favDef.id}`);
      img.setScale(48 / img.frame.height);
    } else {
      this.add
        .text(58, 54, favDef ? favDef.nama.charAt(0).toUpperCase() : 'P', {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '24px',
          fontStyle: 'bold',
          color: '#fef3c7',
        })
        .setOrigin(0.5);
    }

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

    // Clickable hit area for Player Profile Modal
    const profileHit = this.add
      .rectangle(188, 54, 344, 78, 0x000000, 0)
      .setInteractive({ useHandCursor: true });
    profileHit.on('pointerdown', () => {
      this.openPlayerProfileModal();
    });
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
    const showEventDot =
      hasUnseenActiveEvents(this.gameData.events.events, this.saveData) ||
      hasClaimableEventMissions(
        this.saveData,
        this.gameData.eventMissions.eventId,
        this.gameData,
      ) ||
      hasClaimableEventLogin(
        this.saveData,
        this.gameData.eventLogin.eventId,
        this.gameData,
      );
    this.createSideButton(76, 178, 'Event', 'side-event', showEventDot, () => {
      this.scene.start(SceneKey.Event);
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

    this.createSideButton(
      x,
      184,
      'Quests',
      'side-misi',
      hasClaimableQuests(this.saveData) ||
        hasClaimableWeeklyMissions(this.saveData, this.gameData) ||
        hasClaimableChapterRewards(this.saveData, this.gameData),
      () => {
        this.openQuestsModal('daily');
      },
      false,
    );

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

  private toggleFavoriteHero(heroId: string): void {
    const current = this.saveData.favoriteHeroIds ?? [];
    const exists = current.includes(heroId);
    let next: string[];

    if (exists) {
      next = current.filter((id) => id !== heroId);
    } else {
      if (current.length >= 4) {
        this.showToast('Max 4 favorite heroes! Remove one first.');
        return;
      }
      next = [...current, heroId];
    }

    this.saveData = saveProgress({
      ...this.saveData,
      favoriteHeroIds: next,
    });
    this.openPlayerProfileModal();
  }

  private openPlayerProfileModal(): void {
    if (this.modalContainer) {
      this.modalContainer.destroy();
    }

    const container = this.add.container(0, 0).setDepth(120);
    this.modalContainer = container;

    const backdrop = this.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x050811, 0.82)
      .setInteractive();
    const panel = drawRpgPanel(this, GAME_WIDTH / 2, GAME_HEIGHT / 2, 820, 560, {
      fill: 0x131826,
      borderColor: 0xc99a49,
      borderWidth: 2,
      radius: 14,
      corners: true,
    });

    const teamPower = calculateTeamPower(this.saveData, this.gameData);
    const totalOwned = this.saveData.heroes.length;
    const totalHeroes = this.gameData.heroes.heroes.length;
    const highestStage = this.saveData.stageProgress.highestClearedStageId ?? 'None';

    const title = this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT / 2 - 246, 'Player Profile', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '24px',
        fontStyle: 'bold',
        color: '#ffd166',
      })
      .setOrigin(0.5);

    const statsLine = this.add
      .text(
        GAME_WIDTH / 2,
        GAME_HEIGHT / 2 - 216,
        `Lv.${this.saveData.playerLevel}   •   Team Power: ${teamPower.toLocaleString('en-US')}   •   Heroes: ${totalOwned}/${totalHeroes}   •   Highest Stage: ${highestStage}`,
        {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '13px',
          color: '#cbd5e1',
        },
      )
      .setOrigin(0.5);

    const favHeader = this.add
      .text(GAME_WIDTH / 2 - 372, GAME_HEIGHT / 2 - 178, 'Favorite Heroes (Click slot to add or remove)', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '15px',
        fontStyle: 'bold',
        color: '#f8fafc',
      })
      .setOrigin(0, 0.5);

    container.add([backdrop, panel, title, statsLine, favHeader]);

    const heroMap = new Map(this.gameData.heroes.heroes.map((h) => [h.id, h]));
    const rarityMap = new Map(this.gameData.rarity.rarities.map((r) => [r.id, r]));
    const elementMap = new Map(this.gameData.elements.elements.map((e) => [e.id, e]));
    const favIds = (this.saveData.favoriteHeroIds ?? []).filter((id) =>
      this.saveData.heroes.some((h) => h.heroId === id),
    );

    // Favorite Heroes Row (4 slots)
    const favCardW = 176;
    const favCardH = 104;
    const favGap = 14;
    const favStartX = GAME_WIDTH / 2 - ((4 * favCardW + 3 * favGap) / 2) + favCardW / 2;
    const favY = GAME_HEIGHT / 2 - 104;

    for (let i = 0; i < 4; i++) {
      const fx = favStartX + i * (favCardW + favGap);
      const heroId = favIds[i];
      const owned = heroId ? this.saveData.heroes.find((h) => h.heroId === heroId) : undefined;
      const def = heroId ? heroMap.get(heroId) : undefined;

      if (owned && def) {
        const rDef = rarityMap.get(def.rarity);
        const eDef = elementMap.get(def.element);
        const borderColor = Phaser.Display.Color.HexStringToColor(
          rDef?.colorHex ?? '#9aa5b1',
        ).color;
        const elColor = Phaser.Display.Color.HexStringToColor(
          eDef?.color ?? '#8899aa',
        ).color;
        const power = calculateHeroPower(owned, this.gameData);

        const card = drawRpgPanel(this, fx, favY, favCardW, favCardH, {
          fill: 0x1b2338,
          borderColor,
          borderWidth: 2,
          radius: 10,
          corners: true,
        });
        const badge = this.textures.exists(`hero-${def.id}`)
          ? this.add.image(fx - 54, favY - 12, `hero-${def.id}`).setDisplaySize(36, 36)
          : drawRpgPanel(this, fx - 54, favY - 12, 36, 36, {
              fill: elColor,
              shadeColor: 0x000000,
              borderColor: 0xfef3c7,
              borderWidth: 1.5,
              radius: 8,
              shadow: false,
            });
        const initial = this.textures.exists(`hero-${def.id}`)
          ? null
          : this.add
              .text(fx - 54, favY - 12, def.nama.charAt(0).toUpperCase(), {
                fontFamily: 'system-ui, sans-serif',
                fontSize: '16px',
                fontStyle: 'bold',
                color: '#ffffff',
              })
              .setOrigin(0.5);
        const nameTxt = this.add
          .text(fx - 28, favY - 24, def.nama, {
            fontFamily: 'system-ui, sans-serif',
            fontSize: '14px',
            fontStyle: 'bold',
            color: '#ffffff',
          })
          .setOrigin(0, 0.5);
        const infoTxt = this.add
          .text(fx - 28, favY - 4, `Lv.${owned.level} • ${rDef?.nama ?? def.rarity}`, {
            fontFamily: 'system-ui, sans-serif',
            fontSize: '11px',
            color: rDef?.colorHex ?? '#cbd5e1',
          })
          .setOrigin(0, 0.5);
        const pwrTxt = this.add
          .text(fx, favY + 30, `Power: ${power.toLocaleString('en-US')}   (Remove)`, {
            fontFamily: 'system-ui, sans-serif',
            fontSize: '11px',
            fontStyle: 'bold',
            color: '#fca5a5',
          })
          .setOrigin(0.5);

        const hit = this.add
          .rectangle(fx, favY, favCardW, favCardH, 0x000000, 0)
          .setInteractive({ useHandCursor: true });
        hit.on('pointerdown', () => this.toggleFavoriteHero(def.id));
        container.add([card, badge, ...(initial ? [initial] : []), nameTxt, infoTxt, pwrTxt, hit]);
      } else {
        const emptyCard = drawRpgPanel(this, fx, favY, favCardW, favCardH, {
          fill: 0x121724,
          borderColor: 0x334155,
          borderWidth: 1.5,
          radius: 10,
          shadow: false,
        });
        const plusTxt = this.add
          .text(fx, favY, '+ Add Favorite', {
            fontFamily: 'system-ui, sans-serif',
            fontSize: '13px',
            fontStyle: 'bold',
            color: '#64748b',
          })
          .setOrigin(0.5);
        const hit = this.add
          .rectangle(fx, favY, favCardW, favCardH, 0x000000, 0)
          .setInteractive({ useHandCursor: true });
        hit.on('pointerdown', () => this.openFavoriteHeroPicker());
        container.add([emptyCard, plusTxt, hit]);
      }
    }

    // Rarest & Best Collection (Top 4 sorted by rarity desc, then power desc)
    const rareHeader = this.add
      .text(GAME_WIDTH / 2 - 372, GAME_HEIGHT / 2 - 22, 'Rarest & Strongest Collection', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '15px',
        fontStyle: 'bold',
        color: '#ffd166',
      })
      .setOrigin(0, 0.5);
    container.add(rareHeader);

    const rankedOwned = this.saveData.heroes
      .map((owned) => {
        const def = heroMap.get(owned.heroId);
        if (!def) return null;
        return {
          owned,
          def,
          rarityRank: RARITY_ORDER[def.rarity],
          power: calculateHeroPower(owned, this.gameData),
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
      .sort((a, b) => {
        if (b.rarityRank !== a.rarityRank) return b.rarityRank - a.rarityRank;
        return b.power - a.power;
      })
      .slice(0, 4);

    const rareY = GAME_HEIGHT / 2 + 74;
    rankedOwned.forEach((entry, idx) => {
      const rx = favStartX + idx * (favCardW + favGap);
      const rDef = rarityMap.get(entry.def.rarity);
      const eDef = elementMap.get(entry.def.element);
      const borderColor = Phaser.Display.Color.HexStringToColor(
        rDef?.colorHex ?? '#9aa5b1',
      ).color;
      const elColor = Phaser.Display.Color.HexStringToColor(
        eDef?.color ?? '#8899aa',
      ).color;
      const isFav = favIds.includes(entry.def.id);

      const card = drawRpgPanel(this, rx, rareY, favCardW, 134, {
        fill: 0x171d2e,
        borderColor,
        borderWidth: 2,
        radius: 10,
        corners: true,
      });
      const badge = this.textures.exists(`hero-${entry.def.id}`)
        ? this.add.image(rx - 54, rareY - 26, `hero-${entry.def.id}`).setDisplaySize(36, 36)
        : drawRpgPanel(this, rx - 54, rareY - 26, 36, 36, {
            fill: elColor,
            shadeColor: 0x000000,
            borderColor: 0xe2e8f0,
            borderWidth: 1.5,
            radius: 8,
            shadow: false,
          });
      const initial = this.textures.exists(`hero-${entry.def.id}`)
        ? null
        : this.add
            .text(rx - 54, rareY - 26, entry.def.nama.charAt(0).toUpperCase(), {
              fontFamily: 'system-ui, sans-serif',
              fontSize: '16px',
              fontStyle: 'bold',
              color: '#ffffff',
            })
            .setOrigin(0.5);
      const nameTxt = this.add
        .text(rx - 28, rareY - 36, entry.def.nama, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '14px',
          fontStyle: 'bold',
          color: '#ffffff',
        })
        .setOrigin(0, 0.5);
      const rarityTxt = this.add
        .text(rx - 28, rareY - 16, `${(rDef?.nama ?? entry.def.rarity).toUpperCase()} • Lv.${entry.owned.level}`, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '11px',
          fontStyle: 'bold',
          color: rDef?.colorHex ?? '#cbd5e1',
        })
        .setOrigin(0, 0.5);
      const pwrTxt = this.add
        .text(rx, rareY + 12, `Power: ${entry.power.toLocaleString('en-US')}`, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '12px',
          fontStyle: 'bold',
          color: '#ffd166',
        })
        .setOrigin(0.5);

      container.add([card, badge, ...(initial ? [initial] : []), nameTxt, rarityTxt, pwrTxt]);

      createRpgButton(
        this,
        rx,
        rareY + 44,
        148,
        28,
        isFav ? '★ Favorited' : '+ Set Favorite',
        {
          variant: isFav ? 'gold' : 'neutral',
          fontSize: '11px',
          radius: 7,
          container,
          onClick: () => this.toggleFavoriteHero(entry.def.id),
        },
      );
    });

    createRpgButton(
      this,
      GAME_WIDTH / 2 - 105,
      GAME_HEIGHT / 2 + 226,
      190,
      42,
      'Choose Favorite',
      {
        variant: 'primary',
        fontSize: '14px',
        container,
        onClick: () => this.openFavoriteHeroPicker(),
      },
    );

    createRpgButton(
      this,
      GAME_WIDTH / 2 + 105,
      GAME_HEIGHT / 2 + 226,
      160,
      42,
      'Close',
      {
        variant: 'neutral',
        fontSize: '14px',
        container,
        onClick: () => {
          container.destroy();
          this.modalContainer = undefined;
          this.scene.restart();
        },
      },
    );
  }

  private openFavoriteHeroPicker(): void {
    if (this.modalContainer) {
      this.modalContainer.destroy();
    }

    const container = this.add.container(0, 0).setDepth(130);
    this.modalContainer = container;

    const backdrop = this.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x050811, 0.85)
      .setInteractive();
    const panel = drawRpgPanel(this, GAME_WIDTH / 2, GAME_HEIGHT / 2, 780, 500, {
      fill: 0x131826,
      borderColor: 0x38bdf8,
      borderWidth: 2,
      radius: 14,
      corners: true,
    });
    const title = this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT / 2 - 216, 'Select Favorite Heroes (Max 4)', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '20px',
        fontStyle: 'bold',
        color: '#7dd3fc',
      })
      .setOrigin(0.5);
    container.add([backdrop, panel, title]);

    const heroMap = new Map(this.gameData.heroes.heroes.map((h) => [h.id, h]));
    const rarityMap = new Map(this.gameData.rarity.rarities.map((r) => [r.id, r]));
    const favIds = this.saveData.favoriteHeroIds ?? [];

    const sortedOwned = this.saveData.heroes
      .map((owned) => {
        const def = heroMap.get(owned.heroId);
        if (!def) return null;
        return {
          owned,
          def,
          rarityRank: RARITY_ORDER[def.rarity],
          power: calculateHeroPower(owned, this.gameData),
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
      .sort((a, b) => {
        if (b.rarityRank !== a.rarityRank) return b.rarityRank - a.rarityRank;
        return b.power - a.power;
      })
      .slice(0, 12);

    const cols = 4;
    const cardW = 172;
    const cardH = 88;
    const gapX = 14;
    const gapY = 14;
    const startX = GAME_WIDTH / 2 - ((cols * cardW + (cols - 1) * gapX) / 2) + cardW / 2;
    const startY = GAME_HEIGHT / 2 - 124;

    sortedOwned.forEach((entry, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const x = startX + col * (cardW + gapX);
      const y = startY + row * (cardH + gapY);
      const isFav = favIds.includes(entry.def.id);
      const rDef = rarityMap.get(entry.def.rarity);

      const card = drawRpgPanel(this, x, y, cardW, cardH, {
        fill: isFav ? 0x262216 : 0x192033,
        borderColor: isFav ? 0xffd166 : Phaser.Display.Color.HexStringToColor(rDef?.colorHex ?? '#64748b').color,
        borderWidth: isFav ? 2.5 : 1.5,
        radius: 10,
        shadow: false,
      });
      const nameTxt = this.add
        .text(x, y - 16, `${isFav ? '★ ' : ''}${entry.def.nama}`, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '13px',
          fontStyle: 'bold',
          color: isFav ? '#ffd166' : '#ffffff',
        })
        .setOrigin(0.5);
      const subTxt = this.add
        .text(x, y + 8, `${(rDef?.nama ?? entry.def.rarity).toUpperCase()} • Lv.${entry.owned.level}`, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '11px',
          color: rDef?.colorHex ?? '#cbd5e1',
        })
        .setOrigin(0.5);
      const hit = this.add
        .rectangle(x, y, cardW, cardH, 0x000000, 0)
        .setInteractive({ useHandCursor: true });
      hit.on('pointerdown', () => {
        const current = this.saveData.favoriteHeroIds ?? [];
        const exists = current.includes(entry.def.id);
        if (!exists && current.length >= 4) {
          this.showToast('Max 4 favorite heroes! Remove one first.');
          return;
        }
        const next = exists
          ? current.filter((id) => id !== entry.def.id)
          : [...current, entry.def.id];
        this.saveData = saveProgress({
          ...this.saveData,
          favoriteHeroIds: next,
        });
        this.openFavoriteHeroPicker();
      });
      container.add([card, nameTxt, subTxt, hit]);
    });

    createRpgButton(
      this,
      GAME_WIDTH / 2,
      GAME_HEIGHT / 2 + 206,
      180,
      42,
      'Back to Profile',
      {
        variant: 'gold',
        fontSize: '14px',
        container,
        onClick: () => this.openPlayerProfileModal(),
      },
    );
  }

  private openQuestsModal(activeTab: 'daily' | 'weekly' = 'daily'): void {
    if (this.modalContainer) {
      this.modalContainer.destroy();
    }

    const ensured = ensureQuestState(this.saveData);
    if (ensured.didReset) {
      this.saveData = saveProgress(ensured.save);
    }
    const qState = ensured.state;

    const container = this.add.container(0, 0).setDepth(120);
    this.modalContainer = container;

    const backdrop = this.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x050811, 0.82)
      .setInteractive();
    const cy = GAME_HEIGHT / 2;
    const panel = drawRpgPanel(this, GAME_WIDTH / 2, cy, 780, 630, {
      fill: 0x131826,
      borderColor: 0xc99a49,
      borderWidth: 2,
      radius: 14,
      corners: true,
    });

    const title = this.add
      .text(GAME_WIDTH / 2, cy - 284, 'Quests', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '24px',
        fontStyle: 'bold',
        color: '#ffd166',
      })
      .setOrigin(0.5);

    container.add([backdrop, panel, title]);

    createRpgButton(
      this,
      GAME_WIDTH / 2 - 120,
      cy - 240,
      210,
      36,
      `Daily Quests (Day ${qState.dailyStreakDay})`,
      {
        variant: activeTab === 'daily' ? 'gold' : 'neutral',
        fontSize: '13px',
        container,
        onClick: () => this.openQuestsModal('daily'),
      },
    );

    createRpgButton(
      this,
      GAME_WIDTH / 2 + 120,
      cy - 240,
      210,
      36,
      'Misi Mingguan',
      {
        variant: activeTab === 'weekly' ? 'gold' : 'neutral',
        fontSize: '13px',
        container,
        onClick: () => this.openQuestsModal('weekly'),
      },
    );

    if (activeTab === 'weekly') {
      this.renderWeeklyMissionsModalContent(container, cy);
      createRpgButton(
        this,
        GAME_WIDTH / 2,
        cy + 274,
        160,
        40,
        'Close',
        {
          variant: 'neutral',
          fontSize: '14px',
          container,
          onClick: () => {
            container.destroy();
            this.modalContainer = undefined;
            this.scene.restart();
          },
        },
      );
      return;
    }

    if (activeTab === 'daily') {
      this.renderDailyMilestoneBar(container, qState, cy - 152);
    }

    const subInfo =
      activeTab === 'daily'
        ? `Complete 2 or all ${qState.dailyItems.length} daily quests for bonus milestone rewards  •  Streak: Day ${qState.dailyStreakDay}`
        : 'Multi-day weekly challenges — cannot be completed in 1 day';
    container.add(
      this.add
        .text(GAME_WIDTH / 2, activeTab === 'daily' ? cy - 110 : cy - 196, subInfo, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '12px',
          color: '#94a3b8',
        })
        .setOrigin(0.5),
    );

    const list = activeTab === 'daily' ? qState.dailyItems : qState.weeklyItems;
    const rowH = 60;
    const rowGap = 8;
    let rowY = activeTab === 'daily' ? cy - 64 : cy - 144;

    list.forEach((q) => {
      const done = q.progress >= q.target;
      const rowBox = drawRpgPanel(this, GAME_WIDTH / 2, rowY, 720, rowH, {
        fill: q.claimed ? 0x111521 : 0x192033,
        borderColor: q.claimed ? 0x2e3547 : done ? 0x34d399 : 0x455370,
        borderWidth: 1.5,
        radius: 10,
        shadow: false,
      });

      const qTitle = this.add
        .text(GAME_WIDTH / 2 - 336, rowY - 15, q.title, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '14px',
          fontStyle: 'bold',
          color: q.claimed ? '#64748b' : '#f8fafc',
        })
        .setOrigin(0, 0.5);

      const rewardsParts = [`+${q.rewardGold.toLocaleString('en-US')} Gold`, `+${q.rewardGem} Gem`];
      if (q.rewardTicket > 0) {
        rewardsParts.push(`+${q.rewardTicket} Ticket`);
      }

      // Mini progress bar inside quest row
      const qBarX = GAME_WIDTH / 2 - 336;
      const qBarY = rowY + 3;
      const qBarW = 210;
      const qBarH = 8;
      const qRatio = Math.min(1, q.target > 0 ? q.progress / q.target : 0);
      const qBarGfx = this.add.graphics();
      qBarGfx.fillStyle(0x0b101b, 0.95);
      qBarGfx.fillRoundedRect(qBarX, qBarY, qBarW, qBarH, 4);
      if (qRatio > 0) {
        qBarGfx.fillStyle(q.claimed ? 0x475569 : done ? 0x34d399 : 0x38bdf8, 1);
        qBarGfx.fillRoundedRect(qBarX, qBarY, Math.max(6, qBarW * qRatio), qBarH, 4);
      }

      const qSub = this.add
        .text(
          qBarX + qBarW + 12,
          rowY + 7,
          `${q.progress}/${q.target}  •  ${rewardsParts.join(' | ')}`,
          {
            fontFamily: 'system-ui, sans-serif',
            fontSize: '11px',
            color: q.claimed ? '#475569' : done ? '#34d399' : '#cbd5e1',
          },
        )
        .setOrigin(0, 0.5);

      container.add([rowBox, qTitle, qBarGfx, qSub]);

      createRpgButton(
        this,
        GAME_WIDTH / 2 + 275,
        rowY,
        124,
        36,
        q.claimed ? 'Claimed' : done ? 'Claim' : 'In Progress',
        {
          variant: q.claimed ? 'neutral' : done ? 'success' : 'neutral',
          disabled: q.claimed || !done,
          fontSize: '13px',
          container,
          onClick: () => {
            const res = claimQuestReward(this.saveData, activeTab, q.id);
            if (!res.ok) {
              this.showToast(res.reason);
              return;
            }
            this.saveData = saveProgress(res.save);
            this.showToast(
              `Claimed +${res.gold.toLocaleString('en-US')} Gold, +${res.gem} Gem${res.ticket > 0 ? `, +${res.ticket} Ticket` : ''}!`,
            );
            this.openQuestsModal(activeTab);
          },
        },
      );

      rowY += rowH + rowGap;
    });

    createRpgButton(
      this,
      GAME_WIDTH / 2,
      cy + 274,
      160,
      40,
      'Close',
      {
        variant: 'neutral',
        fontSize: '14px',
        container,
        onClick: () => {
          container.destroy();
          this.modalContainer = undefined;
          this.scene.restart();
        },
      },
    );
  }

  private renderWeeklyMissionsModalContent(
    container: Phaser.GameObjects.Container,
    cy: number,
  ): void {
    const { missions, bonus } = getWeeklyMissionStatuses(
      this.saveData,
      this.gameData,
    );
    const resetLabel = formatTimeUntilWeeklyReset(this.gameData.weeklyMissions);

    container.add(
      this.add
        .text(
          GAME_WIDTH / 2,
          cy - 196,
          `${resetLabel}  •  Selesaikan 4 misi untuk klaim Bonus Tiket Legenda`,
          {
            fontFamily: 'system-ui, sans-serif',
            fontSize: '12px',
            color: '#7dd3fc',
          },
        )
        .setOrigin(0.5),
    );

    if (import.meta.env.DEV) {
      createRpgButton(
        this,
        GAME_WIDTH / 2 + 250,
        cy + 274,
        210,
        36,
        'DEV selesaikan misi mingguan',
        {
          variant: 'neutral',
          fontSize: '11px',
          container,
          onClick: () => {
            const state = getNormalizedWeeklyMissionsState(
              this.saveData,
              this.gameData.weeklyMissions,
            );
            const nextMissions = { ...state.missions };
            for (const m of this.gameData.weeklyMissions.missions) {
              const prev = nextMissions[m.id] ?? { progress: 0, claimed: false };
              nextMissions[m.id] = { ...prev, progress: m.target };
            }
            this.saveData = saveProgress({
              ...this.saveData,
              weeklyMissions: {
                ...state,
                missions: nextMissions,
              },
            });
            this.openQuestsModal('weekly');
          },
        },
      );
    }

    const formatReward = (r: {
      gold?: number;
      expMaterial?: number;
      gem?: number;
      gachaTicket?: number;
      legendTicket?: number;
    }): string => {
      const parts: string[] = [];
      if (r.legendTicket) parts.push(`+${r.legendTicket} Tiket Legenda`);
      if (r.gachaTicket) parts.push(`+${r.gachaTicket} Tiket Biasa`);
      if (r.gem) parts.push(`+${r.gem} Gem`);
      if (r.gold) parts.push(`+${r.gold.toLocaleString('en-US')} Gold`);
      if (r.expMaterial) parts.push(`+${r.expMaterial} EXP Besar`);
      return parts.join(' | ');
    };

    const rowH = 62;
    const rowGap = 10;
    let rowY = cy - 140;

    missions.forEach((item) => {
      const done = item.progress >= item.mission.target;
      const rowBox = drawRpgPanel(this, GAME_WIDTH / 2, rowY, 720, rowH, {
        fill: item.claimed ? 0x111521 : 0x192033,
        borderColor: item.claimed
          ? 0x2e3547
          : item.claimable
            ? 0xffd166
            : 0x455370,
        borderWidth: item.claimable ? 1.5 : 1,
        radius: 10,
        shadow: false,
      });

      const qTitle = this.add
        .text(GAME_WIDTH / 2 - 336, rowY - 15, item.mission.nama, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '14px',
          fontStyle: 'bold',
          color: item.claimed ? '#64748b' : '#f8fafc',
        })
        .setOrigin(0, 0.5);

      const qBarX = GAME_WIDTH / 2 - 336;
      const qBarY = rowY + 4;
      const qBarW = 210;
      const qBarH = 8;
      const qRatio = Math.min(1, item.progress / item.mission.target);
      const qBarGfx = this.add.graphics();
      qBarGfx.fillStyle(0x0b101b, 0.95);
      qBarGfx.fillRoundedRect(qBarX, qBarY, qBarW, qBarH, 4);
      if (qRatio > 0) {
        qBarGfx.fillStyle(
          item.claimed ? 0x475569 : done ? 0xffd166 : 0x38bdf8,
          1,
        );
        qBarGfx.fillRoundedRect(
          qBarX,
          qBarY,
          Math.max(6, qBarW * qRatio),
          qBarH,
          4,
        );
      }

      const qSub = this.add
        .text(
          qBarX + qBarW + 12,
          rowY + 8,
          `${item.progress}/${item.mission.target}  •  ${formatReward(item.mission.rewards)}`,
          {
            fontFamily: 'system-ui, sans-serif',
            fontSize: '11px',
            color: item.claimed ? '#475569' : done ? '#ffd166' : '#cbd5e1',
          },
        )
        .setOrigin(0, 0.5);

      container.add([rowBox, qTitle, qBarGfx, qSub]);

      createRpgButton(
        this,
        GAME_WIDTH / 2 + 275,
        rowY,
        124,
        36,
        item.claimed ? 'Diklaim' : item.claimable ? 'Klaim' : 'Belum Selesai',
        {
          variant: item.claimable ? 'gold' : 'neutral',
          disabled: !item.claimable,
          fontSize: '12px',
          container,
          onClick: () => {
            const res = claimWeeklyMission(
              this.saveData,
              item.mission.id,
              this.gameData,
            );
            if (!res.ok) {
              this.showToast(res.reason);
              return;
            }
            this.saveData = saveProgress(res.save);
            this.showToast(`Hadiah "${item.mission.nama}" diklaim!`);
            this.openQuestsModal('weekly');
          },
        },
      );

      rowY += rowH + rowGap;
    });

    // 5th row: Completion Bonus
    const completedCount = missions.filter(
      (m) => m.progress >= m.mission.target,
    ).length;
    const bonusBox = drawRpgPanel(this, GAME_WIDTH / 2, rowY + 6, 720, 68, {
      fill: bonus.claimed ? 0x111521 : bonus.claimable ? 0x26203d : 0x1a1c2e,
      borderColor: bonus.claimable
        ? 0xffd166
        : bonus.claimed
          ? 0x2e3547
          : 0xc99a49,
      borderWidth: bonus.claimable ? 2 : 1.5,
      radius: 10,
      corners: true,
      shadow: false,
    });
    const bonusTitle = this.add
      .text(GAME_WIDTH / 2 - 336, rowY - 10, bonus.nama, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '15px',
        fontStyle: 'bold',
        color: bonus.claimed ? '#64748b' : '#ffd166',
      })
      .setOrigin(0, 0.5);
    const bonusSub = this.add
      .text(
        GAME_WIDTH / 2 - 336,
        rowY + 14,
        `${completedCount}/${missions.length} misi selesai  •  ${formatReward(bonus.rewards)}`,
        {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '12px',
          fontStyle: 'bold',
          color: bonus.claimed ? '#475569' : '#e9d5ff',
        },
      )
      .setOrigin(0, 0.5);

    container.add([bonusBox, bonusTitle, bonusSub]);

    createRpgButton(
      this,
      GAME_WIDTH / 2 + 275,
      rowY + 6,
      124,
      38,
      bonus.claimed ? 'Diklaim' : bonus.claimable ? 'Klaim Bonus' : 'Terkunci',
      {
        variant: bonus.claimable ? 'gold' : 'neutral',
        disabled: !bonus.claimable,
        fontSize: '12px',
        container,
        onClick: () => {
          const res = claimWeeklyBonus(this.saveData, this.gameData);
          if (!res.ok) {
            this.showToast(res.reason);
            return;
          }
          this.saveData = saveProgress(res.save);
          this.showToast('Bonus Misi Mingguan berhasil diklaim!');
          this.openQuestsModal('weekly');
        },
      },
    );
  }

  private renderDailyMilestoneBar(
    container: Phaser.GameObjects.Container,
    qState: NonNullable<SaveData['quests']>,
    barY: number,
  ): void {
    const milestones = qState.dailyMilestones ?? [];
    const totalDaily = Math.max(1, qState.dailyItems.length);
    const completedCount = getCompletedDailyCount(qState);
    const ratio = Math.min(1, completedCount / totalDaily);

    const barLeft = GAME_WIDTH / 2 - 270;
    const barW = 570;
    const barH = 14;

    // Left diamond badge showing completed daily quest count
    const badgeX = barLeft - 42;
    const badgeGfx = this.add.graphics();
    badgeGfx.fillStyle(0x1e293b, 1);
    badgeGfx.lineStyle(2, 0xc99a49, 1);
    badgeGfx.beginPath();
    badgeGfx.moveTo(badgeX, barY - 22);
    badgeGfx.lineTo(badgeX + 22, barY);
    badgeGfx.lineTo(badgeX, barY + 22);
    badgeGfx.lineTo(badgeX - 22, barY);
    badgeGfx.closePath();
    badgeGfx.fillPath();
    badgeGfx.strokePath();

    const badgeIcon = this.add
      .text(badgeX, barY - 1, '★', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '16px',
        color: completedCount >= totalDaily ? '#ffd166' : '#38bdf8',
      })
      .setOrigin(0.5);

    const badgeCount = this.add
      .text(badgeX, barY + 29, `${completedCount}/${totalDaily}`, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#f8fafc',
      })
      .setOrigin(0.5);

    // Horizontal milestone progress track
    const barGfx = this.add.graphics();
    barGfx.fillStyle(0x0b101b, 0.95);
    barGfx.fillRoundedRect(barLeft, barY - barH / 2, barW, barH, 6);
    barGfx.lineStyle(1.5, 0x3b4863, 0.9);
    barGfx.strokeRoundedRect(barLeft, barY - barH / 2, barW, barH, 6);

    if (ratio > 0) {
      const fillW = Math.max(10, barW * ratio);
      barGfx.fillStyle(0xd97706, 1);
      barGfx.fillRoundedRect(barLeft + 1, barY - barH / 2 + 1, fillW - 2, barH - 2, 5);
      barGfx.fillStyle(0xfbbf24, 0.85);
      barGfx.fillRoundedRect(barLeft + 2, barY - barH / 2 + 2, Math.max(4, fillW - 4), 4, 3);
    }

    container.add([badgeGfx, badgeIcon, badgeCount, barGfx]);

    milestones.forEach((m) => {
      const nodeX = barLeft + (m.requiredCount / totalDaily) * barW;
      const unlocked = completedCount >= m.requiredCount;
      const claimable = unlocked && !m.claimed;

      // Tick mark on bar
      const tickGfx = this.add.graphics();
      tickGfx.lineStyle(2, unlocked ? 0xfef3c7 : 0x64748b, 0.9);
      tickGfx.lineBetween(nodeX, barY - barH / 2, nodeX, barY + barH / 2);
      container.add(tickGfx);

      // Threshold label below bar
      const thresholdText = this.add
        .text(nodeX, barY + 19, m.label, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '11px',
          fontStyle: claimable ? 'bold' : 'normal',
          color: m.claimed ? '#64748b' : claimable ? '#34d399' : '#cbd5e1',
        })
        .setOrigin(0.5);
      container.add(thresholdText);

      // Reward box above bar
      const boxW = 94;
      const boxH = 44;
      const boxY = barY - 37;
      const boxGfx = this.add.graphics();
      const fill = m.claimed ? 0x131a29 : claimable ? 0x1b4332 : 0x1a2236;
      const border = m.claimed ? 0x334155 : claimable ? 0x34d399 : 0x4b5c7d;
      boxGfx.fillStyle(fill, 0.96);
      boxGfx.fillRoundedRect(nodeX - boxW / 2, boxY - boxH / 2, boxW, boxH, 7);
      boxGfx.lineStyle(claimable ? 2 : 1.5, border, 1);
      boxGfx.strokeRoundedRect(nodeX - boxW / 2, boxY - boxH / 2, boxW, boxH, 7);

      // Downward pointer arrow to bar
      boxGfx.fillStyle(border, 1);
      boxGfx.fillTriangle(
        nodeX - 5,
        boxY + boxH / 2,
        nodeX + 5,
        boxY + boxH / 2,
        nodeX,
        barY - barH / 2 - 2,
      );

      const rewardLine = this.add
        .text(nodeX, boxY - 7, `💎 ${m.rewardGem}  +${m.rewardTicket} Tkt`, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '11px',
          fontStyle: 'bold',
          color: m.claimed ? '#64748b' : '#fef3c7',
        })
        .setOrigin(0.5);

      const statusLine = this.add
        .text(
          nodeX,
          boxY + 10,
          m.claimed ? '✓ Claimed' : claimable ? 'Tap to Claim!' : `+${m.rewardGold.toLocaleString('en-US')} G`,
          {
            fontFamily: 'system-ui, sans-serif',
            fontSize: '10px',
            fontStyle: claimable ? 'bold' : 'normal',
            color: m.claimed ? '#38bdf8' : claimable ? '#34d399' : '#94a3b8',
          },
        )
        .setOrigin(0.5);

      const hitZone = this.add
        .rectangle(nodeX, boxY, boxW, boxH, 0x000000, 0)
        .setInteractive({ useHandCursor: true });

      hitZone.on('pointerdown', () => {
        if (m.claimed) {
          this.showToast(`${m.label} milestone already claimed.`);
          return;
        }
        if (!claimable) {
          this.showToast(
            `${m.label} Reward: +${m.rewardGold.toLocaleString('en-US')} Gold, +${m.rewardGem} Gem, +${m.rewardTicket} Ticket (${completedCount}/${m.requiredCount})`,
          );
          return;
        }
        const res = claimDailyMilestone(this.saveData, m.id);
        if (!res.ok) {
          this.showToast(res.reason);
          return;
        }
        this.saveData = saveProgress(res.save);
        this.showToast(
          `Milestone Claimed! +${res.gold.toLocaleString('en-US')} Gold, +${res.gem} Gem, +${res.ticket} Ticket!`,
        );
        this.openQuestsModal('daily');
      });

      container.add([boxGfx, rewardLine, statusLine, hitZone]);
    });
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
