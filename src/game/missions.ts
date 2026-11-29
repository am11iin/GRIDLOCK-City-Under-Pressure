import type { MissionConfig, MissionId, PayoffPair } from '../types/game';
import { makePayoffPair } from './gameTheoryEngine';

export const MISSIONS: Record<MissionId, MissionConfig> = {
  1: {
    id: 1,
    code: '01',
    title: 'THE BEST ROUTE',
    subtitle: 'Pure Nash Equilibrium — Find where no driver wants to switch alone',
    conceptTag: 'Pure Nash Equilibrium',
    branches: 2,
    roadLength: 4000,
    aiTrafficCount: 28,
    routeLabels: ['Route A: Expressway', 'Route B: Riverside'],
    aiLabels: ['Route A: Expressway', 'Route B: Riverside'],
    objectiveText: 'Race 5 profiled AI drivers across 3 route splits. Take the opposite clear lane to reach Downtown first!',
    targetTimeSec: 23,
    discoveryTitle: 'You Discovered Pure Nash Equilibrium!',
    discoveryExperience:
      'Whenever commuters rushed the same branch simultaneously, dense congestion slowed travel up to 12–14 min. Splitting onto opposite routes ((A, B) or (B, A)) created complete stability: neither driver could cut their commute by switching route alone.',
    discoveryTakeaway:
      'A Pure Nash Equilibrium sits at the intersection of both players’ best responses — each choice is optimal given what the other driver picked.',
  },
  2: {
    id: 2,
    code: '02',
    title: 'THE UNPREDICTABLE TRAFFIC',
    subtitle: 'Mixed Nash Equilibrium — Randomize your splits so adaptive rivals cannot predict you',
    conceptTag: 'Mixed Nash Equilibrium',
    branches: 2,
    roadLength: 4200,
    aiTrafficCount: 30,
    routeLabels: ['Fast Lane (A)', 'Side Avenue (B)'],
    aiLabels: ['Patrol Fast (A)', 'Patrol Side (B)'],
    objectiveText: 'Outsmart 5 profiled AI drivers across 3 splits. Mix between Fast Lane (A) and Side Ave (B) or get blocked!',
    targetTimeSec: 24,
    discoveryTitle: 'You Discovered Mixed Nash Equilibrium!',
    discoveryExperience:
      'Repeating the same lane every split let adaptive rivals anticipate and trap you in slow congestion (up to 11–12 min!). Mixing near p* = 40% Fast / 60% Side against q* = 60% Patrol Fast / 40% Side equalizes expected cost at 8.0 min — impossible to exploit.',
    discoveryTakeaway:
      'By the Indifference Condition, each player randomizes with probabilities that keep the opponent indifferent across all strategies in their support.',
  },
  3: {
    id: 3,
    code: '03',
    title: 'THE DOMINATED ROUTE',
    subtitle: 'Strict Dominance & IESDS — Dodge the trapped red tunnel and ride the clear corridor',
    conceptTag: 'Iterated Elimination (IESDS)',
    branches: 3,
    roadLength: 4200,
    aiTrafficCount: 32,
    routeLabels: ['R1: North Express', 'R2: Midtown Ave', 'R3: Old Tunnel'],
    aiLabels: ['C1: Early Wave', 'C2: Midday Surge', 'C3: Late Convoy'],
    objectiveText: 'Outdrive 5 AI commuters across 3-way splits! Avoid strictly dominated red Old Tunnel (R3) and hit Midtown Ave (R2).',
    targetTimeSec: 24,
    discoveryTitle: 'You Mastered Iterated Strict Dominance!',
    discoveryExperience:
      'Old Tunnel (R3) was always congested and slower than Midtown Ave (R2) regardless of the AI traffic wave. Eliminating R3 iteratively pushes rational drivers away from Late Convoy (C3), collapsing the 3×3 city grid down to the rational survivor (Midtown Ave, Midday Surge)!',
    discoveryTakeaway:
      'A strategy is strictly dominated only if another beats it in EVERY opponent column — never judge by average payoff alone!',
  },
  4: {
    id: 4,
    code: '04',
    title: 'SAVE THE CITY',
    subtitle: 'Pareto Optimality — Escape selfish Expressway jams and flow along the Balanced Ring',
    conceptTag: 'Pareto Optimality',
    branches: 2,
    roadLength: 4500,
    aiTrafficCount: 34,
    routeLabels: ['Expressway (E)', 'Balanced Ring (B)'],
    aiLabels: ['Driver 1 (You)', 'Driver 2 (Shuttle)', 'Driver 3 (Cargo)'],
    objectiveText: 'Race 5 profiled commuters across 3 splits. Escape crowded selfish Expressway (E) jams onto the Pareto Balanced Ring (B)!',
    targetTimeSec: 26,
    discoveryTitle: 'You Discovered the Pareto Frontier!',
    discoveryExperience:
      'When every driver chased the selfish Expressway (E-E-E), commuters stalled in gridlock (13, 14, 15 min — 42 min total!). Shifting onto the Balanced Ring (B) cuts total traffic cost down toward 27 min while keeping every commuter flowing.',
    discoveryTakeaway:
      'A Nash Equilibrium is stable, not necessarily efficient: selfish choices can trap a city in a Pareto-dominated jam!',
  },
};

export const MISSION_1_MATRIX: readonly [readonly [PayoffPair, PayoffPair], readonly [PayoffPair, PayoffPair]] = [
  [makePayoffPair(14, 14), makePayoffPair(7, 10)],
  [makePayoffPair(10, 7), makePayoffPair(12, 12)],
];

export const MISSION_2_MATRIX: readonly [readonly [PayoffPair, PayoffPair], readonly [PayoffPair, PayoffPair]] = [
  [makePayoffPair(12, 4), makePayoffPair(2, 10)],
  [makePayoffPair(6, 8), makePayoffPair(11, 4)],
];

export const MISSION_3_MATRIX: readonly (readonly PayoffPair[])[] = [
  [makePayoffPair(11, 5), makePayoffPair(12, 7), makePayoffPair(5, 9)],
  [makePayoffPair(8, 9), makePayoffPair(7, 5), makePayoffPair(9, 10)],
  [makePayoffPair(13, 7), makePayoffPair(10, 8), makePayoffPair(14, 4)],
];
