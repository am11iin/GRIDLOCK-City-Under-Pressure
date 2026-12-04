import type { StrategicSituation } from '../../learning/types';

interface DecisionIndicatorProps {
  situation: StrategicSituation | null;
}

export function DecisionIndicator({ situation }: DecisionIndicatorProps) {
  if (!situation) return null;

  return (
    <div
      className="pointer-events-none mx-auto w-full max-w-2xl rounded-xl border px-3.5 py-2 shadow-lg backdrop-blur-md transition-all duration-200"
      style={{
        backgroundColor: 'rgba(7, 18, 30, 0.88)',
        borderColor: 'var(--accent-primary)',
        boxShadow: '0 0 18px rgba(34, 211, 238, 0.2)',
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px]">
        <span className="font-black tracking-wider uppercase text-[var(--accent-primary)]">
          ⚡ SPLIT {situation.splitIdx + 1}/{situation.totalSplits} • STRATEGIC INTERACTION
        </span>
        <span className="text-[var(--text-muted)]">
          <strong className="text-[var(--accent-primary)]">{situation.playerName}</strong> vs{' '}
          <strong className="text-[var(--accent-warn)]">{situation.opponentName}</strong>
        </span>
      </div>

      <div className="mt-1.5 flex flex-wrap items-center gap-1.5 font-mono text-[11px]">
        {situation.playerStrategies.map((label, idx) => {
          const isSelected = idx === situation.currentPlayerChoice;
          return (
            <div
              key={label}
              className="flex items-center gap-1.5 rounded-lg border px-2.5 py-1 transition-all duration-150"
              style={{
                borderColor: isSelected ? 'var(--accent-primary)' : 'rgba(255,255,255,0.12)',
                backgroundColor: isSelected ? 'rgba(34, 211, 238, 0.18)' : 'rgba(255,255,255,0.04)',
                color: isSelected ? 'var(--text-main)' : 'var(--text-muted)',
              }}
            >
              <span
                className="inline-block h-1.5 w-1.5 rounded-full"
                style={{
                  backgroundColor: isSelected ? 'var(--accent-primary)' : 'rgba(255,255,255,0.25)',
                }}
              />
              <span className={isSelected ? 'font-black' : 'font-medium'}>{label}</span>
              {isSelected && (
                <span className="rounded bg-cyan-400/20 px-1 text-[9px] font-black text-cyan-200">
                  YOUR LANE
                </span>
              )}
            </div>
          );
        })}
      </div>

      <div className="mt-1 font-mono text-[10px] text-[var(--text-muted)]">
        {situation.promptHint}
      </div>
    </div>
  );
}
