import type { LearningFeedbackMessage, StrategicSituation } from '../learning/types';
import type { LiveHudSnapshot, MissionConfig } from '../types/game';
import { DecisionIndicator } from './Learning/DecisionIndicator';
import { StrategyFeedback } from './Learning/StrategyFeedback';

interface TopHudProps {
  mission: MissionConfig;
  hud: LiveHudSnapshot;
  situation?: StrategicSituation | null;
  feedback?: LearningFeedbackMessage | null;
  onOpenPause: () => void;
}

export function TopHud({ mission, hud, situation, feedback, onOpenPause }: TopHudProps) {
  const rankOrdinal =
    hud.rankPosition === 1
      ? '1st'
      : hud.rankPosition === 2
        ? '2nd'
        : hud.rankPosition === 3
          ? '3rd'
          : `${hud.rankPosition}th`;

  return (
    <header className="pointer-events-none fixed top-0 right-0 left-0 z-20 flex flex-col items-center gap-2 p-3">
      <div className="flex w-full max-w-6xl flex-wrap items-center justify-between gap-2">
        {/* Left: Mission & Progress */}
        <div
          className="pointer-events-auto flex items-center gap-3 rounded-xl border px-3 py-1.5 backdrop-blur-md"
          style={{
            backgroundColor: 'var(--bg-panel)',
            borderColor: 'var(--border-glow)',
          }}
        >
          <div
            className="rounded-lg px-2 py-0.5 font-mono text-xs font-black tracking-wider"
            style={{
              backgroundColor: 'var(--accent-primary)',
              color: 'var(--btn-text)',
            }}
          >
            M{mission.code}
          </div>
          <div>
            <div className="font-mono text-xs font-extrabold text-[var(--text-main)]">
              {mission.title}
            </div>
            <div className="flex items-center gap-2 text-[10px] text-[var(--text-muted)]">
              <span className="font-mono font-semibold text-[var(--accent-secondary)]">
                {hud.currentBranchLabel}
              </span>
              <span>•</span>
              <span className="font-mono font-bold text-[var(--text-main)]">
                {hud.progressPct}%
              </span>
            </div>
          </div>
          {/* Compact Finish Distance Bar */}
          <div className="hidden h-2 w-20 overflow-hidden rounded-full bg-white/10 sm:block">
            <div
              className="h-full transition-all duration-100"
              style={{
                width: `${hud.progressPct}%`,
                backgroundColor: 'var(--accent-ok)',
              }}
            />
          </div>
        </div>

        {/* Center: Live Race Timer Goal + Telemetry */}
        <div
          className="flex items-center gap-3 rounded-xl border px-3.5 py-1.5 font-mono text-xs font-bold backdrop-blur-md"
          style={{
            backgroundColor: 'var(--bg-panel)',
            borderColor: hud.penaltyFlash ? 'var(--accent-danger)' : 'rgba(255,255,255,0.12)',
          }}
        >
          <span
            className="flex items-center gap-1"
            style={{
              color:
                hud.elapsedSec > hud.targetTimeSec
                  ? 'var(--accent-danger)'
                  : 'var(--accent-warn)',
            }}
          >
            <span>⏱ {hud.elapsedSec.toFixed(1)}s</span>
            <span className="text-[10px] font-semibold text-[var(--text-muted)]">
              / {hud.targetTimeSec}s GOAL
            </span>
          </span>
          {hud.penaltyFlash ? (
            <span className="rounded bg-rose-500/30 px-1.5 py-0.5 text-[10px] font-black text-rose-300">
              +0.5s HIT
            </span>
          ) : hud.penaltySec > 0 ? (
            <span className="text-[10px] font-bold text-rose-400">
              (+{hud.penaltySec.toFixed(1)}s)
            </span>
          ) : null}
          <span className="text-white/20">|</span>
          <span className="text-[var(--accent-primary)]">{hud.speedKmh} km/h</span>
          <span className="text-white/20">|</span>
          <span
            style={{
              color: hud.rankPosition === 1 ? 'var(--accent-ok)' : 'var(--accent-warn)',
            }}
          >
            POS {rankOrdinal}/{hud.totalRivals}
          </span>
          {hud.braking && (
            <>
              <span className="text-white/20">|</span>
              <span className="rounded bg-rose-500/25 px-1.5 py-0.5 text-[10px] font-black text-rose-400">
                BRAKE
              </span>
            </>
          )}
        </div>

        {/* Right: Minimal Steering Hint + Pause Button */}
        <div className="pointer-events-auto flex items-center gap-2">
          <div
            className="hidden rounded-xl border px-2.5 py-1.5 font-mono text-[10px] font-bold backdrop-blur-md md:block"
            style={{
              backgroundColor: 'var(--bg-panel)',
              borderColor: 'rgba(255,255,255,0.1)',
              color: 'var(--text-muted)',
            }}
          >
            ◀ ▶ Steer • ▼ Brake
          </div>

          <button
            type="button"
            onClick={onOpenPause}
            aria-label="Pause Game"
            className="cursor-pointer rounded-xl border px-3.5 py-1.5 font-mono text-xs font-black tracking-wider backdrop-blur-md transition hover:brightness-115"
            style={{
              backgroundColor: 'var(--bg-panel)',
              borderColor: 'var(--border-glow)',
              color: 'var(--text-main)',
            }}
          >
            ⏸ PAUSE
          </button>
        </div>
      </div>

      {/* Non-blocking Integrated Learning Indicators & Race Alerts */}
      {hud.bannerText && (
        <div
          className="rounded-full border px-4 py-1 font-mono text-xs font-extrabold tracking-wide shadow-lg backdrop-blur-md"
          style={{
            backgroundColor: 'var(--bg-panel-solid)',
            borderColor: 'var(--accent-warn)',
            color: 'var(--accent-warn)',
          }}
        >
          {hud.bannerText}
        </div>
      )}

      <DecisionIndicator situation={situation ?? null} />
      <StrategyFeedback feedback={feedback ?? null} />
    </header>
  );
}
