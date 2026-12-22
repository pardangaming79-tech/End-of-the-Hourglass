import Phaser from 'phaser';
import type { ElementId, GameDataBundle, HeroDef, RarityId, RoleId } from '../data/types';

export interface ElementPalette {
  main: number;
  glow: number;
  dark: number;
  hex: string;
}

const ELEMENT_PALETTES: Record<ElementId, ElementPalette> = {
  api: { main: 0xef476f, glow: 0xff758f, dark: 0x5c1125, hex: '#ef476f' },
  daun: { main: 0x06d6a0, glow: 0x48f5c4, dark: 0x074d3a, hex: '#06d6a0' },
  tanah: { main: 0xb08968, glow: 0xddb892, dark: 0x473323, hex: '#b08968' },
  listrik: { main: 0xffd166, glow: 0xffe699, dark: 0x5e4914, hex: '#ffd166' },
  air: { main: 0x118ab2, glow: 0x48bfe3, dark: 0x093a4d, hex: '#118ab2' },
  cahaya: { main: 0xfff3b0, glow: 0xffffff, dark: 0x6b5f2a, hex: '#fff3b0' },
  dark: { main: 0x7b2cbf, glow: 0xb76ef0, dark: 0x311052, hex: '#7b2cbf' },
};

export function getElementPalette(elementId: ElementId, data?: GameDataBundle): ElementPalette {
  const base = ELEMENT_PALETTES[elementId] ?? ELEMENT_PALETTES.api;
  if (!data) return base;
  const elDef = data.elements.elements.find((e) => e.id === elementId);
  if (!elDef) return base;
  const main = Phaser.Display.Color.HexStringToColor(elDef.color).color;
  return { ...base, main, hex: elDef.color };
}

const RARITY_STARS: Record<RarityId, number> = {
  common: 1,
  uncommon: 2,
  rare: 3,
  epic: 4,
  legend: 5,
};

export function getRarityStarCount(rarityId: RarityId): number {
  return RARITY_STARS[rarityId] ?? 1;
}

export interface RarityVisual {
  id: RarityId;
  nama: string;
  stars: number;
  colorHex: string;
  color: number;
  glowHex: string;
  glow: number;
  bgTop: number;
  bgBottom: number;
}

/**
 * Reads rarity colors, glow, gradient tints, and star count from rarity.json.
 */
export function getRarityVisual(rarityId: RarityId, data: GameDataBundle): RarityVisual {
  const def = data.rarity.rarities.find((r) => r.id === rarityId);
  const colorHex = def?.colorHex ?? '#9aa5b1';
  const glowHex = def?.glowHex ?? colorHex;
  const bgTopHex = def?.bgTopHex ?? '#1a2232';
  const bgBottomHex = def?.bgBottomHex ?? '#0f1522';

  return {
    id: rarityId,
    nama: def?.nama ?? rarityId,
    stars: def?.stars ?? getRarityStarCount(rarityId),
    colorHex,
    color: Phaser.Display.Color.HexStringToColor(colorHex).color,
    glowHex,
    glow: Phaser.Display.Color.HexStringToColor(glowHex).color,
    bgTop: Phaser.Display.Color.HexStringToColor(bgTopHex).color,
    bgBottom: Phaser.Display.Color.HexStringToColor(bgBottomHex).color,
  };
}

/**
 * Draws a crisp vector elemental crest centered at (cx, cy).
 */
