import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, SceneKey } from '../core/constants';
import { createBottomNavBar } from '../ui/SceneNav';

export class CityScene extends Phaser.Scene {
  constructor() {
    super(SceneKey.City);
  }

  create(): void {
    this.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x101728)
      .setOrigin(0.5);

    this.add
      .rectangle(GAME_WIDTH / 2, 32, GAME_WIDTH, 64, 0x0b101c, 0.95)
      .setStrokeStyle(1, 0x2b3654);

    const backBtn = this.add
      .rectangle(76, 32, 112, 38, 0x253252)
      .setStrokeStyle(1.5, 0x4b5e8a)
      .setInteractive({ useHandCursor: true });
    this.add
      .text(76, 32, '← Lobby', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '15px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5);
    backBtn.on('pointerdown', () => this.scene.start(SceneKey.Lobby));

    this.add
      .text(164, 32, 'City Hub', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '22px',
        fontStyle: 'bold',
        color: '#ffd166',
      })
      .setOrigin(0, 0.5);

    const cards: {
      title: string;
      desc: string;
      active: boolean;
      onClick: () => void;
    }[] = [
      {
        title: 'Gacha Summon',
        desc: 'Panggil hero baru dengan Ticket atau Gem. Pity Epic 10, Legend 80.',
        active: true,
        onClick: () => this.scene.start(SceneKey.Gacha),
      },
      {
        title: 'Upgrade Hero',
        desc: 'Tingkatkan level dan formasi tim di menu Hero.',
        active: true,
        onClick: () => this.scene.start(SceneKey.Hero),
      },
      {
        title: 'Buku Kombo Elemen',
        desc: 'Daftar kombo elemen aktif (segera hadir).',
        active: false,
        onClick: () => {},
      },
      {
        title: 'Gear & Koleksi',
        desc: 'Manajemen perlengkapan & ensiklopedia hero (segera hadir).',
        active: false,
        onClick: () => {},
      },
    ];

    const cardW = 260;
    const cardH = 220;
    const gap = 28;
    const totalW = cards.length * cardW + (cards.length - 1) * gap;
    const startX = (GAME_WIDTH - totalW) / 2 + cardW / 2;

    cards.forEach((c, idx) => {
      const x = startX + idx * (cardW + gap);
      const y = GAME_HEIGHT / 2;

      const bg = this.add
        .rectangle(x, y, cardW, cardH, c.active ? 0x1b2847 : 0x151c2e)
        .setStrokeStyle(2, c.active ? 0xffd166 : 0x334155);

      if (c.active) {
        bg.setInteractive({ useHandCursor: true });
        bg.on('pointerdown', c.onClick);
      }

      this.add
        .text(x, y - 50, c.title, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '20px',
          fontStyle: 'bold',
          color: c.active ? '#ffd166' : '#64748b',
          align: 'center',
        })
        .setOrigin(0.5);

      this.add
        .text(x, y + 16, c.desc, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '13px',
          color: c.active ? '#e2e8f0' : '#64748b',
          align: 'center',
          wordWrap: { width: cardW - 32 },
        })
        .setOrigin(0.5);
    });

    createBottomNavBar(this, 'City');
  }
}
