import { soundEngine } from '../audio/SoundEngine';
import type { CarColorKey } from '../engine/PixelSprites';
import type {
  CarPersonality,
  LiveHudSnapshot,
  MissionConfig,
  MissionId,
  RoundSummary,
  RouteBranch,
} from '../types/game';
import { MISSIONS } from './missions';
import {
  Y_BRIDGE_END,
  Y_BRIDGE_START,
  Y_SPLIT_START,
  getBranchTargetX,
  getCrossroadsYs,
  getMergeBounds,
  isOnAsphalt,
} from './roadGeometry';

export interface InputState {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  horn: boolean;
}

export interface PlayerCar {
  x: number;
  y: number;
  vx: number;
  vy: number;
  steerLean: number; // -1..1
  braking: boolean;
  hornCooldown: number;
  hornPulse: number;
  crashTimer: number;
  passedToll: boolean;
  tollPaid: number;
}

export interface AiCar {
  id: number;
  x: number;
  y: number;
  speed: number;
  branch: RouteBranch;
  usesShortcut: boolean;
  laneOffset: number;
  colorKey: CarColorKey;
  personality: CarPersonality;
  braking: boolean;
  jammed: boolean;
  honkFlash: number;
}

export interface CrossroadsRival {
  id: number;
  crossY: number;
  x: number;
  y: number;
  vx: number;
  personality: CarPersonality;
  aiChoice: 'pass' | 'stop';
  resolved: boolean;
  outcomeText: string | null;
  outcomeTimer: number;
}

export interface SkidMark {
  x: number;
  y: number;
  alpha: number;
}

export interface SparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  colorType: 'spark' | 'smoke' | 'confetti';
}

export interface WeatherParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  variant: 0 | 1;
}

const AI_COLORS: readonly CarColorKey[] = ['red', 'amber', 'emerald', 'violet', 'white'];

export class GameSimulation {
  public mission: MissionConfig;
  public roundNumber: number;
  public shortcutOpen: boolean;
  public tollAmount: number;
  public predictionCorrect: boolean | null;

  public player: PlayerCar;
  public aiCars: AiCar[] = [];
  public crossroadsRivals: CrossroadsRival[] = [];
  public skids: SkidMark[] = [];
  public sparks: SparkParticle[] = [];
  public weather: WeatherParticle[] = [];

  public elapsedSec = 0;
  public penaltySec = 0;
  public cameraY = 0;
  public screenShake = 0;
  public finished = false;
  public paused = false;

  private crossroadsCrashes = 0;
  private crossroadsWins = 0;
  private bannerMessage: string | null = null;
  private bannerTimer = 0;
  private lastBrakingBeep = 0;

  // Dynamic traffic shares computed for current configuration
  public leftShare = 0.5;
  public rightShare = 0.5;
  public centerShare = 0;
  public leftCount = 0;
  public rightCount = 0;
  public centerCount = 0;

  constructor(
    missionId: MissionId,
    roundNumber: number,
    options: {
      shortcutOpen: boolean;
      tollAmount: number;
      predictionCorrect: boolean | null;
      viewportW: number;
      viewportH: number;
    }
  ) {
    this.mission = MISSIONS[missionId];
    this.roundNumber = roundNumber;
    this.shortcutOpen = options.shortcutOpen;
    this.tollAmount = options.tollAmount;
    this.predictionCorrect = options.predictionCorrect;

    this.player = {
      x: 0,
      y: 65,
      vx: 0,
      vy: 68,
      steerLean: 0,
      braking: false,
      hornCooldown: 0,
      hornPulse: 0,
      crashTimer: 0,
      passedToll: false,
      tollPaid: 0,
    };

    this.cameraY = this.player.y + 70;
    this.spawnAiTraffic();
    this.spawnCrossroadsRivals();
    this.initWeather(options.viewportW, options.viewportH);

    this.setBanner(this.mission.introLine, 4.2);
  }

  private setBanner(msg: string, duration = 3.0): void {
    this.bannerMessage = msg;
    this.bannerTimer = duration;
  }

