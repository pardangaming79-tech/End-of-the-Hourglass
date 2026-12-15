import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, SceneKey } from '../core/constants';
import {
  getPoolHeroes,
  getPoolRates,
  performGachaPull,
  type GachaPullResultItem,
} from '../core/gachaSystem';
import { loadGameData } from '../data/loader';
import type { ElementId, GachaPoolId, GameDataBundle } from '../data/types';
import { loadSave, saveProgress, type SaveData } from '../save/saveManager';
import {
  RARITY_ORDER,
  showGachaRevealOverlay,
} from '../ui/gachaRevealOverlay';
import { createRpgButton, drawRpgPanel } from '../ui/rpgPrimitives';

export class GachaScene extends Phaser.Scene {
  private saveData!: SaveData;
  private gameData!: GameDataBundle;

  private selectedPoolId: GachaPoolId = 'standard';
  private focusElement: ElementId = 'api';
  private lastResults: GachaPullResultItem[] = [];

  private contentContainer?: Phaser.GameObjects.Container;
  private modalContainer?: Phaser.GameObjects.Container;
  private toastText?: Phaser.GameObjects.Text;

  constructor() {
    super(SceneKey.Gacha);
  }

  create(data?: { selectedPoolId?: GachaPoolId }): void {
    this.saveData = loadSave();
    this.gameData = loadGameData();
    this.selectedPoolId = data?.selectedPoolId ?? 'standard';
    this.lastResults = [];
    this.ensureLegendTicketTexture();

    this.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x0b0f1d)
      .setOrigin(0.5);

