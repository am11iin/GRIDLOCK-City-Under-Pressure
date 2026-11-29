import type {
  DominanceValidation,
  MixedNashSolution,
  ParetoConfig,
  PayoffPair,
  Strategy2x2Analysis,
} from '../types/game';

/**
 * Converts travel time cost (minutes) into utility: u = -cost.
 */
export function costToUtility(cost: number): number {
  return -cost;
}

export function makePayoffPair(cost1: number, cost2: number): PayoffPair {
  return {
    cost1,
    cost2,
    utility1: costToUtility(cost1),
    utility2: costToUtility(cost2),
  };
}

/**
 * Computes exact best responses and all Pure Nash Equilibria for an arbitrary 2x2 payoff matrix.
 * A profile (i*, j*) is a Pure Nash Equilibrium iff i* in BR1(j*) AND j* in BR2(i*).
 */
export function analyzePureNash2x2(
  matrix: readonly [readonly [PayoffPair, PayoffPair], readonly [PayoffPair, PayoffPair]]
): Strategy2x2Analysis {
  const bestResponses1: [number[], number[]] = [[], []];
  for (let col = 0; col < 2; col++) {
    const u0 = matrix[0]![col]!.utility1;
    const u1 = matrix[1]![col]!.utility1;
    const maxU = Math.max(u0, u1);
    if (Math.abs(u0 - maxU) < 1e-9) bestResponses1[col]!.push(0);
    if (Math.abs(u1 - maxU) < 1e-9) bestResponses1[col]!.push(1);
  }

  const bestResponses2: [number[], number[]] = [[], []];
  for (let row = 0; row < 2; row++) {
    const u0 = matrix[row]![0]!.utility2;
    const u1 = matrix[row]![1]!.utility2;
    const maxU = Math.max(u0, u1);
    if (Math.abs(u0 - maxU) < 1e-9) bestResponses2[row]!.push(0);
    if (Math.abs(u1 - maxU) < 1e-9) bestResponses2[row]!.push(1);
  }

  const pureNashCells: Array<{ row: number; col: number }> = [];
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 2; col++) {
      if (bestResponses1[col]!.includes(row) && bestResponses2[row]!.includes(col)) {
        pureNashCells.push({ row, col });
      }
    }
  }

  return { bestResponses1, bestResponses2, pureNashCells };
}

/**
 * Computes expected utility (and expected travel-time cost) for any mixed pair (p, q) in a 2x2 game.
 * p = P(Player chooses row 0), q = P(AI chooses col 0).
 */
export function expectedPayoff2x2(
  matrix: readonly [readonly [PayoffPair, PayoffPair], readonly [PayoffPair, PayoffPair]],
  p: number,
  q: number
): { utility1: number; utility2: number; cost1: number; cost2: number } {
  const p0 = p;
  const p1 = 1 - p;
  const q0 = q;
  const q1 = 1 - q;

  const u1 =
    p0 * q0 * matrix[0][0].utility1 +
    p0 * q1 * matrix[0][1].utility1 +
    p1 * q0 * matrix[1][0].utility1 +
    p1 * q1 * matrix[1][1].utility1;

  const u2 =
    p0 * q0 * matrix[0][0].utility2 +
    p0 * q1 * matrix[0][1].utility2 +
    p1 * q0 * matrix[1][0].utility2 +
    p1 * q1 * matrix[1][1].utility2;

  return {
    utility1: u1,
    utility2: u2,
    cost1: -u1,
    cost2: -u2,
  };
}

/**
 * Solves for the Mixed Nash Equilibrium of a 2x2 game via the Indifference Condition:
 *   u1(row 0, q*) = u1(row 1, q*)  and  u2(p*, col 0) = u2(p*, col 1).
 */
export function solveMixedNash2x2(
  matrix: readonly [readonly [PayoffPair, PayoffPair], readonly [PayoffPair, PayoffPair]]
): MixedNashSolution {
  const a11 = matrix[0][0].utility1;
  const a12 = matrix[0][1].utility1;
  const a21 = matrix[1][0].utility1;
  const a22 = matrix[1][1].utility1;

  const denomQ = a11 - a12 - a21 + a22;
  const qStar = denomQ !== 0 ? (a22 - a12) / denomQ : 0.5;

  const b11 = matrix[0][0].utility2;
  const b12 = matrix[0][1].utility2;
  const b21 = matrix[1][0].utility2;
  const b22 = matrix[1][1].utility2;

  const denomP = b11 - b21 - b12 + b22;
  const pStar = denomP !== 0 ? (b22 - b21) / denomP : 0.5;

  const existsInterior = pStar > 0 && pStar < 1 && qStar > 0 && qStar < 1;

  const u1Row0 = qStar * a11 + (1 - qStar) * a12;
  const u1Row1 = qStar * a21 + (1 - qStar) * a22;
  const u2Col0 = pStar * b11 + (1 - pStar) * b21;
  const u2Col1 = pStar * b12 + (1 - pStar) * b22;
  const eq = expectedPayoff2x2(matrix, pStar, qStar);

  return {
    existsInterior,
    playerProbA: pStar,
    aiProbA: qStar,
    expectedUtility1: eq.utility1,
    expectedUtility2: eq.utility2,
    expectedCost1: eq.cost1,
    expectedCost2: eq.cost2,
    u1GivenAiEqRow0: u1Row0,
    u1GivenAiEqRow1: u1Row1,
    u2GivenPlayerEqCol0: u2Col0,
    u2GivenPlayerEqCol1: u2Col1,
  };
}

