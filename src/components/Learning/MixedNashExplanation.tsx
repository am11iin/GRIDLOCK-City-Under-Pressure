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

  // Compute AI's best response against player's simulated frequency p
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
      {/* 2x2 Matrix proving no Pure Nash exists + Best Response Cycle */}
      <div className="rounded-xl border border-white/10 bg-white/5 p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="font-mono text-[10px] font-bold tracking-widest uppercase text-[var(--accent-primary)]">
              📐 Mixed Nash Equilibrium — {report.playerName} vs {report.opponentName}
            </div>
            <div className="mt-0.5 text-[11px] text-[var(--text-muted)]">
              Notice the best-response cycle: no cell has both <span className="text-cyan-300 font-mono">BR₁</span> and <span className="text-amber-300 font-mono">BR₂</span>, so no Pure Nash exists!
            </div>
          </div>
          <span className="rounded-md bg-violet-500/20 px-2 py-0.5 font-mono text-[10px] font-black text-violet-300">
            Pure Nash Cells: {matrixAnalysis.pureNashCells.length}
          </span>
        </div>

        <div className="mt-3 grid grid-cols-3 gap-1.5 font-mono text-[11px]">
          <div className="flex items-center justify-center rounded bg-black/25 p-1.5 text-[10px] text-[var(--text-muted)]">
            You \ AI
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
                  <div
                    key={`m2-${r}-${c}`}
                    className="rounded-lg border border-white/10 bg-black/30 p-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-black text-[var(--text-main)]">
                        (<span className="text-[var(--accent-primary)]">{pair.utility1}</span>,{' '}
                        <span className="text-[var(--accent-warn)]">{pair.utility2}</span>)
                      </span>
                      {playedCount > 0 && (
                        <span className="rounded bg-cyan-500/20 px-1 text-[8px] font-black text-cyan-200">
                          {playedCount}× HIT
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

      {/* Theoretical Equilibrium vs Observed Choices + Indifference Condition */}
      <div className="rounded-xl border border-violet-400/35 bg-violet-500/10 p-3.5 space-y-2.5">
        <div className="grid gap-2 sm:grid-cols-2 font-mono text-xs">
          <div className="rounded-lg border border-white/10 bg-black/30 px-3 py-2">
            <div className="text-[10px] uppercase text-[var(--text-muted)]">
              Theoretical Equilibrium Mix
            </div>
            <div className="mt-0.5 font-black text-[var(--accent-ok)]">
              You p* = {Math.round(solution.playerProbA * 100)}% Fast /{' '}
              {Math.round((1 - solution.playerProbA) * 100)}% Side
            </div>
            <div className="mt-0.5 text-[10px] text-[var(--accent-warn)]">
              AI q* = {Math.round(solution.aiProbA * 100)}% Patrol Fast /{' '}
              {Math.round((1 - solution.aiProbA) * 100)}% Patrol Side
            </div>
          </div>

          <div className="rounded-lg border border-white/10 bg-black/30 px-3 py-2">
            <div className="text-[10px] uppercase text-[var(--text-muted)]">
              Observed in This Race ({report.sampleSize} Splits)
            </div>
            <div className="mt-0.5 font-black text-[var(--accent-primary)]">
              {Math.round(report.observedPlayerFreqA * 100)}% Fast ({report.observedPlayerCounts[0]}/
              {report.sampleSize}) • {100 - Math.round(report.observedPlayerFreqA * 100)}% Side (
              {report.observedPlayerCounts[1]}/{report.sampleSize})
            </div>
            <div className="mt-0.5 text-[10px] text-[var(--text-muted)]">
              {report.sampleTooSmallForMixedProof
                ? '⚠ 3 splits cannot prove a mixed distribution'
                : 'Empirical mix comparison'}
            </div>
          </div>
        </div>

        {/* Indifference Condition */}
        <div className="rounded-lg border border-white/10 bg-black/30 px-3 py-2 font-mono text-[11px]">
          <div className="text-[10px] font-bold uppercase text-[var(--accent-primary)]">
            ⚖ Indifference Condition (Why p* = 40% &amp; q* = 60%)
          </div>
          <div className="mt-1 grid gap-1 sm:grid-cols-2 text-[10px]">
            <div className="text-[var(--text-main)]">
              When AI plays <strong>q* = 60% Fast</strong>:
              <div className="text-[var(--accent-ok)]">
                E[u₁(Fast)] = {solution.u1GivenAiEqRow0.toFixed(1)} | E[u₁(Side)] ={' '}
                {solution.u1GivenAiEqRow1.toFixed(1)}
              </div>
            </div>
            <div className="text-[var(--text-main)]">
              When You play <strong>p* = 40% Fast</strong>:
              <div className="text-[var(--accent-warn)]">
                E[u₂(Patrol Fast)] = {solution.u2GivenPlayerEqCol0.toFixed(1)} | E[u₂(Patrol Side)] ={' '}
                {solution.u2GivenPlayerEqCol1.toFixed(1)}
              </div>
            </div>
          </div>
          <p className="mt-1 font-sans text-[11px] leading-snug text-[var(--text-muted)]">
            At the equilibrium mix, both of your routes yield the exact same expected payoff ({solution.expectedUtility1.toFixed(1)}, i.e. {solution.expectedCost1.toFixed(1)} min), and the AI has no bias left to exploit.
          </p>
        </div>

        {/* Interactive Mix Simulator */}
        <div className="rounded-lg border border-white/10 bg-black/35 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px]">
            <span className="font-bold uppercase text-[var(--accent-warn)]">
              🎛 Test Your Strategy Mix: p = {simPlayerFastPct}% Fast / {100 - simPlayerFastPct}% Side
            </span>
            <button
              type="button"
              onClick={() => handleSliderChange(Math.round(solution.playerProbA * 100))}
              className="cursor-pointer rounded border border-violet-400/40 bg-violet-500/20 px-2 py-0.5 text-[9px] font-black text-violet-200 hover:brightness-110"
            >
              Reset to p* = 40%
            </button>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={simPlayerFastPct}
            onChange={(e) => handleSliderChange(Number(e.target.value))}
            aria-label="Simulate Fast Lane probability"
            className="mt-2 w-full cursor-pointer accent-[var(--accent-primary)]"
          />
          <div className="mt-1.5 grid gap-2 sm:grid-cols-2 font-mono text-[10px]">
            <div className="rounded bg-white/5 px-2.5 py-1.5">
              <div className="text-[var(--text-muted)]">Against Equilibrium AI (q* = 60%):</div>
              <div className="font-bold text-[var(--accent-primary)]">
                E[u₁] = {vsMixedEq.utility1.toFixed(2)} ({vsMixedEq.cost1.toFixed(2)} min)
              </div>
            </div>
            <div className="rounded bg-white/5 px-2.5 py-1.5">
              <div className="text-[var(--text-muted)]">
                If Adaptive AI Exploits Your Bias ({aiBestCol === 0 ? 'Patrol Fast' : 'Patrol Side'}):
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

        <p className="text-[11px] leading-relaxed text-[var(--text-muted)]">
          <strong className="text-[var(--accent-primary)]">Important:</strong> {report.indifferenceNote}
        </p>
      </div>
    </div>
  );
}
