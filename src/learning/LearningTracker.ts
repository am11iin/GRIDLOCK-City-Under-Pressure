import type { MissionId } from '../types/game';
import { getConceptForMission } from './LearningAnalyzer';
import type {
  ConceptProgressEntry,
  LearningConcept,
  LearningProgressState,
  MissionAnalysisReport,
  SplitDecisionRecord,
} from './types';

const LEARNING_STORAGE_KEY = 'gridlock_learning_v1';

function createEmptyEntry(concept: LearningConcept, missionId: MissionId): ConceptProgressEntry {
  return {
    concept,
    missionId,
    runsCompleted: 0,
    equilibriaExperienced: 0,
    deviationsVerified: 0,
    bestAlignmentPct: 0,
    comprehensionReady: false,
    lastUpdatedAt: null,
  };
}

export function createDefaultLearningProgress(): LearningProgressState {
  return {
    version: 1,
    concepts: {
      pure_nash: createEmptyEntry('pure_nash', 1),
      mixed_nash: createEmptyEntry('mixed_nash', 2),
      strict_dominance: createEmptyEntry('strict_dominance', 3),
      pareto_optimality: createEmptyEntry('pareto_optimality', 4),
    },
    discoveredPureNashCells: [],
    testedDeviationsCount: 0,
  };
}

function sanitizeEntry(
  raw: unknown,
  concept: LearningConcept,
  missionId: MissionId
): ConceptProgressEntry {
  if (typeof raw !== 'object' || raw === null) return createEmptyEntry(concept, missionId);
  const obj = raw as Record<string, unknown>;
  return {
    concept,
    missionId,
    runsCompleted: typeof obj.runsCompleted === 'number' && Number.isFinite(obj.runsCompleted) ? Math.max(0, obj.runsCompleted) : 0,
    equilibriaExperienced:
      typeof obj.equilibriaExperienced === 'number' && Number.isFinite(obj.equilibriaExperienced)
        ? Math.max(0, obj.equilibriaExperienced)
        : 0,
    deviationsVerified:
      typeof obj.deviationsVerified === 'number' && Number.isFinite(obj.deviationsVerified)
        ? Math.max(0, obj.deviationsVerified)
        : 0,
    bestAlignmentPct:
      typeof obj.bestAlignmentPct === 'number' && Number.isFinite(obj.bestAlignmentPct)
        ? Math.max(0, Math.min(100, Math.round(obj.bestAlignmentPct)))
        : 0,
    comprehensionReady: obj.comprehensionReady === true,
    lastUpdatedAt: typeof obj.lastUpdatedAt === 'string' ? obj.lastUpdatedAt : null,
  };
}

export function loadLearningProgress(): LearningProgressState {
  try {
    const raw = window.localStorage.getItem(LEARNING_STORAGE_KEY);
    if (!raw) return createDefaultLearningProgress();
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (parsed.version !== 1) return createDefaultLearningProgress();
    const rawConcepts = (typeof parsed.concepts === 'object' && parsed.concepts !== null
      ? parsed.concepts
      : {}) as Record<string, unknown>;
    return {
      version: 1,
      concepts: {
        pure_nash: sanitizeEntry(rawConcepts.pure_nash, 'pure_nash', 1),
        mixed_nash: sanitizeEntry(rawConcepts.mixed_nash, 'mixed_nash', 2),
        strict_dominance: sanitizeEntry(rawConcepts.strict_dominance, 'strict_dominance', 3),
        pareto_optimality: sanitizeEntry(rawConcepts.pareto_optimality, 'pareto_optimality', 4),
      },
      discoveredPureNashCells: Array.isArray(parsed.discoveredPureNashCells)
        ? parsed.discoveredPureNashCells.filter((x): x is string => typeof x === 'string')
        : [],
      testedDeviationsCount:
        typeof parsed.testedDeviationsCount === 'number' && Number.isFinite(parsed.testedDeviationsCount)
          ? Math.max(0, parsed.testedDeviationsCount)
          : 0,
    };
  } catch {
    return createDefaultLearningProgress();
  }
}