  private computeTargetBranchSplit(): { left: number; center: number; right: number; shortcutRatio: number } {
    const m = this.mission;

    if (m.id === 1) {
      // Day 1: Greedy rush Left -> jam! Day 2+: Nash equilibrium (~53% Left / 47% Right)
      if (this.roundNumber === 1) {
        return { left: 0.84, center: 0, right: 0.16, shortcutRatio: 0 };
      }
      return { left: 0.535, center: 0, right: 0.465, shortcutRatio: 0 };
    }

    if (m.id === 2) {
      if (m.hasShortcut && this.shortcutOpen) {
        // Braess's paradox: almost all selfish cars pile into Left -> Bridge -> Right
        return { left: 0.92, center: 0, right: 0.08, shortcutRatio: 0.96 };
      }
      // Without shortcut: smooth 50/50 split
      return { left: 0.5, center: 0, right: 0.5, shortcutRatio: 0 };
    }

    if (m.id === 3) {
      // Pigou's example + toll gate on Left Express
      if (this.tollAmount <= 1) {
        return { left: 0.9, center: 0, right: 0.1, shortcutRatio: 0 };
      }
      if (this.tollAmount <= 8) {
        // Smart toll -> exact Social Optimum 50/50!
        return { left: 0.5, center: 0, right: 0.5, shortcutRatio: 0 };
      }
      // Steep toll scares almost everyone onto Right Avenue
      return { left: 0.1, center: 0, right: 0.9, shortcutRatio: 0 };
    }

    // Mission 4 (3 branches + shortcut + toll)
    if (this.shortcutOpen) {
      // Braess trap active!
      return { left: 0.78, center: 0.12, right: 0.1, shortcutRatio: 0.9 };
    }
    if (this.tollAmount >= 4 && this.tollAmount <= 8) {
      // Optimal 3-way balance
      return { left: 0.34, center: 0.32, right: 0.34, shortcutRatio: 0 };
    }
    if (this.tollAmount > 8) {
      return { left: 0.08, center: 0.46, right: 0.46, shortcutRatio: 0 };
    }
    // Bridge closed, $0 free toll -> Left overloaded
    return { left: 0.66, center: 0.2, right: 0.14, shortcutRatio: 0 };
  }

  private spawnAiTraffic(): void {
    const split = this.computeTargetBranchSplit();
    const total = this.mission.aiCount;
    const leftNum = Math.round(total * split.left);
    const centerNum = this.mission.branches === 3 ? Math.round(total * split.center) : 0;
    const rightNum = Math.max(0, total - leftNum - centerNum);

    this.leftCount = leftNum;
    this.centerCount = centerNum;
    this.rightCount = rightNum;
    this.leftShare = leftNum / Math.max(1, total);
    this.centerShare = centerNum / Math.max(1, total);
    this.rightShare = rightNum / Math.max(1, total);

    this.aiCars = [];
    for (let i = 0; i < total; i++) {
      let branch: RouteBranch = 'right';
      if (i < leftNum) branch = 'left';
      else if (i < leftNum + centerNum) branch = 'center';

      const usesShortcut =
        branch === 'left' &&
        this.mission.hasShortcut &&
        this.shortcutOpen &&
        Math.random() < split.shortcutRatio;

      // Spread AI cars ahead and slightly behind the player across the road corridor
      const y = 130 + (i / total) * (this.mission.roadLength - 260) + (Math.random() - 0.5) * 40;
      const lanePick = i % 2 === 0 ? -13 : 13;
      const laneOffset = lanePick + (Math.random() - 0.5) * 4;
      const targetX = this.computeAiTargetX(y, branch, usesShortcut, laneOffset);

      const personality: CarPersonality =
        i % 3 === 0 ? 'selfish' : i % 3 === 1 ? 'prudent' : 'mixed';

      this.aiCars.push({
        id: i + 1,
        x: targetX,
        y,
        speed: 90,
        branch,
        usesShortcut,
        laneOffset,
        colorKey: AI_COLORS[i % AI_COLORS.length]!,
        personality,
        braking: false,
        jammed: false,
        honkFlash: 0,
      });
    }
  }

