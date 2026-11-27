import { useCallback, useEffect, useRef, useState } from 'react';
import { soundEngine } from './audio/SoundEngine';
import { DebriefModal } from './components/DebriefModal';
import { MissionSelect } from './components/MissionSelect';
import { RadioPrompt } from './components/RadioPrompt';
import { TitleScreen } from './components/TitleScreen';
import { TopHud } from './components/TopHud';
import { PixelRenderer } from './engine/PixelRenderer';
import { GameSimulation, type InputState } from './game/GameSimulation';
import { MISSIONS } from './game/missions';
import { SEASON_ORDER } from './game/seasons';
import { loadSave, persistSave, resetSave } from './storage/saveSystem';
import type { LiveHudSnapshot, MissionId, RoundSummary, SaveDataV2, ScreenMode, SeasonId } from './types/game';

export function App() {
  const [save, setSave] = useState<SaveDataV2>(() => {
    const loaded = loadSave();
    soundEngine.setMuted(loaded.muted);
    return loaded;
  });

  const [screen, setScreen] = useState<ScreenMode>('title');
  const [missionId, setMissionId] = useState<MissionId>(save.unlockedMission);
  const [roundNumber, setRoundNumber] = useState<number>(1);
  const [shortcutOpen, setShortcutOpen] = useState<boolean>(false);
  const [tollAmount, setTollAmount] = useState<number>(0);
  const [showRadioPrompt, setShowRadioPrompt] = useState<boolean>(false);
  const [roundSummary, setRoundSummary] = useState<RoundSummary | null>(null);
  const [hud, setHud] = useState<LiveHudSnapshot>({
    elapsedSec: 0,
    speedKmh: 0,
    progressPct: 0,
    playerBranch: 'main',
    congestionLevel: 0,
    leftCars: 0,
    rightCars: 0,
    centerCars: 0,
    activeCrossroads: null,
    bannerMessage: null,
    tollPaid: 0,
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<PixelRenderer | null>(null);
  const simRef = useRef<GameSimulation | null>(null);
  const inputRef = useRef<InputState>({
    up: false,
    down: false,
    left: false,
    right: false,
    horn: false,
  });
  const screenRef = useRef<ScreenMode>(screen);
  const seasonRef = useRef<SeasonId>(save.season);

  screenRef.current = screen;
  seasonRef.current = save.season;

  // Apply Seasonal Design Token attribute on root <html>
  useEffect(() => {
    document.documentElement.setAttribute('data-season', save.season);
  }, [save.season]);

  // Helper to update save state and persist v2 localStorage
  const updateSave = useCallback((updater: (prev: SaveDataV2) => SaveDataV2) => {
    setSave((prev) => {
      const next = updater(prev);
      persistSave(next);
      return next;
    });
  }, []);

  const launchRound = useCallback(
    (
      mId: MissionId,
      rNum: number,
      opts: { shortcut: boolean; toll: number; openRadio: boolean; predictionCorrect: boolean | null }
    ) => {
      const renderer = rendererRef.current;
      const bufW = renderer?.bufW ?? 480;
      const bufH = renderer?.bufH ?? 270;
      const sim = new GameSimulation(mId, rNum, {
        shortcutOpen: opts.shortcut,
        tollAmount: opts.toll,
        predictionCorrect: opts.predictionCorrect,
        viewportW: bufW,
        viewportH: bufH,
      });
      sim.paused = opts.openRadio;
      simRef.current = sim;
      setMissionId(mId);
      setRoundNumber(rNum);
      setShortcutOpen(opts.shortcut);
      setTollAmount(opts.toll);
      setRoundSummary(null);
      setShowRadioPrompt(opts.openRadio);
      setHud(sim.getHudSnapshot());
      setScreen('playing');
      if (!opts.openRadio) {
        soundEngine.startEngine();
      }
    },
    []
  );

  const startMission = useCallback(
    (mId: MissionId) => {
      soundEngine.playClick();

      // Mission 1 & 2 start straight on the road Day 1 (learn by driving first!);
      // Mission 3 opens Toll switch first; Mission 4 opens Transfer setup first.
      const openRadio = mId === 3 || mId === 4;
      launchRound(mId, 1, {
        shortcut: false,
        toll: 0,
        openRadio,
        predictionCorrect: null,
      });
    },
    [launchRound]
  );

  // Main Canvas Resize + 60 FPS ImageData Render Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const renderer = new PixelRenderer(480, 270);
    rendererRef.current = renderer;

    const handleResize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    handleResize();
    window.addEventListener('resize', handleResize);

    let rafId = 0;
    let lastTs = performance.now();
    let hudSyncAccum = 0;

    const frame = (ts: number) => {
      const dt = Math.min((ts - lastTs) / 1000, 0.05);
      lastTs = ts;

      if (screenRef.current === 'playing' && simRef.current) {
        const sim = simRef.current;
        const wasFinished = sim.finished;
        sim.step(dt, inputRef.current, renderer.bufW, renderer.bufH);
        renderer.renderSimulation(canvas, sim, seasonRef.current);

        hudSyncAccum += dt;
        if (hudSyncAccum >= 0.06 || sim.finished !== wasFinished) {
          hudSyncAccum = 0;
          setHud(sim.getHudSnapshot());
        }

        if (!wasFinished && sim.finished) {
          const summary = sim.buildRoundSummary();
          setRoundSummary(summary);
          // Save progress in v2 localStorage when finishing meaningful milestone
          const missionDone =
            (summary.missionId === 1 && summary.roundNumber >= 2) ||
            (summary.missionId === 2 && summary.roundNumber >= 3) ||
            summary.missionId >= 3;

          updateSave((prev) => {
            const curProg = prev.missions[summary.missionId];
            const bestStars = Math.max(curProg.stars, summary.stars) as 0 | 1 | 2 | 3;
            const bestTime =
              curProg.bestTimeSec === null
                ? summary.playerTimeSec
                : Math.min(curProg.bestTimeSec, summary.playerTimeSec);
            const nextUnlock = missionDone
              ? (Math.min(4, Math.max(prev.unlockedMission, summary.missionId + 1)) as MissionId)
              : prev.unlockedMission;
            return {
              ...prev,
              unlockedMission: nextUnlock,
              totalScore: prev.totalScore + (missionDone ? summary.stars * 100 : 50),
              missions: {
                ...prev.missions,
                [summary.missionId]: {
                  completed: curProg.completed || missionDone,
                  bestTimeSec: bestTime,
                  stars: bestStars,
                  predictionCorrect: summary.predictionCorrect ?? curProg.predictionCorrect,
                  optimalFound: curProg.optimalFound || summary.isOptimal,
                },
              },
            };
          });
        }
      } else {
        renderer.renderTitleBackdrop(canvas, ts / 1000, seasonRef.current, MISSIONS[1]);
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      soundEngine.stopEngine();
    };
  }, [updateSave]);

  // Global Keyboard Input Listener: Q, Z, S, D OR Arrow Keys + Space
  useEffect(() => {
    const mapKey = (e: KeyboardEvent, down: boolean) => {
      const k = e.key.toLowerCase();
      if (
        k === 'arrowup' ||
        k === 'arrowdown' ||
        k === 'arrowleft' ||
        k === 'arrowright' ||
        k === ' '
      ) {
        if (screenRef.current === 'playing') {
          e.preventDefault();
        }
      }
      if (k === 'z' || k === 'arrowup') inputRef.current.up = down;
      if (k === 's' || k === 'arrowdown') inputRef.current.down = down;
      if (k === 'q' || k === 'arrowleft') inputRef.current.left = down;
      if (k === 'd' || k === 'arrowright') inputRef.current.right = down;
      if (k === ' ') inputRef.current.horn = down;
    };

    const onKeyDown = (e: KeyboardEvent) => mapKey(e, true);
    const onKeyUp = (e: KeyboardEvent) => mapKey(e, false);
    const onBlur = () => {
      inputRef.current = { up: false, down: false, left: false, right: false, horn: false };
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  const handleCycleSeason = () => {
    soundEngine.playClick();
    updateSave((prev) => {
      const idx = SEASON_ORDER.indexOf(prev.season);
      const next = SEASON_ORDER[(idx + 1) % SEASON_ORDER.length]!;
      return { ...prev, season: next };
    });
  };

  const handleSelectSeason = (season: SeasonId) => {
    soundEngine.playClick();
    updateSave((prev) => ({ ...prev, season }));
  };

  const handleToggleMute = () => {
    updateSave((prev) => {
      const nextMuted = !prev.muted;
      soundEngine.setMuted(nextMuted);
      if (!nextMuted) soundEngine.playClick();
      return { ...prev, muted: nextMuted };
    });
  };

  const handleResetSave = () => {
    const fresh = resetSave();
    soundEngine.setMuted(fresh.muted);
    soundEngine.playClick();
    setSave(fresh);
    setMissionId(1);
  };

  const handleStartDriveFromRadio = (predictionCorrect: boolean | null) => {
    if (predictionCorrect !== null) {
      soundEngine.playPrediction(predictionCorrect);
    } else {
      soundEngine.playClick();
    }
    launchRound(missionId, roundNumber, {
      shortcut: shortcutOpen,
      toll: tollAmount,
      openRadio: false,
      predictionCorrect,
    });
  };

  const handleAdvanceAfterDebrief = () => {
    soundEngine.playClick();
    if (missionId === 1 && roundNumber === 1) {
      launchRound(1, 2, { shortcut: false, toll: 0, openRadio: true, predictionCorrect: null });
      return;
    }
    if (missionId === 2 && roundNumber === 1) {
      launchRound(2, 2, { shortcut: true, toll: 0, openRadio: true, predictionCorrect: null });
      return;
    }
    if (missionId === 2 && roundNumber === 2) {
      launchRound(2, 3, { shortcut: false, toll: 0, openRadio: true, predictionCorrect: null });
      return;
    }
    if (missionId < 4) {
      startMission((missionId + 1) as MissionId);
      return;
    }
    soundEngine.stopEngine();
    setRoundSummary(null);
    setScreen('missions');
  };

  const handleReplayRound = () => {
    soundEngine.playClick();
    const openRadio = missionId >= 3 || (missionId === 2 && roundNumber >= 3);
    launchRound(missionId, roundNumber, {
      shortcut: shortcutOpen,
      toll: tollAmount,
      openRadio,
      predictionCorrect: roundSummary?.predictionCorrect ?? null,
    });
  };

  const handleExitToMissions = () => {
    soundEngine.stopEngine();
    soundEngine.playClick();
    setRoundSummary(null);
    setShowRadioPrompt(false);
    setScreen('missions');
  };

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[var(--bg-void)]">
      {/* Native HTML5 Canvas powered by direct Uint32Array ImageData buffer */}
      <canvas ref={canvasRef} className="pixel-canvas block h-full w-full" />

      {screen === 'title' && (
        <TitleScreen
          save={save}
          onPlay={() => startMission(save.unlockedMission)}
          onOpenMissions={() => {
            soundEngine.playClick();
            setScreen('missions');
          }}
          onSelectSeason={handleSelectSeason}
          onToggleMute={handleToggleMute}
          onResetSave={handleResetSave}
        />
      )}

      {screen === 'missions' && (
        <MissionSelect
          save={save}
          onSelectMission={startMission}
          onBack={() => {
            soundEngine.playClick();
            setScreen('title');
          }}
        />
      )}

      {screen === 'playing' && (
        <>
          <TopHud
            mission={MISSIONS[missionId]}
            roundNumber={roundNumber}
            hud={hud}
            season={save.season}
            muted={save.muted}
            onCycleSeason={handleCycleSeason}
            onToggleMute={handleToggleMute}
            onRestart={handleReplayRound}
            onExit={handleExitToMissions}
          />

          {showRadioPrompt && (
            <RadioPrompt
              mission={MISSIONS[missionId]}
              roundNumber={roundNumber}
              shortcutOpen={shortcutOpen}
              tollAmount={tollAmount}
              onChangeShortcut={(open) => {
                soundEngine.playClick();
                setShortcutOpen(open);
              }}
              onChangeToll={(amt) => {
                soundEngine.playClick();
                setTollAmount(amt);
              }}
              onStartDrive={handleStartDriveFromRadio}
            />
          )}

          {roundSummary && (
            <DebriefModal
              mission={MISSIONS[missionId]}
              summary={roundSummary}
              onReplayRound={handleReplayRound}
              onAdvanceDayOrFinish={handleAdvanceAfterDebrief}
              onMissionSelect={handleExitToMissions}
            />
          )}
        </>
      )}
    </main>
  );
}

export default App;
