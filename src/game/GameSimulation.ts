import { soundEngine } from '../audio/SoundEngine';
import type { CarColorKey } from '../engine/PixelSprites';
import type {
  AiProfileId,
  LiveHudSnapshot,
  MissionId,
  RaceSummary,
  RivalStanding,
} from '../types/game';
import {
  analyzePureNash2x2,
  buildParetoCityConfigs,
  costToUtility,
  solveMixedNash2x2,
} from './gameTheoryEngine';
import {
  MISSION_1_MATRIX,
  MISSION_2_MATRIX,
  MISSION_3_MATRIX,
  MISSIONS,
} from './missions';
import {
  clamp,
  getRouteCenterX,
  getRouteHeadingAngle,
  getSplitEnvelope,
  nearestBranchAtPosition,
  SPLIT_WINDOWS,
} from './roadGeometry';

export interface InputState {
  left: boolean;
  right: boolean;
  down: boolean;
}

export interface CityVehicle {
  id: string;
  role: 'player' | 'ai' | 'ambient';
  profile?: AiProfileId;
  profileLabel?: string;
  followGap: number;
  overtakeBias: number;
  colorKey: CarColorKey;
  routeIdx: number;
  laneOffset: number;
  targetLaneOffset: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number; // radians, 0 = straight up (+Y)
  baseCruiseSpeed: number;
  braking: boolean;
  jammed: boolean;
  finished: boolean;
  finishTime: number | null;
  decidedSplits: Set<number>;
  splitChoices: number[];
}

export interface SkidMark {
  x: number;
  y: number;
  life: number;
}

export interface SparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  colorType: 'spark' | 'dust';
}

export interface SummerParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  variant: 0 | 1;
}

export interface VisualRouteHighlight {
  routeCount: 2 | 3;
  eliminatedPlayerRoutes: number[];
  redRouteIdx: number | null;
  greenRouteIdx: number | null;
  nashRouteIndices: number[];
  congestionByRoute: number[];
  selectedPlayerRoute: number;
  selectedAiRoute: number | null;
  routeEliminationAnim: Record<number, number>;
}

interface AiProfileSpec {
  id: string;
  profile: AiProfileId;
  label: string;
  colorKey: CarColorKey;
  startY: number;
  laneOffset: number;
  cruiseSpeed: number;
  followGap: number;
  overtakeBias: number;
}

const AI_PROFILE_SPECS: readonly AiProfileSpec[] = [
  {
    id: 'rival-nash',
    profile: 'best_responder',
    label: 'Réponse Optimale',
    colorKey: 'amber',
    startY: 40,
    laneOffset: 11,
    cruiseSpeed: 226,
    followGap: 24,
    overtakeBias: 0.9,
  },
  {
    id: 'rival-exploiter',
    profile: 'exploiter',
    label: 'Chasseur Adaptatif',
    colorKey: 'red',
    startY: 54,
    laneOffset: -11,
    cruiseSpeed: 222,
    followGap: 21,
    overtakeBias: 0.95,
  },
  {
    id: 'rival-mixed',
    profile: 'mixed_randomizer',
    label: 'Stratège Mixte',
    colorKey: 'violet',
    startY: 68,
    laneOffset: 10,
    cruiseSpeed: 218,
    followGap: 27,
    overtakeBias: 0.65,
  },
  {
    id: 'rival-greedy',
    profile: 'express_charger',
    label: 'Fonceur Égoïste',
    colorKey: 'white',
    startY: 82,
    laneOffset: -10,
    cruiseSpeed: 214,
    followGap: 19,
    overtakeBias: 1.0,
  },
  {
    id: 'rival-pareto',
    profile: 'pareto_navigator',
    label: 'Navigateur Pareto',
    colorKey: 'emerald',
    startY: 96,
    laneOffset: 12,
    cruiseSpeed: 220,
    followGap: 31,
    overtakeBias: 0.55,
  },
] as const;

const AMBIENT_COLORS: readonly CarColorKey[] = ['white', 'emerald', 'violet', 'red', 'amber'];

export class GameSimulation {
  public missionId: MissionId;
  public routeCount: 2 | 3;
  public roadLength: number;

  public vehicles: CityVehicle[] = [];
  public skidMarks: SkidMark[] = [];
  public sparks: SparkParticle[] = [];
  public summerParticles: SummerParticle[] = [];
  public visual: VisualRouteHighlight;

  public cameraY = 0;
  public raceActive = true;
  public raceCompleted = false;
  public elapsedSec = 0;
  public elapsedGlobal = 0;

  public currentBranchIdx = 0;
  public collisions = 0;
  public penaltySec = 0;
  public brakesUsed = 0;
  public splitChoices: number[] = [];
  public aiSplitChoices: number[] = [];
  public splitPayoffCosts: { player: number; ai: number }[] = [];

  private resolvedSplits = new Set<number>();
  private branchSpeedFactors: number[];
  private bannerText: string | null = null;
  private bannerTimer = 0;
  private penaltyFlashTimer = 0;
  private collisionCooldown = 0;
  private brakeSoundCooldown = 0;
  private skidAccum = 0;
  private dustAccum = 0;
  private wasBraking = false;
  private finishTriggered = false;
  private activeApproachSplit: number | null = null;
  private lastApproachBranch = -1;
  private playerColorKey: CarColorKey = 'player';
  private onRaceFinishCallback: ((summary: RaceSummary) => void) | null = null;
  private onApproachingSplitCallback: ((splitIdx: number, currentBranchIdx: number) => void) | null = null;
  private onLeaveApproachCallback: (() => void) | null = null;
  private onSplitResolvedCallback:
    | ((event: {
        splitIdx: number;
        playerChoice: number;
        opponentChoice: number;
        rivalsOnSameBranch: number;
        totalRivals: number;
        costPlayer: number;
        costAi: number;
        repeatedSame?: boolean;
        totalCityCost?: number;
      }) => void)
    | null = null;

