import { Fragment, useState } from 'react';
import { analyzePureNashProfile2x2 } from '../../learning/LearningAnalyzer';
import type { PureNashMissionReport, PureNashProfileAnalysis } from '../../learning/types';

interface NashExplanationProps {
  report: PureNashMissionReport;
  onDeviationTested?: (row: number, col: number) => void;
}

type DeviationFocus = 'none' | 'player' | 'opponent';

export function NashExplanation({ report, onDeviationTested }: NashExplanationProps) {
  const defaultSplit = report.splitAnalyses[0];
  const [selectedSplitIdx, setSelectedSplitIdx] = useState<number>(0);
  const [customCell, setCustomCell] = useState<{ row: number; col: number } | null>(null);
  const [deviationFocus, setDeviationFocus] = useState<DeviationFocus>('none');

  const activeSplit = report.splitAnalyses[selectedSplitIdx] ?? defaultSplit;
  const inspectedRow = customCell ? customCell.row : (activeSplit?.profile.row ?? 0);
  const inspectedCol = customCell ? customCell.col : (activeSplit?.profile.col ?? 1);

  const profile: PureNashProfileAnalysis =
    !customCell && activeSplit
      ? activeSplit.profile
      : analyzePureNashProfile2x2(
          report.matrix,
          report.matrixAnalysis,
          inspectedRow,
          inspectedCol,
          report.rowLabels,
          report.colLabels,
          report.playerName,
          report.opponentName
        );

  const isPlayedSplitProfile =
    activeSplit !== undefined &&
    activeSplit.profile.row === profile.row &&
    activeSplit.profile.col === profile.col;

  const deviationTarget =
    deviationFocus === 'player'
      ? profile.playerDeviation.resultingCell
      : deviationFocus === 'opponent'
        ? profile.opponentDeviation.resultingCell
        : null;

  const handleSelectSplit = (idx: number) => {
    setSelectedSplitIdx(idx);
    setCustomCell(null);
    setDeviationFocus('none');
  };

  const handleSelectCell = (row: number, col: number) => {
    setCustomCell({ row, col });
    setDeviationFocus('none');
  };

  const handleToggleDeviation = (actor: 'player' | 'opponent') => {
    setDeviationFocus((prev) => {
      const next = prev === actor ? 'none' : actor;
      if (next !== 'none') {
        onDeviationTested?.(profile.row, profile.col);
      }
      return next;
    });
  };

  return (
    <div className="space-y-3">
      {/* Header + Split Selector */}
      <div className="rounded-xl border border-white/10 bg-white/5 p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="font-mono text-[10px] font-bold tracking-widest uppercase text-[var(--accent-primary)]">
              📐 Interactive Pure Nash Proof — {report.playerName} vs {report.opponentName}
            </div>
            <div className="mt-0.5 text-[11px] text-[var(--text-muted)]">
              Higher utility is better (<span className="font-mono text-[var(--text-main)]">u = -minutes</span>). Click any split or matrix cell to test unilateral deviations.
            </div>
          </div>
          <span
            className="rounded-md px-2 py-0.5 font-mono text-[10px] font-black"
            style={{
              backgroundColor: 'rgba(250, 204, 21, 0.16)',
              color: 'var(--accent-warn)',
            }}
          >
            {report.allPureNashProfiles.length} Pure Nash Equilibria: (A, B) &amp; (B, A)
          </span>
        </div>

        {/* Split Tabs */}
        {report.splitAnalyses.length > 0 && (
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {report.splitAnalyses.map((s, idx) => {
              const active = !customCell && selectedSplitIdx === idx;
              const eq = s.profile.isPureNash;
              return (
                <button
                  key={s.splitIdx}
                  type="button"
                  onClick={() => handleSelectSplit(idx)}
                  className="cursor-pointer rounded-lg border px-2.5 py-1 font-mono text-[10px] font-bold transition"
                  style={{
                    borderColor: active
                      ? 'var(--accent-primary)'
                      : eq
                        ? 'rgba(74,222,128,0.4)'
                        : 'rgba(255,255,255,0.12)',
                    backgroundColor: active
                      ? 'rgba(34,211,238,0.18)'
                      : 'rgba(0,0,0,0.3)',
                    color: active ? 'var(--text-main)' : 'var(--text-muted)',
                  }}
                >
                  Split {s.splitIdx + 1}: {s.profile.row === 0 ? 'A' : 'B'} vs{' '}
                  {s.profile.col === 0 ? 'A' : 'B'}{' '}
                  <span style={{ color: eq ? 'var(--accent-ok)' : 'var(--accent-secondary)' }}>
                    {eq ? '★ Nash' : '• Jam'}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Interactive 2x2 Payoff Matrix */}
        <div className="mt-3 grid grid-cols-3 gap-1.5 font-mono text-[11px]">
          <div className="flex items-center justify-center rounded bg-black/25 p-1.5 text-[10px] text-[var(--text-muted)]">
            You \ AI
          </div>
          {report.colLabels.map((colLabel) => (
            <div
              key={colLabel}
              className="rounded bg-black/25 p-1.5 text-center text-[10px] font-bold text-[var(--accent-warn)]"
            >
              AI: {colLabel.replace(/^Route\s+/i, '')}
            </div>
          ))}

          {[0, 1].map((r) => (
            <Fragment key={r}>
              <div className="flex items-center rounded bg-black/25 px-2 py-1.5 text-[10px] font-bold text-[var(--accent-primary)]">
                You: {report.rowLabels[r]?.replace(/^Route\s+/i, '')}
              </div>
              {[0, 1].map((c) => {
                const pair = report.matrix[r]![c]!;
                const isSelected = profile.row === r && profile.col === c;
                const isDeviationTarget =
                  deviationTarget !== null && deviationTarget.row === r && deviationTarget.col === c;
                const isEq = report.matrixAnalysis.pureNashCells.some(
                  (cell) => cell.row === r && cell.col === c
                );
                const br1 = report.matrixAnalysis.bestResponses1[c]!.includes(r);
                const br2 = report.matrixAnalysis.bestResponses2[r]!.includes(c);
                const playedHere = report.splitAnalyses.some(
                  (s) => s.profile.row === r && s.profile.col === c
                );

                return (
                  <button
                    key={`cell-${r}-${c}`}
                    type="button"
                    onClick={() => handleSelectCell(r, c)}
                    className="cursor-pointer rounded-lg border p-2 text-left transition hover:brightness-110"
                    style={{
                      borderColor: isSelected
                        ? 'var(--accent-primary)'
                        : isDeviationTarget
                          ? 'var(--accent-secondary)'
                          : isEq
                            ? 'var(--accent-warn)'
                            : 'rgba(255,255,255,0.1)',
                      backgroundColor: isSelected
                        ? 'rgba(34, 211, 238, 0.16)'
                        : isDeviationTarget
                          ? 'rgba(251, 146, 60, 0.18)'
                          : isEq
                            ? 'rgba(250, 204, 21, 0.1)'
                            : 'rgba(0, 0, 0, 0.28)',
                      boxShadow: isSelected ? '0 0 0 1px var(--accent-primary)' : undefined,
                    }}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-black text-[var(--text-main)]">
                        (<span className="text-[var(--accent-primary)]">{pair.utility1}</span>,{' '}
                        <span className="text-[var(--accent-warn)]">{pair.utility2}</span>)
                      </span>
                      {playedHere && (
                        <span className="rounded bg-cyan-500/20 px-1 text-[8px] font-black text-cyan-200">
                          PLAYED
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 text-[9px] text-[var(--text-muted)]">
                      {pair.cost1}m vs {pair.cost2}m
                    </div>
                    <div className="mt-1 flex flex-wrap gap-1 text-[8px] font-black">
                      {br1 && (
                        <span className="rounded bg-cyan-500/20 px-1 text-cyan-300">BR₁</span>
                      )}
                      {br2 && (
                        <span className="rounded bg-amber-500/20 px-1 text-amber-300">BR₂</span>
                      )}
                      {isEq && (
                        <span className="rounded bg-yellow-400/25 px-1 text-yellow-200">
                          ★ PURE NASH
                        </span>
                      )}
                      {isDeviationTarget && (
                        <span className="rounded bg-orange-500/30 px-1 text-orange-200">
                          SWITCH TARGET
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </Fragment>
          ))}
        </div>
      </div>

      {/* Selected Profile Payoff & Stability Breakdown */}
      <div
        className="rounded-xl border p-3.5"
        style={{
          borderColor: profile.isPureNash ? 'var(--accent-ok)' : 'var(--accent-secondary)',
          backgroundColor: profile.isPureNash
            ? 'rgba(74, 222, 128, 0.08)'
            : 'rgba(251, 146, 60, 0.08)',
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="font-mono text-xs font-black text-[var(--text-main)]">
            Selected Profile: ({profile.row === 0 ? 'Route A' : 'Route B'},{' '}
            {profile.col === 0 ? 'Route A' : 'Route B'})
            {isPlayedSplitProfile && activeSplit && (
              <span className="ml-2 rounded bg-cyan-500/20 px-1.5 py-0.5 text-[9px] text-cyan-200">
                Split {activeSplit.splitIdx + 1} Choice
              </span>
            )}
          </div>
          <span
            className="rounded-md px-2 py-0.5 font-mono text-[10px] font-black"
            style={{
              backgroundColor: profile.isPureNash
                ? 'rgba(74, 222, 128, 0.2)'
                : 'rgba(251, 146, 60, 0.22)',
              color: profile.isPureNash ? 'var(--accent-ok)' : 'var(--accent-secondary)',
            }}
          >
            {profile.isPureNash ? '✓ PURE NASH EQUILIBRIUM' : '✕ NOT AN EQUILIBRIUM'}
          </span>
        </div>

        {/* Player & Opponent Payoffs */}
        <div className="mt-2.5 grid gap-2 sm:grid-cols-2 font-mono text-xs">
          <div className="rounded-lg border border-white/10 bg-black/30 px-3 py-2">
            <div className="text-[10px] uppercase text-[var(--text-muted)]">Your Payoff</div>
            <div className="mt-0.5 font-black text-[var(--accent-primary)]">
              {profile.payoff.utility1} ({profile.payoff.cost1} min commute)
            </div>
            <div className="mt-0.5 text-[10px] text-[var(--text-muted)]">
              {profile.isPlayerBestResponse
                ? '✓ Best response to AI choice'
                : '✕ Not your best response'}
            </div>
          </div>

          <div className="rounded-lg border border-white/10 bg-black/30 px-3 py-2">
            <div className="text-[10px] uppercase text-[var(--text-muted)]">Opponent Payoff</div>
            <div className="mt-0.5 font-black text-[var(--accent-warn)]">
              {profile.payoff.utility2} ({profile.payoff.cost2} min commute)
            </div>
            <div className="mt-0.5 text-[10px] text-[var(--text-muted)]">
              {profile.isOpponentBestResponse
                ? '✓ Best response to your choice'
                : '✕ Not AI’s best response'}
            </div>
          </div>
        </div>

        {/* Interactive Unilateral Deviation Verifier */}
        <div className="mt-3 space-y-2">
          <div className="font-mono text-[10px] font-bold tracking-wider uppercase text-[var(--text-muted)]">
            Test Unilateral Deviations (Change Only One Player at a Time)
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => handleToggleDeviation('player')}
              className="cursor-pointer rounded-lg border p-2.5 text-left transition hover:brightness-110"
              style={{
                borderColor:
                  deviationFocus === 'player'
                    ? 'var(--accent-primary)'
                    : profile.playerDeviation.improvesPayoff
                      ? 'rgba(251, 146, 60, 0.45)'
                      : 'rgba(255,255,255,0.12)',
                backgroundColor:
                  deviationFocus === 'player' ? 'rgba(34,211,238,0.14)' : 'rgba(0,0,0,0.32)',
              }}
            >
              <div className="flex items-center justify-between font-mono text-[10px] font-black">
                <span className="text-[var(--accent-primary)]">
                  What if ONLY YOU switch?
                </span>
                <span
                  style={{
                    color: profile.playerDeviation.improvesPayoff
                      ? 'var(--accent-secondary)'
                      : 'var(--accent-ok)',
                  }}
                >
                  {profile.playerDeviation.improvesPayoff
                    ? `+${profile.playerDeviation.utilityDelta} GAIN`
                    : `${profile.playerDeviation.utilityDelta} WORSE`}
                </span>
              </div>
              <div className="mt-1 font-mono text-[10px] text-[var(--text-main)]">
                {profile.playerDeviation.fromStrategyLabel.replace(/^Route\s+/i, '')} →{' '}
                {profile.playerDeviation.toStrategyLabel.replace(/^Route\s+/i, '')}:{' '}
                <strong>{profile.playerDeviation.fromUtility}</strong> →{' '}
                <strong>{profile.playerDeviation.toUtility}</strong>
              </div>
              <p className="mt-1 text-[10px] leading-snug text-[var(--text-muted)]">
                {profile.playerDeviation.summary}
              </p>
            </button>

            <button
              type="button"
              onClick={() => handleToggleDeviation('opponent')}
              className="cursor-pointer rounded-lg border p-2.5 text-left transition hover:brightness-110"
              style={{
                borderColor:
                  deviationFocus === 'opponent'
                    ? 'var(--accent-warn)'
                    : profile.opponentDeviation.improvesPayoff
                      ? 'rgba(251, 146, 60, 0.45)'
                      : 'rgba(255,255,255,0.12)',
                backgroundColor:
                  deviationFocus === 'opponent' ? 'rgba(250,204,21,0.12)' : 'rgba(0,0,0,0.32)',
              }}
            >
              <div className="flex items-center justify-between font-mono text-[10px] font-black">
                <span className="text-[var(--accent-warn)]">
                  What if ONLY AI switches?
                </span>
                <span
                  style={{
                    color: profile.opponentDeviation.improvesPayoff
                      ? 'var(--accent-secondary)'
                      : 'var(--accent-ok)',
                  }}
                >
                  {profile.opponentDeviation.improvesPayoff
                    ? `+${profile.opponentDeviation.utilityDelta} GAIN`
                    : `${profile.opponentDeviation.utilityDelta} WORSE`}
                </span>
              </div>
              <div className="mt-1 font-mono text-[10px] text-[var(--text-main)]">
                {profile.opponentDeviation.fromStrategyLabel.replace(/^Route\s+/i, '')} →{' '}
                {profile.opponentDeviation.toStrategyLabel.replace(/^Route\s+/i, '')}:{' '}
                <strong>{profile.opponentDeviation.fromUtility}</strong> →{' '}
                <strong>{profile.opponentDeviation.toUtility}</strong>
              </div>
              <p className="mt-1 text-[10px] leading-snug text-[var(--text-muted)]">
                {profile.opponentDeviation.summary}
              </p>
            </button>
          </div>
        </div>

        {/* Plain-language Stability Verdict + Winning vs Equilibrium Distinction */}
        <div className="mt-2.5 rounded-lg border border-white/10 bg-black/35 px-3 py-2 text-[11px] leading-relaxed text-[var(--text-main)]">
          <div>{profile.stabilityVerdict}</div>
          <div className="mt-1 text-[10px] text-[var(--text-muted)]">
            <strong className="text-[var(--accent-primary)]">Key Rule:</strong>{' '}
            {report.noteOnWinningVsEquilibrium}
          </div>
        </div>
      </div>
    </div>
  );
}
