import type { GameSimulation } from '../game/GameSimulation';
import { MISSION_THEMES } from '../game/missionThemes';
import {
  clamp,
  CROSS_STREETS_T,
  getRoadHalfWidth,
  getRouteCenterX,
  getSplitEnvelope,
  SPLIT_WINDOWS,
} from '../game/roadGeometry';
import type { MissionId } from '../types/game';
import type { CarColorKey } from './PixelSprites';

interface CarBodyColors {
  main: string;
  light: string;
  dark: string;
  glow: string;
}

const CAR_SHADE_MAP: Record<CarColorKey, CarBodyColors> = {
  red: { main: '#ef4444', light: '#fca5a5', dark: '#991b1b', glow: 'rgba(239, 68, 68, 0.45)' },
  player: { main: '#06b6d4', light: '#a5f3fc', dark: '#155e75', glow: 'rgba(34, 211, 238, 0.45)' },
  amber: { main: '#f59e0b', light: '#fde68a', dark: '#92400e', glow: 'rgba(245, 158, 11, 0.4)' },
  emerald: { main: '#10b981', light: '#a7f3d0', dark: '#065f46', glow: 'rgba(16, 185, 129, 0.4)' },
  violet: { main: '#a855f7', light: '#e9d5ff', dark: '#581c87', glow: 'rgba(168, 85, 247, 0.4)' },
  white: { main: '#e2e8f0', light: '#ffffff', dark: '#64748b', glow: 'rgba(226, 232, 240, 0.35)' },
  rival: { main: '#fb7185', light: '#fecdd3', dark: '#9f1239', glow: 'rgba(251, 113, 133, 0.4)' },
};

const CAR_BASE_W = 14;
const CAR_BASE_H = 26;

/**
 * High-definition 3D perspective arcade Canvas 2D renderer.
 * Renders a night/twilight urban skyline with illuminated skyscrapers, neon tower, Ferris wheel,
 * shimmering waterfront reflections, wet-asphalt 3D multi-split highway, metallic guardrails,
 * green overhead highway gantry signs, warm orange streetlamps, and shaded 3D sports coupes.
 */
export class PixelRenderer {
  public bufW: number;
  public bufH: number;

  private skyCacheCanvas: HTMLCanvasElement;
  private skyCacheKey = '';

  constructor(initialW = 480, initialH = 270) {
    this.bufW = initialW;
    this.bufH = initialH;
    this.skyCacheCanvas = document.createElement('canvas');
  }

  private syncViewport(targetCanvas: HTMLCanvasElement): { W: number; H: number; horizonY: number } {
    const targetW = Math.max(640, targetCanvas.width || 960);
    const targetH = Math.max(360, targetCanvas.height || 540);
    const aspect = targetW / Math.max(1, targetH);
    this.bufH = 270;
    this.bufW = Math.max(380, Math.min(580, Math.round(270 * aspect)));
    return {
      W: targetCanvas.width,
      H: targetCanvas.height,
      horizonY: Math.round(targetCanvas.height * 0.235),
    };
  }

  private projectWorldY(
    wy: number,
    camY: number,
    H: number,
    horizonY: number
  ): { sy: number; scale: number } | null {
    const z = wy - camY;
    const denom = z + 42;
    if (denom <= 8) return null;
    const scale = 112 / denom;
    if (scale < 0.07 || scale > 1.9) return null;
    const playerScreenY = H * 0.79;
    const pad = H * 0.06;
    const refSpan = playerScreenY - horizonY + pad;
    const sy = horizonY + scale * refSpan - pad;
    return { sy, scale };
  }

  private worldYFromScreenY(sy: number, camY: number, H: number, horizonY: number): { wy: number; scale: number } {
    const playerScreenY = H * 0.79;
    const pad = H * 0.06;
    const refSpan = playerScreenY - horizonY + pad;
    const scale = Math.max(0.06, (sy - horizonY + pad) / Math.max(1, refSpan));
    const z = 112 / scale - 42;
    return { wy: camY + z, scale };
  }

