/**
 * Long scrolling multi-split highway geometry for GRIDLOCK: City Under Pressure.
 * World Y runs from 0 (Start Plaza) up to roadLength (Downtown Finish Plaza, 4000..4500 px).
 * World X is centered around 0, featuring 3 sequential split/merge zones per mission.
 */

export interface SplitWindow {
  id: number;
  startT: number;
  decisionT: number;
  peakStartT: number;
  peakEndT: number;
  endT: number;
}

export const SPLIT_WINDOWS: readonly SplitWindow[] = [
  { id: 0, startT: 0.08, decisionT: 0.115, peakStartT: 0.145, peakEndT: 0.275, endT: 0.34 },
  { id: 1, startT: 0.39, decisionT: 0.425, peakStartT: 0.455, peakEndT: 0.585, endT: 0.65 },
  { id: 2, startT: 0.70, decisionT: 0.735, peakStartT: 0.765, peakEndT: 0.875, endT: 0.935 },
] as const;

export const CROSS_STREETS_T: readonly number[] = [0.21, 0.365, 0.52, 0.675, 0.82] as const;

export function clamp(val: number, min: number, max: number): number {
  return val < min ? min : val > max ? max : val;
}

export function smoothstep(t: number): number {
  const c = clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
}

/**
 * Returns the active split window index (-1 if on merged avenue) and smooth [0..1] separation envelope.
 */
export function getSplitEnvelope(t: number): { splitIdx: number; envelope: number } {
  const ct = clamp(t, 0, 1);
  for (let i = 0; i < SPLIT_WINDOWS.length; i++) {
    const w = SPLIT_WINDOWS[i]!;
    if (ct >= w.startT && ct <= w.endT) {
      const rampIn = smoothstep((ct - w.startT) / (w.peakStartT - w.startT));
      const rampOut = 1 - smoothstep((ct - w.peakEndT) / (w.endT - w.peakEndT));
      return { splitIdx: i, envelope: Math.min(rampIn, rampOut) };
    }
  }
  return { splitIdx: -1, envelope: 0 };
}

/**
 * Sweeping Summer highway horizontal bend so driving feels dynamic even along merged sections.
 */
export function getHighwayCurveX(t: number): number {
  const ct = clamp(t, 0, 1);
  const startFade = smoothstep(ct / 0.08);
  const endFade = 1 - smoothstep((ct - 0.93) / 0.07);
  const mask = Math.min(startFade, endFade);
  return Math.sin(ct * Math.PI * 5.0) * 18 * mask;
}

/**
 * Half-width of the drivable asphalt lane(s) at progress t.
 */
export function getRoadHalfWidth(t: number, routeCount: 2 | 3): number {
  const { envelope } = getSplitEnvelope(t);
  const mergedHalf = routeCount === 3 ? 44 : 40;
  const branchHalf = routeCount === 3 ? 21 : 27;
  return mergedHalf + (branchHalf - mergedHalf) * envelope;
}

/**
 * Computes world X center of a specific branch (0..routeCount-1) at world distance y.
 */
export function getRouteCenterX(
  routeIdx: number,
  routeCount: 2 | 3,
  y: number,
  roadLength: number
): number {
  const t = clamp(y / roadLength, 0, 1);
  const baseX = getHighwayCurveX(t);
  const { envelope } = getSplitEnvelope(t);
  if (envelope <= 0.0001) return baseX;

  if (routeCount === 2) {
    const spread = routeIdx === 0 ? -90 : 90;
    return baseX + spread * envelope;
  }

  // 3 routes: 0 = R1 (Left), 1 = R2 (Center), 2 = R3 (Right)
  const spread = routeIdx === 0 ? -122 : routeIdx === 2 ? 122 : 0;
  return baseX + spread * envelope;
}

/**
 * Smooth forward road tangent angle (radians, 0 = straight up +Y, positive = curving right +X).
 */
export function getRouteHeadingAngle(
  routeIdx: number,
  routeCount: 2 | 3,
  y: number,
  roadLength: number
): number {
  const eps = 18;
  const x0 = getRouteCenterX(routeIdx, routeCount, y - eps, roadLength);
  const x1 = getRouteCenterX(routeIdx, routeCount, y + eps, roadLength);
  return Math.atan2(x1 - x0, eps * 2);
}

/**
 * Finds the nearest road branch to world position (x, y) and tells whether the car is on asphalt.
 */
export function nearestBranchAtPosition(
  x: number,
  y: number,
  routeCount: 2 | 3,
  roadLength: number
): {
  branchIdx: number;
  centerX: number;
  distFromCenter: number;
  roadHalfW: number;
  onAsphalt: boolean;
} {
  const t = clamp(y / roadLength, 0, 1);
  const roadHalfW = getRoadHalfWidth(t, routeCount);

  let bestBranch = 0;
  let bestCenterX = getRouteCenterX(0, routeCount, y, roadLength);
  let bestDist = Math.abs(x - bestCenterX);

  for (let i = 1; i < routeCount; i++) {
    const cx = getRouteCenterX(i, routeCount, y, roadLength);
    const d = Math.abs(x - cx);
    if (d < bestDist) {
      bestDist = d;
      bestBranch = i;
      bestCenterX = cx;
    }
  }

  return {
    branchIdx: bestBranch,
    centerX: bestCenterX,
    distFromCenter: x - bestCenterX,
    roadHalfW,
    onAsphalt: bestDist <= roadHalfW + 1,
  };
}
