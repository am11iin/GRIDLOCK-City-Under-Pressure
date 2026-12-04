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
        <div className="font-mono text-[10px] font-bold tracking-widest uppercase text-[var(--accent-primary)]">
          📐 Frontière de Pareto vs Piège de Nash
        </div>

        <div className="mt-2.5 grid gap-3 sm:grid-cols-[auto_1fr] items-center">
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
                    {cfg.isNash && <span className="mr-1 font-black text-amber-300">▲ Nash</span>}
                    {cfg.isParetoOptimal ? (
                      <span className="font-black text-emerald-300">● Pareto</span>
                    ) : (
                      <span className="text-slate-400">Dominé</span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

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
            {selected.label} — Total ville : {selected.totalCost} min
          </span>
          <div className="flex gap-1.5 text-[10px] font-black">
            {selected.isNash && (
              <span className="rounded bg-amber-500/20 px-2 py-0.5 text-amber-300">NASH</span>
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
              {selected.isParetoOptimal ? '✓ PARETO OPTIMAL' : '✕ PARETO DOMINÉ'}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-1.5 font-mono text-[10px]">
          {(['P1 (Vous)', 'P2 (Navette)', 'P3 (Cargo)'] as const).map((name, idx) => (
            <div key={name} className="rounded-lg border border-white/10 bg-black/30 px-2 py-1.5">
              <div className="text-[var(--text-muted)]">{name} : {selected.choices[idx]}</div>
              <div className="font-black text-[var(--text-main)]">
                {selected.costs[idx]}m (u={selected.utilities[idx]})
              </div>
            </div>
          ))}
        </div>

        <p className="text-[11px] leading-relaxed text-[var(--text-main)]">
          {selected.id === 'EEE'
            ? 'Piège de Nash : personne n’a intérêt à quitter E tout seul (13m → 14m), mais passer ensemble à B-B-B (27m) fait gagner 5 min à chacun.'
            : selected.isParetoOptimal
              ? `Sur la frontière de Pareto : impossible d'accélérer un pilote sans ralentir un autre.${selected.id === 'BBB' ? ' B-B-B est le meilleur total ville (27m) !' : ''}`
              : `Dominé au sens de Pareto par : ${selected.dominatedByLabels.join(', ')}.`}
        </p>

        <div className="rounded-lg border border-white/10 bg-black/30 px-3 py-2 font-mono text-[10px] text-[var(--text-muted)]">
          Vos choix : <strong className="text-[var(--accent-ok)]">Rocade (B) {report.playerBalancedCount}×</strong> •{' '}
          <strong className="text-amber-300">Autoroute (E) {report.playerExpressCount}×</strong>
        </div>
      </div>
    </div>
  );
}
