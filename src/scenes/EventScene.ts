import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, SceneKey } from '../core/constants';
import {
  formatEventCountdown,
  getEventNow,
  getEventStatus,
  markActiveEventsAsSeen,
  resetEventDevTime,
  shiftEventDevDays,
  sortEventsForSidebar,
} from '../core/eventSystem';
import {
  generateTowerFloor,
  getEventTokenBalance,
  getEventTowerProgress,
  getNextMilestoneFloor,
  getNextPlayableTowerFloor,
  isTowerFloorUnlocked,
} from '../core/eventTower';
import { calculateTeamPower } from '../core/powerCalculator';
import { loadGameData } from '../data/loader';
import type {
  ElementId,
  EventTabId,
  GameDataBundle,
  GameEventDef,
} from '../data/types';
import { loadSave, saveProgress, type SaveData } from '../save/saveManager';
import { createRpgButton, drawRpgPanel } from '../ui/rpgPrimitives';

const TAB_LABELS: Record<EventTabId, string> = {
  stage: 'Menara',
  toko: 'Toko',
  misi: 'Misi',
  login: 'Login',
};

export interface EventSceneInitData {
  initialTab?: EventTabId;
}

export class EventScene extends Phaser.Scene {
  private saveData!: SaveData;
  private gameData!: GameDataBundle;

  private selectedEventId!: string;
  private selectedTab: EventTabId = 'stage';
  private selectedTowerFloor = 1;
  private requestedInitialTab?: EventTabId;

  private contentContainer?: Phaser.GameObjects.Container;
  private countdownText?: Phaser.GameObjects.Text;
  private countdownTimer?: Phaser.Time.TimerEvent;
  private lastKnownStatus?: string;

  constructor() {
    super(SceneKey.Event);
  }

  init(data?: EventSceneInitData): void {
    this.requestedInitialTab = data?.initialTab;
  }

  create(): void {
    this.saveData = loadSave();
    this.gameData = loadGameData();
    this.ensureEclipseTokenTexture();

    const now = getEventNow();
    const sorted = sortEventsForSidebar(this.gameData.events.events, now);
    this.selectedEventId = sorted[0]?.id ?? '';
    this.selectedTab =
      this.requestedInitialTab ?? sorted[0]?.tabs[0] ?? 'stage';
    this.selectedTowerFloor = getNextPlayableTowerFloor(
      this.saveData,
      this.selectedEventId,
      this.gameData.eventTower.totalFloors,
    );

    const markedSave = markActiveEventsAsSeen(
      this.gameData.events.events,
      this.saveData,
      now,
    );
    if (markedSave !== this.saveData) {
      this.saveData = saveProgress(markedSave);
    }

    this.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x0b0f1d)
      .setOrigin(0.5);

    this.rebuildUI();

