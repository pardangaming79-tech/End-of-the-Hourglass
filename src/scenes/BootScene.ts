import Phaser from 'phaser';
import { SceneKey } from '../core/constants';
import { loadGameData } from '../data/loader';

export class BootScene extends Phaser.Scene {
  constructor() {
    super(SceneKey.Boot);
  }

  preload(): void {
    this.load.image('lobby-bg', 'assets/lobby-bg.jpg');
    this.load.image('gold-icon', 'assets/gold-icon.png');
    this.load.image('ticket-icon', 'assets/ticket-icon.png');
    this.load.image('gem-icon', 'assets/gem-icon.png');
    this.load.image('side-chest', 'assets/chest-phase-1.png');
    this.load.image('chest-phase-1', 'assets/chest-phase-1.png');
    this.load.image('chest-phase-2', 'assets/chest-phase-2.png');
    this.load.image('chest-phase-3', 'assets/chest-phase-3.png');
    this.load.image('chest-phase-4', 'assets/chest-phase-4.png');
    this.load.image('side-misi', 'assets/side-misi.png');
    this.load.image('side-tas', 'assets/side-tas.png');
    this.load.image('side-event', 'assets/side-event.png');
  }

  create(): void {
    loadGameData();
    this.scene.start(SceneKey.Lobby);
  }
}
