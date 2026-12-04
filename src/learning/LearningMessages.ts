import { MISSIONS } from '../game/missions';
import type { MissionId } from '../types/game';
import { getConceptForMission } from './LearningAnalyzer';
import type {
  LearningFeedbackMessage,
  PureNashMissionReport,
  PureNashProfileAnalysis,
  SplitDecisionRecord,
  StrategicSituation,
} from './types';

function shortRouteName(label: string): string {
  return label.replace(/^Route\s+[AB]\s*:\s*/i, '').replace(/^R\d\s*:\s*/i, '');
}

/**
 * Generates concise, beginner-friendly French cues directly from real calculations.
 */
export class LearningMessages {
  public buildSituationHint(
    missionId: MissionId,
    splitIdx: number,
    currentPlayerChoice: number
  ): StrategicSituation {
    const cfg = MISSIONS[missionId];
    const concept = getConceptForMission(missionId);
    const currentLabel = cfg.routeLabels[currentPlayerChoice] ?? `Voie ${currentPlayerChoice + 1}`;

    if (missionId === 1) {
      return {
        missionId,
        concept,
        splitIdx,
        totalSplits: 3,
        playerName: 'Vous',
        opponentName: 'Peloton IA',
        playerStrategies: cfg.routeLabels,
        opponentStrategies: cfg.aiLabels,
        currentPlayerChoice,
        promptHint: `Voie visée : ${shortRouteName(currentLabel)} — écartez-vous du peloton !`,
      };
    }

    if (missionId === 2) {
      return {
        missionId,
        concept,
        splitIdx,
        totalSplits: 3,
        playerName: 'Vous',
        opponentName: 'IA Adaptative',
        playerStrategies: cfg.routeLabels,
        opponentStrategies: cfg.aiLabels,
        currentPlayerChoice,
        promptHint: `Restez imprévisible : alternez entre Voie Rapide et Latérale.`,
      };
    }

    if (missionId === 3) {
      return {
        missionId,
        concept,
        splitIdx,
        totalSplits: 3,
        playerName: 'Vous',
        opponentName: 'Trafic',
        playerStrategies: cfg.routeLabels,
        opponentStrategies: cfg.aiLabels,
        currentPlayerChoice,
        promptHint: `Évitez le Tunnel (R3) bouché — visez Midtown (R2).`,
      };
    }

    return {
      missionId,
      concept,
      splitIdx,
      totalSplits: 3,
      playerName: 'Vous',
      opponentName: 'Navette & Cargo',
      playerStrategies: cfg.routeLabels,
      opponentStrategies: cfg.aiLabels,
      currentPlayerChoice,
      promptHint: `La Rocade (B) débloque tout le peloton.`,
    };
  }

  public buildMission1SplitFeedback(
    record: SplitDecisionRecord,
    analysis: PureNashProfileAnalysis
  ): LearningFeedbackMessage {
    const pShort = shortRouteName(analysis.playerStrategyLabel);
    const oShort = shortRouteName(analysis.opponentStrategyLabel);

    if (analysis.isPureNash) {
      return {
        id: `m1-s${record.splitIdx}-${record.playerChoice}-${record.opponentChoice}`,
        splitIdx: record.splitIdx,
        concept: 'pure_nash',
        tone: 'equilibrium',
        headline: `✓ Voie libre (${pShort} vs ${oShort}) — Équilibre de Nash`,
        detail: `Aucun intérêt à changer seul (${analysis.payoff.cost1} min vs ${analysis.payoff.cost2} min pour l'IA).`,
        payoffBadge: `Vous ${analysis.payoff.utility1} | IA ${analysis.payoff.utility2}`,
      };
    }

    return {
      id: `m1-s${record.splitIdx}-${record.playerChoice}-${record.opponentChoice}`,
      splitIdx: record.splitIdx,
      concept: 'pure_nash',
      tone: 'warning',
      headline: `⚠ Bouchon sur ${pShort} — Pas un équilibre`,
      detail: `Changer seul vers ${shortRouteName(analysis.playerDeviation.toStrategyLabel)} ferait gagner ${analysis.playerDeviation.utilityDelta} min !`,
      payoffBadge: `Vous ${analysis.payoff.utility1} | IA ${analysis.payoff.utility2}`,
    };
  }

  public buildGenericSplitFeedback(
    missionId: MissionId,
    record: SplitDecisionRecord,
    headline: string,
    detail: string,
    payoffBadge: string,
    tone: LearningFeedbackMessage['tone'] = 'info'
  ): LearningFeedbackMessage {
    return {
      id: `m${missionId}-s${record.splitIdx}-${record.playerChoice}-${record.opponentChoice}`,
      splitIdx: record.splitIdx,
      concept: getConceptForMission(missionId),
      tone,
      headline,
      detail,
      payoffBadge,
    };
  }

  public buildPureNashSummaryTakeaway(report: PureNashMissionReport): string {
    if (report.equilibriaHitCount === report.totalSplits && report.totalSplits > 0) {
      return `Vos ${report.totalSplits} bifurcations étaient à l'équilibre de Nash : personne ne pouvait gagner en changeant seul.`;
    }
    if (report.equilibriaHitCount > 0) {
      return `${report.equilibriaHitCount}/${report.totalSplits} bifurcations à l'équilibre. Comparez vos voies libres et vos bouchons ci-dessous.`;
    }
    return `Vous avez roulé dans le trafic principal : séparez-vous sur (A, B) ou (B, A) pour trouver l'équilibre.`;
  }
}
