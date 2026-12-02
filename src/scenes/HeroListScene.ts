import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, SceneKey } from '../core/constants';
import { calculateHeroPower } from '../core/powerCalculator';
import { loadGameData } from '../data/loader';
import type {
  ElementId,
  GameDataBundle,
  HeroDef,
  RoleId,
} from '../data/types';
import { loadSave, type OwnedHeroSave, type SaveData } from '../save/saveManager';
import { createBottomNavBar } from '../ui/SceneNav';
import { createRpgButton, drawRpgPanel } from '../ui/rpgPrimitives';
import {
  heroNavigationState,
  type HeroSortKey,
} from '../ui/heroNavigationState';
import {
  createHeroCardPortrait,
  drawElementalCrest,
  drawRoleIcon,
  drawStarRow,
  getElementPalette,
  getRarityVisual,
} from '../ui/heroShowcaseArtwork';

interface GridEntry {
  def: HeroDef;
  owned: OwnedHeroSave | undefined;
  power: number;
  rarityRank: number;
  elementRank: number;
}

const SORT_LABELS: Record<HeroSortKey, string> = {
  rarity: 'Rarity',
  power: 'Power',
  level: 'Level',
  element: 'Elemen',
};

const SORT_ORDER: HeroSortKey[] = ['rarity', 'power', 'level', 'element'];

export class HeroListScene extends Phaser.Scene {
  private saveData!: SaveData;
  private gameData!: GameDataBundle;

  private rootContainer?: Phaser.GameObjects.Container;
  private gridContainer?: Phaser.GameObjects.Container;
  private gridMaskGfx?: Phaser.GameObjects.Graphics;
  private scrollThumb?: Phaser.GameObjects.Graphics;
  private toastText?: Phaser.GameObjects.Text;

  private maxScrollY = 0;
  private readonly gridLeft = 108;
  private readonly gridTop = 144;
  private readonly gridWidth = 1146;
  private readonly gridHeight = 482;

  private isDraggingGrid = false;
  private dragStartY = 0;
  private dragStartScrollY = 0;
  private dragMoved = false;

  constructor() {
    super(SceneKey.HeroList);
  }

