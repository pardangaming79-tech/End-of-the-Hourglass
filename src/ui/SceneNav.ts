import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, SceneKey } from '../core/constants';
import { openSettingsModal } from './SettingsModal';

export type BottomNavTabId = 'Hero' | 'Campaign' | 'City' | 'Shop' | 'Pengaturan';

const NAV_ITEMS: { id: BottomNavTabId; label: string; iconKey: string }[] = [
  { id: 'Hero', label: 'Hero', iconKey: 'nav-hero' },
  { id: 'Campaign', label: 'Campaign', iconKey: 'nav-campaign' },
  { id: 'City', label: 'City', iconKey: 'nav-city' },
  { id: 'Shop', label: 'Shop', iconKey: 'nav-shop' },
  { id: 'Pengaturan', label: 'Settings', iconKey: 'nav-settings' },
];

function drawNavVectorIcon(
  gfx: Phaser.GameObjects.Graphics,
  id: BottomNavTabId,
  cx: number,
  cy: number,
  color: number,
): void {
  gfx.fillStyle(color, 1);
  gfx.lineStyle(2, color, 1);

  if (id === 'Hero') {
    // Spartan/knight helmet silhouette
    gfx.fillCircle(cx, cy - 2, 11);
    gfx.fillRect(cx - 11, cy - 2, 22, 12);
    gfx.fillStyle(0x1e242d, 1);
    gfx.fillRect(cx - 2, cy - 2, 4, 12);
    gfx.fillRect(cx - 7, cy - 2, 5, 4);
    gfx.fillRect(cx + 2, cy - 2, 5, 4);
    gfx.fillStyle(color, 1);
    gfx.fillTriangle(cx, cy - 17, cx - 4, cy - 11, cx + 4, cy - 11);
  } else if (id === 'Campaign') {
    // Crossed swords
    gfx.lineStyle(3, color, 1);
    gfx.lineBetween(cx - 11, cy + 10, cx + 11, cy - 12);
    gfx.lineBetween(cx + 11, cy + 10, cx - 11, cy - 12);
    // Hilts
    gfx.lineStyle(2.5, color, 1);
    gfx.lineBetween(cx - 11, cy + 3, cx - 4, cy + 10);
    gfx.lineBetween(cx + 11, cy + 3, cx + 4, cy + 10);
  } else if (id === 'City') {
    // Castle tower
    gfx.fillRect(cx - 9, cy - 6, 18, 18);
    gfx.fillRect(cx - 11, cy - 12, 5, 6);
    gfx.fillRect(cx - 2.5, cy - 12, 5, 6);
    gfx.fillRect(cx + 6, cy - 12, 5, 6);
    gfx.fillStyle(0x2d2c28, 1);
    gfx.fillRoundedRect(cx - 4, cy + 2, 8, 10, { tl: 4, tr: 4, bl: 0, br: 0 });
  } else if (id === 'Shop') {
    // Storefront with awning
    gfx.fillRect(cx - 12, cy - 11, 24, 6);
    gfx.fillRect(cx - 10, cy - 3, 20, 14);
    gfx.fillStyle(0x1e242d, 1);
    gfx.fillRect(cx - 6, cy + 1, 7, 7);
    gfx.fillRect(cx + 3, cy + 1, 5, 10);
  } else {
    // Settings gear
    gfx.lineStyle(4, color, 1);
    gfx.strokeCircle(cx, cy, 8);
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const x1 = cx + Math.cos(a) * 9;
      const y1 = cy + Math.sin(a) * 9;
      const x2 = cx + Math.cos(a) * 13;
      const y2 = cy + Math.sin(a) * 13;
      gfx.lineStyle(3.5, color, 1);
      gfx.lineBetween(x1, y1, x2, y2);
    }
  }
}

/**
 * Renders the 5-item bottom navigation bar (Hero, Campaign, City, Shop, Pengaturan)
 * with icons above text and an active oval highlight matching the reference UI.
 */
