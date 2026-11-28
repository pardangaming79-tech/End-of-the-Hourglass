import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, SceneKey } from '../core/constants';
import {
  buyDailyShopItem,
  buyRegularShopItem,
  ensureDailyShopState,
  refreshDailyShopManual,
} from '../core/shopSystem';
import { loadGameData } from '../data/loader';
import type { GameDataBundle } from '../data/types';
import { loadSave, saveProgress, type SaveData } from '../save/saveManager';

type ShopTab = 'daily' | 'regular';

export class ShopScene extends Phaser.Scene {
  private saveData!: SaveData;
  private gameData!: GameDataBundle;
  private activeTab: ShopTab = 'daily';

  private contentContainer?: Phaser.GameObjects.Container;
  private toastText?: Phaser.GameObjects.Text;

  constructor() {
    super(SceneKey.Shop);
  }

  create(): void {
    this.gameData = loadGameData();
    const loaded = loadSave();
    const ensured = ensureDailyShopState(loaded, this.gameData);
    this.saveData = ensured.didReset ? saveProgress(ensured.save) : ensured.save;

    this.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x101728)
      .setOrigin(0.5);

    this.rebuildUI();
  }

  private rebuildUI(): void {
    if (this.contentContainer) {
      this.contentContainer.destroy();
    }
    const root = this.add.container(0, 0);
    this.contentContainer = root;

    this.renderTopBar(root);
    this.renderTabs(root);
    if (this.activeTab === 'daily') {
      this.renderDailyShop(root);
    } else {
      this.renderRegularShop(root);
    }
  }

  private renderTopBar(root: Phaser.GameObjects.Container): void {
    const bg = this.add
      .rectangle(GAME_WIDTH / 2, 32, GAME_WIDTH, 64, 0x0b101c, 0.95)
      .setStrokeStyle(1, 0x2b3654);
    root.add(bg);

    const backBtn = this.add
      .rectangle(76, 32, 112, 38, 0x253252)
      .setStrokeStyle(1.5, 0x4b5e8a)
      .setInteractive({ useHandCursor: true });
    const backLbl = this.add
      .text(76, 32, '← Lobby', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '15px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5);
    backBtn.on('pointerdown', () => this.scene.start(SceneKey.Lobby));

    const title = this.add
      .text(164, 32, 'Shop', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '22px',
        fontStyle: 'bold',
        color: '#ffd166',
      })
      .setOrigin(0, 0.5);

    const goldTxt = this.add
      .text(760, 32, `Gold: ${this.saveData.currencies.gold.toLocaleString('id-ID')}`, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '15px',
        fontStyle: 'bold',
        color: '#ffd166',
      })
      .setOrigin(0.5);

    const gemTxt = this.add
      .text(940, 32, `Gem: ${this.saveData.currencies.gem.toLocaleString('id-ID')}`, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '15px',
        fontStyle: 'bold',
        color: '#a78bfa',
      })
      .setOrigin(0.5);

    const ticketTxt = this.add
      .text(
        1120,
        32,
        `Ticket: ${this.saveData.currencies.gachaTicket.toLocaleString('id-ID')}`,
        {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '15px',
          fontStyle: 'bold',
          color: '#38bdf8',
        },
      )
      .setOrigin(0.5);

    root.add([backBtn, backLbl, title, goldTxt, gemTxt, ticketTxt]);
  }

  private renderTabs(root: Phaser.GameObjects.Container): void {
    const tabs: { id: ShopTab; label: string; x: number }[] = [
      { id: 'daily', label: 'Shop Harian', x: 470 },
      { id: 'regular', label: 'Toko Reguler', x: 810 },
    ];

    for (const tab of tabs) {
      const active = this.activeTab === tab.id;
      const btn = this.add
        .rectangle(tab.x, 96, 280, 44, active ? 0x3b5bdb : 0x1a243b)
        .setStrokeStyle(2, active ? 0xffd166 : 0x334155)
        .setInteractive({ useHandCursor: true });
      const lbl = this.add
        .text(tab.x, 96, tab.label, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '16px',
          fontStyle: 'bold',
          color: active ? '#ffffff' : '#cbd5e1',
        })
        .setOrigin(0.5);
      btn.on('pointerdown', () => {
        this.activeTab = tab.id;
        this.rebuildUI();
      });
      root.add([btn, lbl]);
    }
  }

  private renderDailyShop(root: Phaser.GameObjects.Container): void {
    const daily = this.saveData.dailyShop!;
    const cfg = this.gameData.shopConfig;

    root.add(
      this.add
        .text(
          76,
          152,
          `Reset otomatis setiap hari pukul 00:00 (Tanggal aktif: ${daily.lastResetDate})`,
          {
            fontFamily: 'system-ui, sans-serif',
            fontSize: '14px',
            color: '#94a3b8',
          },
        )
        .setOrigin(0, 0.5),
    );

    const canRefresh = daily.manualRefreshCount < cfg.maxManualRefreshPerDay;
    const refreshBtn = this.add
      .rectangle(
        GAME_WIDTH - 204,
        152,
        290,
        40,
        canRefresh ? 0x7c3aed : 0x334155,
      )
      .setStrokeStyle(1.5, canRefresh ? 0xddd6fe : 0x475569)
      .setInteractive({ useHandCursor: true });
    const refreshLbl = this.add
      .text(
        GAME_WIDTH - 204,
        152,
        `Refresh (${daily.manualRefreshCount}/${cfg.maxManualRefreshPerDay}) • ${cfg.manualRefreshGemCost} Gem`,
        {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '13px',
          fontStyle: 'bold',
          color: '#ffffff',
        },
      )
      .setOrigin(0.5);

    refreshBtn.on('pointerdown', () => {
      const res = refreshDailyShopManual(this.saveData, this.gameData);
      if (!res.ok) {
        this.showToast(res.reason);
        return;
      }
      this.saveData = saveProgress(res.save);
      this.showToast(res.message);
      this.rebuildUI();
    });
    root.add([refreshBtn, refreshLbl]);

    const cols = 3;
    const cardW = 356;
    const cardH = 210;
    const gapX = 32;
    const gapY = 28;
    const totalW = cols * cardW + (cols - 1) * gapX;
    const startX = (GAME_WIDTH - totalW) / 2 + cardW / 2;
    const startY = 304;

    daily.items.forEach((item, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const x = startX + col * (cardW + gapX);
      const y = startY + row * (cardH + gapY);

      const isFree = item.currency === 'free';
      const card = this.add
        .rectangle(x, y, cardW, cardH, item.purchased ? 0x131a2c : 0x1a243b)
        .setStrokeStyle(2, item.purchased ? 0x334155 : isFree ? 0x06d6a0 : 0x4b5e8a);

      const title = this.add
        .text(x, y - 56, item.nama, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '18px',
          fontStyle: 'bold',
          color: item.purchased ? '#64748b' : '#ffffff',
        })
        .setOrigin(0.5);

      const amt = this.add
        .text(x, y - 20, `Jumlah: +${item.amount.toLocaleString('id-ID')}`, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '14px',
          color: item.purchased ? '#475569' : '#8ecae6',
        })
        .setOrigin(0.5);

      const priceLabel = isFree
        ? 'GRATIS'
        : `${item.price.toLocaleString('id-ID')} ${item.currency === 'gold' ? 'Gold' : 'Gem'}`;

      const btnColor = item.purchased
        ? 0x1e293b
        : isFree
          ? 0x059669
          : 0x2563eb;
      const buyBtn = this.add
        .rectangle(x, y + 48, 220, 46, btnColor)
        .setStrokeStyle(1.5, item.purchased ? 0x334155 : 0xffd166);
      const buyLbl = this.add
        .text(x, y + 48, item.purchased ? 'Sudah Diklaim' : `${isFree ? 'Klaim' : 'Beli'} • ${priceLabel}`, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '14px',
          fontStyle: 'bold',
          color: item.purchased ? '#64748b' : '#ffffff',
        })
        .setOrigin(0.5);

      if (!item.purchased) {
        buyBtn.setInteractive({ useHandCursor: true });
        buyBtn.on('pointerdown', () => {
          const res = buyDailyShopItem(this.saveData, item.slotIndex, this.gameData);
          if (!res.ok) {
            this.showToast(res.reason);
            return;
          }
          this.saveData = saveProgress(res.save);
          this.showToast(res.message);
          this.rebuildUI();
        });
      }

      root.add([card, title, amt, buyBtn, buyLbl]);
    });
  }

  private renderRegularShop(root: Phaser.GameObjects.Container): void {
    const items = this.gameData.shopConfig.regularItems;
    const cardW = 264;
    const cardH = 260;
    const gap = 28;
    const totalW = items.length * cardW + (items.length - 1) * gap;
    const startX = (GAME_WIDTH - totalW) / 2 + cardW / 2;
    const y = 390;

    items.forEach((item, idx) => {
      const x = startX + idx * (cardW + gap);
      const card = this.add
        .rectangle(x, y, cardW, cardH, 0x1a243b)
        .setStrokeStyle(2, 0x4b5e8a);

      const title = this.add
        .text(x, y - 72, item.nama, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '18px',
          fontStyle: 'bold',
          color: '#ffffff',
          align: 'center',
          wordWrap: { width: cardW - 24 },
        })
        .setOrigin(0.5);

      const amt = this.add
        .text(x, y - 18, `Jumlah: +${item.amount.toLocaleString('id-ID')}`, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '14px',
          color: '#8ecae6',
        })
        .setOrigin(0.5);

      const priceText = `${item.price.toLocaleString('id-ID')} ${item.currency === 'gold' ? 'Gold' : 'Gem'}`;
      const buyBtn = this.add
        .rectangle(x, y + 64, 200, 48, 0x2563eb)
        .setStrokeStyle(1.5, 0xffd166)
        .setInteractive({ useHandCursor: true });
      const buyLbl = this.add
        .text(x, y + 64, `Beli • ${priceText}`, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '14px',
          fontStyle: 'bold',
          color: '#ffffff',
        })
        .setOrigin(0.5);

      buyBtn.on('pointerdown', () => {
        const res = buyRegularShopItem(this.saveData, item.templateId, this.gameData);
        if (!res.ok) {
          this.showToast(res.reason);
          return;
        }
        this.saveData = saveProgress(res.save);
        this.showToast(res.message);
        this.rebuildUI();
      });

      root.add([card, title, amt, buyBtn, buyLbl]);
    });
  }

  private showToast(message: string): void {
    if (this.toastText) {
      this.toastText.destroy();
    }
    const txt = this.add
      .text(GAME_WIDTH / 2, 130, message, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#ffffff',
        backgroundColor: '#0f172aee',
        padding: { x: 14, y: 7 },
      })
      .setOrigin(0.5)
      .setDepth(200);

    this.toastText = txt;
    this.time.delayedCall(2200, () => {
      if (this.toastText === txt) {
        txt.destroy();
        this.toastText = undefined;
      }
    });
  }
}
