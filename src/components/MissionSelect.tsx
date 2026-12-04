import { MISSIONS } from '../game/missions';
import type { LearningProgressState } from '../learning/types';
import type { MissionId, SaveDataV2 } from '../types/game';
import { LearningProgress } from './Learning/LearningProgress';

interface MissionSelectProps {
  save: SaveDataV2;
  learningProgress?: LearningProgressState;
  onSelectMission: (id: MissionId) => void;
  onOpenAssessment: () => void;
  onBack: () => void;
}

const MISSION_IDS: MissionId[] = [1, 2, 3, 4];

export function MissionSelect({
  save,
  learningProgress,
  onSelectMission,
  onOpenAssessment,
  onBack,
}: MissionSelectProps) {
  const completedCount = MISSION_IDS.filter((id) => save.missions[id].completed).length;

  return (
    <div className="fixed inset-0 z-20 flex items-start justify-center overflow-y-auto bg-black/55 px-5 py-6 backdrop-blur-xs sm:items-center">
      <div className="w-full max-w-4xl">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2
              className="font-mono text-2xl font-black tracking-wider"
              style={{ color: 'var(--accent-primary)' }}
            >
              CHOISIR UNE MISSION
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Progression : {completedCount}/4 missions • Score total : {save.totalScore}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenAssessment}
              className="cursor-pointer rounded-xl border px-4 py-2 font-mono text-xs font-bold transition hover:bg-white/10"
              style={{
                backgroundColor: 'var(--bg-panel)',
                borderColor: 'var(--accent-warn)',
                color: 'var(--accent-warn)',
              }}
            >
              📊 BILAN FINAL
            </button>
            <button
              type="button"
              onClick={onBack}
              className="cursor-pointer rounded-xl border px-4 py-2 font-mono text-xs font-bold transition hover:bg-white/10"
              style={{
                backgroundColor: 'var(--bg-panel)',
                borderColor: 'var(--border-glow)',
                color: 'var(--text-main)',
              }}
            >
              ← RETOUR
            </button>
          </div>
        </div>

        {learningProgress && <LearningProgress progress={learningProgress} />}

        <div className="grid gap-4 sm:grid-cols-2">
          {MISSION_IDS.map((id) => {
            const m = MISSIONS[id];
            const prog = save.missions[id];
            const unlocked = id <= save.unlockedMission || prog.completed;

            return (
              <button
                key={id}
                type="button"
                disabled={!unlocked}
                onClick={() => onSelectMission(id)}
                className="group relative flex cursor-pointer flex-col justify-between rounded-2xl border p-5 text-left shadow-xl backdrop-blur-md transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-45"
                style={{
                  backgroundColor: 'var(--bg-panel)',
                  borderColor: prog.completed
                    ? 'var(--accent-ok)'
                    : unlocked
                      ? 'var(--border-glow)'
                      : 'rgba(255,255,255,0.1)',
                }}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span
                      className="rounded-md px-2 py-0.5 font-mono text-xs font-bold"
                      style={{
                        backgroundColor: unlocked ? 'var(--accent-primary)' : 'rgba(255,255,255,0.1)',
                        color: unlocked ? 'var(--btn-text)' : 'var(--text-muted)',
                      }}
                    >
                      MISSION {m.code}
                    </span>
                    <div className="flex gap-1 text-base">
                      {[1, 2, 3].map((s) => (
                        <span
                          key={s}
                          style={{
                            color: s <= prog.stars ? 'var(--accent-warn)' : 'rgba(255,255,255,0.18)',
                          }}
                        >
                          ★
                        </span>
                      ))}
                    </div>
                  </div>

                  <h3 className="mt-3 font-mono text-lg font-black text-[var(--text-main)]">
                    {m.title}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">
                    {m.subtitle}
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3">
                  <span
                    className="rounded border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider"
                    style={{
                      borderColor: 'var(--accent-secondary)',
                      color: 'var(--accent-secondary)',
                    }}
                  >
                    {m.conceptTag}
                  </span>
                  <span className="font-mono text-xs font-bold text-[var(--text-main)]">
                    {prog.completed
                      ? `Maîtrise ${prog.masteryMetric}%`
                      : unlocked
                        ? 'Rouler →'
                        : '🔒 Verrouillée'}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
