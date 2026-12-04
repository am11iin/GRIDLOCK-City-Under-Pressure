import type { LearningConcept, LearningProgressState } from '../../learning/types';

interface LearningProgressProps {
  progress: LearningProgressState;
}

const CONCEPT_ORDER: Array<{ id: LearningConcept; label: string; missionTag: string }> = [
  { id: 'pure_nash', label: 'Nash Pur', missionTag: 'M01' },
  { id: 'mixed_nash', label: 'Nash Mixte', missionTag: 'M02' },
  { id: 'strict_dominance', label: 'Dominance', missionTag: 'M03' },
  { id: 'pareto_optimality', label: 'Pareto', missionTag: 'M04' },
];

export function LearningProgress({ progress }: LearningProgressProps) {
  const readyCount = CONCEPT_ORDER.filter(
    (c) => progress.concepts[c.id].comprehensionReady
  ).length;
  const pureNashDiscovered = progress.discoveredPureNashCells.length;

  return (
    <div
      className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-4 py-2.5 backdrop-blur-md"
      style={{
        backgroundColor: 'var(--bg-panel)',
        borderColor: 'var(--border-glow)',
      }}
    >
      <div className="font-mono text-[11px] text-[var(--text-muted)]">
        <span className="font-black text-[var(--accent-primary)]">🎓 Progression :</span>{' '}
        <strong className="text-[var(--text-main)]">{readyCount}/4</strong> concepts • Nash Pur :{' '}
        <strong className="text-[var(--accent-warn)]">{pureNashDiscovered}/2</strong> • Tests :{' '}
        <strong className="text-[var(--accent-ok)]">{progress.testedDeviationsCount}</strong>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {CONCEPT_ORDER.map((item) => {
          const entry = progress.concepts[item.id];
          return (
            <div
              key={item.id}
              className="flex items-center gap-1 rounded-lg border px-2 py-0.5 font-mono text-[10px]"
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
  );
}