  constructor(
    missionId: MissionId,
    viewportW: number,
    viewportH: number,
    callbacks?: {
      playerColorKey?: CarColorKey;
      onRaceFinish?: (summary: RaceSummary) => void;
      onApproachingSplit?: (splitIdx: number, currentBranchIdx: number) => void;
      onLeaveApproach?: () => void;
      onSplitResolved?: (event: {
        splitIdx: number;
        playerChoice: number;
        opponentChoice: number;
        rivalsOnSameBranch: number;
        totalRivals: number;
        costPlayer: number;
        costAi: number;
        repeatedSame?: boolean;
        totalCityCost?: number;
      }) => void;
    }
  ) {
    this.missionId = missionId;
    const cfg = MISSIONS[missionId];
    this.routeCount = cfg.branches;
    this.roadLength = cfg.roadLength;
    this.playerColorKey = callbacks?.playerColorKey ?? 'player';
    this.onRaceFinishCallback = callbacks?.onRaceFinish ?? null;
    this.onApproachingSplitCallback = callbacks?.onApproachingSplit ?? null;
    this.onLeaveApproachCallback = callbacks?.onLeaveApproach ?? null;
    this.onSplitResolvedCallback = callbacks?.onSplitResolved ?? null;

    this.branchSpeedFactors = Array.from({ length: this.routeCount }, () => 1.0);
    this.visual = {
      routeCount: this.routeCount,
      eliminatedPlayerRoutes: [],
      redRouteIdx: missionId === 3 ? 2 : missionId === 4 ? 0 : null,
      greenRouteIdx: missionId === 3 ? 1 : missionId === 4 ? 1 : null,
      nashRouteIndices: [],
      congestionByRoute:
        missionId === 3
          ? [0.42, 0.22, 0.88]
          : missionId === 4
            ? [0.78, 0.24]
            : [0.32, 0.32],
      selectedPlayerRoute: 0,
      selectedAiRoute: 1,
      routeEliminationAnim: {},
    };

    this.initWeather(viewportW, viewportH);
    this.spawnGrid();
    this.showBanner(`GO ! ${cfg.conceptTag.toUpperCase()} — DOUBLEZ LE PELOTON !`, 2.4);
  }

  private initWeather(w: number, h: number): void {
    const safeW = Math.max(360, w);
    const safeH = Math.max(240, h);
    this.summerParticles = [];
    for (let i = 0; i < 28; i++) {
      this.summerParticles.push({
        x: Math.random() * safeW,
        y: Math.random() * safeH,
        vx: -10 - Math.random() * 14,
        vy: 12 + Math.random() * 18,
        size: i % 4 === 0 ? 2 : 1,
        variant: (i % 2) as 0 | 1,
      });
    }
  }

  private showBanner(text: string, durationSec = 2.6): void {
    this.bannerText = text;
    this.bannerTimer = durationSec;
  }

  private spawnGrid(): void {
    this.vehicles = [];
    const cfg = MISSIONS[this.missionId];

    // 1. Player car in the starting grid
    const startCenterX = getRouteCenterX(0, this.routeCount, 30, this.roadLength);
    this.vehicles.push({
      id: 'player',
      role: 'player',
      followGap: 20,
      overtakeBias: 1,
      colorKey: this.playerColorKey,
      routeIdx: 0,
      laneOffset: -11,
      targetLaneOffset: -11,
      x: startCenterX - 11,
      y: 30,
      vx: 0,
      vy: 118,
      angle: 0,
      baseCruiseSpeed: 254,
      braking: false,
      jammed: false,
      finished: false,
      finishTime: null,
      decidedSplits: new Set<number>(),
      splitChoices: [],
    });

    // 2. N = 5 Profiled AI Competitors distributed organically across the pack
    for (const spec of AI_PROFILE_SPECS) {
      const cx = getRouteCenterX(0, this.routeCount, spec.startY, this.roadLength);
      const initialBranch = this.pickProfileSplitBranch(spec.profile, 0, true);
      this.vehicles.push({
        id: spec.id,
        role: 'ai',
        profile: spec.profile,
        profileLabel: spec.label,
        followGap: spec.followGap,
        overtakeBias: spec.overtakeBias,
        colorKey: spec.colorKey,
        routeIdx: initialBranch,
        laneOffset: spec.laneOffset,
        targetLaneOffset: spec.laneOffset,
        x: cx + spec.laneOffset,
        y: spec.startY,
        vx: 0,
        vy: 116 + (spec.cruiseSpeed % 12),
        angle: 0,
        baseCruiseSpeed: spec.cruiseSpeed,
        braking: false,
        jammed: false,
        finished: false,
        finishTime: null,
        decidedSplits: new Set<number>(),
        splitChoices: [],
      });
    }

    // 3. Regular civilian highway commuters making traffic rich, dynamic, and realistic
    const count = cfg.aiTrafficCount;
    const minY = 215;
    const maxY = this.roadLength - 280;
    const span = maxY - minY;

    for (let i = 0; i < count; i++) {
      const yPos = minY + (span * (i + 0.3)) / count;
      let branch = i % this.routeCount;
      if (this.missionId === 3 && i % 4 === 2) {
        branch = 2; // R3 Tunnel draws stubborn bottlenecks
      }
      if (this.missionId === 4 && i % 4 !== 3) {
        branch = 0; // Expressway E attracts selfish rush-hour traffic
      }

      const subLane = (i % 2 === 0 ? -1 : 1) * (this.routeCount === 3 ? 7 : 10);
      const cx = getRouteCenterX(branch, this.routeCount, yPos, this.roadLength);
      const slowDominated = this.missionId === 3 && branch === 2;
      const slowExpress = this.missionId === 4 && branch === 0;
      const baseSpeed = slowDominated ? 74 : slowExpress ? 96 : 108 + (i % 5) * 14;

      this.vehicles.push({
        id: `amb-${i}`,
        role: 'ambient',
        followGap: 26 + (i % 3) * 5,
        overtakeBias: i % 3 === 0 ? 0.6 : 0.15,
        colorKey: slowDominated ? 'red' : AMBIENT_COLORS[i % AMBIENT_COLORS.length]!,
        routeIdx: branch,
        laneOffset: subLane,
        targetLaneOffset: subLane,
        x: cx + subLane,
        y: yPos,
        vx: 0,
        vy: baseSpeed * 0.92,
        angle: getRouteHeadingAngle(branch, this.routeCount, yPos, this.roadLength),
        baseCruiseSpeed: baseSpeed,
        braking: slowDominated,
        jammed: slowDominated,
        finished: false,
        finishTime: null,
        decidedSplits: new Set<number>([0, 1, 2]),
        splitChoices: [],
      });
    }

    this.cameraY = 0;
  }

