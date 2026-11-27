import { SEASON_PALETTES } from '../game/seasons';
import type { LiveHudSnapshot, MissionConfig, SeasonId } from '../types/game';

interface TopHudProps {
  mission: MissionConfig;
  roundNumber: number;
  hud: LiveHudSnapshot;
  season: SeasonId;
  muted: boolean;
  onCycleSeason: () => void;
  onToggleMute: () => void;
  onRestart: () => void;
  onExit: () => void;
}

export function TopHud({
  mission,
  roundNumber,
  hud,
  season,
  muted,
  onCycleSeason,
  onToggleMute,
  onRestart,
  onExit,
}: TopHudProps) {
  const seasonInfo = SEASON_PALETTES[season];

  return (
    <>
      {/* Minimal Floating Top Bar (Zero Sidebars) */}
      <header className="pointer-events-none fixed top-0 left-0 right-0 z-20 flex items-center justify-between gap-3 px-4 py-3">
        {/* Left: Mission Tag + Trip Progress */}
        <div
          className="pointer-events-auto flex items-center gap-3 rounded-xl border px-3.5 py-2 backdrop-blur-md"
          style={{
            backgroundColor: 'var(--bg-panel)',
            borderColor: 'var(--border-glow)',
          }}
        >
          <span
            className="rounded-md px-2 py-0.5 font-mono text-xs font-bold tracking-wider"
            style={{
              backgroundColor: 'var(--accent-primary)',
              color: 'var(--btn-text)',
            }}
          >
            M{mission.code}
          </span>
          <div className="flex flex-col">
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-bold tracking-wide text-[var(--text-main)]">
                {mission.title}
              </span>
              <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold text-[var(--text-muted)]">
                Day {roundNumber}
              </span>
            </div>
            <div className="mt-1 flex items-center gap-2">
              <div className="h-1.5 w-28 overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full transition-all duration-150"
                  style={{
                    width: `${hud.progressPct}%`,
                    backgroundColor: 'var(--accent-primary)',
                  }}
                />
              </div>
              <span className="font-mono text-[10px] text-[var(--text-muted)]">
                {hud.progressPct}%
              </span>
            </div>
          </div>
        </div>

        {/* Center: Speed & Clock */}
        <div
          className="pointer-events-auto flex items-center gap-4 rounded-xl border px-4 py-2 backdrop-blur-md"
          style={{
            backgroundColor: 'var(--bg-panel)',
            borderColor: 'var(--border-glow)',
          }}
        >
          <div className="text-center">
            <div className="text-[10px] font-semibold uppercase tracking-widest text-[var(--text-muted)]">
              Time
            </div>
            <div
              className="font-mono text-base font-bold leading-tight"
              style={{ color: 'var(--accent-warn)' }}
            >
              {hud.elapsedSec.toFixed(1)}s
            </div>
          </div>
          <div className="h-6 w-px bg-white/15" />
          <div className="text-center">
            <div className="text-[10px] font-semibold uppercase tracking-widest text-[var(--text-muted)]">
              Speed
            </div>
            <div
              className="font-mono text-base font-bold leading-tight"
              style={{
                color:
                  hud.congestionLevel > 0.65
                    ? 'var(--accent-danger)'
                    : 'var(--accent-ok)',
              }}
            >
              {hud.speedKmh} <span className="text-[10px] font-normal">km/h</span>
            </div>
          </div>
          {hud.tollPaid > 0 && (
            <>
              <div className="h-6 w-px bg-white/15" />
              <div className="text-center">
                <div className="text-[10px] font-semibold uppercase tracking-widest text-[var(--text-muted)]">
                  Toll
                </div>
                <div className="font-mono text-sm font-bold text-[var(--accent-warn)]">
                  ${hud.tollPaid}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Right: Season, Audio, Reset, Menu */}
        <div
          className="pointer-events-auto flex items-center gap-1.5 rounded-xl border p-1.5 backdrop-blur-md"
          style={{
            backgroundColor: 'var(--bg-panel)',
            borderColor: 'var(--border-glow)',
          }}
        >
          <button
            type="button"
            onClick={onCycleSeason}
            title="Switch Season Theme"
            className="cursor-pointer rounded-lg px-2.5 py-1.5 text-xs font-semibold text-[var(--text-main)] transition hover:bg-white/10"
          >
            {seasonInfo.emoji} {seasonInfo.label}
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            title={muted ? 'Unmute Audio' : 'Mute Audio'}
            className="cursor-pointer rounded-lg px-2.5 py-1.5 text-xs font-semibold text-[var(--text-main)] transition hover:bg-white/10"
          >
            {muted ? '🔇' : '🔊'}
          </button>
          <button
            type="button"
            onClick={onRestart}
            title="Restart Run"
            className="cursor-pointer rounded-lg px-2.5 py-1.5 text-xs font-semibold text-[var(--text-main)] transition hover:bg-white/10"
          >
            ↺
          </button>
          <button
            type="button"
            onClick={onExit}
            className="cursor-pointer rounded-lg bg-white/10 px-2.5 py-1.5 text-xs font-bold tracking-wide text-[var(--text-main)] transition hover:bg-white/20"
          >
            MENU
          </button>
        </div>
      </header>

      {/* Dynamic Event / Radio Banner */}
      {hud.bannerMessage && !hud.activeCrossroads && (
        <div className="pointer-events-none fixed top-20 left-1/2 z-20 -translate-x-1/2">
          <div
            className="rounded-full border px-4 py-1.5 text-center text-xs font-semibold tracking-wide shadow-lg backdrop-blur-md"
            style={{
              backgroundColor: 'var(--bg-panel)',
              borderColor: 'var(--border-glow)',
              color: 'var(--text-main)',
            }}
          >
            {hud.bannerMessage}
          </div>
        </div>
      )}

      {/* Crossroads Standoff Alert (Jeu du Carrefour) */}
      {hud.activeCrossroads && !hud.activeCrossroads.resolved && (
        <div className="pointer-events-none fixed top-24 left-1/2 z-30 -translate-x-1/2 animate-bounce">
          <div
            className="rounded-xl border-2 px-5 py-2.5 text-center shadow-2xl backdrop-blur-md"
            style={{
              backgroundColor: 'rgba(15, 10, 20, 0.92)',
              borderColor: 'var(--accent-danger)',
            }}
          >
            <div className="font-mono text-xs font-black tracking-widest text-[var(--accent-danger)]">
              ⚠️ UNLIT CROSSROADS! ({hud.activeCrossroads.distancePx}m)
            </div>
            <div className="mt-1 flex items-center justify-center gap-3 text-xs font-bold text-white">
              <span className="rounded bg-emerald-500/25 px-2 py-0.5 text-emerald-300">
                Z / ↑ PASS
              </span>
              <span className="text-white/40">OR</span>
              <span className="rounded bg-amber-500/25 px-2 py-0.5 text-amber-300">
                S / ↓ YIELD
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Compact Bottom Controls Strip */}
      <div className="pointer-events-none fixed bottom-3 left-1/2 z-20 -translate-x-1/2">
        <div
          className="flex items-center gap-3 rounded-full border px-4 py-1.5 text-[11px] font-semibold tracking-wide backdrop-blur-md"
          style={{
            backgroundColor: 'var(--bg-panel)',
            borderColor: 'rgba(255,255,255,0.12)',
            color: 'var(--text-muted)',
          }}
        >
          <span>
            <kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[var(--text-main)]">Z</kbd>{' '}
            <kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[var(--text-main)]">↑</kbd> Gas
          </span>
          <span>
            <kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[var(--text-main)]">S</kbd>{' '}
            <kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[var(--text-main)]">↓</kbd> Brake
          </span>
          <span>
            <kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[var(--text-main)]">Q</kbd>{' '}
            <kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[var(--text-main)]">D</kbd> /{' '}
            <kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[var(--text-main)]">←</kbd>{' '}
            <kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[var(--text-main)]">→</kbd> Steer
          </span>
          <span>
            <kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[var(--text-main)]">Space</kbd> Horn
          </span>
        </div>
      </div>
    </>
  );
}
