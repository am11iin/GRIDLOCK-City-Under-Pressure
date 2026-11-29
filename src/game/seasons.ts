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

export interface CityPalette {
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
  particlePrimary: number;
  particleSecondary: number;
  headlightRGB: [number, number, number];
}

/**
 * Single Summer city color palette for all 4 missions and backdrop.
 */
export const SUMMER_PALETTE: CityPalette = {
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
  particlePrimary: packColor(253, 224, 71),
  particleSecondary: packColor(251, 146, 60),
  headlightRGB: [255, 250, 200],
};
