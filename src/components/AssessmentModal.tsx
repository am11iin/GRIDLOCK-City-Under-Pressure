import { MISSIONS } from '../game/missions';
import { getConceptForMission } from '../learning/LearningAnalyzer';
import type { LearningProgressState } from '../learning/types';
import type { MissionId, SaveDataV2 } from '../types/game';

interface AssessmentModalProps {
  save: SaveDataV2;
  learningProgress?: LearningProgressState;
  onBackToMissions: () => void;
  onPlayMission: (id: MissionId) => void;
}

const IDS: MissionId[] = [1, 2, 3, 4];

export function AssessmentModal({
  save,
  learningProgress,
  onBackToMissions,
  onPlayMission,
}: AssessmentModalProps) {
  const completedCount = IDS.filter((id) => save.missions[id].completed).length;
  const avgMastery = Math.round(
    IDS.reduce((acc, id) => acc + save.missions[id].masteryMetric, 0) / 4
  );
  const totalStars = IDS.reduce((acc, id) => acc + save.missions[id].stars, 0);

  let rank: 'S' | 'A' | 'B' | 'C' = 'C';
  let verdict = 'Keep experimenting on the road to sharpen your strategic intuition.';
  if (completedCount === 4 && avgMastery >= 88) {
    rank = 'S';
    verdict = 'Master City Strategist — you demonstrated strong command of Pure & Mixed Nash Equilibria, Strict Dominance (IESDS), and Pareto Efficiency directly through traffic decisions.';
  } else if (completedCount >= 3 && avgMastery >= 70) {
    rank = 'A';
    verdict = 'Strong Strategic Driver — you accurately distinguished individual best responses from collective Pareto outcomes across the city.';
  } else if (completedCount >= 2) {
    rank = 'B';
    verdict = 'Developing Strategist — replay remaining missions to test extreme strategies and explore the full Pareto frontier.';
  }

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center overflow-y-auto bg-black/65 p-4 backdrop-blur-xs">
      <div
        className="w-full max-w-2xl rounded-3xl border p-6 shadow-2xl"
        style={{
          backgroundColor: 'var(--bg-panel)',
          borderColor: 'var(--border-glow)',
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
          <div>
            <span className="font-mono text-xs font-bold uppercase tracking-widest text-[var(--accent-secondary)]">
              Performance-Based Evaluation
            </span>
            <h2
              className="mt-1 font-mono text-2xl font-black"
              style={{ color: 'var(--accent-primary)' }}
            >
              FINAL LEARNING ASSESSMENT
            </h2>
          </div>

          <div className="flex items-center gap-3 rounded-2xl border border-white/15 bg-black/35 px-4 py-2">
            <div className="text-right">
              <div className="text-[10px] font-bold uppercase text-[var(--text-muted)]">
                Rank / Mastery
              </div>
              <div className="font-mono text-sm font-bold text-[var(--text-main)]">
                {avgMastery}% ({totalStars}/12 ★)
              </div>
            </div>
            <div
              className="flex h-11 w-11 items-center justify-center rounded-xl font-mono text-2xl font-black"
              style={{
                backgroundColor: 'var(--accent-warn)',
                color: 'var(--btn-text)',
              }}
            >
              {rank}
            </div>
          </div>
        </div>

        <p className="mt-4 text-sm leading-relaxed text-[var(--text-main)]">{verdict}</p>

        {/* Concept-by-Concept Gameplay Mastery Breakdown */}
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {IDS.map((id) => {
            const m = MISSIONS[id];
            const prog = save.missions[id];
            const conceptEntry = learningProgress?.concepts[getConceptForMission(id)];
            return (
              <div
                key={id}
                className="flex flex-col justify-between rounded-2xl border border-white/10 bg-black/30 p-4"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-[var(--accent-primary)]">
                      M{m.code} • {m.conceptTag}
                    </span>
                    <span className="font-mono text-xs font-bold text-[var(--accent-warn)]">
                      {prog.completed ? `${prog.masteryMetric}%` : 'Pending'}
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${prog.masteryMetric}%`,
                        backgroundColor:
                          prog.masteryMetric >= 80
                            ? 'var(--accent-ok)'
                            : prog.masteryMetric >= 50
                              ? 'var(--accent-warn)'
                              : 'var(--accent-secondary)',
                      }}
                    />
                  </div>
                  <p className="mt-2 text-[11px] leading-relaxed text-[var(--text-muted)]">
                    {prog.completed
                      ? `Completed (${prog.attempts} ${prog.attempts === 1 ? 'run' : 'runs'}, ${prog.mistakes} ${prog.mistakes === 1 ? 'collision' : 'collisions'})${conceptEntry ? ` • ${conceptEntry.comprehensionReady ? '✓ Proof Verified' : `${conceptEntry.deviationsVerified} interactive checks`}` : ''}.`
                      : m.subtitle}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onPlayMission(id)}
                  className="mt-3 cursor-pointer self-start rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 font-mono text-[11px] font-bold text-[var(--text-main)] transition hover:bg-white/15"
                >
                  {prog.completed ? 'Replay Concept →' : 'Play Mission →'}
                </button>
              </div>
            );
          })}
        </div>

        <div className="mt-6 flex items-center justify-between gap-3">
          <div className="text-xs text-[var(--text-muted)]">
            Evaluated directly from your routes, equilibrium tests, eliminations, and Pareto choices.
          </div>
          <button
            type="button"
            onClick={onBackToMissions}
            className="cursor-pointer rounded-xl px-5 py-2.5 font-mono text-xs font-black tracking-wider transition hover:brightness-110"
            style={{
              backgroundColor: 'var(--accent-primary)',
              color: 'var(--btn-text)',
            }}
          >
            BACK TO MISSIONS
          </button>
        </div>
      </div>
    </div>
  );
}
