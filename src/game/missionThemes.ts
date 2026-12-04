import type { CarColorKey } from '../engine/PixelSprites';
import type { MissionId } from '../types/game';

export interface MissionVisualTheme {
  id: MissionId;
  artworkUrl: string;
  difficultyLabel: 'Facile' | 'Moyen' | 'Difficile' | 'Expert';
  difficultyLevel: 1 | 2 | 3 | 4;
  accentHex: string;
  secondaryHex: string;
  badgeBg: string;
  opponentSummary: string;
  expectedChallenge: string;
  skyTopRGB: [number, number, number];
  skyBottomRGB: [number, number, number];
  sunRGB: [number, number, number];
  horizonFogRGB: [number, number, number];
  horizonLineRGB: [number, number, number];
}

export const MISSION_THEMES: Record<MissionId, MissionVisualTheme> = {
  1: {
    id: 1,
    artworkUrl: '/art/mission-1.jpg',
    difficultyLabel: 'Facile',
    difficultyLevel: 1,
    accentHex: '#22d3ee',
    secondaryHex: '#fb923c',
    badgeBg: 'rgba(34, 211, 238, 0.16)',
    opponentSummary: 'Peloton de 5 IA (Réponse Optimale & Fonceur Égoïste)',
    expectedChallenge: 'Choisir la voie libre opposée au trafic sur 3 bifurcations.',
    skyTopRGB: [8, 20, 46],
    skyBottomRGB: [38, 82, 124],
    sunRGB: [255, 190, 95],
    horizonFogRGB: [28, 66, 98],
    horizonLineRGB: [56, 189, 248],
  },
  2: {
    id: 2,
    artworkUrl: '/art/mission-2.jpg',
    difficultyLabel: 'Moyen',
    difficultyLevel: 2,
    accentHex: '#a855f7',
    secondaryHex: '#38bdf8',
    badgeBg: 'rgba(168, 85, 247, 0.18)',
    opponentSummary: 'Chasseur Adaptatif & Stratège Mixte',
    expectedChallenge: 'Varier vos trajectoires pour empêcher l’IA de vous prédire.',
    skyTopRGB: [18, 12, 48],
    skyBottomRGB: [62, 36, 118],
    sunRGB: [192, 132, 252],
    horizonFogRGB: [44, 34, 96],
    horizonLineRGB: [168, 85, 247],
  },
  3: {
    id: 3,
    artworkUrl: '/art/mission-3.jpg',
    difficultyLabel: 'Difficile',
    difficultyLevel: 3,
    accentHex: '#fb923c',
    secondaryHex: '#f43f5e',
    badgeBg: 'rgba(251, 146, 60, 0.18)',
    opponentSummary: '3 vagues de trafic + Fonceur piégé dans R3',
    expectedChallenge: 'Identifier et esquiver le Vieux Tunnel R3 toujours saturé.',
    skyTopRGB: [32, 10, 22],
    skyBottomRGB: [106, 38, 42],
    sunRGB: [251, 146, 60],
    horizonFogRGB: [72, 32, 42],
    horizonLineRGB: [251, 113, 133],
  },
  4: {
    id: 4,
    artworkUrl: '/art/mission-4.jpg',
    difficultyLabel: 'Expert',
    difficultyLevel: 4,
    accentHex: '#4ade80',
    secondaryHex: '#38bdf8',
    badgeBg: 'rgba(74, 222, 128, 0.16)',
    opponentSummary: 'Navette, Cargo & Fonceurs sur l’Autoroute E',
    expectedChallenge: 'Arbitrer entre vitesse égoïste et fluidité collective.',
    skyTopRGB: [6, 22, 34],
    skyBottomRGB: [22, 74, 88],
    sunRGB: [74, 222, 128],
    horizonFogRGB: [20, 58, 72],
    horizonLineRGB: [74, 222, 128],
  },
};

export interface GarageLivery {
  id: CarColorKey;
  name: string;
  tagline: string;
  previewHex: string;
  topSpeedLabel: string;
  handlingLabel: string;
}

export const GARAGE_LIVERIES: readonly GarageLivery[] = [
  {
    id: 'red',
    name: 'Rouge Corsa GT',
    tagline: 'Superbe carrosserie rouge racing à reflets nocturnes',
    previewHex: '#ef4444',
    topSpeedLabel: '195 km/h',
    handlingLabel: 'Précision Pro',
  },
  {
    id: 'player',
    name: 'Cyan Apex GT',
    tagline: 'Châssis officiel Gridlock — équilibre aérodynamique',
    previewHex: '#22d3ee',
    topSpeedLabel: '195 km/h',
    handlingLabel: 'Précision Pro',
  },
  {
    id: 'amber',
    name: 'Solaris Sunset',
    tagline: 'Livrée ambre haute visibilité pour autoroute estivale',
    previewHex: '#f59e0b',
    topSpeedLabel: '195 km/h',
    handlingLabel: 'Précision Pro',
  },
  {
    id: 'violet',
    name: 'Néon Nocturne',
    tagline: 'Finition violette électrique inspirée des circuits de nuit',
    previewHex: '#a855f7',
    topSpeedLabel: '195 km/h',
    handlingLabel: 'Précision Pro',
  },
  {
    id: 'emerald',
    name: 'Émeraude Flow',
    tagline: 'Teinte fluide optimisée pour la Rocade Pareto',
    previewHex: '#10b981',
    topSpeedLabel: '195 km/h',
    handlingLabel: 'Précision Pro',
  },
];

const GARAGE_STORAGE_KEY = 'gridlock_garage_livery_v1';

export function loadSavedLivery(): CarColorKey {
  try {
    const val = window.localStorage.getItem(GARAGE_STORAGE_KEY);
    if (val === 'red' || val === 'player' || val === 'amber' || val === 'violet' || val === 'emerald') {
      return val;
    }
  } catch {
    // Ignore storage issues
  }
  return 'red';
}

export function saveLivery(key: CarColorKey): void {
  try {
    window.localStorage.setItem(GARAGE_STORAGE_KEY, key);
  } catch {
    // Ignore storage issues
  }
}
