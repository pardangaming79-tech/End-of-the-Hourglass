import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, SceneKey } from '../core/constants';
import { createBottomNavBar } from '../ui/SceneNav';
import { createRpgButton, drawRpgPanel } from '../ui/rpgPrimitives';
import { heroNavigationState } from '../ui/heroNavigationState';
import {
  createHeroStageSlot,
  drawElementalCrest,
  drawSkillIcon,
  drawStarRow,
  drawStatIcon,
  getElementPalette,
  getRarityVisual,
  type StatIconKind,
} from '../ui/heroShowcaseArtwork';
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

interface SkillSlotInfo {
  name: string;
  tag: 'Ultimate' | 'Skill' | 'Passive';
  levelLabel: string;
  description: string;
  locked: boolean;
}

const ROLE_SKILL_COPY: Record<RoleId, { name: string; desc: string }> = {
  warden: {
    name: 'Aegis Bastion',
    desc: 'Mengurangi damage yang diterima barisan depan dan memantulkan sebagian serangan.',
  },
  vanguard: {
    name: 'Blade Vanguard',
    desc: 'Serangan beruntun ke musuh terdepan dengan bonus penetrasi armor.',
  },
  reaper: {
    name: 'Shadow Execution',
    desc: 'Meningkatkan critical rate saat menyerang musuh dengan HP di bawah 50%.',
  },
  deadeye: {
    name: 'Precision Volley',
    desc: 'Tembakan jarak jauh yang meningkatkan akurasi dan ATK setiap giliran.',
  },
  support: {
    name: 'Sanctuary Hymn',
    desc: 'Memberikan regenerasi HP ringan dan bonus kecepatan ke sekutu terdekat.',
  },
};

const ELEMENT_PASSIVE_COPY: Record<ElementId, { name: string; desc: string }> = {
  api: { name: 'Ember Resonance', desc: 'Meningkatkan ATK dasar dan damage skill bertipe Api.' },
  daun: { name: 'Verdant Vitality', desc: 'Memulihkan sebagian kecil HP setiap akhir giliran.' },
  tanah: { name: 'Earthen Fortitude', desc: 'Meningkatkan DEF dan ketahanan terhadap crowd control.' },
  listrik: { name: 'Static Surge', desc: 'Menambah SPD dan peluang serangan berantai Listrik.' },
  air: { name: 'Tidal Flow', desc: 'Menyeimbangkan pemulihan HP dan pertahanan terhadap elemen Api.' },
  cahaya: { name: 'Radiant Aura', desc: 'Memberikan bonus damage ke elemen Dark serta ketahanan tim.' },
  dark: { name: 'Eclipse Pact', desc: 'Menyerap energi bayangan untuk memperbesar burst damage.' },
};

export class HeroScene extends Phaser.Scene {
  private saveData!: SaveData;
  private gameData!: GameDataBundle;

  private elementFilter: ElementId | 'all' = 'all';
  private roleFilter: RoleId | 'all' = 'all';
  private rarityFilter: RarityId | 'all' = 'all';
  private selectedHeroId: string | null = null;
  private selectedSlot = 0;

  private activeRightTab: 'heroes' | 'formation' = 'heroes';
  private rosterPage = 0;

  private contentContainer?: Phaser.GameObjects.Container;
  private tooltipContainer?: Phaser.GameObjects.Container;
  private toastText?: Phaser.GameObjects.Text;

  constructor() {
    super(SceneKey.Hero);
  }

  create(): void {
    this.saveData = loadSave();
    this.gameData = loadGameData();
    if (
      heroNavigationState.selectedHeroId &&
      this.saveData.heroes.some((h) => h.heroId === heroNavigationState.selectedHeroId)
    ) {
      this.selectedHeroId = heroNavigationState.selectedHeroId;
    } else if (!this.selectedHeroId && this.saveData.heroes.length > 0) {
      this.selectedHeroId = this.saveData.heroes[0].heroId;
    }

    this.renderBackdrop();
    this.rebuildUI();
    createBottomNavBar(this, 'Hero');
  }

  private renderBackdrop(): void {
    // Deep midnight-navy & slate-blue RPG backdrop
    const bg = this.add.graphics();
    bg.fillGradientStyle(0x090e1a, 0x0b1222, 0x10192e, 0x0b1120, 1);
    bg.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

    // Subtle atmospheric horizon / floor vignette
    bg.fillStyle(0x050811, 0.55);
    bg.fillRect(0, 470, GAME_WIDTH, GAME_HEIGHT - 470);
    bg.lineStyle(1, 0x26344d, 0.45);
    bg.lineBetween(0, 470, GAME_WIDTH, 470);
  }

  private rebuildUI(): void {
    this.hideSkillTooltip();
    if (this.contentContainer) {
      this.contentContainer.destroy();
    }
    this.contentContainer = this.add.container(0, 0);

    const owned = this.saveData.heroes.find((h) => h.heroId === this.selectedHeroId)
      ?? this.saveData.heroes[0];
    const def = owned
      ? this.gameData.heroes.heroes.find((h) => h.id === owned.heroId)
      : undefined;
    if (owned && !this.selectedHeroId) {
      this.selectedHeroId = owned.heroId;
    }
    if (this.selectedHeroId) {
      heroNavigationState.selectedHeroId = this.selectedHeroId;
    }

    this.renderTopBar(this.contentContainer);
    this.renderLeftStage(this.contentContainer, owned, def);
    this.renderRightTabs(this.contentContainer);
    this.renderRightInspector(this.contentContainer, owned, def);
  }

