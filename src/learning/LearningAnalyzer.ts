import {
  analyzePureNash2x2,
  buildParetoCityConfigs,
  checkStrictDominance,
  findStrictlyDominatedInSubgame,
  solveMixedNash2x2,
} from '../game/gameTheoryEngine';
import {
  MISSION_1_MATRIX,
  MISSION_2_MATRIX,
  MISSION_3_MATRIX,
  MISSIONS,
} from '../game/missions';
import type { MissionId, PayoffPair, RaceSummary, Strategy2x2Analysis } from '../types/game';
import type {
  DominanceEliminationStep,
  DominanceMissionReport,
  LearningConcept,
  MixedNashMissionReport,
  MissionAnalysisReport,
  ParetoMissionReport,
  PureNashMissionReport,
  PureNashProfileAnalysis,
  PureNashSplitAnalysis,
  SplitDecisionRecord,
  UnilateralDeviationCheck,
} from './types';

export function getConceptForMission(missionId: MissionId): LearningConcept {
  switch (missionId) {
    case 1:
      return 'pure_nash';
    case 2:
      return 'mixed_nash';
    case 3:
      return 'strict_dominance';
    case 4:
      return 'pareto_optimality';
  }
}

/**
 * Analyzes any single profile (row, col) in a 2x2 Pure Nash matrix using
 * the canonical best-response and unilateral-deviation definitions from gameTheoryEngine.
 */
