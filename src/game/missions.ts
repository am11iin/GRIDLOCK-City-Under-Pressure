import type { MissionConfig, MissionId, PayoffPair } from '../types/game';
import { makePayoffPair } from './gameTheoryEngine';

export const MISSIONS: Record<MissionId, MissionConfig> = {
  1: {
    id: 1,
    code: '01',
    title: 'LA MEILLEURE VOIE',
    subtitle: 'Équilibre de Nash Pur — Trouvez la voie libre face au trafic',
    conceptTag: 'Nash Pur',
    branches: 2,
    roadLength: 4000,
    aiTrafficCount: 28,
    routeLabels: ['Route A : Autoroute', 'Route B : Rive Sud'],
    aiLabels: ['Route A : Autoroute', 'Route B : Rive Sud'],
    objectiveText: 'Prenez la voie opposée aux autres pilotes sur 3 bifurcations pour arriver le premier !',
    targetTimeSec: 23,
    discoveryTitle: 'Équilibre de Nash Pur découvert !',
    discoveryExperience:
      'Quand trop de pilotes foncent sur la même voie, le bouchon ralentit tout le monde (12–14 min). En vous séparant sur des voies opposées, personne n’a intérêt à changer seul.',
    discoveryTakeaway:
      'Un équilibre de Nash pur est stable : aucun pilote ne gagne à changer de voie tout seul.',
  },
  2: {
    id: 2,
    code: '02',
    title: 'TRAFIC IMPRÉVISIBLE',
    subtitle: 'Stratégie Mixte — Variez vos choix pour ne pas être bloqué',
    conceptTag: 'Nash Mixte',
    branches: 2,
    roadLength: 4200,
    aiTrafficCount: 30,
    routeLabels: ['Voie Rapide (A)', 'Avenue Latérale (B)'],
    aiLabels: ['Patrouille Rapide (A)', 'Patrouille Latérale (B)'],
    objectiveText: 'Alternez entre Voie Rapide (A) et Avenue Latérale (B) pour déjouer les rivaux adaptatifs !',
    targetTimeSec: 24,
    discoveryTitle: 'Équilibre Mixte découvert !',
    discoveryExperience:
      'Répéter toujours la même voie vous rend prévisible et facile à bloquer. Varier vos trajectoires empêche l’IA d’anticiper votre prochain virage.',
    discoveryTakeaway:
      'En mélangeant aux bonnes proportions (p* = 40% / q* = 60%), l’adversaire ne peut plus vous exploiter.',
  },
  3: {
    id: 3,
    code: '03',
    title: 'LE TUNNEL PIÉGÉ',
    subtitle: 'Dominance Stricte — Évitez le tunnel saturé et filez par Midtown',
    conceptTag: 'Dominance (IESDS)',
    branches: 3,
    roadLength: 4200,
    aiTrafficCount: 32,
    routeLabels: ['R1 : Express Nord', 'R2 : Midtown Ave', 'R3 : Vieux Tunnel'],
    aiLabels: ['C1 : Vague Tôt', 'C2 : Pic Midi', 'C3 : Convoi Tard'],
    objectiveText: 'Évitez le Vieux Tunnel rouge (R3), toujours plus lent, et visez Midtown Ave (R2) !',
    targetTimeSec: 24,
    discoveryTitle: 'Élimination par Dominance maîtrisée !',
    discoveryExperience:
      'Le Vieux Tunnel (R3) était toujours plus lent que Midtown Ave (R2), quelle que soit la vague de trafic. En supprimant les mauvaises options étape par étape, Midtown s’impose.',
    discoveryTakeaway:
      'Une route est strictement dominée si une autre la bat dans chaque scénario possible.',
  },
  4: {
    id: 4,
    code: '04',
    title: 'SAUVER LA VILLE',
    subtitle: 'Optimum de Pareto — Échappez au piège égoïste de l’Autoroute',
    conceptTag: 'Optimum de Pareto',
    branches: 2,
    roadLength: 4500,
    aiTrafficCount: 34,
    routeLabels: ['Autoroute (E)', 'Rocade Équilibrée (B)'],
    aiLabels: ['Pilote 1 (Vous)', 'Pilote 2 (Navette)', 'Pilote 3 (Cargo)'],
    objectiveText: 'Quittez l’Autoroute (E) encombrée pour fluidifier la ville sur la Rocade (B) !',
    targetTimeSec: 26,
    discoveryTitle: 'Frontière de Pareto atteinte !',
    discoveryExperience:
      'Si chacun pense uniquement à soi sur l’Autoroute (E-E-E), toute la ville bloque (42 min au total). Passer sur la Rocade (B-B-B) fait gagner du temps à tout le monde (27 min).',
    discoveryTakeaway:
      'Un équilibre de Nash peut être collectivement mauvais : la coopération débloque un meilleur résultat global.',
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
