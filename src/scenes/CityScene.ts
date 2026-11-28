import Phaser from 'phaser';
import { SceneKey } from '../core/constants';
import { renderPlaceholderScene } from '../ui/SceneNav';

export class CityScene extends Phaser.Scene {
  constructor() {
    super(SceneKey.City);
  }

  create(): void {
    renderPlaceholderScene(this, SceneKey.City, 'Gacha, Upgrade, Buku Kombo & Gear');
  }
}
