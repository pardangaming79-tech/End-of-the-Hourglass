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
import { loadGameData } from '../data/loader';
import type { EventTabId, GameDataBundle, GameEventDef } from '../data/types';
import { loadSave, saveProgress, type SaveData } from '../save/saveManager';
import { createRpgButton, drawRpgPanel } from '../ui/rpgPrimitives';

const TAB_LABELS: Record<EventTabId, string> = {
  stage: 'Stage',
  toko: 'Toko',
  misi: 'Misi',
  login: 'Login',
};

export class EventScene extends Phaser.Scene {
  private saveData!: SaveData;
  private gameData!: GameDataBundle;

  private selectedEventId!: string;
  private selectedTab: EventTabId = 'stage';

  private contentContainer?: Phaser.GameObjects.Container;
  private countdownText?: Phaser.GameObjects.Text;
  private countdownTimer?: Phaser.Time.TimerEvent;
  private lastKnownStatus?: string;

  constructor() {
    super(SceneKey.Event);
  }

  create(): void {
    this.saveData = loadSave();
    this.gameData = loadGameData();

    const now = getEventNow();
    const sorted = sortEventsForSidebar(this.gameData.events.events, now);
    this.selectedEventId = sorted[0]?.id ?? '';
    this.selectedTab = sorted[0]?.tabs[0] ?? 'stage';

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
        .text(154, 32, 'Event', {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '24px',
          fontStyle: 'bold',
          color: '#ffd166',
        })
        .setOrigin(0, 0.5),
    );

    if (import.meta.env.DEV) {
      createRpgButton(this, 310, 32, 110, 30, 'DEV +1 hari', {
        variant: 'neutral',
        fontSize: '11px',
        radius: 8,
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
      createRpgButton(this, 434, 32, 126, 30, 'DEV reset waktu', {
        variant: 'neutral',
        fontSize: '11px',
        radius: 8,
        container: root,
        onClick: () => {
          resetEventDevTime();
          this.rebuildUI();
        },
      });
    }

    const pills: {
      x: number;
      w: number;
      label: string;
      value: number;
      color: string;
      borderColor: number;
    }[] = [
      {
        x: 616,
        w: 146,
        label: 'Gold',
        value: this.saveData.currencies.gold,
        color: '#ffd166',
        borderColor: 0x6b5b2a,
      },
      {
        x: 774,
        w: 146,
        label: 'Gem',
        value: this.saveData.currencies.gem,
        color: '#c4b5fd',
        borderColor: 0x5b4b7a,
      },
      {
        x: 932,
        w: 146,
        label: 'Tiket',
        value: this.saveData.currencies.gachaTicket,
        color: '#7dd3fc',
        borderColor: 0x3b5f7a,
      },
      {
        x: 1106,
        w: 178,
        label: 'Tiket Legenda',
        value: this.saveData.currencies.legendTicket,
        color: '#e9d5ff',
        borderColor: 0x7c3aed,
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
      root.add(
        this.add
          .text(p.x - p.w / 2 + 12, 32, p.label, {
            fontFamily: 'system-ui, sans-serif',
            fontSize: '12px',
            fontStyle: 'bold',
            color: p.color,
          })
          .setOrigin(0, 0.5),
      );
      root.add(
        this.add
          .text(p.x + p.w / 2 - 12, 32, p.value.toLocaleString('en-US'), {
            fontFamily: 'system-ui, sans-serif',
            fontSize: '14px',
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

    // Event Banner (supports bannerUrl or Cahaya + Dark gradient placeholder)
    const bannerX = cx;
    const bannerY = 188;
    const bannerW = 924;
    const bannerH = 184;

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
      // Cahaya (left gold orb) & Dark (right violet orb) emblems
      bannerGfx.fillStyle(0xffd166, 0.2);
      bannerGfx.fillCircle(left + 120, bannerY, 54);
      bannerGfx.lineStyle(2, 0xffd166, 0.65);
      bannerGfx.strokeCircle(left + 120, bannerY, 34);

      bannerGfx.fillStyle(0x6d28d9, 0.25);
      bannerGfx.fillCircle(left + bannerW - 120, bannerY, 54);
      bannerGfx.lineStyle(2, 0xa855f7, 0.65);
      bannerGfx.strokeCircle(left + bannerW - 120, bannerY, 34);

      bannerGfx.lineStyle(1, 0xc99a49, 0.8);
      bannerGfx.strokeRoundedRect(left, top, bannerW, bannerH, 10);
      root.add(bannerGfx);
    }

    // Countdown pill in top-right of banner
    const countdownPanel = drawRpgPanel(
      this,
      bannerX + bannerW / 2 - 140,
      bannerY - bannerH / 2 + 28,
      256,
      34,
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
        bannerY - bannerH / 2 + 28,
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

    // Event title & description inside banner
    root.add(
      this.add
        .text(cx, bannerY - 22, ev.nama, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '26px',
          fontStyle: 'bold',
          color: '#ffd166',
        })
        .setOrigin(0.5),
    );
    root.add(
      this.add
        .text(cx, bannerY + 24, ev.deskripsi, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '14px',
          color: '#e2e8f0',
          align: 'center',
          wordWrap: { width: 580 },
        })
        .setOrigin(0.5),
    );

    // "Summon Legenda" shortcut button
    createRpgButton(
      this,
      bannerX + bannerW / 2 - 110,
      bannerY + bannerH / 2 - 28,
      192,
      34,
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

    // Tab bar: Stage, Toko, Misi, Login
    const tabY = 316;
    const tabW = 150;
    const tabGap = 14;
    const tabStartX =
      cx - ((ev.tabs.length * tabW + (ev.tabs.length - 1) * tabGap) / 2) + tabW / 2;
    const tabsDisabled = status === 'ended';

    ev.tabs.forEach((tabId, idx) => {
      const tx = tabStartX + idx * (tabW + tabGap);
      const isSelected = !tabsDisabled && this.selectedTab === tabId;
      createRpgButton(this, tx, tabY, tabW, 40, TAB_LABELS[tabId], {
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
    drawRpgPanel(this, cx, 514, 924, 326, {
      fill: 0x0f1526,
      borderColor: 0x4d5870,
      borderWidth: 1,
      radius: 10,
      shadow: false,
      container: root,
    });

    const contentMessage = tabsDisabled
      ? 'Event telah selesai.'
      : status === 'upcoming'
        ? `${formatEventCountdown(ev, now)} — Segera hadir`
        : 'Segera hadir';

    root.add(
      this.add
        .text(cx, 514, contentMessage, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '18px',
          fontStyle: 'bold',
          color: tabsDisabled ? '#64748b' : '#94a3b8',
        })
        .setOrigin(0.5),
    );
  }
}