    this.countdownTimer?.remove();
    this.countdownTimer = this.time.addEvent({
      delay: 1000,
      loop: true,
      callback: () => this.updateCountdownTick(),
    });
  }

  private ensureEclipseTokenTexture(): void {
    if (this.textures.exists('eclipse-token-icon')) {
      return;
    }
    const g = this.add.graphics();
    g.fillStyle(0x311b52, 1);
    g.fillCircle(16, 16, 13);
    g.lineStyle(2, 0xffd166, 1);
    g.strokeCircle(16, 16, 13);
    // Crescent eclipse motif
    g.fillStyle(0xffd166, 1);
    g.fillCircle(14, 16, 7);
    g.fillStyle(0x1e1136, 1);
    g.fillCircle(18, 15, 6);
    g.generateTexture('eclipse-token-icon', 32, 32);
    g.destroy();
  }

  private getSelectedEvent(): GameEventDef | undefined {
    return this.gameData.events.events.find((e) => e.id === this.selectedEventId);
  }

  private updateCountdownTick(): void {
    const ev = this.getSelectedEvent();
    if (!ev || !this.countdownText) return;
    const now = getEventNow();
    const status = getEventStatus(ev, now);
    if (status !== this.lastKnownStatus) {
      this.rebuildUI();
      return;
    }
    this.countdownText.setText(formatEventCountdown(ev, now));
  }

  private rebuildUI(): void {
    if (this.contentContainer) {
      this.contentContainer.destroy();
    }
    const root = this.add.container(0, 0);
    this.contentContainer = root;
    this.countdownText = undefined;

    this.renderTopBar(root);
    this.renderLeftSidebar(root);
    this.renderMainArea(root);
  }

  private renderTopBar(root: Phaser.GameObjects.Container): void {
    drawRpgPanel(this, GAME_WIDTH / 2, 32, GAME_WIDTH + 4, 64, {
      fill: 0x0d1220,
      fillAlpha: 0.96,
      shadeColor: 0x07090d,
      borderColor: 0x4d5870,
      borderWidth: 1,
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

    root.add(
      this.add
        .text(146, 32, 'Event', {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '22px',
          fontStyle: 'bold',
          color: '#ffd166',
        })
        .setOrigin(0, 0.5),
    );

    if (import.meta.env.DEV) {
      createRpgButton(this, 260, 32, 84, 28, 'DEV +1h', {
        variant: 'neutral',
        fontSize: '10px',
        radius: 6,
        container: root,
        onClick: () => {
          shiftEventDevDays(1);
          const now = getEventNow();
          const updated = markActiveEventsAsSeen(
            this.gameData.events.events,
            this.saveData,
            now,
          );
          if (updated !== this.saveData) {
            this.saveData = saveProgress(updated);
          }
          this.rebuildUI();
        },
      });
      createRpgButton(this, 354, 32, 92, 28, 'DEV reset', {
        variant: 'neutral',
        fontSize: '10px',
        radius: 6,
        container: root,
        onClick: () => {
          resetEventDevTime();
          this.rebuildUI();
        },
      });
    }

    const tokenBalance = getEventTokenBalance(
      this.saveData,
      this.selectedEventId,
    );

    const pills: {
      x: number;
      w: number;
      label: string;
      iconKey?: string;
      value: number;
      color: string;
      borderColor: number;
    }[] = [
      {
        x: 500,
        w: 132,
        label: 'Gold',
        value: this.saveData.currencies.gold,
        color: '#ffd166',
        borderColor: 0x6b5b2a,
      },
      {
        x: 640,
        w: 132,
        label: 'Gem',
        value: this.saveData.currencies.gem,
        color: '#c4b5fd',
        borderColor: 0x5b4b7a,
      },
      {
        x: 780,
        w: 132,
        label: 'Tiket',
        value: this.saveData.currencies.gachaTicket,
        color: '#7dd3fc',
        borderColor: 0x3b5f7a,
      },
      {
        x: 944,
        w: 178,
        label: 'Tiket Legenda',
        value: this.saveData.currencies.legendTicket,
        color: '#e9d5ff',
        borderColor: 0x7c3aed,
      },
      {
        x: 1138,
        w: 192,
        label: 'Token Gerhana',
        iconKey: 'eclipse-token-icon',
        value: tokenBalance,
        color: '#fde68a',
        borderColor: 0xc99a49,
      },
    ];

    for (const p of pills) {
      drawRpgPanel(this, p.x, 32, p.w, 38, {
        fill: 0x151b2c,
        borderColor: p.borderColor,
        borderWidth: 1,
        radius: 10,
        shadow: false,
        container: root,
      });
      if (p.iconKey && this.textures.exists(p.iconKey)) {
        root.add(
          this.add
            .image(p.x - p.w / 2 + 18, 32, p.iconKey)
            .setDisplaySize(22, 22),
        );
        root.add(
          this.add
            .text(p.x - p.w / 2 + 34, 32, 'Token', {
              fontFamily: 'system-ui, sans-serif',
              fontSize: '11px',
              fontStyle: 'bold',
              color: p.color,
            })
            .setOrigin(0, 0.5),
        );
      } else {
        root.add(
          this.add
            .text(p.x - p.w / 2 + 10, 32, p.label, {
              fontFamily: 'system-ui, sans-serif',
              fontSize: '11px',
              fontStyle: 'bold',
              color: p.color,
            })
            .setOrigin(0, 0.5),
        );
      }
      root.add(
        this.add
          .text(p.x + p.w / 2 - 10, 32, p.value.toLocaleString('en-US'), {
            fontFamily: 'system-ui, sans-serif',
            fontSize: '13px',
            fontStyle: 'bold',
            color: '#f1f5f9',
          })
          .setOrigin(1, 0.5),
      );
    }
  }

  private renderLeftSidebar(root: Phaser.GameObjects.Container): void {
    const sideX = 148;
    const sideW = 264;
    drawRpgPanel(this, sideX, 390, sideW, 620, {
      fill: 0x101729,
      fillAlpha: 0.94,
      borderColor: 0x4d5870,
      borderWidth: 1,
      radius: 12,
      container: root,
    });

    const now = getEventNow();
    const events = sortEventsForSidebar(this.gameData.events.events, now);
    const cardH = 88;
    const gap = 12;
    const startY = 136;

    events.forEach((ev, idx) => {
      const y = startY + idx * (cardH + gap);
      const status = getEventStatus(ev, now);
      const active = ev.id === this.selectedEventId;
      const ended = status === 'ended';

      const card = drawRpgPanel(this, sideX, y, sideW - 20, cardH, {
        fill: active ? 0x1e2942 : ended ? 0x111521 : 0x161f35,
        shadeColor: 0x0b0f1d,
        borderColor: active ? 0xffd166 : ended ? 0x2b3347 : 0x4d5870,
        borderWidth: active ? 1.5 : 1,
        radius: 10,
        corners: active,
        container: root,
      });

      const titleTxt = this.add
        .text(sideX - 110, y - 14, ev.nama, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '14px',
          fontStyle: 'bold',
          color: ended ? '#64748b' : active ? '#ffd166' : '#e2e8f0',
          wordWrap: { width: 220 },
        })
        .setOrigin(0, 0.5);

      const statusLabel =
        status === 'ended'
          ? 'Selesai'
          : status === 'upcoming'
            ? 'Segera'
            : 'Aktif';
      const subTxt = this.add
        .text(sideX - 110, y + 20, statusLabel, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '12px',
          fontStyle: 'bold',
          color:
            status === 'ended'
              ? '#64748b'
              : status === 'upcoming'
                ? '#7dd3fc'
                : '#06d6a0',
        })
        .setOrigin(0, 0.5);

      const hit = this.add
        .rectangle(sideX, y, sideW - 20, cardH, 0x000000, 0)
        .setInteractive({ useHandCursor: true });

      hit.on('pointerdown', () => {
        this.selectedEventId = ev.id;
        if (!ev.tabs.includes(this.selectedTab)) {
          this.selectedTab = ev.tabs[0] ?? 'stage';
        }
        this.selectedTowerFloor = getNextPlayableTowerFloor(
          this.saveData,
          ev.id,
          this.gameData.eventTower.totalFloors,
        );
        if (status === 'active') {
          const updated = markActiveEventsAsSeen([ev], this.saveData, now);
          if (updated !== this.saveData) {
            this.saveData = saveProgress(updated);
          }
        }
        this.rebuildUI();
      });

      root.add([card, titleTxt, subTxt, hit]);
    });
  }

  private renderMainArea(root: Phaser.GameObjects.Container): void {
    const ev = this.getSelectedEvent();
    if (!ev) return;

    const now = getEventNow();
    const status = getEventStatus(ev, now);
    this.lastKnownStatus = status;

    const cx = 776;
    const areaW = 964;
    const areaH = 620;

    drawRpgPanel(this, cx, 390, areaW, areaH, {
      fill: 0x12182b,
      shadeColor: 0x0b0f1d,
      borderColor: 0x4d5870,
      borderWidth: 1,
      radius: 12,
      corners: true,
      container: root,
    });

    // Event Banner
    const bannerX = cx;
    const bannerY = 170;
    const bannerW = 924;
    const bannerH = 148;

    if (ev.bannerUrl && this.textures.exists(ev.bannerUrl)) {
      root.add(
        this.add
          .image(bannerX, bannerY, ev.bannerUrl)
          .setDisplaySize(bannerW, bannerH),
      );
    } else {
      const bannerGfx = this.add.graphics();
      const left = bannerX - bannerW / 2;
      const top = bannerY - bannerH / 2;
      bannerGfx.fillGradientStyle(0x2a2042, 0x161229, 0x3b2d12, 0x0d111d, 1);
      bannerGfx.fillRoundedRect(left, top, bannerW, bannerH, 10);
      bannerGfx.fillStyle(0xffd166, 0.2);
      bannerGfx.fillCircle(left + 110, bannerY, 44);
      bannerGfx.lineStyle(2, 0xffd166, 0.65);
      bannerGfx.strokeCircle(left + 110, bannerY, 28);

      bannerGfx.fillStyle(0x6d28d9, 0.25);
      bannerGfx.fillCircle(left + bannerW - 110, bannerY, 44);
      bannerGfx.lineStyle(2, 0xa855f7, 0.65);
      bannerGfx.strokeCircle(left + bannerW - 110, bannerY, 28);

      bannerGfx.lineStyle(1, 0xc99a49, 0.8);
      bannerGfx.strokeRoundedRect(left, top, bannerW, bannerH, 10);
      root.add(bannerGfx);
    }

    const countdownPanel = drawRpgPanel(
      this,
      bannerX + bannerW / 2 - 140,
      bannerY - bannerH / 2 + 24,
      256,
      32,
      {
        fill: 0x0d1220,
        fillAlpha: 0.9,
        borderColor: status === 'ended' ? 0x475569 : 0xffd166,
        borderWidth: 1,
        radius: 8,
        shadow: false,
        container: root,
      },
    );
    root.add(countdownPanel);

    const countdownTxt = this.add
      .text(
        bannerX + bannerW / 2 - 140,
        bannerY - bannerH / 2 + 24,
        formatEventCountdown(ev, now),
        {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '12px',
          fontStyle: 'bold',
          color: status === 'ended' ? '#94a3b8' : '#ffd166',
        },
      )
      .setOrigin(0.5);
    this.countdownText = countdownTxt;
    root.add(countdownTxt);

    root.add(
      this.add
        .text(cx, bannerY - 22, ev.nama, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '24px',
          fontStyle: 'bold',
          color: '#ffd166',
        })
        .setOrigin(0.5),
    );
    root.add(
      this.add
        .text(cx, bannerY + 20, ev.deskripsi, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '13px',
          color: '#e2e8f0',
          align: 'center',
          wordWrap: { width: 540 },
        })
        .setOrigin(0.5),
    );

    createRpgButton(
      this,
      bannerX + bannerW / 2 - 108,
      bannerY + bannerH / 2 - 24,
      188,
      32,
      'Summon Legenda',
      {
        variant: 'gold',
        fontSize: '13px',
        radius: 8,
        container: root,
        onClick: () =>
          this.scene.start(SceneKey.Gacha, { selectedPoolId: 'legend' }),
      },
    );

    // Tab bar: Menara, Toko, Misi, Login
    const tabY = 276;
    const tabW = 150;
    const tabGap = 14;
    const tabStartX =
      cx - ((ev.tabs.length * tabW + (ev.tabs.length - 1) * tabGap) / 2) + tabW / 2;
    const tabsDisabled = status === 'ended';

    ev.tabs.forEach((tabId, idx) => {
      const tx = tabStartX + idx * (tabW + tabGap);
      const isSelected = !tabsDisabled && this.selectedTab === tabId;
      createRpgButton(this, tx, tabY, tabW, 38, TAB_LABELS[tabId], {
        variant: isSelected ? 'gold' : 'neutral',
        disabled: tabsDisabled,
        fontSize: '14px',
        radius: 8,
        container: root,
        onClick: () => {
          if (tabsDisabled) return;
          this.selectedTab = tabId;
          this.rebuildUI();
        },
      });
    });

    // Tab content container
    drawRpgPanel(this, cx, 494, 924, 372, {
      fill: 0x0f1526,
      borderColor: 0x4d5870,
      borderWidth: 1,
      radius: 10,
      shadow: false,
      container: root,
    });

    if (status !== 'active') {
      const lockedMessage =
        status === 'ended'
          ? 'Event telah selesai. Menara terkunci.'
          : `${formatEventCountdown(ev, now)} — Menara belum dibuka.`;
      root.add(
        this.add
          .text(cx, 494, lockedMessage, {
            fontFamily: 'system-ui, sans-serif',
            fontSize: '18px',
            fontStyle: 'bold',
            color: '#94a3b8',
          })
          .setOrigin(0.5),
      );
      return;
    }

    if (this.selectedTab === 'stage' && ev.id === this.gameData.eventTower.eventId) {
      this.renderTowerTab(root, ev, cx);
      return;
    }

    root.add(
      this.add
        .text(cx, 494, 'Segera hadir', {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '18px',
          fontStyle: 'bold',
          color: '#94a3b8',
        })
        .setOrigin(0.5),
    );
  }

  private renderTowerTab(
    root: Phaser.GameObjects.Container,
    ev: GameEventDef,
    cx: number,
  ): void {
    const cfg = this.gameData.eventTower;
    const prog = getEventTowerProgress(this.saveData, ev.id);
    const currentNextFloor = getNextPlayableTowerFloor(
      this.saveData,
      ev.id,
      cfg.totalFloors,
    );
    const selectedFloor = Math.max(
      1,
      Math.min(cfg.totalFloors, this.selectedTowerFloor),
    );
    this.selectedTowerFloor = selectedFloor;

    const floorPlan = generateTowerFloor(selectedFloor, this.gameData);
    const teamPower = calculateTeamPower(this.saveData, this.gameData);
    const nextMilestone = getNextMilestoneFloor(prog.highestClearedFloor, cfg);
    const towerCompleted = prog.highestClearedFloor >= cfg.totalFloors;

    // Left column: nearby floors list (3 below, current, 5 above)
    const listX = 516;
    drawRpgPanel(this, listX, 494, 372, 344, {
      fill: 0x131b2e,
      borderColor: 0x3b486b,
      borderWidth: 1,
      radius: 10,
      shadow: false,
      container: root,
    });

    const minFloor = Math.max(1, selectedFloor - 3);
    const maxFloor = Math.min(cfg.totalFloors, minFloor + 8);
    const startFloor = Math.max(1, maxFloor - 8);

    const rowH = 30;
    const rowGap = 4;
    const listTopY = 342;

    for (let f = startFloor; f <= maxFloor; f++) {
      const idx = f - startFloor;
      const ry = listTopY + idx * (rowH + rowGap);
      const isSelected = f === selectedFloor;
      const isCleared = f <= prog.highestClearedFloor;
      const isNext = f === prog.highestClearedFloor + 1;
      const isBoss = f % cfg.bossEvery === 0;
      const isMilestone = f % cfg.rewards.milestoneEvery === 0;

      const rowPanel = drawRpgPanel(this, listX, ry, 348, rowH, {
        fill: isSelected ? 0x263452 : isCleared ? 0x122220 : 0x161d2e,
        borderColor: isSelected
          ? 0xffd166
          : isNext
            ? 0x38bdf8
            : isCleared
              ? 0x2a6f5b
              : 0x2c364d,
        borderWidth: isSelected ? 1.5 : 1,
        radius: 6,
        shadow: false,
        container: root,
      });

      const tags: string[] = [];
      if (f === cfg.totalFloors) tags.push('FINAL');
      else if (isBoss) tags.push('BOSS');
      if (isMilestone) tags.push('MS');
      const tagStr = tags.length > 0 ? ` [${tags.join('•')}]` : '';

      const rewardStr = isMilestone
        ? `+${isBoss ? cfg.rewards.bossFloorToken : cfg.rewards.normalFloorToken}T +${cfg.rewards.milestoneLegendTickets}TL`
        : `+${isBoss ? cfg.rewards.bossFloorToken : cfg.rewards.normalFloorToken}T`;

      const statusTxt = isCleared
        ? '✓'
        : isNext
          ? '▶'
          : '🔒';

      const floorTxt = this.add
        .text(listX - 162, ry, `${statusTxt} Lt.${f}${tagStr}`, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '12px',
          fontStyle: 'bold',
          color: isSelected
            ? '#ffd166'
            : isCleared
              ? '#06d6a0'
              : isNext
                ? '#7dd3fc'
                : '#64748b',
        })
        .setOrigin(0, 0.5);

      const rewTxt = this.add
        .text(listX + 162, ry, rewardStr, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '11px',
          color: isMilestone ? '#e9d5ff' : '#cbd5e1',
        })
        .setOrigin(1, 0.5);

      const hit = this.add
        .rectangle(listX, ry, 348, rowH, 0x000000, 0)
        .setInteractive({ useHandCursor: true });
      hit.on('pointerdown', () => {
        this.selectedTowerFloor = f;
        this.rebuildUI();
      });

      root.add([rowPanel, floorTxt, rewTxt, hit]);
    }

    // Navigation buttons below list: « -10, Sekarang, +10 »
    createRpgButton(this, listX - 122, 646, 76, 26, '« -10', {
      variant: 'neutral',
      fontSize: '11px',
      radius: 6,
      container: root,
      onClick: () => {
        this.selectedTowerFloor = Math.max(1, selectedFloor - 10);
        this.rebuildUI();
      },
    });
    createRpgButton(this, listX, 646, 146, 26, 'Ke lantai sekarang', {
      variant: 'primary',
      fontSize: '11px',
      radius: 6,
      container: root,
      onClick: () => {
        this.selectedTowerFloor = currentNextFloor;
        this.rebuildUI();
      },
    });
    createRpgButton(this, listX + 122, 646, 76, 26, '+10 »', {
      variant: 'neutral',
      fontSize: '11px',
      radius: 6,
      container: root,
      onClick: () => {
        this.selectedTowerFloor = Math.min(cfg.totalFloors, selectedFloor + 10);
        this.rebuildUI();
      },
    });

    // Right column: Floor detail, 5-enemy preview, Power check, Battle buttons
    const rightX = 968;
    drawRpgPanel(this, rightX, 494, 512, 344, {
      fill: 0x131b2e,
      borderColor: 0x3b486b,
      borderWidth: 1,
      radius: 10,
      shadow: false,
      container: root,
    });

    const topProgressStr = towerCompleted
      ? `Menara Selesai (${prog.highestClearedFloor} / ${cfg.totalFloors})`
      : `Lantai tertinggi: ${prog.highestClearedFloor} / ${cfg.totalFloors}  •  Milestone berikutnya: Lt.${nextMilestone ?? cfg.totalFloors}`;

    root.add(
      this.add
        .text(rightX, 340, topProgressStr, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '12px',
          fontStyle: 'bold',
          color: towerCompleted ? '#06d6a0' : '#ffd166',
        })
        .setOrigin(0.5),
    );

    const floorTitleSuffix = floorPlan.isFinalBoss
      ? ' • BOSS FINAL'
      : floorPlan.isBoss
        ? ' • BOSS'
        : floorPlan.isMilestone
          ? ' • MILESTONE'
          : '';

    root.add(
      this.add
        .text(rightX, 378, `Lantai ${selectedFloor}${floorTitleSuffix}`, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '28px',
          fontStyle: 'bold',
          color: floorPlan.isBoss ? '#fca5a5' : '#f8fafc',
        })
        .setOrigin(0.5),
    );

    // 5 Enemy previews colored by element
    const elColorMap = new Map<ElementId, number>();
    for (const el of this.gameData.elements.elements) {
      elColorMap.set(el.id, Phaser.Display.Color.HexStringToColor(el.color).color);
    }

    const previewGap = 92;
    const previewStartX = rightX - 2 * previewGap;
    floorPlan.enemyPreviews.forEach((enemy, idx) => {
      const ex = previewStartX + idx * previewGap;
      const ey = 442;
      const color = elColorMap.get(enemy.element) ?? 0x64748b;

      const box = drawRpgPanel(this, ex, ey, 54, 54, {
        fill: color,
        shadeColor: 0x000000,
        borderColor: enemy.isBoss ? 0xffd166 : 0xe2e8f0,
        borderWidth: enemy.isBoss ? 2 : 1,
        radius: 10,
        shadow: false,
        container: root,
      });
      root.add(box);

      root.add(
        this.add
          .text(ex, ey, enemy.nama.slice(0, 2).toUpperCase(), {
            fontFamily: 'system-ui, sans-serif',
            fontSize: '15px',
            fontStyle: 'bold',
            color: '#ffffff',
          })
          .setOrigin(0.5),
      );
      root.add(
        this.add
          .text(ex, ey + 38, enemy.nama.replace(' (Boss)', ''), {
            fontFamily: 'system-ui, sans-serif',
            fontSize: '10px',
            color: enemy.isBoss ? '#ffd166' : '#cbd5e1',
          })
          .setOrigin(0.5),
      );
    });

    // Power comparison + warning
    const isUnderpowered = teamPower < floorPlan.totalPower;
    root.add(
      this.add
        .text(
          rightX,
          514,
          `Power Musuh: ${floorPlan.totalPower.toLocaleString('en-US')}   |   Power Tim: ${teamPower.toLocaleString('en-US')}`,
          {
            fontFamily: 'system-ui, sans-serif',
            fontSize: '13px',
            fontStyle: 'bold',
            color: isUnderpowered ? '#fca5a5' : '#93c5fd',
          },
        )
        .setOrigin(0.5),
    );

    if (isUnderpowered) {
      root.add(
        this.add
          .text(rightX, 538, 'Tidak Disarankan — Power tim lebih rendah dari musuh', {
            fontFamily: 'system-ui, sans-serif',
            fontSize: '12px',
            fontStyle: 'bold',
            color: '#ef476f',
          })
          .setOrigin(0.5),
      );
    }

    const canPlayFloor = isTowerFloorUnlocked(
      selectedFloor,
      this.saveData,
      ev.id,
      cfg.totalFloors,
    );

    createRpgButton(this, rightX - 114, 594, 196, 44, 'Atur Formasi', {
      variant: 'neutral',
      fontSize: '14px',
      radius: 8,
      container: root,
      onClick: () => this.scene.start(SceneKey.HeroList),
    });

    createRpgButton(this, rightX + 114, 594, 196, 44, 'Mulai Battle', {
      variant: 'success',
      disabled: !canPlayFloor,
      fontSize: '14px',
      radius: 8,
      container: root,
      onClick: () => {
        if (!canPlayFloor) return;
        this.scene.start(SceneKey.Battle, {
          eventTower: { eventId: ev.id, floor: selectedFloor },
        });
      },
    });

    if (import.meta.env.DEV) {
      createRpgButton(this, rightX - 114, 646, 196, 26, 'DEV loncat ke lantai 249', {
        variant: 'neutral',
        fontSize: '10px',
        radius: 6,
        container: root,
        onClick: () => {
          this.saveData = saveProgress({
            ...this.saveData,
            eventTowers: {
              ...(this.saveData.eventTowers ?? {}),
              [ev.id]: {
                ...prog,
                highestClearedFloor: 248,
              },
            },
          });
          this.selectedTowerFloor = 249;
          this.rebuildUI();
        },
      });
      createRpgButton(this, rightX + 114, 646, 196, 26, 'DEV +1000 Token', {
        variant: 'neutral',
        fontSize: '10px',
        radius: 6,
        container: root,
        onClick: () => {
          this.saveData = saveProgress({
            ...this.saveData,
            eventTokens: {
              ...(this.saveData.eventTokens ?? {}),
              [ev.id]: getEventTokenBalance(this.saveData, ev.id) + 1000,
            },
          });
          this.rebuildUI();
        },
      });
    }

    // Keep unused parameter reference clean
    void cx;
  }
}
