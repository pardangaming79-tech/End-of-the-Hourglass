import Phaser from 'phaser';
import { SceneKey } from '../core/constants';
import { renderPlaceholderScene } from '../ui/SceneNav';

export class ShopScene extends Phaser.Scene {
  constructor() {
    super(SceneKey.Shop);
  }

  create(): void {
    renderPlaceholderScene(this, SceneKey.Shop, 'Toko reguler & Shop Harian');
  }
}
