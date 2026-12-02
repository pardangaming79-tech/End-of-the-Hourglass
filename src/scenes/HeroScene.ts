import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, SceneKey } from '../core/constants';
import { createBottomNavBar } from '../ui/SceneNav';
import { createRpgButton, drawRpgPanel } from '../ui/rpgPrimitives';
import {
  calculateHeroPower,
  calculateTeamPower,
  getHeroMaxLevel,
  getHeroStatsAtLevel,
  getHeroUpgradeCost,
  getMaxAffordableHeroUpgrade,
  getRequiredExpForLevel,
  upgradeHeroLevel,
  upgradeHeroMaxLevel,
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
    createBottomNavBar(this, 'Hero');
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

    const goldItems: Phaser.GameObjects.GameObject[] = [];
    if (this.textures.exists('gold-icon')) {
      const goldIcon = this.add.image(905, 31, 'gold-icon').setDisplaySize(26, 26);
      const goldTxt = this.add
        .text(924, 32, this.saveData.currencies.gold.toLocaleString('id-ID'), {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '15px',
          fontStyle: 'bold',
          color: '#f8fafc',
        })
        .setOrigin(0, 0.5);
      goldItems.push(goldIcon, goldTxt);
    } else {
      const goldTxt = this.add
        .text(940, 32, `Gold: ${this.saveData.currencies.gold.toLocaleString('id-ID')}`, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '15px',
          fontStyle: 'bold',
          color: '#f8fafc',
        })
        .setOrigin(0.5);
      goldItems.push(goldTxt);
    }

    const reqExp = getRequiredExpForLevel(this.saveData.playerLevel);
    const expTxt = this.add
      .text(
        1140,
        32,
        `Player Lv.${this.saveData.playerLevel} (${this.saveData.playerExp}/${reqExp})`,
        {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '14px',
          fontStyle: 'bold',
          color: '#38bdf8',
        },
      )
      .setOrigin(0.5);

    root.add([powerTxt, ...goldItems, expTxt]);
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
        createRpgButton(this, x + w / 2, y, w, 26, opt.text, {
          variant: isOn ? 'gold' : 'neutral',
          fontSize: '12px',
          radius: 6,
          container: root,
          onClick: () => {
            onSelect(opt.id);
            this.rebuildUI();
          },
        });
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
    drawRpgPanel(this, 360, 408, 672, 444, {
      fill: 0x141822,
      borderColor: 0x454f66,
      radius: 12,
      corners: true,
      container: root,
    });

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
    const cardH = 96;
    const cols = 3;
    const gapX = 16;
    const gapY = 10;
    const startX = 48 + cardW / 2;
    const startY = 198 + cardH / 2;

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

      const cardGfx = drawRpgPanel(this, x, y, cardW, cardH, {
        fill: isSelected ? 0x232d45 : 0x181d2b,
        borderColor: isSelected ? 0xd4a448 : rarityColor,
        borderWidth: isSelected ? 2.5 : 1.5,
        radius: 10,
        container: root,
      });
      void cardGfx;
      const bg = this.add
        .rectangle(x, y, cardW, cardH, 0x000000, 0)
        .setInteractive({ useHandCursor: true });

      const avatar = drawRpgPanel(this, x - 66, y, 44, 44, {
        fill: elColor,
        shadeColor: 0x000000,
        borderColor: 0xe2e8f0,
        borderWidth: 1.5,
        radius: 8,
        shadow: false,
      });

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
    drawRpgPanel(this, panelX, 294, 536, 224, {
      fill: 0x141822,
      borderColor: 0x454f66,
      radius: 12,
      corners: true,
      container: root,
    });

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

      drawRpgPanel(this, sc.x, sc.y, 210, 56, {
        fill: isSelectedSlot ? 0x232e47 : 0x181d2b,
        borderColor: isSelectedSlot ? 0xd4a448 : 0x3b455c,
        borderWidth: isSelectedSlot ? 2 : 1.5,
        radius: 9,
        container: root,
      });
      const box = this.add
        .rectangle(sc.x, sc.y, 210, 56, 0x000000, 0)
        .setInteractive({ useHandCursor: true });

      const dot = drawRpgPanel(this, sc.x - 80, sc.y, 28, 28, {
        fill: elColor,
        shadeColor: 0x000000,
        borderColor: 0xe2e8f0,
        borderWidth: 1,
        radius: 6,
        shadow: false,
      });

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
    drawRpgPanel(this, panelX, 524, 536, 216, {
      fill: 0x141822,
      borderColor: 0x454f66,
      radius: 12,
      corners: true,
      container: root,
    });

    const owned = this.saveData.heroes.find((h) => h.heroId === this.selectedHeroId);
    const def = this.gameData.heroes.heroes.find((h) => h.id === this.selectedHeroId);

    if (!owned || !def) {
      root.add(
        this.add
          .text(panelX, 524, 'Pilih hero dari daftar di kiri.', {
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
        .text(742, 438, `${def.nama} (Lv.${owned.level}/${maxLv})`, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '19px',
          fontStyle: 'bold',
          color: '#ffffff',
        })
        .setOrigin(0, 0.5),
    );

    root.add(
      this.add
        .text(
          742,
          464,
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
        .text(742, 492, `Power: ${heroPower.toLocaleString('id-ID')}`, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '17px',
          fontStyle: 'bold',
          color: '#ffd166',
        })
        .setOrigin(0, 0.5),
    );

    root.add(
      this.add
        .text(
          742,
          520,
          `HP: ${stats.hp}   ATK: ${stats.atk}   DEF: ${stats.def}   SPD: ${stats.speed}`,
          {
            fontFamily: 'system-ui, sans-serif',
            fontSize: '13px',
            color: '#e2e8f0',
          },
        )
        .setOrigin(0, 0.5),
    );

    root.add(
      this.add
        .text(742, 548, `Ultimate: ${def.ultimateName} — ${def.ultimateDescription}`, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '12px',
          color: '#8ecae6',
          wordWrap: { width: 490 },
        })
        .setOrigin(0, 0.5),
    );

    // Assign to selected formation slot button
    const slotLabel = this.selectedSlot < 2 ? `Depan ${this.selectedSlot + 1}` : `Belakang ${this.selectedSlot - 1}`;
    createRpgButton(this, 816, 598, 160, 44, `Pasang: ${slotLabel}`, {
      variant: 'primary',
      fontSize: '13px',
      container: root,
      onClick: () => {
        this.assignHeroToSelectedSlot(def.id);
      },
    });

    // Upgrade +1 Level button
    const isMax = owned.level >= maxLv;
    const canAfford = !isMax && this.saveData.currencies.gold >= cost.gold;

    const upgLabel = isMax
      ? 'Max Level'
      : `Upgrade (${cost.gold.toLocaleString('id-ID')})`;
    createRpgButton(this, 986, 598, 160, 44, upgLabel, {
      variant: canAfford ? 'success' : 'neutral',
      disabled: !canAfford && isMax,
      fontSize: '13px',
      container: root,
      onClick: () => {
        const res = upgradeHeroLevel(this.saveData, def.id, this.gameData);
        if (!res.ok) {
          this.showToast(res.reason);
          return;
        }
        this.saveData = saveProgress(res.save);
        this.showToast(`${def.nama} naik ke Lv.${res.newLevel}!`);
        this.rebuildUI();
      },
    });

    // Upgrade Max button (as many levels as Gold allows)
    const maxPlan = getMaxAffordableHeroUpgrade(this.saveData, def.id, this.gameData);
    const canAffordMax = !isMax && maxPlan.levelsGained > 0;
    const maxLabel = isMax
      ? 'Max Level'
      : canAffordMax
        ? `Max +${maxPlan.levelsGained} Lv`
        : 'Upgrade Max';
    createRpgButton(this, 1156, 598, 160, 44, maxLabel, {
      variant: canAffordMax ? 'gold' : 'neutral',
      disabled: !canAffordMax,
      fontSize: '13px',
      container: root,
      onClick: () => {
        const res = upgradeHeroMaxLevel(this.saveData, def.id, this.gameData);
        if (!res.ok) {
          this.showToast(res.reason);
          return;
        }
        this.saveData = saveProgress(res.save);
        this.showToast(`${def.nama} naik ke Lv.${res.newLevel} (-${res.cost.gold.toLocaleString('id-ID')} Gold)!`);
        this.rebuildUI();
      },
    });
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
    createBottomNavBar(this, 'Hero');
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
