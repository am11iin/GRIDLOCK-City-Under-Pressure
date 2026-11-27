import type { MissionConfig, RoundSummary } from '../types/game';

interface DebriefModalProps {
  mission: MissionConfig;
  summary: RoundSummary;
  onReplayRound: () => void;
  onAdvanceDayOrFinish: () => void;
  onMissionSelect: () => void;
}

export function DebriefModal({
  mission,
  summary,
  onReplayRound,
  onAdvanceDayOrFinish,
  onMissionSelect,
}: DebriefModalProps) {
  const needsNextDay =
    (mission.id === 1 && summary.roundNumber === 1) ||
    (mission.id === 2 && summary.roundNumber <= 2);

  let primaryCta = 'NEXT MISSION →';
  if (mission.id === 1 && summary.roundNumber === 1) {
    primaryCta = 'DRIVE DAY 2 (DRIVERS ADAPT) →';
  } else if (mission.id === 2 && summary.roundNumber === 1) {
    primaryCta = 'DAY 2: OPEN NEW SHORTCUT →';
  } else if (mission.id === 2 && summary.roundNumber === 2) {
    primaryCta = 'DAY 3: FIX THE GRIDLOCK →';
  } else if (mission.id === 4) {
    primaryCta = 'FINISH CAMPAIGN 🏆';
  }

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs">
      <div
        className="w-full max-w-md rounded-2xl border p-6 shadow-2xl"
        style={{
          backgroundColor: 'var(--bg-panel)',
          borderColor: 'var(--border-glow)',
        }}
      >
        <div className="flex items-center justify-between">
          <span className="font-mono text-xs font-bold tracking-wider text-[var(--accent-primary)]">
            CHECKPOINT REACHED • DAY {summary.roundNumber}
          </span>
          <div className="flex gap-1 text-lg">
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

        <h2 className="mt-2 font-mono text-xl font-black text-[var(--text-main)]">
          {summary.insightHeadline}
        </h2>

        {/* Simple, crystal-clear visual comparison */}
        <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl border border-white/10 bg-black/30 p-3 text-center">
          <div>
            <div className="text-[10px] font-semibold uppercase text-[var(--text-muted)]">
              Your Trip
            </div>
            <div className="font-mono text-lg font-black text-[var(--accent-warn)]">
              {summary.playerTimeSec}s
            </div>
          </div>
          <div>
            <div className="text-[10px] font-semibold uppercase text-[var(--text-muted)]">
              Left Road ({summary.leftCars})
            </div>
            <div className="font-mono text-sm font-bold text-[var(--accent-primary)]">
              ~{summary.leftAvgSec}s
            </div>
          </div>
          <div>
            <div className="text-[10px] font-semibold uppercase text-[var(--text-muted)]">
              Right Road ({summary.rightCars})
            </div>
            <div className="font-mono text-sm font-bold text-[var(--accent-secondary)]">
              ~{summary.rightAvgSec}s
            </div>
          </div>
        </div>

        <div className="mt-3 rounded-xl border border-white/10 bg-white/5 p-3.5">
          <div className="mb-1 font-mono text-[10px] font-bold uppercase tracking-widest text-[var(--accent-ok)]">
            💡 What Just Happened
          </div>
          <p className="text-sm leading-relaxed text-[var(--text-main)]">
            {summary.insightBody}
          </p>
        </div>

        {/* Concept card unlocked on final mission completion */}
        {!needsNextDay && (
          <div className="mt-3 rounded-xl border border-white/10 bg-black/25 p-3">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--accent-primary)]">
              🎓 {mission.conceptTitle}
            </div>
            <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">
              {mission.conceptExplanation}
            </p>
          </div>
        )}

        <div className="mt-5 flex flex-col gap-2">
          <button
            type="button"
            onClick={onAdvanceDayOrFinish}
            className="w-full cursor-pointer rounded-xl py-3 font-mono text-xs font-black tracking-wider shadow-lg transition hover:brightness-110"
            style={{
              backgroundColor: 'var(--accent-primary)',
              color: 'var(--btn-text)',
            }}
          >
            {primaryCta}
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onReplayRound}
              className="cursor-pointer rounded-xl border border-white/15 bg-white/5 py-2 text-xs font-bold text-[var(--text-main)] transition hover:bg-white/10"
            >
              ↺ Retry / Adjust
            </button>
            <button
              type="button"
              onClick={onMissionSelect}
              className="cursor-pointer rounded-xl border border-white/15 bg-white/5 py-2 text-xs font-bold text-[var(--text-muted)] transition hover:bg-white/10"
            >
              Missions
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