  private spawnCrossroadsRivals(): void {
    const crossYs = getCrossroadsYs(this.mission);
    this.crossroadsRivals = crossYs.map((cy, idx) => {
      const personality: CarPersonality =
        this.mission.id === 4
          ? 'mixed'
          : idx === 0
            ? 'prudent'
            : 'selfish';
      const aiChoice: 'pass' | 'stop' =
        personality === 'prudent'
          ? 'stop'
          : personality === 'selfish'
            ? 'pass'
            : Math.random() < 0.5
              ? 'pass'
              : 'stop';

      const fromLeft = idx % 2 === 0;
      return {
        id: idx + 1,
        crossY: cy,
        x: fromLeft ? -210 : 210,
        y: cy + (fromLeft ? 8 : -8),
        vx: fromLeft ? 78 : -78,
        personality,
        aiChoice,
        resolved: false,
        outcomeText: null,
        outcomeTimer: 0,
      };
    });
  }

  private initWeather(w: number, h: number): void {
    this.weather = [];
    for (let i = 0; i < 42; i++) {
      this.weather.push({
        x: Math.random() * w,
        y: Math.random() * h,
        vx: -14 - Math.random() * 18,
        vy: 18 + Math.random() * 28,
        size: Math.random() > 0.65 ? 2 : 1,
        variant: Math.random() > 0.5 ? 1 : 0,
      });
    }
  }

  private computeAiTargetX(
    y: number,
    branch: RouteBranch,
    usesShortcut: boolean,
    laneOffset: number
  ): number {
    if (usesShortcut && this.shortcutOpen) {
      if (y >= Y_BRIDGE_START && y <= Y_BRIDGE_END) {
        const t = (y - Y_BRIDGE_START) / (Y_BRIDGE_END - Y_BRIDGE_START);
        const startX = this.mission.branches === 3 ? -124 : -96;
        const endX = this.mission.branches === 3 ? 124 : 96;
        return startX + (endX - startX) * t + laneOffset * 0.45;
      }
      if (y > Y_BRIDGE_END) {
        return getBranchTargetX(y, 'right', {
          mission: this.mission,
          shortcutOpen: this.shortcutOpen,
        }) + laneOffset;
      }
    }
    return getBranchTargetX(y, branch, {
      mission: this.mission,
      shortcutOpen: this.shortcutOpen,
    }) + laneOffset;
  }

  /**
   * Computes local branch speed limit & congestion slowdown at any (x, y).
   * Directly implements the Nash / Braess / Pigou travel time models.
   */
  public getSegmentSpeedLimit(branch: RouteBranch | 'main', y: number): {
    limit: number;
    congestion: number;
  } {
    const m = this.mission;
    const { mergeStart } = getMergeBounds(m);

    if (branch === 'main' || y < Y_SPLIT_START || y > mergeStart + 60) {
      return { limit: 158, congestion: 0.15 };
    }

    if (m.id === 2) {
      // Braess diamond!
      const shortcutActiveShare = this.shortcutOpen ? this.leftShare * 0.94 : 0;
      const shareLeftTop = this.leftShare;
      const shareRightBottom = this.rightShare + shortcutActiveShare;

      if (branch === 'left') {
        if (y < Y_BRIDGE_START) {
          const limit = Math.max(46, m.baseSpeedLeft - m.congestionLeft * shareLeftTop);
          return { limit, congestion: Math.min(1, shareLeftTop * 1.1) };
        }
        // Long scenic Left Bottom detour
        return { limit: 64, congestion: 0.1 };
      }
      // Right branch
      if (y < Y_BRIDGE_END) {
        // Long scenic Right Top detour
        return { limit: 64, congestion: 0.1 };
      }
      const limit = Math.max(46, m.baseSpeedRight - m.congestionRight * Math.min(1, shareRightBottom));
      return { limit, congestion: Math.min(1, shareRightBottom * 1.1) };
    }

    if (branch === 'left') {
      const limit = Math.max(46, m.baseSpeedLeft - m.congestionLeft * this.leftShare);
      return { limit, congestion: Math.min(1, this.leftShare * 1.15) };
    }

    if (branch === 'center' && m.baseSpeedCenter !== undefined && m.congestionCenter !== undefined) {
      const limit = Math.max(58, m.baseSpeedCenter - m.congestionCenter * this.centerShare);
      return { limit, congestion: Math.min(1, this.centerShare * 1.1) };
    }

    // Right branch
    if (m.id === 4) {
      const effectiveRight = this.rightShare + (this.shortcutOpen ? this.leftShare * 0.72 : 0);
      const limit = Math.max(46, m.baseSpeedRight - m.congestionRight * Math.min(1, effectiveRight));
      return { limit, congestion: Math.min(1, effectiveRight * 1.1) };
    }

    const limit = Math.max(66, m.baseSpeedRight - m.congestionRight * this.rightShare);
    return { limit, congestion: Math.min(1, this.rightShare * 0.8) };
  }

