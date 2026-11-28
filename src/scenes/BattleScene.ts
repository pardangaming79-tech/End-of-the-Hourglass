import Phaser from 'phaser';
import { SceneKey } from '../core/constants';
import { renderPlaceholderScene } from '../ui/SceneNav';

export class BattleScene extends Phaser.Scene {
  constructor() {
    super(SceneKey.Battle);
  }

  create(): void {
    renderPlaceholderScene(this, SceneKey.Battle, 'Arena pertarungan otomatis 5v5');
  }
}
