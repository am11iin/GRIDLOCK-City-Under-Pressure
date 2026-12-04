import { analyzePureNash2x2 } from '../game/gameTheoryEngine';
import { MISSION_1_MATRIX, MISSIONS } from '../game/missions';
import type { MissionId, RaceSummary } from '../types/game';
import { LearningAnalyzer, analyzePureNashProfile2x2 } from './LearningAnalyzer';
import { LearningMessages } from './LearningMessages';
import { LearningTracker } from './LearningTracker';
import type {
  LearningConcept,
  LearningFeedbackMessage,
  LearningProgressState,
  MissionAnalysisReport,
  PureNashProfileAnalysis,
  SplitDecisionRecord,
  StrategicSituation,
} from './types';

export interface SplitFeedbackExtra {
  costPlayer: number;
  costAi: number;
  repeatedSame?: boolean;
  totalCityCost?: number;
}

/**
 * Orchestrates the 4-step Integrated Learning cycle without interfering with physics or rendering:
 * 1. Strategic situation (approaching split)
 * 2. Player decision (recorded at split)
 * 3. Immediate non-blocking feedback
 * 4. Post-race interactive mathematical explanation & progress update
 */
export class LearningEngine {
  public readonly analyzer = new LearningAnalyzer();
  public readonly messages = new LearningMessages();
  public readonly tracker: LearningTracker;

  constructor(tracker?: LearningTracker) {
    this.tracker = tracker ?? new LearningTracker();
  }

  public startMissionRun(missionId: MissionId): void {
    this.tracker.startRun(missionId);
  }

  public buildApproachingSituation(
    missionId: MissionId,
    splitIdx: number,
    currentPlayerChoice: number
  ): StrategicSituation {
    return this.messages.buildSituationHint(missionId, splitIdx, currentPlayerChoice);
  }

  public handleSplitDecision(
    missionId: MissionId,
    record: SplitDecisionRecord,
    extra: SplitFeedbackExtra
  ): LearningFeedbackMessage {
    this.tracker.recordSplitDecision(record);

    if (missionId === 1) {
      const cfg = MISSIONS[1];
      const matrixAnalysis = analyzePureNash2x2(MISSION_1_MATRIX);
      const profile = analyzePureNashProfile2x2(
        MISSION_1_MATRIX,
        matrixAnalysis,
        record.playerChoice,
        record.opponentChoice,
        cfg.routeLabels,
        cfg.aiLabels
      );
      return this.messages.buildMission1SplitFeedback(record, profile);
    }

    if (missionId === 2) {
      const blocked = Boolean(extra.repeatedSame && record.rivalsOnSameBranch >= 2);
      return this.messages.buildGenericSplitFeedback(
        2,
        record,
        blocked
          ? `Bifurcation ${record.splitIdx + 1} : Trajectoire anticipée !`
          : `Bifurcation ${record.splitIdx + 1} : Choix imprévisible`,
        blocked
          ? `Voie répétée : l'IA adaptative vous a bloqué (${extra.costPlayer} min).`
          : `Changement réussi : vous gardez l'avantage (${extra.costPlayer} min).`,
        `Vous -${extra.costPlayer} | IA -${extra.costAi}`,
        blocked ? 'warning' : 'equilibrium'
      );
    }

    if (missionId === 3) {
      const hitDominated = record.playerChoice === 2;
      const hitSurvivor = record.playerChoice === 1;
      return this.messages.buildGenericSplitFeedback(
        3,
        record,
        hitDominated
          ? `R3 Tunnel piégé (${extra.costPlayer} min)`
          : hitSurvivor
            ? `✓ R2 Midtown — Meilleure voie`
            : `R1 Express Nord (${extra.costPlayer} min)`,
        hitDominated
          ? `Le Tunnel (R3) est toujours plus lent que Midtown (R2).`
          : hitSurvivor
            ? `Corridor optimal conservé après élimination.`
            : `Plus fluide que R3, mais Midtown (R2) reste meilleur.`,
        `Vous -${extra.costPlayer} | Trafic -${extra.costAi}`,
        hitDominated ? 'warning' : hitSurvivor ? 'equilibrium' : 'info'
      );
    }

    const balanced = record.playerChoice === 1;
    const total = extra.totalCityCost ?? (balanced ? 27 : 42);
    return this.messages.buildGenericSplitFeedback(
      4,
      record,
      balanced
        ? `✓ Rocade Équilibrée (B)`
        : `⚠ Bouchon Autoroute (E)`,
      balanced
        ? `Le trafic reste fluide (total ville : ${total} min).`
        : `Tout le monde s'entasse ici (total ville : ${total} min).`,
      `Ville ${total} min`,
      balanced ? 'equilibrium' : 'warning'
    );
  }

  public finalizeRace(missionId: MissionId, summary: RaceSummary): {
    report: MissionAnalysisReport;
    progress: LearningProgressState;
  } {
    const records = this.tracker.getActiveSplitRecords();
    const report = this.analyzer.analyzeMission(missionId, records, summary);
    const progress = this.tracker.recordReportCompletion(report);
    return { report, progress };
  }

  public inspectMission1Cell(row: number, col: number): PureNashProfileAnalysis {
    const cfg = MISSIONS[1];
    const matrixAnalysis = analyzePureNash2x2(MISSION_1_MATRIX);
    return analyzePureNashProfile2x2(
      MISSION_1_MATRIX,
      matrixAnalysis,
      row,
      col,
      cfg.routeLabels,
      cfg.aiLabels,
      'Vous (Pilote 1)',
      'Peloton IA (Pilote 2)'
    );
  }

  public recordDeviationVerified(concept: LearningConcept = 'pure_nash'): LearningProgressState {
    return this.tracker.recordDeviationTested(concept);
  }

  public getProgress(): LearningProgressState {
    return this.tracker.getState();
  }
}
