import Phaser from 'phaser';

export type RpgButtonVariant =
  | 'primary'
  | 'gold'
  | 'success'
  | 'danger'
  | 'neutral'
  | 'amber'
  | 'violet';

interface VariantPalette {
  fill: number;
  hoverFill: number;
  shade: number;
  border: number;
  hoverBorder: number;
  text: string;
}

const BUTTON_PALETTES: Record<RpgButtonVariant, VariantPalette> = {
  primary: {
    fill: 0x243b6b,
    hoverFill: 0x2e4b85,
    shade: 0x18284a,
    border: 0x5c7eb8,
    hoverBorder: 0x89a8de,
    text: '#f1f5f9',
  },
  gold: {
    fill: 0x70501e,
    hoverFill: 0x8a6326,
    shade: 0x4d3512,
    border: 0xc99a49,
    hoverBorder: 0xe6be6e,
    text: '#fef3c7',
  },
  amber: {
    fill: 0x7a4618,
    hoverFill: 0x94561f,
    shade: 0x522e0e,
    border: 0xd48b45,
    hoverBorder: 0xeba967,
    text: '#fff7ed',
  },
  success: {
    fill: 0x1c523e,
    hoverFill: 0x246950,
    shade: 0x12382a,
    border: 0x4aa380,
    hoverBorder: 0x6ec4a2,
    text: '#ecfdf5',
  },
  danger: {
    fill: 0x662229,
    hoverFill: 0x802c35,
    shade: 0x45151a,
    border: 0xb3525b,
    hoverBorder: 0xd4747d,
    text: '#fef2f2',
  },
  violet: {
    fill: 0x462d6b,
    hoverFill: 0x583a85,
    shade: 0x2e1c47,
    border: 0x8e6ec2,
    hoverBorder: 0xb094de,
    text: '#f5f3ff',
  },
  neutral: {
    fill: 0x222836,
    hoverFill: 0x2e3647,
    shade: 0x151922,
    border: 0x4d5870,
    hoverBorder: 0x73829e,
    text: '#e2e8f0',
  },
};

export interface RpgPanelOptions {
  fill?: number;
  fillAlpha?: number;
  shadeColor?: number;
  borderColor?: number;
  borderAlpha?: number;
  borderWidth?: number;
  radius?: number;
  shadow?: boolean;
  corners?: boolean;
  container?: Phaser.GameObjects.Container;
}

/**
 * Draws a grounded dark-fantasy RPG panel centered at (x, y) with drop shadow,
 * subtle vertical depth shading, top inner bevel highlight, and optional corner accents.
 */
export function drawRpgPanel(
  scene: Phaser.Scene,
  x: number,
  y: number,
  w: number,
  h: number,
  opts: RpgPanelOptions = {},
): Phaser.GameObjects.Graphics {
  const {
    fill = 0x161a24,
    fillAlpha = 0.94,
    shadeColor = 0x0c0f16,
    borderColor = 0x4d5870,
    borderAlpha = 0.85,
    borderWidth = 1.5,
    radius = 10,
    shadow = true,
    corners = false,
    container,
  } = opts;

  const left = x - w / 2;
  const top = y - h / 2;
  const gfx = scene.add.graphics();

  if (shadow) {
    gfx.fillStyle(0x04060b, 0.52);
    gfx.fillRoundedRect(left + 1, top + 3, w, h, radius);
  }

  gfx.fillStyle(fill, fillAlpha);
  gfx.fillRoundedRect(left, top, w, h, radius);

  if (h >= 16) {
    const innerR = Math.max(0, radius - 2);
    gfx.fillStyle(shadeColor, 0.42);
    gfx.fillRoundedRect(left + 2, y, w - 4, h / 2 - 2, {
      tl: 0,
      tr: 0,
      bl: innerR,
      br: innerR,
    });
  }

  if (w >= 20 && h >= 16) {
    gfx.lineStyle(1, 0xffffff, 0.08);
    gfx.strokeRoundedRect(
      left + 1.5,
      top + 1.5,
      w - 3,
      h - 3,
      Math.max(1, radius - 1),
    );
  }

  gfx.lineStyle(borderWidth, borderColor, borderAlpha);
  gfx.strokeRoundedRect(left, top, w, h, radius);

  if (corners && w >= 48 && h >= 36) {
    const tick = 8;
    const inset = 4;
    gfx.lineStyle(1.5, borderColor, Math.min(1, borderAlpha + 0.1));
    // Top-left
    gfx.beginPath();
    gfx.moveTo(left + inset, top + inset + tick);
    gfx.lineTo(left + inset, top + inset);
    gfx.lineTo(left + inset + tick, top + inset);
    // Top-right
    gfx.moveTo(left + w - inset - tick, top + inset);
    gfx.lineTo(left + w - inset, top + inset);
    gfx.lineTo(left + w - inset, top + inset + tick);
    // Bottom-left
    gfx.moveTo(left + inset, top + h - inset - tick);
    gfx.lineTo(left + inset, top + h - inset);
    gfx.lineTo(left + inset + tick, top + h - inset);
    // Bottom-right
    gfx.moveTo(left + w - inset - tick, top + h - inset);
    gfx.lineTo(left + w - inset, top + h - inset);
    gfx.lineTo(left + w - inset, top + h - inset - tick);
    gfx.strokePath();
  }

  if (container) {
    container.add(gfx);
  }
  return gfx;
}

