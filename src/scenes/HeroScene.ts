import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, SceneKey } from '../core/constants';
import {
  calculateHeroPower,
  calculateTeamPower,
  getHeroMaxLevel,
  getHeroStatsAtLevel,
  getHeroUpgradeCost,
  upgradeHeroLevel,
} from '../core/powerCalculator';
import { loadGameData } from '../data/loader';
import type {
  ElementId,
  GameDataBundle,
  HeroDef,
  RarityId,
  RoleId,
} from '../data/types';
import {
  loadSave,
  saveProgress,
  type OwnedHeroSave,
  type SaveData,
} from '../save/saveManager';

export class HeroScene extends Phaser.Scene {
  private saveData!: SaveData;
  private gameData!: GameDataBundle;

  private elementFilter: ElementId | 'all' = 'all';
  private roleFilter: RoleId | 'all' = 'all';
  private rarityFilter: RarityId | 'all' = 'all';
  private selectedHeroId: string | null = null;
  private selectedSlot = 0;

  private contentContainer?: Phaser.GameObjects.Container;
  private toastText?: Phaser.GameObjects.Text;

  constructor() {
    super(SceneKey.Hero);
  }

  create(): void {
    this.saveData = loadSave();
    this.gameData = loadGameData();
    if (!this.selectedHeroId && this.saveData.heroes.length > 0) {
      this.selectedHeroId = this.saveData.heroes[0].heroId;
    }

    this.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x101728)
      .setOrigin(0.5);