  // ---------------------------------------------------------------------------
  // 1. TOP BAR (Header & Resource Strip)
  // ---------------------------------------------------------------------------
  private renderTopBar(root: Phaser.GameObjects.Container): void {
    const barGfx = this.add.graphics();
    barGfx.fillStyle(0x0b101d, 0.94);
    barGfx.fillRect(0, 0, GAME_WIDTH, 60);
    barGfx.lineStyle(1, 0x334155, 0.85);
    barGfx.lineBetween(0, 60, GAME_WIDTH, 60);
    root.add(barGfx);

    // Stylized angled back button (`← Daftar Hero`)
    this.createAngledBackButton(root, 18, 12, 148, 36, '← Daftar Hero', () => {
      this.scene.start(SceneKey.HeroList);
    });

    // Circular Info / Roster toggle button right beside it
    this.createCircularToggleButton(root, 190, 30, 18, () => {
      this.activeRightTab = this.activeRightTab === 'heroes' ? 'formation' : 'heroes';
      this.rebuildUI();
    });

    // Top-right RPG resource pills
    // Pill 1: Gold + `+` button
    this.drawResourcePill(root, 636, 30, 152, 34, 0xfbbf24, () => {
      if (this.textures.exists('gold-icon')) {
        return this.add.image(576, 30, 'gold-icon').setDisplaySize(22, 22);
      }
      const g = this.add.graphics();
      g.fillStyle(0xffd166, 1);
      g.fillCircle(576, 30, 9);
      return g;
    }, this.saveData.currencies.gold.toLocaleString('id-ID'), true, () => {
      this.scene.start(SceneKey.Shop);
    });

    // Pill 2: Upgrade Essence / Material (expMaterial)
    this.drawResourcePill(root, 792, 30, 134, 34, 0x38bdf8, () => {
      const g = this.add.graphics();
      g.fillStyle(0x38bdf8, 1);
      g.fillPoints(
        [
          new Phaser.Geom.Point(741, 20),
          new Phaser.Geom.Point(749, 30),
          new Phaser.Geom.Point(741, 40),
          new Phaser.Geom.Point(733, 30),
        ],
        true,
      );
      g.lineStyle(1, 0xffffff, 0.7);
      g.strokePoints(
        [
          new Phaser.Geom.Point(741, 20),
          new Phaser.Geom.Point(749, 30),
          new Phaser.Geom.Point(741, 40),
          new Phaser.Geom.Point(733, 30),
        ],
        true,
      );
      return g;
    }, this.saveData.currencies.expMaterial.toLocaleString('id-ID'), false);

    // Pill 3: Team Power
    const teamPower = calculateTeamPower(this.saveData, this.gameData);
    this.drawResourcePill(root, 968, 30, 188, 34, 0xffd166, () => {
      const g = this.add.graphics();
      drawStatIcon(g, 'power', 892, 30, 0xffd166);
      return g;
    }, `Power ${teamPower.toLocaleString('id-ID')}`, false);

    // Pill 4: Player Level & EXP
    const reqExp = getRequiredExpForLevel(this.saveData.playerLevel);
    this.drawResourcePill(root, 1168, 30, 184, 34, 0x60a5fa, () => {
      const g = this.add.graphics();
      g.fillStyle(0x3b82f6, 1);
      g.fillCircle(1092, 30, 9);
      g.lineStyle(1.5, 0x93c5fd, 0.9);
      g.strokeCircle(1092, 30, 9);
      return g;
    }, `Lv.${this.saveData.playerLevel} (${this.saveData.playerExp}/${reqExp})`, false);
  }

  private createAngledBackButton(
    root: Phaser.GameObjects.Container,
    left: number,
    top: number,
    w: number,
    h: number,
    label: string,
    onClick: () => void,
  ): void {
    const gfx = this.add.graphics();
    const skew = 12;
    const pts = [
      new Phaser.Geom.Point(left + skew, top),
      new Phaser.Geom.Point(left + w, top),
      new Phaser.Geom.Point(left + w - skew, top + h),
      new Phaser.Geom.Point(left, top + h),
    ];

    const drawBtn = (hovered: boolean) => {
      gfx.clear();
      gfx.fillStyle(hovered ? 0x263552 : 0x182236, 0.95);
      gfx.fillPoints(pts, true);
      gfx.lineStyle(1.5, hovered ? 0x93c5fd : 0x4b5d7a, 0.95);
      gfx.strokePoints(pts, true);
    };
    drawBtn(false);

    const txt = this.add
      .text(left + w / 2, top + h / 2, label, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#f1f5f9',
      })
      .setOrigin(0.5);

    const hit = this.add
      .rectangle(left + w / 2, top + h / 2, w, h, 0x000000, 0)
      .setInteractive({ useHandCursor: true });

    hit.on('pointerover', () => drawBtn(true));
    hit.on('pointerout', () => drawBtn(false));
    hit.on('pointerdown', onClick);

