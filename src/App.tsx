import { useCallback, useEffect, useRef, useState } from 'react';
import { soundEngine } from './audio/SoundEngine';
import { AssessmentModal } from './components/AssessmentModal';
import { DiscoveryModal } from './components/DiscoveryModal';
import { MissionSelect } from './components/MissionSelect';
import { PauseModal } from './components/PauseModal';
import { TitleScreen } from './components/TitleScreen';
import { TopHud } from './components/TopHud';
import { PixelRenderer } from './engine/PixelRenderer';
import type { CarColorKey } from './engine/PixelSprites';
import { GameSimulation, type InputState } from './game/GameSimulation';
import { loadSavedLivery, saveLivery } from './game/missionThemes';
import { MISSIONS } from './game/missions';
import { getConceptForMission } from './learning/LearningAnalyzer';
import { LearningEngine } from './learning/LearningEngine';
import type {
  LearningFeedbackMessage,
  LearningProgressState,
  MissionAnalysisReport,
  StrategicSituation,
} from './learning/types';
import { loadSave, persistSave } from './storage/saveSystem';
import type {
  LiveHudSnapshot,
  MissionId,
  RaceSummary,
  SaveDataV2,
  ScreenMode,
} from './types/game';

const INITIAL_HUD: LiveHudSnapshot = {
  elapsedSec: 0,
  targetTimeSec: MISSIONS[1].targetTimeSec,
  penaltySec: 0,
  penaltyFlash: false,
  speedKmh: 0,
  progressPct: 0,
  rankPosition: 1,
  totalRivals: 6,
  braking: false,
  currentBranchLabel: MISSIONS[1].routeLabels[0] ?? 'Route A',
  bannerText: null,
  playerX: -11,
  playerY: 30,
  roadLength: MISSIONS[1].roadLength,
  routeCount: MISSIONS[1].branches,
  rivalsMapDots: [],
};

