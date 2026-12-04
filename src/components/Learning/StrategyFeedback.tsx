import type { LearningFeedbackMessage } from '../../learning/types';

interface StrategyFeedbackProps {
  feedback: LearningFeedbackMessage | null;
}

export function StrategyFeedback({ feedback }: StrategyFeedbackProps) {
  if (!feedback) return null;

  const borderCol =
    feedback.tone === 'equilibrium'
      ? 'rgba(74, 222, 128, 0.7)'
      : feedback.tone === 'warning'
        ? 'rgba(251, 146, 60, 0.75)'
        : 'rgba(56, 189, 248, 0.6)';

  const titleCol =
    feedback.tone === 'equilibrium'
      ? 'var(--accent-ok)'
      : feedback.tone === 'warning'
        ? 'var(--accent-secondary)'
        : 'var(--accent-primary)';

  return (
    <div
      className="hud-chamfer pointer-events-none flex w-full max-w-sm items-start gap-2.5 border px-3 py-2 shadow-xl backdrop-blur-md"
      style={{
        backgroundColor: 'rgba(8, 18, 36, 0.9)',
        borderColor: borderCol,
      }}
    >
      <span className="mt-0.5 text-base drop-shadow-[0_0_8px_rgba(250,204,21,0.75)]">💡</span>
      <div className="min-w-0 flex-1 font-mono">
        <div className="flex items-center justify-between gap-2 text-[10px]">
          <span className="truncate font-black" style={{ color: titleCol }}>
            {feedback.headline}
          </span>
          <span className="shrink-0 rounded bg-white/10 px-1.5 py-0.5 text-[9px] font-black text-white">
            {feedback.payoffBadge}
          </span>
        </div>
        <p className="mt-0.5 text-[10px] leading-snug text-slate-200">{feedback.detail}</p>
      </div>
    </div>
  );
}
