import Phaser from 'phaser';
import {
  isStageUnlocked,
} from '../core/campaignProgress';
import {
  claimChapterReward,
  getChapterRewardStatus,
} from '../core/chapterRewards';
import { GAME_HEIGHT, GAME_WIDTH, SceneKey } from '../core/constants';
import { calculateTeamPower } from '../core/powerCalculator';
import { loadGameData } from '../data/loader';
import type { GameDataBundle, StageDef } from '../data/types';
import { loadSave, saveProgress, type SaveData } from '../save/saveManager';
import { createBottomNavBar } from '../ui/SceneNav';
import { createRpgButton, drawRpgPanel } from '../ui/rpgPrimitives';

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
    createBottomNavBar(this, 'Campaign');
  }

  private rebuildUI(): void {
    if (this.contentContainer) {
      this.contentContainer.destroy();
    }
    const root = this.add.container(0, 0);
    this.contentContainer = root;

    this.renderTopBar(root);
    this.renderChapterTabs(root);
    this.renderChapterRewardBar(root);
    this.renderStageMap(root);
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

    root.add([title, powerTxt]);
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

      createRpgButton(this, x, y, tabW, 44, `Ch.${ch.chapter}: ${ch.nama}`, {
        variant: active ? 'gold' : 'neutral',
        fontSize: '15px',
        radius: 10,
        container: root,
        onClick: () => {
          this.selectedChapter = ch.chapter;
          this.rebuildUI();
        },
      });
    });
  }

  private renderChapterRewardBar(root: Phaser.GameObjects.Container): void {
    const status = getChapterRewardStatus(
      this.saveData,
      this.selectedChapter,
      this.gameData,
    );
    if (!status) return;

    const barY = 140;
    const barW = GAME_WIDTH - 64;
    drawRpgPanel(this, GAME_WIDTH / 2, barY, barW, 34, {
      fill: status.claimable ? 0x241e38 : 0x131826,
      borderColor: status.claimable ? 0xffd166 : 0x454f66,
      borderWidth: status.claimable ? 1.5 : 1,
      radius: 8,
      shadow: false,
      container: root,
    });

    const { legendTicket, gem } = status.def.rewards;
    const infoStr = `Hadiah Chapter ${status.def.chapter}: +${legendTicket} Tiket Legenda + ${gem} Gem`;
    const subStr = status.claimed
      ? 'Sudah diklaim'
      : status.bossCleared
        ? 'Boss stage 10 selesai — siap diklaim!'
        : 'Kalahkan boss stage 10';

    root.add(
      this.add
        .text(52, barY, `${infoStr}   •   ${subStr}`, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '13px',
          fontStyle: 'bold',
          color: status.claimed
            ? '#64748b'
            : status.claimable
              ? '#ffd166'
              : '#cbd5e1',
        })
        .setOrigin(0, 0.5),
    );

    const btnLabel = status.claimed
      ? 'Diklaim'
      : 'Klaim Hadiah Chapter';
    createRpgButton(this, GAME_WIDTH - 144, barY, 196, 26, btnLabel, {
      variant: status.claimable ? 'gold' : 'neutral',
      disabled: !status.claimable,
      fontSize: '12px',
      radius: 6,
      container: root,
      onClick: () => {
        if (!status.claimable) return;
        const res = claimChapterReward(
          this.saveData,
          this.selectedChapter,
          this.gameData,
        );
        if (!res.ok) return;
        this.saveData = saveProgress(res.save);
        this.rebuildUI();
      },
    });
  }

  private renderStageMap(root: Phaser.GameObjects.Container): void {
    const chapter = this.gameData.stages.chapters.find(
      (c) => c.chapter === this.selectedChapter,
    );
    if (!chapter) return;

    drawRpgPanel(this, GAME_WIDTH / 2, 394, GAME_WIDTH - 64, 468, {
      fill: 0x141822,
      borderColor: 0x454f66,
      radius: 14,
      corners: true,
      container: root,
    });

    const clearedSet = new Set(this.saveData.stageProgress.clearedStageIds);
    const cols = 5;
    const nodeW = 204;
    const nodeH = 164;
    const gapX = 32;
    const gapY = 44;
    const totalW = cols * nodeW + (cols - 1) * gapX;
    const startX = (GAME_WIDTH - totalW) / 2 + nodeW / 2;
    const startY = 258;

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

      const strokeColor = !unlocked
        ? 0x334155
        : stage.isBoss
          ? 0xef476f
          : cleared
            ? 0x06d6a0
            : 0xffd166;

      drawRpgPanel(this, x, y, nodeW, nodeH, {
        fill: !unlocked ? 0x12151e : stage.isBoss ? 0x291720 : 0x181d2b,
        borderColor: strokeColor,
        borderWidth: 2,
        radius: 12,
        corners: unlocked,
        container: root,
      });

      const card = this.add.rectangle(x, y, nodeW, nodeH, 0x000000, 0);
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
    const panel = drawRpgPanel(this, GAME_WIDTH / 2, GAME_HEIGHT / 2, 620, 420, {
      fill: 0x161b26,
      borderColor: stage.isBoss ? 0xb3525b : 0xc99a49,
      borderWidth: 2,
      radius: 14,
      corners: true,
    });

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

    container.add([
      backdrop,
      panel,
      title,
      powerComparison,
      warningTxt,
      enemyBox,
      rewardTxt,
      mechanicTxt,
    ]);

    createRpgButton(
      this,
      GAME_WIDTH / 2 - 110,
      GAME_HEIGHT / 2 + 145,
      196,
      48,
      'Mulai Battle',
      {
        variant: 'success',
        fontSize: '16px',
        container,
        onClick: () => {
          if (stage.isBoss) {
            this.openBossPreBattleDialogue(stage);
          } else {
            this.scene.start(SceneKey.Battle, { stageId: stage.id });
          }
        },
      },
    );

    createRpgButton(
      this,
      GAME_WIDTH / 2 + 110,
      GAME_HEIGHT / 2 + 145,
      160,
      48,
      'Batal',
      {
        variant: 'neutral',
        fontSize: '16px',
        container,
        onClick: () => this.closeModal(),
      },
    );
  }

  private openBossPreBattleDialogue(stage: StageDef): void {
    this.closeModal();

    const container = this.add.container(0, 0).setDepth(110);
    this.modalContainer = container;

    const backdrop = this.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x050811, 0.85)
      .setInteractive();
    const box = drawRpgPanel(this, GAME_WIDTH / 2, GAME_HEIGHT / 2 + 60, 760, 240, {
      fill: 0x161b26,
      borderColor: 0xb3525b,
      borderWidth: 2,
      radius: 14,
      corners: true,
    });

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

    container.add([backdrop, box, speaker, line]);

    createRpgButton(
      this,
      GAME_WIDTH / 2 + 230,
      GAME_HEIGHT / 2 + 126,
      210,
      44,
      'Lanjut ke Battle →',
      {
        variant: 'danger',
        fontSize: '15px',
        container,
        onClick: () => {
          this.scene.start(SceneKey.Battle, { stageId: stage.id });
        },
      },
    );
  }

  private closeModal(): void {
    if (this.modalContainer) {
      this.modalContainer.destroy();
      this.modalContainer = undefined;
    }
  }
}
