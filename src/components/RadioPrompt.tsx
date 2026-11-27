import { useState } from 'react';
import { MISSION_PREDICTIONS, TOLL_OPTIONS } from '../game/missions';
import type { MissionConfig } from '../types/game';

interface RadioPromptProps {
  mission: MissionConfig;
  roundNumber: number;
  shortcutOpen: boolean;
  tollAmount: number;
  onChangeShortcut: (open: boolean) => void;
  onChangeToll: (amount: number) => void;
  onStartDrive: (predictionCorrect: boolean | null) => void;
}

export function RadioPrompt({
  mission,
  roundNumber,
  shortcutOpen,
  tollAmount,
  onChangeShortcut,
  onChangeToll,
  onStartDrive,
}: RadioPromptProps) {
  // Show prediction on key discovery rounds
  const shouldAskPrediction =
    (mission.id === 1 && roundNumber === 2) ||
    (mission.id === 2 && roundNumber === 2) ||
    (mission.id === 4 && roundNumber === 1);

  const prediction = shouldAskPrediction ? MISSION_PREDICTIONS[mission.id] : undefined;

  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [lockedPrediction, setLockedPrediction] = useState<boolean | null>(null);

  const canModifyBridge =
    (mission.id === 2 && roundNumber >= 3) || mission.id === 4;
  const canModifyToll = mission.hasTollGate;

  const handlePickOption = (idx: number) => {
    if (!prediction || selectedIdx !== null) return;
    setSelectedIdx(idx);
    setLockedPrediction(idx === prediction.correctIndex);
  };

  const readyToDrive = !prediction || selectedIdx !== null;

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs">
      <div
        className="w-full max-w-md rounded-2xl border p-6 shadow-2xl"
        style={{
          backgroundColor: 'var(--bg-panel)',
          borderColor: 'var(--border-glow)',
        }}
      >
        <div className="flex items-center justify-between">
          <span
            className="rounded-md px-2 py-0.5 font-mono text-xs font-bold tracking-wider"
            style={{
              backgroundColor: 'var(--accent-primary)',
              color: 'var(--btn-text)',
            }}
          >
            MISSION {mission.code} • DAY {roundNumber}
          </span>
          {!mission.isTransferChallenge && (
            <span className="text-xs font-semibold text-[var(--accent-secondary)]">
              {mission.conceptTag}
            </span>
          )}
        </div>

        <h2 className="mt-3 font-mono text-xl font-black tracking-wide text-[var(--text-main)]">
          {mission.title}
        </h2>
        <p className="mt-1 text-sm text-[var(--text-muted)]">{mission.introLine}</p>

        {/* Prediction Section */}
        {prediction && (
          <div className="mt-4 rounded-xl border border-white/10 bg-black/30 p-3.5">
            <div className="mb-2 font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--accent-warn)]">
              📻 City Radio Guess
            </div>
            <p className="mb-3 text-sm font-medium text-[var(--text-main)]">
              {prediction.prompt}
            </p>
            <div className="flex flex-col gap-2">
              {prediction.options.map((opt, i) => {
                const chosen = selectedIdx === i;
                const isRight = i === prediction.correctIndex;
                let borderCol = 'rgba(255,255,255,0.12)';
                let bgCol = 'rgba(255,255,255,0.03)';
                if (selectedIdx !== null) {
                  if (isRight) {
                    borderCol = 'var(--accent-ok)';
                    bgCol = 'rgba(74, 222, 128, 0.12)';
                  } else if (chosen) {
                    borderCol = 'var(--accent-danger)';
                    bgCol = 'rgba(251, 113, 133, 0.12)';
                  }
                }
                return (
                  <button
                    key={opt.label}
                    type="button"
                    disabled={selectedIdx !== null}
                    onClick={() => handlePickOption(i)}
                    className="cursor-pointer rounded-lg border px-3 py-2 text-left transition hover:bg-white/10 disabled:cursor-default"
                    style={{ borderColor: borderCol, backgroundColor: bgCol }}
                  >
                    <div className="text-sm font-semibold text-[var(--text-main)]">
                      {opt.label}
                    </div>
                    {opt.sublabel && (
                      <div className="text-xs text-[var(--text-muted)]">{opt.sublabel}</div>
                    )}
                  </button>
                );
              })}
            </div>
            {selectedIdx !== null && (
              <div
                className="mt-2.5 text-xs font-semibold"
                style={{
                  color: lockedPrediction ? 'var(--accent-ok)' : 'var(--accent-warn)',
                }}
              >
                {lockedPrediction ? prediction.feedbackCorrect : prediction.feedbackWrong}
              </div>
            )}
          </div>
        )}

        {/* Interactive City Controls (Bridge Toggle / Toll Selector) */}
        {(canModifyBridge || canModifyToll) && (
          <div className="mt-4 flex flex-col gap-3 rounded-xl border border-white/10 bg-black/30 p-3.5">
            {canModifyBridge && (
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-bold text-[var(--text-main)]">
                    Central Shortcut Bridge
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)]">
                    Connects Left Highway to Right Exit
                  </div>
                </div>
                <div className="flex overflow-hidden rounded-lg border border-white/15">
                  <button
                    type="button"
                    onClick={() => onChangeShortcut(true)}
                    className="cursor-pointer px-3 py-1.5 font-mono text-xs font-bold transition"
                    style={{
                      backgroundColor: shortcutOpen ? 'var(--accent-warn)' : 'transparent',
                      color: shortcutOpen ? 'var(--btn-text)' : 'var(--text-muted)',
                    }}
                  >
                    OPEN
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeShortcut(false)}
                    className="cursor-pointer px-3 py-1.5 font-mono text-xs font-bold transition"
                    style={{
                      backgroundColor: !shortcutOpen ? 'var(--accent-ok)' : 'transparent',
                      color: !shortcutOpen ? 'var(--btn-text)' : 'var(--text-muted)',
                    }}
                  >
                    CLOSED
                  </button>
                </div>
              </div>
            )}

            {canModifyToll && (
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-bold text-[var(--text-main)]">
                    Left Express Toll Gate
                  </span>
                  <span className="font-mono text-xs font-bold text-[var(--accent-warn)]">
                    ${tollAmount}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {TOLL_OPTIONS.map((t) => {
                    const active = tollAmount === t.amount;
                    return (
                      <button
                        key={t.amount}
                        type="button"
                        onClick={() => onChangeToll(t.amount)}
                        className="cursor-pointer rounded-lg border px-2 py-1.5 font-mono text-xs font-bold transition"
                        style={{
                          borderColor: active ? 'var(--accent-primary)' : 'rgba(255,255,255,0.12)',
                          backgroundColor: active ? 'var(--accent-primary)' : 'rgba(255,255,255,0.03)',
                          color: active ? 'var(--btn-text)' : 'var(--text-main)',
                        }}
                      >
                        {t.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        <button
          type="button"
          disabled={!readyToDrive}
          onClick={() => onStartDrive(lockedPrediction)}
          className="mt-5 w-full cursor-pointer rounded-xl py-3 font-mono text-sm font-black tracking-wider shadow-lg transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
          style={{
            backgroundColor: 'var(--accent-primary)',
            color: 'var(--btn-text)',
          }}
        >
          {readyToDrive ? '▶ HIT THE ROAD (Q Z S D / ARROWS)' : 'PICK A PREDICTION ABOVE'}
        </button>
      </div>
    </div>
  );
}
