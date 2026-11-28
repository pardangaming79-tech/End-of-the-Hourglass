import Phaser from 'phaser';
import { SceneKey } from '../core/constants';
import { renderPlaceholderScene } from '../ui/SceneNav';

export class HeroScene extends Phaser.Scene {
  constructor() {
    super(SceneKey.Hero);
  }

  create(): void {
    renderPlaceholderScene(this, SceneKey.Hero, 'Daftar hero, filter & formasi tim');
  }
}