export function drawElementalCrest(
  gfx: Phaser.GameObjects.Graphics,
  elementId: ElementId,
  cx: number,
  cy: number,
  size: number,
  color: number,
): void {
  const s = size;
  gfx.fillStyle(color, 1);
  gfx.lineStyle(Math.max(1.5, s * 0.1), 0xffffff, 0.75);

  if (elementId === 'api') {
    // Flame
    gfx.fillTriangle(cx, cy - s, cx - s * 0.65, cy + s * 0.3, cx + s * 0.65, cy + s * 0.3);
    gfx.fillCircle(cx, cy + s * 0.35, s * 0.62);
    gfx.fillStyle(0xffffff, 0.45);
    gfx.fillTriangle(cx, cy - s * 0.45, cx - s * 0.3, cy + s * 0.4, cx + s * 0.3, cy + s * 0.4);
  } else if (elementId === 'daun') {
    // Leaf
    gfx.fillEllipse(cx, cy, s * 1.1, s * 1.7);
    gfx.fillTriangle(cx, cy - s * 1.05, cx - s * 0.45, cy - s * 0.35, cx + s * 0.45, cy - s * 0.35);
    gfx.lineStyle(Math.max(1.5, s * 0.12), 0x0b2920, 0.85);
    gfx.lineBetween(cx, cy - s * 0.75, cx, cy + s * 0.85);
    gfx.lineBetween(cx, cy - s * 0.1, cx - s * 0.35, cy - s * 0.35);
    gfx.lineBetween(cx, cy + s * 0.25, cx + s * 0.35, cy);
  } else if (elementId === 'tanah') {
    // Crystal / Mountain hex
    gfx.fillPoints(
      [
        new Phaser.Geom.Point(cx, cy - s),
        new Phaser.Geom.Point(cx + s * 0.78, cy - s * 0.25),
        new Phaser.Geom.Point(cx + s * 0.52, cy + s * 0.85),
        new Phaser.Geom.Point(cx - s * 0.52, cy + s * 0.85),
        new Phaser.Geom.Point(cx - s * 0.78, cy - s * 0.25),
      ],
      true,
    );
    gfx.lineStyle(1.5, 0xfff8eb, 0.5);
    gfx.lineBetween(cx, cy - s, cx, cy + s * 0.85);
  } else if (elementId === 'listrik') {
    // Lightning bolt
    gfx.fillPoints(
      [
        new Phaser.Geom.Point(cx + s * 0.2, cy - s),
        new Phaser.Geom.Point(cx - s * 0.55, cy + s * 0.08),
        new Phaser.Geom.Point(cx - s * 0.05, cy + s * 0.08),
        new Phaser.Geom.Point(cx - s * 0.25, cy + s),
        new Phaser.Geom.Point(cx + s * 0.58, cy - s * 0.12),
        new Phaser.Geom.Point(cx + s * 0.08, cy - s * 0.12),
      ],
      true,
    );
  } else if (elementId === 'air') {
    // Water droplet
    gfx.fillCircle(cx, cy + s * 0.28, s * 0.66);
    gfx.fillTriangle(cx, cy - s, cx - s * 0.62, cy + s * 0.16, cx + s * 0.62, cy + s * 0.16);
    gfx.fillStyle(0xffffff, 0.38);
    gfx.fillCircle(cx - s * 0.2, cy + s * 0.25, s * 0.18);
  } else if (elementId === 'cahaya') {
    // 4-point radiant star
    gfx.fillPoints(
      [
        new Phaser.Geom.Point(cx, cy - s),
        new Phaser.Geom.Point(cx + s * 0.28, cy - s * 0.28),
        new Phaser.Geom.Point(cx + s, cy),
        new Phaser.Geom.Point(cx + s * 0.28, cy + s * 0.28),
        new Phaser.Geom.Point(cx, cy + s),
        new Phaser.Geom.Point(cx - s * 0.28, cy + s * 0.28),
        new Phaser.Geom.Point(cx - s, cy),
        new Phaser.Geom.Point(cx - s * 0.28, cy - s * 0.28),
      ],
      true,
    );
    gfx.fillStyle(0xffffff, 0.7);
    gfx.fillCircle(cx, cy, s * 0.24);
  } else {
    // Dark crescent + inner core
    gfx.fillCircle(cx, cy, s * 0.85);
    gfx.fillStyle(0x0b101d, 1);
    gfx.fillCircle(cx + s * 0.36, cy - s * 0.18, s * 0.65);
    gfx.fillStyle(color, 0.9);
    gfx.fillCircle(cx + s * 0.42, cy - s * 0.18, s * 0.2);
  }
}

export type StatIconKind = 'hp' | 'atk' | 'def' | 'spd' | 'power';

/**
 * Draws crisp vector RPG icons for HP, ATK, DEF, SPD, and Power.
 */