  create(): void {
    this.saveData = loadSave();
    this.gameData = loadGameData();

    this.renderBackdrop();
    this.setupScrollInput();
    this.rebuildUI();
    createBottomNavBar(this, 'Hero');

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.input.off('wheel', this.onWheel, this);
    });
  }

  private renderBackdrop(): void {
    const bg = this.add.graphics();
    bg.fillGradientStyle(0x090e1a, 0x0b1222, 0x10192e, 0x0b1120, 1);
    bg.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

    // Soft radial top glow
    bg.fillStyle(0x1d4ed8, 0.06);
    bg.fillCircle(GAME_WIDTH * 0.55, 210, 340);
  }

  private setupScrollInput(): void {
    this.input.on('wheel', this.onWheel, this);

    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (
        pointer.x >= this.gridLeft &&
        pointer.x <= this.gridLeft + this.gridWidth &&
        pointer.y >= this.gridTop &&
        pointer.y <= this.gridTop + this.gridHeight
      ) {
        this.isDraggingGrid = true;
        this.dragStartY = pointer.y;
        this.dragStartScrollY = heroNavigationState.scrollY;
        this.dragMoved = false;
      }
    });

    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      if (!this.isDraggingGrid || !pointer.isDown) return;
      const dy = pointer.y - this.dragStartY;
      if (Math.abs(dy) > 8) {
        this.dragMoved = true;
      }
      if (this.dragMoved) {
        this.applyScroll(this.dragStartScrollY - dy);
      }
    });

    this.input.on('pointerup', () => {
      this.isDraggingGrid = false;
    });
  }

  private onWheel(
    pointer: Phaser.Input.Pointer,
    _gameObjects: Phaser.GameObjects.GameObject[],
    _deltaX: number,
    deltaY: number,
  ): void {
    if (
      pointer.x >= this.gridLeft &&
      pointer.x <= this.gridLeft + this.gridWidth &&
      pointer.y >= this.gridTop &&
      pointer.y <= this.gridTop + this.gridHeight
    ) {
      this.applyScroll(heroNavigationState.scrollY + deltaY * 0.55);
    }
  }

  private applyScroll(nextScrollY: number): void {
    heroNavigationState.scrollY = Phaser.Math.Clamp(nextScrollY, 0, this.maxScrollY);
    if (this.gridContainer) {
      this.gridContainer.y = this.gridTop - heroNavigationState.scrollY;
    }
    this.updateScrollbar();
  }

  private rebuildUI(): void {
    if (this.rootContainer) {
      this.rootContainer.destroy();
    }
    if (this.gridMaskGfx) {
      this.gridMaskGfx.destroy();
    }
    this.rootContainer = this.add.container(0, 0);

    this.renderHeader(this.rootContainer);
    this.renderElementRail(this.rootContainer);
    this.renderTopFilterAndTabBar(this.rootContainer);
    this.renderHeroGrid(this.rootContainer);
  }

  // ---------------------------------------------------------------------------
  // 1. HEADER BAR
  // ---------------------------------------------------------------------------
  private renderHeader(root: Phaser.GameObjects.Container): void {
    const bar = this.add.graphics();
    bar.fillStyle(0x0b101d, 0.95);
    bar.fillRect(0, 0, GAME_WIDTH, 60);
    bar.lineStyle(1, 0x334155, 0.85);
    bar.lineBetween(0, 60, GAME_WIDTH, 60);
    root.add(bar);

    // Angled back button (`← Lobby`)
    this.createAngledButton(root, 20, 12, 124, 36, '← Lobby', () => {
      this.scene.start(SceneKey.Lobby);
    });

    // Title
    root.add(
      this.add
        .text(164, 30, 'Daftar Hero', {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '22px',
          fontStyle: 'bold',
          color: '#ffd166',
        })
        .setOrigin(0, 0.5),
    );

    // Owned / Total Counter Pill
    const ownedCount = this.saveData.heroes.length;
    const totalCount = this.gameData.heroes.heroes.length;
    drawRpgPanel(this, 338, 30, 74, 28, {
      fill: 0x162138,
      borderColor: 0x4b628a,
      borderWidth: 1,
      radius: 14,
      shadow: false,
      container: root,
    });
    root.add(
      this.add
        .text(338, 30, `${ownedCount}/${totalCount}`, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '13px',
          fontStyle: 'bold',
          color: '#e2e8f0',
        })
        .setOrigin(0.5),
    );

    // Resource Pills: Gold (+), Gem, Ticket
    this.drawResourcePill(
      root,
      786,
      30,
      166,
      34,
      0xffd166,
      () => {
        if (this.textures.exists('gold-icon')) {
          return this.add.image(720, 30, 'gold-icon').setDisplaySize(22, 22);
        }
        const g = this.add.graphics();
        g.fillStyle(0xffd166, 1);
        g.fillCircle(720, 30, 9);
        return g;
      },
      this.saveData.currencies.gold.toLocaleString('id-ID'),
      true,
      () => this.scene.start(SceneKey.Shop),
    );

    this.drawResourcePill(
      root,
      966,
      30,
      146,
      34,
      0x38bdf8,
      () => {
        if (this.textures.exists('gem-icon')) {
          return this.add.image(910, 30, 'gem-icon').setDisplaySize(22, 22);
        }
        const g = this.add.graphics();
        g.fillStyle(0x38bdf8, 1);
        g.fillCircle(910, 30, 9);
        return g;
      },
      this.saveData.currencies.gem.toLocaleString('id-ID'),
      false,
    );

    this.drawResourcePill(
      root,
      1144,
      30,
      154,
      34,
      0xa78bfa,
      () => {
        if (this.textures.exists('ticket-icon')) {
          return this.add.image(1086, 30, 'ticket-icon').setDisplaySize(22, 22);
        }
        const g = this.add.graphics();
        g.fillStyle(0xa78bfa, 1);
        g.fillRoundedRect(1077, 23, 18, 14, 3);
        return g;
      },
      this.saveData.currencies.gachaTicket.toLocaleString('id-ID'),
      false,
    );
  }

  private createAngledButton(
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

    root.add(createIcon());

    const textOffset = hasPlusButton ? -6 : 10;
    root.add(
      this.add
        .text(cx + textOffset, cy, valueText, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '13px',
          fontStyle: 'bold',
          color: '#f8fafc',
        })
        .setOrigin(0.5),
    );

    if (hasPlusButton && onPlusClick) {
      const plusX = cx + w / 2 - 16;
      const plusGfx = this.add.graphics();
      plusGfx.fillStyle(accentColor, 0.92);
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
  // 2. VERTICAL ELEMENT RAIL (Left Edge)
  // ---------------------------------------------------------------------------
  private renderElementRail(root: Phaser.GameObjects.Container): void {
    drawRpgPanel(this, 53, 349, 82, 554, {
      fill: 0x0d1424,
      fillAlpha: 0.92,
      shadeColor: 0x080c17,
      borderColor: 0x2f3e59,
      borderWidth: 1,
      radius: 12,
      shadow: false,
      container: root,
    });

    const items: { id: ElementId | 'all'; nama: string }[] = [
      { id: 'all', nama: 'Semua' },
      ...this.gameData.elements.elements.map((e) => ({ id: e.id, nama: e.nama })),
    ];

    const startY = 106;
    const stepY = 68;

    items.forEach((item, idx) => {
      const cy = startY + idx * stepY;
      const cx = 53;
      const isOn = heroNavigationState.elementFilter === item.id;
      const pal = item.id === 'all' ? null : getElementPalette(item.id, this.gameData);
      const activeColor = pal ? pal.main : 0xffd166;

      const btnGfx = this.add.graphics();
      const drawItem = (hovered: boolean) => {
        btnGfx.clear();
        btnGfx.fillStyle(
          isOn ? 0x1e2c4a : hovered ? 0x18233b : 0x111827,
          isOn ? 0.98 : 0.78,
        );
        btnGfx.fillRoundedRect(cx - 32, cy - 28, 64, 56, 10);
        btnGfx.lineStyle(
          isOn ? 2 : 1,
          isOn ? activeColor : hovered ? 0x64748b : 0x2a364d,
          isOn ? 1 : 0.7,
        );
        btnGfx.strokeRoundedRect(cx - 32, cy - 28, 64, 56, 10);

        if (item.id === 'all') {
          btnGfx.lineStyle(2, isOn ? 0xffd166 : 0x94a3b8, 0.95);
          btnGfx.strokeCircle(cx, cy - 7, 10);
          btnGfx.fillStyle(isOn ? 0xffd166 : 0x94a3b8, 0.95);
          btnGfx.fillCircle(cx, cy - 7, 4);
        } else {
          drawElementalCrest(
            btnGfx,
            item.id,
            cx,
            cy - 7,
            10,
            isOn ? activeColor : (pal?.main ?? 0x94a3b8),
          );
        }
      };
      drawItem(false);
      root.add(btnGfx);

      root.add(
        this.add
          .text(cx, cy + 16, item.nama, {
            fontFamily: 'system-ui, sans-serif',
            fontSize: '10px',
            fontStyle: isOn ? 'bold' : 'normal',
            color: isOn ? '#ffffff' : '#94a3b8',
          })
          .setOrigin(0.5),
      );

      const hit = this.add
        .rectangle(cx, cy, 66, 58, 0x000000, 0)
        .setInteractive({ useHandCursor: true });
      hit.on('pointerover', () => drawItem(true));
      hit.on('pointerout', () => drawItem(false));
      hit.on('pointerdown', () => {
        heroNavigationState.elementFilter = item.id;
        heroNavigationState.scrollY = 0;
        this.rebuildUI();
      });
      root.add(hit);
    });
  }

  // ---------------------------------------------------------------------------
  // 3. TOP FILTER CHIPS (Role, Rarity, Sort) & LIST/GALLERY TABS
  // ---------------------------------------------------------------------------
  private renderTopFilterAndTabBar(root: Phaser.GameObjects.Container): void {
    // Row 1 (y: 84): Role Filter Chips + Sort Cycle Button + List/Gallery Tabs
    let rx = 112;
    const roleOptions: { id: RoleId | 'all'; text: string }[] = [
      { id: 'all', text: 'Semua Role' },
      ...this.gameData.roles.roles.map((r) => ({ id: r.id, text: r.nama })),
    ];

    for (const opt of roleOptions) {
      const w = Math.max(66, opt.text.length * 7.2 + 18);
      const isOn = heroNavigationState.roleFilter === opt.id;
      createRpgButton(this, rx + w / 2, 84, w, 28, opt.text, {
        variant: isOn ? 'primary' : 'neutral',
        fontSize: '11px',
        radius: 14,
        container: root,
        onClick: () => {
          heroNavigationState.roleFilter = opt.id;
          heroNavigationState.scrollY = 0;
          this.rebuildUI();
        },
      });
      rx += w + 6;
    }

    // Sort Button
    const sortLabel = `Urut: ${SORT_LABELS[heroNavigationState.sortBy]}`;
    createRpgButton(this, 904, 84, 128, 28, sortLabel, {
      variant: 'amber',
      fontSize: '11px',
      radius: 14,
      container: root,
      onClick: () => {
        const curIdx = SORT_ORDER.indexOf(heroNavigationState.sortBy);
        heroNavigationState.sortBy = SORT_ORDER[(curIdx + 1) % SORT_ORDER.length];
        heroNavigationState.scrollY = 0;
        this.rebuildUI();
      },
    });

    // Top-Right Mode Tabs: List | Gallery
    const tabs: { id: 'list' | 'gallery'; label: string; x: number }[] = [
      { id: 'list', label: 'List', x: 1094 },
      { id: 'gallery', label: 'Gallery', x: 1200 },
    ];
    for (const t of tabs) {
      const isOn = heroNavigationState.tab === t.id;
      createRpgButton(this, t.x, 84, 98, 30, t.label, {
        variant: isOn ? 'gold' : 'neutral',
        fontSize: '12px',
        radius: 8,
        container: root,
        onClick: () => {
          if (heroNavigationState.tab !== t.id) {
            heroNavigationState.tab = t.id;
            heroNavigationState.scrollY = 0;
            this.rebuildUI();
          }
        },
      });
    }

    // Row 2 (y: 118): Rarity Colored Chips (from rarity.json)
    root.add(
      this.add
        .text(112, 118, 'Rarity:', {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '12px',
          fontStyle: 'bold',
          color: '#94a3b8',
        })
        .setOrigin(0, 0.5),
    );

    let cx = 166;
    const allRarOn = heroNavigationState.rarityFilter === 'all';
    this.createRarityChip(root, cx, 118, 66, 'Semua', 0x64748b, '#e2e8f0', allRarOn, () => {
      heroNavigationState.rarityFilter = 'all';
      heroNavigationState.scrollY = 0;
      this.rebuildUI();
    });
    cx += 74;

    for (const rar of this.gameData.rarity.rarities) {
      const vis = getRarityVisual(rar.id, this.gameData);
      const isOn = heroNavigationState.rarityFilter === rar.id;
      const chipW = Math.max(82, vis.nama.length * 7.5 + 30);
      this.createRarityChip(
        root,
        cx,
        118,
        chipW,
        `${vis.stars}★ ${vis.nama}`,
        vis.color,
        vis.colorHex,
        isOn,
        () => {
          heroNavigationState.rarityFilter = rar.id;
          heroNavigationState.scrollY = 0;
          this.rebuildUI();
        },
      );
      cx += chipW + 8;
    }
  }

  private createRarityChip(
    root: Phaser.GameObjects.Container,
    left: number,
    cy: number,
    w: number,
    label: string,
    colorNum: number,
    colorHex: string,
    isActive: boolean,
    onClick: () => void,
  ): void {
    const gfx = this.add.graphics();
    const h = 24;
    const drawChip = (hovered: boolean) => {
      gfx.clear();
      gfx.fillStyle(isActive ? colorNum : hovered ? 0x1e293b : 0x121929, isActive ? 0.28 : 0.92);
      gfx.fillRoundedRect(left, cy - h / 2, w, h, 12);
      gfx.lineStyle(isActive ? 2 : 1, colorNum, isActive ? 1 : hovered ? 0.85 : 0.55);
      gfx.strokeRoundedRect(left, cy - h / 2, w, h, 12);
    };
    drawChip(false);

    const txt = this.add
      .text(left + w / 2, cy, label, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '11px',
        fontStyle: 'bold',
        color: isActive ? '#ffffff' : colorHex,
      })
      .setOrigin(0.5);

    const hit = this.add
      .rectangle(left + w / 2, cy, w, h, 0x000000, 0)
      .setInteractive({ useHandCursor: true });
    hit.on('pointerover', () => drawChip(true));
    hit.on('pointerout', () => drawChip(false));
    hit.on('pointerdown', onClick);

    root.add([gfx, txt, hit]);
  }

  // ---------------------------------------------------------------------------
  // 4. SCROLLABLE HERO CARD GRID
  // ---------------------------------------------------------------------------
  private renderHeroGrid(root: Phaser.GameObjects.Container): void {
    const ownedMap = new Map(this.saveData.heroes.map((h) => [h.heroId, h]));
    const rarityOrder = new Map(
      this.gameData.rarity.rarities.map((r, i) => [r.id, i]),
    );
    const elementOrder = new Map(
      this.gameData.elements.elements.map((e, i) => [e.id, i]),
    );
    const formationMap = new Map(
      this.saveData.formation.map((f) => [f.heroId, f.slot]),
    );

    const sourceHeroes =
      heroNavigationState.tab === 'list'
        ? this.gameData.heroes.heroes.filter((h) => ownedMap.has(h.id))
        : this.gameData.heroes.heroes;

    const entries: GridEntry[] = [];
    for (const def of sourceHeroes) {
      if (
        heroNavigationState.elementFilter !== 'all' &&
        def.element !== heroNavigationState.elementFilter
      ) {
        continue;
      }
      if (
        heroNavigationState.roleFilter !== 'all' &&
        def.role !== heroNavigationState.roleFilter
      ) {
        continue;
      }
      if (
        heroNavigationState.rarityFilter !== 'all' &&
        def.rarity !== heroNavigationState.rarityFilter
      ) {
        continue;
      }
      const owned = ownedMap.get(def.id);
      const power = owned ? calculateHeroPower(owned, this.gameData) : 0;
      entries.push({
        def,
        owned,
        power,
        rarityRank: rarityOrder.get(def.rarity) ?? 0,
        elementRank: elementOrder.get(def.element) ?? 0,
      });
    }

    // Default sort: Highest Rarity first, then Highest Power
    entries.sort((a, b) => {
      if (heroNavigationState.sortBy === 'rarity') {
        if (b.rarityRank !== a.rarityRank) return b.rarityRank - a.rarityRank;
        if (b.power !== a.power) return b.power - a.power;
        return a.def.nama.localeCompare(b.def.nama);
      }
      if (heroNavigationState.sortBy === 'power') {
        if (b.power !== a.power) return b.power - a.power;
        return b.rarityRank - a.rarityRank;
      }
      if (heroNavigationState.sortBy === 'level') {
        const lvA = a.owned?.level ?? 0;
        const lvB = b.owned?.level ?? 0;
        if (lvB !== lvA) return lvB - lvA;
        return b.power - a.power;
      }
      // element
      if (a.elementRank !== b.elementRank) return a.elementRank - b.elementRank;
      return b.rarityRank - a.rarityRank;
    });

    // Save ordered owned hero IDs so HeroScene's « » buttons follow grid order
    heroNavigationState.orderedHeroIds = entries
      .filter((e) => Boolean(e.owned))
      .map((e) => e.def.id);

    if (entries.length === 0) {
      root.add(
        this.add
          .text(
            this.gridLeft + this.gridWidth / 2,
            this.gridTop + this.gridHeight / 2,
            'Tidak ada hero yang sesuai filter.',
            {
              fontFamily: 'system-ui, sans-serif',
              fontSize: '16px',
              color: '#94a3b8',
            },
          )
          .setOrigin(0.5),
      );
      this.maxScrollY = 0;
      return;
    }

    // Mask for grid-only vertical scrolling
    this.gridMaskGfx = this.make.graphics({ x: 0, y: 0 });
    this.gridMaskGfx.fillStyle(0xffffff, 1);
    this.gridMaskGfx.fillRect(
      this.gridLeft - 6,
      this.gridTop - 4,
      this.gridWidth + 12,
      this.gridHeight + 6,
    );
    const mask = this.gridMaskGfx.createGeometryMask();

    this.gridContainer = this.add.container(
      this.gridLeft,
      this.gridTop - heroNavigationState.scrollY,
    );
    this.gridContainer.setMask(mask);
    root.add(this.gridContainer);

    // Responsive column count: 6 columns at 1280px, 4-5 on smaller widths
    const viewW = this.scale.width || GAME_WIDTH;
    const cols = viewW <= 900 ? 4 : viewW <= 1080 ? 5 : 6;
    const gapX = 12;
    const gapY = 12;
    const cardW = Math.floor((this.gridWidth - (cols - 1) * gapX - 14) / cols);
    const cardH = 224;

    entries.forEach((entry, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const cx = col * (cardW + gapX) + cardW / 2;
      const cy = row * (cardH + gapY) + cardH / 2 + 4;

      this.renderHeroCard(
        this.gridContainer!,
        entry,
        cx,
        cy,
        cardW,
        cardH,
        formationMap.get(entry.def.id),
      );
    });

    const totalRows = Math.ceil(entries.length / cols);
    const contentHeight = totalRows * (cardH + gapY) + 12;
    this.maxScrollY = Math.max(0, contentHeight - this.gridHeight);
    this.applyScroll(heroNavigationState.scrollY);

    // Scrollbar track & thumb
    if (this.maxScrollY > 0) {
      const trackX = this.gridLeft + this.gridWidth - 4;
      const track = this.add.graphics();
      track.fillStyle(0x1e293b, 0.55);
      track.fillRoundedRect(trackX, this.gridTop, 5, this.gridHeight, 2.5);
      root.add(track);

      this.scrollThumb = this.add.graphics();
      root.add(this.scrollThumb);
      this.updateScrollbar();
    }
  }

  private updateScrollbar(): void {
    if (!this.scrollThumb || this.maxScrollY <= 0) return;
    const trackX = this.gridLeft + this.gridWidth - 4;
    const thumbH = Math.max(
      44,
      (this.gridHeight / (this.gridHeight + this.maxScrollY)) * this.gridHeight,
    );
    const ratio = heroNavigationState.scrollY / this.maxScrollY;
    const thumbY = this.gridTop + ratio * (this.gridHeight - thumbH);

    this.scrollThumb.clear();
    this.scrollThumb.fillStyle(0x60a5fa, 0.85);
    this.scrollThumb.fillRoundedRect(trackX, thumbY, 5, thumbH, 2.5);
  }

  private renderHeroCard(
    parent: Phaser.GameObjects.Container,
    entry: GridEntry,
    cx: number,
    cy: number,
    cardW: number,
    cardH: number,
    formationSlot: number | undefined,
  ): void {
    const { def, owned } = entry;
    const isOwned = Boolean(owned);
    const isSelected = isOwned && heroNavigationState.selectedHeroId === def.id;
    const rarVis = getRarityVisual(def.rarity, this.gameData);
    const elPal = getElementPalette(def.element, this.gameData);

    const card = this.add.container(cx, cy);
    parent.add(card);

    const frameGfx = this.add.graphics();
    card.add(frameGfx);

    const borderThickness =
      rarVis.stars >= 5 ? 2.5 : rarVis.stars >= 4 ? 2.2 : rarVis.stars >= 3 ? 1.8 : 1.3;

    const drawCardFrame = (hovered: boolean) => {
      frameGfx.clear();
      const left = -cardW / 2;
      const top = -cardH / 2;

      // Soft outer glow for Epic (4*) & Legend (5*) or hovered/selected
      if (isOwned && (rarVis.stars >= 4 || hovered || isSelected)) {
        const glowColor = isSelected ? 0xffffff : rarVis.glow;
        frameGfx.lineStyle(6, glowColor, rarVis.stars === 5 ? 0.28 : 0.18);
        frameGfx.strokeRoundedRect(left - 2, top - 2, cardW + 4, cardH + 4, 12);
      }

      // Gradient background (top -> bottom)
      if (isOwned) {
        frameGfx.fillGradientStyle(
          rarVis.bgTop,
          rarVis.bgTop,
          rarVis.bgBottom,
          rarVis.bgBottom,
          0.96,
        );
      } else {
        frameGfx.fillStyle(0x0b101b, 0.94);
      }
      frameGfx.fillRoundedRect(left, top, cardW, cardH, 10);

      // Border frame
      frameGfx.lineStyle(
        isSelected ? borderThickness + 0.8 : borderThickness,
        isSelected ? 0xffffff : rarVis.color,
        isOwned ? (hovered ? 1 : 0.88) : 0.32,
      );
      frameGfx.strokeRoundedRect(left, top, cardW, cardH, 10);

      // Ornamental corner accents for Rare+
      if (rarVis.stars >= 3) {
        const tick = 8;
        const inset = 5;
        frameGfx.lineStyle(1.4, rarVis.glow, isOwned ? 0.75 : 0.25);
        frameGfx.lineBetween(left + inset, top + inset, left + inset + tick, top + inset);
        frameGfx.lineBetween(left + inset, top + inset, left + inset, top + inset + tick);
        frameGfx.lineBetween(
          left + cardW - inset - tick,
          top + inset,
          left + cardW - inset,
          top + inset,
        );
        frameGfx.lineBetween(
          left + cardW - inset,
          top + inset,
          left + cardW - inset,
          top + inset + tick,
        );
      }
    };
    drawCardFrame(false);

    // Subtle repeating shimmer for Legend cards
    if (isOwned && rarVis.stars >= 5) {
      const shimmer = this.add.rectangle(-cardW / 2 + 12, 0, 26, cardH - 12, 0xffe58f, 0.08);
      card.add(shimmer);
      this.tweens.add({
        targets: shimmer,
        x: cardW / 2 - 12,
        alpha: 0.16,
        duration: 2400,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }

    // Top-left Element Icon + Top-right Role Icon
    const topIcons = this.add.graphics();
    topIcons.fillStyle(0x090e1a, 0.85);
    topIcons.fillCircle(-cardW / 2 + 18, -cardH / 2 + 18, 11);
    drawElementalCrest(
      topIcons,
      def.element,
      -cardW / 2 + 18,
      -cardH / 2 + 18,
      6.5,
      isOwned ? elPal.main : 0x475569,
    );

    topIcons.fillStyle(0x090e1a, 0.85);
    topIcons.fillCircle(cardW / 2 - 18, -cardH / 2 + 18, 11);
    drawRoleIcon(
      topIcons,
      def.role,
      cardW / 2 - 18,
      -cardH / 2 + 18,
      6,
      isOwned ? 0xe2e8f0 : 0x475569,
    );
    card.add(topIcons);

    // Formation Badge (`TIM · D1` / `TIM · B2`)
    if (isOwned && formationSlot !== undefined) {
      const tag = formationSlot < 2 ? `TIM · D${formationSlot + 1}` : `TIM · B${formationSlot - 1}`;
      card.add(
        this.add
          .text(0, -cardH / 2 + 16, tag, {
            fontFamily: 'system-ui, sans-serif',
            fontSize: '9px',
            fontStyle: 'bold',
            color: '#06281e',
            backgroundColor: '#06d6a0',
            padding: { x: 5, y: 2 },
          })
          .setOrigin(0.5),
      );
    }

    // Portrait Drop-in Container (`hero.artworkUrl` fallback)
    createHeroCardPortrait(this, card, def, isOwned, 0, -24, this.gameData);

    // Rarity Star Row (color matches rarity!)
    const starsGfx = this.add.graphics();
    drawStarRow(
      starsGfx,
      0,
      38,
      rarVis.stars,
      5,
      16,
      5.5,
      rarVis.color,
      isOwned ? 1 : 0.45,
    );
    card.add(starsGfx);

    // Hero Name
    card.add(
      this.add
        .text(0, 60, def.nama, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '15px',
          fontStyle: 'bold',
          color: isOwned ? '#ffffff' : '#94a3b8',
        })
        .setOrigin(0.5),
    );

    // Bottom meta: "Lv.X • Rarity" or "Belum dimiliki • Rarity"
    const bottomText = isOwned
      ? `Lv.${owned!.level} · ${rarVis.nama}`
      : `Belum dimiliki`;
    card.add(
      this.add
        .text(0, 82, bottomText, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '11px',
          fontStyle: 'bold',
          color: isOwned ? rarVis.colorHex : '#64748b',
        })
        .setOrigin(0.5),
    );

    if (!isOwned) {
      card.add(
        this.add
          .text(0, 98, rarVis.nama, {
            fontFamily: 'system-ui, sans-serif',
            fontSize: '10px',
            color: rarVis.colorHex,
          })
          .setAlpha(0.75)
          .setOrigin(0.5),
      );
    }

    // Interactive Hit Area
    const hit = this.add
      .rectangle(0, 0, cardW, cardH, 0x000000, 0)
      .setInteractive({ useHandCursor: isOwned });
    card.add(hit);

    hit.on('pointerover', () => {
      if (!isOwned) return;
      drawCardFrame(true);
      this.tweens.add({ targets: card, y: cy - 4, duration: 110, ease: 'Sine.easeOut' });
    });
    hit.on('pointerout', () => {
      if (!isOwned) return;
      drawCardFrame(false);
      this.tweens.add({ targets: card, y: cy, duration: 110, ease: 'Sine.easeOut' });
    });
    hit.on('pointerup', () => {
      if (this.dragMoved) return;
      if (!isOwned) {
        this.showToast(`${def.nama} belum dimiliki.`);
        return;
      }
      heroNavigationState.selectedHeroId = def.id;
      this.scene.start(SceneKey.Hero);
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
    this.time.delayedCall(1800, () => {
      if (this.toastText === txt) {
        txt.destroy();
        this.toastText = undefined;
      }
    });
  }
}
