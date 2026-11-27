export type SeasonId = 'spring' | 'summer' | 'autumn' | 'winter';

export type MissionId = 1 | 2 | 3 | 4;

export type ScreenMode = 'title' | 'missions' | 'playing';

export type RouteBranch = 'left' | 'center' | 'right';

export type CarPersonality = 'selfish' | 'prudent' | 'mixed';

export type CarrefourChoice = 'pass' | 'stop';

export interface PredictionOption {
  label: string;
  sublabel?: string;
}

export interface PredictionConfig {
  id: string;
  prompt: string;
  options: PredictionOption[];
  correctIndex: number;
  feedbackCorrect: string;
  feedbackWrong: string;
}

export interface TollOption {
  amount: number;
  label: string;
}

export interface MissionConfig {
  id: MissionId;
  code: string;
  title: string;
  subtitle: string;
  conceptTag: string;
  defaultSeason: SeasonId;
  branches: 2 | 3;
  hasShortcut: boolean;
  hasTollGate: boolean;
  hasCrossroads: boolean;
  isTransferChallenge: boolean;
  roadLength: number;
  aiCount: number;
  baseSpeedLeft: number;
  congestionLeft: number;
  baseSpeedRight: number;
  congestionRight: number;
  baseSpeedCenter?: number;
  congestionCenter?: number;
  targetTimeSec: number;
  introLine: string;
  conceptTitle: string;
  conceptExplanation: string;
}

export interface RoundSummary {
  missionId: MissionId;
  roundNumber: number;
  playerTimeSec: number;
  leftAvgSec: number;
  rightAvgSec: number;
  centerAvgSec: number | null;
  leftCars: number;
  rightCars: number;
  centerCars: number;
  playerBranch: RouteBranch;
  crossroadsCrashes: number;
  crossroadsWins: number;
  shortcutOpen: boolean;
  tollAmount: number;
  predictionCorrect: boolean | null;
  isEquilibrium: boolean;
  isOptimal: boolean;
  stars: 1 | 2 | 3;
  insightHeadline: string;
  insightBody: string;
}

export interface MissionProgress {
  completed: boolean;
  bestTimeSec: number | null;
  stars: 0 | 1 | 2 | 3;
  predictionCorrect: boolean | null;
  optimalFound: boolean;
}

export interface SaveDataV2 {
  version: 2;
  season: SeasonId;
  muted: boolean;
  unlockedMission: MissionId;
  missions: Record<MissionId, MissionProgress>;
  totalScore: number;
}

export interface LiveHudSnapshot {
  elapsedSec: number;
  speedKmh: number;
  progressPct: number;
  playerBranch: RouteBranch | 'main';
  congestionLevel: number; // 0..1 on current road
  leftCars: number;
  rightCars: number;
  centerCars: number;
  activeCrossroads: {
    id: number;
    distancePx: number;
    rivalPersonality: CarPersonality;
    resolved: boolean;
    outcomeText: string | null;
  } | null;
  bannerMessage: string | null;
  tollPaid: number;
}
