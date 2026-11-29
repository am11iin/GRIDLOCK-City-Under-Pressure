import type { SaveDataV2 } from '../types/game';

interface TitleScreenProps {
  save: SaveDataV2;
  onPlay: () => void;
  onOpenMissions: () => void;
  onToggleMute: () => void;
}

export function TitleScreen({
  save,
  onPlay,
  onOpenMissions,
  onToggleMute,
}: TitleScreenProps) {
  const completedCount = Object.values(save.missions).filter((m) => m.completed).length;

  return (
    <div className="fixed inset-0 z-10 flex flex-col items-center justify-between p-6">
      {/* Top bar — Audio toggle only */}
      <div className="flex w-full max-w-4xl items-center justify-between">
        <div
          className="rounded-xl border px-3 py-1.5 font-mono text-xs font-bold backdrop-blur-md"
          style={{
            backgroundColor: 'var(--bg-panel)',
            borderColor: 'var(--border-glow)',
            color: 'var(--accent-primary)',
          }}
        >
          ☀ SUMMER GRAND PRIX
        </div>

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
          Indie 2D Traffic &amp; Strategy Racing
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
          Outdrive strategic AI rivals across Summer multi-split highways. Pick faster branches, weave traffic, and beat the city gridlock.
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

      {/* Bottom spacer for balanced vertical framing */}
      <div className="h-4" />
    </div>
  );
}
