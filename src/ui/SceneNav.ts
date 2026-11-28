import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, SceneKey, type SceneKeyType } from '../core/constants';

const NAV_ITEMS: { key: SceneKeyType; label: string }[] = [
  { key: SceneKey.Lobby, label: 'Lobby' },
  { key: SceneKey.Hero, label: 'Hero' },
  { key: SceneKey.Campaign, label: 'Campaign' },
  { key: SceneKey.City, label: 'City' },
  { key: SceneKey.Shop, label: 'Shop' },
  { key: SceneKey.Battle, label: 'Battle' },
];

/**
 * Renders a placeholder screen layout with scene title, subtitle, and bottom
 * navigation bar so every scene can be tested and switched interactively.
 */
export function renderPlaceholderScene(
  scene: Phaser.Scene,
  activeKey: SceneKeyType,
  subtitle: string,
): void {
  scene.add
    .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x131a2b)
    .setOrigin(0.5);

  scene.add
    .text(GAME_WIDTH / 2, 180, `${activeKey} Scene`, {
      fontFamily: 'system-ui, sans-serif',
      fontSize: '48px',
      fontStyle: 'bold',
      color: '#ffd166',
    })
    .setOrigin(0.5);

  scene.add
    .text(GAME_WIDTH / 2, 250, subtitle, {
      fontFamily: 'system-ui, sans-serif',
      fontSize: '22px',
      color: '#c7d0e6',
    })
    .setOrigin(0.5);

  createSceneNavBar(scene, activeKey);
}

/**
 * Creates a bottom navigation bar to switch between scenes.
 */
export function createSceneNavBar(
  scene: Phaser.Scene,
  activeKey: SceneKeyType,
): void {
  const barY = GAME_HEIGHT - 54;
  scene.add
    .rectangle(GAME_WIDTH / 2, barY, GAME_WIDTH, 84, 0x0b101c, 0.92)
    .setStrokeStyle(1, 0x2b3654);

  const buttonWidth = 156;
  const gap = 18;
  const totalWidth = NAV_ITEMS.length * buttonWidth + (NAV_ITEMS.length - 1) * gap;
  const startX = (GAME_WIDTH - totalWidth) / 2 + buttonWidth / 2;

  NAV_ITEMS.forEach((item, index) => {
    const x = startX + index * (buttonWidth + gap);
    const isActive = item.key === activeKey;

    const bg = scene.add
      .rectangle(x, barY, buttonWidth, 52, isActive ? 0x3b5bdb : 0x1e2942)
      .setStrokeStyle(2, isActive ? 0xffd166 : 0x39486e)
      .setInteractive({ useHandCursor: true });

    const label = scene.add
      .text(x, barY, item.label, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '18px',
        fontStyle: isActive ? 'bold' : 'normal',
        color: isActive ? '#ffffff' : '#c7d0e6',
      })
      .setOrigin(0.5);

    if (!isActive) {
      bg.on('pointerover', () => {
        bg.setFillStyle(0x2a395c);
        label.setColor('#ffffff');
      });
      bg.on('pointerout', () => {
        bg.setFillStyle(0x1e2942);
        label.setColor('#c7d0e6');
      });
      bg.on('pointerdown', () => {
        scene.scene.start(item.key);
      });
    }
  });
}
