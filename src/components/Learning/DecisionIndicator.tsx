import type { StrategicSituation } from '../../learning/types';

interface DecisionIndicatorProps {
  situation: StrategicSituation | null;
}

export function DecisionIndicator({ situation }: DecisionIndicatorProps) {
  if (!situation) return null;

  return (
    <div
      className="pointer-events-none mx-auto flex w-full max-w-xl flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-1.5 shadow-lg backdrop-blur-md transition-all duration-150"
      style={{
        backgroundColor: 'rgba(7, 18, 30, 0.86)',
        borderColor: 'var(--accent-primary)',
      }}
    >
      <div className="font-mono text-[10px] font-black uppercase text-[var(--accent-primary)]">
        🔀 Bifurcation {situation.splitIdx + 1}/{situation.totalSplits} •{' '}
        <span className="text-[var(--text-main)]">{situation.playerName}</span> vs{' '}
        <span className="text-[var(--accent-warn)]">{situation.opponentName}</span>
      </div>

      <div className="flex flex-wrap items-center gap-1 font-mono text-[10px]">
        {situation.playerStrategies.map((label, idx) => {
          const isSelected = idx === situation.currentPlayerChoice;
          return (
            <span
              key={label}
              className="rounded-md border px-2 py-0.5 transition-all"
              style={{
                borderColor: isSelected ? 'var(--accent-primary)' : 'rgba(255,255,255,0.12)',
                backgroundColor: isSelected ? 'rgba(34, 211, 238, 0.2)' : 'rgba(255,255,255,0.04)',
                color: isSelected ? 'var(--text-main)' : 'var(--text-muted)',
                fontWeight: isSelected ? 800 : 500,
              }}
            >
              {isSelected ? `▶ ${label}` : label}
            </span>
          );
        })}
      </div>
    </div>
  );
}
