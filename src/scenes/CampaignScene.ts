import Phaser from 'phaser';
import {
  isStageUnlocked,
} from '../core/campaignProgress';
import { GAME_HEIGHT, GAME_WIDTH, SceneKey } from '../core/constants';
import { calculateTeamPower } from '../core/powerCalculator';
import { loadGameData } from '../data/loader';
import type { GameDataBundle, StageDef } from '../data/types';
import { loadSave, type SaveData } from '../save/saveManager';

export class CampaignScene extends Phaser.Scene {
  private saveData!: SaveData;
  private gameData!: GameDataBundle;
  private selectedChapter = 1;

  private contentContainer?: Phaser.GameObjects.Container;
  private modalContainer?: Phaser.GameObjects.Container;

  constructor() {
    super(SceneKey.Campaign);
  }

  create(): void {
    this.saveData = loadSave();
    this.gameData = loadGameData();
    this.modalContainer = undefined;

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
    this.renderChapterTabs(root);
    this.renderStageMap(root);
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
      .text(164, 32, 'Campaign', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '22px',
        fontStyle: 'bold',
        color: '#ffd166',
      })
      .setOrigin(0, 0.5);

    const teamPower = calculateTeamPower(this.saveData, this.gameData);
    const powerTxt = this.add
      .text(GAME_WIDTH - 36, 32, `Power Tim: ${teamPower.toLocaleString('id-ID')}`, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '18px',
        fontStyle: 'bold',
        color: '#ffd166',
      })
      .setOrigin(1, 0.5);

    root.add([backBtn, backLbl, title, powerTxt]);
  }

  private renderChapterTabs(root: Phaser.GameObjects.Container): void {
    const chapters = this.gameData.stages.chapters;
    const tabW = 360;
    const gap = 24;
    const totalW = chapters.length * tabW + (chapters.length - 1) * gap;
    const startX = (GAME_WIDTH - totalW) / 2 + tabW / 2;

    chapters.forEach((ch, idx) => {
      const x = startX + idx * (tabW + gap);
      const y = 98;
      const active = ch.chapter === this.selectedChapter;

      const btn = this.add
        .rectangle(x, y, tabW, 44, active ? 0x3b5bdb : 0x1a243b)
        .setStrokeStyle(2, active ? 0xffd166 : 0x334155)
        .setInteractive({ useHandCursor: true });

      const lbl = this.add
        .text(x, y, `Ch.${ch.chapter}: ${ch.nama}`, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '15px',
          fontStyle: 'bold',
          color: active ? '#ffffff' : '#cbd5e1',
        })
        .setOrigin(0.5);

      btn.on('pointerdown', () => {
        this.selectedChapter = ch.chapter;
        this.rebuildUI();
      });

      root.add([btn, lbl]);
    });
  }

  private renderStageMap(root: Phaser.GameObjects.Container): void {
    const chapter = this.gameData.stages.chapters.find(
      (c) => c.chapter === this.selectedChapter,
    );
    if (!chapter) return;

    const mapBg = this.add
      .rectangle(GAME_WIDTH / 2, 418, GAME_WIDTH - 64, 540, 0x151e33, 0.95)
      .setStrokeStyle(1.5, 0x2b3654);
    root.add(mapBg);

    const clearedSet = new Set(this.saveData.stageProgress.clearedStageIds);
    const cols = 5;
    const nodeW = 204;
    const nodeH = 176;
    const gapX = 32;
    const gapY = 72;
    const totalW = cols * nodeW + (cols - 1) * gapX;
    const startX = (GAME_WIDTH - totalW) / 2 + nodeW / 2;
    const startY = 274;

    const positions = chapter.stages.map((_, idx) => {
      const row = Math.floor(idx / cols);
      const col = idx % cols;
      return {
        x: startX + col * (nodeW + gapX),
        y: startY + row * (nodeH + gapY),
      };
    });

    // Connector lines between consecutive stages
    for (let i = 0; i < positions.length - 1; i++) {
      const a = positions[i];
      const b = positions[i + 1];
      const line = this.add
        .line(0, 0, a.x, a.y, b.x, b.y, 0x334155, 0.85)
        .setOrigin(0);
      root.add(line);
    }

    chapter.stages.forEach((stage, idx) => {
      const { x, y } = positions[idx];
      const unlocked = isStageUnlocked(stage.id, this.saveData, this.gameData);
      const cleared = clearedSet.has(stage.id);

      const fillColor = !unlocked
        ? 0x182032
        : stage.isBoss
          ? 0x3b1d2e
          : cleared
            ? 0x1a3833
            : 0x1e2c4a;
      const strokeColor = !unlocked
        ? 0x334155
        : stage.isBoss
          ? 0xef476f
          : cleared
            ? 0x06d6a0
            : 0xffd166;

      const card = this.add
        .rectangle(x, y, nodeW, nodeH, fillColor)
        .setStrokeStyle(2, strokeColor);

      if (unlocked) {
        card.setInteractive({ useHandCursor: true });
        card.on('pointerdown', () => this.openPrepModal(stage));
      }

      const stageBadge = this.add
        .text(x, y - 58, stage.isBoss ? `${stage.id} • BOSS` : `Stage ${stage.id}`, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '15px',
          fontStyle: 'bold',
          color: stage.isBoss ? '#ff8fa3' : '#ffd166',
        })
        .setOrigin(0.5);

      const nameTxt = this.add
        .text(x, y - 22, stage.nama, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '13px',
          fontStyle: 'bold',
          color: unlocked ? '#ffffff' : '#64748b',
          align: 'center',
          wordWrap: { width: nodeW - 22 },
        })
        .setOrigin(0.5);

      const recTxt = this.add
        .text(x, y + 22, `Power Rek: ${stage.recommendedPower.toLocaleString('id-ID')}`, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '12px',
          color: unlocked ? '#cbd5e1' : '#475569',
        })
        .setOrigin(0.5);

      const statusTxt = this.add
        .text(
          x,
          y + 56,
          !unlocked ? '🔒 Terkunci' : cleared ? '✓ Selesai' : 'Siap Fight',
          {
            fontFamily: 'system-ui, sans-serif',
            fontSize: '13px',
            fontStyle: 'bold',
            color: !unlocked ? '#64748b' : cleared ? '#06d6a0' : '#38bdf8',
          },
        )
        .setOrigin(0.5);

      root.add([card, stageBadge, nameTxt, recTxt, statusTxt]);
    });
  }

  private openPrepModal(stage: StageDef): void {
    this.closeModal();

    const container = this.add.container(0, 0).setDepth(100);
    this.modalContainer = container;

    const backdrop = this.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x050811, 0.78)
      .setInteractive();
    const panel = this.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, 620, 420, 0x162038)
      .setStrokeStyle(2.5, stage.isBoss ? 0xef476f : 0xffd166);

    const title = this.add
      .text(
        GAME_WIDTH / 2,
        GAME_HEIGHT / 2 - 170,
        `Persiapan Fight — ${stage.id}: ${stage.nama}`,
        {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '20px',
          fontStyle: 'bold',
          color: '#ffd166',
          wordWrap: { width: 570 },
          align: 'center',
        },
      )
      .setOrigin(0.5);

    const teamPower = calculateTeamPower(this.saveData, this.gameData);
    const isUnderpowered = teamPower < stage.recommendedPower;

    const powerComparison = this.add
      .text(
        GAME_WIDTH / 2,
        GAME_HEIGHT / 2 - 115,
        `Power Tim: ${teamPower.toLocaleString('id-ID')}   vs   Rekomendasi: ${stage.recommendedPower.toLocaleString('id-ID')}`,
        {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '17px',
          fontStyle: 'bold',
          color: isUnderpowered ? '#fca5a5' : '#06d6a0',
        },
      )
      .setOrigin(0.5);

    const warningTxt = this.add
      .text(
        GAME_WIDTH / 2,
        GAME_HEIGHT / 2 - 80,
        isUnderpowered
          ? '⚠ Tidak Disarankan — Power tim kurang dari rekomendasi, tetapi Anda tetap bebas masuk.'
          : '✓ Power tim memenuhi rekomendasi stage.',
        {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '13px',
          fontStyle: 'bold',
          color: isUnderpowered ? '#ef476f' : '#8ecae6',
          wordWrap: { width: 540 },
          align: 'center',
        },
      )
      .setOrigin(0.5);

    // Enemy preview
    const heroMap = new Map(this.gameData.heroes.heroes.map((h) => [h.id, h]));
    const elementMap = new Map(this.gameData.elements.elements.map((e) => [e.id, e]));
    const enemyLabels = stage.enemies
      .map((e) => {
        const h = heroMap.get(e.heroId);
        const el = h ? elementMap.get(h.element)?.nama : '';
        return h ? `${h.nama} (Lv.${e.level}, ${el})` : e.heroId;
      })
      .join(' • ');

    const enemyBox = this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT / 2 - 18, `Musuh: ${enemyLabels}`, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '13px',
        color: '#e2e8f0',
        wordWrap: { width: 540 },
        align: 'center',
      })
      .setOrigin(0.5);

    const cleared = this.saveData.stageProgress.clearedStageIds.includes(stage.id);
    const gemNote =
      !cleared && stage.rewards.firstClearGem
        ? ` • First Clear: +${stage.rewards.firstClearGem} Gem`
        : '';
    const dropCfg = this.gameData.dropConfig;
    const gearRatePct = Math.round(
      (stage.isBoss
        ? dropCfg.bossStage.rareGearDropChance
        : dropCfg.normalStage.gearDropChance) * 100,
    );
    const fragRatePct = Math.round(
      (stage.isBoss
        ? dropCfg.bossStage.fragmentDropChance
        : dropCfg.normalStage.fragmentDropChance) * 100,
    );
    const rewardTxt = this.add
      .text(
        GAME_WIDTH / 2,
        GAME_HEIGHT / 2 + 42,
        `Hadiah: +${stage.rewards.gold} Gold • +${stage.rewards.expMaterial} EXP${gemNote}\nPeluang Drop: ${stage.isBoss ? 'Gear Langka' : 'Gear'} ${gearRatePct}% • Fragmen ${fragRatePct}%`,
        {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '13px',
          fontStyle: 'bold',
          color: '#ffd166',
          align: 'center',
        },
      )
      .setOrigin(0.5);

    const mechanicTxt = this.add
      .text(
        GAME_WIDTH / 2,
        GAME_HEIGHT / 2 + 76,
        stage.bossMechanic ? `Mekanik Boss: ${stage.bossMechanic}` : '',
        {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '13px',
          color: '#ff8fa3',
        },
      )
      .setOrigin(0.5);

    const enterBtn = this.add
      .rectangle(GAME_WIDTH / 2 - 110, GAME_HEIGHT / 2 + 145, 196, 48, 0x059669)
      .setStrokeStyle(2, 0x6ee7b7)
      .setInteractive({ useHandCursor: true });
    const enterLbl = this.add
      .text(GAME_WIDTH / 2 - 110, GAME_HEIGHT / 2 + 145, 'Mulai Battle', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '16px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5);

    const closeBtn = this.add
      .rectangle(GAME_WIDTH / 2 + 110, GAME_HEIGHT / 2 + 145, 160, 48, 0x334155)
      .setStrokeStyle(1.5, 0x64748b)
      .setInteractive({ useHandCursor: true });
    const closeLbl = this.add
      .text(GAME_WIDTH / 2 + 110, GAME_HEIGHT / 2 + 145, 'Batal', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '16px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5);

    enterBtn.on('pointerdown', () => {
      if (stage.isBoss) {
        this.openBossPreBattleDialogue(stage);
      } else {
        this.scene.start(SceneKey.Battle, { stageId: stage.id });
      }
    });

    closeBtn.on('pointerdown', () => this.closeModal());

    container.add([
      backdrop,
      panel,
      title,
      powerComparison,
      warningTxt,
      enemyBox,
      rewardTxt,
      mechanicTxt,
      enterBtn,
      enterLbl,
      closeBtn,
      closeLbl,
    ]);
  }

  private openBossPreBattleDialogue(stage: StageDef): void {
    this.closeModal();

    const container = this.add.container(0, 0).setDepth(110);
    this.modalContainer = container;

    const backdrop = this.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x050811, 0.85)
      .setInteractive();
    const box = this.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2 + 60, 760, 240, 0x162038)
      .setStrokeStyle(2.5, 0xef476f);

    const speaker = this.add
      .text(GAME_WIDTH / 2 - 340, GAME_HEIGHT / 2 - 28, `${stage.nama} [DRAFT]`, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '18px',
        fontStyle: 'bold',
        color: '#ff8fa3',
      })
      .setOrigin(0, 0.5);

    const line = this.add
      .text(
        GAME_WIDTH / 2 - 340,
        GAME_HEIGHT / 2 + 30,
        `"Retakan waktu tidak akan berhenti di sini! Tunjukkan apakah kekuatan elemen kalian mampu menembus ${stage.bossMechanic ?? 'pertahananku'}."`,
        {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '16px',
          color: '#f8fafc',
          wordWrap: { width: 680 },
        },
      )
      .setOrigin(0, 0.5);

    const nextBtn = this.add
      .rectangle(GAME_WIDTH / 2 + 230, GAME_HEIGHT / 2 + 126, 210, 44, 0xc92a2a)
      .setStrokeStyle(2, 0xffd166)
      .setInteractive({ useHandCursor: true });
    const nextLbl = this.add
      .text(GAME_WIDTH / 2 + 230, GAME_HEIGHT / 2 + 126, 'Lanjut ke Battle →', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '15px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5);

    nextBtn.on('pointerdown', () => {
      this.scene.start(SceneKey.Battle, { stageId: stage.id });
    });

    container.add([backdrop, box, speaker, line, nextBtn, nextLbl]);
  }

  private closeModal(): void {
    if (this.modalContainer) {
      this.modalContainer.destroy();
      this.modalContainer = undefined;
    }
  }
}