  private ensureSkyCache(W: number, horizonY: number, missionId: MissionId): void {
    const key = `${W}x${horizonY}-m${missionId}`;
    if (this.skyCacheKey === key) return;
    this.skyCacheKey = key;

    this.skyCacheCanvas.width = W;
    this.skyCacheCanvas.height = Math.max(80, horizonY + 18);
    const ctx = this.skyCacheCanvas.getContext('2d');
    if (!ctx) return;

    const theme = MISSION_THEMES[missionId];
    const [tr, tg, tb] = theme.skyTopRGB;
    const [br, bg, bb] = theme.skyBottomRGB;
    const [sr, sg, sb] = theme.sunRGB;
    const [lr, lg, lb] = theme.horizonLineRGB;

    const grad = ctx.createLinearGradient(0, 0, 0, horizonY);
    grad.addColorStop(0, `rgb(${tr}, ${tg}, ${tb})`);
    grad.addColorStop(0.65, `rgb(${Math.round((tr + br) * 0.5)}, ${Math.round((tg + bg) * 0.5)}, ${Math.round((tb + bb) * 0.5)})`);
    grad.addColorStop(1, `rgb(${br}, ${bg}, ${bb})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, horizonY + 10);

    // Subtle stars
    ctx.fillStyle = 'rgba(240, 249, 255, 0.55)';
    for (let i = 0; i < 42; i++) {
      const sx = ((i * 197 + 41) % 997) / 997 * W;
      const sy = ((i * 131 + 17) % 883) / 883 * (horizonY * 0.65);
      ctx.fillRect(sx, sy, i % 3 === 0 ? 2 : 1.2, i % 3 === 0 ? 2 : 1.2);
    }

    // Distant glowing horizon aura
    const glow = ctx.createRadialGradient(W * 0.5, horizonY, 8, W * 0.5, horizonY, W * 0.45);
    glow.addColorStop(0, `rgba(${sr}, ${sg}, ${sb}, 0.35)`);
    glow.addColorStop(0.5, `rgba(${lr}, ${lg}, ${lb}, 0.16)`);
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, horizonY + 8);

    // City skyscrapers across horizon
    const buildingCount = 34;
    for (let i = 0; i < buildingCount; i++) {
      const bw = W * (0.02 + ((i * 7) % 5) * 0.006);
      const bh = horizonY * (0.28 + ((i * 19) % 11) * 0.055);
      const bx = (i / buildingCount) * W - 6;
      const by = horizonY - bh;

      ctx.fillStyle = i % 3 === 0 ? '#0b1730' : '#0f1f3d';
      ctx.fillRect(bx, by, bw, bh + 4);
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      ctx.fillRect(bx, by, bw, 2);

      // Lit neon windows
      const winCol = i % 4 === 0 ? `rgba(${lr}, ${lg}, ${lb}, 0.7)` : i % 3 === 0 ? 'rgba(250, 204, 21, 0.55)' : 'rgba(56, 189, 248, 0.5)';
      ctx.fillStyle = winCol;
      for (let wy = by + 5; wy < horizonY - 4; wy += 6) {
        for (let wx = bx + 3; wx < bx + bw - 4; wx += 5) {
          if (((Math.floor(wx) * 13 + Math.floor(wy) * 7 + i) & 3) !== 0) {
            ctx.fillRect(wx, wy, 2.2, 2.6);
          }
        }
      }
    }

    // Iconic glowing Neon Spire Tower (center-right)
    const towerX = W * 0.725;
    const spireH = horizonY * 0.92;
    ctx.fillStyle = '#112244';
    ctx.fillRect(towerX - 3, horizonY - spireH, 6, spireH);
    ctx.beginPath();
    ctx.ellipse(towerX, horizonY - spireH * 0.65, 14, 5, 0, 0, Math.PI * 2);
    ctx.fillStyle = `rgb(${lr}, ${lg}, ${lb})`;
    ctx.fill();
    ctx.fillStyle = '#f43f5e';
    ctx.fillRect(towerX - 1, horizonY - spireH - 12, 2, 12);

    // Neon Ferris Wheel on the right waterfront
    const fwX = W * 0.89;
    const fwY = horizonY - horizonY * 0.34;
    const fwR = horizonY * 0.28;
    ctx.strokeStyle = 'rgba(232, 121, 249, 0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(fwX, fwY, fwR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
    ctx.lineWidth = 1;
    for (let s = 0; s < 8; s++) {
      const a = (s / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(fwX, fwY);
      ctx.lineTo(fwX + Math.cos(a) * fwR, fwY + Math.sin(a) * fwR);
      ctx.stroke();
    }

    // Horizon neon accent trim
    ctx.fillStyle = `rgba(${lr}, ${lg}, ${lb}, 0.55)`;
    ctx.fillRect(0, horizonY - 1, W, 2);
  }

  private drawWaterfrontReflection(ctx: CanvasRenderingContext2D, W: number, H: number, horizonY: number, timeSec: number): void {
    const riverTop = horizonY;
    const riverH = H * 0.24;
    const grad = ctx.createLinearGradient(W * 0.68, riverTop, W, riverTop + riverH);
    grad.addColorStop(0, 'rgba(10, 24, 52, 0.0)');
    grad.addColorStop(0.28, 'rgba(10, 24, 52, 0.88)');
    grad.addColorStop(1, 'rgba(6, 14, 34, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(W * 0.68, riverTop, W * 0.32, riverH);

    // Shimmering neon water ripples on the right
    for (let i = 0; i < 22; i++) {
      const ry = riverTop + 4 + (i / 22) * (riverH * 0.8);
      const wave = Math.sin(timeSec * 3.2 + i * 1.1) * 8;
      const rx = W * 0.78 + (i % 5) * (W * 0.04) + wave;
      const rw = 12 + (i % 4) * 10;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(232, 121, 249, 0.28)' : 'rgba(56, 189, 248, 0.25)';
      ctx.fillRect(rx, ry, rw, 2);
    }
  }

  private drawOverheadSign(
    ctx: CanvasRenderingContext2D,
    cx: number,
    sy: number,
    spanHalf: number,
    scale: number,
    panels: readonly string[]
  ): void {
    if (scale < 0.14 || sy < 30) return;
    const archH = Math.max(18, 54 * scale);
    const pillarW = Math.max(2.5, 6 * scale);
    const barH = Math.max(8, 22 * scale);

    ctx.fillStyle = '#475569';
    ctx.fillRect(cx - spanHalf - pillarW, sy - archH, pillarW, archH);
    ctx.fillRect(cx + spanHalf, sy - archH, pillarW, archH);
    ctx.fillStyle = '#334155';
    ctx.fillRect(cx - spanHalf - pillarW, sy - archH + 3 * scale, spanHalf * 2 + pillarW * 2, Math.max(2, 4 * scale));

    const panelCount = panels.length;
    const gap = Math.max(3, 6 * scale);
    const totalW = spanHalf * 1.75;
    const pw = (totalW - gap * (panelCount - 1)) / panelCount;
    const startX = cx - totalW * 0.5;

    for (let i = 0; i < panelCount; i++) {
      const px = startX + i * (pw + gap);
      const py = sy - archH - barH * 0.25;
      ctx.fillStyle = '#065f46';
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = Math.max(1, 1.5 * scale);
      ctx.beginPath();
      ctx.roundRect(px, py, pw, barH, Math.max(2, 3 * scale));
      ctx.fill();
      ctx.stroke();

      if (scale > 0.28) {
        ctx.fillStyle = '#f8fafc';
        ctx.font = `800 ${Math.max(7, Math.round(10 * scale))}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(panels[i]!, px + pw * 0.5, py + barH * 0.52, pw - 4);
      }
    }
  }

  private drawTree3D(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number, seed: number): void {
    if (scale < 0.1) return;
    const r = Math.max(3, (12 + (seed % 4)) * scale);
    const trunkH = Math.max(3, 10 * scale);
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath();
    ctx.ellipse(x + 2 * scale, y + 1, r * 0.9, r * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#451a03';
    ctx.fillRect(x - 1.5 * scale, y - trunkH, 3 * scale, trunkH);

    const grad = ctx.createRadialGradient(x - r * 0.25, y - trunkH - r * 0.6, r * 0.1, x, y - trunkH - r * 0.4, r);
    grad.addColorStop(0, '#4ade80');
    grad.addColorStop(0.55, '#15803d');
    grad.addColorStop(1, '#052e16');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y - trunkH - r * 0.45, r, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawLampPost3D(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    scale: number,
    sideDir: -1 | 1,
    roadX: number
  ): void {
    if (scale < 0.13) return;
    const poleH = Math.max(8, 36 * scale);
    const armW = Math.max(4, 12 * scale) * (sideDir === -1 ? 1 : -1);

    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = Math.max(1, 2.2 * scale);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y - poleH);
    ctx.lineTo(x + armW, y - poleH);
    ctx.stroke();

    const bulbX = x + armW;
    const bulbY = y - poleH;
    const glow = ctx.createRadialGradient(bulbX, bulbY, 1, bulbX, bulbY, Math.max(6, 18 * scale));
    glow.addColorStop(0, 'rgba(255, 240, 180, 0.95)');
    glow.addColorStop(0.35, 'rgba(251, 146, 60, 0.45)');
    glow.addColorStop(1, 'rgba(251, 146, 60, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(bulbX, bulbY, Math.max(6, 18 * scale), 0, Math.PI * 2);
    ctx.fill();

    // Warm asphalt light pool
    const pool = ctx.createRadialGradient(roadX, y, 2, roadX, y, Math.max(10, 32 * scale));
    pool.addColorStop(0, 'rgba(251, 146, 60, 0.2)');
    pool.addColorStop(1, 'rgba(251, 146, 60, 0)');
    ctx.fillStyle = pool;
    ctx.beginPath();
    ctx.ellipse(roadX, y, Math.max(10, 32 * scale), Math.max(4, 12 * scale), 0, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawSportsCar3D(
    ctx: CanvasRenderingContext2D,
    sx: number,
    sy: number,
    colorKey: CarColorKey,
    braking: boolean,
    angle: number,
    scale: number,
    isPlayer: boolean
  ): void {
    const shade = CAR_SHADE_MAP[colorKey];
    const w = CAR_BASE_W * scale;
    const h = CAR_BASE_H * scale;

    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(angle);

    // Wet asphalt red taillight reflection trail behind car
    const trailGrad = ctx.createLinearGradient(0, h * 0.4, 0, h * (isPlayer ? 2.4 : 1.7));
    trailGrad.addColorStop(0, braking ? 'rgba(255, 45, 70, 0.52)' : 'rgba(239, 68, 68, 0.32)');
    trailGrad.addColorStop(1, 'rgba(239, 68, 68, 0)');
    ctx.fillStyle = trailGrad;
    ctx.fillRect(-w * 0.42, h * 0.35, w * 0.24, h * (isPlayer ? 2.0 : 1.3));
    ctx.fillRect(w * 0.18, h * 0.35, w * 0.24, h * (isPlayer ? 2.0 : 1.3));

    // Headlight beam cone ahead
    const headGrad = ctx.createLinearGradient(0, -h * 0.45, 0, -h * (isPlayer ? 3.2 : 2.1));
    headGrad.addColorStop(0, 'rgba(255, 250, 215, 0.36)');
    headGrad.addColorStop(1, 'rgba(255, 250, 215, 0)');
    ctx.fillStyle = headGrad;
    ctx.beginPath();
    ctx.moveTo(-w * 0.38, -h * 0.45);
    ctx.lineTo(-w * 1.15, -h * (isPlayer ? 3.2 : 2.1));
    ctx.lineTo(w * 1.15, -h * (isPlayer ? 3.2 : 2.1));
    ctx.lineTo(w * 0.38, -h * 0.45);
    ctx.closePath();
    ctx.fill();

    // 3D contact shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
    ctx.beginPath();
    ctx.roundRect(-w * 0.58, -h * 0.46, w * 1.16, h * 1.0, 4 * scale);
    ctx.fill();

    // Wheels peeking slightly from arches
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-w * 0.56, -h * 0.34, w * 0.12, h * 0.2);
    ctx.fillRect(w * 0.44, -h * 0.34, w * 0.12, h * 0.2);
    ctx.fillRect(-w * 0.56, h * 0.14, w * 0.12, h * 0.2);
    ctx.fillRect(w * 0.44, h * 0.14, w * 0.12, h * 0.2);

    // Main sculpted metallic chassis
    const bodyGrad = ctx.createLinearGradient(-w * 0.5, 0, w * 0.5, 0);
    bodyGrad.addColorStop(0, shade.dark);
    bodyGrad.addColorStop(0.25, shade.main);
    bodyGrad.addColorStop(0.5, shade.light);
    bodyGrad.addColorStop(0.75, shade.main);
    bodyGrad.addColorStop(1, shade.dark);
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.roundRect(-w * 0.5, -h * 0.5, w, h, 4.5 * scale);
    ctx.fill();

    // Hood contour lines
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = Math.max(0.6, 0.9 * scale);
    ctx.beginPath();
    ctx.moveTo(-w * 0.26, -h * 0.44);
    ctx.lineTo(-w * 0.2, -h * 0.14);
    ctx.moveTo(w * 0.26, -h * 0.44);
    ctx.lineTo(w * 0.2, -h * 0.14);
    ctx.stroke();

    // Dark tinted cabin / windshield
    ctx.fillStyle = '#09111f';
    ctx.beginPath();
    ctx.roundRect(-w * 0.36, -h * 0.2, w * 0.72, h * 0.46, 3 * scale);
    ctx.fill();

    // Roof panel with specular highlight
    ctx.fillStyle = shade.main;
    ctx.beginPath();
    ctx.roundRect(-w * 0.3, -h * 0.04, w * 0.6, h * 0.22, 2 * scale);
    ctx.fill();

    // Windshield glass sheen
    ctx.fillStyle = 'rgba(186, 230, 253, 0.35)';
    ctx.beginPath();
    ctx.moveTo(-w * 0.3, -h * 0.18);
    ctx.lineTo(w * 0.3, -h * 0.18);
    ctx.lineTo(w * 0.24, -h * 0.06);
    ctx.lineTo(-w * 0.24, -h * 0.06);
    ctx.closePath();
    ctx.fill();

    // Rear spoiler wing for player / sports racers
    ctx.fillStyle = shade.dark;
    ctx.fillRect(-w * 0.46, h * 0.38, w * 0.92, Math.max(1.5, 2.5 * scale));

    // LED headlights
    ctx.fillStyle = '#fefce8';
    ctx.fillRect(-w * 0.4, -h * 0.5, w * 0.22, Math.max(1.5, 2.2 * scale));
    ctx.fillRect(w * 0.18, -h * 0.5, w * 0.22, Math.max(1.5, 2.2 * scale));

    // Taillights / brake lights
    ctx.fillStyle = braking ? '#ff2d55' : '#dc2626';
    ctx.fillRect(-w * 0.42, h * 0.46, w * 0.26, Math.max(1.5, 2.5 * scale));
    ctx.fillRect(w * 0.16, h * 0.46, w * 0.26, Math.max(1.5, 2.5 * scale));

    ctx.restore();
  }

  public renderSimulation(targetCanvas: HTMLCanvasElement, sim: GameSimulation): void {
    const ctx = targetCanvas.getContext('2d');
    if (!ctx) return;
    const { W, H, horizonY } = this.syncViewport(targetCanvas);
    const camY = sim.cameraY;
    const rCount = sim.routeCount;
    const roadLen = sim.roadLength;
    const worldScaleX = W / 460;
    const halfW = W * 0.5;
    const pulse = Math.sin(sim.elapsedGlobal * 7) * 0.5 + 0.5;

    // ── Pass 0: Cached HD Sky & City Skyline + Animated Waterfront ──
    this.ensureSkyCache(W, horizonY, sim.missionId);
    ctx.drawImage(this.skyCacheCanvas, 0, 0);

    // Base twilight embankment ground
    const groundGrad = ctx.createLinearGradient(0, horizonY, 0, H);
    groundGrad.addColorStop(0, '#091826');
    groundGrad.addColorStop(0.35, '#0c2320');
    groundGrad.addColorStop(1, '#071a16');
    ctx.fillStyle = groundGrad;
    ctx.fillRect(0, horizonY, W, H - horizonY);

    this.drawWaterfrontReflection(ctx, W, H, horizonY, sim.elapsedGlobal);

    // ── Pass 1: Smooth Perspective 3D Highway Strips ──
    const strips = 68;
    const stripH = (H - horizonY) / strips;

    for (let s = 0; s < strips; s++) {
      const sy0 = horizonY + s * stripH;
      const sy1 = sy0 + stripH + 0.8;
      const p0 = this.worldYFromScreenY(sy0, camY, H, horizonY);
      const p1 = this.worldYFromScreenY(sy1, camY, H, horizonY);

      const wyMid = (p0.wy + p1.wy) * 0.5;
      const t0 = clamp(p0.wy / roadLen, 0, 1);
      const t1 = clamp(p1.wy / roadLen, 0, 1);
      const tMid = (t0 + t1) * 0.5;
      const { envelope } = getSplitEnvelope(tMid);
      const inSplit = envelope > 0.15;
      const band = Math.floor(wyMid / 28) & 1;

      // Cross avenue strips
      let onCross = false;
      if (wyMid >= 20 && wyMid <= roadLen - 20) {
        for (const ct of CROSS_STREETS_T) {
          if (Math.abs(wyMid - ct * roadLen) <= 10) {
            onCross = true;
            break;
          }
        }
      }
      if (onCross) {
        ctx.fillStyle = 'rgba(26, 36, 54, 0.85)';
        ctx.fillRect(0, sy0, W, sy1 - sy0);
      }

      for (let rIdx = 0; rIdx < rCount; rIdx++) {
        const isEliminated = sim.visual.eliminatedPlayerRoutes.includes(rIdx) && tMid > 0.36;
        const elimAnim = sim.visual.routeEliminationAnim[rIdx] ?? 0;
        if (isEliminated && elimAnim >= 1) continue;

        const cx0 = halfW + getRouteCenterX(rIdx, rCount, p0.wy, roadLen) * p0.scale * worldScaleX;
        const cx1 = halfW + getRouteCenterX(rIdx, rCount, p1.wy, roadLen) * p1.scale * worldScaleX;
        const hw0 = getRoadHalfWidth(t0, rCount) * p0.scale * worldScaleX;
        const hw1 = getRoadHalfWidth(t1, rCount) * p1.scale * worldScaleX;

        const cong = sim.visual.congestionByRoute[rIdx] ?? 0.25;
        const isRed = sim.visual.redRouteIdx === rIdx;
        const isGreen = sim.visual.greenRouteIdx === rIdx;
        const isNash = sim.visual.nashRouteIndices.includes(rIdx);
        const isPlayer = sim.visual.selectedPlayerRoute === rIdx;

        // Metallic guardrail outer skirt
        const railPad0 = hw0 + 6 * p0.scale * worldScaleX;
        const railPad1 = hw1 + 6 * p1.scale * worldScaleX;
        ctx.fillStyle = band === 0 ? '#334155' : '#475569';
        ctx.beginPath();
        ctx.moveTo(cx0 - railPad0, sy0);
        ctx.lineTo(cx0 + railPad0, sy0);
        ctx.lineTo(cx1 + railPad1, sy1);
        ctx.lineTo(cx1 - railPad1, sy1);
        ctx.closePath();
        ctx.fill();

        // Asphalt surface
        let roadCol = band === 0 ? '#182234' : '#1d293e';
        if (inSplit && cong > 0.56) {
          roadCol = '#2b1b2d';
        }
        ctx.fillStyle = isEliminated ? 'rgba(127, 29, 29, 0.5)' : roadCol;
        ctx.beginPath();
        ctx.moveTo(cx0 - hw0, sy0);
        ctx.lineTo(cx0 + hw0, sy0);
        ctx.lineTo(cx1 + hw1, sy1);
        ctx.lineTo(cx1 - hw1, sy1);
        ctx.closePath();
        ctx.fill();

        // Subtle wet-asphalt glossy center sheen
        ctx.fillStyle = 'rgba(148, 163, 184, 0.05)';
        ctx.beginPath();
        ctx.moveTo(cx0 - hw0 * 0.45, sy0);
        ctx.lineTo(cx0 + hw0 * 0.45, sy0);
        ctx.lineTo(cx1 + hw1 * 0.45, sy1);
        ctx.lineTo(cx1 - hw1 * 0.45, sy1);
        ctx.closePath();
        ctx.fill();

        // Glowing shoulder edges (amber by default, semantic colors in splits!)
        let edgeCol = '#f59e0b';
        if (inSplit && isRed) edgeCol = '#fb7185';
        else if (inSplit && isGreen) edgeCol = '#4ade80';
        else if (inSplit && isNash && pulse > 0.25) edgeCol = '#facc15';
        else if (inSplit && isPlayer) edgeCol = '#22d3ee';

        ctx.strokeStyle = edgeCol;
        ctx.lineWidth = Math.max(1, 2.2 * p1.scale);
        ctx.beginPath();
        ctx.moveTo(cx0 - hw0 + 2 * p0.scale, sy0);
        ctx.lineTo(cx1 - hw1 + 2 * p1.scale, sy1);
        ctx.moveTo(cx0 + hw0 - 2 * p0.scale, sy0);
        ctx.lineTo(cx1 + hw1 - 2 * p1.scale, sy1);
        ctx.stroke();

        // Dashed white lane markings
        if (Math.floor(wyMid / 16) % 2 === 0) {
          ctx.strokeStyle = 'rgba(241, 245, 249, 0.72)';
          ctx.lineWidth = Math.max(0.8, 1.8 * p1.scale);
          ctx.beginPath();
          ctx.moveTo(cx0, sy0);
          ctx.lineTo(cx1, sy1);
          ctx.stroke();
        }
      }
    }

    // ── Pass 2: Checkered Start & Finish Lines ──
    const drawFinishBar = (worldY: number, isFinish: boolean) => {
      const proj = this.projectWorldY(worldY, camY, H, horizonY);
      if (!proj || proj.sy < horizonY || proj.sy > H + 10) return;
      const cx = halfW + getRouteCenterX(0, rCount, worldY, roadLen) * proj.scale * worldScaleX;
      const span = 44 * proj.scale * worldScaleX;
      const sq = Math.max(3, 6 * proj.scale);
      for (let bx = cx - span; bx <= cx + span; bx += sq) {
        const odd = Math.floor((bx - cx) / sq) & 1;
        ctx.fillStyle = odd ? (isFinish ? '#4ade80' : '#f8fafc') : '#0f172a';
        ctx.fillRect(bx, proj.sy - 2, sq, Math.max(3, 5 * proj.scale));
      }
    };
    drawFinishBar(14, false);
    drawFinishBar(roadLen, true);

    // ── Pass 3: Roadside Trees, Streetlamps, Overhead Signs (Back-to-Front) ──
    const minRowY = Math.max(40, Math.floor(camY / 105) * 105);
    const maxRowY = Math.min(roadLen - 20, camY + 860);
    const rows: number[] = [];
    for (let wy = minRowY; wy <= maxRowY; wy += 105) rows.push(wy);
    rows.sort((a, b) => b - a);

    for (const wy of rows) {
      const proj = this.projectWorldY(wy, camY, H, horizonY);
      if (!proj || proj.sy < horizonY) continue;
      const { sy, scale } = proj;
      const t = clamp(wy / roadLen, 0, 1);
      const { envelope } = getSplitEnvelope(t);
      const seed = Math.abs(Math.floor(wy / 105) * 59);

      const leftRoad = halfW + (getRouteCenterX(0, rCount, wy, roadLen) - getRoadHalfWidth(t, rCount)) * scale * worldScaleX;
      const rightRoad = halfW + (getRouteCenterX(rCount - 1, rCount, wy, roadLen) + getRoadHalfWidth(t, rCount)) * scale * worldScaleX;

      this.drawLampPost3D(ctx, leftRoad - 10 * scale, sy, scale, -1, leftRoad + 14 * scale);
      this.drawLampPost3D(ctx, rightRoad + 10 * scale, sy, scale, 1, rightRoad - 14 * scale);

      this.drawTree3D(ctx, leftRoad - (26 + (seed % 14)) * scale * worldScaleX, sy + 4 * scale, scale, seed);
      if (rightRoad + 30 * scale < W * 0.84) {
        this.drawTree3D(ctx, rightRoad + (26 + (seed % 14)) * scale * worldScaleX, sy + 4 * scale, scale, seed + 3);
      }

      if (envelope > 0.72) {
        const medX = halfW + (getRouteCenterX(0, rCount, wy, roadLen) + 90) * scale * worldScaleX;
        if (rCount === 2) {
          this.drawTree3D(ctx, medX, sy, scale * 0.85, seed + 7);
        } else {
          this.drawTree3D(ctx, halfW - 60 * scale * worldScaleX, sy, scale * 0.8, seed + 5);
          this.drawTree3D(ctx, halfW + 60 * scale * worldScaleX, sy, scale * 0.8, seed + 9);
        }
      }
    }

    // Overhead Highway Gantry Signs before each split & at finish
    for (const sw of SPLIT_WINDOWS) {
      const signY = (sw.startT - 0.01) * roadLen;
      const proj = this.projectWorldY(signY, camY, H, horizonY);
      if (!proj || proj.sy < horizonY + 8 || proj.sy > H + 30) continue;
      const cx = halfW + getRouteCenterX(0, rCount, signY, roadLen) * proj.scale * worldScaleX;
      const spanHalf = 48 * proj.scale * worldScaleX;
      const labels =
        rCount === 2
          ? ['↖ Route A', 'Route B ↗']
          : ['↖ R1 Nord', '↑ R2 Midtown', 'R3 Tunnel ↗'];
      this.drawOverheadSign(ctx, cx, proj.sy, spanHalf, proj.scale, labels);
    }

    const finProj = this.projectWorldY(roadLen, camY, H, horizonY);
    if (finProj && finProj.sy > horizonY + 10) {
      const cx = halfW + getRouteCenterX(0, rCount, roadLen, roadLen) * finProj.scale * worldScaleX;
      this.drawOverheadSign(ctx, cx, finProj.sy, 54 * finProj.scale * worldScaleX, finProj.scale, ['🏁 CENTRE-VILLE — ARRIVÉE']);
    }

    // ── Pass 4: Tire Skid Marks ──
    for (const sk of sim.skidMarks) {
      const proj = this.projectWorldY(sk.y, camY, H, horizonY);
      if (!proj || proj.sy < horizonY || proj.sy >= H) continue;
      const sx = halfW + sk.x * proj.scale * worldScaleX;
      ctx.fillStyle = `rgba(15, 23, 42, ${sk.life * 0.65})`;
      ctx.fillRect(sx, proj.sy, Math.max(1.5, 3 * proj.scale), Math.max(2, 4 * proj.scale));
    }

    // ── Pass 5: 3D Sports Cars (Sorted Back-to-Front) ──
    const sorted = [...sim.vehicles].sort((a, b) => b.y - a.y);
    for (const v of sorted) {
      const proj = this.projectWorldY(v.y, camY, H, horizonY);
      if (!proj || proj.sy < horizonY - 4 || proj.sy > H + 40) continue;
      const sx = halfW + v.x * proj.scale * worldScaleX;
      this.drawSportsCar3D(
        ctx,
        sx,
        proj.sy,
        v.colorKey,
        v.braking,
        v.angle,
        proj.scale * Math.min(1.35, Math.max(0.9, worldScaleX * 0.65)),
        v.role === 'player'
      );
    }

    // ── Pass 6: Collision Sparks & Dust ──
    for (const sp of sim.sparks) {
      const proj = this.projectWorldY(sp.y, camY, H, horizonY);
      if (!proj || proj.sy < horizonY || proj.sy >= H) continue;
      const sx = halfW + sp.x * proj.scale * worldScaleX;
      ctx.fillStyle =
        sp.colorType === 'dust'
          ? `rgba(212, 188, 132, ${sp.life})`
          : sp.life > 0.4
            ? `rgba(254, 240, 138, ${sp.life})`
            : `rgba(244, 63, 94, ${sp.life})`;
      ctx.beginPath();
      ctx.arc(sx, proj.sy, Math.max(1.5, 2.5 * proj.scale), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  /**
   * HD 3D Perspective Title & Mission Hub Backdrop.
   */
  public renderTitleBackdrop(targetCanvas: HTMLCanvasElement, timeSec: number): void {
    const ctx = targetCanvas.getContext('2d');
    if (!ctx) return;
    const { W, H, horizonY } = this.syncViewport(targetCanvas);
    const scrollY = timeSec * 130;
    const worldScaleX = W / 460;
    const halfW = W * 0.5;

    this.ensureSkyCache(W, horizonY, 1);
    ctx.drawImage(this.skyCacheCanvas, 0, 0);

    const groundGrad = ctx.createLinearGradient(0, horizonY, 0, H);
    groundGrad.addColorStop(0, '#091826');
    groundGrad.addColorStop(1, '#071a16');
    ctx.fillStyle = groundGrad;
    ctx.fillRect(0, horizonY, W, H - horizonY);

    this.drawWaterfrontReflection(ctx, W, H, horizonY, timeSec);

    const strips = 56;
    const stripH = (H - horizonY) / strips;
    for (let s = 0; s < strips; s++) {
      const sy0 = horizonY + s * stripH;
      const sy1 = sy0 + stripH + 0.8;
      const p0 = this.worldYFromScreenY(sy0, scrollY, H, horizonY);
      const p1 = this.worldYFromScreenY(sy1, scrollY, H, horizonY);
      const wyMid = (p0.wy + p1.wy) * 0.5;
      const band = Math.floor(wyMid / 28) & 1;

      const hw0 = 72 * p0.scale * worldScaleX;
      const hw1 = 72 * p1.scale * worldScaleX;

      ctx.fillStyle = band === 0 ? '#334155' : '#475569';
      ctx.beginPath();
      ctx.moveTo(halfW - hw0 - 6 * p0.scale, sy0);
      ctx.lineTo(halfW + hw0 + 6 * p0.scale, sy0);
      ctx.lineTo(halfW + hw1 + 6 * p1.scale, sy1);
      ctx.lineTo(halfW - hw1 - 6 * p1.scale, sy1);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = band === 0 ? '#182234' : '#1d293e';
      ctx.beginPath();
      ctx.moveTo(halfW - hw0, sy0);
      ctx.lineTo(halfW + hw0, sy0);
      ctx.lineTo(halfW + hw1, sy1);
      ctx.lineTo(halfW - hw1, sy1);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = Math.max(1, 2 * p1.scale);
      ctx.beginPath();
      ctx.moveTo(halfW - hw0 + 2 * p0.scale, sy0);
      ctx.lineTo(halfW - hw1 + 2 * p1.scale, sy1);
      ctx.moveTo(halfW + hw0 - 2 * p0.scale, sy0);
      ctx.lineTo(halfW + hw1 - 2 * p1.scale, sy1);
      ctx.stroke();

      if (Math.floor(wyMid / 16) % 2 === 0) {
        ctx.strokeStyle = 'rgba(241, 245, 249, 0.72)';
        ctx.lineWidth = Math.max(0.8, 1.6 * p1.scale);
        ctx.beginPath();
        ctx.moveTo(halfW, sy0);
        ctx.lineTo(halfW, sy1);
        ctx.moveTo(halfW - hw0 * 0.5, sy0);
        ctx.lineTo(halfW - hw1 * 0.5, sy1);
        ctx.moveTo(halfW + hw0 * 0.5, sy0);
        ctx.lineTo(halfW + hw1 * 0.5, sy1);
        ctx.stroke();
      }
    }

    const minRow = Math.floor(scrollY / 100) * 100;
    const rows: number[] = [];
    for (let wy = minRow; wy <= scrollY + 800; wy += 100) rows.push(wy);
    rows.sort((a, b) => b - a);
    for (const wy of rows) {
      const proj = this.projectWorldY(wy, scrollY, H, horizonY);
      if (!proj || proj.sy < horizonY) continue;
      const hw = 72 * proj.scale * worldScaleX;
      this.drawLampPost3D(ctx, halfW - hw - 10 * proj.scale, proj.sy, proj.scale, -1, halfW - hw * 0.7);
      this.drawLampPost3D(ctx, halfW + hw + 10 * proj.scale, proj.sy, proj.scale, 1, halfW + hw * 0.7);
      this.drawTree3D(ctx, halfW - hw - 28 * proj.scale * worldScaleX, proj.sy, proj.scale, Math.floor(wy));
    }

    const lanes = [-46, -16, 16, 46];
    const colors: CarColorKey[] = ['red', 'amber', 'player', 'emerald', 'violet', 'white'];
    const cars = Array.from({ length: 6 }, (_, i) => ({
      i,
      z: ((i * 115 + timeSec * (55 + (i % 3) * 18)) % 650) + 25,
      laneWx: lanes[i % lanes.length]!,
      colKey: colors[i % colors.length]!,
    })).sort((a, b) => b.z - a.z);

    for (const c of cars) {
      const proj = this.projectWorldY(scrollY + c.z, scrollY, H, horizonY);
      if (!proj || proj.sy < horizonY) continue;
      const sx = halfW + c.laneWx * proj.scale * worldScaleX;
      this.drawSportsCar3D(
        ctx,
        sx,
        proj.sy,
        c.colKey,
        c.i % 4 === 0,
        0,
        proj.scale * Math.min(1.3, Math.max(0.9, worldScaleX * 0.65)),
        c.colKey === 'red'
      );
    }
  }
}
