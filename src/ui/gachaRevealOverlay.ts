import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../core/constants';
import type { GachaPullResultItem } from '../core/gachaSystem';
import type { GameDataBundle, RarityId } from '../data/types';
import { createRpgButton, drawRpgPanel } from './rpgPrimitives';

export const RARITY_ORDER: Record<RarityId, number> = {
  common: 0,
  uncommon: 1,
  rare: 2,
  epic: 3,
  legend: 4,
};

export interface RarityAnimConfig {
  anticipationMs: number;
  popDurationMs: number;
  peakScale: number;
  fillColor: number;
  glowColor: number;
  glowAlpha: number;
  valueScore: number;
}

export const RARITY_ANIM: Record<RarityId, RarityAnimConfig> = {
  common: {
    anticipationMs: 120,
    popDurationMs: 170,
    peakScale: 1.05,
    fillColor: 0x1b202b,
    glowColor: 0x9aa5b1,
    glowAlpha: 0.12,
    valueScore: 100,
  },
  uncommon: {
    anticipationMs: 160,
    popDurationMs: 200,
    peakScale: 1.08,
    fillColor: 0x132627,
    glowColor: 0x2ec4b6,
    glowAlpha: 0.22,
    valueScore: 250,
  },
  rare: {
    anticipationMs: 280,
    popDurationMs: 260,
    peakScale: 1.14,
    fillColor: 0x14223d,
    glowColor: 0x3a86ff,
    glowAlpha: 0.36,
    valueScore: 600,
  },
  epic: {
    anticipationMs: 460,
    popDurationMs: 340,
    peakScale: 1.22,
    fillColor: 0x25173d,
    glowColor: 0x9b5de5,
    glowAlpha: 0.55,
    valueScore: 1500,
  },
  legend: {
    anticipationMs: 700,
    popDurationMs: 450,
    peakScale: 1.3,
    fillColor: 0x362811,
    glowColor: 0xffd166,
    glowAlpha: 0.8,
    valueScore: 5000,
  },
};

export interface GachaRevealHandle {
  destroy: () => void;
}

/**
 * Plays a sequential gacha card-reveal animation sorted from lowest to highest
 * rarity (Common -> Uncommon -> Rare -> Epic -> Legend), with a top-right
 * "SKIP >>" button that instantly reveals all cards and total value.
 */