  public getPlayer(): CityVehicle {
    return this.vehicles[0]!;
  }

  private getMissionLabel(): string {
    const labels = MISSIONS[this.missionId].routeLabels;
    return labels[this.currentBranchIdx] ?? `Route ${this.currentBranchIdx + 1}`;
  }

  public getHudSnapshot(): LiveHudSnapshot {
    const player = this.getPlayer();
    const progressPct = Math.round(clamp(player.y / this.roadLength, 0, 1) * 100);
    const speedKmh = Math.round(clamp((player.vy / 255) * 195, 0, 210));

    const racers = this.vehicles.filter((v) => v.role === 'player' || v.role === 'ai');
    let rank = 1;
    for (const r of racers) {
      if (r.role !== 'player' && r.y > player.y) {
        rank++;
      }
    }

    return {
      elapsedSec: this.elapsedSec,
      targetTimeSec: MISSIONS[this.missionId].targetTimeSec,
      penaltySec: this.penaltySec,
      penaltyFlash: this.penaltyFlashTimer > 0,
      speedKmh,
      progressPct,
      rankPosition: rank,
      totalRivals: racers.length,
      braking: player.braking,
      currentBranchLabel: this.getMissionLabel(),
      bannerText: this.bannerText,
      playerX: player.x,
      playerY: player.y,
      roadLength: this.roadLength,
      routeCount: this.routeCount,
      rivalsMapDots: racers
        .filter((r) => r.role === 'ai')
        .map((r) => ({ x: r.x, y: r.y, isRival: true })),
    };
  }

  public step(dtRaw: number, input: InputState, viewportW: number, viewportH: number): void {
    const dt = Math.min(0.05, Math.max(0.001, dtRaw));
    this.elapsedGlobal += dt;

    if (this.bannerTimer > 0) {
      this.bannerTimer = Math.max(0, this.bannerTimer - dt);
      if (this.bannerTimer === 0) this.bannerText = null;
    }
    if (this.penaltyFlashTimer > 0) {
      this.penaltyFlashTimer = Math.max(0, this.penaltyFlashTimer - dt);
    }
    if (this.collisionCooldown > 0) this.collisionCooldown = Math.max(0, this.collisionCooldown - dt);
    if (this.brakeSoundCooldown > 0) {
      this.brakeSoundCooldown = Math.max(0, this.brakeSoundCooldown - dt);
    }

    for (const rIdx of this.visual.eliminatedPlayerRoutes) {
      const cur = this.visual.routeEliminationAnim[rIdx] ?? 0;
      if (cur < 1) {
        this.visual.routeEliminationAnim[rIdx] = Math.min(1, cur + dt * 1.4);
      }
    }

    const safeW = Math.max(360, viewportW);
    const safeH = Math.max(240, viewportH);
    for (const wp of this.summerParticles) {
      wp.x += wp.vx * dt;
      wp.y += wp.vy * dt;
      if (wp.y > safeH) {
        wp.y = -3;
        wp.x = Math.random() * safeW;
      }
      if (wp.x < -3) wp.x = safeW + 2;
    }

    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const sp = this.sparks[i]!;
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.life -= dt * (sp.colorType === 'dust' ? 1.8 : 2.3);
      if (sp.life <= 0) this.sparks.splice(i, 1);
    }
    for (let i = this.skidMarks.length - 1; i >= 0; i--) {
      const sk = this.skidMarks[i]!;
      sk.life -= dt * 0.45;
      if (sk.life <= 0) this.skidMarks.splice(i, 1);
    }

    if (!this.raceActive || this.raceCompleted) return;
    this.elapsedSec += dt;

    const player = this.getPlayer();
    const nearest = nearestBranchAtPosition(player.x, player.y, this.routeCount, this.roadLength);
    this.currentBranchIdx = nearest.branchIdx;
    this.visual.selectedPlayerRoute = nearest.branchIdx;
    player.routeIdx = nearest.branchIdx;

    // 1. Live congestion calculation from local traffic density ahead of player
    this.updateLiveBranchCongestion(player.y);

    // 2. Evaluate Game Theory split approach & decision resolution
    const progressT = clamp(player.y / this.roadLength, 0, 1);
    let approachingSplitId: number | null = null;
    for (const sw of SPLIT_WINDOWS) {
      const approachStart = Math.max(0.015, sw.startT - 0.045);
      if (!this.resolvedSplits.has(sw.id) && progressT >= approachStart && progressT < sw.decisionT) {
        approachingSplitId = sw.id;
        break;
      }
    }

