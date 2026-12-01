import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, SceneKey } from '../core/constants';
import {
  getPoolRates,
  isGachaPoolUnlocked,
  performGachaPull,
  type GachaPullResultItem,
} from '../core/gachaSystem';
import { loadGameData } from '../data/loader';
import type { ElementId, GachaPoolId, GameDataBundle } from '../data/types';
import { loadSave, saveProgress, type SaveData } from '../save/saveManager';
import { createRpgButton, drawRpgPanel } from '../ui/rpgPrimitives';

export class GachaScene extends Phaser.Scene {
  private saveData!: SaveData;
  private gameData!: GameDataBundle;

  private selectedPoolId: GachaPoolId = 'standard';
  private focusElement: ElementId = 'api';
  private lastResults: GachaPullResultItem[] = [];

  private contentContainer?: Phaser.GameObjects.Container;
  private toastText?: Phaser.GameObjects.Text;

  constructor() {
    super(SceneKey.Gacha);
  }

  create(): void {
    this.saveData = loadSave();
    this.gameData = loadGameData();
    this.lastResults = [];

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
    this.renderPoolTabs(root);
    this.renderBannerAndPullButtons(root);
    this.renderResultsPanel(root);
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

    createRpgButton(this, 76, 32, 112, 38, '← City', {
      variant: 'neutral',
      fontSize: '15px',
      container: root,
      onClick: () => this.scene.start(SceneKey.Lobby),
    });

    const title = this.add
      .text(164, 32, 'Gacha Summon', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '22px',
        fontStyle: 'bold',
        color: '#ffd166',
      })
      .setOrigin(0, 0.5);

    const ticketItems: Phaser.GameObjects.GameObject[] = [];
    if (this.textures.exists('ticket-icon')) {
      const ticketIcon = this.add.image(905, 32, 'ticket-icon').setDisplaySize(28, 28);
      const ticketTxt = this.add
        .text(925, 32, this.saveData.currencies.gachaTicket.toLocaleString('id-ID'), {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '16px',
          fontStyle: 'bold',
          color: '#38bdf8',
        })
        .setOrigin(0, 0.5);
      ticketItems.push(ticketIcon, ticketTxt);
    } else {
      const ticketTxt = this.add
        .text(
          930,
          32,
          `Ticket: ${this.saveData.currencies.gachaTicket.toLocaleString('id-ID')}`,
          {
            fontFamily: 'system-ui, sans-serif',
            fontSize: '16px',
            fontStyle: 'bold',
            color: '#38bdf8',
          },
        )
        .setOrigin(0.5);
      ticketItems.push(ticketTxt);
    }