export function drawStatIcon(
  gfx: Phaser.GameObjects.Graphics,
  kind: StatIconKind,
  cx: number,
  cy: number,
  color: number,
): void {
  if (kind === 'hp') {
    gfx.fillStyle(color, 1);
    gfx.fillCircle(cx - 5, cy - 3, 5.5);
    gfx.fillCircle(cx + 5, cy - 3, 5.5);
    gfx.fillTriangle(cx - 10.5, cy - 1, cx + 10.5, cy - 1, cx, cy + 10);
  } else if (kind === 'atk') {
    // Sword / blade
    gfx.lineStyle(2.5, color, 1);
    gfx.lineBetween(cx - 8, cy + 8, cx + 8, cy - 8);
    gfx.fillStyle(color, 1);
    gfx.fillTriangle(cx + 10, cy - 10, cx + 3, cy - 8, cx + 8, cy - 3);
    gfx.lineStyle(2.5, 0xf8fafc, 0.9);
    gfx.lineBetween(cx - 8, cy + 2, cx - 2, cy + 8);
  } else if (kind === 'def') {
    // Kite shield
    gfx.fillStyle(color, 0.92);
    gfx.fillPoints(
      [
        new Phaser.Geom.Point(cx, cy - 10),
        new Phaser.Geom.Point(cx + 9, cy - 6),
        new Phaser.Geom.Point(cx + 7, cy + 4),
        new Phaser.Geom.Point(cx, cy + 11),
        new Phaser.Geom.Point(cx - 7, cy + 4),
        new Phaser.Geom.Point(cx - 9, cy - 6),
      ],
      true,
    );
    gfx.lineStyle(1.5, 0xffffff, 0.65);
    gfx.strokePoints(
      [
        new Phaser.Geom.Point(cx, cy - 10),
        new Phaser.Geom.Point(cx + 9, cy - 6),
        new Phaser.Geom.Point(cx + 7, cy + 4),
        new Phaser.Geom.Point(cx, cy + 11),
        new Phaser.Geom.Point(cx - 7, cy + 4),
        new Phaser.Geom.Point(cx - 9, cy - 6),
      ],
      true,
    );
  } else if (kind === 'spd') {
    // Winged speed emblem
    gfx.fillStyle(color, 1);
    gfx.fillTriangle(cx - 10, cy + 2, cx + 10, cy - 8, cx + 2, cy + 2);
    gfx.fillTriangle(cx - 8, cy + 7, cx + 8, cy - 1, cx + 1, cy + 7);
    gfx.lineStyle(2, 0xffffff, 0.7);
    gfx.lineBetween(cx - 10, cy - 4, cx - 2, cy - 4);
  } else {
    // Golden Power emblem (crossed sword + star)
    gfx.fillStyle(color, 1);
    gfx.fillPoints(
      [
        new Phaser.Geom.Point(cx, cy - 11),
        new Phaser.Geom.Point(cx + 3.5, cy - 3.5),
        new Phaser.Geom.Point(cx + 11, cy),
        new Phaser.Geom.Point(cx + 3.5, cy + 3.5),
        new Phaser.Geom.Point(cx, cy + 11),
        new Phaser.Geom.Point(cx - 3.5, cy + 3.5),
        new Phaser.Geom.Point(cx - 11, cy),
        new Phaser.Geom.Point(cx - 3.5, cy - 3.5),
      ],
      true,
    );
  }
}

/**
 * Draws a compact vector Role icon centered at (cx, cy).
 */
export function drawRoleIcon(
  gfx: Phaser.GameObjects.Graphics,
  roleId: RoleId,
  cx: number,
  cy: number,
  size: number,
  color: number,
): void {
  const s = size;
  gfx.fillStyle(color, 1);
  gfx.lineStyle(1.4, color, 1);

  if (roleId === 'warden') {
    gfx.fillPoints(
      [
        new Phaser.Geom.Point(cx, cy - s),
        new Phaser.Geom.Point(cx + s * 0.8, cy - s * 0.55),
        new Phaser.Geom.Point(cx + s * 0.65, cy + s * 0.35),
        new Phaser.Geom.Point(cx, cy + s),
        new Phaser.Geom.Point(cx - s * 0.65, cy + s * 0.35),
        new Phaser.Geom.Point(cx - s * 0.8, cy - s * 0.55),
      ],
      true,
    );
  } else if (roleId === 'vanguard') {
    gfx.lineStyle(2.2, color, 1);
    gfx.lineBetween(cx - s * 0.75, cy + s * 0.75, cx + s * 0.75, cy - s * 0.75);
    gfx.lineBetween(cx - s * 0.75, cy - s * 0.75, cx + s * 0.75, cy + s * 0.75);
  } else if (roleId === 'reaper') {
    gfx.fillTriangle(cx + s * 0.8, cy - s * 0.8, cx - s * 0.15, cy + s * 0.35, cx - s * 0.4, cy + s * 0.05);
    gfx.lineStyle(2, color, 1);
    gfx.lineBetween(cx - s * 0.7, cy + s * 0.7, cx - s * 0.15, cy + s * 0.15);
  } else if (roleId === 'deadeye') {
    gfx.lineStyle(1.8, color, 1);
    gfx.strokeCircle(cx, cy, s * 0.75);
    gfx.fillCircle(cx, cy, s * 0.26);
  } else {
    gfx.fillRect(cx - s * 0.25, cy - s * 0.75, s * 0.5, s * 1.5);
    gfx.fillRect(cx - s * 0.75, cy - s * 0.25, s * 1.5, s * 0.5);
  }
}