    if (approachingSplitId !== null) {
      if (
        this.activeApproachSplit !== approachingSplitId ||
        this.lastApproachBranch !== nearest.branchIdx
      ) {
        this.activeApproachSplit = approachingSplitId;
        this.lastApproachBranch = nearest.branchIdx;
        this.onApproachingSplitCallback?.(approachingSplitId, nearest.branchIdx);
      }
    } else if (this.activeApproachSplit !== null) {
      this.activeApproachSplit = null;
      this.lastApproachBranch = -1;
      this.onLeaveApproachCallback?.();
    }

    for (const sw of SPLIT_WINDOWS) {
      if (!this.resolvedSplits.has(sw.id) && progressT >= sw.decisionT) {
        this.resolvedSplits.add(sw.id);
        this.resolvePlayerSplitFeedback(sw.id, nearest.branchIdx);
      }
    }

    // 3. Player physics: Automatic Acceleration + Left/Right Steering + Down Tight Brakes
    const braking = input.down;
    player.braking = braking;
    if (braking && !this.wasBraking) {
      this.brakesUsed++;
      if (this.brakeSoundCooldown <= 0) {
        soundEngine.playBrakeScreech();
        this.brakeSoundCooldown = 0.25;
      }
    }
    this.wasBraking = braking;

    const branchFactor = this.branchSpeedFactors[nearest.branchIdx] ?? 1.0;
    const offRoadPenalty = nearest.onAsphalt ? 1.0 : 0.62;
    const targetTopSpeed = player.baseCruiseSpeed * branchFactor * offRoadPenalty;

    if (braking) {
      player.vy = Math.max(66, player.vy - 430 * dt);
    } else if (player.vy < targetTopSpeed) {
      player.vy = Math.min(targetTopSpeed, player.vy + 178 * dt);
    } else {
      player.vy = Math.max(targetTopSpeed, player.vy - 150 * dt);
    }

    const steerInput = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const maxLateralSpeed = braking ? 185 : 136;
    const desiredVx = steerInput * maxLateralSpeed;
    const steerAccelRate = braking ? 15 : 10;
    player.vx += (desiredVx - player.vx) * Math.min(1, dt * steerAccelRate);

    player.x += player.vx * dt;
    player.y += player.vy * dt;

    const curveLimit = this.routeCount === 3 ? 168 : 148;
    const minGuardX = nearest.centerX - (nearest.roadHalfW + 52);
    const maxGuardX = nearest.centerX + (nearest.roadHalfW + 52);
    const absClampL = Math.max(-curveLimit - 24, minGuardX);
    const absClampR = Math.min(curveLimit + 24, maxGuardX);
    if (player.x < absClampL) {
      player.x = absClampL;
      player.vx = Math.max(0, player.vx);
    } else if (player.x > absClampR) {
      player.x = absClampR;
      player.vx = Math.min(0, player.vx);
    }

    const roadHeading = getRouteHeadingAngle(
      nearest.branchIdx,
      this.routeCount,
      player.y,
      this.roadLength
    );
    const targetAngle = clamp(roadHeading + (player.vx / 235) * 0.42, -0.48, 0.48);
    player.angle += (targetAngle - player.angle) * Math.min(1, dt * 13);

    if (braking && player.vy > 75) {
      this.skidAccum += dt;
      if (this.skidAccum >= 0.032) {
        this.skidAccum = 0;
        const cosA = Math.cos(player.angle);
        const sinA = Math.sin(player.angle);
        const rearDist = -8;
        for (const side of [-4, 4]) {
          this.skidMarks.push({
            x: player.x + side * cosA + rearDist * sinA,
            y: player.y - side * sinA + rearDist * cosA,
            life: 1.0,
          });
        }
      }
    }

    if (!nearest.onAsphalt && player.vy > 70) {
      this.dustAccum += dt;
      if (this.dustAccum >= 0.05) {
        this.dustAccum = 0;
        this.sparks.push({
          x: player.x + (Math.random() - 0.5) * 8,
          y: player.y - 8,
          vx: (Math.random() - 0.5) * 28,
          vy: -22 - Math.random() * 20,
          life: 0.7,
          colorType: 'dust',
        });
      }
    }

    const targetCamY = clamp(player.y - 68, 0, Math.max(0, this.roadLength - 180));
    this.cameraY += (targetCamY - this.cameraY) * Math.min(1, dt * 8.5);
    soundEngine.updateEngine(player.vy / 250, true);

    // 4. Independent N-AI Profile Decisions, Real Traffic Overtaking & Physics
    this.updateAiAndTraffic(dt);

    // 5. Vehicle Collisions
    this.resolvePlayerCollisions();