export function App() {
  const [save, setSave] = useState<SaveDataV2>(() => {
    const loaded = loadSave();
    soundEngine.setVolume(loaded.volume);
    soundEngine.setMuted(loaded.muted);
    return loaded;
  });

  const [screen, setScreen] = useState<ScreenMode>('title');
  const [missionId, setMissionId] = useState<MissionId>(save.unlockedMission);
  const [isPaused, setIsPaused] = useState(false);
  const [discoverySummary, setDiscoverySummary] = useState<RaceSummary | null>(null);
  const [hud, setHud] = useState<LiveHudSnapshot>(INITIAL_HUD);
  const learningEngineRef = useRef<LearningEngine | null>(null);
  if (!learningEngineRef.current) {
    learningEngineRef.current = new LearningEngine();
  }
  const [learningProgress, setLearningProgress] = useState<LearningProgressState>(() =>
    learningEngineRef.current!.getProgress()
  );
  const [selectedLivery, setSelectedLivery] = useState<CarColorKey>(() => loadSavedLivery());
  const [educationalMode, setEducationalMode] = useState(true);
  const [activeSituation, setActiveSituation] = useState<StrategicSituation | null>(null);
  const [activeFeedback, setActiveFeedback] = useState<LearningFeedbackMessage | null>(null);
  const [missionReport, setMissionReport] = useState<MissionAnalysisReport | null>(null);
  const feedbackTimerRef = useRef<number | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<PixelRenderer | null>(null);
  const simRef = useRef<GameSimulation | null>(null);
  const inputRef = useRef<InputState>({ left: false, right: false, down: false });

  const screenRef = useRef(screen);
  screenRef.current = screen;
  const pausedRef = useRef(isPaused);
  pausedRef.current = isPaused;
  const discoveryRef = useRef(discoverySummary);
  discoveryRef.current = discoverySummary;

  const updateSave = useCallback((updater: (prev: SaveDataV2) => SaveDataV2) => {
    setSave((prev) => {
      const next = updater(prev);
      persistSave(next);
      return next;
    });
  }, []);

  const recordRaceCompletion = useCallback(
    (summary: RaceSummary) => {
      updateSave((prev) => {
        const cur = prev.missions[summary.missionId];
        const updatedMissions = {
          ...prev.missions,
          [summary.missionId]: {
            completed: true,
            stars: Math.max(cur.stars, summary.stars) as 0 | 1 | 2 | 3,
            bestCost:
              cur.bestCost === null
                ? Math.round(-summary.playerUtility)
                : Math.min(cur.bestCost, Math.round(-summary.playerUtility)),
            attempts: cur.attempts + 1,
            mistakes: cur.mistakes + summary.collisions,
            masteryMetric: Math.max(cur.masteryMetric, summary.masteryMetric),
          },
        };
        const totalScore = Object.values(updatedMissions).reduce(
          (acc, item) => acc + item.stars * 100 + item.masteryMetric,
          0
        );
        const nextUnlock = Math.min(4, Math.max(prev.unlockedMission, summary.missionId + 1)) as MissionId;
        return {
          ...prev,
          unlockedMission: nextUnlock,
          missions: updatedMissions,
          totalScore,
        };
      });
      setDiscoverySummary(summary);
      if (learningEngineRef.current) {
        const { report, progress } = learningEngineRef.current.finalizeRace(
          summary.missionId,
          summary
        );
        setMissionReport(report);
        setLearningProgress(progress);
      }
      setActiveSituation(null);
    },
    [updateSave]
  );

  const startMissionRace = useCallback(
    (id: MissionId) => {
      soundEngine.playClick();
      setMissionId(id);
      setIsPaused(false);
      setDiscoverySummary(null);
      setMissionReport(null);
      setActiveSituation(null);
      setActiveFeedback(null);
      if (feedbackTimerRef.current !== null) {
        window.clearTimeout(feedbackTimerRef.current);
        feedbackTimerRef.current = null;
      }
      learningEngineRef.current?.startMissionRun(id);
      inputRef.current = { left: false, right: false, down: false };

      const w = rendererRef.current?.bufW ?? 480;
      const h = rendererRef.current?.bufH ?? 270;
      const cfg = MISSIONS[id];
      const sim = new GameSimulation(id, w, h, {
        playerColorKey: selectedLivery,
        onApproachingSplit: (splitIdx, currentBranchIdx) => {
          const engine = learningEngineRef.current;
          if (!engine) return;
          setActiveSituation(engine.buildApproachingSituation(id, splitIdx, currentBranchIdx));
        },
        onLeaveApproach: () => {
          setActiveSituation(null);
        },
        onSplitResolved: (event) => {
          const engine = learningEngineRef.current;
          if (!engine) return;
          const msg = engine.handleSplitDecision(
            id,
            {
              splitIdx: event.splitIdx,
              playerChoice: event.playerChoice,
              opponentChoice: event.opponentChoice,
              playerLabel: cfg.routeLabels[event.playerChoice] ?? `Route ${event.playerChoice + 1}`,
              opponentLabel: cfg.aiLabels[event.opponentChoice] ?? `Route ${event.opponentChoice + 1}`,
              rivalsOnSameBranch: event.rivalsOnSameBranch,
              totalRivals: event.totalRivals,
            },
            {
              costPlayer: event.costPlayer,
              costAi: event.costAi,
              repeatedSame: event.repeatedSame,
              totalCityCost: event.totalCityCost,
            }
          );
          setActiveFeedback(msg);
          if (feedbackTimerRef.current !== null) {
            window.clearTimeout(feedbackTimerRef.current);
          }
          feedbackTimerRef.current = window.setTimeout(() => {
            setActiveFeedback(null);
            feedbackTimerRef.current = null;
          }, 3200);
        },
        onRaceFinish: (summary) => {
          recordRaceCompletion(summary);
        },
      });
      simRef.current = sim;
      setHud(sim.getHudSnapshot());
      setScreen('playing');
      soundEngine.startEngine();
    },
    [recordRaceCompletion, selectedLivery]
  );

  const handleChangeLivery = useCallback((livery: CarColorKey) => {
    soundEngine.playClick();
    saveLivery(livery);
    setSelectedLivery(livery);
  }, []);

  const handleToggleMute = useCallback(() => {
    soundEngine.playClick();
    updateSave((prev) => {
      const nextMuted = !prev.muted;
      soundEngine.setMuted(nextMuted);
      return { ...prev, muted: nextMuted };
    });
  }, [updateSave]);

  const handleChangeVolume = useCallback(
    (vol: number) => {
      soundEngine.setVolume(vol);
      updateSave((prev) => ({
        ...prev,
        volume: vol,
        muted: vol <= 0.001 ? true : false,
      }));
      if (vol > 0.001) soundEngine.setMuted(false);
    },
    [updateSave]
  );

  const handlePauseToggle = useCallback(() => {
    if (screenRef.current !== 'playing' || discoveryRef.current) return;
    soundEngine.playClick();
    setIsPaused((prev) => {
      const next = !prev;
      if (next) {
        soundEngine.stopEngine();
        inputRef.current = { left: false, right: false, down: false };
      } else {
        soundEngine.startEngine();
      }
      return next;
    });
  }, []);

  const handleExitRace = useCallback(() => {
    soundEngine.stopEngine();
    soundEngine.playClick();
    setIsPaused(false);
    setDiscoverySummary(null);
    setActiveSituation(null);
    setActiveFeedback(null);
    if (feedbackTimerRef.current !== null) {
      window.clearTimeout(feedbackTimerRef.current);
      feedbackTimerRef.current = null;
    }
    simRef.current = null;
    setScreen('missions');
  }, []);

  // Keyboard bindings: strictly ArrowLeft, ArrowRight, ArrowDown (tight brakes), Escape (pause)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (screenRef.current === 'playing' && !discoveryRef.current) {
          e.preventDefault();
          handlePauseToggle();
        }
        return;
      }

      if (screenRef.current !== 'playing' || pausedRef.current || discoveryRef.current) return;

      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        inputRef.current.left = true;
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        inputRef.current.right = true;
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        inputRef.current.down = true;
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') {
        inputRef.current.left = false;
      } else if (e.key === 'ArrowRight') {
        inputRef.current.right = false;
      } else if (e.key === 'ArrowDown') {
        inputRef.current.down = false;
      }
    };

    const onBlur = () => {
      inputRef.current = { left: false, right: false, down: false };
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [handlePauseToggle]);

  // Unified 60fps Pixel Canvas Animation Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (!rendererRef.current) rendererRef.current = new PixelRenderer(480, 270);
    const renderer = rendererRef.current;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    let rafId = 0;
    let lastTime = performance.now();
    let hudSyncAccum = 0;

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      if (screenRef.current === 'playing' && simRef.current) {
        const sim = simRef.current;
        if (!pausedRef.current) {
          sim.step(dt, inputRef.current, renderer.bufW, renderer.bufH);
        }
        renderer.renderSimulation(canvas, sim);

        hudSyncAccum += dt;
        if (hudSyncAccum >= 0.08) {
          hudSyncAccum = 0;
          setHud(sim.getHudSnapshot());
        }
      } else {
        renderer.renderTitleBackdrop(canvas, now / 1000);
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      soundEngine.stopEngine();
    };
  }, []);

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[var(--bg-void)]">
      {/* Native HD HTML5 Canvas 3D Arcade Highway Renderer */}
      <canvas ref={canvasRef} className="block h-full w-full" />

      {screen === 'title' && (
        <TitleScreen
          save={save}
          educationalMode={educationalMode}
          onToggleEducationalMode={() => {
            soundEngine.playClick();
            setEducationalMode((prev) => !prev);
          }}
          onPlay={() => startMissionRace(save.unlockedMission)}
          onOpenMissions={() => {
            soundEngine.playClick();
            setScreen('missions');
          }}
          onToggleMute={handleToggleMute}
          onChangeVolume={handleChangeVolume}
        />
      )}

      {screen === 'missions' && (
        <MissionSelect
          save={save}
          learningProgress={learningProgress}
          selectedLivery={selectedLivery}
          onChangeLivery={handleChangeLivery}
          onChangeVolume={handleChangeVolume}
          onToggleMute={handleToggleMute}
          onSelectMission={startMissionRace}
          onOpenAssessment={() => {
            soundEngine.playClick();
            setScreen('assessment');
          }}
          onBack={() => {
            soundEngine.playClick();
            setScreen('title');
          }}
        />
      )}

      {screen === 'assessment' && (
        <AssessmentModal
          save={save}
          learningProgress={learningProgress}
          onBackToMissions={() => {
            soundEngine.playClick();
            setScreen('missions');
          }}
          onPlayMission={startMissionRace}
        />
      )}

      {screen === 'playing' && (
        <>
          <TopHud
            mission={MISSIONS[missionId]}
            hud={hud}
            situation={educationalMode ? activeSituation : null}
            feedback={educationalMode ? activeFeedback : null}
            onOpenPause={handlePauseToggle}
          />

          {isPaused && (
            <PauseModal
              mission={MISSIONS[missionId]}
              volume={save.volume}
              muted={save.muted}
              onChangeVolume={handleChangeVolume}
              onToggleMute={handleToggleMute}
              onResume={handlePauseToggle}
              onExit={handleExitRace}
            />
          )}

          {discoverySummary && (
            <DiscoveryModal
              mission={MISSIONS[missionId]}
              summary={discoverySummary}
              report={missionReport}
              onDeviationTested={() => {
                if (learningEngineRef.current) {
                  setLearningProgress(learningEngineRef.current.recordDeviationVerified('pure_nash'));
                }
              }}
              onConceptTested={() => {
                if (learningEngineRef.current) {
                  setLearningProgress(
                    learningEngineRef.current.recordDeviationVerified(getConceptForMission(missionId))
                  );
                }
              }}
              onReplay={() => startMissionRace(missionId)}
              onNext={() => {
                setDiscoverySummary(null);
                setMissionReport(null);
                if (missionId < 4) {
                  startMissionRace((missionId + 1) as MissionId);
                } else {
                  soundEngine.stopEngine();
                  setScreen('assessment');
                }
              }}
            />
          )}
        </>
      )}
    </main>
  );
}

export default App;