export function analyzePureNashProfile2x2(
  matrix: readonly [readonly [PayoffPair, PayoffPair], readonly [PayoffPair, PayoffPair]],
  matrixAnalysis: Strategy2x2Analysis,
  row: number,
  col: number,
  rowLabels: readonly string[],
  colLabels: readonly string[],
  playerName = 'Vous (Pilote 1)',
  opponentName = 'Peloton IA (Pilote 2)'
): PureNashProfileAnalysis {
  const safeRow = row === 1 ? 1 : 0;
  const safeCol = col === 1 ? 1 : 0;
  const altRow = safeRow === 0 ? 1 : 0;
  const altCol = safeCol === 0 ? 1 : 0;

  const payoff = matrix[safeRow]![safeCol]!;
  const altPlayerPayoff = matrix[altRow]![safeCol]!;
  const altOpponentPayoff = matrix[safeRow]![altCol]!;

  const playerUtilityDelta = altPlayerPayoff.utility1 - payoff.utility1;
  const playerCostDelta = altPlayerPayoff.cost1 - payoff.cost1;
  const playerImproves = altPlayerPayoff.utility1 > payoff.utility1 + 1e-9;

  const oppUtilityDelta = altOpponentPayoff.utility2 - payoff.utility2;
  const oppCostDelta = altOpponentPayoff.cost2 - payoff.cost2;
  const oppImproves = altOpponentPayoff.utility2 > payoff.utility2 + 1e-9;

  const pFrom = rowLabels[safeRow] ?? `Route ${safeRow + 1}`;
  const pTo = rowLabels[altRow] ?? `Route ${altRow + 1}`;
  const oFrom = colLabels[safeCol] ?? `Route ${safeCol + 1}`;
  const oTo = colLabels[altCol] ?? `Route ${altCol + 1}`;

  const playerDeviation: UnilateralDeviationCheck = {
    actor: 'player',
    actorLabel: playerName,
    fromChoice: safeRow,
    toChoice: altRow,
    fromStrategyLabel: pFrom,
    toStrategyLabel: pTo,
    fromUtility: payoff.utility1,
    toUtility: altPlayerPayoff.utility1,
    fromCostMin: payoff.cost1,
    toCostMin: altPlayerPayoff.cost1,
    utilityDelta: playerUtilityDelta,
    costDeltaMin: playerCostDelta,
    improvesPayoff: playerImproves,
    resultingCell: { row: altRow, col: safeCol },
    summary: playerImproves
      ? `Si vous changez seul vers ${pTo} (IA reste sur ${oFrom}) : trajet de ${payoff.cost1} min à ${altPlayerPayoff.cost1} min (+${playerUtilityDelta}).`
      : `Si vous changez seul vers ${pTo} (IA reste sur ${oFrom}) : trajet rallongé de ${payoff.cost1} min à ${altPlayerPayoff.cost1} min (${playerUtilityDelta}).`,
  };

  const opponentDeviation: UnilateralDeviationCheck = {
    actor: 'opponent',
    actorLabel: opponentName,
    fromChoice: safeCol,
    toChoice: altCol,
    fromStrategyLabel: oFrom,
    toStrategyLabel: oTo,
    fromUtility: payoff.utility2,
    toUtility: altOpponentPayoff.utility2,
    fromCostMin: payoff.cost2,
    toCostMin: altOpponentPayoff.cost2,
    utilityDelta: oppUtilityDelta,
    costDeltaMin: oppCostDelta,
    improvesPayoff: oppImproves,
    resultingCell: { row: safeRow, col: altCol },
    summary: oppImproves
      ? `Si l'IA change seule vers ${oTo} (vous restez sur ${pFrom}) : l'IA passe de ${payoff.cost2} min à ${altOpponentPayoff.cost2} min (+${oppUtilityDelta}).`
      : `Si l'IA change seule vers ${oTo} (vous restez sur ${pFrom}) : l'IA passe de ${payoff.cost2} min à ${altOpponentPayoff.cost2} min (${oppUtilityDelta}).`,
  };

  const isPlayerBestResponse = matrixAnalysis.bestResponses1[safeCol]!.includes(safeRow);
  const isOpponentBestResponse = matrixAnalysis.bestResponses2[safeRow]!.includes(safeCol);
  const isPureNashFromEngine = matrixAnalysis.pureNashCells.some(
    (cell) => cell.row === safeRow && cell.col === safeCol
  );
  // Mathematical definition check: no unilateral profitable deviation for either player
  const isPureNash = isPureNashFromEngine && !playerImproves && !oppImproves;

  const stabilityVerdict = isPureNash
    ? `Équilibre de Nash Pur : ni vous ni l'IA ne gagnez à changer de voie tout seul.`
    : `Instable (pas un équilibre) : ${
        playerImproves && oppImproves
          ? 'les deux pilotes peuvent gagner en changeant de voie seuls.'
          : playerImproves
            ? 'vous pouvez améliorer votre temps en changeant de voie seul.'
            : "l'IA peut améliorer son temps en changeant de voie seule."
      }`;

  return {
    row: safeRow,
    col: safeCol,
    playerStrategyLabel: pFrom,
    opponentStrategyLabel: oFrom,
    payoff,
    isPlayerBestResponse,
    isOpponentBestResponse,
    isPureNash,
    playerDeviation,
    opponentDeviation,
    stabilityVerdict,
  };
}

/**
 * Pure analytical engine transforming simulation decisions + gameTheoryEngine math
 * into structured, verifiable educational reports.
 */