export interface RpgButtonOptions {
  variant?: RpgButtonVariant;
  disabled?: boolean;
  fontSize?: string;
  textColor?: string;
  radius?: number;
  onClick?: () => void;
  container?: Phaser.GameObjects.Container;
  wordWrapWidth?: number;
}

export interface RpgButtonHandle {
  gfx: Phaser.GameObjects.Graphics;
  hitArea: Phaser.GameObjects.Rectangle;
  labelText: Phaser.GameObjects.Text;
  setLabel: (text: string) => void;
  setVariant: (variant: RpgButtonVariant) => void;
  setDisabled: (disabled: boolean) => void;
}

/**
 * Creates a bevelled, interactive RPG button centered at (x, y) with hover/press feedback.
 */
export function createRpgButton(
  scene: Phaser.Scene,
  x: number,
  y: number,
  w: number,
  h: number,
  label: string,
  opts: RpgButtonOptions = {},
): RpgButtonHandle {
  let currentVariant: RpgButtonVariant = opts.variant ?? 'neutral';
  let isDisabled = opts.disabled ?? false;
  let isHovered = false;
  let isPressed = false;
  const radius = opts.radius ?? 8;

  const gfx = scene.add.graphics();
  const left = x - w / 2;
  const top = y - h / 2;

  const draw = (): void => {
    const pal = BUTTON_PALETTES[currentVariant];
    const fillCol = isDisabled
      ? 0x1a1e29
      : isHovered
        ? pal.hoverFill
        : pal.fill;
    const borderCol = isDisabled
      ? 0x333b4d
      : isHovered
        ? pal.hoverBorder
        : pal.border;
    const yOff = isPressed && !isDisabled ? 1 : 0;

    gfx.clear();
    if (!isDisabled) {
      gfx.fillStyle(0x04060b, 0.5);
      gfx.fillRoundedRect(left + 1, top + 3, w, h, radius);
    }

    gfx.fillStyle(fillCol, isDisabled ? 0.72 : 1);
    gfx.fillRoundedRect(left, top + yOff, w, h, radius);

    if (!isDisabled && h >= 16) {
      gfx.fillStyle(pal.shade, 0.42);
      gfx.fillRoundedRect(left + 2, y + yOff, w - 4, h / 2 - 2, {
        tl: 0,
        tr: 0,
        bl: Math.max(0, radius - 2),
        br: Math.max(0, radius - 2),
      });
      gfx.lineStyle(1, 0xffffff, isHovered ? 0.18 : 0.11);
      gfx.strokeRoundedRect(
        left + 1.5,
        top + 1.5 + yOff,
        w - 3,
        h - 3,
        Math.max(1, radius - 1),
      );
    }

    gfx.lineStyle(1.5, borderCol, isDisabled ? 0.55 : 0.95);
    gfx.strokeRoundedRect(left, top + yOff, w, h, radius);
  };

  draw();

  const hitArea = scene.add
    .rectangle(x, y, w, h, 0x000000, 0)
    .setInteractive({ useHandCursor: !isDisabled });

  const labelText = scene.add
    .text(x, y, label, {
      fontFamily: 'system-ui, sans-serif',
      fontSize: opts.fontSize ?? '15px',
      fontStyle: 'bold',
      color: isDisabled ? '#64748b' : (opts.textColor ?? BUTTON_PALETTES[currentVariant].text),
      align: 'center',
      wordWrap: opts.wordWrapWidth ? { width: opts.wordWrapWidth } : undefined,
    })
    .setOrigin(0.5);

  hitArea.on('pointerover', () => {
    if (isDisabled) return;
    isHovered = true;
    draw();
  });

  hitArea.on('pointerout', () => {
    isHovered = false;
    isPressed = false;
    labelText.setY(y);
    draw();
  });

  hitArea.on('pointerdown', () => {
    if (isDisabled) return;
    isPressed = true;
    labelText.setY(y + 1);
    draw();
    opts.onClick?.();
  });

  hitArea.on('pointerup', () => {
    isPressed = false;
    labelText.setY(y);
    draw();
  });

  if (opts.container) {
    opts.container.add([gfx, hitArea, labelText]);
  }

  return {
    gfx,
    hitArea,
    labelText,
    setLabel: (text: string) => labelText.setText(text),
    setVariant: (variant: RpgButtonVariant) => {
      currentVariant = variant;
      if (!isDisabled) {
        labelText.setColor(opts.textColor ?? BUTTON_PALETTES[currentVariant].text);
      }
      draw();
    },
    setDisabled: (disabled: boolean) => {
      isDisabled = disabled;
      if (hitArea.input) {
        hitArea.input.cursor = disabled ? 'default' : 'pointer';
      }
      labelText.setColor(
        disabled ? '#64748b' : (opts.textColor ?? BUTTON_PALETTES[currentVariant].text),
      );
      draw();
    },
  };
}