    root.add([gfx, txt, hit]);
  }

  private createCircularToggleButton(
    root: Phaser.GameObjects.Container,
    cx: number,
    cy: number,
    r: number,
    onClick: () => void,
  ): void {
    const gfx = this.add.graphics();
    const isRosterOpen = this.activeRightTab === 'formation';

    const drawBtn = (hovered: boolean) => {
      gfx.clear();
      gfx.fillStyle(isRosterOpen ? 0x1e3a8a : hovered ? 0x25324d : 0x161f33, 0.95);
      gfx.fillCircle(cx, cy, r);
      gfx.lineStyle(1.5, isRosterOpen ? 0x60a5fa : hovered ? 0x94a3b8 : 0x475569, 0.95);
      gfx.strokeCircle(cx, cy, r);
    };
    drawBtn(false);

    const iconTxt = this.add
      .text(cx, cy, isRosterOpen ? '⊞' : 'i', {
        fontFamily: 'Georgia, serif',
        fontSize: isRosterOpen ? '15px' : '17px',
        fontStyle: 'bold',
        color: '#e2e8f0',
      })
      .setOrigin(0.5);

    const hit = this.add
      .circle(cx, cy, r, 0x000000, 0)
      .setInteractive({ useHandCursor: true });
    hit.on('pointerover', () => drawBtn(true));
    hit.on('pointerout', () => drawBtn(false));
    hit.on('pointerdown', onClick);

    root.add([gfx, iconTxt, hit]);
  }

  private drawResourcePill(
    root: Phaser.GameObjects.Container,
    cx: number,
    cy: number,
    w: number,
    h: number,
    accentColor: number,
    createIcon: () => Phaser.GameObjects.GameObject,
    valueText: string,
    hasPlusButton: boolean,
    onPlusClick?: () => void,
  ): void {
    drawRpgPanel(this, cx, cy, w, h, {
      fill: 0x131b2c,
      fillAlpha: 0.92,
      shadeColor: 0x090d16,
      borderColor: 0x3b4a66,
      borderWidth: 1,
      radius: h / 2,
      shadow: false,
      container: root,
    });

    const icon = createIcon();
    root.add(icon);

    const textOffset = hasPlusButton ? -10 : 12;
    const txt = this.add
      .text(cx + textOffset, cy, valueText, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#f8fafc',
      })
      .setOrigin(0.5);
    root.add(txt);

    if (hasPlusButton && onPlusClick) {
      const plusX = cx + w / 2 - 16;
      const plusGfx = this.add.graphics();
      plusGfx.fillStyle(accentColor, 0.9);
      plusGfx.fillCircle(plusX, cy, 10);
      const plusTxt = this.add
        .text(plusX, cy - 0.5, '+', {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '15px',
          fontStyle: 'bold',
          color: '#0b101d',
        })
        .setOrigin(0.5);
      const hit = this.add
        .circle(plusX, cy, 12, 0x000000, 0)
        .setInteractive({ useHandCursor: true });
      hit.on('pointerdown', onPlusClick);
      root.add([plusGfx, plusTxt, hit]);
    }
  }

  // ---------------------------------------------------------------------------
  // 2. LEFT STAGE AREA (Hero Showcase, Chevrons & Identity Badge)
  // ---------------------------------------------------------------------------
  private renderLeftStage(
    root: Phaser.GameObjects.Container,
    owned: OwnedHeroSave | undefined,
    def: HeroDef | undefined,
  ): void {
    if (!owned || !def) {
      const empty = this.add
        .text(326, 330, 'Belum ada hero yang dimiliki.', {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '18px',
          color: '#94a3b8',
        })
        .setOrigin(0.5);
      root.add(empty);
      return;
    }

    const pal = getElementPalette(def.element, this.gameData);
    const rarVis = getRarityVisual(def.rarity, this.gameData);
    const elementDef = this.gameData.elements.elements.find((e) => e.id === def.element);

    // Hero stage slot with glowing circular pedestal, particles & artworkUrl fallback
    createHeroStageSlot(this, root, def, 326, 462, this.gameData, rarVis.color);

    // Mid-left («) & Mid-right (») chevron buttons to cycle through active grid order
    const cycleList = this.getCycleHeroIds();
    if (cycleList.length > 1) {
      this.createChevronButton(root, 36, 320, '«', () => this.cycleHero(-1));
      this.createChevronButton(root, 616, 320, '»', () => this.cycleHero(1));
    }

    // Quick-open Roster / Formasi pill above the crest
    createRpgButton(this, 102, 500, 148, 28, 'Roster / Formasi', {
      variant: this.activeRightTab === 'formation' ? 'gold' : 'neutral',
      fontSize: '12px',
      radius: 14,
      container: root,
      onClick: () => {
        this.activeRightTab = this.activeRightTab === 'formation' ? 'heroes' : 'formation';
        this.rebuildUI();
      },
    });

    // Elemental crest badge
    const badgeGfx = this.add.graphics();
    badgeGfx.fillStyle(0x0c1324, 0.95);
    badgeGfx.fillCircle(58, 566, 28);
    badgeGfx.lineStyle(2.5, rarVis.color, 0.92);
    badgeGfx.strokeCircle(58, 566, 28);
    badgeGfx.lineStyle(1, pal.main, 0.55);
    badgeGfx.strokeCircle(58, 566, 33);
    drawElementalCrest(badgeGfx, def.element, 58, 566, 15, pal.main);
    root.add(badgeGfx);

    // Hero Name
    const heroNameTxt = this.add
      .text(98, 540, def.nama, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '27px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0, 0.5);
    root.add(heroNameTxt);

    // Rarity Stars Row (1..5 lit stars colored by rarity.json)
    const starsGfx = this.add.graphics();
    drawStarRow(starsGfx, 146, 572, rarVis.stars, 5, 22, 8.5, rarVis.color);
    root.add(starsGfx);

    // Element / Rarity Label below stars
    const elLabel = elementDef?.nama ?? def.element;
    const subLabel = this.add
      .text(98, 600, `${elLabel} · ${rarVis.nama}`, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '13px',
        fontStyle: 'bold',
        color: rarVis.colorHex,
      })
      .setOrigin(0, 0.5);
    root.add(subLabel);
  }

  private getCycleHeroIds(): string[] {
    const ownedSet = new Set(this.saveData.heroes.map((h) => h.heroId));
    const ordered = heroNavigationState.orderedHeroIds.filter((id) => ownedSet.has(id));
    if (ordered.length > 0 && (!this.selectedHeroId || ordered.includes(this.selectedHeroId))) {
      return ordered;
    }
    return this.saveData.heroes.map((h) => h.heroId);
  }

  private createChevronButton(
    root: Phaser.GameObjects.Container,
    cx: number,
    cy: number,
    symbol: string,
    onClick: () => void,
  ): void {
    const gfx = this.add.graphics();
    const drawBtn = (hovered: boolean) => {
      gfx.clear();
      gfx.fillStyle(hovered ? 0x1e2c4a : 0x0f172a, 0.82);
      gfx.fillRoundedRect(cx - 20, cy - 34, 40, 68, 12);
      gfx.lineStyle(1.5, hovered ? 0x93c5fd : 0x475569, 0.85);
      gfx.strokeRoundedRect(cx - 20, cy - 34, 40, 68, 12);
    };
    drawBtn(false);

    const txt = this.add
      .text(cx, cy - 2, symbol, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '26px',
        fontStyle: 'bold',
        color: '#e2e8f0',
      })
      .setOrigin(0.5);

    const hit = this.add
      .rectangle(cx, cy, 44, 72, 0x000000, 0)
      .setInteractive({ useHandCursor: true });
    hit.on('pointerover', () => drawBtn(true));
    hit.on('pointerout', () => drawBtn(false));
    hit.on('pointerdown', onClick);

    root.add([gfx, txt, hit]);
  }

  private cycleHero(delta: number): void {
    const ids = this.getCycleHeroIds();
    if (ids.length <= 1) return;
    const idx = Math.max(0, ids.indexOf(this.selectedHeroId ?? ''));
    const nextIdx = (idx + delta + ids.length) % ids.length;
    this.selectedHeroId = ids[nextIdx];
    heroNavigationState.selectedHeroId = this.selectedHeroId;
    this.rebuildUI();
  }

  // ---------------------------------------------------------------------------
  // 3. RIGHT VERTICAL SIDEBAR TABS (Far-Right Edge)
  // ---------------------------------------------------------------------------
  private renderRightTabs(root: Phaser.GameObjects.Container): void {
    const tabs: { id: 'heroes' | 'formation'; label: string; y: number }[] = [
      { id: 'heroes', label: 'Heroes', y: 230 },
      { id: 'formation', label: 'Formasi', y: 382 },
    ];

    for (const tab of tabs) {
      const isActive = this.activeRightTab === tab.id;
      const x = 1248;
      const w = 54;
      const h = 136;

      const gfx = this.add.graphics();
      gfx.fillStyle(isActive ? 0x1e3a8a : 0x131b2c, 0.96);
      gfx.fillRoundedRect(x - w / 2, tab.y - h / 2, w + 8, h, {
        tl: 14,
        bl: 14,
        tr: 0,
        br: 0,
      });
      gfx.lineStyle(isActive ? 2 : 1.5, isActive ? 0x60a5fa : 0x3b4a66, 0.95);
      gfx.strokeRoundedRect(x - w / 2, tab.y - h / 2, w + 8, h, {
        tl: 14,
        bl: 14,
        tr: 0,
        br: 0,
      });

      // Tab icon
      const iconGfx = this.add.graphics();
      const icColor = isActive ? 0xffffff : 0x94a3b8;
      if (tab.id === 'heroes') {
        // Helmet / Hero crest icon
        iconGfx.fillStyle(icColor, 1);
        iconGfx.fillCircle(x, tab.y - 24, 10);
        iconGfx.fillRect(x - 10, tab.y - 24, 20, 10);
        iconGfx.fillStyle(isActive ? 0x1e3a8a : 0x131b2c, 1);
        iconGfx.fillRect(x - 6, tab.y - 22, 12, 3);
      } else {
        // Squad / Formation grid icon
        iconGfx.fillStyle(icColor, 1);
        iconGfx.fillRoundedRect(x - 10, tab.y - 32, 8, 8, 2);
        iconGfx.fillRoundedRect(x + 2, tab.y - 32, 8, 8, 2);
        iconGfx.fillRoundedRect(x - 10, tab.y - 20, 8, 8, 2);
        iconGfx.fillRoundedRect(x + 2, tab.y - 20, 8, 8, 2);
      }

      const lbl = this.add
        .text(x, tab.y + 18, tab.label, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '12px',
          fontStyle: 'bold',
          color: isActive ? '#ffffff' : '#94a3b8',
        })
        .setOrigin(0.5);

      const hit = this.add
        .rectangle(x, tab.y, w, h, 0x000000, 0)
        .setInteractive({ useHandCursor: true });
      hit.on('pointerdown', () => {
        if (this.activeRightTab !== tab.id) {
          this.activeRightTab = tab.id;
          this.rebuildUI();
        }
      });

      root.add([gfx, iconGfx, lbl, hit]);
    }
  }

  // ---------------------------------------------------------------------------
  // 4. RIGHT MAIN INSPECTOR PANEL
  // ---------------------------------------------------------------------------
  private renderRightInspector(
    root: Phaser.GameObjects.Container,
    owned: OwnedHeroSave | undefined,
    def: HeroDef | undefined,
  ): void {
    // Main panel frame (x: 656..1214, y: 76..622)
    drawRpgPanel(this, 935, 349, 558, 546, {
      fill: 0x0f1626,
      fillAlpha: 0.93,
      shadeColor: 0x090e19,
      borderColor: 0x3b4d6b,
      borderWidth: 1.5,
      radius: 14,
      corners: true,
      container: root,
    });

    if (this.activeRightTab === 'formation') {
      this.renderFormationAndRosterView(root);
      return;
    }

    if (!owned || !def) {
      root.add(
        this.add
          .text(935, 349, 'Pilih hero untuk melihat detail.', {
            fontFamily: 'system-ui, sans-serif',
            fontSize: '16px',
            color: '#94a3b8',
          })
          .setOrigin(0.5),
      );
      return;
    }

    this.renderHeroDetailInspector(root, owned, def);
  }

  private renderHeroDetailInspector(
    root: Phaser.GameObjects.Container,
    owned: OwnedHeroSave,
    def: HeroDef,
  ): void {
    const pal = getElementPalette(def.element);
    const maxLv = getHeroMaxLevel(def.id, this.gameData);
    const stats = getHeroStatsAtLevel(owned, this.gameData)!;
    const heroPower = calculateHeroPower(owned, this.gameData);
    const cost = getHeroUpgradeCost(owned.level, this.gameData);
    const roleDef = this.gameData.roles.roles.find((r) => r.id === def.role);
    const elementDef = this.gameData.elements.elements.find((e) => e.id === def.element);
    const rarityDef = this.gameData.rarity.rarities.find((r) => r.id === def.rarity);

    // --- Header Row ---
    root.add(
      this.add
        .text(684, 114, def.nama, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '28px',
          fontStyle: 'bold',
          color: '#ffffff',
        })
        .setOrigin(0, 0.5),
    );

    // Role & Elemen labels below Hero Name
    root.add(
      this.add
        .text(684, 146, 'Role:', {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '13px',
          color: '#94a3b8',
        })
        .setOrigin(0, 0.5),
    );
    root.add(
      this.add
        .text(722, 146, roleDef?.nama ?? def.role, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '13px',
          fontStyle: 'bold',
          color: '#e2e8f0',
        })
        .setOrigin(0, 0.5),
    );
    root.add(
      this.add
        .text(808, 146, 'Elemen:', {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '13px',
          color: '#94a3b8',
        })
        .setOrigin(0, 0.5),
    );
    root.add(
      this.add
        .text(864, 146, elementDef?.nama ?? def.element, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '13px',
          fontStyle: 'bold',
          color: pal.hex,
        })
        .setOrigin(0, 0.5),
    );

    // Right side: Stylized `Lv. 5 / 80`
    const maxLvTxt = this.add
      .text(1186, 118, `/ ${maxLv}`, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '16px',
        fontStyle: 'bold',
        color: '#64748b',
      })
      .setOrigin(1, 0.5);
    const curLvTxt = this.add
      .text(maxLvTxt.x - maxLvTxt.width - 5, 114, `${owned.level}`, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '34px',
        fontStyle: 'bold',
        color: '#ffd166',
      })
      .setOrigin(1, 0.5);
    const lvPrefixTxt = this.add
      .text(curLvTxt.x - curLvTxt.width - 5, 120, 'Lv.', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#94a3b8',
      })
      .setOrigin(1, 0.5);
    const rarRightTxt = this.add
      .text(1186, 146, rarityDef?.nama ?? def.rarity, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '13px',
        fontStyle: 'bold',
        color: rarityDef?.colorHex ?? '#cbd5e1',
      })
      .setOrigin(1, 0.5);
    root.add([maxLvTxt, curLvTxt, lvPrefixTxt, rarRightTxt]);

    // --- Power Bar Banner ---
    drawRpgPanel(this, 935, 198, 506, 46, {
      fill: 0x151f36,
      fillAlpha: 0.95,
      shadeColor: 0x0b1120,
      borderColor: 0x4b628a,
      borderWidth: 1.5,
      radius: 10,
      shadow: false,
      corners: true,
      container: root,
    });

    const pwrIcon = this.add.graphics();
    drawStatIcon(pwrIcon, 'power', 710, 198, 0xffd166);
    root.add(pwrIcon);

    root.add(
      this.add
        .text(732, 198, `Power  ${heroPower.toLocaleString('id-ID')}`, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '20px',
          fontStyle: 'bold',
          color: '#ffd166',
        })
        .setOrigin(0, 0.5),
    );

    // Quick Formation status badge on the right edge of Power Bar
    const assignedSlot = this.saveData.formation.find((f) => f.heroId === def.id);
    const slotTag = assignedSlot
      ? assignedSlot.slot < 2
        ? `TIM · Depan ${assignedSlot.slot + 1}`
        : `TIM · Belakang ${assignedSlot.slot - 1}`
      : 'Belum di Tim';
    const badgeFill = assignedSlot ? 0x064e3b : 0x1e293b;
    const badgeBorder = assignedSlot ? 0x06d6a0 : 0x475569;

    drawRpgPanel(this, 1110, 198, 138, 28, {
      fill: badgeFill,
      borderColor: badgeBorder,
      borderWidth: 1.2,
      radius: 14,
      shadow: false,
      container: root,
    });
    const badgeTxt = this.add
      .text(1110, 198, slotTag, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '11px',
        fontStyle: 'bold',
        color: assignedSlot ? '#6ee7b7' : '#94a3b8',
      })
      .setOrigin(0.5);
    const badgeHit = this.add
      .rectangle(1110, 198, 138, 28, 0x000000, 0)
      .setInteractive({ useHandCursor: true });
    badgeHit.on('pointerdown', () => {
      this.activeRightTab = 'formation';
      this.rebuildUI();
    });
    root.add([badgeTxt, badgeHit]);

    // --- 4 Circular Stat Badges ---
    const statItems: { kind: StatIconKind; label: string; value: number; color: number }[] = [
      { kind: 'hp', label: 'HP', value: stats.hp, color: 0x34d399 },
      { kind: 'atk', label: 'ATK', value: stats.atk, color: 0xf87171 },
      { kind: 'def', label: 'DEF', value: stats.def, color: 0x60a5fa },
      { kind: 'spd', label: 'SPD', value: stats.speed, color: 0xfbbf24 },
    ];

    statItems.forEach((st, idx) => {
      const cx = 746 + idx * 126;
      const cy = 288;
      const badge = this.add.graphics();
      badge.fillStyle(0x0a101d, 0.9);
      badge.fillCircle(cx, cy, 40);
      badge.lineStyle(2, st.color, 0.72);
      badge.strokeCircle(cx, cy, 40);
      badge.lineStyle(1, 0xffffff, 0.12);
      badge.strokeCircle(cx, cy, 35);
      drawStatIcon(badge, st.kind, cx, cy - 13, st.color);
      root.add(badge);

      root.add(
        this.add
          .text(cx, cy + 12, `${st.value}`, {
            fontFamily: 'system-ui, sans-serif',
            fontSize: '15px',
            fontStyle: 'bold',
            color: '#f8fafc',
          })
          .setOrigin(0.5),
      );
      root.add(
        this.add
          .text(cx, cy + 52, st.label, {
            fontFamily: 'system-ui, sans-serif',
            fontSize: '11px',
            fontStyle: 'bold',
            color: '#94a3b8',
          })
          .setOrigin(0.5),
      );
    });

    // --- Skill Dock (4 Circular Skill Slots) ---
    drawRpgPanel(this, 935, 424, 506, 98, {
      fill: 0x0b1120,
      fillAlpha: 0.92,
      shadeColor: 0x060a14,
      borderColor: 0x334463,
      borderWidth: 1.5,
      radius: 49,
      shadow: false,
      container: root,
    });

    const skills = this.getHeroSkillSlots(owned, def);
    skills.forEach((sk, idx) => {
      const sx = 755 + idx * 120;
      const sy = 424;
      const slotGfx = this.add.graphics();

      const drawSlot = (hovered: boolean) => {
        slotGfx.clear();
        slotGfx.fillStyle(sk.locked ? 0x111827 : 0x17223b, 0.96);
        slotGfx.fillCircle(sx, sy, 31);
        slotGfx.lineStyle(
          hovered ? 2.5 : 2,
          sk.locked ? 0x475569 : idx === 0 ? pal.glow : 0x60a5fa,
          hovered ? 1 : 0.85,
        );
        slotGfx.strokeCircle(sx, sy, 31);
        drawSkillIcon(slotGfx, idx, def.element, def.role, sx, sy, pal.main, sk.locked);
      };
      drawSlot(false);
      root.add(slotGfx);

      // Level pill below skill circle
      const lvPill = this.add.graphics();
      lvPill.fillStyle(0x090e1a, 0.95);
      lvPill.fillRoundedRect(sx - 18, sy + 22, 36, 16, 8);
      lvPill.lineStyle(1, sk.locked ? 0x475569 : 0x64748b, 0.9);
      lvPill.strokeRoundedRect(sx - 18, sy + 22, 36, 16, 8);
      root.add(lvPill);

      root.add(
        this.add
          .text(sx, sy + 30, sk.levelLabel, {
            fontFamily: 'system-ui, sans-serif',
            fontSize: '10px',
            fontStyle: 'bold',
            color: sk.locked ? '#94a3b8' : '#ffd166',
          })
          .setOrigin(0.5),
      );

      const hit = this.add
        .circle(sx, sy, 33, 0x000000, 0)
        .setInteractive({ useHandCursor: true });
      hit.on('pointerover', () => {
        drawSlot(true);
        this.showSkillTooltip(sx, sy - 54, sk, pal.hex);
      });
      hit.on('pointerout', () => {
        drawSlot(false);
        this.hideSkillTooltip();
      });
      hit.on('pointerdown', () => {
        this.showSkillTooltip(sx, sy - 54, sk, pal.hex);
      });
      root.add(hit);
    });

    // --- Bottom Action Buttons (Upgrade +1 & Upgrade Max) ---
    const isMax = owned.level >= maxLv;
    const canAfford = !isMax && this.saveData.currencies.gold >= cost.gold;
    const upgLabel = isMax
      ? 'Max Level'
      : `Upgrade (${cost.gold.toLocaleString('id-ID')})`;

    createRpgButton(this, 845, 548, 172, 48, upgLabel, {
      variant: canAfford ? 'success' : 'neutral',
      disabled: isMax,
      fontSize: '13px',
      radius: 24,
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

    const maxPlan = getMaxAffordableHeroUpgrade(this.saveData, def.id, this.gameData);
    const canAffordMax = !isMax && maxPlan.levelsGained > 0;
    const maxLabel = isMax
      ? 'Max Level'
      : canAffordMax
        ? `Max +${maxPlan.levelsGained} Lv`
        : 'Upgrade Max';

    createRpgButton(this, 1025, 548, 172, 48, maxLabel, {
      variant: canAffordMax ? 'gold' : 'neutral',
      disabled: !canAffordMax,
      fontSize: '13px',
      radius: 24,
      container: root,
      onClick: () => {
        const res = upgradeHeroMaxLevel(this.saveData, def.id, this.gameData);
        if (!res.ok) {
          this.showToast(res.reason);
          return;
        }
        this.saveData = saveProgress(res.save);
        this.showToast(
          `${def.nama} naik ke Lv.${res.newLevel} (-${res.cost.gold.toLocaleString('id-ID')} Gold)!`,
        );
        this.rebuildUI();
      },
    });
  }

  private getHeroSkillSlots(owned: OwnedHeroSave, def: HeroDef): SkillSlotInfo[] {
    const roleSkill = ROLE_SKILL_COPY[def.role];
    const elPassive = ELEMENT_PASSIVE_COPY[def.element];
    const masteryLocked = owned.level < 20;

    return [
      {
        name: def.ultimateName,
        tag: 'Ultimate',
        levelLabel: `Lv.${owned.skillLevel}`,
        description: def.ultimateDescription,
        locked: false,
      },
      {
        name: roleSkill.name,
        tag: 'Skill',
        levelLabel: 'Lv.1',
        description: roleSkill.desc,
        locked: false,
      },
      {
        name: elPassive.name,
        tag: 'Passive',
        levelLabel: 'Lv.1',
        description: elPassive.desc,
        locked: false,
      },
      {
        name: 'Chrono Awakening',
        tag: 'Passive',
        levelLabel: masteryLocked ? 'Lv.20' : 'Lv.1',
        description: masteryLocked
          ? 'Terbuka saat hero mencapai Lv.20 untuk meningkatkan seluruh stat dasar.'
          : 'Meningkatkan efektivitas Ultimate dan sinergi formasi tim.',
        locked: masteryLocked,
      },
    ];
  }

  private showSkillTooltip(
    cx: number,
    bottomY: number,
    skill: SkillSlotInfo,
    accentHex: string,
  ): void {
    this.hideSkillTooltip();
    const w = 310;
    const h = 104;
    const clampedX = Phaser.Math.Clamp(cx, 668 + w / 2, 1200 - w / 2);
    const cy = bottomY - h / 2;

    const tip = this.add.container(0, 0).setDepth(120);
    drawRpgPanel(this, clampedX, cy, w, h, {
      fill: 0x0b1222,
      fillAlpha: 0.98,
      shadeColor: 0x050914,
      borderColor: 0x60a5fa,
      borderWidth: 1.5,
      radius: 10,
      corners: true,
      container: tip,
    });

    tip.add(
      this.add
        .text(clampedX - w / 2 + 14, cy - 32, skill.name, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '14px',
          fontStyle: 'bold',
          color: '#ffffff',
        })
        .setOrigin(0, 0.5),
    );

    tip.add(
      this.add
        .text(clampedX + w / 2 - 14, cy - 32, `${skill.tag} · ${skill.levelLabel}`, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '11px',
          fontStyle: 'bold',
          color: skill.locked ? '#94a3b8' : accentHex,
        })
        .setOrigin(1, 0.5),
    );

    tip.add(
      this.add
        .text(clampedX - w / 2 + 14, cy + 8, skill.description, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '12px',
          color: '#cbd5e1',
          wordWrap: { width: w - 28 },
        })
        .setOrigin(0, 0.5),
    );

    this.tooltipContainer = tip;
  }

  private hideSkillTooltip(): void {
    if (this.tooltipContainer) {
      this.tooltipContainer.destroy();
      this.tooltipContainer = undefined;
    }
  }

  // ---------------------------------------------------------------------------
  // 4B. FORMATION & ROSTER TAB VIEW (Inside Right Inspector Panel)
  // ---------------------------------------------------------------------------
  private renderFormationAndRosterView(root: Phaser.GameObjects.Container): void {
    const heroMap = new Map(this.gameData.heroes.heroes.map((h) => [h.id, h]));
    const rarityMap = new Map(this.gameData.rarity.rarities.map((r) => [r.id, r]));
    const elementMap = new Map(this.gameData.elements.elements.map((e) => [e.id, e]));
    const slotMap = new Map(this.saveData.formation.map((f) => [f.slot, f.heroId]));

    // --- Top half: Formasi Tim (Depan 2 · Belakang 3) ---
    root.add(
      this.add
        .text(678, 102, 'Formasi Tim (Depan 2 · Belakang 3)', {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '15px',
          fontStyle: 'bold',
          color: '#ffd166',
        })
        .setOrigin(0, 0.5),
    );

    if (this.selectedHeroId) {
      const selectedDef = heroMap.get(this.selectedHeroId);
      const slotLabel =
        this.selectedSlot < 2 ? `Depan ${this.selectedSlot + 1}` : `Belakang ${this.selectedSlot - 1}`;
      createRpgButton(
        this,
        1112,
        102,
        164,
        28,
        selectedDef ? `Pasang ${selectedDef.nama} → ${slotLabel}` : `Pasang: ${slotLabel}`,
        {
          variant: 'primary',
          fontSize: '11px',
          radius: 14,
          container: root,
          onClick: () => {
            if (this.selectedHeroId) {
              this.assignHeroToSelectedSlot(this.selectedHeroId);
            }
          },
        },
      );
    }

    const slotCoords = [
      { slot: 0, x: 1064, y: 154, tag: 'Depan 1' },
      { slot: 1, x: 1064, y: 214, tag: 'Depan 2' },
      { slot: 2, x: 804, y: 140, tag: 'Belakang 1' },
      { slot: 3, x: 804, y: 192, tag: 'Belakang 2' },
      { slot: 4, x: 804, y: 244, tag: 'Belakang 3' },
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

      drawRpgPanel(this, sc.x, sc.y, 240, 44, {
        fill: isSelectedSlot ? 0x1f2d4a : 0x151d30,
        borderColor: isSelectedSlot ? 0xffd166 : 0x3b4a66,
        borderWidth: isSelectedSlot ? 2 : 1,
        radius: 8,
        shadow: false,
        container: root,
      });

      const heroKey = heroDef ? `hero-${heroDef.id}` : '';
      if (heroDef && this.textures.exists(heroKey)) {
        const img = this.add.image(sc.x - 98, sc.y, heroKey);
        img.setScale(34 / img.frame.height);
        root.add(img);
      } else {
        const dotGfx = this.add.graphics();
        dotGfx.fillStyle(elColor, 1);
        dotGfx.fillCircle(sc.x - 98, sc.y, 12);
        if (heroDef) {
          drawElementalCrest(dotGfx, heroDef.element, sc.x - 98, sc.y, 7, 0xffffff);
        }
        root.add(dotGfx);
      }

      root.add(
        this.add
          .text(sc.x - 78, sc.y - 7, heroDef ? heroDef.nama : '(Kosong)', {
            fontFamily: 'system-ui, sans-serif',
            fontSize: '13px',
            fontStyle: 'bold',
            color: heroDef ? '#ffffff' : '#64748b',
          })
          .setOrigin(0, 0.5),
      );
      root.add(
        this.add
          .text(sc.x - 78, sc.y + 9, heroDef ? `${sc.tag} · ${heroDef.role}` : sc.tag, {
            fontFamily: 'system-ui, sans-serif',
            fontSize: '10px',
            color: '#94a3b8',
          })
          .setOrigin(0, 0.5),
      );

      const hit = this.add
        .rectangle(sc.x, sc.y, 240, 44, 0x000000, 0)
        .setInteractive({ useHandCursor: true, dropZone: true });
      hit.setData('formationSlot', sc.slot);
      hit.on('pointerdown', () => {
        this.selectedSlot = sc.slot;
        if (assignedHeroId) {
          this.selectedHeroId = assignedHeroId;
        }
        this.rebuildUI();
      });
      root.add(hit);
    }

    // Divider
    const div = this.add.graphics();
    div.lineStyle(1, 0x334155, 0.75);
    div.lineBetween(676, 276, 1194, 276);
    root.add(div);

    // --- Compact Filter Rows ---
    const makeCompactFilter = <T extends string>(
      y: number,
      label: string,
      options: { id: T; text: string }[],
      active: T,
      onSelect: (val: T) => void,
    ) => {
      root.add(
        this.add
          .text(678, y, label, {
            fontFamily: 'system-ui, sans-serif',
            fontSize: '11px',
            fontStyle: 'bold',
            color: '#94a3b8',
          })
          .setOrigin(0, 0.5),
      );

      let x = 728;
      for (const opt of options) {
        const w = Math.max(46, opt.text.length * 6.8 + 12);
        const isOn = opt.id === active;
        createRpgButton(this, x + w / 2, y, w, 21, opt.text, {
          variant: isOn ? 'gold' : 'neutral',
          fontSize: '10px',
          radius: 5,
          container: root,
          onClick: () => {
            this.rosterPage = 0;
            onSelect(opt.id);
            this.rebuildUI();
          },
        });
        x += w + 4;
      }
    };

    makeCompactFilter(
      294,
      'Elemen:',
      [
        { id: 'all' as const, text: 'Semua' },
        ...this.gameData.elements.elements.map((e) => ({
          id: e.id as ElementId | 'all',
          text: e.nama,
        })),
      ],
      this.elementFilter,
      (v) => {
        this.elementFilter = v;
      },
    );

    makeCompactFilter(
      320,
      'Role:',
      [
        { id: 'all' as const, text: 'Semua' },
        ...this.gameData.roles.roles.map((r) => ({
          id: r.id as RoleId | 'all',
          text: r.nama,
        })),
      ],
      this.roleFilter,
      (v) => {
        this.roleFilter = v;
      },
    );

    makeCompactFilter(
      346,
      'Rarity:',
      [
        { id: 'all' as const, text: 'Semua' },
        ...this.gameData.rarity.rarities.map((r) => ({
          id: r.id as RarityId | 'all',
          text: r.nama,
        })),
      ],
      this.rarityFilter,
      (v) => {
        this.rarityFilter = v;
      },
    );

    // --- Filtered Hero Roster Grid (3x3 per page) ---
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
      root.add(
        this.add
          .text(935, 470, 'Tidak ada hero yang sesuai filter.', {
            fontFamily: 'system-ui, sans-serif',
            fontSize: '14px',
            color: '#94a3b8',
          })
          .setOrigin(0.5),
      );
      return;
    }

    const pageSize = 9;
    const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
    this.rosterPage = Phaser.Math.Clamp(this.rosterPage, 0, totalPages - 1);
    const pageItems = filtered.slice(
      this.rosterPage * pageSize,
      (this.rosterPage + 1) * pageSize,
    );

    const cardW = 166;
    const cardH = 68;
    const gapX = 10;
    const gapY = 8;
    const startX = 678 + cardW / 2;
    const startY = 370 + cardH / 2;

    pageItems.forEach(({ owned, def }, idx) => {
      const col = idx % 3;
      const row = Math.floor(idx / 3);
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

      drawRpgPanel(this, x, y, cardW, cardH, {
        fill: isSelected ? 0x22304d : 0x151c2c,
        borderColor: isSelected ? 0xffd166 : rarityColor,
        borderWidth: isSelected ? 2 : 1.2,
        radius: 8,
        shadow: false,
        container: root,
      });

      const heroKey = `hero-${def.id}`;
      if (this.textures.exists(heroKey)) {
        const img = this.add.image(x - 58, y, heroKey);
        img.setScale(44 / img.frame.height);
        root.add(img);
      } else {
        const crestGfx = this.add.graphics();
        crestGfx.fillStyle(elColor, 0.25);
        crestGfx.fillCircle(x - 58, y, 16);
        crestGfx.lineStyle(1.5, elColor, 0.9);
        crestGfx.strokeCircle(x - 58, y, 16);
        drawElementalCrest(crestGfx, def.element, x - 58, y, 9, elColor);
        root.add(crestGfx);
      }

      root.add(
        this.add
          .text(x - 35, y - 16, def.nama, {
            fontFamily: 'system-ui, sans-serif',
            fontSize: '13px',
            fontStyle: 'bold',
            color: '#ffffff',
          })
          .setOrigin(0, 0.5),
      );
      root.add(
        this.add
          .text(x - 35, y + 1, `Lv.${owned.level} · ${def.role}`, {
            fontFamily: 'system-ui, sans-serif',
            fontSize: '10px',
            color: '#cbd5e1',
          })
          .setOrigin(0, 0.5),
      );

      const pwr = calculateHeroPower(owned, this.gameData);
      root.add(
        this.add
          .text(x - 35, y + 17, `Pwr ${pwr.toLocaleString('id-ID')}`, {
            fontFamily: 'system-ui, sans-serif',
            fontSize: '11px',
            fontStyle: 'bold',
            color: '#ffd166',
          })
          .setOrigin(0, 0.5),
      );

      if (inFormationSet.has(def.id)) {
        root.add(
          this.add
            .text(x + cardW / 2 - 6, y - cardH / 2 + 10, 'TIM', {
              fontFamily: 'system-ui, sans-serif',
              fontSize: '9px',
              fontStyle: 'bold',
              color: '#06281e',
              backgroundColor: '#06d6a0',
              padding: { x: 4, y: 1 },
            })
            .setOrigin(1, 0.5),
        );
      }

      const hit = this.add
        .rectangle(x, y, cardW, cardH, 0x000000, 0)
        .setInteractive({ useHandCursor: true });
      hit.setData('dragHero', { id: def.id, nama: def.nama, key: heroKey });
      this.input.setDraggable(hit);
      let wasDragged = false;
      hit.on('dragstart', () => {
        wasDragged = true;
      });
      hit.on('pointerup', () => {
        if (!wasDragged) {
          this.selectedHeroId = def.id;
          this.rebuildUI();
        }
        wasDragged = false;
      });
      root.add(hit);
    });

    // Drag-and-drop hero cards directly onto Team Formation slots
    this.input.off('dragstart');
    this.input.off('drag');
    this.input.off('drop');
    this.input.off('dragend');
    this.input.dragDistanceThreshold = 8;

    let dragGhost: Phaser.GameObjects.Container | undefined;
    this.input.on(
      'dragstart',
      (
        pointer: Phaser.Input.Pointer,
        gameObject: Phaser.GameObjects.GameObject,
      ) => {
        const info = gameObject.getData('dragHero') as
          | { id: string; nama: string; key: string }
          | undefined;
        if (!info) return;
        dragGhost?.destroy();
        dragGhost = this.add.container(pointer.x, pointer.y).setDepth(150);
        const bg = drawRpgPanel(this, 0, 0, 128, 52, {
          fill: 0x1e293b,
          borderColor: 0xffd166,
          borderWidth: 2,
          radius: 10,
          shadow: true,
        });
        dragGhost.add(bg);
        if (this.textures.exists(info.key)) {
          const img = this.add.image(-38, 0, info.key);
          img.setScale(42 / img.frame.height);
          dragGhost.add(img);
        }
        dragGhost.add(
          this.add
            .text(-14, 0, info.nama, {
              fontFamily: 'system-ui, sans-serif',
              fontSize: '13px',
              fontStyle: 'bold',
              color: '#ffd166',
            })
            .setOrigin(0, 0.5),
        );
      },
    );

    this.input.on('drag', (pointer: Phaser.Input.Pointer) => {
      if (dragGhost) {
        dragGhost.setPosition(pointer.x, pointer.y);
      }
    });

    this.input.on(
      'drop',
      (
        _pointer: Phaser.Input.Pointer,
        gameObject: Phaser.GameObjects.GameObject,
        dropZone: Phaser.GameObjects.GameObject,
      ) => {
        const info = gameObject.getData('dragHero') as
          | { id: string; nama: string; key: string }
          | undefined;
        const slot = dropZone.getData('formationSlot') as number | undefined;
        dragGhost?.destroy();
        dragGhost = undefined;
        if (!info || slot === undefined) return;
        this.selectedSlot = slot;
        this.selectedHeroId = info.id;
        this.assignHeroToSlot(info.id, slot);
        this.showToast(`${info.nama} dipasang ke formasi!`);
      },
    );

    this.input.on('dragend', () => {
      dragGhost?.destroy();
      dragGhost = undefined;
    });

    if (totalPages > 1) {
      createRpgButton(this, 860, 602, 48, 24, '<', {
        variant: 'neutral',
        disabled: this.rosterPage === 0,
        fontSize: '12px',
        radius: 6,
        container: root,
        onClick: () => {
          this.rosterPage = Math.max(0, this.rosterPage - 1);
          this.rebuildUI();
        },
      });
      root.add(
        this.add
          .text(935, 602, `Hal ${this.rosterPage + 1}/${totalPages}`, {
            fontFamily: 'system-ui, sans-serif',
            fontSize: '11px',
            color: '#94a3b8',
          })
          .setOrigin(0.5),
      );
      createRpgButton(this, 1010, 602, 48, 24, '>', {
        variant: 'neutral',
        disabled: this.rosterPage >= totalPages - 1,
        fontSize: '12px',
        radius: 6,
        container: root,
        onClick: () => {
          this.rosterPage = Math.min(totalPages - 1, this.rosterPage + 1);
          this.rebuildUI();
        },
      });
    }
  }

  // ---------------------------------------------------------------------------
  // EXISTING FORMATION & TOAST LOGIC
  // ---------------------------------------------------------------------------
  private assignHeroToSelectedSlot(heroId: string): void {
    this.assignHeroToSlot(heroId, this.selectedSlot);
  }

  private assignHeroToSlot(heroId: string, targetSlot: number): void {
    const existingForHero = this.saveData.formation.find((f) => f.heroId === heroId);
    const existingAtTarget = this.saveData.formation.find(
      (f) => f.slot === targetSlot,
    );

    let nextFormation = this.saveData.formation.filter(
      (f) => f.slot !== targetSlot && f.heroId !== heroId,
    );

    nextFormation.push({ heroId, slot: targetSlot });

    // Swap if hero was in another slot and target slot had a hero
    if (existingForHero && existingAtTarget && existingForHero.slot !== targetSlot) {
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
