import type { SeasonId } from '../types/game';

/**
 * Pack RGBA bytes (0..255) into a 32-bit unsigned integer matching little-endian ImageData layout.
 * Using little-endian ABGR order lets us blit directly into a Uint32Array view over ImageData.data.buffer.
 */
const IS_LITTLE_ENDIAN = (() => {
  const buf = new ArrayBuffer(4);
  new Uint32Array(buf)[0] = 0x0a0b0c0d;
  return new Uint8Array(buf)[0] === 0x0d;
})();

export function packColor(r: number, g: number, b: number, a = 255): number {
  if (IS_LITTLE_ENDIAN) {
    return ((a & 0xff) << 24) | ((b & 0xff) << 16) | ((g & 0xff) << 8) | (r & 0xff);
  }
  return ((r & 0xff) << 24) | ((g & 0xff) << 16) | ((b & 0xff) << 8) | (a & 0xff);
}

export function unpackRGBA(color: number): [number, number, number, number] {
  if (IS_LITTLE_ENDIAN) {
    return [
      color & 0xff,
      (color >>> 8) & 0xff,
      (color >>> 16) & 0xff,
      (color >>> 24) & 0xff,
    ];
  }
  return [
    (color >>> 24) & 0xff,
    (color >>> 16) & 0xff,
    (color >>> 8) & 0xff,
    color & 0xff,
  ];
}

export interface SeasonPalette {
  id: SeasonId;
  label: string;
  emoji: string;
  grassBase: number;
  grassShade: number;
  grassHighlight: number;
  sidewalk: number;
  curb: number;
  asphalt: number;
  asphaltGrain: number;
  laneLine: number;
  centerLine: number;
  buildingWall: number;
  buildingRoof: number;
  buildingWindowLit: number;
  buildingWindowDim: number;
  treeCanopy: number;
  treeAccent: number;
  treeTrunk: number;
  water: number;
  waterHighlight: number;
  particlePrimary: number;
  particleSecondary: number;
  ambientGlowRGB: [number, number, number];
  headlightRGB: [number, number, number];
  shortcutDeck: number;
  shortcutStripe: number;
}

export const SEASON_ORDER: SeasonId[] = ['spring', 'summer', 'autumn', 'winter'];

export const SEASON_PALETTES: Record<SeasonId, SeasonPalette> = {
  spring: {
    id: 'spring',
    label: 'Spring',
    emoji: '🌸',
    grassBase: packColor(44, 98, 66),
    grassShade: packColor(34, 78, 54),
    grassHighlight: packColor(64, 128, 86),
    sidewalk: packColor(74, 82, 92),
    curb: packColor(115, 125, 138),
    asphalt: packColor(36, 40, 50),
    asphaltGrain: packColor(44, 49, 61),
    laneLine: packColor(225, 232, 240),
    centerLine: packColor(244, 114, 182),
    buildingWall: packColor(38, 44, 62),
    buildingRoof: packColor(52, 60, 84),
    buildingWindowLit: packColor(253, 224, 71),
    buildingWindowDim: packColor(71, 85, 105),
    treeCanopy: packColor(244, 114, 182),
    treeAccent: packColor(251, 207, 232),
    treeTrunk: packColor(92, 64, 51),
    water: packColor(24, 96, 128),
    waterHighlight: packColor(56, 189, 248),
    particlePrimary: packColor(251, 207, 232),
    particleSecondary: packColor(244, 114, 182),
    ambientGlowRGB: [244, 114, 182],
    headlightRGB: [255, 245, 220],
    shortcutDeck: packColor(68, 54, 78),
    shortcutStripe: packColor(244, 114, 182),
  },
  summer: {
    id: 'summer',
    label: 'Summer',
    emoji: '☀️',
    grassBase: packColor(30, 82, 60),
    grassShade: packColor(20, 62, 46),
    grassHighlight: packColor(46, 110, 78),
    sidewalk: packColor(58, 70, 86),
    curb: packColor(100, 116, 139),
    asphalt: packColor(26, 33, 46),
    asphaltGrain: packColor(34, 43, 59),
    laneLine: packColor(226, 232, 240),
    centerLine: packColor(250, 204, 21),
    buildingWall: packColor(24, 38, 60),
    buildingRoof: packColor(36, 54, 84),
    buildingWindowLit: packColor(34, 211, 238),
    buildingWindowDim: packColor(51, 65, 85),
    treeCanopy: packColor(34, 197, 94),
    treeAccent: packColor(74, 222, 128),
    treeTrunk: packColor(92, 64, 45),
    water: packColor(14, 116, 144),
    waterHighlight: packColor(34, 211, 238),
    particlePrimary: packColor(253, 224, 71),
    particleSecondary: packColor(251, 146, 60),
    ambientGlowRGB: [34, 211, 238],
    headlightRGB: [255, 250, 200],
    shortcutDeck: packColor(64, 56, 36),
    shortcutStripe: packColor(250, 204, 21),
  },
  autumn: {
    id: 'autumn',
    label: 'Autumn',
    emoji: '🍂',
    grassBase: packColor(92, 64, 34),
    grassShade: packColor(68, 46, 24),
    grassHighlight: packColor(124, 86, 42),
    sidewalk: packColor(72, 60, 54),
    curb: packColor(120, 102, 92),
    asphalt: packColor(36, 32, 34),
    asphaltGrain: packColor(46, 41, 44),
    laneLine: packColor(245, 235, 220),
    centerLine: packColor(245, 158, 11),
    buildingWall: packColor(48, 34, 30),
    buildingRoof: packColor(68, 48, 42),
    buildingWindowLit: packColor(251, 191, 36),
    buildingWindowDim: packColor(87, 68, 60),
    treeCanopy: packColor(234, 88, 12),
    treeAccent: packColor(245, 158, 11),
    treeTrunk: packColor(72, 46, 32),
    water: packColor(30, 74, 92),
    waterHighlight: packColor(103, 168, 186),
    particlePrimary: packColor(249, 115, 22),
    particleSecondary: packColor(239, 68, 68),
    ambientGlowRGB: [245, 158, 11],
    headlightRGB: [255, 228, 175],
    shortcutDeck: packColor(76, 48, 28),
    shortcutStripe: packColor(245, 158, 11),
  },
  winter: {
    id: 'winter',
    label: 'Winter',
    emoji: '❄️',
    grassBase: packColor(178, 198, 218),
    grassShade: packColor(148, 172, 198),
    grassHighlight: packColor(218, 234, 248),
    sidewalk: packColor(92, 108, 128),
    curb: packColor(148, 168, 192),
    asphalt: packColor(28, 36, 52),
    asphaltGrain: packColor(38, 48, 68),
    laneLine: packColor(224, 242, 254),
    centerLine: packColor(125, 211, 252),
    buildingWall: packColor(30, 44, 68),
    buildingRoof: packColor(200, 220, 240),
    buildingWindowLit: packColor(254, 240, 138),
    buildingWindowDim: packColor(71, 85, 105),
    treeCanopy: packColor(186, 230, 253),
    treeAccent: packColor(240, 249, 255),
    treeTrunk: packColor(78, 66, 62),
    water: packColor(18, 78, 114),
    waterHighlight: packColor(186, 230, 253),
    particlePrimary: packColor(240, 249, 255),
    particleSecondary: packColor(125, 211, 252),
    ambientGlowRGB: [125, 211, 252],
    headlightRGB: [220, 245, 255],
    shortcutDeck: packColor(44, 60, 88),
    shortcutStripe: packColor(125, 211, 252),
  },
};
