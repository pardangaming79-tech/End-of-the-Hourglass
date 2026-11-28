import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, SceneKey } from '../core/constants';
import { openSettingsModal } from './SettingsModal';

export type BottomNavTabId = 'Hero' | 'Campaign' | 'City' | 'Shop' | 'Pengaturan';

const NAV_ITEMS: { id: BottomNavTabId; label: string }[] = [
  { id: 'Hero', label: 'Hero' },
  { id: 'Campaign', label: 'Campaign' },
  { id: 'City', label: 'City' },
  { id: 'Shop', label: 'Shop' },
  { id: 'Pengaturan', label: 'Pengaturan' },
];

/**
 * Renders the 5-item bottom navigation bar (Hero, Campaign, City, Shop, Pengaturan)
 * with the active tab highlighted.
 */
export function createBottomNavBar(
  scene: Phaser.Scene,
  activeTab: BottomNavTabId,
): void {
  const barY = GAME_HEIGHT - 54;
  scene.add
    .rectangle(GAME_WIDTH / 2, barY, GAME_WIDTH, 92, 0x0b101c, 0.94)
    .setStrokeStyle(1.5, 0x2b3654);

  const btnW = 196;
  const gap = 24;
  const totalW = NAV_ITEMS.length * btnW + (NAV_ITEMS.length - 1) * gap;
  const startX = (GAME_WIDTH - totalW) / 2 + btnW / 2;

  NAV_ITEMS.forEach((item, index) => {
    const x = startX + index * (btnW + gap);
    const isActive = item.id === activeTab;

    const bg = scene.add
      .rectangle(x, barY, btnW, 56, isActive ? 0x3b5bdb : 0x1e2942)
      .setStrokeStyle(2, isActive ? 0xffd166 : 0x39486e)
      .setInteractive({ useHandCursor: true });

    scene.add
      .text(x, barY, item.label, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '18px',
        fontStyle: 'bold',
        color: isActive ? '#ffffff' : '#cbd5e1',
      })
      .setOrigin(0.5);

    bg.on('pointerdown', () => {
      if (item.id === 'Pengaturan') {
        openSettingsModal(scene);
        return;
      }
      const targetScene = SceneKey[item.id];
      if (scene.scene.key !== targetScene) {
        scene.scene.start(targetScene);
      }
    });
  });
}