    const gemItems: Phaser.GameObjects.GameObject[] = [];
    if (this.textures.exists('gem-icon')) {
      const gemIcon = this.add.image(1115, 32, 'gem-icon').setDisplaySize(28, 28);
      const gemTxt = this.add
        .text(1135, 32, this.saveData.currencies.gem.toLocaleString('id-ID'), {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '16px',
          fontStyle: 'bold',
          color: '#a78bfa',
        })
        .setOrigin(0, 0.5);
      gemItems.push(gemIcon, gemTxt);
    } else {
      const gemTxt = this.add
        .text(1140, 32, `Gem: ${this.saveData.currencies.gem.toLocaleString('id-ID')}`, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '16px',
          fontStyle: 'bold',
          color: '#a78bfa',
        })
        .setOrigin(0.5);
      gemItems.push(gemTxt);
    }

    root.add([title, ...ticketItems, ...gemItems]);
  }

  private renderPoolTabs(root: Phaser.GameObjects.Container): void {
    const pools = this.gameData.gachaConfig.pools;
    const tabW = 360;
    const gap = 24;
    const totalW = pools.length * tabW + (pools.length - 1) * gap;
    const startX = (GAME_WIDTH - totalW) / 2 + tabW / 2;

    pools.forEach((pool, idx) => {
      const x = startX + idx * (tabW + gap);
      const y = 98;
      const unlocked = isGachaPoolUnlocked(pool, this.saveData);
      const active = pool.id === this.selectedPoolId;

      const labelText = unlocked
        ? pool.nama
        : `🔒 ${pool.nama} (Clear ${pool.requiredClearedStageId})`;

      createRpgButton(this, x, y, tabW, 46, labelText, {
        variant: active ? 'gold' : 'neutral',
        disabled: !unlocked,
        fontSize: '14px',
        radius: 10,
        container: root,
        onClick: () => {
          if (!unlocked) {
            this.showToast(
              `Selesaikan stage ${pool.requiredClearedStageId} untuk membuka ${pool.nama}.`,
            );
            return;
          }
          this.selectedPoolId = pool.id;
          this.rebuildUI();
        },
      });
    });
  }

  private renderBannerAndPullButtons(root: Phaser.GameObjects.Container): void {
    const pool = this.gameData.gachaConfig.pools.find(
      (p) => p.id === this.selectedPoolId,
    )!;
    const cfg = this.gameData.gachaConfig;
    const rates = getPoolRates(pool, this.gameData);

    drawRpgPanel(this, GAME_WIDTH / 2, 240, GAME_WIDTH - 80, 198, {
      fill: 0x141822,
      borderColor: 0x454f66,
      radius: 12,
      corners: true,
      container: root,
    });

    root.add(
      this.add
        .text(80, 168, `${pool.nama} — ${pool.description}`, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '17px',
          fontStyle: 'bold',
          color: '#ffd166',
        })
        .setOrigin(0, 0.5),
    );

    const rateLine = rates
      .map((r) => `${r.rarity.toUpperCase()} ${r.rate}%`)
      .join(' • ');
    root.add(
      this.add
        .text(80, 196, `Rate: ${rateLine}   |   10x Jaminan Minimal 1 Rare+`, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '13px',
          color: '#cbd5e1',
        })
        .setOrigin(0, 0.5),
    );

    const epicPity = this.saveData.gachaPity?.pullsSinceEpic ?? 0;
    const legendPity = this.saveData.gachaPity?.pullsSinceLegend ?? 0;
    root.add(
      this.add
        .text(
          80,
          224,
          `Pity: Epic ${epicPity}/${cfg.epicPityPulls}   •   Legend ${legendPity}/${cfg.legendPityPulls}`,
          {
            fontFamily: 'system-ui, sans-serif',
            fontSize: '14px',
            fontStyle: 'bold',
            color: '#8ecae6',
          },
        )
        .setOrigin(0, 0.5),
    );

    if (pool.id === 'element') {
      let fx = 80;
      for (const el of this.gameData.elements.elements) {
        const isFocus = el.id === this.focusElement;
        createRpgButton(this, fx + 38, 256, 72, 26, el.nama, {
          variant: isFocus ? 'gold' : 'neutral',
          fontSize: '12px',
          radius: 6,
          container: root,
          onClick: () => {
            this.focusElement = el.id;
            this.rebuildUI();
          },
        });
        fx += 80;
      }
    }

    const pullButtons: {
      x: number;
      label: string;
      count: 1 | 10;
      currency: 'ticket' | 'gem';
      color: number;
    }[] = [
      {
        x: 220,
        label: `1x Pull (${cfg.ticketCostPerPull} Ticket)`,
        count: 1,
        currency: 'ticket',
        color: 0x0284c7,
      },
      {
        x: 490,
        label: `1x Pull (${cfg.gemCostPerPull} Gem)`,
        count: 1,
        currency: 'gem',
        color: 0x7c3aed,
      },
      {
        x: 780,
        label: `10x Pull (${cfg.ticketCostPerPull * 10} Ticket)`,
        count: 10,
        currency: 'ticket',
        color: 0x059669,
      },
      {
        x: 1060,
        label: `10x Pull (${cfg.gemCostPerPull * 10} Gem)`,
        count: 10,
        currency: 'gem',
        color: 0xb45309,
      },
    ];

    for (const pb of pullButtons) {
      const variant =
        pb.currency === 'gem'
          ? pb.count === 10
            ? 'amber'
            : 'violet'
          : pb.count === 10
            ? 'gold'
            : 'primary';
      createRpgButton(this, pb.x, 304, 240, 46, pb.label, {
        variant,
        fontSize: '14px',
        container: root,
        onClick: () => this.executePull(pb.count, pb.currency),
      });
    }
  }

  private executePull(count: 1 | 10, currency: 'ticket' | 'gem'): void {
    const res = performGachaPull({
      save: this.saveData,
      data: this.gameData,
      poolId: this.selectedPoolId,
      count,
      currency,
      focusElement: this.focusElement,
    });

    if (!res.ok) {
      this.showToast(res.reason);
      return;
    }

    this.saveData = saveProgress(res.save);
    this.lastResults = res.results;
    this.rebuildUI();
  }

  private renderResultsPanel(root: Phaser.GameObjects.Container): void {
    drawRpgPanel(this, GAME_WIDTH / 2, 524, GAME_WIDTH - 80, 330, {
      fill: 0x11151f,
      borderColor: 0x454f66,
      radius: 12,
      corners: true,
      container: root,
    });

    if (this.lastResults.length === 0) {
      root.add(
        this.add
          .text(GAME_WIDTH / 2, 524, 'Tekan tombol Pull di atas untuk memanggil hero!', {
            fontFamily: 'system-ui, sans-serif',
            fontSize: '16px',
            color: '#94a3b8',
          })
          .setOrigin(0.5),
      );
      return;
    }

    const rarityMap = new Map(this.gameData.rarity.rarities.map((r) => [r.id, r]));
    const elementMap = new Map(this.gameData.elements.elements.map((e) => [e.id, e]));

    const cols = 5;
    const cardW = 212;
    const cardH = 128;
    const gapX = 20;
    const gapY = 20;
    const totalW = cols * cardW + (cols - 1) * gapX;
    const startX = (GAME_WIDTH - totalW) / 2 + cardW / 2;
    const startY = this.lastResults.length === 1 ? 524 : 448;

    this.lastResults.forEach((item, idx) => {
      const col = this.lastResults.length === 1 ? 2 : idx % cols;
      const row = Math.floor(idx / cols);
      const x = startX + col * (cardW + gapX);
      const y = startY + row * (cardH + gapY);

      const rarityDef = rarityMap.get(item.rarity);
      const elDef = elementMap.get(item.hero.element);
      const borderColor = Phaser.Display.Color.HexStringToColor(
        rarityDef?.colorHex ?? '#9aa5b1',
      ).color;
      const elColor = Phaser.Display.Color.HexStringToColor(
        elDef?.color ?? '#8899aa',
      ).color;

      const card = drawRpgPanel(this, x, y, cardW, cardH, {
        fill: 0x171c28,
        borderColor,
        borderWidth: 2,
        radius: 10,
      });

      const avatar = drawRpgPanel(this, x - 68, y - 10, 44, 44, {
        fill: elColor,
        shadeColor: 0x000000,
        borderColor: 0xe2e8f0,
        borderWidth: 1.5,
        radius: 8,
        shadow: false,
      });

      const nameTxt = this.add
        .text(x - 36, y - 28, item.hero.nama, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '15px',
          fontStyle: 'bold',
          color: '#ffffff',
        })
        .setOrigin(0, 0.5);

      const rarityTxt = this.add
        .text(x - 36, y - 6, `${rarityDef?.nama ?? item.rarity} • ${item.hero.role}`, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '12px',
          color: rarityDef?.colorHex ?? '#cbd5e1',
        })
        .setOrigin(0, 0.5);

      const statusTxt = this.add
        .text(
          x,
          y + 36,
          item.isDuplicate
            ? `Duplikat → +${item.fragmentsAdded} Fragmen`
            : '★ HERO BARU!',
          {
            fontFamily: 'system-ui, sans-serif',
            fontSize: '12px',
            fontStyle: 'bold',
            color: item.isDuplicate ? '#ffd166' : '#06d6a0',
          },
        )
        .setOrigin(0.5);

      root.add([card, avatar, nameTxt, rarityTxt, statusTxt]);
    });
  }

  private showToast(message: string): void {
    if (this.toastText) {
      this.toastText.destroy();
    }
    const txt = this.add
      .text(GAME_WIDTH / 2, 74, message, {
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