    this.rebuildUI();
  }

  private ensureLegendTicketTexture(): void {
    if (this.textures.exists('legend-ticket-icon')) {
      return;
    }
    const g = this.add.graphics();
    // Purple ticket body with gold border
    g.fillStyle(0x6d28d9, 1);
    g.fillRoundedRect(2, 6, 28, 20, 4);
    g.fillStyle(0x4c1d95, 1);
    g.fillRoundedRect(2, 16, 28, 10, { tl: 0, tr: 0, bl: 4, br: 4 });
    g.lineStyle(2, 0xffd166, 1);
    g.strokeRoundedRect(2, 6, 28, 20, 4);
    // Side notches
    g.fillStyle(0x151b2c, 1);
    g.fillCircle(2, 16, 3);
    g.fillCircle(30, 16, 3);
    // Gold diamond/star emblem at center
    g.fillStyle(0xfde047, 1);
    g.fillPoints(
      [
        new Phaser.Geom.Point(16, 10),
        new Phaser.Geom.Point(21, 16),
        new Phaser.Geom.Point(16, 22),
        new Phaser.Geom.Point(11, 16),
      ],
      true,
    );
    g.generateTexture('legend-ticket-icon', 32, 32);
    g.destroy();
  }

  private rebuildUI(): void {
    if (this.contentContainer) {
      this.contentContainer.destroy();
    }
    const root = this.add.container(0, 0);
    this.contentContainer = root;

    this.renderTopBar(root);
    this.renderLeftSidebar(root);
    this.renderSummonStage(root);
  }

  private renderTopBar(root: Phaser.GameObjects.Container): void {
    drawRpgPanel(this, GAME_WIDTH / 2, 32, GAME_WIDTH + 4, 64, {
      fill: 0x0d1220,
      fillAlpha: 0.96,
      shadeColor: 0x07090d,
      borderColor: 0x3b486b,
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
      .text(154, 32, 'Summon', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '24px',
        fontStyle: 'bold',
        color: '#f8fafc',
      })
      .setOrigin(0, 0.5);
    root.add(title);

    if (import.meta.env.DEV) {
      createRpgButton(this, 360, 32, 168, 30, 'DEV +10 Tiket Legenda', {
        variant: 'neutral',
        fontSize: '11px',
        radius: 8,
        container: root,
        onClick: () => {
          this.saveData = saveProgress({
            ...this.saveData,
            currencies: {
              ...this.saveData.currencies,
              legendTicket: this.saveData.currencies.legendTicket + 10,
            },
          });
          this.rebuildUI();
        },
      });
    }

    // Top-right Legend Ticket, Ticket & Gem currency pills
    const pills: {
      x: number;
      iconKey: string;
      label: string;
      value: number;
      color: string;
      borderColor: number;
    }[] = [
      {
        x: 770,
        iconKey: 'legend-ticket-icon',
        label: 'Tiket Legenda',
        value: this.saveData.currencies.legendTicket,
        color: '#e9d5ff',
        borderColor: 0x7c3aed,
      },
      {
        x: 960,
        iconKey: 'ticket-icon',
        label: 'Ticket',
        value: this.saveData.currencies.gachaTicket,
        color: '#7dd3fc',
        borderColor: 0x3b5f7a,
      },
      {
        x: 1150,
        iconKey: 'gem-icon',
        label: 'Gem',
        value: this.saveData.currencies.gem,
        color: '#c4b5fd',
        borderColor: 0x5b4b7a,
      },
    ];

    for (const p of pills) {
      drawRpgPanel(this, p.x, 32, 170, 38, {
        fill: 0x151b2c,
        borderColor: p.borderColor,
        borderWidth: 1.5,
        radius: 10,
        shadow: false,
        container: root,
      });
      if (this.textures.exists(p.iconKey)) {
        root.add(this.add.image(p.x - 58, 32, p.iconKey).setDisplaySize(26, 26));
      } else {
        root.add(
          this.add
            .text(p.x - 72, 32, p.label, {
              fontFamily: 'system-ui, sans-serif',
              fontSize: '12px',
              fontStyle: 'bold',
              color: p.color,
            })
            .setOrigin(0, 0.5),
        );
      }
      root.add(
        this.add
          .text(p.x + 68, 32, p.value.toLocaleString('en-US'), {
            fontFamily: 'system-ui, sans-serif',
            fontSize: '15px',
            fontStyle: 'bold',
            color: '#f1f5f9',
          })
          .setOrigin(1, 0.5),
      );
    }
  }

  private renderLeftSidebar(root: Phaser.GameObjects.Container): void {
    const sideX = 132;
    const sideW = 236;
    drawRpgPanel(this, sideX, 390, sideW, 620, {
      fill: 0x101729,
      fillAlpha: 0.94,
      borderColor: 0x2c3b5e,
      borderWidth: 1.5,
      radius: 12,
      container: root,
    });

    const pools = this.gameData.gachaConfig.pools;
    const tabH = 92;
    const gap = 14;
    const startY = 138;

    pools.forEach((pool, idx) => {
      const y = startY + idx * (tabH + gap);
      const active = pool.id === this.selectedPoolId;

      const card = drawRpgPanel(this, sideX, y, sideW - 20, tabH, {
        fill: active ? 0x9a5b1a : 0x18233c,
        shadeColor: active ? 0x5c340b : 0x0c111d,
        borderColor: active ? 0xffd166 : 0x3b4d75,
        borderWidth: active ? 2 : 1.5,
        radius: 12,
        corners: active,
        container: root,
      });

      const titleTxt = this.add
        .text(sideX - 92, y - 16, pool.nama, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '16px',
          fontStyle: 'bold',
          color: active ? '#fffbeb' : '#e2e8f0',
        })
        .setOrigin(0, 0.5);

      const subText =
        pool.pullCurrency === 'legendTicket'
          ? `Tiket Legenda: ${this.saveData.currencies.legendTicket}`
          : `Tickets: ${this.saveData.currencies.gachaTicket}`;

      const subTxt = this.add
        .text(sideX - 92, y + 16, subText, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '12px',
          color: active ? '#fde68a' : '#94a3b8',
        })
        .setOrigin(0, 0.5);

      const hit = this.add
        .rectangle(sideX, y, sideW - 20, tabH, 0x000000, 0)
        .setInteractive({ useHandCursor: true });

      hit.on('pointerdown', () => {
        this.selectedPoolId = pool.id;
        this.rebuildUI();
      });

      root.add([card, titleTxt, subTxt, hit]);
    });
  }

  private renderSummonStage(root: Phaser.GameObjects.Container): void {
    const pool = this.gameData.gachaConfig.pools.find(
      (p) => p.id === this.selectedPoolId,
    )!;
    const cfg = this.gameData.gachaConfig;
    const rates = getPoolRates(pool, this.gameData);

    const cx = 764;
    const stageW = 988;
    const stageH = 620;

    drawRpgPanel(this, cx, 390, stageW, stageH, {
      fill: 0x151129,
      shadeColor: 0x0c0a1a,
      borderColor: 0x4b3f72,
      borderWidth: 2,
      radius: 14,
      corners: true,
      container: root,
    });

    // Atmospheric cosmic/summon glow at center
    const glow = this.add.graphics();
    glow.fillStyle(0x6d28d9, 0.16);
    glow.fillCircle(cx, 355, 220);
    glow.fillStyle(0xa855f7, 0.12);
    glow.fillCircle(cx, 355, 145);
    glow.fillStyle(0x38bdf8, 0.08);
    glow.fillCircle(cx, 355, 95);
    root.add(glow);

    // Top banner header & rates
    root.add(
      this.add
        .text(cx, 114, pool.nama, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '26px',
          fontStyle: 'bold',
          color: '#ffd166',
        })
        .setOrigin(0.5),
    );

    root.add(
      this.add
        .text(cx, 146, pool.description, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '14px',
          color: '#cbd5e1',
        })
        .setOrigin(0.5),
    );

    const rateLine =
      pool.id === 'legend'
        ? cfg.legendPoolRewards.map((r) => `${r.nama} ${r.rate}%`).join('  •  ')
        : `${rates
            .map((r) => `${r.rarity.toUpperCase()} ${r.rate}%`)
            .join('  •  ')}  |  10x Guaranteed Rare+`;
    root.add(
      this.add
        .text(cx, 174, rateLine, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: pool.id === 'legend' ? '11px' : '12px',
          color: '#94a3b8',
        })
        .setOrigin(0.5),
    );

    // Pity badge on right side of banner
    const epicPity = this.saveData.gachaPity?.pullsSinceEpic ?? 0;
    const legendPity = this.saveData.gachaPity?.pullsSinceLegend ?? 0;
    const legendPoolPity =
      this.saveData.gachaPity?.legendPoolPullsSinceLegend ?? 0;
    const showLegendPity = pool.legendPityEnabled ?? true;
    const pityLines =
      pool.id === 'legend'
        ? `Legend Pity: ${legendPoolPity}/${cfg.legendPoolPityPulls}`
        : showLegendPity
          ? `Epic Pity: ${epicPity}/${cfg.epicPityPulls}\nLegend Pity: ${legendPity}/${cfg.legendPityPulls}`
          : `Epic Pity: ${epicPity}/${cfg.epicPityPulls}`;
    drawRpgPanel(this, 1138, 128, 214, 58, {
      fill: 0x1d1836,
      borderColor: 0x6d5ba3,
      borderWidth: 1.5,
      radius: 10,
      shadow: false,
      container: root,
    });
    root.add(
      this.add
        .text(1138, 128, pityLines, {
            fontFamily: 'system-ui, sans-serif',
            fontSize: '12px',
            fontStyle: 'bold',
            color: '#c4b5fd',
            align: 'center',
          },
        )
        .setOrigin(0.5),
    );

    // Element focus selector when Element Focus pool is active
    if (pool.id === 'element') {
      const els = this.gameData.elements.elements;
      const elW = 86;
      const elGap = 10;
      const elStartX = cx - ((els.length * elW + (els.length - 1) * elGap) / 2) + elW / 2;
      els.forEach((el, idx) => {
        const isFocus = el.id === this.focusElement;
        createRpgButton(this, elStartX + idx * (elW + elGap), 214, elW, 30, el.nama, {
          variant: isFocus ? 'gold' : 'neutral',
          fontSize: '12px',
          radius: 8,
          container: root,
          onClick: () => {
            this.focusElement = el.id;
            this.rebuildUI();
          },
        });
      });
    }

    // Center featured emblem
    const emblem = drawRpgPanel(this, cx, 355, 164, 164, {
      fill: 0x221b42,
      borderColor: 0xffd166,
      borderWidth: 2.5,
      radius: 82,
      container: root,
    });
    root.add(emblem);
    root.add(
      this.add
        .text(cx, 344, '★', {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '64px',
          color: '#ffd166',
        })
        .setOrigin(0.5),
    );
    root.add(
      this.add
        .text(cx, 404, '★★★★★', {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '18px',
          color: '#fde047',
        })
        .setOrigin(0.5),
    );

    drawRpgPanel(this, cx, 474, 280, 42, {
      fill: 0x251f47,
      borderColor: 0x8b5cf6,
      borderWidth: 1.5,
      radius: 21,
      shadow: false,
      container: root,
    });
    root.add(
      this.add
        .text(cx, 474, pool.nama, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '17px',
          fontStyle: 'bold',
          color: '#f8fafc',
        })
        .setOrigin(0.5),
    );

    createRpgButton(this, 1138, 186, 160, 34, 'Drop List', {
      variant: 'neutral',
      fontSize: '12px',
      radius: 8,
      container: root,
      onClick: () => this.openDropListModal(),
    });

    if (pool.pullCurrency === 'legendTicket') {
      this.renderLegendTicketSummonButton(root, cx - 146, 616, 1, 'primary');
      this.renderLegendTicketSummonButton(root, cx + 146, 616, 10, 'gold');

      if (this.saveData.currencies.legendTicket < cfg.legendTicketCostPerPull * 10) {
        root.add(
          this.add
            .text(cx, 662, 'Butuh Tiket Legenda. Dapatkan dari Event.', {
              fontFamily: 'system-ui, sans-serif',
              fontSize: '13px',
              fontStyle: 'bold',
              color: '#fca5a5',
            })
            .setOrigin(0.5),
        );
      }
    } else {
      // Two Summon buttons at bottom-center: Gem by default, automatically Ticket when player has enough tickets
      this.renderAutoSummonButton(root, cx - 146, 616, 1, 'primary');
      this.renderAutoSummonButton(root, cx + 146, 616, 10, 'gold');
    }
  }

  private renderLegendTicketSummonButton(
    root: Phaser.GameObjects.Container,
    x: number,
    y: number,
    count: 1 | 10,
    variant: 'primary' | 'gold',
  ): void {
    const cfg = this.gameData.gachaConfig;
    const cost = cfg.legendTicketCostPerPull * count;
    const hasEnough = this.saveData.currencies.legendTicket >= cost;
    const timeLabel = count === 1 ? '1 Time' : '10 Times';

    createRpgButton(this, x, y, 256, 56, '', {
      variant,
      radius: 10,
      disabled: !hasEnough,
      container: root,
      onClick: () => this.executePull(count, 'legendTicket'),
    });

    if (this.textures.exists('legend-ticket-icon')) {
      const icon = this.add.image(x - 74, y, 'legend-ticket-icon').setDisplaySize(30, 30);
      if (!hasEnough) {
        icon.setAlpha(0.45);
      }
      root.add(icon);
    }

    root.add(
      this.add
        .text(
          x - 48,
          y,
          `${cost.toLocaleString('en-US')}   ${timeLabel}`,
          {
            fontFamily: 'system-ui, sans-serif',
            fontSize: '17px',
            fontStyle: 'bold',
            color: hasEnough ? '#ffffff' : '#64748b',
          },
        )
        .setOrigin(0, 0.5),
    );
  }

  private renderAutoSummonButton(
    root: Phaser.GameObjects.Container,
    x: number,
    y: number,
    count: 1 | 10,
    variant: 'primary' | 'gold',
  ): void {
    const cfg = this.gameData.gachaConfig;
    const ticketCost = cfg.ticketCostPerPull * count;
    const gemCost = cfg.gemCostPerPull * count;
    const hasEnoughTickets = this.saveData.currencies.gachaTicket >= ticketCost;

    const currency: 'ticket' | 'gem' = hasEnoughTickets ? 'ticket' : 'gem';
    const cost = hasEnoughTickets ? ticketCost : gemCost;
    const iconKey = hasEnoughTickets ? 'ticket-icon' : 'gem-icon';
    const timeLabel = count === 1 ? '1 Time' : '10 Times';

    createRpgButton(this, x, y, 256, 56, '', {
      variant,
      radius: 10,
      container: root,
      onClick: () => this.executePull(count, currency),
    });

    if (this.textures.exists(iconKey)) {
      root.add(this.add.image(x - 74, y, iconKey).setDisplaySize(30, 30));
    }

    root.add(
      this.add
        .text(
          x - 48,
          y,
          `${cost.toLocaleString('en-US')}   ${timeLabel}`,
          {
            fontFamily: 'system-ui, sans-serif',
            fontSize: '17px',
            fontStyle: 'bold',
            color: '#ffffff',
          },
        )
        .setOrigin(0, 0.5),
    );
  }

  private executePull(count: 1 | 10, currency: 'ticket' | 'gem' | 'legendTicket'): void {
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
    this.lastResults = [...res.results].sort(
      (a, b) => RARITY_ORDER[a.rarity] - RARITY_ORDER[b.rarity],
    );
    this.rebuildUI();
    showGachaRevealOverlay(this, this.lastResults, this.gameData);
  }

  private openDropListModal(): void {
    if (this.modalContainer) {
      this.modalContainer.destroy();
    }

    const container = this.add.container(0, 0).setDepth(140);
    this.modalContainer = container;

    const pool = this.gameData.gachaConfig.pools.find(
      (p) => p.id === this.selectedPoolId,
    )!;
    const rates = getPoolRates(pool, this.gameData);
    const rateMap = new Map(rates.map((r) => [r.rarity, r.rate]));
    const rarityMap = new Map(this.gameData.rarity.rarities.map((r) => [r.id, r]));

    const backdrop = this.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x050811, 0.82)
      .setInteractive();
    const panel = drawRpgPanel(this, GAME_WIDTH / 2, GAME_HEIGHT / 2, 760, 520, {
      fill: 0x131826,
      borderColor: 0xc99a49,
      borderWidth: 2,
      radius: 14,
      corners: true,
    });

    const title = this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT / 2 - 224, `${pool.nama} — Obtainable Rewards`, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '21px',
        fontStyle: 'bold',
        color: '#ffd166',
      })
      .setOrigin(0.5);

    const subtitle = this.add
      .text(
        GAME_WIDTH / 2,
        GAME_HEIGHT / 2 - 196,
        pool.id === 'element'
          ? `Focused Element: ${this.focusElement.toUpperCase()}  •  Duplicate heroes convert to Fragments`
          : 'All heroes below can be summoned  •  Duplicate heroes convert to Fragments',
        {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '12px',
          color: '#94a3b8',
        },
      )
      .setOrigin(0.5);

    container.add([backdrop, panel, title, subtitle]);

    const poolHeroes = getPoolHeroes(pool, this.gameData);

    if (pool.id === 'legend') {
      const rewards = this.gameData.gachaConfig.legendPoolRewards;
      const rowH = 44;
      let rowY = GAME_HEIGHT / 2 - 150;

      for (const reward of rewards) {
        const rDef = rarityMap.get(reward.rarity);
        const rowBox = drawRpgPanel(this, GAME_WIDTH / 2, rowY, 700, rowH, {
          fill: 0x192033,
          borderColor: Phaser.Display.Color.HexStringToColor(
            rDef?.colorHex ?? '#9aa5b1',
          ).color,
          borderWidth: 1.5,
          radius: 10,
          shadow: false,
        });

        const rateTxt = this.add
          .text(GAME_WIDTH / 2 - 330, rowY, `${reward.rate}%`, {
            fontFamily: 'system-ui, sans-serif',
            fontSize: '14px',
            fontStyle: 'bold',
            color: rDef?.colorHex ?? '#cbd5e1',
          })
          .setOrigin(0, 0.5);

        const detailStr =
          reward.kind === 'hero'
            ? `${reward.nama}: ${poolHeroes.map((h) => `${h.nama} (${h.element} • ${h.role})`).join(',   ')}`
            : reward.kind === 'legendFragment'
              ? `${reward.nama}  •  +${reward.amount} Fragmen (${poolHeroes.map((h) => h.nama).join(' / ')})`
              : `${reward.nama}  •  +${reward.amount.toLocaleString('en-US')}`;

        const detailTxt = this.add
          .text(GAME_WIDTH / 2 - 250, rowY, detailStr, {
            fontFamily: 'system-ui, sans-serif',
            fontSize: '13px',
            color: '#e2e8f0',
            wordWrap: { width: 570 },
          })
          .setOrigin(0, 0.5);

        container.add([rowBox, rateTxt, detailTxt]);
        rowY += 52;
      }
    } else {
      const tiers = (['legend', 'epic', 'rare', 'uncommon', 'common'] as const);
      let rowY = GAME_HEIGHT / 2 - 144;

      for (const rId of tiers) {
        const rDef = rarityMap.get(rId);
        const rate = rateMap.get(rId) ?? 0;
        const allTierHeroes = poolHeroes.filter((h) => h.rarity === rId);
        const filteredHeroes =
          pool.id === 'element'
            ? allTierHeroes.filter((h) => h.element === this.focusElement)
            : allTierHeroes;
        const displayHeroes =
          filteredHeroes.length > 0 ? filteredHeroes : allTierHeroes;

        const rowBox = drawRpgPanel(this, GAME_WIDTH / 2, rowY, 700, 62, {
          fill: 0x192033,
          borderColor: Phaser.Display.Color.HexStringToColor(
            rDef?.colorHex ?? '#9aa5b1',
          ).color,
          borderWidth: 1.5,
          radius: 10,
          shadow: false,
        });

        const tierTxt = this.add
          .text(
            GAME_WIDTH / 2 - 330,
            rowY,
            `${(rDef?.nama ?? rId).toUpperCase()}\n${rate}%`,
            {
              fontFamily: 'system-ui, sans-serif',
              fontSize: '13px',
              fontStyle: 'bold',
              color: rDef?.colorHex ?? '#cbd5e1',
            },
          )
          .setOrigin(0, 0.5);

        const heroListStr =
          displayHeroes.length > 0
            ? displayHeroes
                .map((h) => `${h.nama} (${h.element} • ${h.role})`)
                .join(',   ')
            : 'No heroes in this tier';

        const heroesTxt = this.add
          .text(GAME_WIDTH / 2 - 210, rowY, heroListStr, {
            fontFamily: 'system-ui, sans-serif',
            fontSize: '12px',
            color: '#e2e8f0',
            wordWrap: { width: 530 },
          })
          .setOrigin(0, 0.5);

        container.add([rowBox, tierTxt, heroesTxt]);
        rowY += 72;
      }
    }

    createRpgButton(
      this,
      GAME_WIDTH / 2,
      GAME_HEIGHT / 2 + 224,
      150,
      40,
      'Close',
      {
        variant: 'neutral',
        fontSize: '14px',
        container,
        onClick: () => {
          container.destroy();
          this.modalContainer = undefined;
        },
      },
    );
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