export class LearningAnalyzer {
  public analyzeMission1(
    splitRecords: readonly SplitDecisionRecord[],
    summary: RaceSummary
  ): PureNashMissionReport {
    const cfg = MISSIONS[1];
    const matrixAnalysis = analyzePureNash2x2(MISSION_1_MATRIX);
    const playerName = 'Vous (Pilote 1)';
    const opponentName = 'Peloton IA (Pilote 2)';

    const allPureNashProfiles = matrixAnalysis.pureNashCells.map((cell) =>
      analyzePureNashProfile2x2(
        MISSION_1_MATRIX,
        matrixAnalysis,
        cell.row,
        cell.col,
        cfg.routeLabels,
        cfg.aiLabels,
        playerName,
        opponentName
      )
    );

    const resolvedRecords: SplitDecisionRecord[] =
      splitRecords.length > 0
        ? [...splitRecords]
        : summary.splitChoices.map((pChoice, idx) => {
            const aChoice = summary.aiSplitChoices[idx] ?? (pChoice === 0 ? 1 : 0);
            return {
              splitIdx: idx,
              playerChoice: pChoice,
              opponentChoice: aChoice,
              playerLabel: cfg.routeLabels[pChoice] ?? `Route ${pChoice + 1}`,
              opponentLabel: cfg.aiLabels[aChoice] ?? `Route ${aChoice + 1}`,
              rivalsOnSameBranch: pChoice === aChoice ? 3 : 1,
              totalRivals: Math.max(1, summary.totalRacers - 1),
            };
          });

    const splitAnalyses: PureNashSplitAnalysis[] = resolvedRecords.map((record) => ({
      splitIdx: record.splitIdx,
      record,
      profile: analyzePureNashProfile2x2(
        MISSION_1_MATRIX,
        matrixAnalysis,
        record.playerChoice,
        record.opponentChoice,
        cfg.routeLabels,
        cfg.aiLabels,
        playerName,
        opponentName
      ),
    }));

    const equilibriaHitCount = splitAnalyses.filter((s) => s.profile.isPureNash).length;

    const noteOnWinningVsEquilibrium = summary.playerWon
      ? equilibriaHitCount === splitAnalyses.length && splitAnalyses.length > 0
        ? '1er au chrono et équilibre atteint : aucun pilote ne pouvait améliorer son sort en changeant seul.'
        : 'Gagner la course ne suffit pas à définir un équilibre de Nash : seule l’absence de gain à changer seul compte.'
      : equilibriaHitCount > 0
        ? 'Même sans finir 1er (ex. Rive Sud vs Autoroute : -10 vs -7), cette situation reste un équilibre de Nash pur car changer seul vous ralentirait (-14) !'
        : 'Vous avez croisé le trafic principal : prendre la voie libre opposée crée la stabilité.';

    return {
      concept: 'pure_nash',
      missionId: 1,
      playerName,
      opponentName,
      rowLabels: cfg.routeLabels,
      colLabels: cfg.aiLabels,
      matrix: MISSION_1_MATRIX,
      matrixAnalysis,
      allPureNashProfiles,
      splitAnalyses,
      equilibriaHitCount,
      totalSplits: splitAnalyses.length,
      raceWon: summary.playerWon,
      goalMet: summary.goalMet,
      noteOnWinningVsEquilibrium,
    };
  }

