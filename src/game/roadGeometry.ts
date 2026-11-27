import type { MissionConfig, RouteBranch } from '../types/game';

export interface RoadCorridor {
  branch: RouteBranch | 'main' | 'shortcut';
  centerX: number;
  halfWidth: number;
}

export interface RoadGeometryParams {
  mission: MissionConfig;
  shortcutOpen: boolean;
}

export const Y_SPLIT_START = 360;
export const Y_SPLIT_END = 560;
export const Y_BRIDGE_START = 1040;
export const Y_BRIDGE_END = 1320;

export function smoothstep(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

export function getMergeBounds(mission: MissionConfig): { mergeStart: number; mergeEnd: number } {
  return {
    mergeStart: mission.roadLength - 560,
    mergeEnd: mission.roadLength - 360,
  };
}

export function getCrossroadsYs(mission: MissionConfig): number[] {
  if (!mission.hasCrossroads) return [];
  if (mission.id === 3) {
    return [240, mission.roadLength - 210];
  }
  // Mission 4: midnight blackout crossroads right before downtown finish
  return [mission.roadLength - 220];
}

export function getRoadCorridorsAtY(y: number, params: RoadGeometryParams): RoadCorridor[] {
  const { mission, shortcutOpen } = params;
  const { mergeStart, mergeEnd } = getMergeBounds(mission);

  if (mission.branches === 2) {
    if (y <= Y_SPLIT_START || y >= mergeEnd) {
      return [{ branch: 'main', centerX: 0, halfWidth: 68 }];
    }

    let splitFactor = 1;
    if (y < Y_SPLIT_END) {
      splitFactor = smoothstep((y - Y_SPLIT_START) / (Y_SPLIT_END - Y_SPLIT_START));
    } else if (y > mergeStart) {
      splitFactor = 1 - smoothstep((y - mergeStart) / (mergeEnd - mergeStart));
    }

    const leftCenter = -34 - 62 * splitFactor;
    const rightCenter = 34 + 62 * splitFactor;
    const corridors: RoadCorridor[] = [
      { branch: 'left', centerX: leftCenter, halfWidth: 34 },
      { branch: 'right', centerX: rightCenter, halfWidth: 34 },
    ];

    if (mission.hasShortcut && shortcutOpen && y >= Y_BRIDGE_START - 24 && y <= Y_BRIDGE_END + 24) {
      const bt = (y - Y_BRIDGE_START) / (Y_BRIDGE_END - Y_BRIDGE_START);
      const clampedBt = Math.max(0, Math.min(1, bt));
      const bridgeCenter = -96 + 192 * clampedBt;
      corridors.push({ branch: 'shortcut', centerX: bridgeCenter, halfWidth: 22 });
    }

    return corridors;
  }

  // 3 branches (Mission 4)
  if (y <= Y_SPLIT_START || y >= mergeEnd) {
    return [{ branch: 'main', centerX: 0, halfWidth: 88 }];
  }

  let splitFactor = 1;
  if (y < Y_SPLIT_END) {
    splitFactor = smoothstep((y - Y_SPLIT_START) / (Y_SPLIT_END - Y_SPLIT_START));
  } else if (y > mergeStart) {
    splitFactor = 1 - smoothstep((y - mergeStart) / (mergeEnd - mergeStart));
  }

  const leftCenter = -58 - 66 * splitFactor;
  const rightCenter = 58 + 66 * splitFactor;
  const corridors: RoadCorridor[] = [
    { branch: 'left', centerX: leftCenter, halfWidth: 30 },
    { branch: 'center', centerX: 0, halfWidth: 28 },
    { branch: 'right', centerX: rightCenter, halfWidth: 30 },
  ];

  if (mission.hasShortcut && shortcutOpen && y >= Y_BRIDGE_START - 24 && y <= Y_BRIDGE_END + 24) {
    const bt = (y - Y_BRIDGE_START) / (Y_BRIDGE_END - Y_BRIDGE_START);
    const clampedBt = Math.max(0, Math.min(1, bt));
    const bridgeCenter = -124 + 248 * clampedBt;
    corridors.push({ branch: 'shortcut', centerX: bridgeCenter, halfWidth: 20 });
  }

  return corridors;
}

export function isOnAsphalt(x: number, y: number, params: RoadGeometryParams): {
  onRoad: boolean;
  onCrossStreet: boolean;
  nearestBranch: RouteBranch | 'main';
  corridorCenterX: number;
  corridorHalfWidth: number;
} {
  const crossYs = getCrossroadsYs(params.mission);
  for (const cy of crossYs) {
    if (Math.abs(y - cy) <= 22) {
      // Cross street intersects main road horizontally
      if (Math.abs(x) <= 240) {
        const cor = getRoadCorridorsAtY(y, params)[0];
        return {
          onRoad: true,
          onCrossStreet: true,
          nearestBranch: cor && cor.branch !== 'shortcut' ? cor.branch : 'main',
          corridorCenterX: cor?.centerX ?? 0,
          corridorHalfWidth: cor?.halfWidth ?? 68,
        };
      }
    }
  }

  const corridors = getRoadCorridorsAtY(y, params);
  let bestCorridor = corridors[0]!;
  let minDist = Infinity;

  for (const c of corridors) {
    const d = Math.abs(x - c.centerX);
    if (d <= c.halfWidth) {
      return {
        onRoad: true,
        onCrossStreet: false,
        nearestBranch: c.branch === 'shortcut' ? 'right' : c.branch,
        corridorCenterX: c.centerX,
        corridorHalfWidth: c.halfWidth,
      };
    }
    const edgeDist = d - c.halfWidth;
    if (edgeDist < minDist) {
      minDist = edgeDist;
      bestCorridor = c;
    }
  }

  return {
    onRoad: false,
    onCrossStreet: false,
    nearestBranch: bestCorridor.branch === 'shortcut' ? 'right' : bestCorridor.branch,
    corridorCenterX: bestCorridor.centerX,
    corridorHalfWidth: bestCorridor.halfWidth,
  };
}

export function getBranchTargetX(y: number, branch: RouteBranch, params: RoadGeometryParams): number {
  const corridors = getRoadCorridorsAtY(y, params);
  const found = corridors.find((c) => c.branch === branch);
  if (found) return found.centerX;
  return 0;
}