/**
 * Draws a row of 1-5 glowing rarity stars centered at (cx, cy).
 */
export function drawStarRow(
  gfx: Phaser.GameObjects.Graphics,
  cx: number,
  cy: number,
  filledStars: number,
  maxStars = 5,
  spacing = 22,
  starRadius = 8.5,
  litColor = 0xffd166,
  dimmedAlpha = 1,
): void {
  const startX = cx - ((maxStars - 1) * spacing) / 2;
  for (let i = 0; i < maxStars; i++) {
    const sx = startX + i * spacing;
    const isLit = i < filledStars;
    const rOuter = starRadius;
    const rInner = starRadius * 0.45;
    const pts: Phaser.Geom.Point[] = [];
    for (let p = 0; p < 10; p++) {
      const angle = -Math.PI / 2 + (p * Math.PI) / 5;
      const r = p % 2 === 0 ? rOuter : rInner;
      pts.push(new Phaser.Geom.Point(sx + Math.cos(angle) * r, cy + Math.sin(angle) * r));
    }
    if (isLit) {
      gfx.fillStyle(litColor, dimmedAlpha);
      gfx.fillPoints(pts, true);
      gfx.lineStyle(1, 0xffffff, 0.75 * dimmedAlpha);
      gfx.strokePoints(pts, true);
    } else {
      gfx.fillStyle(0x1e293b, 0.75 * dimmedAlpha);
      gfx.fillPoints(pts, true);
      gfx.lineStyle(1, 0x475569, 0.7 * dimmedAlpha);
      gfx.strokePoints(pts, true);
    }
  }
}

/**
 * Draws custom RPG skill icons inside the 4 circular skill dock slots.
 */
export function drawSkillIcon(
  gfx: Phaser.GameObjects.Graphics,
  slotIndex: number,
  elementId: ElementId,
  roleId: RoleId,
  cx: number,
  cy: number,
  color: number,
  locked: boolean,
): void {
  if (locked) {
    gfx.lineStyle(2.5, 0x94a3b8, 0.9);
    gfx.strokeRoundedRect(cx - 8, cy - 2, 16, 12, 3);
    gfx.strokeCircle(cx, cy - 5, 5);
    gfx.fillStyle(0x94a3b8, 0.9);
    gfx.fillCircle(cx, cy + 4, 2);
    return;
  }

  if (slotIndex === 0) {
    // Ultimate: Elemental crest burst
    drawElementalCrest(gfx, elementId, cx, cy, 13, color);
  } else if (slotIndex === 1) {
    // Role combat skill
    if (roleId === 'warden') {
      drawStatIcon(gfx, 'def', cx, cy, 0x38bdf8);
    } else if (roleId === 'support') {
      drawStatIcon(gfx, 'hp', cx, cy, 0x34d399);
    } else if (roleId === 'reaper' || roleId === 'deadeye') {
      drawStatIcon(gfx, 'atk', cx, cy, 0xf97316);
    } else {
      drawStatIcon(gfx, 'power', cx, cy, 0xfbbf24);
    }
  } else if (slotIndex === 2) {
    // Elemental Resonance passive: twin rings + core
    gfx.lineStyle(2.2, color, 0.95);
    gfx.strokeCircle(cx, cy, 12);
    gfx.lineStyle(1.5, 0xffffff, 0.65);
    gfx.strokeCircle(cx, cy, 7);
    gfx.fillStyle(color, 1);
    gfx.fillCircle(cx, cy, 3.5);
  } else {
    // Mastery Awakening passive
    gfx.fillStyle(0xfbbf24, 0.95);
    gfx.fillTriangle(cx, cy - 13, cx - 9, cy + 5, cx + 9, cy + 5);
    gfx.fillStyle(0xffffff, 0.85);
    gfx.fillCircle(cx, cy + 1, 3.5);
  }
}