export function createBottomNavBar(
  scene: Phaser.Scene,
  activeTab: BottomNavTabId,
): void {
  const barH = 82;
  const barY = GAME_HEIGHT - barH / 2;
  const barLeft = 16;
  const barW = GAME_WIDTH - 32;

  const navContainer = scene.add.container(0, 0).setDepth(50);

  const barGfx = scene.add.graphics();
  // Soft shadow
  barGfx.fillStyle(0x06090f, 0.55);
  barGfx.fillRoundedRect(barLeft, GAME_HEIGHT - barH - 2, barW, barH + 10, {
    tl: 34,
    tr: 34,
    bl: 0,
    br: 0,
  });
  // Main dark slate bar
  barGfx.fillStyle(0x1f262e, 0.94);
  barGfx.fillRoundedRect(barLeft, GAME_HEIGHT - barH, barW, barH + 8, {
    tl: 34,
    tr: 34,
    bl: 0,
    br: 0,
  });
  // Subtle top highlight rim
  barGfx.lineStyle(1.5, 0x64748b, 0.45);
  barGfx.strokeRoundedRect(barLeft, GAME_HEIGHT - barH, barW, barH + 8, {
    tl: 34,
    tr: 34,
    bl: 0,
    br: 0,
  });
  navContainer.add(barGfx);

  const tabW = 210;
  const gap = 22;
  const totalW = NAV_ITEMS.length * tabW + (NAV_ITEMS.length - 1) * gap;
  const startX = (GAME_WIDTH - totalW) / 2 + tabW / 2;

  NAV_ITEMS.forEach((item, index) => {
    const x = startX + index * (tabW + gap);
    const isActive = item.id === activeTab;

    const pillGfx = scene.add.graphics();
    const drawTabBg = (hovered: boolean): void => {
      pillGfx.clear();
      if (isActive) {
        pillGfx.fillStyle(hovered ? 0x5c5548 : 0x4b463d, 0.92);
        pillGfx.fillRoundedRect(x - tabW / 2, barY - 38, tabW, 74, 37);
        pillGfx.lineStyle(2, 0xb89b6a, 0.85);
        pillGfx.strokeRoundedRect(x - tabW / 2, barY - 38, tabW, 74, 37);
      } else if (hovered) {
        pillGfx.fillStyle(0x2e3742, 0.65);
        pillGfx.fillRoundedRect(x - tabW / 2 + 10, barY - 34, tabW - 20, 68, 30);
      }
    };
    drawTabBg(false);
    navContainer.add(pillGfx);

    if (scene.textures.exists(item.iconKey)) {
      navContainer.add(
        scene.add.image(x, barY - 12, item.iconKey).setDisplaySize(32, 32),
      );
    } else {
      const iconGfx = scene.add.graphics();
      drawNavVectorIcon(
        iconGfx,
        item.id,
        x,
        barY - 12,
        isActive ? 0xf8f1df : 0xe5dec9,
      );
      navContainer.add(iconGfx);
    }

    navContainer.add(
      scene.add
        .text(x, barY + 20, item.label, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '15px',
          fontStyle: isActive ? 'bold' : 'normal',
          color: isActive ? '#ffffff' : '#e2e8f0',
        })
        .setOrigin(0.5),
    );

    const hit = scene.add
      .rectangle(x, barY, tabW, 74, 0x000000, 0)
      .setInteractive({ useHandCursor: true });
    navContainer.add(hit);

    hit.on('pointerover', () => drawTabBg(true));
    hit.on('pointerout', () => drawTabBg(false));
    hit.on('pointerdown', () => {
      if (item.id === 'Pengaturan') {
        openSettingsModal(scene);
        return;
      }
      const targetScene =
        item.id === 'City'
          ? SceneKey.Lobby
          : item.id === 'Hero'
            ? SceneKey.HeroList
            : SceneKey[item.id];
      if (scene.scene.key !== targetScene) {
        scene.scene.start(targetScene);
      }
    });
  });
}
