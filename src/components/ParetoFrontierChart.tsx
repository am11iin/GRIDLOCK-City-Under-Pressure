import type { ParetoConfig } from '../types/game';

interface ParetoFrontierChartProps {
  configs: readonly ParetoConfig[];
  selectedId: string;
  onSelectConfig: (cfg: ParetoConfig) => void;
}

/**
 * Plots all 8 traffic configurations in utility space:
 * X = Driver 1 Utility (-t1), Y = Mean Utility of Drivers 2 & 3 (-(t2+t3)/2).
 * Clearly highlights Pareto-optimal frontier points vs Pareto-dominated outcomes (including Selfish Nash).
 */
export function ParetoFrontierChart({
  configs,
  selectedId,
  onSelectConfig,
}: ParetoFrontierChartProps) {
  const width = 240;
  const height = 148;
  const padL = 28;
  const padR = 14;
  const padT = 14;
  const padB = 24;

  // Compute coordinate ranges from utilities
  const xs = configs.map((c) => c.utilities[0]);
  const ys = configs.map((c) => (c.utilities[1] + c.utilities[2]) / 2);
  const minX = Math.min(...xs) - 1;
  const maxX = Math.max(...xs) + 1;
  const minY = Math.min(...ys) - 1;
  const maxY = Math.max(...ys) + 1;

  const toSvgX = (ux: number) =>
    padL + ((ux - minX) / (maxX - minX)) * (width - padL - padR);
  const toSvgY = (uy: number) =>
    height - padB - ((uy - minY) / (maxY - minY)) * (height - padT - padB);

  const frontierPoints = configs
    .filter((c) => c.isParetoOptimal)
    .sort((a, b) => a.utilities[0] - b.utilities[0]);

  const frontierPath = frontierPoints
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${toSvgX(p.utilities[0]).toFixed(1)} ${toSvgY((p.utilities[1] + p.utilities[2]) / 2).toFixed(1)}`)
    .join(' ');

  return (
    <div className="flex flex-col items-center">
      <div className="mb-1 flex w-full items-center justify-between text-[10px] font-semibold">
        <span className="text-emerald-400">● Pareto Frontier</span>
        <span className="text-amber-400">▲ Selfish Nash</span>
      </div>
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        className="rounded-xl border border-white/10 bg-black/40"
      >
        {/* Grid axes */}
        <line
          x1={padL}
          y1={height - padB}
          x2={width - padR}
          y2={height - padB}
          stroke="rgba(255,255,255,0.2)"
          strokeWidth={1}
        />
        <line
          x1={padL}
          y1={padT}
          x2={padL}
          y2={height - padB}
          stroke="rgba(255,255,255,0.2)"
          strokeWidth={1}
        />

        {/* Frontier polyline */}
        {frontierPoints.length > 1 && (
          <path
            d={frontierPath}
            fill="none"
            stroke="#4ade80"
            strokeWidth={1.75}
            strokeDasharray="3 2"
          />
        )}

        {/* Plot each configuration */}
        {configs.map((cfg) => {
          const cx = toSvgX(cfg.utilities[0]);
          const cy = toSvgY((cfg.utilities[1] + cfg.utilities[2]) / 2);
          const selected = cfg.id === selectedId;
          const fill = cfg.isParetoOptimal
            ? '#4ade80'
            : cfg.isNash
              ? '#fb923c'
              : '#64748b';

          return (
            <g
              key={cfg.id}
              onClick={() => onSelectConfig(cfg)}
              className="cursor-pointer"
            >
              {selected && (
                <circle
                  cx={cx}
                  cy={cy}
                  r={7}
                  fill="none"
                  stroke="#22d3ee"
                  strokeWidth={2}
                />
              )}
              {cfg.isNash ? (
                <polygon
                  points={`${cx},${cy - 5} ${cx + 5},${cy + 4} ${cx - 5},${cy + 4}`}
                  fill={fill}
                />
              ) : (
                <circle cx={cx} cy={cy} r={selected ? 4.5 : 3.5} fill={fill} />
              )}
              <title>
                {`${cfg.label}: Times (${cfg.costs.join(', ')})m | Nash=${cfg.isNash} | ParetoOptimal=${cfg.isParetoOptimal}`}
              </title>
            </g>
          );
        })}

        {/* Axis labels */}
        <text
          x={width / 2}
          y={height - 6}
          textAnchor="middle"
          fill="rgba(255,255,255,0.55)"
          fontSize="8.5"
          fontFamily="monospace"
        >
          D1 Utility (-t₁) →
        </text>
        <text
          x={9}
          y={height / 2}
          textAnchor="middle"
          fill="rgba(255,255,255,0.55)"
          fontSize="8.5"
          fontFamily="monospace"
          transform={`rotate(-90 9 ${height / 2})`}
        >
          D2/D3 Util ↑
        </text>
      </svg>
    </div>
  );
}
