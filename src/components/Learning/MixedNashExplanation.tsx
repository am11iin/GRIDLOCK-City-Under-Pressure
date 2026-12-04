import { Fragment, useState } from 'react';
import { expectedPayoff2x2 } from '../../game/gameTheoryEngine';
import type { MixedNashMissionReport } from '../../learning/types';

interface MixedNashExplanationProps {
  report: MixedNashMissionReport;
  onConceptTested?: () => void;
}

export function MixedNashExplanation({ report, onConceptTested }: MixedNashExplanationProps) {
  const { solution, matrix, matrixAnalysis } = report;
  const [simPlayerFastPct, setSimPlayerFastPct] = useState<number>(
    Math.round(solution.playerProbA * 100)
  );
  const [hasInteracted, setHasInteracted] = useState(false);

  const p = simPlayerFastPct / 100;
  const vsMixedEq = expectedPayoff2x2(matrix, p, solution.aiProbA);

  const aiUtilCol0 = p * matrix[0][0].utility2 + (1 - p) * matrix[1][0].utility2;
  const aiUtilCol1 = p * matrix[0][1].utility2 + (1 - p) * matrix[1][1].utility2;
  const aiBestCol = aiUtilCol0 >= aiUtilCol1 ? 0 : 1;
  const vsExploiter = expectedPayoff2x2(matrix, p, aiBestCol === 0 ? 1 : 0);

  const handleSliderChange = (nextPct: number) => {
    setSimPlayerFastPct(nextPct);
    if (!hasInteracted) {
      setHasInteracted(true);
      onConceptTested?.();
    }
  };

  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-white/10 bg-white/5 p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="font-mono text-[10px] font-bold tracking-widest uppercase text-[var(--accent-primary)]">
            📐 Stratégies Mixtes — Cycle de Meilleures Réponses
          </div>
          <span className="rounded-md bg-violet-500/20 px-2 py-0.5 font-mono text-[10px] font-black text-violet-300">
            Nash Pur : {matrixAnalysis.pureNashCells.length} (aucun)
          </span>
        </div>

        <div className="mt-2.5 grid grid-cols-3 gap-1.5 font-mono text-[11px]">
          <div className="flex items-center justify-center rounded bg-black/25 p-1.5 text-[10px] text-[var(--text-muted)]">
            Vous \ IA
          </div>
          {report.colLabels.map((label, cIdx) => (
            <div
              key={label}
              className="rounded bg-black/25 p-1.5 text-center text-[10px] font-bold text-[var(--accent-warn)]"
            >
              {label} ({cIdx === 0 ? `${Math.round(solution.aiProbA * 100)}%` : `${Math.round((1 - solution.aiProbA) * 100)}%`})
            </div>
          ))}

          {[0, 1].map((r) => (
            <Fragment key={r}>
              <div className="flex items-center rounded bg-black/25 px-2 py-1.5 text-[10px] font-bold text-[var(--accent-primary)]">
                {report.rowLabels[r]} ({r === 0 ? `${Math.round(solution.playerProbA * 100)}%` : `${Math.round((1 - solution.playerProbA) * 100)}%`})
              </div>
              {[0, 1].map((c) => {
                const pair = matrix[r]![c]!;
                const br1 = matrixAnalysis.bestResponses1[c]!.includes(r);
                const br2 = matrixAnalysis.bestResponses2[r]!.includes(c);
                const playedCount = report.splitRecords.filter(
                  (s) => s.playerChoice === r && s.opponentChoice === c
                ).length;

                return (
                  <div key={`m2-${r}-${c}`} className="rounded-lg border border-white/10 bg-black/30 p-2">
                    <div className="flex items-center justify-between">
                      <span className="font-black text-[var(--text-main)]">
                        (<span className="text-[var(--accent-primary)]">{pair.utility1}</span>,{' '}
                        <span className="text-[var(--accent-warn)]">{pair.utility2}</span>)
                      </span>
                      {playedCount > 0 && (
                        <span className="rounded bg-cyan-500/20 px-1 text-[8px] font-black text-cyan-200">
                          {playedCount}×
                        </span>
                      )}
                    </div>
                    <div className="mt-1 flex gap-1 text-[8px] font-black">
                      {br1 && <span className="rounded bg-cyan-500/20 px-1 text-cyan-300">BR₁</span>}
                      {br2 && <span className="rounded bg-amber-500/20 px-1 text-amber-300">BR₂</span>}
                    </div>
                  </div>
                );
              })}
            </Fragment>
          ))}
        </div>
      </div>

      <div className="rounded-xl border border-violet-400/35 bg-violet-500/10 p-3.5 space-y-2.5">
        <div className="grid gap-2 sm:grid-cols-2 font-mono text-xs">
          <div className="rounded-lg border border-white/10 bg-black/30 px-3 py-2">
            <div className="text-[10px] uppercase text-[var(--text-muted)]">Équilibre théorique</div>
            <div className="font-black text-[var(--accent-ok)]">
              Vous p* = {Math.round(solution.playerProbA * 100)}% Rapide / {Math.round((1 - solution.playerProbA) * 100)}% Latérale
            </div>
            <div className="text-[10px] text-[var(--accent-warn)]">
              IA q* = {Math.round(solution.aiProbA * 100)}% / {Math.round((1 - solution.aiProbA) * 100)}%
            </div>
          </div>

          <div className="rounded-lg border border-white/10 bg-black/30 px-3 py-2">
            <div className="text-[10px] uppercase text-[var(--text-muted)]">
              Observé ({report.sampleSize} bifurcations)
            </div>
            <div className="font-black text-[var(--accent-primary)]">
              {Math.round(report.observedPlayerFreqA * 100)}% Rapide ({report.observedPlayerCounts[0]}/{report.sampleSize})
            </div>
            <div className="text-[10px] text-[var(--text-muted)]">
              {report.sampleTooSmallForMixedProof ? 'Échantillon trop petit pour prouver un mix' : 'Comparaison empirique'}
            </div>
          </div>
        </div>

        <div className="rounded-lg border border-white/10 bg-black/30 px-3 py-2 font-mono text-[10px]">
          <span className="font-bold text-[var(--accent-primary)]">Condition d&apos;indifférence :</span>{' '}
          à q* = 60%, E[u₁(Rapide)] = {solution.u1GivenAiEqRow0.toFixed(1)} et E[u₁(Latérale)] = {solution.u1GivenAiEqRow1.toFixed(1)}.
        </div>

        <div className="rounded-lg border border-white/10 bg-black/35 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px]">
            <span className="font-bold text-[var(--accent-warn)]">
              🎛 Simuler votre mix : {simPlayerFastPct}% Rapide / {100 - simPlayerFastPct}% Latérale
            </span>
            <button
              type="button"
              onClick={() => handleSliderChange(Math.round(solution.playerProbA * 100))}
              className="cursor-pointer rounded border border-violet-400/40 bg-violet-500/20 px-2 py-0.5 text-[9px] font-black text-violet-200"
            >
              p* = 40%
            </button>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={simPlayerFastPct}
            onChange={(e) => handleSliderChange(Number(e.target.value))}
            aria-label="Simuler la fréquence Voie Rapide"
            className="mt-2 w-full cursor-pointer accent-[var(--accent-primary)]"
          />
          <div className="mt-1.5 grid gap-2 sm:grid-cols-2 font-mono text-[10px]">
            <div className="rounded bg-white/5 px-2.5 py-1.5">
              <div className="text-[var(--text-muted)]">Contre IA à l&apos;équilibre (q*=60%) :</div>
              <div className="font-bold text-[var(--accent-primary)]">
                E[u₁] = {vsMixedEq.utility1.toFixed(2)} ({vsMixedEq.cost1.toFixed(2)} min)
              </div>
            </div>
            <div className="rounded bg-white/5 px-2.5 py-1.5">
              <div className="text-[var(--text-muted)]">
                Si l&apos;IA vous bloque ({aiBestCol === 0 ? 'Patrouille Rapide' : 'Latérale'}) :
              </div>
              <div
                className="font-bold"
                style={{
                  color:
                    vsExploiter.utility1 < solution.expectedUtility1 - 0.5
                      ? 'var(--accent-danger)'
                      : 'var(--accent-ok)',
                }}
              >
                E[u₁] = {vsExploiter.utility1.toFixed(2)} ({vsExploiter.cost1.toFixed(2)} min)
              </div>
            </div>
          </div>
        </div>

        <p className="text-[11px] leading-relaxed text-[var(--text-muted)]">{report.indifferenceNote}</p>
      </div>
    </div>
  );
}
