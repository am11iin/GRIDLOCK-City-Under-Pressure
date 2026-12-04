import type {
  DominanceValidation,
  MissionId,
  MixedNashSolution,
  ParetoConfig,
  PayoffPair,
  Strategy2x2Analysis,
} from '../types/game';

export type LearningConcept =
  | 'pure_nash'
  | 'mixed_nash'
  | 'strict_dominance'
  | 'pareto_optimality';

export interface SplitDecisionRecord {
  splitIdx: number;
  playerChoice: number;
  opponentChoice: number;
  playerLabel: string;
  opponentLabel: string;
  rivalsOnSameBranch: number;
  totalRivals: number;
  playerWonMoment?: boolean;
}

export interface StrategicSituation {
  missionId: MissionId;
  concept: LearningConcept;
  splitIdx: number;
  totalSplits: number;
  playerName: string;
  opponentName: string;
  playerStrategies: readonly string[];
  opponentStrategies: readonly string[];
  currentPlayerChoice: number;
  promptHint: string;
}

export interface LearningFeedbackMessage {
  id: string;
  splitIdx: number;
  concept: LearningConcept;
  tone: 'equilibrium' | 'warning' | 'info';
  headline: string;
  detail: string;
  payoffBadge: string;
}

export interface UnilateralDeviationCheck {
  actor: 'player' | 'opponent';
  actorLabel: string;
  fromChoice: number;
  toChoice: number;
  fromStrategyLabel: string;
  toStrategyLabel: string;
  fromUtility: number;
  toUtility: number;
  fromCostMin: number;
  toCostMin: number;
  utilityDelta: number;
  costDeltaMin: number;
  improvesPayoff: boolean;
  resultingCell: { row: number; col: number };
  summary: string;
}

export interface PureNashProfileAnalysis {
  row: number;
  col: number;
  playerStrategyLabel: string;
  opponentStrategyLabel: string;
  payoff: PayoffPair;
  isPlayerBestResponse: boolean;
  isOpponentBestResponse: boolean;
  isPureNash: boolean;
  playerDeviation: UnilateralDeviationCheck;
  opponentDeviation: UnilateralDeviationCheck;
  stabilityVerdict: string;
}

export interface PureNashSplitAnalysis {
  splitIdx: number;
  record: SplitDecisionRecord;
  profile: PureNashProfileAnalysis;
}

export interface PureNashMissionReport {
  concept: 'pure_nash';
  missionId: 1;
  playerName: string;
  opponentName: string;
  rowLabels: readonly string[];
  colLabels: readonly string[];
  matrix: readonly [readonly [PayoffPair, PayoffPair], readonly [PayoffPair, PayoffPair]];
  matrixAnalysis: Strategy2x2Analysis;
  allPureNashProfiles: PureNashProfileAnalysis[];
  splitAnalyses: PureNashSplitAnalysis[];
  equilibriaHitCount: number;
  totalSplits: number;
  raceWon: boolean;
  goalMet: boolean;
  noteOnWinningVsEquilibrium: string;
}

export interface MixedNashMissionReport {
  concept: 'mixed_nash';
  missionId: 2;
  playerName: string;
  opponentName: string;
  rowLabels: readonly string[];
  colLabels: readonly string[];
  matrix: readonly [readonly [PayoffPair, PayoffPair], readonly [PayoffPair, PayoffPair]];
  matrixAnalysis: Strategy2x2Analysis;
  solution: MixedNashSolution;
  observedPlayerCounts: [number, number];
  observedAiCounts: [number, number];
  observedPlayerFreqA: number;
  sampleSize: number;
  sampleTooSmallForMixedProof: boolean;
  splitRecords: SplitDecisionRecord[];
  indifferenceNote: string;
}

export interface DominanceEliminationStep {
  round: number;
  side: 'player' | 'ai';
  eliminatedIndex: number;
  eliminatedLabel: string;
  dominatedByIndex: number;
  dominatedByLabel: string;
  remainingRows: number[];
  remainingCols: number[];
  validation: DominanceValidation;
}

export interface DominanceMissionReport {
  concept: 'strict_dominance';
  missionId: 3;
  playerName: string;
  opponentName: string;
  rowLabels: readonly string[];
  colLabels: readonly string[];
  matrix: readonly (readonly PayoffPair[])[];
  eliminationSteps: DominanceEliminationStep[];
  survivingPlayerIndex: number | null;
  survivingOpponentIndex: number | null;
  playerHitDominatedCount: number;
  playerHitSurvivorCount: number;
  splitRecords: SplitDecisionRecord[];
}

export interface ParetoMissionReport {
  concept: 'pareto_optimality';
  missionId: 4;
  playerName: string;
  routeLabels: readonly string[];
  configs: ParetoConfig[];
  nashTrapConfig: ParetoConfig | null;
  paretoOptimalConfigs: ParetoConfig[];
  bestCollectiveConfig: ParetoConfig | null;
  playerBalancedCount: number;
  playerExpressCount: number;
  observedConfigIds: string[];
  splitRecords: SplitDecisionRecord[];
}

export type MissionAnalysisReport =
  | PureNashMissionReport
  | MixedNashMissionReport
  | DominanceMissionReport
  | ParetoMissionReport;

export interface ConceptProgressEntry {
  concept: LearningConcept;
  missionId: MissionId;
  runsCompleted: number;
  equilibriaExperienced: number;
  deviationsVerified: number;
  bestAlignmentPct: number;
  comprehensionReady: boolean;
  lastUpdatedAt: string | null;
}

export interface LearningProgressState {
  version: 1;
  concepts: Record<LearningConcept, ConceptProgressEntry>;
  discoveredPureNashCells: string[]; // e.g. ["0-1", "1-0"]
  testedDeviationsCount: number;
}
