import Phaser from 'phaser';
import { SceneKey } from '../core/constants';
import heroesJson from '../data/heroes.json';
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

    for (const hero of heroesJson.heroes) {
      this.load.image(`hero-${hero.id}`, `assets/heroes/${hero.id}.png`);
    }

    this.load.spritesheet('hero-stone_warden-idle', 'assets/heroes/stone_warden_idle.png', {
      frameWidth: 272,
      frameHeight: 251,
    });
    this.load.spritesheet('hero-stone_warden-walk', 'assets/heroes/stone_warden_walk.png', {
      frameWidth: 272,
      frameHeight: 251,
    });
    this.load.spritesheet('hero-stone_warden-attack', 'assets/heroes/stone_warden_attack.png', {
      frameWidth: 316,
      frameHeight: 267,
    });
    this.load.spritesheet('hero-stone_warden-ultimate', 'assets/heroes/stone_warden_ultimate.png', {
      frameWidth: 328,
      frameHeight: 285,
    });
  }

  create(): void {
    if (!this.anims.exists('hero-stone_warden-idle')) {
      this.anims.create({
        key: 'hero-stone_warden-idle',
        frames: this.anims.generateFrameNumbers('hero-stone_warden-idle', { start: 0, end: 3 }),
        frameRate: 5,
        repeat: -1,
      });
    }
    if (!this.anims.exists('hero-stone_warden-walk')) {
      this.anims.create({
        key: 'hero-stone_warden-walk',
        frames: this.anims.generateFrameNumbers('hero-stone_warden-walk', { start: 0, end: 7 }),
        frameRate: 16,
        repeat: -1,
      });
    }
    if (!this.anims.exists('hero-stone_warden-attack')) {
      this.anims.create({
        key: 'hero-stone_warden-attack',
        frames: this.anims.generateFrameNumbers('hero-stone_warden-attack', { start: 0, end: 11 }),
        frameRate: 18,
        repeat: 0,
      });
    }
    if (!this.anims.exists('hero-stone_warden-ultimate')) {
      this.anims.create({
        key: 'hero-stone_warden-ultimate',
        frames: this.anims.generateFrameNumbers('hero-stone_warden-ultimate', { start: 0, end: 13 }),
        frameRate: 18,
        repeat: 0,
      });
    }

    loadGameData();
    this.scene.start(SceneKey.Lobby);
  }
}
