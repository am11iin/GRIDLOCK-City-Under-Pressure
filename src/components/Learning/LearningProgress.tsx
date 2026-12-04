import type { LearningConcept, LearningProgressState } from '../../learning/types';

interface LearningProgressProps {
  progress: LearningProgressState;
}

const CONCEPT_ORDER: Array<{ id: LearningConcept; label: string; missionTag: string }> = [
  { id: 'pure_nash', label: 'Pure Nash', missionTag: 'M01' },
  { id: 'mixed_nash', label: 'Mixed Nash', missionTag: 'M02' },
  { id: 'strict_dominance', label: 'IESDS', missionTag: 'M03' },
  { id: 'pareto_optimality', label: 'Pareto Opt.', missionTag: 'M04' },
];

export function LearningProgress({ progress }: LearningProgressProps) {
  const readyCount = CONCEPT_ORDER.filter(
    (c) => progress.concepts[c.id].comprehensionReady
  ).length;
  const pureNashDiscovered = progress.discoveredPureNashCells.length;

  return (
    <div
      className="mb-5 rounded-2xl border p-4 backdrop-blur-md"
      style={{
        backgroundColor: 'var(--bg-panel)',
        borderColor: 'var(--border-glow)',
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="font-mono text-[10px] font-bold tracking-widest uppercase text-[var(--accent-primary)]">
            🎓 Integrated Game Theory Progress
          </div>
          <div className="mt-0.5 text-xs text-[var(--text-muted)]">
            {readyCount}/4 concepts verified • Pure Nash cells experienced:{' '}
            <span className="font-mono font-bold text-[var(--accent-warn)]">
              {pureNashDiscovered}/2
            </span>{' '}
            • Unilateral deviations tested:{' '}
            <span className="font-mono font-bold text-[var(--accent-ok)]">
              {progress.testedDeviationsCount}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {CONCEPT_ORDER.map((item) => {
            const entry = progress.concepts[item.id];
            return (
              <div
                key={item.id}
                className="flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-mono text-[10px]"
                style={{
                  borderColor: entry.comprehensionReady
                    ? 'var(--accent-ok)'
                    : entry.runsCompleted > 0
                      ? 'var(--accent-primary)'
                      : 'rgba(255,255,255,0.12)',
                  backgroundColor: entry.comprehensionReady
                    ? 'rgba(74, 222, 128, 0.12)'
                    : 'rgba(0, 0, 0, 0.25)',
                }}
              >
                <span className="text-[var(--text-muted)]">{item.missionTag}</span>
                <span className="font-bold text-[var(--text-main)]">{item.label}</span>
                <span
                  style={{
                    color: entry.comprehensionReady
                      ? 'var(--accent-ok)'
                      : entry.runsCompleted > 0
                        ? 'var(--accent-primary)'
                        : 'var(--text-muted)',
                  }}
                >
                  {entry.comprehensionReady
                    ? '✓'
                    : entry.runsCompleted > 0
                      ? `${entry.bestAlignmentPct}%`
                      : '—'}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
