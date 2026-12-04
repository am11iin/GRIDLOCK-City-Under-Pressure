import type { LearningFeedbackMessage } from '../../learning/types';

interface StrategyFeedbackProps {
  feedback: LearningFeedbackMessage | null;
}

export function StrategyFeedback({ feedback }: StrategyFeedbackProps) {
  if (!feedback) return null;

  const palette =
    feedback.tone === 'equilibrium'
      ? {
          border: 'var(--accent-ok)',
          badgeBg: 'rgba(74, 222, 128, 0.18)',
          titleColor: 'var(--accent-ok)',
        }
      : feedback.tone === 'warning'
        ? {
            border: 'var(--accent-secondary)',
            badgeBg: 'rgba(251, 146, 60, 0.2)',
            titleColor: 'var(--accent-secondary)',
          }
        : {
            border: 'var(--accent-primary)',
            badgeBg: 'rgba(34, 211, 238, 0.18)',
            titleColor: 'var(--accent-primary)',
          };

  return (
    <div
      className="pointer-events-none mx-auto w-full max-w-xl rounded-xl border px-3 py-1.5 shadow-xl backdrop-blur-md transition-all duration-150"
      style={{
        backgroundColor: 'rgba(7, 18, 30, 0.9)',
        borderColor: palette.border,
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px]">
        <span className="font-black" style={{ color: palette.titleColor }}>
          {feedback.headline}
        </span>
        <span
          className="rounded px-1.5 py-0.5 text-[9px] font-black"
          style={{
            backgroundColor: palette.badgeBg,
            color: palette.titleColor,
          }}
        >
          {feedback.payoffBadge}
        </span>
      </div>
      <p className="mt-0.5 font-mono text-[10px] text-[var(--text-main)]">
        {feedback.detail}
      </p>
    </div>
  );
}