export function showGachaRevealOverlay(
  scene: Phaser.Scene,
  results: GachaPullResultItem[],
  gameData: GameDataBundle,
  onClose?: () => void,
): GachaRevealHandle {
  // Sort from lowest rarity to highest rarity before animation starts
  const sorted = [...results].sort(
    (a, b) => RARITY_ORDER[a.rarity] - RARITY_ORDER[b.rarity],
  );

  const root = scene.add.container(0, 0).setDepth(150);
  const rarityMap = new Map(gameData.rarity.rarities.map((r) => [r.id, r]));
  const elementMap = new Map(gameData.elements.elements.map((e) => [e.id, e]));

  // Dark overlay backdrop
  const backdrop = scene.add
    .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x050811, 0.9)
    .setInteractive();
  root.add(backdrop);

  const headerTxt = scene.add
    .text(GAME_WIDTH / 2, 46, 'Summon Results', {
      fontFamily: 'system-ui, sans-serif',
      fontSize: '26px',
      fontStyle: 'bold',
      color: '#ffd166',
    })
    .setOrigin(0.5);
  root.add(headerTxt);

  const cols = 5;
  const cardW = 212;
  const cardH = 176;
  const gapX = 20;
  const gapY = 26;
  const totalW = cols * cardW + (cols - 1) * gapX;
  const startX = (GAME_WIDTH - totalW) / 2 + cardW / 2;
  const startY = sorted.length === 1 ? GAME_HEIGHT / 2 - 20 : 216;

  interface CardSlot {
    item: GachaPullResultItem;
    anim: RarityAnimConfig;
    cardBack: Phaser.GameObjects.Container;
    cardFront: Phaser.GameObjects.Container;
    glowGfx: Phaser.GameObjects.Graphics;
    revealed: boolean;
  }

  const slots: CardSlot[] = [];

  sorted.forEach((item, idx) => {
    const col = sorted.length === 1 ? 2 : idx % cols;
    const row = Math.floor(idx / cols);
    const x = startX + col * (cardW + gapX);
    const y = startY + row * (cardH + gapY);

    const anim = RARITY_ANIM[item.rarity];
    const rarityDef = rarityMap.get(item.rarity);
    const borderColor = Phaser.Display.Color.HexStringToColor(
      rarityDef?.colorHex ?? '#9aa5b1',
    ).color;

    // Glow behind card (hidden until revealed)
    const glowGfx = scene.add.graphics().setAlpha(0);
    glowGfx.fillStyle(anim.glowColor, anim.glowAlpha * 0.45);
    glowGfx.fillRoundedRect(x - cardW / 2 - 10, y - cardH / 2 - 10, cardW + 20, cardH + 20, 16);
    glowGfx.lineStyle(3, anim.glowColor, anim.glowAlpha);
    glowGfx.strokeRoundedRect(x - cardW / 2 - 4, y - cardH / 2 - 4, cardW + 8, cardH + 8, 14);
    root.add(glowGfx);

    // Sealed card back
    const cardBack = scene.add.container(x, y);
    const backPanel = drawRpgPanel(scene, 0, 0, cardW, cardH, {
      fill: 0x161d2e,
      borderColor: 0x4b5563,
      borderWidth: 2,
      radius: 12,
      corners: true,
    });
    const crest = scene.add
      .text(0, 0, '?', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '42px',
        fontStyle: 'bold',
        color: '#64748b',
      })
      .setOrigin(0.5);
    cardBack.add([backPanel, crest]);
    root.add(cardBack);

    // Revealed card front (starts hidden & scaled down)
    const cardFront = scene.add.container(x, y).setAlpha(0).setScale(0.6);
    const frontPanel = drawRpgPanel(scene, 0, 0, cardW, cardH, {
      fill: anim.fillColor,
      borderColor,
      borderWidth: item.rarity === 'legend' || item.rarity === 'epic' ? 3 : 2,
      radius: 12,
      corners: true,
    });
    let avatarDisplay: Phaser.GameObjects.GameObject[];
    let cardTitle = '';
    let cardSub = '';
    let cardStatus = '';
    let statusColor = '#ffd166';

    if (item.hero) {
      const elDef = elementMap.get(item.hero.element);
      const elColor = Phaser.Display.Color.HexStringToColor(
        elDef?.color ?? '#8899aa',
      ).color;
      const heroKey = `hero-${item.hero.id}`;
      if (scene.textures.exists(heroKey)) {
        const img = scene.add.image(0, -34, heroKey);
        img.setScale(68 / img.frame.height);
        avatarDisplay = [img];
      } else {
        avatarDisplay = [
          drawRpgPanel(scene, 0, -34, 54, 54, {
            fill: elColor,
            shadeColor: 0x000000,
            borderColor: 0xe2e8f0,
            borderWidth: 2,
            radius: 10,
            shadow: false,
          }),
        ];
      }
      cardTitle = item.hero.nama;
      cardSub = `${(rarityDef?.nama ?? item.rarity).toUpperCase()} • ${item.hero.role}`;
      cardStatus = item.isDuplicate
        ? `+${item.fragmentsAdded} Fragments`
        : 'NEW HERO!';
      statusColor = item.isDuplicate ? '#ffd166' : '#06d6a0';
    } else {
      const reward = item.bonusReward!;
      const rewardStyle: Record<string, { fill: number; tag: string; iconKey?: string }> = {
        legendFragment: { fill: 0x6d28d9, tag: 'FRAG' },
        expMaterial: { fill: 0x1d4ed8, tag: 'EXP' },
        gold: { fill: 0xb45309, tag: 'GOLD' },
        gearMaterial: { fill: 0x334155, tag: 'GEAR' },
        gachaTicket: { fill: 0x0f766e, tag: 'TIX', iconKey: 'ticket-icon' },
        gem: { fill: 0x5b21b6, tag: 'GEM', iconKey: 'gem-icon' },
      };
      const st = rewardStyle[reward.kind] ?? { fill: 0x334155, tag: 'ITEM' };
      const box = drawRpgPanel(scene, 0, -34, 54, 54, {
        fill: st.fill,
        shadeColor: 0x000000,
        borderColor,
        borderWidth: 2,
        radius: 10,
        shadow: false,
      });
      if (st.iconKey && scene.textures.exists(st.iconKey)) {
        avatarDisplay = [box, scene.add.image(0, -34, st.iconKey).setDisplaySize(34, 34)];
      } else {
        avatarDisplay = [
          box,
          scene.add
            .text(0, -34, st.tag, {
              fontFamily: 'system-ui, sans-serif',
              fontSize: '12px',
              fontStyle: 'bold',
              color: '#f8fafc',
            })
            .setOrigin(0.5),
        ];
      }
      cardTitle = reward.nama;
      cardSub = `${(rarityDef?.nama ?? item.rarity).toUpperCase()} • REWARD`;
      cardStatus = reward.heroName
        ? `+${reward.amount.toLocaleString('en-US')} ${reward.heroName}`
        : `+${reward.amount.toLocaleString('en-US')}`;
      statusColor = '#ffd166';
    }
    const nameTxt = scene.add
      .text(0, 12, cardTitle, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '15px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5);
    const rarityTxt = scene.add
      .text(0, 34, cardSub, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '12px',
        fontStyle: 'bold',
        color: rarityDef?.colorHex ?? '#cbd5e1',
      })
      .setOrigin(0.5);
    const statusTxt = scene.add
      .text(0, 62, cardStatus, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '12px',
        fontStyle: 'bold',
        color: statusColor,
      })
      .setOrigin(0.5);

    cardFront.add([frontPanel, ...avatarDisplay, nameTxt, rarityTxt, statusTxt]);
    root.add(cardFront);

    slots.push({
      item,
      anim,
      cardBack,
      cardFront,
      glowGfx,
      revealed: false,
    });
  });

  // Total Value summary + Close button (shown when all revealed or on SKIP)
  const newHeroes = sorted.filter((r) => Boolean(r.hero) && !r.isDuplicate).length;
  const totalFragments = sorted.reduce((sum, r) => sum + r.fragmentsAdded, 0);
  const totalValue = sorted.reduce((sum, r) => sum + RARITY_ANIM[r.rarity].valueScore, 0);

  const summaryContainer = scene.add.container(0, 0).setAlpha(0);
  const summaryPanel = drawRpgPanel(scene, GAME_WIDTH / 2, GAME_HEIGHT - 84, 720, 68, {
    fill: 0x131926,
    borderColor: 0xc99a49,
    borderWidth: 1.5,
    radius: 12,
  });
  const summaryTxt = scene.add
    .text(
      GAME_WIDTH / 2 - 70,
      GAME_HEIGHT - 84,
      `Total Value: ${totalValue.toLocaleString('en-US')}   •   New Heroes: ${newHeroes}   •   Fragments: +${totalFragments}`,
      {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '15px',
        fontStyle: 'bold',
        color: '#ffd166',
      },
    )
    .setOrigin(0.5);
  summaryContainer.add([summaryPanel, summaryTxt]);

  createRpgButton(scene, GAME_WIDTH / 2 + 275, GAME_HEIGHT - 84, 130, 44, 'Close', {
    variant: 'gold',
    fontSize: '15px',
    container: summaryContainer,
    onClick: () => {
      cleanup();
      onClose?.();
    },
  });
  root.add(summaryContainer);

  let finished = false;
  const pendingTimers: Phaser.Time.TimerEvent[] = [];

  // Top-right "SKIP >>" button
  const skipBtn = createRpgButton(scene, GAME_WIDTH - 92, 46, 136, 42, 'SKIP >>', {
    variant: 'neutral',
    fontSize: '15px',
    container: root,
    onClick: () => revealAllInstantly(),
  });

  const showSummary = (): void => {
    if (finished) return;
    finished = true;
    skipBtn.hitArea.disableInteractive();
    skipBtn.gfx.setVisible(false);
    skipBtn.labelText.setVisible(false);
    scene.tweens.add({
      targets: summaryContainer,
      alpha: 1,
      duration: 220,
      ease: 'Sine.easeOut',
    });
  };

  const revealSingleCard = (slot: CardSlot): void => {
    if (slot.revealed) return;
    slot.revealed = true;
    slot.cardBack.setVisible(false);
    slot.cardFront.setAlpha(1).setScale(0.55);

    // Stronger bounce & glow for higher rarities
    scene.tweens.add({
      targets: slot.cardFront,
      scale: { from: 0.55, to: slot.anim.peakScale },
      duration: Math.round(slot.anim.popDurationMs * 0.6),
      ease: 'Back.easeOut',
      onComplete: () => {
        if (!slot.cardFront.scene) return;
        scene.tweens.add({
          targets: slot.cardFront,
          scale: 1,
          duration: Math.round(slot.anim.popDurationMs * 0.4),
          ease: 'Sine.easeOut',
        });
      },
    });

    scene.tweens.add({
      targets: slot.glowGfx,
      alpha: 1,
      duration: slot.anim.popDurationMs,
      ease: 'Sine.easeOut',
    });
  };

  const revealAllInstantly = (): void => {
    for (const t of pendingTimers) {
      t.remove(false);
    }
    pendingTimers.length = 0;

    for (const slot of slots) {
      scene.tweens.killTweensOf(slot.cardFront);
      scene.tweens.killTweensOf(slot.glowGfx);
      slot.revealed = true;
      slot.cardBack.setVisible(false);
      slot.cardFront.setAlpha(1).setScale(1);
      slot.glowGfx.setAlpha(1);
    }

    summaryContainer.setAlpha(1);
    showSummary();
  };

  // Schedule sequential reveals from lowest to highest rarity
  let elapsed = 160;
  slots.forEach((slot, idx) => {
    elapsed += idx === 0 ? 0 : slot.anim.anticipationMs;
    const timer = scene.time.delayedCall(elapsed, () => {
      if (finished || !root.scene) return;
      revealSingleCard(slot);
      if (idx === slots.length - 1) {
        const doneTimer = scene.time.delayedCall(slot.anim.popDurationMs + 120, () => {
          showSummary();
        });
        pendingTimers.push(doneTimer);
      }
    });
    pendingTimers.push(timer);
  });

  const cleanup = (): void => {
    for (const t of pendingTimers) {
      t.remove(false);
    }
    pendingTimers.length = 0;
    if (root.scene) {
      root.destroy();
    }
  };

  return { destroy: cleanup };
}