/**
 * Checks whether a candidate strategy is STRICTLY DOMINATED in the currently active subgame.
 * Definition: Strategy s_i is strictly dominated iff there exists another active strategy s'_i
 * such that u_i(s'_i, s_{-i}) > u_i(s_i, s_{-i}) for EVERY active opponent strategy s_{-i}.
 * Never uses average payoffs.
 */
export function checkStrictDominance(
  matrix: readonly (readonly PayoffPair[])[],
  activeRows: readonly number[],
  activeCols: readonly number[],
  side: 'player' | 'ai',
  targetIndex: number,
  rowLabels: readonly string[],
  colLabels: readonly string[]
): DominanceValidation {
  if (side === 'player') {
    if (!activeRows.includes(targetIndex)) {
      return {
        isStrictlyDominated: false,
        dominatedByIndex: null,
        dominatedByLabel: null,
        reason: 'Route already eliminated.',
        counterExampleOpponentIdx: null,
      };
    }
    if (activeRows.length <= 1) {
      return {
        isStrictlyDominated: false,
        dominatedByIndex: null,
        dominatedByLabel: null,
        reason: 'Only one route remains for you.',
        counterExampleOpponentIdx: null,
      };
    }

    for (const candidateRow of activeRows) {
      if (candidateRow === targetIndex) continue;
      let dominatesAll = true;
      for (const col of activeCols) {
        const uCand = matrix[candidateRow]![col]!.utility1;
        const uTarg = matrix[targetIndex]![col]!.utility1;
        if (!(uCand > uTarg)) {
          dominatesAll = false;
          break;
        }
      }
      if (dominatesAll) {
        return {
          isStrictlyDominated: true,
          dominatedByIndex: candidateRow,
          dominatedByLabel: rowLabels[candidateRow] ?? `Route ${candidateRow + 1}`,
          reason: `${rowLabels[candidateRow]} gives strictly higher utility (lower travel time) than ${rowLabels[targetIndex]} against EVERY remaining AI strategy.`,
          counterExampleOpponentIdx: null,
        };
      }
    }

    // Find a concrete counterexample showing why targetIndex is NOT strictly dominated
    let bestCounterCol: number | null = null;
    for (const candidateRow of activeRows) {
      if (candidateRow === targetIndex) continue;
      for (const col of activeCols) {
        if (matrix[targetIndex]![col]!.utility1 >= matrix[candidateRow]![col]!.utility1) {
          bestCounterCol = col;
          break;
        }
      }
      if (bestCounterCol !== null) break;
    }

    const colName = bestCounterCol !== null ? colLabels[bestCounterCol] ?? 'an opponent choice' : 'one case';
    return {
      isStrictlyDominated: false,
      dominatedByIndex: null,
      dominatedByLabel: null,
      reason: `Not strictly dominated! Even if its average looks worse, ${rowLabels[targetIndex]} still wins or ties against ${colName}.`,
      counterExampleOpponentIdx: bestCounterCol,
    };
  }

  // AI column strict dominance check
  if (!activeCols.includes(targetIndex) || activeCols.length <= 1) {
    return {
      isStrictlyDominated: false,
      dominatedByIndex: null,
      dominatedByLabel: null,
      reason: 'Cannot eliminate this opponent strategy.',
      counterExampleOpponentIdx: null,
    };
  }

  for (const candidateCol of activeCols) {
    if (candidateCol === targetIndex) continue;
    let dominatesAll = true;
    for (const row of activeRows) {
      const uCand = matrix[row]![candidateCol]!.utility2;
      const uTarg = matrix[row]![targetIndex]!.utility2;
      if (!(uCand > uTarg)) {
        dominatesAll = false;
        break;
      }
    }
    if (dominatesAll) {
      return {
        isStrictlyDominated: true,
        dominatedByIndex: candidateCol,
        dominatedByLabel: colLabels[candidateCol] ?? `AI ${candidateCol + 1}`,
        reason: `${colLabels[candidateCol]} strictly beats ${colLabels[targetIndex]} for the AI across ALL remaining player routes.`,
        counterExampleOpponentIdx: null,
      };
    }
  }

  let bestCounterRow: number | null = null;
  for (const candidateCol of activeCols) {
    if (candidateCol === targetIndex) continue;
    for (const row of activeRows) {
      if (matrix[row]![targetIndex]!.utility2 >= matrix[row]![candidateCol]!.utility2) {
        bestCounterRow = row;
        break;
      }
    }
    if (bestCounterRow !== null) break;
  }

  const rowName = bestCounterRow !== null ? rowLabels[bestCounterRow] ?? 'a player route' : 'one route';
  return {
    isStrictlyDominated: false,
    dominatedByIndex: null,
    dominatedByLabel: null,
    reason: `Not strictly dominated yet! Against ${rowName}, ${colLabels[targetIndex]} still beats or ties alternatives.`,
    counterExampleOpponentIdx: bestCounterRow,
  };
}

