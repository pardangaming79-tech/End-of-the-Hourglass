import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, SceneKey } from '../core/constants';
import { createBottomNavBar } from '../ui/SceneNav';
import { createRpgButton, drawRpgPanel } from '../ui/rpgPrimitives';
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
    createBottomNavBar(this, 'Shop');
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
    drawRpgPanel(this, GAME_WIDTH / 2, 32, GAME_WIDTH + 4, 64, {
      fill: 0x0e1118,
      fillAlpha: 0.96,
      shadeColor: 0x07090d,
      borderColor: 0x454f66,
      radius: 0,
      shadow: false,
      container: root,
    });

    createRpgButton(this, 76, 32, 112, 38, '← Lobby', {
      variant: 'neutral',
      fontSize: '15px',
      container: root,
      onClick: () => this.scene.start(SceneKey.Lobby),
    });

    const title = this.add
      .text(164, 32, 'Shop', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '22px',
        fontStyle: 'bold',
        color: '#ffd166',
      })
      .setOrigin(0, 0.5);

    const goldItems: Phaser.GameObjects.GameObject[] = [];
    if (this.textures.exists('gold-icon')) {
      const goldIcon = this.add.image(725, 31, 'gold-icon').setDisplaySize(26, 26);
      const goldTxt = this.add
        .text(744, 32, this.saveData.currencies.gold.toLocaleString('id-ID'), {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '15px',
          fontStyle: 'bold',
          color: '#ffd166',
        })
        .setOrigin(0, 0.5);
      goldItems.push(goldIcon, goldTxt);
    } else {
      const goldTxt = this.add
        .text(760, 32, `Gold: ${this.saveData.currencies.gold.toLocaleString('id-ID')}`, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '15px',
          fontStyle: 'bold',
          color: '#ffd166',
        })
        .setOrigin(0.5);
      goldItems.push(goldTxt);
    }

    const gemItems: Phaser.GameObjects.GameObject[] = [];
    if (this.textures.exists('gem-icon')) {
      const gemIcon = this.add.image(915, 32, 'gem-icon').setDisplaySize(28, 28);
      const gemTxt = this.add
        .text(935, 32, this.saveData.currencies.gem.toLocaleString('id-ID'), {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '15px',
          fontStyle: 'bold',
          color: '#a78bfa',
        })
        .setOrigin(0, 0.5);
      gemItems.push(gemIcon, gemTxt);
    } else {
      const gemTxt = this.add
        .text(940, 32, `Gem: ${this.saveData.currencies.gem.toLocaleString('id-ID')}`, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '15px',
          fontStyle: 'bold',
          color: '#a78bfa',
        })
        .setOrigin(0.5);
      gemItems.push(gemTxt);
    }

    const ticketItems: Phaser.GameObjects.GameObject[] = [];
    if (this.textures.exists('ticket-icon')) {
      const ticketIcon = this.add.image(1095, 32, 'ticket-icon').setDisplaySize(28, 28);
      const ticketTxt = this.add
        .text(1115, 32, this.saveData.currencies.gachaTicket.toLocaleString('id-ID'), {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '15px',
          fontStyle: 'bold',
          color: '#38bdf8',
        })
        .setOrigin(0, 0.5);
      ticketItems.push(ticketIcon, ticketTxt);
    } else {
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
      ticketItems.push(ticketTxt);
    }

    root.add([title, ...goldItems, ...gemItems, ...ticketItems]);
  }

  private renderTabs(root: Phaser.GameObjects.Container): void {
    const tabs: { id: ShopTab; label: string; x: number }[] = [
      { id: 'daily', label: 'Shop Harian', x: 470 },
      { id: 'regular', label: 'Toko Reguler', x: 810 },
    ];

    for (const tab of tabs) {
      const active = this.activeTab === tab.id;
      createRpgButton(this, tab.x, 96, 280, 44, tab.label, {
        variant: active ? 'gold' : 'neutral',
        fontSize: '16px',
        radius: 10,
        container: root,
        onClick: () => {
          this.activeTab = tab.id;
          this.rebuildUI();
        },
      });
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
    createRpgButton(
      this,
      GAME_WIDTH - 204,
      152,
      290,
      40,
      `Refresh (${daily.manualRefreshCount}/${cfg.maxManualRefreshPerDay}) • ${cfg.manualRefreshGemCost} Gem`,
      {
        variant: canRefresh ? 'violet' : 'neutral',
        disabled: !canRefresh,
        fontSize: '13px',
        container: root,
        onClick: () => {
          const res = refreshDailyShopManual(this.saveData, this.gameData);
          if (!res.ok) {
            this.showToast(res.reason);
            return;
          }
          this.saveData = saveProgress(res.save);
          this.showToast(res.message);
          this.rebuildUI();
        },
      },
    );

    const cols = 3;
    const cardW = 356;
    const cardH = 198;
    const gapX = 32;
    const gapY = 20;
    const totalW = cols * cardW + (cols - 1) * gapX;
    const startX = (GAME_WIDTH - totalW) / 2 + cardW / 2;
    const startY = 286;

    daily.items.forEach((item, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const x = startX + col * (cardW + gapX);
      const y = startY + row * (cardH + gapY);

      const isFree = item.currency === 'free';
      drawRpgPanel(this, x, y, cardW, cardH, {
        fill: item.purchased ? 0x12151e : 0x171c28,
        borderColor: item.purchased ? 0x2e3547 : isFree ? 0x4aa380 : 0x5c6882,
        borderWidth: 1.5,
        radius: 12,
        corners: !item.purchased,
        container: root,
      });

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
          color: item.purchased ? '#475569' : '#cbd5e1',
        })
        .setOrigin(0.5);

      const priceLabel = isFree
        ? 'GRATIS'
        : `${item.price.toLocaleString('id-ID')} ${item.currency === 'gold' ? 'Gold' : 'Gem'}`;

      createRpgButton(
        this,
        x,
        y + 48,
        220,
        46,
        item.purchased ? 'Sudah Diklaim' : `${isFree ? 'Klaim' : 'Beli'} • ${priceLabel}`,
        {
          variant: item.purchased ? 'neutral' : isFree ? 'success' : 'gold',
          disabled: item.purchased,
          fontSize: '14px',
          container: root,
          onClick: () => {
            const res = buyDailyShopItem(this.saveData, item.slotIndex, this.gameData);
            if (!res.ok) {
              this.showToast(res.reason);
              return;
            }
            this.saveData = saveProgress(res.save);
            this.showToast(res.message);
            this.rebuildUI();
          },
        },
      );

      root.add([title, amt]);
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
      drawRpgPanel(this, x, y, cardW, cardH, {
        fill: 0x171c28,
        borderColor: 0x5c6882,
        borderWidth: 1.5,
        radius: 12,
        corners: true,
        container: root,
      });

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
          color: '#cbd5e1',
        })
        .setOrigin(0.5);

      const priceText = `${item.price.toLocaleString('id-ID')} ${item.currency === 'gold' ? 'Gold' : 'Gem'}`;
      createRpgButton(this, x, y + 64, 200, 48, `Beli • ${priceText}`, {
        variant: 'gold',
        fontSize: '14px',
        container: root,
        onClick: () => {
          const res = buyRegularShopItem(this.saveData, item.templateId, this.gameData);
          if (!res.ok) {
            this.showToast(res.reason);
            return;
          }
          this.saveData = saveProgress(res.save);
          this.showToast(res.message);
          this.rebuildUI();
        },
      });

      root.add([title, amt]);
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
