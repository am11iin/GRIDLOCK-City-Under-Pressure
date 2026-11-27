import { packColor } from '../game/seasons';

/**
 * Pixel art car template (11 wide x 19 tall, facing UP / North).
 * Legend:
 *  '.' transparent
 *  'O' dark outline / tire
 *  'B' body primary color
 *  'D' body shaded side / bumper
 *  'H' body roof highlight
 *  'W' windshield / glass
 *  'L' headlight pixel
 *  'T' taillight pixel
 */
const CAR_SPRITE_GRID: readonly string[] = [
  '..LLLLLLL..',
  '.OOBBBBBOO.',
  '.OBBBBBBB0.',
  'OOBBBBBBBBO',
  'OOBDDDDDDBO',
  '.OBWWWWWWBO',
  '.OBWWHWWBBO',
  '.OBHHHHHHBO',
  '.OBHHHHHHBO',
  'OOBHHHHHHBO',
  'OOBHHHHHHBO',
  '.OBDDDDDDBO',
  '.OBWWWWWWBO',
  '.OBBBBBBBBO',
  'OOBBBBBBBBO',
  'OOBBBBBBBBO',
  '.OBDDDDDDBO',
  '.OOTTTTTTOO',
  '..OOOOOOO..',
];

const CAR_PALETTES = {
  player: {
    body: packColor(34, 211, 238),
    dark: packColor(8, 145, 178),
    highlight: packColor(165, 243, 252),
  },
  red: {
    body: packColor(239, 68, 68),
    dark: packColor(153, 27, 27),
    highlight: packColor(252, 165, 165),
  },
  amber: {
    body: packColor(245, 158, 11),
    dark: packColor(180, 83, 9),
    highlight: packColor(253, 224, 71),
  },
  emerald: {
    body: packColor(16, 185, 129),
    dark: packColor(6, 95, 70),
    highlight: packColor(110, 231, 183),
  },
  violet: {
    body: packColor(168, 85, 247),
    dark: packColor(107, 33, 168),
    highlight: packColor(216, 180, 254),
  },
  white: {
    body: packColor(226, 232, 240),
    dark: packColor(148, 163, 184),
    highlight: packColor(255, 255, 255),
  },
  rival: {
    body: packColor(251, 113, 133),
    dark: packColor(159, 18, 57),
    highlight: packColor(254, 205, 211),
  },
} as const;

export type CarColorKey = keyof typeof CAR_PALETTES;

const OUTLINE = packColor(10, 14, 22);
const GLASS = packColor(18, 32, 54);
const HEADLIGHT_ON = packColor(255, 250, 200);
const TAILLIGHT_DIM = packColor(150, 25, 35);
const TAILLIGHT_BRAKE = packColor(255, 45, 70);

export interface CompiledCarSprite {
  width: number;
  height: number;
  pixels: Uint32Array;
}

const spriteCache = new Map<string, CompiledCarSprite>();

export function getCarSprite(colorKey: CarColorKey, braking: boolean): CompiledCarSprite {
  const key = `${colorKey}:${braking ? '1' : '0'}`;
  const cached = spriteCache.get(key);
  if (cached) return cached;

  const height = CAR_SPRITE_GRID.length;
  const width = CAR_SPRITE_GRID[0]!.length;
  const pixels = new Uint32Array(width * height);
  const pal = CAR_PALETTES[colorKey];

  for (let y = 0; y < height; y++) {
    const row = CAR_SPRITE_GRID[y]!;
    for (let x = 0; x < width; x++) {
      const ch = row[x]!;
      let col = 0;
      switch (ch) {
        case '.':
          col = 0;
          break;
        case 'O':
        case '0':
          col = OUTLINE;
          break;
        case 'B':
          col = pal.body;
          break;
        case 'D':
          col = pal.dark;
          break;
        case 'H':
          col = pal.highlight;
          break;
        case 'W':
          col = GLASS;
          break;
        case 'L':
          col = HEADLIGHT_ON;
          break;
        case 'T':
          col = braking ? TAILLIGHT_BRAKE : TAILLIGHT_DIM;
          break;
      }
      pixels[y * width + x] = col;
    }
  }

  const compiled: CompiledCarSprite = { width, height, pixels };
  spriteCache.set(key, compiled);
  return compiled;
}

/**
 * Tiny 3x5 pixel font bitmaps for crisp road surface markings & minimal world tags.
 */
const MINI_FONT: Record<string, readonly number[]> = {
  A: [0b010, 0b101, 0b111, 0b101, 0b101],
  B: [0b110, 0b101, 0b110, 0b101, 0b110],
  C: [0b011, 0b100, 0b100, 0b100, 0b011],
  D: [0b110, 0b101, 0b101, 0b101, 0b110],
  E: [0b111, 0b100, 0b110, 0b100, 0b111],
  F: [0b111, 0b100, 0b110, 0b100, 0b100],
  G: [0b011, 0b100, 0b101, 0b101, 0b011],
  H: [0b101, 0b101, 0b111, 0b101, 0b101],
  I: [0b111, 0b010, 0b010, 0b010, 0b111],
  J: [0b001, 0b001, 0b001, 0b101, 0b010],
  K: [0b101, 0b101, 0b110, 0b101, 0b101],
  L: [0b100, 0b100, 0b100, 0b100, 0b111],
  M: [0b101, 0b111, 0b111, 0b101, 0b101],
  N: [0b101, 0b111, 0b111, 0b111, 0b101],
  O: [0b010, 0b101, 0b101, 0b101, 0b010],
  P: [0b110, 0b101, 0b110, 0b100, 0b100],
  Q: [0b010, 0b101, 0b101, 0b111, 0b011],
  R: [0b110, 0b101, 0b110, 0b101, 0b101],
  S: [0b011, 0b100, 0b010, 0b001, 0b110],
  T: [0b111, 0b010, 0b010, 0b010, 0b010],
  U: [0b101, 0b101, 0b101, 0b101, 0b111],
  V: [0b101, 0b101, 0b101, 0b101, 0b010],
  W: [0b101, 0b101, 0b111, 0b111, 0b101],
  X: [0b101, 0b101, 0b010, 0b101, 0b101],
  Y: [0b101, 0b101, 0b010, 0b010, 0b010],
  Z: [0b111, 0b001, 0b010, 0b100, 0b111],
  '0': [0b111, 0b101, 0b101, 0b101, 0b111],
  '1': [0b010, 0b110, 0b010, 0b010, 0b111],
  '2': [0b110, 0b001, 0b010, 0b100, 0b111],
  '3': [0b110, 0b001, 0b010, 0b001, 0b110],
  '4': [0b101, 0b101, 0b111, 0b001, 0b001],
  '5': [0b111, 0b100, 0b110, 0b001, 0b110],
  '6': [0b011, 0b100, 0b111, 0b101, 0b111],
  '7': [0b111, 0b001, 0b010, 0b010, 0b010],
  '8': [0b111, 0b101, 0b111, 0b101, 0b111],
  '9': [0b111, 0b101, 0b111, 0b001, 0b110],
  '$': [0b010, 0b111, 0b110, 0b011, 0b010],
  '!': [0b010, 0b010, 0b010, 0b000, 0b010],
  '<': [0b001, 0b010, 0b100, 0b010, 0b001],
  '>': [0b100, 0b010, 0b001, 0b010, 0b100],
  '-': [0b000, 0b000, 0b111, 0b000, 0b000],
  ' ': [0b000, 0b000, 0b000, 0b000, 0b000],
};

export function getGlyph(ch: string): readonly number[] | undefined {
  return MINI_FONT[ch.toUpperCase()];
}
