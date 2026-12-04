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
  return label.replace(/^Route\s+/i, '');
}

/**
 * Generates concise, beginner-friendly educational messages strictly from actual
 * game theory calculations and observed race choices.
 */
export class LearningMessages {
  public buildSituationHint(
    missionId: MissionId,
    splitIdx: number,
    currentPlayerChoice: number
  ): StrategicSituation {
    const cfg = MISSIONS[missionId];
    const concept = getConceptForMission(missionId);
    const currentLabel = cfg.routeLabels[currentPlayerChoice] ?? `Route ${currentPlayerChoice + 1}`;

    if (missionId === 1) {
      return {
        missionId,
        concept,
        splitIdx,
        totalSplits: 3,
        playerName: 'You (Driver 1)',
        opponentName: 'AI Traffic Pack (Driver 2)',
        playerStrategies: cfg.routeLabels,
        opponentStrategies: cfg.aiLabels,
        currentPlayerChoice,
        promptHint: `Split ${splitIdx + 1}/3 ahead — Steer away from the pack! Currently aiming for ${shortRouteName(currentLabel)}.`,
      };
    }

    if (missionId === 2) {
      return {
        missionId,
        concept,
        splitIdx,
        totalSplits: 3,
        playerName: 'You (Driver 1)',
        opponentName: 'Adaptive & Patrol Rivals',
        playerStrategies: cfg.routeLabels,
        opponentStrategies: cfg.aiLabels,
        currentPlayerChoice,
        promptHint: `Split ${splitIdx + 1}/3 — Stay unpredictable between Fast Lane (A) and Side Ave (B).`,
      };
    }

    if (missionId === 3) {
      return {
        missionId,
        concept,
        splitIdx,
        totalSplits: 3,
        playerName: 'You (Driver 1)',
        opponentName: 'AI Traffic Wave',
        playerStrategies: cfg.routeLabels,
        opponentStrategies: cfg.aiLabels,
        currentPlayerChoice,
        promptHint: `Split ${splitIdx + 1}/3 — Avoid dominated Old Tunnel (R3); check Midtown Ave (R2).`,
      };
    }

    return {
      missionId,
      concept,
      splitIdx,
      totalSplits: 3,
      playerName: 'You (Driver 1)',
      opponentName: 'Shuttle & Cargo Drivers',
      playerStrategies: cfg.routeLabels,
      opponentStrategies: cfg.aiLabels,
      currentPlayerChoice,
      promptHint: `Split ${splitIdx + 1}/3 — Expressway (E) tempts everyone; Balanced Ring (B) keeps traffic flowing.`,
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
        headline: `Split ${record.splitIdx + 1}: Pure Nash Equilibrium (${pShort} vs ${oShort})`,
        detail: `Clear separation! You (${analysis.payoff.cost1}m) & AI (${analysis.payoff.cost2}m) hit mutual best responses — switching alone makes either driver slower.`,
        payoffBadge: `You ${analysis.payoff.utility1} | AI ${analysis.payoff.utility2}`,
      };
    }

    return {
      id: `m1-s${record.splitIdx}-${record.playerChoice}-${record.opponentChoice}`,
      splitIdx: record.splitIdx,
      concept: 'pure_nash',
      tone: 'warning',
      headline: `Split ${record.splitIdx + 1}: Congested Overlap — Not a Nash Equilibrium`,
      detail: `Both chose ${pShort} (${analysis.payoff.cost1}m delay). Switching alone to ${shortRouteName(analysis.playerDeviation.toStrategyLabel)} drops your cost to ${analysis.playerDeviation.toCostMin}m!`,
      payoffBadge: `You ${analysis.payoff.utility1} | AI ${analysis.payoff.utility2}`,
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
      return `Across all ${report.totalSplits} splits, you and the traffic pack landed on a Pure Nash Equilibrium. In each case, neither driver could improve their commute by switching lanes alone.`;
    }
    if (report.equilibriaHitCount > 0) {
      return `You reached a Pure Nash Equilibrium on ${report.equilibriaHitCount} of ${report.totalSplits} splits. Compare your equilibrium splits with your congested splits below to see why unilateral switches only pay off outside equilibrium.`;
    }
    return `Each split overlapped with the main AI flow, causing avoidable congestion. Test the unilateral switches below to see why opposite lanes ((A, B) and (B, A)) lock in stability.`;
  }
}