  /**
   * Analyzer for Mission 2 (Mixed Nash Equilibrium).
   * Explicitly guards against treating a small sample (e.g., 3 splits) as proof of a mixed strategy.
   */
  public analyzeMission2(
    splitRecords: readonly SplitDecisionRecord[],
    summary: RaceSummary
  ): MixedNashMissionReport {
    const cfg = MISSIONS[2];
    const matrixAnalysis = analyzePureNash2x2(MISSION_2_MATRIX);
    const solution = solveMixedNash2x2(MISSION_2_MATRIX);
    const counts: [number, number] = [0, 0];
    const aiCounts: [number, number] = [0, 0];

    const resolvedRecords: SplitDecisionRecord[] =
      splitRecords.length > 0
        ? [...splitRecords]
        : summary.splitChoices.map((pChoice, idx) => {
            const aChoice = summary.aiSplitChoices[idx] ?? 0;
            return {
              splitIdx: idx,
              playerChoice: pChoice,
              opponentChoice: aChoice,
              playerLabel: cfg.routeLabels[pChoice] ?? `Route ${pChoice + 1}`,
              opponentLabel: cfg.aiLabels[aChoice] ?? `AI ${aChoice + 1}`,
              rivalsOnSameBranch: pChoice === aChoice ? 2 : 1,
              totalRivals: Math.max(1, summary.totalRacers - 1),
            };
          });

    for (const r of resolvedRecords) {
      if (r.playerChoice === 0) counts[0]++;
      else counts[1]++;
      if (r.opponentChoice === 0) aiCounts[0]++;
      else aiCounts[1]++;
    }

    const sampleSize = resolvedRecords.length;
    const observedPlayerFreqA = sampleSize > 0 ? counts[0] / sampleSize : 0;
    const sampleTooSmallForMixedProof = sampleSize < 5;

    return {
      concept: 'mixed_nash',
      missionId: 2,
      playerName: 'Vous (Pilote 1)',
      opponentName: 'Rivaux Adaptatifs (Pilote 2)',
      rowLabels: cfg.routeLabels,
      colLabels: cfg.aiLabels,
      matrix: MISSION_2_MATRIX,
      matrixAnalysis,
      solution,
      observedPlayerCounts: counts,
      observedAiCounts: aiCounts,
      observedPlayerFreqA,
      sampleSize,
      sampleTooSmallForMixedProof,
      splitRecords: resolvedRecords,
      indifferenceNote: sampleTooSmallForMixedProof
        ? `Une course de ${sampleSize} bifurcations est trop courte pour prouver une stratégie mixte, mais varier vos choix empêche déjà l'IA de vous bloquer.`
        : `Sur ${sampleSize} choix, votre fréquence (${Math.round(observedPlayerFreqA * 100)}%) se rapproche de la cible théorique p* = ${Math.round(solution.playerProbA * 100)}%.`,
    };
  }

  /**
   * Analyzer for Mission 3 (Strict Dominance / IESDS).
   * Runs real iterative elimination using checkStrictDominance & findStrictlyDominatedInSubgame.
   */
  public analyzeMission3(
    splitRecords: readonly SplitDecisionRecord[],
    summary: RaceSummary
  ): DominanceMissionReport {
    const cfg = MISSIONS[3];
    const activeRows = [0, 1, 2];
    const activeCols = [0, 1, 2];
    const eliminationSteps: DominanceEliminationStep[] = [];

    const resolvedRecords: SplitDecisionRecord[] =
      splitRecords.length > 0
        ? [...splitRecords]
        : summary.splitChoices.map((pChoice, idx) => {
            const aChoice = summary.aiSplitChoices[idx] ?? (idx === 0 ? 2 : 1);
            return {
              splitIdx: idx,
              playerChoice: pChoice,
              opponentChoice: aChoice,
              playerLabel: cfg.routeLabels[pChoice] ?? `Route ${pChoice + 1}`,
              opponentLabel: cfg.aiLabels[aChoice] ?? `Wave ${aChoice + 1}`,
              rivalsOnSameBranch: 1,
              totalRivals: Math.max(1, summary.totalRacers - 1),
            };
          });

    let round = 1;
    while (activeRows.length > 1 || activeCols.length > 1) {
      const candidates = findStrictlyDominatedInSubgame(
        MISSION_3_MATRIX,
        activeRows,
        activeCols,
        cfg.routeLabels,
        cfg.aiLabels
      );
      if (candidates.length === 0) break;

      const first = candidates[0]!;
      const validation = checkStrictDominance(
        MISSION_3_MATRIX,
        activeRows,
        activeCols,
        first.side,
        first.index,
        cfg.routeLabels,
        cfg.aiLabels
      );

      if (first.side === 'player') {
        const idx = activeRows.indexOf(first.index);
        if (idx >= 0) activeRows.splice(idx, 1);
      } else {
        const idx = activeCols.indexOf(first.index);
        if (idx >= 0) activeCols.splice(idx, 1);
      }

      const labels = first.side === 'player' ? cfg.routeLabels : cfg.aiLabels;
      eliminationSteps.push({
        round,
        side: first.side,
        eliminatedIndex: first.index,
        eliminatedLabel: labels[first.index] ?? `Option ${first.index + 1}`,
        dominatedByIndex: first.dominatedByIndex,
        dominatedByLabel: labels[first.dominatedByIndex] ?? `Option ${first.dominatedByIndex + 1}`,
        remainingRows: [...activeRows],
        remainingCols: [...activeCols],
        validation,
      });

      round++;
    }

    return {
      concept: 'strict_dominance',
      missionId: 3,
      playerName: 'Vous (Pilote 1)',
      opponentName: 'Vagues de Trafic',
      rowLabels: cfg.routeLabels,
      colLabels: cfg.aiLabels,
      matrix: MISSION_3_MATRIX,
      eliminationSteps,
      survivingPlayerIndex: activeRows.length === 1 ? activeRows[0]! : null,
      survivingOpponentIndex: activeCols.length === 1 ? activeCols[0]! : null,
      playerHitDominatedCount: resolvedRecords.filter((r) => r.playerChoice === 2).length,
      playerHitSurvivorCount: resolvedRecords.filter((r) => r.playerChoice === 1).length,
      splitRecords: resolvedRecords,
    };
  }

