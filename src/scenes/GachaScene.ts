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
    const bg = this.add
      .rectangle(GAME_WIDTH / 2, 32, GAME_WIDTH, 64, 0x0b101c, 0.95)
      .setStrokeStyle(1, 0x2b3654);
    root.add(bg);

    const backLobbyBtn = this.add
      .rectangle(76, 32, 112, 38, 0x253252)
      .setStrokeStyle(1.5, 0x4b5e8a)
      .setInteractive({ useHandCursor: true });
    const backLobbyLbl = this.add
      .text(76, 32, '← Lobby', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '15px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5);
    backLobbyBtn.on('pointerdown', () => this.scene.start(SceneKey.Lobby));

    const backCityBtn = this.add
      .rectangle(192, 32, 98, 38, 0x1e2942)
      .setStrokeStyle(1.5, 0x4b5e8a)
      .setInteractive({ useHandCursor: true });
    const backCityLbl = this.add
      .text(192, 32, '← City', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#cbd5e1',
      })
      .setOrigin(0.5);
    backCityBtn.on('pointerdown', () => this.scene.start(SceneKey.City));

    const title = this.add
      .text(262, 32, 'Gacha Summon', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '22px',
        fontStyle: 'bold',
        color: '#ffd166',
      })
      .setOrigin(0, 0.5);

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

    const gemTxt = this.add
      .text(1140, 32, `Gem: ${this.saveData.currencies.gem.toLocaleString('id-ID')}`, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '16px',
        fontStyle: 'bold',
        color: '#a78bfa',
      })
      .setOrigin(0.5);

    root.add([backLobbyBtn, backLobbyLbl, backCityBtn, backCityLbl, title, ticketTxt, gemTxt]);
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

      const btn = this.add
        .rectangle(
          x,
          y,
          tabW,
          46,
          !unlocked ? 0x161d2e : active ? 0x3b5bdb : 0x1a243b,
        )
        .setStrokeStyle(2, active ? 0xffd166 : 0x334155)
        .setInteractive({ useHandCursor: true });

      const labelText = unlocked
        ? pool.nama
        : `🔒 ${pool.nama} (Clear ${pool.requiredClearedStageId})`;

      const lbl = this.add
        .text(x, y, labelText, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '14px',
          fontStyle: 'bold',
          color: !unlocked ? '#64748b' : active ? '#ffffff' : '#cbd5e1',
        })
        .setOrigin(0.5);

      btn.on('pointerdown', () => {
        if (!unlocked) {
          this.showToast(
            `Selesaikan stage ${pool.requiredClearedStageId} untuk membuka ${pool.nama}.`,
          );
          return;
        }
        this.selectedPoolId = pool.id;
        this.rebuildUI();
      });

      root.add([btn, lbl]);
    });
  }

  private renderBannerAndPullButtons(root: Phaser.GameObjects.Container): void {
    const pool = this.gameData.gachaConfig.pools.find(
      (p) => p.id === this.selectedPoolId,
    )!;
    const cfg = this.gameData.gachaConfig;
    const rates = getPoolRates(pool, this.gameData);

    const panelBg = this.add
      .rectangle(GAME_WIDTH / 2, 240, GAME_WIDTH - 80, 198, 0x151e33, 0.95)
      .setStrokeStyle(1.5, 0x2b3654);
    root.add(panelBg);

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
        const eBtn = this.add
          .rectangle(fx + 38, 256, 72, 26, isFocus ? 0x2563eb : 0x1e2942)
          .setStrokeStyle(1, isFocus ? 0xffd166 : 0x475569)
          .setInteractive({ useHandCursor: true });
        const eTxt = this.add
          .text(fx + 38, 256, el.nama, {
            fontFamily: 'system-ui, sans-serif',
            fontSize: '12px',
            fontStyle: 'bold',
            color: '#ffffff',
          })
          .setOrigin(0.5);
        eBtn.on('pointerdown', () => {
          this.focusElement = el.id;
          this.rebuildUI();
        });
        root.add([eBtn, eTxt]);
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
      const btn = this.add
        .rectangle(pb.x, 304, 240, 46, pb.color)
        .setStrokeStyle(2, 0xffd166)
        .setInteractive({ useHandCursor: true });
      const txt = this.add
        .text(pb.x, 304, pb.label, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '14px',
          fontStyle: 'bold',
          color: '#ffffff',
        })
        .setOrigin(0.5);

      btn.on('pointerdown', () => this.executePull(pb.count, pb.currency));
      root.add([btn, txt]);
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
    const panelBg = this.add
      .rectangle(GAME_WIDTH / 2, 524, GAME_WIDTH - 80, 330, 0x11192d, 0.95)
      .setStrokeStyle(1.5, 0x2b3654);
    root.add(panelBg);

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

      const card = this.add
        .rectangle(x, y, cardW, cardH, 0x1a243b)
        .setStrokeStyle(2.5, borderColor);

      const avatar = this.add
        .rectangle(x - 68, y - 10, 44, 44, elColor)
        .setStrokeStyle(1.5, 0xffffff);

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
