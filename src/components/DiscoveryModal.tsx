import { Fragment, useState } from 'react';
import {
  analyzePureNash2x2,
  buildParetoCityConfigs,
  solveMixedNash2x2,
} from '../game/gameTheoryEngine';
import { MISSION_THEMES } from '../game/missionThemes';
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
  const [showMathProof, setShowMathProof] = useState(false);
  const theme = MISSION_THEMES[mission.id];
  const missionScore = summary.stars * 100 + summary.masteryMetric;

  const pureNash = mission.id === 1 ? analyzePureNash2x2(MISSION_1_MATRIX) : null;
  const mixedNash = mission.id === 2 ? solveMixedNash2x2(MISSION_2_MATRIX) : null;
  const r3Utils = MISSION_3_MATRIX[2]!.map((p) => p.utility1);
  const r2Utils = MISSION_3_MATRIX[1]!.map((p) => p.utility1);
  const r3StrictlyDominated = r3Utils.every((u, idx) => u < r2Utils[idx]!);
  const paretoConfigs = mission.id === 4 ? buildParetoCityConfigs() : null;

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div
        className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-3xl border shadow-2xl"
        style={{
          backgroundColor: 'var(--bg-panel-solid)',
          borderColor: theme.accentHex,
          boxShadow: `0 0 40px ${theme.badgeBg}`,
        }}
      >
        {/* Top Banner with Mission Artwork */}
        <div className="relative h-32 w-full overflow-hidden">
          <img
            src={theme.artworkUrl}
            alt={mission.title}
            className="h-full w-full object-cover opacity-70"
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(180deg, rgba(5,11,20,0.35) 0%, rgba(7,15,28,0.98) 100%)',
            }}
          />
          <div className="absolute right-6 bottom-3 left-6 flex flex-wrap items-end justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <span
                  className="rounded px-2.5 py-0.5 font-mono text-[10px] font-black tracking-wider uppercase"
                  style={{ backgroundColor: 'var(--accent-ok)', color: '#04131d' }}
                >
                  MISSION {mission.code} TERMINÉE
                </span>
                <span
                  className="rounded border px-2 py-0.5 font-mono text-[10px] font-bold"
                  style={{ borderColor: theme.accentHex, color: theme.accentHex }}
                >
                  {mission.conceptTag}
                </span>
              </div>
              <h2 className="mt-1 font-mono text-2xl font-black text-white">
                {mission.discoveryTitle}
              </h2>
            </div>

            <div className="flex items-center gap-3">
              <div className="text-right font-mono">
                <div className="text-[10px] uppercase text-[var(--text-muted)]">Score Final</div>
                <div className="text-xl font-black" style={{ color: theme.accentHex }}>
                  {missionScore}
                </div>
              </div>
              <div className="flex gap-1 text-2xl">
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
          </div>
        </div>

        <div className="p-6 pt-4 space-y-4">
          {/* Two-Column Performance Telemetry */}
          <div className="grid gap-3 md:grid-cols-2">
            {/* Race Performance */}
            <div className="rounded-2xl border border-white/10 bg-black/35 p-4 space-y-2.5">
              <div className="flex items-center justify-between font-mono text-[10px] font-bold uppercase text-[var(--accent-primary)]">
                <span>🏁 Performance en Course</span>
                <span
                  className="rounded px-2 py-0.5"
                  style={{
                    backgroundColor: summary.goalMet
                      ? 'rgba(74,222,128,0.18)'
                      : 'rgba(244,63,94,0.2)',
                    color: summary.goalMet ? 'var(--accent-ok)' : 'var(--accent-danger)',
                  }}
                >
                  {summary.goalMet ? `✓ ≤ ${summary.targetTimeSec}s` : `⏱ > ${summary.targetTimeSec}s`}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 font-mono text-center">
                <div className="rounded-lg bg-white/5 p-2">
                  <div className="text-[9px] text-[var(--text-muted)]">POSITION</div>
                  <div className="text-base font-black text-white">
                    #{summary.rankPosition}/{summary.totalRacers}
                  </div>
                </div>
                <div className="rounded-lg bg-white/5 p-2">
                  <div className="text-[9px] text-[var(--text-muted)]">CHRONO</div>
                  <div className="text-base font-black text-[var(--accent-warn)]">
                    {summary.playerTimeSec.toFixed(2)}s
                  </div>
                </div>
                <div className="rounded-lg bg-white/5 p-2">
                  <div className="text-[9px] text-[var(--text-muted)]">CHOCS</div>
                  <div className="text-base font-black text-rose-300">
                    {summary.collisions}
                  </div>
                </div>
              </div>

              {/* Compact 5-AI Standings */}
              <div className="grid grid-cols-2 gap-1 font-mono text-[10px]">
                {summary.rivalStandings.slice(0, 4).map((r) => (
                  <div
                    key={r.id}
                    className="flex items-center justify-between rounded bg-white/5 px-2 py-1"
                  >
                    <span className="truncate pr-1 text-slate-300">{r.profileLabel}</span>
                    <span className="text-[var(--text-muted)]">{r.timeSec.toFixed(1)}s</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Strategic Performance & Concept Learned */}
            <div className="rounded-2xl border border-white/10 bg-black/35 p-4 flex flex-col justify-between space-y-2.5">
              <div>
                <div className="flex items-center justify-between font-mono text-[10px] font-bold uppercase text-[var(--accent-secondary)]">
                  <span>🧠 Performance Stratégique</span>
                  <span className="text-sm font-black" style={{ color: theme.accentHex }}>
                    {summary.masteryMetric}%
                  </span>
                </div>

                <div className="mt-1.5 font-mono text-[11px] font-bold text-[var(--accent-primary)]">
                  {summary.experiencedNote}
                </div>

                <p className="mt-2 text-xs leading-relaxed text-[var(--text-main)]">
                  {mission.discoveryExperience}
                </p>
                <p className="mt-1.5 text-[11px] leading-relaxed text-[var(--text-muted)]">
                  <strong className="text-white">Concept ({mission.conceptTag}) :</strong>{' '}
                  {mission.discoveryTakeaway}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowMathProof((v) => !v)}
                className="w-full cursor-pointer rounded-xl border px-3 py-2 font-mono text-[11px] font-black transition hover:brightness-110"
                style={{
                  borderColor: theme.accentHex,
                  backgroundColor: theme.badgeBg,
                  color: theme.accentHex,
                }}
              >
                {showMathProof
                  ? '▲ Masquer l’analyse mathématique'
                  : `📐 Explorer la preuve mathématique (${mission.conceptTag})`}
              </button>
            </div>
          </div>

          {/* Interactive Mathematical Explanation (Real Calculations) */}
          {showMathProof && (
            <div>
              {mission.id === 1 && report?.concept === 'pure_nash' ? (
                <NashExplanation report={report} onDeviationTested={onDeviationTested} />
              ) : mission.id === 2 && report?.concept === 'mixed_nash' ? (
                <MixedNashExplanation report={report} onConceptTested={onConceptTested} />
              ) : mission.id === 3 && report?.concept === 'strict_dominance' ? (
                <DominanceExplanation report={report} onConceptTested={onConceptTested} />
              ) : mission.id === 4 && report?.concept === 'pareto_optimality' ? (
                <ParetoExplanation report={report} onConceptTested={onConceptTested} />
              ) : (
                <div className="rounded-xl border border-white/10 bg-white/5 p-3.5 font-mono text-xs">
                  {mission.id === 1 && pureNash && (
                    <div className="grid grid-cols-3 gap-1.5 text-[11px]">
                      <div className="p-1 text-[var(--text-muted)]">Vous \ IA</div>
                      <div className="p-1 text-center font-bold text-[var(--accent-warn)]">IA : Route A</div>
                      <div className="p-1 text-center font-bold text-[var(--accent-warn)]">IA : Route B</div>
                      {[0, 1].map((r) => (
                        <Fragment key={r}>
                          <div className="flex items-center font-bold text-[var(--accent-primary)]">
                            Route {r === 0 ? 'A' : 'B'}
                          </div>
                          {[0, 1].map((c) => {
                            const pair = MISSION_1_MATRIX[r]![c]!;
                            const isEq = pureNash.pureNashCells.some((e) => e.row === r && e.col === c);
                            return (
                              <div
                                key={`c-${r}-${c}`}
                                className="rounded-lg border p-1.5 text-center"
                                style={{
                                  borderColor: isEq ? 'var(--accent-warn)' : 'rgba(255,255,255,0.1)',
                                  backgroundColor: isEq ? 'rgba(251,191,36,0.14)' : 'rgba(0,0,0,0.25)',
                                }}
                              >
                                <div>({pair.utility1}, {pair.utility2})</div>
                                {isEq && <div className="text-[9px] font-black text-[var(--accent-warn)]">★ NASH PUR</div>}
                              </div>
                            );
                          })}
                        </Fragment>
                      ))}
                    </div>
                  )}
                  {mission.id === 2 && mixedNash && (
                    <div>
                      p*={Math.round(mixedNash.playerProbA * 100)}% Rapide | q*={Math.round(mixedNash.aiProbA * 100)}% Patrouille Rapide
                    </div>
                  )}
                  {mission.id === 3 && r3StrictlyDominated && (
                    <div>Survivant IESDS : (R2 Midtown Ave, C2 Pic Midi)</div>
                  )}
                  {mission.id === 4 && paretoConfigs && (
                    <div>Optimum B-B-B : 27m ville vs Piège E-E-E : 42m ville</div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex gap-3 pt-1">
            <button
              type="button"
              onClick={onReplay}
              className="cursor-pointer rounded-xl border border-white/15 bg-white/5 px-5 py-3 font-mono text-xs font-bold text-white transition hover:bg-white/10"
            >
              ↺ Rejouer la mission
            </button>
            <button
              type="button"
              onClick={onNext}
              className="flex-1 cursor-pointer rounded-xl py-3 font-mono text-xs font-black tracking-wider shadow-lg transition hover:brightness-110"
              style={{
                backgroundColor: theme.accentHex,
                color: '#04131d',
              }}
            >
              {mission.id < 4 ? `MISSION SUIVANTE (0${mission.id + 1}) →` : 'VOIR LE BILAN FINAL →'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