/**
 * Renders a compact hero portrait inside a Hero List card:
 * - Supports drop-in `hero.artworkUrl` texture (`hero-art-${def.id}`)
 * - Falls back to a stylized hero silhouette + glowing elemental crest over a mini elemental pedestal
 * - In Gallery mode when `!owned`, renders as a dark silhouette
 */
export function createHeroCardPortrait(
  scene: Phaser.Scene,
  container: Phaser.GameObjects.Container,
  def: HeroDef,
  owned: boolean,
  cx: number,
  cy: number,
  data: GameDataBundle,
): void {
  const pal = getElementPalette(def.element, data);
  const alpha = owned ? 1 : 0.4;

  const ped = scene.add.graphics();
  ped.fillStyle(pal.dark, 0.75 * alpha);
  ped.fillEllipse(cx, cy + 40, 88, 20);
  ped.lineStyle(1.4, owned ? pal.glow : 0x475569, 0.75 * alpha);
  ped.strokeEllipse(cx, cy + 40, 88, 20);
  container.add(ped);

  const artKey =
    def.artworkUrl && scene.textures.exists(`hero-art-${def.id}`)
      ? `hero-art-${def.id}`
      : scene.textures.exists(`hero-${def.id}`)
        ? `hero-${def.id}`
        : null;
  if (artKey) {
    const img = scene.add.image(cx, cy, artKey).setOrigin(0.5);
    const maxH = 88;
    if (img.height > maxH) {
      img.setScale(maxH / img.height);
    }
    if (!owned) {
      img.setTint(0x0b101d);
      img.setAlpha(0.75);
    }
    container.add(img);
    return;
  }

  const sil = scene.add.graphics();
  const bodyFill = owned ? 0x162038 : 0x090d16;
  const lineCol = owned ? pal.glow : 0x334155;

  sil.fillStyle(owned ? 0x0b1222 : 0x070a12, 0.92);
  sil.fillTriangle(cx, cy - 26, cx - 28, cy + 36, cx + 28, cy + 36);
  sil.lineStyle(1.2, owned ? pal.main : 0x334155, 0.55);
  sil.strokeTriangle(cx, cy - 26, cx - 28, cy + 36, cx + 28, cy + 36);

  sil.fillStyle(bodyFill, 0.98);
  sil.fillRoundedRect(cx - 13, cy - 18, 26, 36, 6);
  sil.fillEllipse(cx - 17, cy - 12, 14, 10);
  sil.fillEllipse(cx + 17, cy - 12, 14, 10);
  sil.lineStyle(1.2, lineCol, 0.65);
  sil.strokeRoundedRect(cx - 13, cy - 18, 26, 36, 6);

  sil.fillStyle(bodyFill, 0.98);
  sil.fillCircle(cx, cy - 29, 10);
  sil.lineStyle(1.2, lineCol, 0.7);
  sil.strokeCircle(cx, cy - 29, 10);

  if (owned) {
    sil.fillStyle(pal.glow, 0.9);
    sil.fillRoundedRect(cx - 5, cy - 30, 10, 2.5, 1);
    sil.fillStyle(0x090e1a, 0.92);
    sil.fillCircle(cx, cy - 1, 11);
    sil.lineStyle(1.2, pal.glow, 0.85);
    sil.strokeCircle(cx, cy - 1, 11);
    drawElementalCrest(sil, def.element, cx, cy - 1, 6, pal.main);
  }

  container.add(sil);
}

/**
 * Builds the Hero Stage Slot on the left side:
 * - Layered glowing circular elemental pedestal
 * - Subtle ambient light rays and rising particles
 * - Drop-in hero.artworkUrl container with stylized silhouette + elemental crest fallback
 */