export function persistLearningProgress(state: LearningProgressState): void {
  try {
    window.localStorage.setItem(LEARNING_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

/**
 * Tracks in-race split decisions and persists concept-level learning milestones.
 */
export class LearningTracker {
  private currentMissionId: MissionId = 1;
  private activeSplitRecords: SplitDecisionRecord[] = [];
  private state: LearningProgressState;

  constructor(initialState?: LearningProgressState) {
    this.state = initialState ?? loadLearningProgress();
  }

  public getState(): LearningProgressState {
    return this.state;
  }

  public startRun(missionId: MissionId): void {
    this.currentMissionId = missionId;
    this.activeSplitRecords = [];
  }

  public recordSplitDecision(record: SplitDecisionRecord): void {
    const existingIdx = this.activeSplitRecords.findIndex((r) => r.splitIdx === record.splitIdx);
    if (existingIdx >= 0) {
      this.activeSplitRecords[existingIdx] = record;
    } else {
      this.activeSplitRecords.push(record);
    }
  }

  public getActiveSplitRecords(): readonly SplitDecisionRecord[] {
    return this.activeSplitRecords;
  }

  public recordReportCompletion(report: MissionAnalysisReport): LearningProgressState {
    const now = new Date().toISOString();
    const concept = getConceptForMission(report.missionId);
    const prev = this.state.concepts[concept];
    const discoveredCells = new Set(this.state.discoveredPureNashCells);

    let alignmentPct = prev.bestAlignmentPct;
    let eqDelta = 0;

    if (report.concept === 'pure_nash') {
      const total = Math.max(1, report.totalSplits);
      alignmentPct = Math.max(
        prev.bestAlignmentPct,
        Math.round((report.equilibriaHitCount / total) * 100)
      );
      eqDelta = report.equilibriaHitCount;
      for (const s of report.splitAnalyses) {
        if (s.profile.isPureNash) {
          discoveredCells.add(`${s.profile.row}-${s.profile.col}`);
        }
      }
    } else if (report.concept === 'mixed_nash') {
      const varied = report.observedPlayerCounts[0] > 0 && report.observedPlayerCounts[1] > 0;
      alignmentPct = Math.max(prev.bestAlignmentPct, varied ? 80 : 40);
    } else if (report.concept === 'strict_dominance') {
      const avoidedDominated = report.playerHitDominatedCount === 0;
      alignmentPct = Math.max(prev.bestAlignmentPct, avoidedDominated ? 100 : 50);
    } else if (report.concept === 'pareto_optimality') {
      alignmentPct = Math.max(
        prev.bestAlignmentPct,
        Math.round((report.playerBalancedCount / 3) * 100)
      );
    }

    const updatedEntry: ConceptProgressEntry = {
      ...prev,
      runsCompleted: prev.runsCompleted + 1,
      equilibriaExperienced: prev.equilibriaExperienced + eqDelta,
      bestAlignmentPct: alignmentPct,
      comprehensionReady:
        report.concept === 'pure_nash'
          ? prev.comprehensionReady || (discoveredCells.size >= 1 && prev.deviationsVerified >= 1)
          : prev.comprehensionReady || (alignmentPct >= 66 && prev.deviationsVerified >= 1),
      lastUpdatedAt: now,
    };

    this.state = {
      ...this.state,
      concepts: {
        ...this.state.concepts,
        [concept]: updatedEntry,
      },
      discoveredPureNashCells: Array.from(discoveredCells),
    };
    persistLearningProgress(this.state);
    return this.state;
  }

  public recordDeviationTested(concept: LearningConcept = 'pure_nash'): LearningProgressState {
    const prev = this.state.concepts[concept];
    const nextVerified = prev.deviationsVerified + 1;
    const updatedEntry: ConceptProgressEntry = {
      ...prev,
      deviationsVerified: nextVerified,
      comprehensionReady:
        concept === 'pure_nash'
          ? prev.comprehensionReady ||
            (this.state.discoveredPureNashCells.length >= 1 && nextVerified >= 1)
          : prev.comprehensionReady || (prev.runsCompleted >= 1 && nextVerified >= 1),
      lastUpdatedAt: new Date().toISOString(),
    };

    this.state = {
      ...this.state,
      concepts: {
        ...this.state.concepts,
        [concept]: updatedEntry,
      },
      testedDeviationsCount: this.state.testedDeviationsCount + 1,
    };
    persistLearningProgress(this.state);
    return this.state;
  }

  public getCurrentMissionId(): MissionId {
    return this.currentMissionId;
  }
}
