import { useState } from 'react';
import type { ParetoMissionReport } from '../../learning/types';
import { ParetoFrontierChart } from '../ParetoFrontierChart';

interface ParetoExplanationProps {
  report: ParetoMissionReport;
  onConceptTested?: () => void;
}

export function ParetoExplanation({ report, onConceptTested }: ParetoExplanationProps) {
  const defaultId = report.nashTrapConfig?.id ?? report.configs[0]?.id ?? 'EEE';
  const [selectedId, setSelectedId] = useState<string>(defaultId);
  const [hasInteracted, setHasInteracted] = useState(false);

  const selected =
    report.configs.find((c) => c.id === selectedId) ?? report.nashTrapConfig ?? report.configs[0]!;

  const handleSelect = (id: string) => {
    setSelectedId(id);
    if (!hasInteracted) {
      setHasInteracted(true);
      onConceptTested?.();
    }
  };

  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-white/10 bg-white/5 p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="font-mono text-[10px] font-bold tracking-widest uppercase text-[var(--accent-primary)]">
              📐 Pareto Optimality vs. Nash Trap (3-Driver City Model)
            </div>
            <div className="mt-0.5 text-[11px] text-[var(--text-muted)]">
              Click any outcome on the chart or list to compare <strong>individual stability</strong> (Nash) with <strong>collective efficiency</strong> (Pareto).
            </div>
          </div>
        </div>

        <div className="mt-3 grid gap-3 sm:grid-cols-[auto_1fr] items-center">
          <ParetoFrontierChart
            configs={report.configs}
            selectedId={selected.id}
            onSelectConfig={(cfg) => handleSelect(cfg.id)}
          />

          <div className="grid grid-cols-2 gap-1.5 font-mono text-[10px]">
            {report.configs.map((cfg) => {
              const isSelected = cfg.id === selected.id;
              return (
                <button
                  key={cfg.id}
                  type="button"
                  onClick={() => handleSelect(cfg.id)}
                  className="cursor-pointer rounded-lg border px-2 py-1.5 text-left transition hover:brightness-110"
                  style={{
                    borderColor: isSelected
                      ? 'var(--accent-primary)'
                      : cfg.isParetoOptimal
                        ? 'rgba(74, 222, 128, 0.45)'
                        : cfg.isNash
                          ? 'rgba(251, 146, 60, 0.55)'
                          : 'rgba(255,255,255,0.1)',
                    backgroundColor: isSelected
                      ? 'rgba(34, 211, 238, 0.16)'
                      : 'rgba(0, 0, 0, 0.3)',
                  }}
                >
                  <div className="flex items-center justify-between font-bold text-[var(--text-main)]">
                    <span>{cfg.label}</span>
                    <span className="text-[var(--text-muted)]">{cfg.totalCost}m</span>
                  </div>
                  <div className="mt-0.5 text-[9px]">
                    {cfg.isNash && (
                      <span className="mr-1 font-black text-amber-300">▲ Nash</span>
                    )}
                    {cfg.isParetoOptimal ? (
                      <span className="font-black text-emerald-300">● Pareto</span>
                    ) : (
                      <span className="text-slate-400">Dominated</span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Selected Outcome Inspector */}
      <div
        className="rounded-xl border p-3.5 space-y-2"
        style={{
          borderColor: selected.isParetoOptimal ? 'var(--accent-ok)' : 'var(--accent-secondary)',
          backgroundColor: selected.isParetoOptimal
            ? 'rgba(74, 222, 128, 0.08)'
            : 'rgba(251, 146, 60, 0.08)',
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-xs">
          <span className="font-black text-[var(--text-main)]">
            Configuration {selected.label} — City Total: {selected.totalCost} min
          </span>
          <div className="flex gap-1.5 text-[10px] font-black">
            {selected.isNash && (
              <span className="rounded bg-amber-500/20 px-2 py-0.5 text-amber-300">
                NASH EQUILIBRIUM
              </span>
            )}
            <span
              className="rounded px-2 py-0.5"
              style={{
                backgroundColor: selected.isParetoOptimal
                  ? 'rgba(74, 222, 128, 0.2)'
                  : 'rgba(244, 63, 94, 0.2)',
                color: selected.isParetoOptimal ? 'var(--accent-ok)' : 'var(--accent-danger)',
              }}
            >
              {selected.isParetoOptimal ? '✓ PARETO OPTIMAL' : '✕ PARETO DOMINATED'}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-1.5 font-mono text-[10px]">
          {(['D1 (You)', 'D2 (Shuttle)', 'D3 (Cargo)'] as const).map((name, idx) => (
            <div key={name} className="rounded-lg border border-white/10 bg-black/30 px-2 py-1.5">
              <div className="text-[var(--text-muted)]">{name}: {selected.choices[idx]}</div>
              <div className="font-black text-[var(--text-main)]">
                {selected.costs[idx]}m (u={selected.utilities[idx]})
              </div>
            </div>
          ))}
        </div>

        <p className="text-[11px] leading-relaxed text-[var(--text-main)]">
          {selected.id === 'EEE'
            ? 'Nash Trap! In E-E-E (42m total), switching alone to B raises your time from 13m to 14m (8 + 3×2), so no individual wants to switch alone — yet B-B-B (27m) makes ALL three drivers 5 minutes faster simultaneously.'
            : selected.isParetoOptimal
              ? `On the Pareto Frontier: no configuration makes any driver faster without slowing down at least one other driver. ${selected.id === 'BBB' ? 'B-B-B achieves the lowest total city commute (27m)!' : ''}`
              : `Pareto-dominated by: ${selected.dominatedByLabels.join(', ')}. Switching together improves at least one driver without hurting anyone else.`}
        </p>

        <div className="rounded-lg border border-white/10 bg-black/30 px-3 py-2 font-mono text-[10px] text-[var(--text-muted)]">
          Your Race Splits: <strong className="text-[var(--accent-ok)]">Balanced Ring (B) {report.playerBalancedCount}×</strong> •{' '}
          <strong className="text-amber-300">Expressway (E) {report.playerExpressCount}×</strong>
        </div>
      </div>
    </div>
  );
}