/**
 * Finds all currently strictly dominated strategies in the active subgame.
 */
export function findStrictlyDominatedInSubgame(
  matrix: readonly (readonly PayoffPair[])[],
  activeRows: readonly number[],
  activeCols: readonly number[],
  rowLabels: readonly string[],
  colLabels: readonly string[]
): Array<{ side: 'player' | 'ai'; index: number; dominatedByIndex: number }> {
  const result: Array<{ side: 'player' | 'ai'; index: number; dominatedByIndex: number }> = [];
  for (const r of activeRows) {
    const res = checkStrictDominance(matrix, activeRows, activeCols, 'player', r, rowLabels, colLabels);
    if (res.isStrictlyDominated && res.dominatedByIndex !== null) {
      result.push({ side: 'player', index: r, dominatedByIndex: res.dominatedByIndex });
    }
  }
  for (const c of activeCols) {
    const res = checkStrictDominance(matrix, activeRows, activeCols, 'ai', c, rowLabels, colLabels);
    if (res.isStrictlyDominated && res.dominatedByIndex !== null) {
      result.push({ side: 'ai', index: c, dominatedByIndex: res.dominatedByIndex });
    }
  }
  return result;
}

/**
 * Evaluates all 8 configurations of the 3-driver city traffic game for Mission 04:
 * - Negative travel time utilities u = (-t1, -t2, -t3)
 * - Exact Pareto dominance: u dominates v iff forall i: u[i] >= v[i] AND exists j: u[j] > v[j]
 * - Pure Nash equilibrium check: no single driver reduces their travel time by switching route alone.
 */
export function buildParetoCityConfigs(): ParetoConfig[] {
  const branches: Array<'E' | 'B'> = ['E', 'B'];
  const raw: Array<{
    id: string;
    choices: ['E' | 'B', 'E' | 'B', 'E' | 'B'];
    costs: [number, number, number];
  }> = [];

  const computeCosts = (c1: 'E' | 'B', c2: 'E' | 'B', c3: 'E' | 'B'): [number, number, number] => {
    const kE = (c1 === 'E' ? 1 : 0) + (c2 === 'E' ? 1 : 0) + (c3 === 'E' ? 1 : 0);
    const jam = 3 * kE;
    const t1 = (c1 === 'E' ? 4 : 8) + jam;
    const t2 = (c2 === 'E' ? 5 : 9) + jam;
    const t3 = (c3 === 'E' ? 6 : 10) + jam;
    return [t1, t2, t3];
  };

  for (const c1 of branches) {
    for (const c2 of branches) {
      for (const c3 of branches) {
        raw.push({
          id: `${c1}${c2}${c3}`,
          choices: [c1, c2, c3],
          costs: computeCosts(c1, c2, c3),
        });
      }
    }
  }

  const costMap = new Map(raw.map((r) => [r.id, r.costs]));

  const paretoDominates = (uA: readonly [number, number, number], uB: readonly [number, number, number]): boolean => {
    let atLeastAsGood = true;
    let strictlyBetter = false;
    for (let i = 0; i < 3; i++) {
      if (uA[i]! < uB[i]!) {
        atLeastAsGood = false;
        break;
      }
      if (uA[i]! > uB[i]!) {
        strictlyBetter = true;
      }
    }
    return atLeastAsGood && strictlyBetter;
  };

  return raw.map((item) => {
    const utilities: [number, number, number] = [
      costToUtility(item.costs[0]),
      costToUtility(item.costs[1]),
      costToUtility(item.costs[2]),
    ];

    // Check Nash stability across all 3 drivers
    let isNash = true;
    for (let i = 0; i < 3; i++) {
      const altChoices = [...item.choices] as ['E' | 'B', 'E' | 'B', 'E' | 'B'];
      altChoices[i] = item.choices[i] === 'E' ? 'B' : 'E';
      const altCosts = costMap.get(altChoices.join(''))!;
      if (costToUtility(altCosts[i]!) > utilities[i]!) {
        isNash = false;
        break;
      }
    }

    // Check Pareto optimality against every other configuration
    const dominatedByLabels: string[] = [];
    for (const other of raw) {
      if (other.id === item.id) continue;
      const otherU: [number, number, number] = [
        costToUtility(other.costs[0]),
        costToUtility(other.costs[1]),
        costToUtility(other.costs[2]),
      ];
      if (paretoDominates(otherU, utilities)) {
        dominatedByLabels.push(other.choices.join('-'));
      }
    }

    return {
      id: item.id,
      choices: item.choices,
      label: item.choices.join('-'),
      costs: item.costs,
      utilities,
      totalCost: item.costs[0] + item.costs[1] + item.costs[2],
      isNash,
      isParetoOptimal: dominatedByLabels.length === 0,
      dominatedByLabels,
    };
  });
}
