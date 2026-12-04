import { MISSION_THEMES } from '../game/missionThemes';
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
  const theme = MISSION_THEMES[mission.id];
  const rankOrdinal = hud.rankPosition === 1 ? '1er' : `${hud.rankPosition}e`;
  const liveScore = Math.max(
    100,
    Math.round(500 - (hud.rankPosition - 1) * 55 + hud.progressPct * 2 - hud.penaltySec * 40)
  );

  // Speedometer SVG arc (max 210 km/h)
  const speedRatio = Math.max(0, Math.min(1, hud.speedKmh / 210));
  const arcLen = 110;
  const dashOffset = arcLen * (1 - speedRatio);

  return (
    <>
      <header className="pointer-events-none fixed top-0 right-0 left-0 z-20 flex flex-col items-center gap-2 p-3">
        <div className="flex w-full max-w-6xl flex-wrap items-center justify-between gap-2">
          {/* Top-Left: Mission Identity, Objective & Race Progress */}
          <div
            className="pointer-events-auto flex items-center gap-3 rounded-2xl border px-3.5 py-2 shadow-xl backdrop-blur-md"
            style={{
              backgroundColor: 'var(--bg-panel)',
              borderColor: theme.accentHex,
            }}
          >
            <div
              className="arcade-skew rounded-lg px-2.5 py-1 font-mono text-xs font-black tracking-wider"
              style={{
                backgroundColor: theme.accentHex,
                color: '#04131d',
              }}
            >
              <span className="arcade-unskew inline-block">M{mission.code}</span>
            </div>
            <div>
              <div className="flex items-center gap-2 font-mono text-xs font-black text-white">
                <span>{mission.title}</span>
                <span
                  className="rounded px-1.5 py-0.5 text-[9px] font-bold uppercase"
                  style={{ backgroundColor: theme.badgeBg, color: theme.accentHex }}
                >
                  {mission.conceptTag}
                </span>
              </div>
              <div className="mt-0.5 flex items-center gap-2 font-mono text-[10px] text-[var(--text-muted)]">
                <span className="font-bold text-white">{hud.currentBranchLabel}</span>
                <span>•</span>
                <span>Obj. ≤ {mission.targetTimeSec}s</span>
                <span>•</span>
                <span className="font-bold" style={{ color: theme.accentHex }}>
                  {hud.progressPct}%
                </span>
              </div>
            </div>

            {/* Race Progress Bar */}
            <div className="hidden items-center gap-1.5 sm:flex">
              <div className="h-2 w-24 overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full transition-all duration-100"
                  style={{
                    width: `${hud.progressPct}%`,
                    backgroundColor: theme.accentHex,
                  }}
                />
              </div>
              <span className="text-xs">🏁</span>
            </div>
          </div>

          {/* Top-Center: Chrono, Position, Score & Opponent Badge */}
          <div
            className="flex items-center gap-3 rounded-2xl border px-4 py-2 font-mono text-xs font-bold shadow-xl backdrop-blur-md"
            style={{
              backgroundColor: 'var(--bg-panel)',
              borderColor: hud.penaltyFlash ? 'var(--accent-danger)' : 'rgba(255,255,255,0.14)',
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
              <span className="text-[10px] text-[var(--text-muted)]">
                / {hud.targetTimeSec}s
              </span>
            </span>

            {hud.penaltyFlash ? (
              <span className="rounded bg-rose-500/30 px-1.5 py-0.5 text-[10px] font-black text-rose-300">
                +0.5s CHOC
              </span>
            ) : hud.penaltySec > 0 ? (
              <span className="text-[10px] font-bold text-rose-400">
                (+{hud.penaltySec.toFixed(1)}s)
              </span>
            ) : null}

            <span className="text-white/15">|</span>

            <span style={{ color: hud.rankPosition === 1 ? 'var(--accent-ok)' : 'var(--accent-warn)' }}>
              POS {rankOrdinal}/{hud.totalRivals}
            </span>

            <span className="hidden text-white/15 sm:inline">|</span>

            <span className="hidden font-black text-[var(--accent-primary)] sm:inline">
              SCORE {liveScore}
            </span>
          </div>

          {/* Top-Right: Opponent Info + Pause Button */}
          <div className="pointer-events-auto flex items-center gap-2">
            <div
              className="hidden rounded-xl border px-3 py-2 font-mono text-[10px] font-bold backdrop-blur-md lg:block"
              style={{
                backgroundColor: 'var(--bg-panel)',
                borderColor: 'rgba(255,255,255,0.1)',
                color: 'var(--text-muted)',
              }}
            >
              🏎 vs <strong className="text-white">{hud.totalRivals - 1} IA</strong> • ◀ ▶ / ▼
            </div>

            <button
              type="button"
              onClick={onOpenPause}
              aria-label="Mettre le jeu en pause"
              className="cursor-pointer rounded-xl border px-3.5 py-2 font-mono text-xs font-black tracking-wider shadow-lg backdrop-blur-md transition hover:brightness-115"
              style={{
                backgroundColor: 'var(--bg-panel)',
                borderColor: theme.accentHex,
                color: 'var(--text-main)',
              }}
            >
              ⏸ PAUSE
            </button>
          </div>
        </div>

        {/* Non-blocking Contextual Alerts & Strategic Cues */}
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

      {/* Bottom-Right Arcade Speedometer Gauge */}
      <div className="pointer-events-none fixed right-4 bottom-4 z-20 hidden sm:block">
        <div
          className="flex items-center gap-3 rounded-2xl border px-3.5 py-2.5 shadow-2xl backdrop-blur-md"
          style={{
            backgroundColor: 'var(--bg-panel)',
            borderColor: hud.braking ? 'var(--accent-danger)' : theme.accentHex,
          }}
        >
          <svg width="78" height="46" viewBox="0 0 80 48" className="overflow-visible">
            <path
              d="M 8 42 A 32 32 0 0 1 72 42"
              fill="none"
              stroke="rgba(255,255,255,0.14)"
              strokeWidth="7"
              strokeLinecap="round"
            />
            <path
              d="M 8 42 A 32 32 0 0 1 72 42"
              fill="none"
              stroke={hud.braking ? '#fb7185' : theme.accentHex}
              strokeWidth="7"
              strokeLinecap="round"
              strokeDasharray={arcLen}
              strokeDashoffset={dashOffset}
            />
            <text
              x="40"
              y="36"
              textAnchor="middle"
              fill="#f8fafc"
              fontSize="16"
              fontWeight="900"
              fontFamily="monospace"
            >
              {hud.speedKmh}
            </text>
            <text
              x="40"
              y="46"
              textAnchor="middle"
              fill="#94a3b8"
              fontSize="7.5"
              fontWeight="700"
              fontFamily="monospace"
            >
              KM/H
            </text>
          </svg>

          <div className="font-mono text-[10px]">
            <div className="font-bold text-slate-300">◀ ▶ Voie</div>
            <div className="text-slate-400">▼ Frein</div>
            {hud.braking && (
              <div className="mt-0.5 rounded bg-rose-500/25 px-1.5 py-0.5 text-[9px] font-black text-rose-300">
                FREINAGE
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
