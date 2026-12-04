import { Fragment } from 'react';
import {
  analyzePureNash2x2,
  buildParetoCityConfigs,
  solveMixedNash2x2,
} from '../game/gameTheoryEngine';
import {
  MISSION_1_MATRIX,
  MISSION_2_MATRIX,
  MISSION_3_MATRIX,
} from '../game/missions';
import type { MissionAnalysisReport } from '../learning/types';
import type { MissionConfig, RaceSummary } from '../types/game';
import { DominanceExplanation } from './Learning/DominanceExplanation';
import { MixedNashExplanation } from './Learning/MixedNashExplanation';
import { NashExplanation } from './Learning/NashExplanation';
import { ParetoExplanation } from './Learning/ParetoExplanation';

interface DiscoveryModalProps {
  mission: MissionConfig;
  summary: RaceSummary;
  report?: MissionAnalysisReport | null;
  onDeviationTested?: (row: number, col: number) => void;
  onConceptTested?: () => void;
  onReplay: () => void;
  onNext: () => void;
}

export function DiscoveryModal({
  mission,
  summary,
  report,
  onDeviationTested,
  onConceptTested,
  onReplay,
  onNext,
}: DiscoveryModalProps) {
  const pureNash = mission.id === 1 ? analyzePureNash2x2(MISSION_1_MATRIX) : null;
  const mixedNash = mission.id === 2 ? solveMixedNash2x2(MISSION_2_MATRIX) : null;
  const r3Utils = MISSION_3_MATRIX[2]!.map((p) => p.utility1);
  const r2Utils = MISSION_3_MATRIX[1]!.map((p) => p.utility1);
  const r3StrictlyDominated = r3Utils.every((u, idx) => u < r2Utils[idx]!);
  const paretoConfigs = mission.id === 4 ? buildParetoCityConfigs() : null;

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
      <div
        className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border p-6 shadow-2xl"
        style={{
          backgroundColor: 'var(--bg-panel-solid)',
          borderColor: 'var(--border-glow)',
        }}
      >
        <div className="flex items-center justify-between">
          <span
            className="rounded-md px-2.5 py-0.5 font-mono text-xs font-bold tracking-wider"
            style={{
              backgroundColor: 'var(--accent-ok)',
              color: 'var(--btn-text)',
            }}
          >
            MISSION {mission.code} COMPLETE
          </span>
          <div className="flex gap-1 text-xl">
            {[1, 2, 3].map((idx) => (
              <span
                key={idx}
                style={{
                  color: idx <= summary.stars ? 'var(--accent-warn)' : 'rgba(255,255,255,0.2)',
                }}
              >
                ★
              </span>
            ))}
          </div>
        </div>

        <h2 className="mt-3 font-mono text-xl font-black text-[var(--text-main)]">
          {mission.discoveryTitle}
        </h2>

        {/* Race Performance & Timer Goal Summary */}
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/10 bg-black/35 px-3 py-2 font-mono text-xs text-[var(--accent-primary)]">
          <span>{summary.statsLine}</span>
          <span
            className="rounded px-2 py-0.5 text-[10px] font-black"
            style={{
              backgroundColor: summary.goalMet
                ? 'rgba(74,222,128,0.18)'
                : 'rgba(244,63,94,0.2)',
              color: summary.goalMet ? 'var(--accent-ok)' : 'var(--accent-danger)',
            }}
          >
            {summary.goalMet
              ? `✓ GOAL MET (≤ ${summary.targetTimeSec}s)`
              : `⏱ OVER GOAL (${summary.targetTimeSec}s)`}
          </span>
        </div>
        <div className="mt-1.5 font-mono text-[11px] text-[var(--accent-secondary)]">
          {summary.experiencedNote}
        </div>

        {/* Standings of N Profiled AI Drivers */}
        <div className="mt-3 rounded-xl border border-white/10 bg-black/30 p-3">
          <div className="mb-1.5 font-mono text-[10px] font-bold tracking-widest uppercase text-[var(--accent-warn)]">
            🚦 Traffic Field — 5 Distinct AI Profiles
          </div>
          <div className="grid grid-cols-1 gap-1 sm:grid-cols-2 font-mono text-[10px]">
            <div
              className="flex items-center justify-between rounded-md border px-2 py-1"
              style={{
                borderColor: 'var(--accent-primary)',
                backgroundColor: 'rgba(34,211,238,0.12)',
              }}
            >
              <span className="font-bold text-[var(--accent-primary)]">
                #{summary.rankPosition} You (Human)
              </span>
              <span className="text-[var(--text-main)]">{summary.playerTimeSec.toFixed(2)}s</span>
            </div>
            {summary.rivalStandings.map((r) => {
              const beatPlayer = r.timeSec < summary.playerTimeSec;
              return (
                <div
                  key={r.id}
                  className="flex items-center justify-between rounded-md border border-white/10 bg-white/5 px-2 py-1"
                >
                  <span className="truncate pr-2 text-[var(--text-main)]">
                    {beatPlayer ? '▲' : '•'} {r.profileLabel}
                  </span>
                  <span className="shrink-0 text-[var(--text-muted)]">{r.timeSec.toFixed(2)}s</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Exact Mathematical Proof & Interactive Explanation */}
        <div className="mt-4">
          {mission.id === 1 && report?.concept === 'pure_nash' ? (
            <NashExplanation report={report} onDeviationTested={onDeviationTested} />
          ) : mission.id === 2 && report?.concept === 'mixed_nash' ? (
            <MixedNashExplanation report={report} onConceptTested={onConceptTested} />
          ) : mission.id === 3 && report?.concept === 'strict_dominance' ? (
            <DominanceExplanation report={report} onConceptTested={onConceptTested} />
          ) : mission.id === 4 && report?.concept === 'pareto_optimality' ? (
            <ParetoExplanation report={report} onConceptTested={onConceptTested} />
          ) : (
            <div className="rounded-xl border border-white/10 bg-white/5 p-3.5">
              <div className="mb-2 font-mono text-[10px] font-bold tracking-widest uppercase text-[var(--accent-primary)]">
                📐 Game Theory Math — {mission.conceptTag} (u = -cost)
              </div>

              {mission.id === 1 && pureNash && (
                <div className="grid grid-cols-3 gap-1.5 font-mono text-[11px]">
                  <div className="p-1 text-[var(--text-muted)]">You \ AI</div>
                  <div className="p-1 text-center font-bold text-[var(--accent-warn)]">AI: Route A</div>
                  <div className="p-1 text-center font-bold text-[var(--accent-warn)]">AI: Route B</div>
                  {[0, 1].map((r) => (
                    <Fragment key={r}>
                      <div className="flex items-center font-bold text-[var(--accent-primary)]">
                        Route {r === 0 ? 'A' : 'B'}
                      </div>
                      {[0, 1].map((c) => {
                        const pair = MISSION_1_MATRIX[r]![c]!;
                        const isEq = pureNash.pureNashCells.some(
                          (e: { row: number; col: number }) => e.row === r && e.col === c
                        );
                        return (
                          <div
                            key={`c-${r}-${c}`}
                            className="rounded-lg border p-1.5 text-center"
                            style={{
                              borderColor: isEq ? 'var(--accent-warn)' : 'rgba(255,255,255,0.1)',
                              backgroundColor: isEq ? 'rgba(251,191,36,0.14)' : 'rgba(0,0,0,0.25)',
                            }}
                          >
                            <div>
                              ({pair.utility1}, {pair.utility2})
                            </div>
                            {isEq && (
                              <div className="text-[9px] font-black text-[var(--accent-warn)]">
                                ★ PURE NASH
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </Fragment>
                  ))}
                </div>
              )}

              {mission.id === 2 && mixedNash && (
                <div className="space-y-1.5 font-mono text-xs text-[var(--text-main)]">
                  <div className="flex justify-between rounded bg-black/30 px-2.5 py-1.5">
                    <span className="text-[var(--text-muted)]">Equilibrium Mix p* / q*:</span>
                    <span className="font-bold text-[var(--accent-ok)]">
                      p*={Math.round(mixedNash.playerProbA * 100)}% Fast | q*={Math.round(mixedNash.aiProbA * 100)}% Patrol Fast
                    </span>
                  </div>
                  <div className="flex justify-between rounded bg-black/30 px-2.5 py-1.5">
                    <span className="text-[var(--text-muted)]">Indifference Payoff E[u₁]:</span>
                    <span className="font-bold text-[var(--accent-primary)]">
                      {mixedNash.expectedUtility1.toFixed(1)} (vs Exploited: -11 to -12)
                    </span>
                  </div>
                </div>
              )}

              {mission.id === 3 && r3StrictlyDominated && (
                <div className="space-y-1.5 font-mono text-xs">
                  <div className="rounded bg-rose-500/15 px-2.5 py-1.5 text-rose-300">
                    ✘ R3 Old Tunnel ({r3Utils.join(', ')}) strictly dominated by R2 Midtown ({r2Utils.join(', ')})
                  </div>
                  <div className="rounded bg-emerald-500/15 px-2.5 py-1.5 text-emerald-300">
                    ✓ IESDS Unique Survivor: (R2 Midtown Ave, C2 Midday Surge) → Payoff ({MISSION_3_MATRIX[1]![1]!.utility1}, {MISSION_3_MATRIX[1]![1]!.utility2})
                  </div>
                </div>
              )}

              {mission.id === 4 && paretoConfigs && (
                <div className="grid grid-cols-2 gap-1.5 font-mono text-[10px]">
                  {paretoConfigs
                    .filter((c) => c.isParetoOptimal || c.isNash)
                    .slice(0, 4)
                    .map((c) => (
                      <div
                        key={c.id}
                        className="rounded-lg border px-2 py-1.5"
                        style={{
                          borderColor: c.isParetoOptimal ? 'var(--accent-ok)' : 'var(--accent-danger)',
                          backgroundColor: c.isParetoOptimal
                            ? 'rgba(74,222,128,0.12)'
                            : 'rgba(244,63,94,0.12)',
                        }}
                      >
                        <div className="font-bold text-[var(--text-main)]">
                          {c.id} ({c.totalCost}m city)
                        </div>
                        <div className="text-[var(--text-muted)]">
                          u=({c.utilities[0]}, {c.utilities[1]}, {c.utilities[2]}){' '}
                          {c.isParetoOptimal ? '✓ Pareto Optimal' : '⚠ Nash Trap'}
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="mt-3 rounded-xl border border-white/10 bg-black/30 p-3.5">
          <div className="mb-1 font-mono text-[10px] font-bold tracking-widest uppercase text-[var(--accent-warn)]">
            🚗 What Happened on the Road
          </div>
          <p className="text-xs leading-relaxed text-[var(--text-main)]">
            {mission.discoveryExperience}
          </p>
          <p className="mt-2 text-[11px] leading-relaxed text-[var(--text-muted)]">
            <strong className="text-[var(--accent-primary)]">Rule:</strong> {mission.discoveryTakeaway}
          </p>
        </div>

        <div className="mt-5 flex gap-3">
          <button
            type="button"
            onClick={onReplay}
            className="cursor-pointer rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-bold text-[var(--text-main)] transition hover:bg-white/10"
          >
            ↺ Replay
          </button>
          <button
            type="button"
            onClick={onNext}
            className="flex-1 cursor-pointer rounded-xl py-2.5 font-mono text-xs font-black tracking-wider shadow-lg transition hover:brightness-110"
            style={{
              backgroundColor: 'var(--accent-primary)',
              color: 'var(--btn-text)',
            }}
          >
            {mission.id < 4 ? `NEXT: MISSION 0${mission.id + 1} →` : 'FINAL LEARNING ASSESSMENT →'}
          </button>
        </div>
      </div>
    </div>
  );
}
