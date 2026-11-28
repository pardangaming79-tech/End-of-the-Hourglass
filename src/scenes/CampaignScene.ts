import Phaser from 'phaser';
import { SceneKey } from '../core/constants';
import { renderPlaceholderScene } from '../ui/SceneNav';

export class CampaignScene extends Phaser.Scene {
  constructor() {
    super(SceneKey.Campaign);
  }

  create(): void {
    renderPlaceholderScene(this, SceneKey.Campaign, 'Peta stage & boss per chapter');
  }
}
