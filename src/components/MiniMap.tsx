import { useMemo } from 'react';
import { getRouteCenterX, SPLIT_WINDOWS } from '../game/roadGeometry';
import type { MiniMapDot } from '../types/game';

interface MiniMapProps {
  playerX: number;
  playerY: number;
  roadLength: number;
  routeCount: 2 | 3;
  rivals: MiniMapDot[];
}

export function MiniMap({ playerX, playerY, roadLength, routeCount, rivals }: MiniMapProps) {
  const width = 164;
  const height = 104;

  const toMapX = (wx: number) => width * 0.5 + wx * 0.32;
  const toMapY = (wy: number) => height - 10 - (wy / Math.max(1, roadLength)) * (height - 20);

  const branchPaths = useMemo(() => {
    const steps = 40;
    const paths: string[] = [];
    for (let r = 0; r < routeCount; r++) {
      let d = '';
      for (let i = 0; i <= steps; i++) {
        const wy = (i / steps) * roadLength;
        const wx = getRouteCenterX(r, routeCount, wy, roadLength);
        const mx = toMapX(wx).toFixed(1);
        const my = toMapY(wy).toFixed(1);
        d += `${i === 0 ? 'M' : 'L'} ${mx} ${my} `;
      }
      paths.push(d);
    }
    return paths;
  }, [roadLength, routeCount]);

  const px = toMapX(playerX);
  const py = toMapY(playerY);

  return (
    <div
      className="hud-chamfer pointer-events-none fixed right-4 bottom-4 z-20 border p-1.5 shadow-2xl backdrop-blur-md"
      style={{
        backgroundColor: 'rgba(6, 15, 30, 0.78)',
        borderColor: 'rgba(56, 189, 248, 0.45)',
      }}
    >
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="block">
        {/* Route Paths */}
        {branchPaths.map((d, idx) => (
          <path
            key={idx}
            d={d}
            fill="none"
            stroke="rgba(56, 189, 248, 0.75)"
            strokeWidth={3.2}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ))}

        {/* Split Decision Nodes */}
        {SPLIT_WINDOWS.map((sw) => {
          const wy = sw.decisionT * roadLength;
          const my = toMapY(wy);
          return (
            <circle
              key={sw.id}
              cx={toMapX(getRouteCenterX(0, routeCount, wy, roadLength))}
              cy={my}
              r={2.5}
              fill="#e0f2fe"
            />
          );
        })}

        {/* Rival AI Dots */}
        {rivals.map((r, idx) => (
          <circle
            key={idx}
            cx={toMapX(r.x)}
            cy={toMapY(r.y)}
            r={2.2}
            fill="#facc15"
            opacity={0.85}
          />
        ))}

        {/* Player Red Arrow Marker */}
        <polygon
          points={`${px},${py - 6} ${px + 4.5},${py + 4} ${px},${py + 1.5} ${px - 4.5},${py + 4}`}
          fill="#ef4444"
          stroke="#ffffff"
          strokeWidth={0.9}
        />
      </svg>
    </div>
  );
}
