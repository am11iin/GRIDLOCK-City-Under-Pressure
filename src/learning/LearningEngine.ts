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
          ? `Split ${record.splitIdx + 1}: Predicted by Adaptive Rivals`
          : `Split ${record.splitIdx + 1}: Unpredictable Lane Mix`,
        blocked
          ? `Repeating the same route let adaptive drivers mirror and slow you (${extra.costPlayer}m cost).`
          : `Mixing branches kept adaptive rivals guessing (${extra.costPlayer}m vs AI ${extra.costAi}m).`,
        `You -${extra.costPlayer} | AI -${extra.costAi}`,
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
          ? `Split ${record.splitIdx + 1}: Dominated R3 Old Tunnel`
          : hitSurvivor
            ? `Split ${record.splitIdx + 1}: Rational R2 Midtown Corridor`
            : `Split ${record.splitIdx + 1}: R1 North Express`,
        hitDominated
          ? `R3 Old Tunnel (${extra.costPlayer}m) is strictly slower than R2 Midtown against every traffic wave.`
          : hitSurvivor
            ? `R2 Midtown Ave (${extra.costPlayer}m) survives IESDS elimination as the clear rational lane.`
            : `R1 North Express (${extra.costPlayer}m) avoids R3, though R2 Midtown dominates once C3 drops out.`,
        `You -${extra.costPlayer} | Wave -${extra.costAi}`,
        hitDominated ? 'warning' : hitSurvivor ? 'equilibrium' : 'info'
      );
    }

    const balanced = record.playerChoice === 1;
    const total = extra.totalCityCost ?? (balanced ? 27 : 42);
    return this.messages.buildGenericSplitFeedback(
      4,
      record,
      balanced
        ? `Split ${record.splitIdx + 1}: Balanced Ring Flow`
        : `Split ${record.splitIdx + 1}: Selfish Expressway Jam`,
      balanced
        ? `Choosing Balanced Ring (B) eases city congestion (3-driver total ${total}m).`
        : `Chasing Expressway (E) worsens collective gridlock (3-driver total ${total}m).`,
      `City Total ${total}m`,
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
      'You (Driver 1)',
      'AI Traffic Pack (Driver 2)'
    );
  }

  public recordDeviationVerified(concept: LearningConcept = 'pure_nash'): LearningProgressState {
    return this.tracker.recordDeviationTested(concept);
  }

  public getProgress(): LearningProgressState {
    return this.tracker.getState();
  }
}