    this.rebuildUI();
  }

  private rebuildUI(): void {
    if (this.contentContainer) {
      this.contentContainer.destroy();
    }
    this.contentContainer = this.add.container(0, 0);

    this.renderTopBar(this.contentContainer);
    this.renderFilterBar(this.contentContainer);
    this.renderHeroList(this.contentContainer);
    this.renderFormationPanel(this.contentContainer);
    this.renderDetailPanel(this.contentContainer);
  }

  private renderTopBar(root: Phaser.GameObjects.Container): void {
    const topBg = this.add
      .rectangle(GAME_WIDTH / 2, 32, GAME_WIDTH, 64, 0x0b101c, 0.95)
      .setStrokeStyle(1, 0x2b3654);
    root.add(topBg);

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
    root.add([backBtn, backLbl]);

    const title = this.add
      .text(210, 32, 'Hero & Formasi', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '22px',
        fontStyle: 'bold',
        color: '#ffd166',
      })
      .setOrigin(0, 0.5);
    root.add(title);

    const teamPower = calculateTeamPower(this.saveData, this.gameData);
    const powerTxt = this.add
      .text(650, 32, `Power Tim: ${teamPower.toLocaleString('id-ID')}`, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '18px',
        fontStyle: 'bold',
        color: '#ffd166',
      })
      .setOrigin(0.5);

    const goldTxt = this.add
      .text(940, 32, `Gold: ${this.saveData.currencies.gold.toLocaleString('id-ID')}`, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '15px',
        fontStyle: 'bold',
        color: '#f8fafc',
      })
      .setOrigin(0.5);

    const expTxt = this.add
      .text(
        1140,
        32,
        `EXP: ${this.saveData.currencies.expMaterial.toLocaleString('id-ID')}`,
        {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '15px',
          fontStyle: 'bold',
          color: '#38bdf8',
        },
      )
      .setOrigin(0.5);

    root.add([powerTxt, goldTxt, expTxt]);
  }

  private renderFilterBar(root: Phaser.GameObjects.Container): void {
    const makeFilterRow = <T extends string>(
      y: number,
      label: string,
      options: { id: T; text: string }[],
      active: T,
      onSelect: (val: T) => void,
    ) => {
      const lbl = this.add
        .text(24, y, label, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '13px',
          fontStyle: 'bold',
          color: '#94a3b8',
        })
        .setOrigin(0, 0.5);
      root.add(lbl);

      let x = 94;
      for (const opt of options) {
        const w = Math.max(58, opt.text.length * 8 + 18);
        const isOn = opt.id === active;
        const btn = this.add
          .rectangle(x + w / 2, y, w, 26, isOn ? 0x3b5bdb : 0x1a243b)
          .setStrokeStyle(1, isOn ? 0xffd166 : 0x334155)
          .setInteractive({ useHandCursor: true });
        const txt = this.add
          .text(x + w / 2, y, opt.text, {
            fontFamily: 'system-ui, sans-serif',
            fontSize: '12px',
            fontStyle: isOn ? 'bold' : 'normal',
            color: isOn ? '#ffffff' : '#cbd5e1',
          })
          .setOrigin(0.5);
        btn.on('pointerdown', () => {
          onSelect(opt.id);
          this.rebuildUI();
        });
        root.add([btn, txt]);
        x += w + 8;
      }
    };

    makeFilterRow(
      84,
      'Elemen:',
      [
        { id: 'all' as const, text: 'Semua' },
        ...this.gameData.elements.elements.map((e) => ({
          id: e.id as ElementId | 'all',
          text: e.nama,
        })),
      ],
      this.elementFilter,
      (val) => {
        this.elementFilter = val;
      },
    );

    makeFilterRow(
      116,
      'Role:',
      [
        { id: 'all' as const, text: 'Semua' },
        ...this.gameData.roles.roles.map((r) => ({
          id: r.id as RoleId | 'all',
          text: r.nama,
        })),
      ],
      this.roleFilter,
      (val) => {
        this.roleFilter = val;
      },
    );

    makeFilterRow(
      148,
      'Rarity:',
      [
        { id: 'all' as const, text: 'Semua' },
        ...this.gameData.rarity.rarities.map((r) => ({
          id: r.id as RarityId | 'all',
          text: r.nama,
        })),
      ],
      this.rarityFilter,
      (val) => {
        this.rarityFilter = val;
      },
    );
  }

  private renderHeroList(root: Phaser.GameObjects.Container): void {
    const panelBg = this.add
      .rectangle(360, 438, 672, 512, 0x151e33, 0.95)
      .setStrokeStyle(1.5, 0x2b3654);
    root.add(panelBg);

    const heroMap = new Map(this.gameData.heroes.heroes.map((h) => [h.id, h]));
    const rarityMap = new Map(this.gameData.rarity.rarities.map((r) => [r.id, r]));
    const elementMap = new Map(this.gameData.elements.elements.map((e) => [e.id, e]));
    const inFormationSet = new Set(this.saveData.formation.map((f) => f.heroId));

    const filtered: { owned: OwnedHeroSave; def: HeroDef }[] = [];
    for (const owned of this.saveData.heroes) {
      const def = heroMap.get(owned.heroId);
      if (!def) continue;
      if (this.elementFilter !== 'all' && def.element !== this.elementFilter) continue;
      if (this.roleFilter !== 'all' && def.role !== this.roleFilter) continue;
      if (this.rarityFilter !== 'all' && def.rarity !== this.rarityFilter) continue;
      filtered.push({ owned, def });
    }

    if (filtered.length === 0) {
      const emptyTxt = this.add
        .text(360, 420, 'Tidak ada hero yang sesuai filter.', {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '16px',
          color: '#94a3b8',
        })
        .setOrigin(0.5);
      root.add(emptyTxt);
      return;
    }

    const cardW = 198;
    const cardH = 104;
    const cols = 3;
    const gapX = 16;
    const gapY = 14;
    const startX = 48 + cardW / 2;
    const startY = 204 + cardH / 2;

    filtered.slice(0, 12).forEach(({ owned, def }, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const x = startX + col * (cardW + gapX);
      const y = startY + row * (cardH + gapY);

      const isSelected = def.id === this.selectedHeroId;
      const rarityDef = rarityMap.get(def.rarity);
      const elementDef = elementMap.get(def.element);
      const rarityColor = Phaser.Display.Color.HexStringToColor(
        rarityDef?.colorHex ?? '#9aa5b1',
      ).color;
      const elColor = Phaser.Display.Color.HexStringToColor(
        elementDef?.color ?? '#8899aa',
      ).color;

      const bg = this.add
        .rectangle(x, y, cardW, cardH, isSelected ? 0x26385e : 0x1b2640)
        .setStrokeStyle(isSelected ? 3 : 2, isSelected ? 0xffd166 : rarityColor)
        .setInteractive({ useHandCursor: true });

      const avatar = this.add
        .rectangle(x - 66, y, 44, 44, elColor)
        .setStrokeStyle(1.5, 0xffffff);

      const nameTxt = this.add
        .text(x - 34, y - 24, def.nama, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '15px',
          fontStyle: 'bold',
          color: '#ffffff',
        })
        .setOrigin(0, 0.5);

      const metaTxt = this.add
        .text(x - 34, y - 4, `Lv.${owned.level} • ${def.role}`, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '12px',
          color: '#cbd5e1',
        })
        .setOrigin(0, 0.5);

      const pwr = calculateHeroPower(owned, this.gameData);
      const pwrTxt = this.add
        .text(x - 34, y + 18, `Power ${pwr.toLocaleString('id-ID')}`, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '12px',
          fontStyle: 'bold',
          color: '#ffd166',
        })
        .setOrigin(0, 0.5);

      root.add([bg, avatar, nameTxt, metaTxt, pwrTxt]);

      if (inFormationSet.has(def.id)) {
        const badge = this.add
          .text(x + cardW / 2 - 10, y - cardH / 2 + 12, 'TIM', {
            fontFamily: 'system-ui, sans-serif',
            fontSize: '10px',
            fontStyle: 'bold',
            color: '#0b101c',
            backgroundColor: '#06d6a0',
            padding: { x: 4, y: 2 },
          })
          .setOrigin(1, 0.5);
        root.add(badge);
      }

      bg.on('pointerdown', () => {
        this.selectedHeroId = def.id;
        this.rebuildUI();
      });
    });
  }

  private renderFormationPanel(root: Phaser.GameObjects.Container): void {
    const panelX = 986;
    const panelBg = this.add
      .rectangle(panelX, 294, 536, 224, 0x151e33, 0.95)
      .setStrokeStyle(1.5, 0x2b3654);
    root.add(panelBg);

    const header = this.add
      .text(740, 200, 'Formasi Tim (Depan 2 • Belakang 3)', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '15px',
        fontStyle: 'bold',
        color: '#ffd166',
      })
      .setOrigin(0, 0.5);
    root.add(header);

    const heroMap = new Map(this.gameData.heroes.heroes.map((h) => [h.id, h]));
    const elementMap = new Map(this.gameData.elements.elements.map((e) => [e.id, e]));
    const slotMap = new Map(this.saveData.formation.map((f) => [f.slot, f.heroId]));

    const slotCoords = [
      // Front 2
      { slot: 0, x: 840, y: 262, tag: 'Depan 1' },
      { slot: 1, x: 840, y: 344, tag: 'Depan 2' },
      // Back 3
      { slot: 2, x: 1110, y: 238, tag: 'Belakang 1' },
      { slot: 3, x: 1110, y: 304, tag: 'Belakang 2' },
      { slot: 4, x: 1110, y: 370, tag: 'Belakang 3' },
    ];

    for (const sc of slotCoords) {
      const isSelectedSlot = sc.slot === this.selectedSlot;
      const assignedHeroId = slotMap.get(sc.slot);
      const heroDef = assignedHeroId ? heroMap.get(assignedHeroId) : undefined;
      const elColor = heroDef
        ? Phaser.Display.Color.HexStringToColor(
            elementMap.get(heroDef.element)?.color ?? '#8899aa',
          ).color
        : 0x1e293b;

      const box = this.add
        .rectangle(sc.x, sc.y, 210, 56, isSelectedSlot ? 0x273b63 : 0x1b2640)
        .setStrokeStyle(isSelectedSlot ? 2.5 : 1.5, isSelectedSlot ? 0xffd166 : 0x3b4d75)
        .setInteractive({ useHandCursor: true });

      const dot = this.add
        .rectangle(sc.x - 80, sc.y, 28, 28, elColor)
        .setStrokeStyle(1, 0xffffff);

      const label = this.add
        .text(
          sc.x - 54,
          sc.y - 8,
          heroDef ? heroDef.nama : '(Kosong)',
          {
            fontFamily: 'system-ui, sans-serif',
            fontSize: '14px',
            fontStyle: 'bold',
            color: heroDef ? '#ffffff' : '#64748b',
          },
        )
        .setOrigin(0, 0.5);

      const sub = this.add
        .text(
          sc.x - 54,
          sc.y + 11,
          heroDef ? `${sc.tag} • ${heroDef.role}` : sc.tag,
          {
            fontFamily: 'system-ui, sans-serif',
            fontSize: '11px',
            color: '#94a3b8',
          },
        )
        .setOrigin(0, 0.5);

      box.on('pointerdown', () => {
        this.selectedSlot = sc.slot;
        this.rebuildUI();
      });

      root.add([box, dot, label, sub]);
    }
  }

  private renderDetailPanel(root: Phaser.GameObjects.Container): void {
    const panelX = 986;
    const panelBg = this.add
      .rectangle(panelX, 558, 536, 272, 0x151e33, 0.95)
      .setStrokeStyle(1.5, 0x2b3654);
    root.add(panelBg);

    const owned = this.saveData.heroes.find((h) => h.heroId === this.selectedHeroId);
    const def = this.gameData.heroes.heroes.find((h) => h.id === this.selectedHeroId);

    if (!owned || !def) {
      root.add(
        this.add
          .text(panelX, 558, 'Pilih hero dari daftar di kiri.', {
            fontFamily: 'system-ui, sans-serif',
            fontSize: '16px',
            color: '#94a3b8',
          })
          .setOrigin(0.5),
      );
      return;
    }

    const maxLv = getHeroMaxLevel(def.id, this.gameData);
    const stats = getHeroStatsAtLevel(owned, this.gameData)!;
    const heroPower = calculateHeroPower(owned, this.gameData);
    const cost = getHeroUpgradeCost(owned.level, this.gameData);

    root.add(
      this.add
        .text(742, 448, `${def.nama} (Lv.${owned.level}/${maxLv})`, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '20px',
          fontStyle: 'bold',
          color: '#ffffff',
        })
        .setOrigin(0, 0.5),
    );

    root.add(
      this.add
        .text(
          742,
          476,
          `Elemen: ${def.element.toUpperCase()} • Role: ${def.role.toUpperCase()} • Rarity: ${def.rarity.toUpperCase()}`,
          {
            fontFamily: 'system-ui, sans-serif',
            fontSize: '12px',
            color: '#94a3b8',
          },
        )
        .setOrigin(0, 0.5),
    );

    root.add(
      this.add
        .text(742, 512, `Power: ${heroPower.toLocaleString('id-ID')}`, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '18px',
          fontStyle: 'bold',
          color: '#ffd166',
        })
        .setOrigin(0, 0.5),
    );

    root.add(
      this.add
        .text(
          742,
          544,
          `HP: ${stats.hp}   ATK: ${stats.atk}   DEF: ${stats.def}   SPD: ${stats.speed}`,
          {
            fontFamily: 'system-ui, sans-serif',
            fontSize: '14px',
            color: '#e2e8f0',
          },
        )
        .setOrigin(0, 0.5),
    );

    root.add(
      this.add
        .text(742, 574, `Ultimate: ${def.ultimateName} — ${def.ultimateDescription}`, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '12px',
          color: '#8ecae6',
          wordWrap: { width: 490 },
        })
        .setOrigin(0, 0.5),
    );

    // Assign to selected formation slot button
    const slotLabel = this.selectedSlot < 2 ? `Depan ${this.selectedSlot + 1}` : `Belakang ${this.selectedSlot - 1}`;
    const assignBtn = this.add
      .rectangle(850, 646, 210, 48, 0x2563eb)
      .setStrokeStyle(1.5, 0x93c5fd)
      .setInteractive({ useHandCursor: true });
    const assignTxt = this.add
      .text(850, 646, `Pasang ke ${slotLabel}`, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5);

    assignBtn.on('pointerdown', () => {
      this.assignHeroToSelectedSlot(def.id);
    });

    // Upgrade Level button
    const isMax = owned.level >= maxLv;
    const canAfford =
      !isMax &&
      this.saveData.currencies.gold >= cost.gold &&
      this.saveData.currencies.expMaterial >= cost.expMaterial;

    const upgBtn = this.add
      .rectangle(1110, 646, 232, 48, canAfford ? 0x059669 : 0x334155)
      .setStrokeStyle(1.5, canAfford ? 0x6ee7b7 : 0x475569)
      .setInteractive({ useHandCursor: true });
    const upgLabel = isMax
      ? 'Level Maksimal'
      : `Upgrade Lv (${cost.gold}G / ${cost.expMaterial} EXP)`;
    const upgTxt = this.add
      .text(1110, 646, upgLabel, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5);

    upgBtn.on('pointerdown', () => {
      const res = upgradeHeroLevel(this.saveData, def.id, this.gameData);
      if (!res.ok) {
        this.showToast(res.reason);
        return;
      }
      this.saveData = saveProgress(res.save);
      this.showToast(`${def.nama} naik ke Lv.${res.newLevel}!`);
      this.rebuildUI();
    });

    root.add([assignBtn, assignTxt, upgBtn, upgTxt]);
  }

  private assignHeroToSelectedSlot(heroId: string): void {
    const existingForHero = this.saveData.formation.find((f) => f.heroId === heroId);
    const existingAtTarget = this.saveData.formation.find(
      (f) => f.slot === this.selectedSlot,
    );

    let nextFormation = this.saveData.formation.filter(
      (f) => f.slot !== this.selectedSlot && f.heroId !== heroId,
    );

    nextFormation.push({ heroId, slot: this.selectedSlot });

    // Swap if hero was in another slot and target slot had a hero
    if (existingForHero && existingAtTarget && existingForHero.slot !== this.selectedSlot) {
      nextFormation.push({
        heroId: existingAtTarget.heroId,
        slot: existingForHero.slot,
      });
    }

    nextFormation = nextFormation.sort((a, b) => a.slot - b.slot);
    this.saveData = saveProgress({
      ...this.saveData,
      formation: nextFormation,
    });
    this.rebuildUI();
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
    this.time.delayedCall(2000, () => {
      if (this.toastText === txt) {
        txt.destroy();
        this.toastText = undefined;
      }
    });
  }
}