  /**
   * Analyzer for Mission 4 (Pareto Optimality vs Nash Trap).
   */
  public analyzeMission4(
    splitRecords: readonly SplitDecisionRecord[],
    summary: RaceSummary
  ): ParetoMissionReport {
    const cfg = MISSIONS[4];
    const configs = buildParetoCityConfigs();
    const resolvedRecords: SplitDecisionRecord[] =
      splitRecords.length > 0
        ? [...splitRecords]
        : summary.splitChoices.map((pChoice, idx) => {
            const aChoice = summary.aiSplitChoices[idx] ?? 0;
            return {
              splitIdx: idx,
              playerChoice: pChoice,
              opponentChoice: aChoice,
              playerLabel: cfg.routeLabels[pChoice] ?? `Route ${pChoice + 1}`,
              opponentLabel: aChoice === 1 ? 'Balanced Ring (B)' : 'Expressway (E)',
              rivalsOnSameBranch: pChoice === aChoice ? 3 : 1,
              totalRivals: Math.max(1, summary.totalRacers - 1),
            };
          });

    const observedConfigIds = resolvedRecords.map((r) => {
      const c1 = r.playerChoice === 1 ? 'B' : 'E';
      const c2 = r.opponentChoice === 1 ? 'B' : 'E';
      const c3 = r.rivalsOnSameBranch >= 3 && r.playerChoice === 1 ? 'B' : r.opponentChoice === 1 && r.playerChoice === 1 ? 'B' : 'E';
      return `${c1}${c2}${c3}`;
    });

    const paretoOptimalConfigs = configs.filter((c) => c.isParetoOptimal);
    const bestCollectiveConfig =
      [...paretoOptimalConfigs].sort((a, b) => a.totalCost - b.totalCost)[0] ?? null;

    return {
      concept: 'pareto_optimality',
      missionId: 4,
      playerName: 'Vous (Pilote 1)',
      routeLabels: cfg.routeLabels,
      configs,
      nashTrapConfig: configs.find((c) => c.isNash && !c.isParetoOptimal) ?? null,
      paretoOptimalConfigs,
      bestCollectiveConfig,
      playerBalancedCount: resolvedRecords.filter((r) => r.playerChoice === 1).length,
      playerExpressCount: resolvedRecords.filter((r) => r.playerChoice === 0).length,
      observedConfigIds,
      splitRecords: resolvedRecords,
    };
  }

  public analyzeMission(
    missionId: MissionId,
    splitRecords: readonly SplitDecisionRecord[],
    summary: RaceSummary
  ): MissionAnalysisReport {
    switch (missionId) {
      case 1:
        return this.analyzeMission1(splitRecords, summary);
      case 2:
        return this.analyzeMission2(splitRecords, summary);
      case 3:
        return this.analyzeMission3(splitRecords, summary);
      case 4:
        return this.analyzeMission4(splitRecords, summary);
    }
  }
}