    // 6. Finish Line
    if (player.y >= this.roadLength && !this.finishTriggered) {
      this.finishTriggered = true;
      player.finished = true;
      player.finishTime = this.elapsedSec;
      this.raceCompleted = true;
      this.raceActive = false;
      soundEngine.stopEngine();
      soundEngine.playVictory();
      const summary = this.buildRaceSummary();
      this.onRaceFinishCallback?.(summary);
    }
  }

  /**
   * Computes what branch an individual AI driver profile chooses at a given split.
   */
  private pickProfileSplitBranch(
    profile: AiProfileId,
    splitIdx: number,
    isInitialSpawn = false
  ): number {
    const playerBranch = this.currentBranchIdx;

    if (this.missionId === 1) {
      // Pure Nash: A (0) vs B (1)
      if (profile === 'best_responder') {
        if (isInitialSpawn) return 1;
        return playerBranch === 0 ? 1 : 0; // Best response: dodge player congestion
      }
      if (profile === 'exploiter') {
        // Watches last/current branch and tries to contest player's fast lane
        return isInitialSpawn ? 0 : playerBranch;
      }
      if (profile === 'express_charger') return 0; // Stubborn Expressway lover
      if (profile === 'pareto_navigator') return 1; // Calm Riverside preference
      // mixed_randomizer
      return Math.random() < 0.5 ? 0 : 1;
    }

    if (this.missionId === 2) {
      // Mixed Nash: Fast A (0) vs Side B (1)
      const mixed = solveMixedNash2x2(MISSION_2_MATRIX);
      if (profile === 'mixed_randomizer') {
        return Math.random() < mixed.aiProbA ? 0 : 1;
      }
      if (profile === 'exploiter') {
        if (isInitialSpawn) return 0;
        const repeated =
          this.splitChoices.length >= 1 &&
          this.splitChoices[this.splitChoices.length - 1] === playerBranch;
        return repeated ? playerBranch : Math.random() < mixed.aiProbA ? 0 : 1;
      }
      if (profile === 'best_responder') return Math.random() < 0.6 ? 0 : 1;
      if (profile === 'express_charger') return 0;
      return 1; // pareto_navigator
    }

    if (this.missionId === 3) {
      // IESDS: R1 (0), R2 Midtown (1), R3 Old Tunnel (2 - strictly dominated!)
      if (profile === 'best_responder' || profile === 'pareto_navigator') {
        return 1; // Always picks strictly dominant Midtown Ave (R2)
      }
      if (profile === 'exploiter') {
        return splitIdx === 0 ? 0 : 1; // Drops R1 -> R2 after elimination step
      }
      if (profile === 'mixed_randomizer') {
        return Math.random() < 0.35 ? 0 : 1;
      }
      // express_charger: falls into R3 trap on Split 0 before abandoning it later
      return splitIdx === 0 ? 2 : 0;
    }

    // Mission 04: Pareto Optimality (E = 0 vs Balanced Ring B = 1)
    if (profile === 'express_charger') return 0; // Always jams Expressway E
    if (profile === 'exploiter') return splitIdx < 2 ? 0 : 1;
    if (profile === 'best_responder') return splitIdx === 0 ? 0 : 1; // Discovers B relieves gridlock
    if (profile === 'pareto_navigator') return 1; // Champions Balanced Ring B
    return Math.random() < 0.45 ? 0 : 1; // mixed_randomizer
  }

  private updateLiveBranchCongestion(playerY: number): void {
    const counts = Array.from({ length: this.routeCount }, () => 0);
    for (const v of this.vehicles) {
      if (v.role === 'player') continue;
      if (v.y >= playerY - 120 && v.y <= playerY + 420) {
        counts[v.routeIdx] = (counts[v.routeIdx] ?? 0) + 1;
      }
    }
    for (let r = 0; r < this.routeCount; r++) {
      const density = clamp((counts[r] ?? 0) / 10, 0.16, 0.94);
      const prev = this.visual.congestionByRoute[r] ?? 0.3;
      this.visual.congestionByRoute[r] = prev * 0.92 + density * 0.08;
    }
  }

  private resolvePlayerSplitFeedback(splitIdx: number, playerBranch: number): void {
    this.activeApproachSplit = null;
    this.lastApproachBranch = -1;
    this.onLeaveApproachCallback?.();

    this.splitChoices.push(playerBranch);
    const rivals = this.vehicles.filter((v) => v.role === 'ai');

    // Count how many profiled AI rivals chose the same branch as player vs opposite
    const rivalsOnSameBranch = rivals.filter((r) => {
      const rChoice = r.splitChoices[splitIdx] ?? r.routeIdx;
      return rChoice === playerBranch;
    }).length;
    const dominantAiBranch =
      rivalsOnSameBranch >= 3
        ? playerBranch
        : (rivals.find((r) => (r.splitChoices[splitIdx] ?? r.routeIdx) !== playerBranch)
            ?.splitChoices[splitIdx] ?? (playerBranch === 0 ? 1 : 0));

    if (this.missionId === 1) {
      const pureNash = analyzePureNash2x2(MISSION_1_MATRIX);
      this.aiSplitChoices.push(dominantAiBranch);
      this.visual.selectedAiRoute = dominantAiBranch;
      const pair = MISSION_1_MATRIX[playerBranch]![dominantAiBranch]!;
      this.splitPayoffCosts.push({ player: pair.cost1, ai: pair.cost2 });

      const isEq = pureNash.pureNashCells.some(
        (cell) => cell.row === playerBranch && cell.col === dominantAiBranch
      );

      if (!isEq || rivalsOnSameBranch >= 3) {
        this.branchSpeedFactors[playerBranch] = 0.74;
        this.branchSpeedFactors[1 - playerBranch] = 1.08;
        this.visual.nashRouteIndices = [];
        if (!this.onSplitResolvedCallback) {
          this.showBanner(
            `SPLIT ${splitIdx + 1}: ${rivalsOnSameBranch} RIVALS CROWDED YOU (${pair.cost1}m)!`,
            2.4
          );
        }
      } else {
        this.branchSpeedFactors[playerBranch] = 1.07;
        this.branchSpeedFactors[1 - playerBranch] = 0.94;
        this.visual.nashRouteIndices = [0, 1];
        soundEngine.playTollPing();
        if (!this.onSplitResolvedCallback) {
          this.showBanner(`SPLIT ${splitIdx + 1}: PURE NASH CLEAR LANE!`, 2.3);
        }
      }

      this.onSplitResolvedCallback?.({
        splitIdx,
        playerChoice: playerBranch,
        opponentChoice: dominantAiBranch,
        rivalsOnSameBranch,
        totalRivals: rivals.length,
        costPlayer: pair.cost1,
        costAi: pair.cost2,
      });
    } else if (this.missionId === 2) {
      this.aiSplitChoices.push(dominantAiBranch);
      this.visual.selectedAiRoute = dominantAiBranch;
      const repeatedSame =
        splitIdx >= 1 && this.splitChoices[splitIdx - 1] === playerBranch;
      const pair = MISSION_2_MATRIX[playerBranch]![dominantAiBranch]!;
      this.splitPayoffCosts.push({ player: pair.cost1, ai: pair.cost2 });

      if (repeatedSame && rivalsOnSameBranch >= 2) {
        this.branchSpeedFactors[playerBranch] = 0.71;
        this.branchSpeedFactors[1 - playerBranch] = 1.07;
        if (!this.onSplitResolvedCallback) {
          this.showBanner(`PREDICTED! ADAPTIVE DRIVERS BLOCKED YOU`, 2.4);
        }
      } else {
        this.branchSpeedFactors[playerBranch] = 1.06;
        soundEngine.playTollPing();
        if (!this.onSplitResolvedCallback) {
          this.showBanner(`UNPREDICTABLE MIX! OUTSMARTED THE PACK`, 2.2);
        }
      }

      this.onSplitResolvedCallback?.({
        splitIdx,
        playerChoice: playerBranch,
        opponentChoice: dominantAiBranch,
        rivalsOnSameBranch,
        totalRivals: rivals.length,
        costPlayer: pair.cost1,
        costAi: pair.cost2,
        repeatedSame,
      });
    } else if (this.missionId === 3) {
      const aiCol: number = splitIdx === 0 ? 2 : 1;
      this.aiSplitChoices.push(aiCol);
      this.visual.selectedAiRoute = 1;
      if (splitIdx >= 1 && !this.visual.eliminatedPlayerRoutes.includes(2)) {
        this.visual.eliminatedPlayerRoutes.push(2);
        this.visual.routeEliminationAnim[2] = 0;
      }
      const pair = MISSION_3_MATRIX[playerBranch]![aiCol]!;
      this.splitPayoffCosts.push({ player: pair.cost1, ai: pair.cost2 });
      this.branchSpeedFactors = [0.95, 1.08, 0.56];

      if (playerBranch === 2) {
        if (!this.onSplitResolvedCallback) {
          this.showBanner(`R3 OLD TUNNEL JAMMED (${pair.cost1}m) — STRICTLY DOMINATED!`, 2.4);
        }
      } else if (playerBranch === 1) {
        soundEngine.playTollPing();
        if (!this.onSplitResolvedCallback) {
          this.showBanner(`MIDTOWN AVE (R2) — DOMINANT CLEAR CORRIDOR!`, 2.3);
        }
      } else {
        if (!this.onSplitResolvedCallback) {
          this.showBanner(`NORTH EXPRESS (R1) — MIDTOWN IS EVEN CLEARER!`, 2.1);
        }
      }

      this.onSplitResolvedCallback?.({
        splitIdx,
        playerChoice: playerBranch,
        opponentChoice: aiCol,
        rivalsOnSameBranch,
        totalRivals: rivals.length,
        costPlayer: pair.cost1,
        costAi: pair.cost2,
      });
    } else {
      const configs = buildParetoCityConfigs();
      const balancedRivals = rivals.filter(
        (r) => (r.splitChoices[splitIdx] ?? r.routeIdx) === 1
      ).length;
      const d2Char: 'E' | 'B' = balancedRivals >= 2 ? 'B' : 'E';
      const d3Char: 'E' | 'B' = balancedRivals >= 3 ? 'B' : 'E';
      const pChar: 'E' | 'B' = playerBranch === 0 ? 'E' : 'B';
      const matched = configs.find(
        (c) => c.choices[0] === pChar && c.choices[1] === d2Char && c.choices[2] === d3Char
      );
      const aiChoice = d2Char === 'B' ? 1 : 0;
      this.aiSplitChoices.push(aiChoice);
      this.visual.selectedAiRoute = aiChoice;

      const pCost = matched ? matched.costs[0] : playerBranch === 0 ? 13 : 9;
      const aiCost = matched ? matched.costs[1] : d2Char === 'E' ? 14 : 9;
      this.splitPayoffCosts.push({ player: pCost, ai: aiCost });

      if (playerBranch === 0) {
        this.branchSpeedFactors = [0.68, 1.07];
        if (!this.onSplitResolvedCallback) {
          this.showBanner(`SELFISH EXPRESSWAY CONGESTION (${matched?.totalCost ?? 42}m)!`, 2.4);
        }
      } else {
        this.branchSpeedFactors = [0.76, 1.08];
        soundEngine.playTollPing();
        if (!this.onSplitResolvedCallback) {
          this.showBanner(`BALANCED RING! CITY FLOW BOOST (${matched?.totalCost ?? 27}m)`, 2.3);
        }
      }

      this.onSplitResolvedCallback?.({
        splitIdx,
        playerChoice: playerBranch,
        opponentChoice: aiChoice,
        rivalsOnSameBranch,
        totalRivals: rivals.length,
        costPlayer: pCost,
        costAi: aiCost,
        totalCityCost: matched?.totalCost,
      });
    }
  }

  private updateAiAndTraffic(dt: number): void {
    const laneExtent = this.routeCount === 3 ? 8 : 11;

    for (const v of this.vehicles) {
      if (v.role === 'player') continue;

      if (v.y >= this.roadLength) {
        if (!v.finished) {
          v.finished = true;
          v.finishTime = this.elapsedSec;
        }
        // Keep finished cars driving past the finish line until well off-screen so none stall on the plaza
        if (v.y <= this.roadLength + 340) {
          v.braking = false;
          v.jammed = false;
          v.vy += (v.baseCruiseSpeed - v.vy) * Math.min(1, dt * 4);
          const straightCenter =
            getRouteCenterX(v.routeIdx, this.routeCount, this.roadLength, this.roadLength) +
            v.laneOffset;
          v.vx += (clamp((straightCenter - v.x) * 4, -120, 120) - v.vx) * Math.min(1, dt * 6);
          v.x += v.vx * dt;
          v.y += v.vy * dt;
          v.angle += (clamp((v.vx / 240) * 0.3, -0.35, 0.35) - v.angle) * Math.min(1, dt * 10);
        }
        continue;
      }

      // Independent per-car split decisions as each profiled AI car enters split zone
      if (v.role === 'ai' && v.profile) {
        const vT = clamp(v.y / this.roadLength, 0, 1);
        for (const sw of SPLIT_WINDOWS) {
          if (!v.decidedSplits.has(sw.id) && vT >= sw.startT - 0.015) {
            v.decidedSplits.add(sw.id);
            const chosen = this.pickProfileSplitBranch(v.profile, sw.id, false);
            v.routeIdx = chosen;
            v.splitChoices[sw.id] = chosen;
          }
        }
      }

      let desiredSpeed = v.baseCruiseSpeed;
      if (v.role === 'ai') {
        const bFactor = this.branchSpeedFactors[v.routeIdx] ?? 1.0;
        desiredSpeed = v.baseCruiseSpeed * bFactor;
      }

      // Check car-following spacing and adjacent-lane overtaking availability
      let minGapAhead = 999;
      let speedAhead = desiredSpeed;
      let altLaneBlocked = false;
      const altLane = v.targetLaneOffset > 0 ? -laneExtent : laneExtent;

      for (const other of this.vehicles) {
        if (other.id === v.id) continue;
        const dy = other.y - v.y;

        // Forward spacing inside same sub-lane
        if (dy > 0 && dy < 48 && Math.abs(other.x - v.x) < 13) {
          if (dy < minGapAhead) {
            minGapAhead = dy;
            speedAhead = other.vy;
          }
        }

        // Check if adjacent sub-lane in same branch has room for clean overtake
        if (
          dy > -22 &&
          dy < 44 &&
          other.routeIdx === v.routeIdx &&
          Math.abs(other.laneOffset - altLane) < 8
        ) {
          altLaneBlocked = true;
        }
      }

      v.braking = false;
      v.jammed = false;

      if (minGapAhead < v.followGap + 14) {
        if (!altLaneBlocked && Math.random() < v.overtakeBias * dt * 4.5) {
          v.targetLaneOffset = altLane;
        }
        if (minGapAhead < v.followGap) {
          desiredSpeed = Math.min(desiredSpeed, Math.max(40, speedAhead * 0.86));
          v.braking = true;
          v.jammed = speedAhead < 78;
        } else {
          desiredSpeed = Math.min(desiredSpeed, speedAhead * 0.98);
        }
      }

      if (v.vy < desiredSpeed) {
        v.vy = Math.min(desiredSpeed, v.vy + 145 * dt);
      } else {
        v.vy = Math.max(desiredSpeed, v.vy - 190 * dt);
      }

      v.laneOffset += (v.targetLaneOffset - v.laneOffset) * Math.min(1, dt * 4.5);

      const { envelope } = getSplitEnvelope(clamp(v.y / this.roadLength, 0, 1));
      const targetCenter =
        getRouteCenterX(v.routeIdx, this.routeCount, v.y, this.roadLength) +
        v.laneOffset * (envelope > 0.2 ? 0.72 : 1.0);

      const dxToLane = targetCenter - v.x;
      const desiredVx = clamp(dxToLane * 4.2, -135, 135);
      v.vx += (desiredVx - v.vx) * Math.min(1, dt * 8);

      v.x += v.vx * dt;
      v.y += v.vy * dt;

      const curveAngle = getRouteHeadingAngle(v.routeIdx, this.routeCount, v.y, this.roadLength);
      const targetAngle = clamp(curveAngle + (v.vx / 240) * 0.35, -0.45, 0.45);
      v.angle += (targetAngle - v.angle) * Math.min(1, dt * 11);
    }
  }

  private resolvePlayerCollisions(): void {
    const player = this.getPlayer();
    for (const other of this.vehicles) {
      if (other.id === player.id) continue;
      if (other.y > this.roadLength + 20) continue;
      const dx = player.x - other.x;
      const dy = player.y - other.y;
      if (Math.abs(dx) < 12 && Math.abs(dy) < 19) {
        const pushDir = dx >= 0 ? 1 : -1;
        player.x += pushDir * (13 - Math.abs(dx));
        player.vx += pushDir * 72;
        if (dy < 0) {
          player.vy = Math.max(70, Math.min(player.vy, other.vy * 0.85));
        }

        if (this.collisionCooldown <= 0) {
          this.collisions++;
          this.elapsedSec += 0.5;
          this.penaltySec += 0.5;
          this.penaltyFlashTimer = 1.25;
          this.collisionCooldown = 0.45;
          soundEngine.playCrash();
          this.showBanner('+0.5s CHOC !', 1.1);
          for (let k = 0; k < 10; k++) {
            const a = (k / 10) * Math.PI * 2;
            const spd = 45 + Math.random() * 55;
            this.sparks.push({
              x: (player.x + other.x) * 0.5,
              y: (player.y + other.y) * 0.5,
              vx: Math.cos(a) * spd,
              vy: Math.sin(a) * spd,
              life: 0.75,
              colorType: 'spark',
            });
          }
        }
      }
    }
  }

  public buildRaceSummary(): RaceSummary {
    const player = this.getPlayer();
    const playerTimeSec = Number((player.finishTime ?? this.elapsedSec).toFixed(2));
    const labels = MISSIONS[this.missionId].routeLabels;

    const rivals = this.vehicles.filter((v) => v.role === 'ai');
    const rivalStandings: RivalStanding[] = rivals
      .map((r) => {
        const est =
          r.finishTime ??
          this.elapsedSec + Math.max(0, this.roadLength - r.y) / Math.max(120, r.vy);
        const lastBranch = r.splitChoices[r.splitChoices.length - 1] ?? r.routeIdx;
        return {
          id: r.id,
          profile: r.profile ?? 'best_responder',
          profileLabel: r.profileLabel ?? 'Traffic Rival',
          timeSec: Number(est.toFixed(2)),
          lastBranchLabel: labels[lastBranch] ?? `Route ${lastBranch + 1}`,
        };
      })
      .sort((a, b) => a.timeSec - b.timeSec);

    const fastestAiTime = rivalStandings[0]?.timeSec ?? Number((playerTimeSec + 1.5).toFixed(2));
    const totalRacers = 1 + rivalStandings.length;
    const rankPosition = 1 + rivalStandings.filter((r) => r.timeSec < playerTimeSec).length;
    const playerWon = rankPosition === 1;

    let pSum = 0;
    let aSum = 0;
    for (const c of this.splitPayoffCosts) {
      pSum += c.player;
      aSum += c.ai;
    }
    const nSplits = Math.max(1, this.splitPayoffCosts.length);
    const avgPlayerCost = pSum / nSplits;
    const avgAiCost = aSum / nSplits;
    const playerUtility = Number(costToUtility(avgPlayerCost).toFixed(1));
    const aiUtility = Number(costToUtility(avgAiCost).toFixed(1));

    let theoryScore = 65;
    let experiencedNote = '';

    if (this.missionId === 1) {
      const pureNash = analyzePureNash2x2(MISSION_1_MATRIX);
      const nashSplits = this.splitChoices.filter((c, idx) => {
        const aiC = this.aiSplitChoices[idx];
        return pureNash.pureNashCells.some((cell) => cell.row === c && cell.col === aiC);
      }).length;
      theoryScore = Math.round((nashSplits / 3) * 58 + (rankPosition <= 2 ? 42 : 20));
      experiencedNote = `${nashSplits}/3 bifurcations à l'équilibre de Nash (${avgPlayerCost.toFixed(1)} min en moyenne).`;
    } else if (this.missionId === 2) {
      const counts = [0, 0];
      for (const c of this.splitChoices) counts[c] = (counts[c] ?? 0) + 1;
      const varied = counts[0]! > 0 && counts[1]! > 0;
      const pFreq = Math.round((counts[0]! / Math.max(1, this.splitChoices.length)) * 100);
      theoryScore = Math.round((varied ? 55 : 22) + (rankPosition <= 2 ? 45 : 22));
      experiencedNote = `Répartition : ${pFreq}% Rapide / ${100 - pFreq}% Latérale (cible p* = 40%). ${varied ? 'Votre variété a gêné l’IA !' : 'Toujours la même voie = blocage facile !'}`;
    } else if (this.missionId === 3) {
      const hitDominatedR3 = this.splitChoices.filter((c) => c === 2).length;
      const hitMidtownR2 = this.splitChoices.filter((c) => c === 1).length;
      theoryScore = clamp(
        Math.round(50 + hitMidtownR2 * 18 - hitDominatedR3 * 22 + (rankPosition <= 2 ? 25 : 8)),
        35,
        100
      );
      experiencedNote = `Midtown Ave (R2) prise ${hitMidtownR2}× • Tunnel piégé (R3) pris ${hitDominatedR3}×.`;
    } else {
      const balancedRuns = this.splitChoices.filter((c) => c === 1).length;
      theoryScore = clamp(
        Math.round(35 + balancedRuns * 18 + (rankPosition <= 2 ? 28 : 10)),
        35,
        100
      );
      experiencedNote = `Rocade Équilibrée (B) choisie ${balancedRuns}/3 fois pour éviter le bouchon égoïste.`;
    }

    const targetTimeSec = MISSIONS[this.missionId].targetTimeSec;
    const goalMet = playerTimeSec <= targetTimeSec;
    const collisionPenalty = Math.min(18, this.collisions * 5);
    const masteryMetric = clamp(
      theoryScore - collisionPenalty + (goalMet ? 5 : -10),
      40,
      100
    );
    const stars: 1 | 2 | 3 =
      masteryMetric >= 82 && goalMet && rankPosition <= 2
        ? 3
        : goalMet || masteryMetric >= 62
          ? 2
          : 1;

    const ordinal =
      rankPosition === 1
        ? '🏆 1er'
        : rankPosition === 2
          ? '🥈 2e'
          : rankPosition === 3
            ? '🥉 3e'
            : `${rankPosition}e`;
    const statsLine = `${ordinal}/${totalRacers} • Chrono : ${playerTimeSec.toFixed(2)}s / ${targetTimeSec}s • Chocs : ${this.collisions} (+${this.penaltySec.toFixed(1)}s)`;

    return {
      missionId: this.missionId,
      playerTimeSec,
      targetTimeSec,
      goalMet,
      penaltySec: this.penaltySec,
      aiTimeSec: fastestAiTime,
      rankPosition,
      totalRacers,
      playerWon,
      playerUtility,
      aiUtility,
      collisions: this.collisions,
      brakesUsed: this.brakesUsed,
      splitChoices: [...this.splitChoices],
      aiSplitChoices: [...this.aiSplitChoices],
      rivalStandings,
      stars,
      masteryMetric,
      statsLine,
      experiencedNote,
    };
  }
}
