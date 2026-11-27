import { useState } from 'react';
import { SEASON_ORDER, SEASON_PALETTES } from '../game/seasons';
import type { SaveDataV2, SeasonId } from '../types/game';

interface TitleScreenProps {
  save: SaveDataV2;
  onPlay: () => void;
  onOpenMissions: () => void;
  onSelectSeason: (season: SeasonId) => void;
  onToggleMute: () => void;
  onResetSave: () => void;
}

export function TitleScreen({
  save,
  onPlay,
  onOpenMissions,
  onSelectSeason,
  onToggleMute,
  onResetSave,
}: TitleScreenProps) {
  const [confirmReset, setConfirmReset] = useState(false);

  const completedCount = Object.values(save.missions).filter((m) => m.completed).length;

  return (
    <div className="fixed inset-0 z-10 flex flex-col items-center justify-between p-6">
      {/* Top minimal utility strip */}
      <div className="flex w-full max-w-4xl items-center justify-between">
        <div
          className="flex items-center gap-1.5 rounded-xl border p-1 backdrop-blur-md"
          style={{
            backgroundColor: 'var(--bg-panel)',
            borderColor: 'var(--border-glow)',
          }}
        >
          {SEASON_ORDER.map((s) => {
            const pal = SEASON_PALETTES[s];
            const active = save.season === s;
            return (
              <button
                key={s}
                type="button"
                onClick={() => onSelectSeason(s)}
                className="cursor-pointer rounded-lg px-2.5 py-1 text-xs font-bold transition"
                style={{
                  backgroundColor: active ? 'var(--accent-primary)' : 'transparent',
                  color: active ? 'var(--btn-text)' : 'var(--text-muted)',
                }}
              >
                {pal.emoji} {pal.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleMute}
            className="cursor-pointer rounded-xl border px-3 py-1.5 text-xs font-bold backdrop-blur-md transition hover:bg-white/10"
            style={{
              backgroundColor: 'var(--bg-panel)',
              borderColor: 'var(--border-glow)',
              color: 'var(--text-main)',
            }}
          >
            {save.muted ? '🔇 Muted' : '🔊 Synth Audio'}
          </button>

          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="cursor-pointer rounded-xl border px-3 py-1.5 font-mono text-xs font-semibold backdrop-blur-md transition hover:bg-white/10"
              style={{
                backgroundColor: 'var(--bg-panel)',
                borderColor: 'rgba(255,255,255,0.16)',
                color: 'var(--text-muted)',
              }}
            >
              Reset Save (v2)
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                onResetSave();
                setConfirmReset(false);
              }}
              onMouseLeave={() => setConfirmReset(false)}
              className="cursor-pointer rounded-xl border px-3 py-1.5 font-mono text-xs font-bold transition"
              style={{
                backgroundColor: 'rgba(251, 113, 133, 0.25)',
                borderColor: 'var(--accent-danger)',
                color: 'var(--accent-danger)',
              }}
            >
              Confirm Wipe?
            </button>
          )}
        </div>
      </div>

      {/* Center Hero Title */}
      <div
        className="flex max-w-lg flex-col items-center rounded-3xl border px-8 py-9 text-center shadow-2xl backdrop-blur-md"
        style={{
          backgroundColor: 'var(--bg-panel)',
          borderColor: 'var(--border-glow)',
        }}
      >
        <div className="mb-2 rounded-full border border-white/15 bg-white/5 px-3 py-0.5 font-mono text-[10px] font-bold tracking-[0.22em] uppercase text-[var(--accent-secondary)]">
          Indie 2D Traffic & Strategy Game
        </div>

        <h1
          className="animate-bob font-mono text-5xl font-black tracking-[0.14em] sm:text-6xl"
          style={{
            color: 'var(--accent-primary)',
            textShadow: '0 0 24px var(--border-glow)',
          }}
        >
          GRIDLOCK
        </h1>
        <p className="mt-1 font-mono text-xs font-bold tracking-[0.35em] uppercase text-[var(--accent-secondary)]">
          City Under Pressure
        </p>

        <p className="mt-4 max-w-sm text-sm leading-relaxed text-[var(--text-muted)]">
          Steer your car through busy city streets, dodge crossroads standoffs, and discover why everyone chasing the &ldquo;fastest&rdquo; road slows the whole city down.
        </p>

        <div className="mt-6 flex w-full flex-col gap-2.5 sm:flex-row">
          <button
            type="button"
            onClick={onPlay}
            className="flex-1 cursor-pointer rounded-xl py-3.5 font-mono text-sm font-black tracking-wider shadow-lg transition hover:scale-[1.02] hover:brightness-110"
            style={{
              backgroundColor: 'var(--accent-primary)',
              color: 'var(--btn-text)',
            }}
          >
            {completedCount > 0 ? `▶ CONTINUE (M0${save.unlockedMission})` : '▶ PLAY NOW'}
          </button>
          <button
            type="button"
            onClick={onOpenMissions}
            className="cursor-pointer rounded-xl border px-5 py-3.5 font-mono text-sm font-bold tracking-wider transition hover:bg-white/10"
            style={{
              borderColor: 'var(--accent-secondary)',
              color: 'var(--accent-secondary)',
            }}
          >
            MISSIONS ({completedCount}/4)
          </button>
        </div>
      </div>

      {/* Bottom minimal controls hint */}
      <div
        className="flex flex-wrap items-center justify-center gap-4 rounded-full border px-5 py-2 text-xs font-semibold backdrop-blur-md"
        style={{
          backgroundColor: 'var(--bg-panel)',
          borderColor: 'rgba(255,255,255,0.12)',
          color: 'var(--text-muted)',
        }}
      >
        <span>
          Drive: <strong className="font-mono text-[var(--text-main)]">Q Z S D</strong> or{' '}
          <strong className="font-mono text-[var(--text-main)]">Arrow Keys</strong>
        </span>
        <span className="text-white/25">•</span>
        <span>
          Horn: <strong className="font-mono text-[var(--text-main)]">Space</strong>
        </span>
      </div>
    </div>
  );
}
