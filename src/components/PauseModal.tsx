import { useState } from 'react';
import type { MissionConfig } from '../types/game';

interface PauseModalProps {
  mission: MissionConfig;
  volume: number;
  muted: boolean;
  onChangeVolume: (vol: number) => void;
  onToggleMute: () => void;
  onResume: () => void;
  onExit: () => void;
}

export function PauseModal({
  mission,
  volume,
  muted,
  onChangeVolume,
  onToggleMute,
  onResume,
  onExit,
}: PauseModalProps) {
  const [tab, setTab] = useState<'menu' | 'options'>('menu');

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div
        className="w-full max-w-sm rounded-2xl border p-6 shadow-2xl"
        style={{
          backgroundColor: 'var(--bg-panel-solid)',
          borderColor: 'var(--border-glow)',
        }}
      >
        <div className="text-center">
          <div className="font-mono text-[10px] font-bold tracking-[0.25em] uppercase text-[var(--accent-secondary)]">
            Mission {mission.code} — {mission.title}
          </div>
          <h2 className="mt-1 font-mono text-2xl font-black tracking-wider text-[var(--text-main)]">
            {tab === 'menu' ? 'PAUSED' : 'OPTIONS'}
          </h2>
        </div>

        {tab === 'menu' ? (
          <div className="mt-6 flex flex-col gap-3">
            <button
              type="button"
              onClick={onResume}
              className="w-full cursor-pointer rounded-xl py-3 font-mono text-sm font-black tracking-wider shadow-lg transition hover:brightness-110"
              style={{
                backgroundColor: 'var(--accent-primary)',
                color: 'var(--btn-text)',
              }}
            >
              ▶ RESUME
            </button>

            <button
              type="button"
              onClick={() => setTab('options')}
              className="w-full cursor-pointer rounded-xl border py-3 font-mono text-sm font-bold tracking-wider transition hover:bg-white/10"
              style={{
                borderColor: 'var(--border-glow)',
                color: 'var(--text-main)',
              }}
            >
              ⚙ OPTIONS
            </button>

            <button
              type="button"
              onClick={onExit}
              className="w-full cursor-pointer rounded-xl border border-rose-500/40 bg-rose-500/10 py-3 font-mono text-sm font-bold tracking-wider text-rose-300 transition hover:bg-rose-500/20"
            >
              ✕ EXIT
            </button>
          </div>
        ) : (
          <div className="mt-6 space-y-4">
            {/* Media Control inside Options */}
            <div className="rounded-xl border border-white/10 bg-black/30 p-4">
              <div className="mb-3 font-mono text-[10px] font-bold tracking-widest uppercase text-[var(--accent-primary)]">
                🔊 Media Controls
              </div>

              <div className="flex items-center justify-between text-xs font-bold text-[var(--text-main)]">
                <span>Master Volume</span>
                <span className="font-mono text-[var(--accent-warn)]">
                  {muted ? 'MUTED' : `${Math.round(volume * 100)}%`}
                </span>
              </div>

              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={Math.round(volume * 100)}
                onChange={(e) => onChangeVolume(Number(e.target.value) / 100)}
                aria-label="Master Volume"
                className="mt-2 w-full cursor-pointer accent-[var(--accent-primary)]"
              />

              <button
                type="button"
                onClick={onToggleMute}
                className="mt-4 w-full cursor-pointer rounded-lg border py-2 font-mono text-xs font-bold transition hover:bg-white/10"
                style={{
                  borderColor: muted ? 'var(--accent-danger)' : 'var(--accent-ok)',
                  color: muted ? 'var(--accent-danger)' : 'var(--accent-ok)',
                  backgroundColor: muted ? 'rgba(244,63,94,0.12)' : 'rgba(74,222,128,0.12)',
                }}
              >
                {muted ? '🔇 AUDIO MUTED — CLICK TO UNMUTE' : '🔊 AUDIO ENABLED — CLICK TO MUTE'}
              </button>
            </div>

            <button
              type="button"
              onClick={() => setTab('menu')}
              className="w-full cursor-pointer rounded-xl border py-2.5 font-mono text-xs font-bold tracking-wider transition hover:bg-white/10"
              style={{
                borderColor: 'var(--border-glow)',
                color: 'var(--text-main)',
              }}
            >
              ← BACK
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