  public step(dtRaw: number, input: InputState, viewportW: number, viewportH: number): void {
    if (this.paused || this.finished) {
      soundEngine.updateEngine(0, false);
      return;
    }

    // Check if near active unresolved crossroads -> slight dramatic focus slowdown (bullet-time)
    const activeCross = this.getActiveCrossroads();
    const timeScale = activeCross && !activeCross.resolved ? 0.58 : 1.0;
    const dt = Math.min(dtRaw, 0.05) * timeScale;

    this.elapsedSec += dtRaw; // real trip clock keeps ticking naturally!

    if (this.bannerTimer > 0) {
      this.bannerTimer -= dtRaw;
      if (this.bannerTimer <= 0) this.bannerMessage = null;
    }
    if (this.screenShake > 0) {
      this.screenShake = Math.max(0, this.screenShake - dtRaw * 16);
    }

    // Update weather
    for (const wp of this.weather) {
      wp.x += wp.vx * dtRaw;
      wp.y += wp.vy * dtRaw;
      if (wp.x < 0) wp.x += viewportW;
      if (wp.y > viewportH) {
        wp.y -= viewportH;
        wp.x = Math.random() * viewportW;
      }
    }

    // Check asphalt & current branch
    const roadCheck = isOnAsphalt(this.player.x, this.player.y, {
      mission: this.mission,
      shortcutOpen: this.shortcutOpen,
    });
    const segInfo = this.getSegmentSpeedLimit(roadCheck.nearestBranch, this.player.y);

    // Off-road grass slowdown!
    const surfaceMaxSpeed = roadCheck.onRoad ? segInfo.limit : 58;

    // ── Player Controls (Q, Z, S, D or Arrow Keys) ──────────────────
    const accel = 310;
    const brakePower = 320;
    const drag = 70;

    if (input.up) {
      this.player.vy = Math.min(surfaceMaxSpeed, this.player.vy + accel * dt);
      this.player.braking = false;
    } else if (input.down) {
      this.player.vy = Math.max(-25, this.player.vy - brakePower * dt);
      this.player.braking = true;
      if (this.player.vy > 75 && this.elapsedSec - this.lastBrakingBeep > 0.65) {
        soundEngine.playBrakeScreech();
        this.lastBrakingBeep = this.elapsedSec;
      }
    } else {
      this.player.braking = false;
      if (this.player.vy > surfaceMaxSpeed) {
        this.player.vy = Math.max(surfaceMaxSpeed, this.player.vy - 150 * dt);
      } else if (this.player.vy > 28) {
        this.player.vy = Math.max(28, this.player.vy - drag * 0.45 * dt);
      } else if (this.player.vy < 0) {
        this.player.vy = Math.min(0, this.player.vy + drag * dt);
      }
    }

    const steerAccel = 540;
    const maxVx = 135;
    if (input.left && !input.right) {
      this.player.vx = Math.max(-maxVx, this.player.vx - steerAccel * dt);
      this.player.steerLean = Math.max(-1, this.player.steerLean - dt * 7);
    } else if (input.right && !input.left) {
      this.player.vx = Math.min(maxVx, this.player.vx + steerAccel * dt);
      this.player.steerLean = Math.min(1, this.player.steerLean + dt * 7);
    } else {
      this.player.vx *= Math.pow(0.001, dt);
      if (Math.abs(this.player.vx) < 2) this.player.vx = 0;
      this.player.steerLean *= Math.pow(0.01, dt);
    }

    // Horn
    if (this.player.hornCooldown > 0) this.player.hornCooldown -= dtRaw;
    if (this.player.hornPulse > 0) this.player.hornPulse -= dtRaw * 2.5;
    if (input.horn && this.player.hornCooldown <= 0) {
      this.player.hornCooldown = 0.45;
      this.player.hornPulse = 1;
      soundEngine.playHorn();
      for (const ai of this.aiCars) {
        if (Math.hypot(ai.x - this.player.x, ai.y - this.player.y) < 75) {
          ai.honkFlash = 0.8;
        }
      }
    }

    if (this.player.crashTimer > 0) this.player.crashTimer -= dtRaw;

    // Move player
    this.player.x += this.player.vx * dt;
    this.player.y += this.player.vy * dt;

    // Keep within outer world bounds
    this.player.x = Math.max(-195, Math.min(195, this.player.x));
    this.player.y = Math.max(20, this.player.y);

    // Smooth arcade curb guardrails along current road corridor (unless on cross street or shortcut bridge)
    const afterCheck = isOnAsphalt(this.player.x, this.player.y, {
      mission: this.mission,
      shortcutOpen: this.shortcutOpen,
    });
    const onShortcutZone =
      this.mission.hasShortcut &&
      this.shortcutOpen &&
      this.player.y >= Y_BRIDGE_START - 20 &&
      this.player.y <= Y_BRIDGE_END + 20;
    if (!afterCheck.onRoad && !onShortcutZone) {
      const limitEdge = afterCheck.corridorHalfWidth - 6;
      const dx = this.player.x - afterCheck.corridorCenterX;
      if (Math.abs(dx) > limitEdge) {
        this.player.x = afterCheck.corridorCenterX + Math.sign(dx) * limitEdge;
        this.player.vx = 0;
      }
    }

    // Skid marks when braking fast or sharp swerve
    if ((this.player.braking && this.player.vy > 48) || Math.abs(this.player.vx) > 85) {
      if (Math.random() < 0.7) {
        this.skids.push({ x: this.player.x - 4, y: this.player.y - 7, alpha: 1 });
        this.skids.push({ x: this.player.x + 4, y: this.player.y - 7, alpha: 1 });
        if (this.skids.length > 90) this.skids.splice(0, 2);
      }
    }

    // Check Toll Gate crossing on Left Branch!
    const tollY = 720;
    if (
      this.mission.hasTollGate &&
      this.tollAmount > 0 &&
      !this.player.passedToll &&
      this.player.y >= tollY &&
      this.player.x < -30
    ) {
      this.player.passedToll = true;
      this.player.tollPaid = this.tollAmount;
      soundEngine.playTollPing();
      this.setBanner(`Paid $${this.tollAmount} Express Toll — enjoy smoother lanes!`, 2.6);
    }

    // ── Update AI Cars ──────────────────────────────────────────────
    for (let i = 0; i < this.aiCars.length; i++) {
      const car = this.aiCars[i]!;
      const aiSeg = this.getSegmentSpeedLimit(car.branch, car.y);
      let desired = aiSeg.limit * (0.94 + (car.id % 5) * 0.025);

      // Check car directly ahead in same lane -> maintain spacing & show brake lights!
      let blockedAhead = false;
      for (let j = 0; j < this.aiCars.length; j++) {
        if (i === j) continue;
        const other = this.aiCars[j]!;
        const dy = other.y - car.y;
        if (dy > 0 && dy < 32 && Math.abs(other.x - car.x) < 12) {
          desired = Math.min(desired, other.speed * 0.85);
          if (dy < 25) blockedAhead = true;
        }
      }
      // Also brake if player is directly in front
      const dyPlayer = this.player.y - car.y;
      if (dyPlayer > 0 && dyPlayer < 30 && Math.abs(this.player.x - car.x) < 12) {
        desired = Math.min(desired, Math.max(10, this.player.vy * 0.9));
        blockedAhead = true;
      }

      car.braking = blockedAhead || car.speed > desired + 12;
      car.jammed = aiSeg.congestion > 0.65 || desired < 78;
      car.speed += (desired - car.speed) * Math.min(1, dt * 4);
      car.y += car.speed * dt;

      if (car.honkFlash > 0) car.honkFlash -= dtRaw;

      // Smooth steering toward branch lane center
      const targetX = this.computeAiTargetX(car.y, car.branch, car.usesShortcut, car.laneOffset);
      car.x += (targetX - car.x) * Math.min(1, dt * 4.5);

      // Loop AI cars seamlessly back to start if they finish before player
      if (car.y > this.mission.roadLength + 60) {
        car.y = 40 + (car.id % 7) * 14;
        car.x = this.computeAiTargetX(car.y, car.branch, car.usesShortcut, car.laneOffset);
      }

      // Soft player-AI collision physics
      if (
        Math.abs(car.x - this.player.x) < 9.5 &&
        Math.abs(car.y - this.player.y) < 16.5 &&
        this.player.crashTimer <= 0
      ) {
        const pushX = this.player.x >= car.x ? 1 : -1;
        this.player.vx = pushX * 80;
        this.player.vy = Math.max(24, this.player.vy * 0.55);
        this.player.crashTimer = 0.45;
        this.screenShake = 4;
        soundEngine.playCrash();
        this.spawnCrashSparks((this.player.x + car.x) / 2, (this.player.y + car.y) / 2);
      }
    }

    // ── Update Crossroads Rivals (Jeu du Carrefour) ─────────────────
    for (const rival of this.crossroadsRivals) {
      if (rival.outcomeTimer > 0) rival.outcomeTimer -= dtRaw;

      const distY = rival.crossY - this.player.y;
      // Rival drives horizontally across when player approaches within 220px
      if (distY < 220 && distY > -110) {
        const approachingCenter = Math.abs(rival.x) > 18;
        if (rival.aiChoice === 'stop' && approachingCenter && Math.abs(rival.x) < 72 && !rival.resolved) {
          // Prudent AI brakes politely before intersection!
          rival.vx *= Math.pow(0.02, dt);
        } else {
          rival.x += rival.vx * dt;
        }
      }

      // Resolve intersection standoff right as player reaches crossY!
      if (!rival.resolved && Math.abs(this.player.y - rival.crossY) < 16) {
        rival.resolved = true;
        const playerChoice = this.player.vy >= 56 ? 'pass' : 'stop';

        if (playerChoice === 'pass' && rival.aiChoice === 'pass') {
          // (P, P) Crash!
          this.crossroadsCrashes++;
          this.penaltySec += 4.0;
          this.player.vy = 18;
          this.player.crashTimer = 0.7;
          this.screenShake = 8;
          rival.outcomeText = 'CRASH! Both passed (-4s)';
          rival.outcomeTimer = 2.8;
          soundEngine.playCrash();
          this.spawnCrashSparks(this.player.x, rival.crossY);
          this.setBanner('CROSSROADS CRASH! Both tried to pass (+4s penalty)', 2.8);
        } else if (playerChoice === 'pass' && rival.aiChoice === 'stop') {
          // (P, S) Clean win!
          this.crossroadsWins++;
          this.player.vy = Math.min(185, this.player.vy + 25);
          rival.outcomeText = 'CLEAN PASS! Rival yielded';
          rival.outcomeTimer = 2.4;
          soundEngine.playTollPing();
          this.setBanner('Nice read! Rival yielded — you zipped through!', 2.3);
        } else if (playerChoice === 'stop' && rival.aiChoice === 'pass') {
          // (S, P) Safe polite yield!
          this.crossroadsWins++;
          rival.outcomeText = 'SAFE YIELD! Rival passed';
          rival.outcomeTimer = 2.4;
          this.setBanner('Smart yield! You avoided a nasty collision.', 2.2);
        } else {
          // (S, S) Stalemate!
          this.penaltySec += 1.2;
          rival.outcomeText = 'BOTH STOPPED! Hesitation (-1s)';
          rival.outcomeTimer = 2.4;
          soundEngine.playHorn();
          this.setBanner('Awkward standoff — both of you braked!', 2.2);
        }
      }
    }

    // ── Update Sparks & Skid Fades ──────────────────────────────────
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i]!;
      s.x += s.vx * dtRaw;
      s.y += s.vy * dtRaw;
      s.life -= dtRaw * 2.2;
      if (s.life <= 0) this.sparks.splice(i, 1);
    }
    for (const sk of this.skids) {
      sk.alpha = Math.max(0.18, sk.alpha - dtRaw * 0.08);
    }

    // Smooth camera follow ahead of player car
    const targetCamY = this.player.y + 68;
    this.cameraY += (targetCamY - this.cameraY) * Math.min(1, dtRaw * 8);

    // Update synthesized Web Audio engine rumble!
    soundEngine.updateEngine(this.player.vy / 170, input.up || this.player.vy > 30);

    // Check Finish Line!
    if (this.player.y >= this.mission.roadLength) {
      this.finished = true;
      soundEngine.stopEngine();
      soundEngine.playVictory();
    }
  }

  private spawnCrashSparks(x: number, y: number): void {
    for (let i = 0; i < 18; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 25 + Math.random() * 85;
      this.sparks.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 0.7 + Math.random() * 0.4,
        colorType: 'spark',
      });
    }
  }

  public getActiveCrossroads(): CrossroadsRival | null {
    for (const r of this.crossroadsRivals) {
      const d = r.crossY - this.player.y;
      if (d > -20 && d < 165) return r;
    }
    return null;
  }

  public getHudSnapshot(): LiveHudSnapshot {
    const road = isOnAsphalt(this.player.x, this.player.y, {
      mission: this.mission,
      shortcutOpen: this.shortcutOpen,
    });
    const seg = this.getSegmentSpeedLimit(road.nearestBranch, this.player.y);
    const active = this.getActiveCrossroads();
    return {
      elapsedSec: this.elapsedSec + this.penaltySec,
      speedKmh: Math.max(0, Math.round(this.player.vy * 0.72)),
      progressPct: Math.max(0, Math.min(100, Math.round((this.player.y / this.mission.roadLength) * 100))),
      playerBranch: road.nearestBranch,
      congestionLevel: seg.congestion,
      leftCars: this.leftCount,
      rightCars: this.rightCount,
      centerCars: this.centerCount,
      activeCrossroads: active
        ? {
            id: active.id,
            distancePx: Math.max(0, Math.round(active.crossY - this.player.y)),
            rivalPersonality: active.personality,
            resolved: active.resolved,
            outcomeText: active.outcomeText,
          }
        : null,
      bannerMessage: this.bannerMessage,
      tollPaid: this.player.tollPaid,
    };
  }

  public buildRoundSummary(): RoundSummary {
    const totalTime = Number((this.elapsedSec + this.penaltySec).toFixed(1));
    const leftInfo = this.getSegmentSpeedLimit('left', 900);
    const rightInfo = this.getSegmentSpeedLimit('right', 900);
    const centerInfo = this.mission.branches === 3 ? this.getSegmentSpeedLimit('center', 900) : null;

    // Approximate full route times for comparison
    const branchDist = this.mission.roadLength - 900;
    const leftAvg = Number((7.2 + branchDist / leftInfo.limit).toFixed(1));
    const rightAvg = Number((7.2 + branchDist / rightInfo.limit).toFixed(1));
    const centerAvg = centerInfo ? Number((7.2 + branchDist / centerInfo.limit).toFixed(1)) : null;

    // Detect player's predominant branch choice (from mid-road position)
    const playerBranch: RouteBranch =
      this.player.x < -38 ? 'left' : this.player.x > 38 ? 'right' : this.mission.branches === 3 ? 'center' : 'right';

    let isEquilibrium = false;
    let isOptimal = false;
    let insightHeadline = '';
    let insightBody = '';

    if (this.mission.id === 1) {
      isEquilibrium = this.roundNumber >= 2;
      isOptimal = this.roundNumber >= 2;
      insightHeadline =
        this.roundNumber === 1
          ? 'Morning 1 Jammed — Cars Rushed Left!'
          : 'Nash Equilibrium Reached!';
      insightBody =
        this.roundNumber === 1
          ? `84% of drivers piled onto the shiny Left Express (${leftAvg}s), while Right Boulevard cruised (${rightAvg}s)! Next round, watch drivers adapt.`
          : `Both roads balanced to nearly identical speeds (~${leftAvg}s vs ~${rightAvg}s). Neither lane offers a shortcut anymore — nobody gains by switching alone!`;
    } else if (this.mission.id === 2) {
      isOptimal = !this.shortcutOpen;
      isEquilibrium = true;
      insightHeadline = this.shortcutOpen
        ? "Braess's Paradox in Action!"
        : 'Shortcut Closed — City Flows Smoothly!';
      insightBody = this.shortcutOpen
        ? 'Every rational driver chased the new shortcut bridge, overloading BOTH bottlenecks. Adding a road made everyone slower!'
        : 'By closing that tempting bridge, drivers split 50/50 again and everybody arrived significantly faster!';
    } else if (this.mission.id === 3) {
      isOptimal = this.tollAmount >= 4 && this.tollAmount <= 8;
      isEquilibrium = true;
      insightHeadline = isOptimal
        ? 'Social Optimum Achieved!'
        : this.tollAmount === 0
          ? 'Selfish Gridlock (Price of Anarchy)'
          : 'Toll Too High — Underused Highway!';
      insightBody = isOptimal
        ? `Your $${this.tollAmount} toll nudged half the cars onto Right Avenue, eliminating the bottleneck for everyone! (${this.crossroadsWins} smart intersection reads!)`
        : this.tollAmount === 0
          ? 'With $0 toll, selfish drivers jammed Left Express even though splitting 50/50 saves time for the city. Try the $6 Smart Toll!'
          : 'A $14 toll pushed almost everyone off the highway, leaving the fast lanes empty and crowding the side road.';
    } else {
      isOptimal = !this.shortcutOpen && this.tollAmount >= 4 && this.tollAmount <= 8;
      isEquilibrium = true;
      insightHeadline = isOptimal
        ? 'Master Traffic Strategist!'
        : 'City Completed — Room to Optimize!';
      insightBody = isOptimal
        ? 'You spotted the Braess bridge trap, closed it, balanced the 3-way network with a smart toll, and survived the blackout crossroads!'
        : `Trip finished in ${totalTime}s. Remember: closing paradoxical bridges and pairing smart tolls prevents selfish bottlenecks!`;
    }

    let stars: 1 | 2 | 3 = 1;
    if (isOptimal && this.crossroadsCrashes === 0 && (this.predictionCorrect === true || this.predictionCorrect === null)) {
      stars = 3;
    } else if (isOptimal || totalTime <= this.mission.targetTimeSec + 2.5) {
      stars = 2;
    }

    return {
      missionId: this.mission.id,
      roundNumber: this.roundNumber,
      playerTimeSec: totalTime,
      leftAvgSec: leftAvg,
      rightAvgSec: rightAvg,
      centerAvgSec: centerAvg,
      leftCars: this.leftCount,
      rightCars: this.rightCount,
      centerCars: this.centerCount,
      playerBranch,
      crossroadsCrashes: this.crossroadsCrashes,
      crossroadsWins: this.crossroadsWins,
      shortcutOpen: this.shortcutOpen,
      tollAmount: this.tollAmount,
      predictionCorrect: this.predictionCorrect,
      isEquilibrium,
      isOptimal,
      stars,
      insightHeadline,
      insightBody,
    };
  }
}
