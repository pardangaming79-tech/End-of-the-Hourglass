import Phaser from 'phaser';
import {
  calculateAfkPreview,
  claimAfkChest,
  claimQuickBattle,
  formatAfkDuration,
  getQuickBattleRemaining,
  hasUnclaimedAfkRewards,
} from '../core/afkSystem';
import { GAME_HEIGHT, GAME_WIDTH, SceneKey, type SceneKeyType } from '../core/constants';
import {
  calculateTeamPower,
  getRequiredExpForLevel,
} from '../core/powerCalculator';
import { hasUnclaimedDailyShopFreeItem } from '../core/shopSystem';
import { loadGameData } from '../data/loader';
import type { GameDataBundle } from '../data/types';
import {
  exportSaveCode,
  importSaveCode,
  loadSave,
  resetSave,
  saveProgress,
  type SaveData,
} from '../save/saveManager';

interface BottomTabDef {
  label: string;
  sceneKey?: SceneKeyType;
  isHighlighted?: boolean;
  onClick?: () => void;
}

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

    this.add
      .rectangle(188, 54, 344, 78, 0x0b1120, 0.88)
      .setStrokeStyle(2, 0x334155);

    // Player portrait placeholder
    this.add
      .rectangle(58, 54, 54, 54, 0x3b5bdb)
      .setStrokeStyle(2, 0xffd166);
    this.add
      .text(58, 54, 'P', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '24px',
        fontStyle: 'bold',
        color: '#ffffff',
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
    this.add.rectangle(262, 32, barW, 10, 0x1e293b).setOrigin(0.5);
    this.add
      .rectangle(262 - barW / 2, 32, barW, 10, 0x38bdf8)
      .setOrigin(0, 0.5)
      .setScale(expRatio, 1);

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
    const items: { label: string; value: number; color: string }[] = [
      { label: 'Gem', value: this.saveData.currencies.gem, color: '#a78bfa' },
      { label: 'Gold', value: this.saveData.currencies.gold, color: '#ffd166' },
      {
        label: 'Ticket',
        value: this.saveData.currencies.gachaTicket,
        color: '#38bdf8',
      },
    ];

    const pillW = 158;
    const gap = 14;
    const startX = GAME_WIDTH - 24 - pillW / 2 - (items.length - 1) * (pillW + gap);

    items.forEach((item, idx) => {
      const x = startX + idx * (pillW + gap);
      const y = 44;

      this.add
        .rectangle(x, y, pillW, 44, 0x0b1120, 0.88)
        .setStrokeStyle(1.5, 0x334155);

      this.add
        .text(x - pillW / 2 + 12, y, `${item.label}:`, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '14px',
          fontStyle: 'bold',
          color: item.color,
        })
        .setOrigin(0, 0.5);

      this.add
        .text(x + 24, y, item.value.toLocaleString('id-ID'), {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '15px',
          fontStyle: 'bold',
          color: '#f8fafc',
        })
        .setOrigin(1, 0.5);

      const plusBtn = this.add
        .rectangle(x + pillW / 2 - 20, y, 28, 28, 0x2563eb)
        .setStrokeStyle(1, 0x93c5fd)
        .setInteractive({ useHandCursor: true });

      this.add
        .text(x + pillW / 2 - 20, y, '+', {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '17px',
          fontStyle: 'bold',
          color: '#ffffff',
        })
        .setOrigin(0.5);

      plusBtn.on('pointerdown', () => {
        this.showToast(`Top-up / klaim ${item.label} tersedia di Shop & Misi.`);
      });
    });
  }

  private renderLeftSideButtons(): void {
    this.createSideButton(76, 178, 'Event', undefined, true, () => {
      this.showToast('Event Waktu Retak sedang berlangsung!');
    });

    this.createSideButton(
      76,
      272,
      'AFK Chest',
      '+120%',
      hasUnclaimedAfkRewards(this.saveData, this.gameData),
      () => {
        this.openAfkChestModal();
      },
    );
  }

  private renderRightSideButtons(): void {
    const x = GAME_WIDTH - 76;

    this.createSideButton(x, 168, 'Misi', undefined, true, () => {
      this.showToast('Ada misi harian yang siap diklaim!');
    });

    this.createSideButton(
      x,
      260,
      'Toko Harian',
      undefined,
      hasUnclaimedDailyShopFreeItem(this.saveData, this.gameData),
      () => {
        this.scene.start(SceneKey.Shop);
      },
    );

    this.createSideButton(x, 352, 'Tas', undefined, true, () => {
      this.showToast('Tas berisi material upgrade & gear.');
    });
  }

  private createSideButton(
    x: number,
    y: number,
    label: string,
    badgeText: string | undefined,
    hasRedDot: boolean,
    onClick: () => void,
  ): void {
    const w = 112;
    const h = 72;

    const bg = this.add
      .rectangle(x, y, w, h, 0x0f172a, 0.9)
      .setStrokeStyle(2, 0x475569)
      .setInteractive({ useHandCursor: true });

    this.add
      .text(x, badgeText ? y - 10 : y, label, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '15px',
        fontStyle: 'bold',
        color: '#f8fafc',
        align: 'center',
      })
      .setOrigin(0.5);

    if (badgeText) {
      this.add
        .text(x, y + 16, badgeText, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '14px',
          fontStyle: 'bold',
          color: '#ffd166',
        })
        .setOrigin(0.5);
    }

    if (hasRedDot) {
      this.add
        .circle(x + w / 2 - 10, y - h / 2 + 10, 7, 0xef4444)
        .setStrokeStyle(1.5, 0xffffff);
    }

    bg.on('pointerdown', onClick);
  }

  private renderBottomNavBar(): void {
    const barY = GAME_HEIGHT - 54;
    this.add
      .rectangle(GAME_WIDTH / 2, barY, GAME_WIDTH, 92, 0x0b101c, 0.94)
      .setStrokeStyle(1.5, 0x2b3654);

    // GDD: Hero, Campaign, City (highlighted in Lobby), Shop, Pengaturan
    const tabs: BottomTabDef[] = [
      { label: 'Hero', sceneKey: SceneKey.Hero },
      { label: 'Campaign', sceneKey: SceneKey.Campaign },
      { label: 'City', sceneKey: SceneKey.City, isHighlighted: true },
      { label: 'Shop', sceneKey: SceneKey.Shop },
      {
        label: 'Pengaturan',
        onClick: () => this.openSettingsModal(),
      },
    ];

    const btnW = 196;
    const gap = 24;
    const totalW = tabs.length * btnW + (tabs.length - 1) * gap;
    const startX = (GAME_WIDTH - totalW) / 2 + btnW / 2;

    tabs.forEach((tab, idx) => {
      const x = startX + idx * (btnW + gap);
      const isActive = Boolean(tab.isHighlighted);

      const bg = this.add
        .rectangle(x, barY, btnW, 56, isActive ? 0x3b5bdb : 0x1e2942)
        .setStrokeStyle(2, isActive ? 0xffd166 : 0x39486e)
        .setInteractive({ useHandCursor: true });

      this.add
        .text(x, barY, tab.label, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '18px',
          fontStyle: 'bold',
          color: isActive ? '#ffffff' : '#cbd5e1',
        })
        .setOrigin(0.5);

      bg.on('pointerdown', () => {
        if (tab.onClick) {
          tab.onClick();
        } else if (tab.sceneKey) {
          this.scene.start(tab.sceneKey);
        }
      });
    });
  }

  private openAfkChestModal(): void {
    if (this.modalContainer) {
      this.modalContainer.destroy();
    }

    const container = this.add.container(0, 0).setDepth(100);
    this.modalContainer = container;

    const preview = calculateAfkPreview(this.saveData, this.gameData);
    const qbRemaining = getQuickBattleRemaining(this.saveData, this.gameData);
    const maxQb = this.gameData.afkConfig.maxQuickBattlePerDay;

    const backdrop = this.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x050811, 0.76)
      .setInteractive();
    const panel = this.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, 560, 350, 0x162038)
      .setStrokeStyle(2.5, 0xffd166);

    const title = this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT / 2 - 138, 'AFK Chest', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '24px',
        fontStyle: 'bold',
        color: '#ffd166',
      })
      .setOrigin(0.5);

    const rateTxt = this.add
      .text(
        GAME_WIDTH / 2,
        GAME_HEIGHT / 2 - 96,
        `Stage Tertinggi: ${preview.rates.highestStageLabel}  •  Rate: ${preview.rates.goldPerHour} Gold/jam & ${preview.rates.expPerHour} EXP/jam`,
        {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '13px',
          color: '#8ecae6',
          align: 'center',
        },
      )
      .setOrigin(0.5);

    const durTxt = this.add
      .text(
        GAME_WIDTH / 2,
        GAME_HEIGHT / 2 - 52,
        `Durasi Terkumpul: ${formatAfkDuration(preview.clampedSeconds)} / ${this.gameData.afkConfig.maxAccumulationHours}j 00m${preview.isCapped ? ' (MAKS)' : ''}`,
        {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '15px',
          fontStyle: 'bold',
          color: '#ffffff',
        },
      )
      .setOrigin(0.5);

    const rewardTxt = this.add
      .text(
        GAME_WIDTH / 2,
        GAME_HEIGHT / 2 - 10,
        `Hasil: +${preview.goldEarned.toLocaleString('id-ID')} Gold   •   +${preview.expEarned.toLocaleString('id-ID')} EXP Material`,
        {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '17px',
          fontStyle: 'bold',
          color: '#06d6a0',
        },
      )
      .setOrigin(0.5);

    const makeBtn = (
      x: number,
      y: number,
      w: number,
      label: string,
      color: number,
      cb: () => void,
    ) => {
      const b = this.add
        .rectangle(x, y, w, 46, color)
        .setStrokeStyle(1.5, 0x94a3b8)
        .setInteractive({ useHandCursor: true });
      const t = this.add
        .text(x, y, label, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '14px',
          fontStyle: 'bold',
          color: '#ffffff',
        })
        .setOrigin(0.5);
      b.on('pointerdown', cb);
      return [b, t];
    };

    const claimObjs = makeBtn(
      GAME_WIDTH / 2 - 125,
      GAME_HEIGHT / 2 + 64,
      220,
      'Klaim AFK Chest',
      0x059669,
      () => {
        const res = claimAfkChest(this.saveData, this.gameData);
        if (!res.ok) {
          this.showToast(res.reason);
          return;
        }
        this.saveData = saveProgress(res.save);
        container.destroy();
        this.modalContainer = undefined;
        this.scene.restart();
      },
    );

    const qbObjs = makeBtn(
      GAME_WIDTH / 2 + 125,
      GAME_HEIGHT / 2 + 64,
      230,
      `Quick Battle (${this.gameData.afkConfig.quickBattleHours}j) • ${qbRemaining}/${maxQb}`,
      qbRemaining > 0 ? 0x2563eb : 0x334155,
      () => {
        const res = claimQuickBattle(this.saveData, this.gameData);
        if (!res.ok) {
          this.showToast(res.reason);
          return;
        }
        this.saveData = saveProgress(res.save);
        container.destroy();
        this.modalContainer = undefined;
        this.scene.restart();
      },
    );

    const closeObjs = makeBtn(
      GAME_WIDTH / 2,
      GAME_HEIGHT / 2 + 128,
      160,
      'Tutup',
      0x334155,
      () => {
        container.destroy();
        this.modalContainer = undefined;
      },
    );

    container.add([
      backdrop,
      panel,
      title,
      rateTxt,
      durTxt,
      rewardTxt,
      ...claimObjs,
      ...qbObjs,
      ...closeObjs,
    ]);
  }

  private openSettingsModal(): void {
    if (this.modalContainer) {
      this.modalContainer.destroy();
    }

    const container = this.add.container(0, 0).setDepth(100);
    this.modalContainer = container;

    const backdrop = this.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x050811, 0.75)
      .setInteractive();
    const panel = this.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, 520, 290, 0x162038)
      .setStrokeStyle(2, 0x4b5e8a);

    const title = this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT / 2 - 105, 'Pengaturan & Save Code', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '22px',
        fontStyle: 'bold',
        color: '#ffd166',
      })
      .setOrigin(0.5);

    const info = this.add
      .text(
        GAME_WIDTH / 2,
        GAME_HEIGHT / 2 - 58,
        'Cadangkan atau pulihkan progres lewat Save Code.',
        {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '14px',
          color: '#cbd5e1',
        },
      )
      .setOrigin(0.5);

    const makeBtn = (
      x: number,
      y: number,
      w: number,
      label: string,
      color: number,
      cb: () => void,
    ) => {
      const b = this.add
        .rectangle(x, y, w, 44, color)
        .setStrokeStyle(1.5, 0x64748b)
        .setInteractive({ useHandCursor: true });
      const t = this.add
        .text(x, y, label, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '15px',
          fontStyle: 'bold',
          color: '#ffffff',
        })
        .setOrigin(0.5);
      b.on('pointerdown', cb);
      return [b, t];
    };

    const exportObjs = makeBtn(GAME_WIDTH / 2 - 115, GAME_HEIGHT / 2, 200, 'Export Save Code', 0x2563eb, () => {
      const code = exportSaveCode(this.saveData);
      window.prompt('Salin Save Code Anda:', code);
    });

    const importObjs = makeBtn(GAME_WIDTH / 2 + 115, GAME_HEIGHT / 2, 200, 'Import Save Code', 0x0d9488, () => {
      const code = window.prompt('Tempel Save Code Anda:');
      if (!code) return;
      try {
        const imported = importSaveCode(code);
        saveProgress(imported);
        this.scene.restart();
      } catch (err) {
        this.showToast(err instanceof Error ? err.message : 'Save Code tidak valid.');
      }
    });

    const resetObjs = makeBtn(GAME_WIDTH / 2 - 115, GAME_HEIGHT / 2 + 74, 200, 'Reset Save', 0x991b1b, () => {
      resetSave();
      this.scene.restart();
    });

    const closeObjs = makeBtn(GAME_WIDTH / 2 + 115, GAME_HEIGHT / 2 + 74, 200, 'Tutup', 0x334155, () => {
      container.destroy();
      this.modalContainer = undefined;
    });

    container.add([
      backdrop,
      panel,
      title,
      info,
      ...exportObjs,
      ...importObjs,
      ...resetObjs,
      ...closeObjs,
    ]);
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
