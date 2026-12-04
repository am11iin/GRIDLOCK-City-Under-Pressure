import { useState } from 'react';
import type { SaveDataV2 } from '../types/game';

interface TitleScreenProps {
  save: SaveDataV2;
  educationalMode: boolean;
  onToggleEducationalMode: () => void;
  onPlay: () => void;
  onOpenMissions: () => void;
  onToggleMute: () => void;
  onChangeVolume: (vol: number) => void;
}

export function TitleScreen({
  save,
  educationalMode,
  onToggleEducationalMode,
  onPlay,
  onOpenMissions,
  onToggleMute,
  onChangeVolume,
}: TitleScreenProps) {
  const [modal, setModal] = useState<'none' | 'tutorial' | 'settings' | 'quit'>('none');
  const completedCount = Object.values(save.missions).filter((m) => m.completed).length;

  return (
    <div className="fixed inset-0 z-10 flex flex-col justify-between overflow-y-auto bg-[#060d1b]">
      {/* Stylized 3D City Intersection Backdrop */}
      <img
        src="/art/title-bg.jpg"
        alt="GRIDLOCK Ville Sous Pression"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover object-right opacity-90"
      />
      {/* Left-weighted cinematic gradient vignette so menu text is ultra-crisp */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'linear-gradient(90deg, rgba(6,13,27,0.96) 0%, rgba(6,13,27,0.86) 38%, rgba(6,13,27,0.32) 72%, rgba(6,13,27,0.5) 100%)',
        }}
      />

      {/* Subtle Matrix & Graph Watermark Decorations on Right (like reference) */}
      <div className="pointer-events-none absolute top-20 right-14 hidden select-none opacity-20 lg:flex items-center gap-6 font-mono text-xs text-slate-200">
        <div className="rounded-lg border border-white/25 bg-black/25 p-2.5">
          <div className="grid grid-cols-3 gap-2 text-center">
            <span />
            <span className="font-bold">A</span>
            <span className="font-bold">B</span>
            <span className="font-bold">A</span>
            <span>(-14,-14)</span>
            <span>(-7,-10)</span>
            <span className="font-bold">B</span>
            <span>(-10,-7)</span>
            <span>(-12,-12)</span>
          </div>
        </div>
        <svg width="100" height="76" viewBox="0 0 100 76">
          <line x1="12" y1="64" x2="92" y2="64" stroke="white" strokeWidth="1.5" />
          <line x1="12" y1="64" x2="12" y2="8" stroke="white" strokeWidth="1.5" />
          <line x1="18" y1="20" x2="82" y2="54" stroke="white" strokeWidth="1" strokeDasharray="3 3" />
          <line x1="20" y1="56" x2="80" y2="18" stroke="white" strokeWidth="1" strokeDasharray="3 3" />
          <circle cx="50" cy="37" r="4.5" fill="#ef4444" />
        </svg>
      </div>

      {/* ── TOP BAR ─────────────────────────────────────────────────────── */}
      <div className="relative z-10 flex w-full items-center justify-between px-6 pt-5 sm:px-10">
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/25 bg-white/10 font-mono text-sm font-black text-white">
            G
          </div>
          <div className="leading-tight">
            <div className="font-mono text-xs font-black tracking-[0.18em] text-white">
              GRIDLOCK
            </div>
            <div className="text-[11px] text-slate-400">
              Stratégie • Théorie des Jeux • Décisions
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onToggleMute}
            className="cursor-pointer rounded-full border border-white/20 bg-black/45 px-3.5 py-1.5 font-mono text-xs font-bold text-slate-200 backdrop-blur-md transition hover:bg-white/10"
          >
            {save.muted ? '🔇 Muet' : '🔊 Son'}
          </button>
          <button
            type="button"
            onClick={onToggleEducationalMode}
            className="cursor-pointer rounded-full border px-4 py-1.5 font-mono text-xs font-bold backdrop-blur-md transition hover:brightness-115"
            style={{
              borderColor: educationalMode ? 'rgba(56, 189, 248, 0.55)' : 'rgba(255,255,255,0.2)',
              backgroundColor: educationalMode ? 'rgba(14, 34, 62, 0.75)' : 'rgba(0,0,0,0.45)',
              color: educationalMode ? '#e0f2fe' : '#94a3b8',
            }}
          >
            🎓 Mode Éducatif {educationalMode ? 'ON' : 'OFF'}
          </button>
        </div>
      </div>

      {/* ── LEFT-ALIGNED HERO & MENU ────────────────────────────────────── */}
      <div className="relative z-10 my-auto max-w-xl px-6 sm:px-12">
        {/* GRIDLOCK Title with Traffic Light "I" */}
        <div className="select-none">
          <div className="flex items-center font-sans text-5xl font-black italic tracking-tight text-white sm:text-6xl">
            <span>GR</span>
            <span className="mx-1.5 inline-flex flex-col items-center justify-center gap-1 rounded-md border border-slate-500/70 bg-slate-900 px-1.5 py-1.5 shadow-lg">
              <span className="h-2 w-2 rounded-full bg-red-500 shadow-[0_0_6px_#ef4444]" />
              <span className="h-2 w-2 rounded-full bg-amber-400 shadow-[0_0_6px_#facc15]" />
              <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_6px_#4ade80]" />
            </span>
            <span>DLOCK</span>
          </div>

          <div className="mt-1 flex items-center gap-3">
            <div className="hidden h-2.5 w-20 flex-col justify-between sm:flex">
              <span className="h-0.5 w-full bg-gradient-to-r from-transparent to-red-500/80" />
              <span className="h-0.5 w-4/5 self-end bg-gradient-to-r from-transparent to-white/60" />
              <span className="h-0.5 w-full bg-gradient-to-r from-transparent to-red-500/80" />
            </div>
            <span className="font-sans text-lg font-black italic tracking-[0.22em] text-red-500 uppercase sm:text-xl">
              SOUS PRESSION
            </span>
          </div>
        </div>

        {/* Tagline Quote with Gold Accent Bar */}
        <div className="mt-3 border-l-[3px] border-amber-400 pl-3.5 text-xs leading-relaxed text-slate-200 sm:mt-4 sm:text-sm">
          <div>Chaque décision a une conséquence.</div>
          <div>Chaque manœuvre crée de la pression.</div>
          <div className="font-bold text-amber-400">
            Saurez-vous trouver l&apos;équilibre de Nash ?
          </div>
        </div>

        {/* Vertical Arcade Menu */}
        <nav className="mt-6 flex w-full max-w-[290px] flex-col gap-2.5">
          <button
            type="button"
            onClick={onPlay}
            className="flex cursor-pointer items-center justify-between rounded-xl border border-red-400/70 px-4 py-3 font-sans text-sm font-bold text-white shadow-[0_0_24px_rgba(239,68,68,0.45)] transition hover:scale-[1.02] hover:brightness-110"
            style={{
              background: 'linear-gradient(90deg, #b91c1c 0%, #ef4444 100%)',
            }}
          >
            <span className="flex items-center gap-3">
              <span>▶</span>
              <span>{completedCount > 0 ? `Continuer (M0${save.unlockedMission})` : 'Jouer'}</span>
            </span>
            <span className="opacity-80">›</span>
          </button>

          <button
            type="button"
            onClick={() => setModal('tutorial')}
            className="flex cursor-pointer items-center justify-between rounded-xl border border-white/15 bg-slate-900/70 px-4 py-2.5 font-sans text-sm font-semibold text-slate-200 backdrop-blur-md transition hover:border-cyan-400/50 hover:bg-slate-800/80"
          >
            <span className="flex items-center gap-3">
              <span>🎓</span>
              <span>Tutoriel</span>
            </span>
            <span className="text-slate-400">›</span>
          </button>

          <button
            type="button"
            onClick={onOpenMissions}
            className="flex cursor-pointer items-center justify-between rounded-xl border border-white/15 bg-slate-900/70 px-4 py-2.5 font-sans text-sm font-semibold text-slate-200 backdrop-blur-md transition hover:border-cyan-400/50 hover:bg-slate-800/80"
          >
            <span className="flex items-center gap-3">
              <span>📊</span>
              <span>Missions ({completedCount}/4)</span>
            </span>
            <span className="text-slate-400">›</span>
          </button>

          <button
            type="button"
            onClick={() => setModal('settings')}
            className="flex cursor-pointer items-center justify-between rounded-xl border border-white/15 bg-slate-900/70 px-4 py-2.5 font-sans text-sm font-semibold text-slate-200 backdrop-blur-md transition hover:border-cyan-400/50 hover:bg-slate-800/80"
          >
            <span className="flex items-center gap-3">
              <span>⚙</span>
              <span>Paramètres</span>
            </span>
            <span className="text-slate-400">›</span>
          </button>

          <button
            type="button"
            onClick={() => setModal('quit')}
            className="flex cursor-pointer items-center justify-between rounded-xl border border-white/15 bg-slate-900/70 px-4 py-2.5 font-sans text-sm font-semibold text-slate-300 backdrop-blur-md transition hover:border-rose-400/50 hover:bg-slate-800/80"
          >
            <span className="flex items-center gap-3">
              <span>🚪</span>
              <span>Quitter</span>
            </span>
            <span className="text-slate-400">›</span>
          </button>
        </nav>
      </div>

      {/* ── BOTTOM FOOTER TAG ───────────────────────────────────────────── */}
      <div className="relative z-10 flex w-full items-center justify-end px-6 pb-4 sm:px-10">
        <div className="flex items-center gap-2 rounded-full border border-white/10 bg-black/50 px-4 py-1.5 font-mono text-[11px] font-bold tracking-[0.18em] text-slate-300 backdrop-blur-md">
          <span className="text-amber-400">💡</span>
          <span>STRATÉGIE • LOGIQUE • ÉQUILIBRE</span>
        </div>
      </div>

      {/* ── CLEAN SUB-MODALS (TUTORIAL / SETTINGS / QUIT) ───────────────── */}
      {modal !== 'none' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-cyan-400/40 bg-[#081324] p-6 shadow-2xl">
            {modal === 'tutorial' && (
              <>
                <h3 className="font-mono text-lg font-black text-white">🎓 COMMENT JOUER</h3>
                <div className="mt-3 space-y-2.5 text-xs leading-relaxed text-slate-300">
                  <p>
                    <strong className="text-cyan-300">1. Conduisez :</strong> La voiture accélère seule. Utilisez{' '}
                    <strong className="text-white">◀ ▶</strong> pour changer de voie et{' '}
                    <strong className="text-white">▼</strong> pour freiner.
                  </p>
                  <p>
                    <strong className="text-amber-300">2. Anticipez le trafic :</strong> À chaque bifurcation, choisissez votre route en fonction des autres pilotes IA.
                  </p>
                  <p>
                    <strong className="text-emerald-300">3. Apprenez en roulant :</strong> À l&apos;arrivée, découvrez si votre choix était un équilibre stratégique optimal.
                  </p>
                </div>
              </>
            )}

            {modal === 'settings' && (
              <>
                <h3 className="font-mono text-lg font-black text-white">⚙ PARAMÈTRES</h3>
                <div className="mt-4 space-y-3">
                  <div className="flex items-center justify-between font-mono text-xs">
                    <span className="text-slate-300">Volume Audio</span>
                    <span className="font-bold text-amber-300">
                      {save.muted ? 'MUET' : `${Math.round(save.volume * 100)}%`}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={Math.round(save.volume * 100)}
                    onChange={(e) => onChangeVolume(Number(e.target.value) / 100)}
                    className="w-full cursor-pointer accent-cyan-400"
                  />
                  <button
                    type="button"
                    onClick={onToggleMute}
                    className="w-full cursor-pointer rounded-xl border border-white/15 bg-white/5 py-2 font-mono text-xs font-bold text-white hover:bg-white/10"
                  >
                    {save.muted ? '🔇 Activer le son' : '🔊 Couper le son'}
                  </button>
                </div>
              </>
            )}

            {modal === 'quit' && (
              <>
                <h3 className="font-mono text-lg font-black text-white">🚪 QUITTER LA PARTIE</h3>
                <p className="mt-2 text-xs text-slate-300">
                  Votre progression est enregistrée automatiquement. Vous pouvez fermer l&apos;onglet ou reprendre la course quand vous voulez !
                </p>
              </>
            )}

            <button
              type="button"
              onClick={() => setModal('none')}
              className="mt-5 w-full cursor-pointer rounded-xl bg-cyan-400 py-2.5 font-mono text-xs font-black text-slate-950 transition hover:brightness-110"
            >
              FERMER
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