export function createHeroStageSlot(
  scene: Phaser.Scene,
  root: Phaser.GameObjects.Container,
  def: HeroDef,
  centerX: number,
  floorY: number,
  data?: GameDataBundle,
  rarityColor?: number,
): void {
  const pal = getElementPalette(def.element, data);
  const accentCol = rarityColor ?? pal.glow;

  // 1. Ambient radial backdrop glow behind hero
  const bgGlow = scene.add.graphics();
  bgGlow.fillStyle(pal.main, 0.08);
  bgGlow.fillCircle(centerX, floorY - 140, 210);
  bgGlow.fillStyle(pal.glow, 0.06);
  bgGlow.fillCircle(centerX, floorY - 125, 135);
  root.add(bgGlow);

  // 2. Subtle vertical light rays from pedestal
  const raysGfx = scene.add.graphics();
  raysGfx.fillStyle(pal.glow, 0.055);
  raysGfx.fillTriangle(centerX - 105, floorY, centerX + 105, floorY, centerX + 55, floorY - 310);
  raysGfx.fillTriangle(centerX - 105, floorY, centerX + 105, floorY, centerX - 55, floorY - 310);
  raysGfx.fillStyle(pal.main, 0.07);
  raysGfx.fillRect(centerX - 46, floorY - 290, 92, 290);
  root.add(raysGfx);

  // 3. Layered glowing circular elemental pedestal on the floor
  const pedGfx = scene.add.graphics();
  // Ground shadow
  pedGfx.fillStyle(0x04070f, 0.65);
  pedGfx.fillEllipse(centerX, floorY + 18, 320, 74);
  // Outer elemental/rarity aura ring
  pedGfx.lineStyle(2, accentCol, 0.65);
  pedGfx.strokeEllipse(centerX, floorY + 6, 300, 66);
  // Stone/metallic pedestal base
  pedGfx.fillStyle(0x131b2e, 0.95);
  pedGfx.fillEllipse(centerX, floorY + 6, 266, 56);
  pedGfx.lineStyle(2.5, 0x475569, 0.85);
  pedGfx.strokeEllipse(centerX, floorY + 6, 266, 56);
  // Inner glowing elemental ring
  pedGfx.fillStyle(pal.dark, 0.88);
  pedGfx.fillEllipse(centerX, floorY, 224, 44);
  pedGfx.lineStyle(2.5, pal.glow, 0.9);
  pedGfx.strokeEllipse(centerX, floorY, 224, 44);
  // Core magic circle
  pedGfx.fillStyle(pal.main, 0.22);
  pedGfx.fillEllipse(centerX, floorY - 2, 152, 28);
  pedGfx.lineStyle(1.5, 0xffffff, 0.45);
  pedGfx.strokeEllipse(centerX, floorY - 2, 152, 28);
  root.add(pedGfx);

  // 4. Drop-in Hero Artwork Container (`hero.artworkUrl` / animated sprite fallback)
  const idleAnimKey = `hero-${def.id}-idle`;
  const hasAnimSprite = scene.anims.exists(idleAnimKey);
  const artKey =
    def.artworkUrl && scene.textures.exists(`hero-art-${def.id}`)
      ? `hero-art-${def.id}`
      : scene.textures.exists(`hero-${def.id}`)
        ? `hero-${def.id}`
        : null;

  if (hasAnimSprite || artKey) {
    const artworkContainer = scene.add.container(centerX, floorY + 8);
    root.add(artworkContainer);

    // Ground contact shadow on pedestal
    const contactShadow = scene.add.ellipse(0, -2, 130, 24, 0x04070f, 0.52);
    artworkContainer.add(contactShadow);

    const maxH = 240;
    let visual: Phaser.GameObjects.Sprite | Phaser.GameObjects.Image;
    if (hasAnimSprite) {
      const sprite = scene.add.sprite(0, 0, idleAnimKey).setOrigin(0.5, 0.94);
      sprite.play(idleAnimKey);
      visual = sprite;
    } else {
      visual = scene.add.image(0, 0, artKey!).setOrigin(0.5, 0.94);
    }

    const baseScale = visual.height > 0 ? Math.min(1.15, maxH / visual.height) : 1;
    visual.setScale(baseScale);
    artworkContainer.add(visual);

    // Smooth lifelike breathing & subtle weight shift
    const startBreathing = (): void => {
      if (!visual.scene) return;
      scene.tweens.killTweensOf(visual);
      visual.setScale(baseScale).setAngle(0);
      scene.tweens.add({
        targets: visual,
        scaleX: baseScale * 0.988,
        scaleY: baseScale * 1.028,
        angle: 1.1,
        duration: 1350,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    };
    startBreathing();

    // Interactive tap on pedestal hero to preview attack/ultimate or battle flex
    let nextPreview: 'attack' | 'ultimate' = 'attack';
    visual.setInteractive({ useHandCursor: true }).on('pointerdown', () => {
      if (hasAnimSprite && visual instanceof Phaser.GameObjects.Sprite) {
        const previewKey = `hero-${def.id}-${nextPreview}`;
        nextPreview = nextPreview === 'attack' ? 'ultimate' : 'attack';
        if (scene.anims.exists(previewKey)) {
          scene.tweens.killTweensOf(visual);
          visual.off(Phaser.Animations.Events.ANIMATION_COMPLETE);
          visual.play(previewKey);
          const animScale = visual.frame.height > 0 ? Math.min(1.15, maxH / visual.frame.height) : baseScale;
          visual.setScale(animScale).setAngle(0);
          visual.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => {
            if (visual.scene) {
              visual.play(idleAnimKey);
              visual.setScale(baseScale);
              startBreathing();
            }
          });
          return;
        }
      }
      scene.tweens.killTweensOf(visual);
      scene.tweens.add({
        targets: visual,
        scaleX: baseScale * 1.06,
        scaleY: baseScale * 0.95,
        duration: 120,
        yoyo: true,
        ease: 'Quad.easeOut',
        onComplete: () => startBreathing(),
      });
    });
  } else {
    const artworkContainer = scene.add.container(centerX, floorY - 148);
    root.add(artworkContainer);
    // Stylized Dark-Fantasy Hero Silhouette + Elemental Crest Emblem
    const sil = scene.add.graphics();

    // Subtle ground contact glow
    sil.fillStyle(pal.main, 0.2);
    sil.fillEllipse(0, 134, 90, 20);

    // Flowing cloak / aura silhouette behind torso
    sil.fillStyle(0x0b1222, 0.92);
    sil.fillTriangle(0, -68, -76, 118, 76, 118);
    sil.lineStyle(2, pal.main, 0.55);
    sil.strokeTriangle(0, -68, -76, 118, 76, 118);

    // Armored torso & pauldrons
    sil.fillStyle(0x162038, 0.98);
    sil.fillRoundedRect(-32, -52, 64, 92, 14);
    sil.fillEllipse(-42, -38, 34, 24);
    sil.fillEllipse(42, -38, 34, 24);
    sil.lineStyle(1.8, pal.glow, 0.65);
    sil.strokeRoundedRect(-32, -52, 64, 92, 14);
    sil.strokeEllipse(-42, -38, 34, 24);
    sil.strokeEllipse(42, -38, 34, 24);

    // Greaves / stance legs
    sil.fillStyle(0x11192c, 0.98);
    sil.fillRoundedRect(-26, 38, 20, 82, 8);
    sil.fillRoundedRect(6, 38, 20, 82, 8);

    // Helm / Head silhouette
    sil.fillStyle(0x18233d, 0.98);
    sil.fillCircle(0, -82, 26);
    sil.lineStyle(2, pal.glow, 0.75);
    sil.strokeCircle(0, -82, 26);
    // Glowing visor slit
    sil.fillStyle(pal.glow, 0.95);
    sil.fillRoundedRect(-13, -85, 26, 5, 2);

    // Central glowing Elemental Crest Emblem on chest
    sil.fillStyle(0x090e1a, 0.92);
    sil.fillCircle(0, -6, 26);
    sil.lineStyle(2, pal.glow, 0.9);
    sil.strokeCircle(0, -6, 26);
    drawElementalCrest(sil, def.element, 0, -6, 14, pal.main);

    artworkContainer.add(sil);

    // Subtle floating animation on the silhouette fallback container
    scene.tweens.add({
      targets: artworkContainer,
      y: artworkContainer.y - 8,
      duration: 2100,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  // 5. Ambient rising elemental particles
  for (let i = 0; i < 10; i++) {
    const px = centerX + Phaser.Math.Between(-95, 95);
    const py = floorY - Phaser.Math.Between(10, 75);
    const r = Phaser.Math.FloatBetween(1.8, 3.6);
    const spark = scene.add.circle(px, py, r, i % 2 === 0 ? pal.glow : pal.main, 0.65);
    root.add(spark);

    scene.tweens.add({
      targets: spark,
      y: py - Phaser.Math.Between(90, 175),
      alpha: 0,
      duration: Phaser.Math.Between(1800, 3200),
      delay: i * 190,
      repeat: -1,
      ease: 'Sine.easeOut',
      onRepeat: () => {
        spark.y = floorY - Phaser.Math.Between(5, 35);
        spark.x = centerX + Phaser.Math.Between(-95, 95);
        spark.alpha = 0.65;
      },
    });
  }
}
