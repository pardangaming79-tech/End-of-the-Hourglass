import Phaser from 'phaser';
import { SceneKey } from '../core/constants';
import { renderPlaceholderScene } from '../ui/SceneNav';

export class LobbyScene extends Phaser.Scene {
  constructor() {
    super(SceneKey.Lobby);
  }

  create(): void {
    renderPlaceholderScene(this, SceneKey.Lobby, 'Lobby utama kota fantasi & HUD');
  }
}
