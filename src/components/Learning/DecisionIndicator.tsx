import type { StrategicSituation } from '../../learning/types';

interface DecisionIndicatorProps {
  situation: StrategicSituation | null;
}

export function DecisionIndicator({ situation }: DecisionIndicatorProps) {
  if (!situation) return null;

  return (
    <div
      className="hud-chamfer pointer-events-none flex w-full max-w-sm items-start gap-2.5 border px-3 py-2 shadow-xl backdrop-blur-md"
      style={{
        backgroundColor: 'rgba(8, 18, 36, 0.88)',
        borderColor: 'rgba(56, 189, 248, 0.55)',
      }}
    >
      <span className="mt-0.5 text-base drop-shadow-[0_0_8px_rgba(250,204,21,0.75)]">💡</span>
      <div className="min-w-0 flex-1 font-mono">
        <div className="text-[11px] font-black text-white">
          Bifurcation {situation.splitIdx + 1}/{situation.totalSplits} • {situation.playerName} vs{' '}
          <span className="text-[var(--accent-warn)]">{situation.opponentName}</span>
        </div>
        <div className="mt-1 flex flex-wrap gap-1 text-[10px]">
          {situation.playerStrategies.map((label, idx) => {
            const isSelected = idx === situation.currentPlayerChoice;
            return (
              <span
                key={label}
                className="rounded border px-1.5 py-0.5"
                style={{
                  borderColor: isSelected ? '#22d3ee' : 'rgba(255,255,255,0.14)',
                  backgroundColor: isSelected ? 'rgba(34, 211, 238, 0.22)' : 'rgba(255,255,255,0.04)',
                  color: isSelected ? '#f8fafc' : '#94a3b8',
                  fontWeight: isSelected ? 800 : 500,
                }}
              >
                {isSelected ? `▶ ${label}` : label}
              </span>
            );
          })}
        </div>
      </div>
    </div>
  );
}
