import Phaser from 'phaser';
import { SceneKey } from '../core/constants';
import { loadGameData } from '../data/loader';

export class BootScene extends Phaser.Scene {
  constructor() {
    super(SceneKey.Boot);
  }

  create(): void {
    loadGameData();
    this.scene.start(SceneKey.Lobby);
  }
}
