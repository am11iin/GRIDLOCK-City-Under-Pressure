import { Fragment, useState } from 'react';
import type { DominanceMissionReport } from '../../learning/types';

interface DominanceExplanationProps {
  report: DominanceMissionReport;
  onConceptTested?: () => void;
}

export function DominanceExplanation({ report, onConceptTested }: DominanceExplanationProps) {
  const maxStep = report.eliminationSteps.length;
  const [stepIdx, setStepIdx] = useState<number>(maxStep > 0 ? 1 : 0);
  const [hasInteracted, setHasInteracted] = useState(false);

  const selectStep = (next: number) => {
    setStepIdx(Math.max(0, Math.min(maxStep, next)));
    if (!hasInteracted) {
      setHasInteracted(true);
      onConceptTested?.();
    }
  };

  const currentStep = stepIdx > 0 ? report.eliminationSteps[stepIdx - 1] ?? null : null;
  const activeRows = currentStep ? currentStep.remainingRows : [0, 1, 2];
  const activeCols = currentStep ? currentStep.remainingCols : [0, 1, 2];

  // Columns/rows that were active right BEFORE currentStep fired, so we can highlight the term-by-term comparison
  const prevStep = stepIdx > 1 ? report.eliminationSteps[stepIdx - 2] ?? null : null;
  const comparedRows = prevStep ? prevStep.remainingRows : [0, 1, 2];
  const comparedCols = prevStep ? prevStep.remainingCols : [0, 1, 2];

  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-white/10 bg-white/5 p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="font-mono text-[10px] font-bold tracking-widest uppercase text-[var(--accent-primary)]">
              📐 Step-by-Step IESDS — Strict Dominance Explorer
            </div>
            <div className="mt-0.5 text-[11px] text-[var(--text-muted)]">
              A strategy is strictly dominated only if another beats it against <strong>every</strong> remaining opponent choice — never by average!
            </div>
          </div>
          <span className="rounded-md bg-emerald-500/20 px-2 py-0.5 font-mono text-[10px] font-black text-emerald-300">
            Step {stepIdx}/{maxStep}
          </span>
        </div>

        {/* Step Controls */}
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => selectStep(0)}
            className="cursor-pointer rounded-lg border px-2.5 py-1 font-mono text-[10px] font-bold transition"
            style={{
              borderColor: stepIdx === 0 ? 'var(--accent-primary)' : 'rgba(255,255,255,0.12)',
              backgroundColor: stepIdx === 0 ? 'rgba(34,211,238,0.16)' : 'rgba(0,0,0,0.28)',
              color: stepIdx === 0 ? 'var(--text-main)' : 'var(--text-muted)',
            }}
          >
            Start (3×3)
          </button>
          {report.eliminationSteps.map((s) => (
            <button
              key={s.round}
              type="button"
              onClick={() => selectStep(s.round)}
              className="cursor-pointer rounded-lg border px-2.5 py-1 font-mono text-[10px] font-bold transition"
              style={{
                borderColor: stepIdx === s.round ? 'var(--accent-primary)' : 'rgba(255,255,255,0.12)',
                backgroundColor: stepIdx === s.round ? 'rgba(34,211,238,0.16)' : 'rgba(0,0,0,0.28)',
                color: stepIdx === s.round ? 'var(--text-main)' : 'var(--text-muted)',
              }}
            >
              R{s.round}: Drop {s.eliminatedLabel.split(':')[0]}
            </button>
          ))}
        </div>

        {/* 3x3 Payoff Matrix with Iterative Eliminations */}
        <div className="mt-3 grid grid-cols-4 gap-1 font-mono text-[10px]">
          <div className="rounded bg-black/25 p-1.5 text-center text-[var(--text-muted)]">
            You \ Wave
          </div>
          {report.colLabels.map((colLabel, c) => {
            const eliminated = !activeCols.includes(c);
            const justEliminated =
              currentStep?.side === 'ai' && currentStep.eliminatedIndex === c;
            const dominatesNow =
              currentStep?.side === 'ai' && currentStep.dominatedByIndex === c;
            return (
              <div
                key={colLabel}
                className="rounded p-1.5 text-center font-bold transition"
                style={{
                  backgroundColor: justEliminated
                    ? 'rgba(244, 63, 94, 0.22)'
                    : dominatesNow
                      ? 'rgba(74, 222, 128, 0.18)'
                      : 'rgba(0, 0, 0, 0.28)',
                  color: eliminated ? 'rgba(148,163,184,0.45)' : 'var(--accent-warn)',
                  textDecoration: eliminated ? 'line-through' : undefined,
                }}
              >
                {colLabel}
              </div>
            );
          })}

          {[0, 1, 2].map((r) => {
            const rowEliminated = !activeRows.includes(r);
            const justEliminatedRow =
              currentStep?.side === 'player' && currentStep.eliminatedIndex === r;
            const dominatesRow =
              currentStep?.side === 'player' && currentStep.dominatedByIndex === r;
            return (
              <Fragment key={r}>
                <div
                  className="flex items-center rounded px-2 py-1.5 font-bold transition"
                  style={{
                    backgroundColor: justEliminatedRow
                      ? 'rgba(244, 63, 94, 0.22)'
                      : dominatesRow
                        ? 'rgba(74, 222, 128, 0.18)'
                        : 'rgba(0, 0, 0, 0.28)',
                    color: rowEliminated ? 'rgba(148,163,184,0.45)' : 'var(--accent-primary)',
                    textDecoration: rowEliminated ? 'line-through' : undefined,
                  }}
                >
                  {report.rowLabels[r]}
                </div>
                {[0, 1, 2].map((c) => {
                  const pair = report.matrix[r]![c]!;
                  const cellActive = activeRows.includes(r) && activeCols.includes(c);
                  const isSurvivor =
                    stepIdx === maxStep &&
                    r === report.survivingPlayerIndex &&
                    c === report.survivingOpponentIndex;
                  return (
                    <div
                      key={`m3-${r}-${c}`}
                      className="rounded-lg border p-1.5 text-center transition"
                      style={{
                        borderColor: isSurvivor
                          ? 'var(--accent-ok)'
                          : cellActive
                            ? 'rgba(255,255,255,0.14)'
                            : 'rgba(255,255,255,0.05)',
                        backgroundColor: isSurvivor
                          ? 'rgba(74, 222, 128, 0.18)'
                          : cellActive
                            ? 'rgba(0, 0, 0, 0.32)'
                            : 'rgba(0, 0, 0, 0.14)',
                        opacity: cellActive ? 1 : 0.38,
                      }}
                    >
                      <div className="font-bold text-[var(--text-main)]">
                        ({pair.utility1}, {pair.utility2})
                      </div>
                      {isSurvivor && (
                        <div className="text-[8px] font-black text-[var(--accent-ok)]">
                          ✓ SURVIVOR
                        </div>
                      )}
                    </div>
                  );
                })}
              </Fragment>
            );
          })}
        </div>
      </div>

      {/* Round Explanation + Term-by-Term Comparison */}
      <div className="rounded-xl border border-emerald-400/30 bg-emerald-500/8 p-3.5 space-y-2">
        {currentStep ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-xs">
              <span className="font-black text-rose-300">
                Round {currentStep.round}: Eliminate {currentStep.eliminatedLabel}
              </span>
              <span className="font-bold text-emerald-300">
                Dominated by {currentStep.dominatedByLabel}
              </span>
            </div>
            <p className="text-[11px] leading-relaxed text-[var(--text-main)]">
              {currentStep.validation.reason}
            </p>
            <div className="flex flex-wrap gap-1.5 font-mono text-[10px]">
              {currentStep.side === 'player'
                ? comparedCols.map((c) => {
                    const uBetter = report.matrix[currentStep.dominatedByIndex]![c]!.utility1;
                    const uWorse = report.matrix[currentStep.eliminatedIndex]![c]!.utility1;
                    return (
                      <span
                        key={`cmp-c-${c}`}
                        className="rounded border border-white/10 bg-black/35 px-2 py-1 text-[var(--text-main)]"
                      >
                        vs {report.colLabels[c]?.split(':')[0]}:{' '}
                        <strong className="text-emerald-300">{uBetter}</strong> &gt;{' '}
                        <span className="text-rose-300">{uWorse}</span>
                      </span>
                    );
                  })
                : comparedRows.map((r) => {
                    const uBetter = report.matrix[r]![currentStep.dominatedByIndex]!.utility2;
                    const uWorse = report.matrix[r]![currentStep.eliminatedIndex]!.utility2;
                    return (
                      <span
                        key={`cmp-r-${r}`}
                        className="rounded border border-white/10 bg-black/35 px-2 py-1 text-[var(--text-main)]"
                      >
                        vs {report.rowLabels[r]?.split(':')[0]}:{' '}
                        <strong className="text-emerald-300">{uBetter}</strong> &gt;{' '}
                        <span className="text-rose-300">{uWorse}</span>
                      </span>
                    );
                  })}
            </div>
          </>
        ) : (
          <div className="text-[11px] leading-relaxed text-[var(--text-main)]">
            Start with all 3 player routes and all 3 AI waves. Click <strong>R1–R4</strong> above to eliminate strictly dominated choices one round at a time.
          </div>
        )}

        <div className="rounded-lg border border-white/10 bg-black/30 px-3 py-2 font-mono text-[10px] text-[var(--text-muted)]">
          Your Race Choices: Hit survivor <strong className="text-[var(--accent-ok)]">R2 Midtown {report.playerHitSurvivorCount}×</strong> • Hit dominated <strong className="text-rose-300">R3 Old Tunnel {report.playerHitDominatedCount}×</strong>.
        </div>
      </div>
    </div>
  );
}
