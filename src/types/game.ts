export type MissionId = 1 | 2 | 3 | 4;

export type ScreenMode = 'title' | 'missions' | 'playing' | 'assessment';

export type RouteBranch = 'left' | 'center' | 'right';

export interface PayoffPair {
  cost1: number; // Travel time (minutes) for Player
  cost2: number; // Travel time (minutes) for AI
  utility1: number; // -cost1
  utility2: number; // -cost2
}

export interface Strategy2x2Analysis {
  bestResponses1: [number[], number[]];
  bestResponses2: [number[], number[]];
  pureNashCells: Array<{ row: number; col: number }>;
}

export interface MixedNashSolution {
  existsInterior: boolean;
  playerProbA: number;
  aiProbA: number;
  expectedUtility1: number;
  expectedUtility2: number;
  expectedCost1: number;
  expectedCost2: number;
  u1GivenAiEqRow0: number;
  u1GivenAiEqRow1: number;
  u2GivenPlayerEqCol0: number;
  u2GivenPlayerEqCol1: number;
}

export interface DominanceValidation {
  isStrictlyDominated: boolean;
  dominatedByIndex: number | null;
  dominatedByLabel: string | null;
  reason: string;
  counterExampleOpponentIdx: number | null;
}

export interface ParetoConfig {
  id: string;
  choices: ['E' | 'B', 'E' | 'B', 'E' | 'B'];
  label: string;
  costs: [number, number, number];
  utilities: [number, number, number];
  totalCost: number;
  isNash: boolean;
  isParetoOptimal: boolean;
  dominatedByLabels: string[];
}

export interface MissionConfig {
  id: MissionId;
  code: string;
  title: string;
  subtitle: string;
  conceptTag: string;
  branches: 2 | 3;
  roadLength: number;
  aiTrafficCount: number;
  routeLabels: string[];
  aiLabels: string[];
  objectiveText: string;
  targetTimeSec: number;
  discoveryTitle: string;
  discoveryExperience: string;
  discoveryTakeaway: string;
}

export type AiProfileId =
  | 'best_responder'
  | 'exploiter'
  | 'mixed_randomizer'
  | 'express_charger'
  | 'pareto_navigator';

export interface RivalStanding {
  id: string;
  profile: AiProfileId;
  profileLabel: string;
  timeSec: number;
  lastBranchLabel: string;
}

export interface RaceSummary {
  missionId: MissionId;
  playerTimeSec: number;
  targetTimeSec: number;
  goalMet: boolean;
  penaltySec: number;
  aiTimeSec: number; // fastest AI rival time
  rankPosition: number;
  totalRacers: number;
  playerWon: boolean;
  playerUtility: number;
  aiUtility: number;
  collisions: number;
  brakesUsed: number;
  splitChoices: number[]; // route indices chosen at Split 1, 2, 3
  aiSplitChoices: number[]; // consensus / lead rival choices at Split 1, 2, 3
  rivalStandings: RivalStanding[];
  stars: 1 | 2 | 3;
  masteryMetric: number;
  statsLine: string;
  experiencedNote: string;
}

export interface MissionProgress {
  completed: boolean;
  stars: 0 | 1 | 2 | 3;
  bestCost: number | null;
  attempts: number;
  mistakes: number;
  masteryMetric: number;
}

export interface SaveDataV2 {
  version: 2;
  muted: boolean;
  volume: number; // 0..1
  unlockedMission: MissionId;
  missions: Record<MissionId, MissionProgress>;
  totalScore: number;
}

export interface MiniMapDot {
  x: number;
  y: number;
  isRival: boolean;
}

export interface LiveHudSnapshot {
  elapsedSec: number;
  targetTimeSec: number;
  penaltySec: number;
  penaltyFlash: boolean;
  speedKmh: number;
  progressPct: number;
  rankPosition: number; // 1 = 1st, 2 = 2nd, etc.
  totalRivals: number;
  braking: boolean;
  currentBranchLabel: string;
  bannerText: string | null;
  playerX: number;
  playerY: number;
  roadLength: number;
  routeCount: 2 | 3;
  rivalsMapDots: MiniMapDot[];
}
