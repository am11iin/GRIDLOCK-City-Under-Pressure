import { MISSION_THEMES } from '../game/missionThemes';
import type { LearningFeedbackMessage, StrategicSituation } from '../learning/types';
import type { LiveHudSnapshot, MissionConfig } from '../types/game';
import { DecisionIndicator } from './Learning/DecisionIndicator';
import { StrategyFeedback } from './Learning/StrategyFeedback';
import { MiniMap } from './MiniMap';

interface TopHudProps {
  mission: MissionConfig;
  hud: LiveHudSnapshot;
  situation?: StrategicSituation | null;
  feedback?: LearningFeedbackMessage | null;
  onOpenPause: () => void;
}

export function TopHud({ mission, hud, situation, feedback, onOpenPause }: TopHudProps) {
  const theme = MISSION_THEMES[mission.id];
  const liveScore = Math.max(
    100,
    Math.round(500 - (hud.rankPosition - 1) * 55 + hud.progressPct * 2 - hud.penaltySec * 40)
  );

  // Speedometer circular arc math (240° sweep from 150° to 390°)
  const speedRatio = Math.max(0, Math.min(1, hud.speedKmh / 210));
  const r = 42;
  const cx = 56;
  const cy = 56;
  const totalArc = 2 * Math.PI * r * (240 / 360);
  const blueRatio = Math.min(speedRatio, 0.72);
  const redRatio = Math.max(0, speedRatio - 0.72);

  return (
    <>
      {/* ── TOP HUD ROW ─────────────────────────────────────────────────── */}
      <header className="pointer-events-none fixed top-0 right-0 left-0 z-20 p-3">
        <div className="mx-auto flex w-full max-w-[1380px] flex-wrap items-start justify-between gap-2.5">
          {/* Top-Left: Mission Card + Compact Lightbulb Strategic Card Underneath */}
          <div className="flex flex-col gap-2">
            <div
              className="hud-chamfer pointer-events-auto flex items-center gap-3 border px-3.5 py-2 shadow-2xl backdrop-blur-md"
              style={{
                backgroundColor: 'rgba(7, 16, 32, 0.86)',
                borderColor: 'rgba(56, 189, 248, 0.55)',
              }}
            >
              <div
                className="arcade-skew rounded px-2.5 py-1 font-mono text-xs font-black tracking-wider shadow-md"
                style={{
                  backgroundColor: theme.accentHex,
                  color: '#04131d',
                }}
              >
                <span className="arcade-unskew inline-block">M{mission.code}</span>
              </div>

              <div className="min-w-[175px]">
                <div className="font-mono text-xs font-black tracking-wide text-white">
                  {mission.title}
                </div>
                <div className="mt-0.5 flex items-center gap-1.5 font-mono text-[10px] text-slate-300">
                  <span className="truncate font-semibold text-[var(--accent-primary)]">
                    {hud.currentBranchLabel}
                  </span>
                  <span>•</span>
                  <span>Obj. {mission.targetTimeSec}s</span>
                  <span>•</span>
                  <span className="font-black text-white">{hud.progressPct}%</span>
                </div>
              </div>

              <div className="hidden h-2 w-16 overflow-hidden rounded-full bg-white/15 sm:block">
                <div
                  className="h-full rounded-full transition-all duration-100"
                  style={{
                    width: `${hud.progressPct}%`,
                    backgroundColor: '#38bdf8',
                  }}
                />
              </div>
            </div>

            {/* Top-Left Lightbulb Cue Card (never blocks road center) */}
            {situation ? (
              <DecisionIndicator situation={situation} />
            ) : feedback ? (
              <StrategyFeedback feedback={feedback} />
            ) : (
              <div
                className="hud-chamfer pointer-events-none flex w-full max-w-sm items-center gap-2.5 border px-3 py-1.5 shadow-lg backdrop-blur-md"
                style={{
                  backgroundColor: 'rgba(7, 16, 32, 0.78)',
                  borderColor: 'rgba(56, 189, 248, 0.35)',
                }}
              >
                <span className="text-sm drop-shadow-[0_0_6px_rgba(250,204,21,0.75)]">💡</span>
                <div className="min-w-0 font-mono">
                  <div className="text-[10px] font-black text-white">
                    Mission : {mission.conceptTag}
                  </div>
                  <div className="truncate text-[10px] text-slate-300">
                    {mission.subtitle.split('—')[1]?.trim() ?? mission.objectiveText}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Top-Center Pill 1: Chrono & Penalty */}
          <div
            className="hud-chamfer flex items-center gap-3 border px-4 py-2 font-mono text-xs font-black shadow-2xl backdrop-blur-md"
            style={{
              backgroundColor: 'rgba(7, 16, 32, 0.86)',
              borderColor: hud.penaltyFlash ? '#fb7185' : 'rgba(56, 189, 248, 0.5)',
            }}
          >
            <span
              className="flex items-center gap-1.5"
              style={{
                color: hud.elapsedSec > hud.targetTimeSec ? '#fb7185' : '#facc15',
              }}
            >
              <span>🪙</span>
              <span className="text-sm italic">{hud.elapsedSec.toFixed(1)}s</span>
              <span className="text-[10px] font-semibold text-slate-400">
                / {hud.targetTimeSec}s
              </span>
            </span>

            {hud.penaltySec > 0 && (
              <>
                <span className="text-white/15">|</span>
                <span className="flex items-center gap-1 text-rose-400">
                  <span>🚗</span>
                  <span>+{hud.penaltySec.toFixed(1)}s</span>
                </span>
              </>
            )}
          </div>

          {/* Top-Center Pill 2: Position & Score */}
          <div
            className="hud-chamfer hidden items-center gap-3 border px-4 py-2 font-mono text-xs font-black shadow-2xl backdrop-blur-md md:flex"
            style={{
              backgroundColor: 'rgba(7, 16, 32, 0.86)',
              borderColor: 'rgba(56, 189, 248, 0.5)',
            }}
          >
            <span className="text-slate-300">
              POS <strong className="text-sm text-white">{hud.rankPosition}/{hud.totalRivals}</strong>
            </span>
            <span className="text-white/20">|</span>
            <span className="text-slate-300">
              SCORE <strong className="text-sm text-[var(--accent-primary)]">{liveScore}</strong>
            </span>
          </div>

          {/* Top-Right: Pause Button */}
          <button
            type="button"
            onClick={onOpenPause}
            aria-label="Mettre le jeu en pause"
            className="hud-chamfer pointer-events-auto cursor-pointer border px-4 py-2 font-mono text-xs font-black tracking-wider text-white shadow-2xl backdrop-blur-md transition hover:brightness-125"
            style={{
              backgroundColor: 'rgba(7, 16, 32, 0.88)',
              borderColor: 'rgba(56, 189, 248, 0.55)',
            }}
          >
            ⏸ PAUSE
          </button>
        </div>

        {/* Transient Crash Alert Banner */}
        {hud.bannerText && (
          <div className="mt-2 flex justify-center">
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
          </div>
        )}
      </header>

      {/* ── BOTTOM-LEFT CIRCULAR SPEEDOMETER GAUGE ───────────────────────── */}
      <div className="pointer-events-none fixed bottom-4 left-4 z-20 flex flex-col items-center">
        <div
          className="relative flex h-[112px] w-[112px] items-center justify-center rounded-full border shadow-2xl backdrop-blur-md"
          style={{
            background:
              'radial-gradient(circle at center, rgba(12, 32, 68, 0.92) 0%, rgba(5, 12, 26, 0.94) 100%)',
            borderColor: hud.braking ? 'rgba(251, 113, 133, 0.75)' : 'rgba(56, 189, 248, 0.55)',
            boxShadow: hud.braking
              ? '0 0 24px rgba(251, 113, 133, 0.4)'
              : '0 0 24px rgba(56, 189, 248, 0.35)',
          }}
        >
          <svg width="112" height="112" viewBox="0 0 112 112" className="absolute inset-0">
            {/* Background track arc */}
            <circle
              cx={cx}
              cy={cy}
              r={r}
              fill="none"
              stroke="rgba(148, 163, 184, 0.2)"
              strokeWidth="9"
              strokeDasharray={`${totalArc} 400`}
              strokeLinecap="round"
              transform={`rotate(150 ${cx} ${cy})`}
            />
            {/* Electric blue primary speed arc */}
            <circle
              cx={cx}
              cy={cy}
              r={r}
              fill="none"
              stroke="#0ea5e9"
              strokeWidth="9"
              strokeDasharray={`${totalArc * blueRatio} 400`}
              strokeLinecap="round"
              transform={`rotate(150 ${cx} ${cy})`}
            />
            {/* Redline high-speed arc */}
            {redRatio > 0 && (
              <circle
                cx={cx}
                cy={cy}
                r={r}
                fill="none"
                stroke="#ef4444"
                strokeWidth="9"
                strokeDasharray={`${totalArc * redRatio} 400`}
                strokeLinecap="round"
                transform={`rotate(${150 + 240 * 0.72} ${cx} ${cy})`}
              />
            )}
          </svg>

          <div className="relative text-center font-mono">
            <div className="text-2xl font-black italic leading-none text-white">
              {hud.speedKmh}
            </div>
            <div className="mt-0.5 text-[9px] font-bold tracking-widest text-slate-300">
              KM/H
            </div>
          </div>
        </div>

        {/* Bottom-left NITRO / FREIN bar matching reference */}
        <div
          className="mt-1.5 flex w-[112px] items-center gap-1.5 rounded-full border px-2.5 py-1 backdrop-blur-md"
          style={{
            backgroundColor: 'rgba(7, 16, 32, 0.86)',
            borderColor: 'rgba(56, 189, 248, 0.45)',
          }}
        >
          <span className="text-[10px] text-cyan-300">⚡</span>
          <span className="font-mono text-[8px] font-black tracking-wider text-slate-200">
            {hud.braking ? 'FREIN' : 'TURBO'}
          </span>
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/15">
            <div
              className="h-full rounded-full transition-all duration-100"
              style={{
                width: `${Math.round(speedRatio * 100)}%`,
                backgroundColor: hud.braking ? '#fb7185' : '#38bdf8',
              }}
            />
          </div>
        </div>
      </div>

      {/* ── BOTTOM-RIGHT LIVE GPS MINI-MAP ──────────────────────────────── */}
      <MiniMap
        playerX={hud.playerX}
        playerY={hud.playerY}
        roadLength={hud.roadLength}
        routeCount={hud.routeCount}
        rivals={hud.rivalsMapDots}
      />
    </>
  );
}
