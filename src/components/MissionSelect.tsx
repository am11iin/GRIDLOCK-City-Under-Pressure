import { useState } from 'react';
import type { CarColorKey } from '../engine/PixelSprites';
import { GARAGE_LIVERIES, MISSION_THEMES } from '../game/missionThemes';
import { MISSIONS } from '../game/missions';
import { getConceptForMission } from '../learning/LearningAnalyzer';
import type { LearningProgressState } from '../learning/types';
import type { MissionId, SaveDataV2 } from '../types/game';
import { LearningProgress } from './Learning/LearningProgress';

interface MissionSelectProps {
  save: SaveDataV2;
  learningProgress?: LearningProgressState;
  selectedLivery: CarColorKey;
  onChangeLivery: (livery: CarColorKey) => void;
  onChangeVolume: (vol: number) => void;
  onToggleMute: () => void;
  onSelectMission: (id: MissionId) => void;
  onOpenAssessment: () => void;
  onBack: () => void;
}

type HubSection = 'missions' | 'garage' | 'progress' | 'settings';

const MISSION_IDS: MissionId[] = [1, 2, 3, 4];

export function MissionSelect({
  save,
  learningProgress,
  selectedLivery,
  onChangeLivery,
  onChangeVolume,
  onToggleMute,
  onSelectMission,
  onOpenAssessment,
  onBack,
}: MissionSelectProps) {
  const [section, setSection] = useState<HubSection>('missions');
  const [selectedId, setSelectedId] = useState<MissionId>(save.unlockedMission);

  const completedCount = MISSION_IDS.filter((id) => save.missions[id].completed).length;
  const totalStars = MISSION_IDS.reduce((acc, id) => acc + save.missions[id].stars, 0);

  const activeMission = MISSIONS[selectedId];
  const activeTheme = MISSION_THEMES[selectedId];
  const activeProgress = save.missions[selectedId];
  const activeUnlocked = selectedId <= save.unlockedMission || activeProgress.completed;

  const navItems: Array<{ id: HubSection | 'home'; label: string; icon: string }> = [
    { id: 'home', label: 'Accueil', icon: '🏠' },
    { id: 'missions', label: 'Missions', icon: '🏁' },
    { id: 'garage', label: 'Garage', icon: '🏎' },
    { id: 'progress', label: 'Progression', icon: '📈' },
    { id: 'settings', label: 'Paramètres', icon: '⚙' },
  ];

  return (
    <div className="racing-grid-bg fixed inset-0 z-20 flex flex-col overflow-y-auto bg-[#040913]/85 backdrop-blur-sm">
      <div className="mx-auto grid w-full max-w-[1440px] flex-1 grid-cols-1 gap-4 p-4 lg:grid-cols-[228px_1fr_336px] lg:p-5">
        {/* ── LEFT SIDEBAR ───────────────────────────────────────────────── */}
        <aside
          className="flex flex-col justify-between rounded-2xl border p-4 shadow-2xl backdrop-blur-md"
          style={{
            backgroundColor: 'var(--bg-panel)',
            borderColor: 'var(--border-glow)',
          }}
        >
          <div>
            {/* Brand Logo */}
            <div className="border-b border-white/10 pb-4">
              <div className="inline-block rounded bg-cyan-400/15 px-2 py-0.5 font-mono text-[9px] font-black tracking-[0.25em] text-[var(--accent-primary)] uppercase">
                Grand Prix Urbain
              </div>
              <h1
                className="mt-1 font-mono text-2xl font-black tracking-[0.14em]"
                style={{
                  color: 'var(--accent-primary)',
                  textShadow: '0 0 18px rgba(34, 211, 238, 0.35)',
                }}
              >
                GRIDLOCK
              </h1>
              <div className="font-mono text-[9px] font-bold tracking-[0.28em] text-[var(--accent-secondary)] uppercase">
                Ville Sous Pression
              </div>
            </div>

            {/* Sidebar Navigation */}
            <nav className="mt-4 flex flex-row flex-wrap gap-1.5 lg:flex-col">
              {navItems.map((item) => {
                const isActive = item.id === section;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      if (item.id === 'home') {
                        onBack();
                      } else {
                        setSection(item.id);
                      }
                    }}
                    className="flex flex-1 cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left font-mono text-xs font-bold transition lg:flex-none"
                    style={{
                      borderColor: isActive ? 'var(--accent-primary)' : 'transparent',
                      backgroundColor: isActive
                        ? 'rgba(34, 211, 238, 0.14)'
                        : 'rgba(255, 255, 255, 0.03)',
                      color: isActive ? 'var(--text-main)' : 'var(--text-muted)',
                    }}
                  >
                    <span>{item.icon}</span>
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Career Summary Footer */}
          <div className="mt-4 hidden rounded-xl border border-white/10 bg-black/35 p-3 font-mono lg:block">
            <div className="text-[10px] font-bold uppercase text-[var(--text-muted)]">
              Carrière Pilote
            </div>
            <div className="mt-1 flex items-baseline justify-between">
              <span className="text-lg font-black text-[var(--accent-primary)]">
                {save.totalScore}
              </span>
              <span className="text-[10px] text-[var(--accent-warn)]">{totalStars}/12 ★</span>
            </div>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full transition-all"
                style={{
                  width: `${(completedCount / 4) * 100}%`,
                  backgroundColor: 'var(--accent-ok)',
                }}
              />
            </div>
            <button
              type="button"
              onClick={onOpenAssessment}
              className="mt-2.5 w-full cursor-pointer rounded-lg border border-amber-400/35 bg-amber-400/10 py-1.5 text-[10px] font-black text-amber-300 transition hover:bg-amber-400/20"
            >
              📊 BILAN FINAL
            </button>
          </div>
        </aside>

        {/* ── MAIN AREA ──────────────────────────────────────────────────── */}
        <section className="flex flex-col gap-4">
          {section === 'missions' && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-mono text-[10px] font-bold tracking-[0.25em] text-[var(--accent-secondary)] uppercase">
                    Circuit Urbain • 4 Épreuves Stratégiques
                  </div>
                  <h2 className="font-mono text-2xl font-black tracking-wide text-[var(--text-main)]">
                    SÉLECTION DE MISSION
                  </h2>
                </div>
                <div className="rounded-xl border border-white/10 bg-black/40 px-3 py-1.5 font-mono text-xs text-[var(--text-muted)]">
                  <strong className="text-[var(--accent-primary)]">{completedCount}/4</strong> terminées •{' '}
                  <strong className="text-[var(--accent-warn)]">{totalStars}/12 ★</strong>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                {MISSION_IDS.map((id) => {
                  const m = MISSIONS[id];
                  const theme = MISSION_THEMES[id];
                  const prog = save.missions[id];
                  const unlocked = id <= save.unlockedMission || prog.completed;
                  const isSelected = id === selectedId;

                  return (
                    <div
                      key={id}
                      role="button"
                      tabIndex={0}
                      onClick={() => setSelectedId(id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedId(id);
                        }
                      }}
                      className="group relative flex min-h-[258px] cursor-pointer flex-col justify-between overflow-hidden rounded-2xl border text-left shadow-2xl transition-all duration-200 hover:-translate-y-0.5"
                      style={{
                        borderColor: isSelected
                          ? theme.accentHex
                          : prog.completed
                            ? 'rgba(74, 222, 128, 0.45)'
                            : 'rgba(255, 255, 255, 0.12)',
                        boxShadow: isSelected
                          ? `0 0 28px ${theme.badgeBg}, inset 0 0 0 1px ${theme.accentHex}`
                          : undefined,
                        opacity: unlocked ? 1 : 0.62,
                      }}
                    >
                      {/* Mission Key-Art Background + Cinematic Gradient */}
                      <img
                        src={theme.artworkUrl}
                        alt={m.title}
                        className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                      <div
                        className="absolute inset-0"
                        style={{
                          background:
                            'linear-gradient(180deg, rgba(4,9,18,0.45) 0%, rgba(4,9,18,0.82) 55%, rgba(4,9,18,0.96) 100%)',
                        }}
                      />

                      {/* Card Top Row */}
                      <div className="relative z-10 flex items-center justify-between p-4 pb-0">
                        <div className="flex items-center gap-2">
                          <span
                            className="arcade-skew rounded px-2.5 py-0.5 font-mono text-[11px] font-black tracking-wider"
                            style={{
                              backgroundColor: theme.accentHex,
                              color: '#04131d',
                            }}
                          >
                            <span className="arcade-unskew inline-block">MISSION {m.code}</span>
                          </span>
                          <span
                            className="rounded border px-2 py-0.5 font-mono text-[10px] font-bold uppercase"
                            style={{
                              borderColor: theme.accentHex,
                              backgroundColor: 'rgba(5, 11, 20, 0.72)',
                              color: theme.accentHex,
                            }}
                          >
                            {m.conceptTag}
                          </span>
                        </div>

                        <div className="flex items-center gap-0.5 text-sm">
                          {[1, 2, 3].map((s) => (
                            <span
                              key={s}
                              style={{
                                color: s <= prog.stars ? 'var(--accent-warn)' : 'rgba(255,255,255,0.22)',
                              }}
                            >
                              ★
                            </span>
                          ))}
                        </div>
                      </div>

                      {/* Card Bottom Content */}
                      <div className="relative z-10 p-4 pt-6">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="font-mono text-lg font-black tracking-wide text-white">
                            {m.title}
                          </h3>
                          <span
                            className="rounded px-1.5 py-0.5 font-mono text-[9px] font-black uppercase"
                            style={{
                              backgroundColor: prog.completed
                                ? 'rgba(74, 222, 128, 0.2)'
                                : unlocked
                                  ? 'rgba(34, 211, 238, 0.18)'
                                  : 'rgba(255,255,255,0.1)',
                              color: prog.completed
                                ? 'var(--accent-ok)'
                                : unlocked
                                  ? 'var(--accent-primary)'
                                  : 'var(--text-muted)',
                            }}
                          >
                            {prog.completed ? 'TERMINÉE' : unlocked ? 'PRÊTE' : '🔒 VERROUILLÉE'}
                          </span>
                        </div>

                        <p className="mt-1 line-clamp-2 text-xs text-slate-300">
                          {m.subtitle}
                        </p>

                        {/* Difficulty + Progress Bar */}
                        <div className="mt-3 flex items-center justify-between gap-3">
                          <div className="flex items-center gap-1.5 font-mono text-[10px]">
                            <span className="text-slate-400">Difficulté :</span>
                            <span className="font-bold text-white">{theme.difficultyLabel}</span>
                            <div className="flex gap-0.5">
                              {[1, 2, 3, 4].map((lvl) => (
                                <span
                                  key={lvl}
                                  className="h-2 w-1.5 rounded-xs"
                                  style={{
                                    backgroundColor:
                                      lvl <= theme.difficultyLevel
                                        ? theme.accentHex
                                        : 'rgba(255,255,255,0.16)',
                                  }}
                                />
                              ))}
                            </div>
                          </div>

                          <span className="font-mono text-[10px] font-bold text-slate-300">
                            {prog.completed ? `${prog.masteryMetric}%` : `Obj. ${m.targetTimeSec}s`}
                          </span>
                        </div>

                        <div className="mt-2 flex items-center gap-2">
                          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
                            <div
                              className="h-full rounded-full transition-all"
                              style={{
                                width: `${prog.completed ? prog.masteryMetric : 0}%`,
                                backgroundColor: theme.accentHex,
                              }}
                            />
                          </div>

                          <button
                            type="button"
                            disabled={!unlocked}
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedId(id);
                              if (unlocked) onSelectMission(id);
                            }}
                            className="cursor-pointer rounded-lg px-3 py-1 font-mono text-[10px] font-black tracking-wider transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
                            style={{
                              backgroundColor: unlocked ? theme.accentHex : 'rgba(255,255,255,0.12)',
                              color: unlocked ? '#04131d' : '#94a3b8',
                            }}
                          >
                            {prog.completed ? 'REJOUER ▶' : unlocked ? 'JOUER ▶' : 'VERROUILLÉE'}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {section === 'garage' && (
            <div
              className="rounded-2xl border p-5 shadow-2xl backdrop-blur-md"
              style={{
                backgroundColor: 'var(--bg-panel)',
                borderColor: 'var(--border-glow)',
              }}
            >
              <div className="font-mono text-[10px] font-bold tracking-[0.25em] text-[var(--accent-secondary)] uppercase">
                Personnalisation Véhicule
              </div>
              <h2 className="mt-1 font-mono text-2xl font-black text-white">
                GARAGE GRIDLOCK
              </h2>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                Choisissez la livrée de votre voiture pour les 4 épreuves en perspective 3D.
              </p>

              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {GARAGE_LIVERIES.map((liv) => {
                  const selected = liv.id === selectedLivery;
                  return (
                    <button
                      key={liv.id}
                      type="button"
                      onClick={() => onChangeLivery(liv.id)}
                      className="cursor-pointer rounded-xl border p-4 text-left transition hover:brightness-110"
                      style={{
                        borderColor: selected ? liv.previewHex : 'rgba(255,255,255,0.12)',
                        backgroundColor: selected ? 'rgba(34, 211, 238, 0.1)' : 'rgba(0,0,0,0.35)',
                      }}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2.5">
                          <span
                            className="h-5 w-8 rounded border border-white/30 shadow-inner"
                            style={{ backgroundColor: liv.previewHex }}
                          />
                          <span className="font-mono text-sm font-black text-white">
                            {liv.name}
                          </span>
                        </div>
                        {selected && (
                          <span className="rounded bg-cyan-400/20 px-2 py-0.5 font-mono text-[10px] font-black text-cyan-200">
                            ÉQUIPÉE
                          </span>
                        )}
                      </div>
                      <p className="mt-2 text-xs text-[var(--text-muted)]">{liv.tagline}</p>
                      <div className="mt-3 flex gap-3 font-mono text-[10px] text-slate-300">
                        <span>Vitesse : <strong>{liv.topSpeedLabel}</strong></span>
                        <span>•</span>
                        <span>Tenue : <strong>{liv.handlingLabel}</strong></span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {section === 'progress' && (
            <div
              className="rounded-2xl border p-5 shadow-2xl backdrop-blur-md space-y-4"
              style={{
                backgroundColor: 'var(--bg-panel)',
                borderColor: 'var(--border-glow)',
              }}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="font-mono text-[10px] font-bold tracking-[0.25em] text-[var(--accent-secondary)] uppercase">
                    Maîtrise &amp; Résultats
                  </div>
                  <h2 className="mt-1 font-mono text-2xl font-black text-white">
                    PROGRESSION DU PILOTE
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={onOpenAssessment}
                  className="cursor-pointer rounded-xl px-4 py-2 font-mono text-xs font-black transition hover:brightness-110"
                  style={{
                    backgroundColor: 'var(--accent-warn)',
                    color: '#04131d',
                  }}
                >
                  OUVRIR LE BILAN FINAL →
                </button>
              </div>

              {learningProgress && <LearningProgress progress={learningProgress} />}

              <div className="grid gap-3 sm:grid-cols-2">
                {MISSION_IDS.map((id) => {
                  const m = MISSIONS[id];
                  const prog = save.missions[id];
                  const theme = MISSION_THEMES[id];
                  const entry = learningProgress?.concepts[getConceptForMission(id)];
                  return (
                    <div
                      key={id}
                      className="rounded-xl border border-white/10 bg-black/35 p-4 font-mono"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-black" style={{ color: theme.accentHex }}>
                          M{m.code} • {m.title}
                        </span>
                        <span className="text-[var(--accent-warn)]">{prog.stars}/3 ★</span>
                      </div>
                      <div className="mt-2 text-[11px] text-[var(--text-muted)]">
                        Concept : <strong className="text-white">{m.conceptTag}</strong>
                      </div>
                      <div className="mt-1 text-[11px] text-[var(--text-muted)]">
                        Courses : <strong className="text-white">{prog.attempts}</strong> • Maîtrise :{' '}
                        <strong className="text-white">{prog.masteryMetric}%</strong>
                        {entry?.comprehensionReady && (
                          <span className="ml-2 text-emerald-400">✓ Validé</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {section === 'settings' && (
            <div
              className="rounded-2xl border p-5 shadow-2xl backdrop-blur-md space-y-4"
              style={{
                backgroundColor: 'var(--bg-panel)',
                borderColor: 'var(--border-glow)',
              }}
            >
              <div>
                <div className="font-mono text-[10px] font-bold tracking-[0.25em] text-[var(--accent-secondary)] uppercase">
                  Audio &amp; Commandes
                </div>
                <h2 className="mt-1 font-mono text-2xl font-black text-white">
                  PARAMÈTRES
                </h2>
              </div>

              <div className="rounded-xl border border-white/10 bg-black/35 p-4 space-y-3">
                <div className="flex items-center justify-between font-mono text-xs font-bold">
                  <span>Volume du synthétiseur</span>
                  <span className="text-[var(--accent-warn)]">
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
                  aria-label="Volume du synthétiseur"
                  className="w-full cursor-pointer accent-[var(--accent-primary)]"
                />
                <button
                  type="button"
                  onClick={onToggleMute}
                  className="cursor-pointer rounded-lg border px-4 py-2 font-mono text-xs font-bold transition hover:bg-white/10"
                  style={{
                    borderColor: save.muted ? 'var(--accent-danger)' : 'var(--accent-ok)',
                    color: save.muted ? 'var(--accent-danger)' : 'var(--accent-ok)',
                    backgroundColor: save.muted ? 'rgba(244,63,94,0.12)' : 'rgba(74,222,128,0.12)',
                  }}
                >
                  {save.muted ? '🔇 Son coupé — Cliquer pour activer' : '🔊 Son activé — Cliquer pour couper'}
                </button>
              </div>

              <div className="rounded-xl border border-white/10 bg-black/35 p-4 font-mono text-xs text-[var(--text-muted)]">
                <div className="font-bold text-white mb-2">Commandes en course :</div>
                <div>• <strong className="text-[var(--accent-primary)]">← / →</strong> : Tourner / Changer de voie</div>
                <div>• <strong className="text-[var(--accent-primary)]">↓</strong> : Freinage serré (virages rapides)</div>
                <div>• <strong className="text-[var(--accent-primary)]">Échap</strong> : Menu Pause</div>
              </div>
            </div>
          )}
        </section>

        {/* ── RIGHT BRIEFING PANEL ───────────────────────────────────────── */}
        <aside
          className="flex flex-col justify-between overflow-hidden rounded-2xl border shadow-2xl backdrop-blur-md"
          style={{
            backgroundColor: 'var(--bg-panel)',
            borderColor: activeTheme.accentHex,
            boxShadow: `0 0 28px ${activeTheme.badgeBg}`,
          }}
        >
          <div>
            {/* Artwork Banner */}
            <div className="relative h-44 w-full overflow-hidden">
              <img
                src={activeTheme.artworkUrl}
                alt={activeMission.title}
                className="h-full w-full object-cover"
              />
              <div
                className="absolute inset-0"
                style={{
                  background:
                    'linear-gradient(180deg, rgba(5,11,20,0.2) 0%, rgba(8,18,32,0.96) 100%)',
                }}
              />
              <div className="absolute right-4 bottom-3 left-4 flex items-end justify-between gap-2">
                <div>
                  <span
                    className="rounded px-2 py-0.5 font-mono text-[10px] font-black"
                    style={{ backgroundColor: activeTheme.accentHex, color: '#04131d' }}
                  >
                    MISSION {activeMission.code}
                  </span>
                  <h3 className="mt-1 font-mono text-xl font-black text-white">
                    {activeMission.title}
                  </h3>
                </div>
                <span className="font-mono text-xs font-black text-[var(--accent-warn)]">
                  {activeProgress.stars}/3 ★
                </span>
              </div>
            </div>

            {/* Briefing Details */}
            <div className="space-y-3 p-4">
              <div className="flex items-center justify-between rounded-xl border border-white/10 bg-black/35 px-3 py-2 font-mono text-xs">
                <span className="text-[var(--text-muted)]">Concept :</span>
                <span className="font-black" style={{ color: activeTheme.accentHex }}>
                  {activeMission.conceptTag}
                </span>
              </div>

              <div className="rounded-xl border border-white/10 bg-black/30 p-3">
                <div className="font-mono text-[10px] font-bold tracking-wider uppercase text-[var(--accent-primary)]">
                  🎯 Objectif
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[var(--text-main)]">
                  {activeMission.objectiveText}
                </p>
                <div className="mt-2 font-mono text-[11px] font-bold text-[var(--accent-warn)]">
                  Chrono cible : ≤ {activeMission.targetTimeSec}s • {activeMission.branches} voies
                </div>
              </div>

              <div className="rounded-xl border border-white/10 bg-black/30 p-3">
                <div className="font-mono text-[10px] font-bold tracking-wider uppercase text-[var(--accent-secondary)]">
                  🏎 Adversaires &amp; Défi
                </div>
                <p className="mt-1 text-xs text-white font-semibold">
                  {activeTheme.opponentSummary}
                </p>
                <p className="mt-1 text-[11px] leading-relaxed text-[var(--text-muted)]">
                  {activeTheme.expectedChallenge}
                </p>
              </div>
            </div>
          </div>

          {/* Start Mission CTA */}
          <div className="border-t border-white/10 p-4">
            <button
              type="button"
              disabled={!activeUnlocked}
              onClick={() => onSelectMission(activeMission.id)}
              className="w-full cursor-pointer rounded-xl py-3.5 font-mono text-sm font-black tracking-wider shadow-lg transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45"
              style={{
                backgroundColor: activeUnlocked ? activeTheme.accentHex : 'rgba(255,255,255,0.12)',
                color: activeUnlocked ? '#04131d' : '#94a3b8',
              }}
            >
              {activeUnlocked
                ? activeProgress.completed
                  ? `▶ RELANCER MISSION ${activeMission.code}`
                  : `▶ LANCER MISSION ${activeMission.code}`
                : '🔒 TERMINEZ LA MISSION PRÉCÉDENTE'}
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
