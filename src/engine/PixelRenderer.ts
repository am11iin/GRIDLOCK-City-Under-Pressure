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
import type { CarColorKey } from './PixelSprites';

interface CarShade {
  body: string;
  roof: string;
  side: string;
  trim: string;
}

const CAR_SHADES: Record<CarColorKey, CarShade> = {
  red: { body: '#ef4444', roof: '#f87171', side: '#991b1b', trim: '#7f1d1d' },
  player: { body: '#06b6d4', roof: '#67e8f9', side: '#0e7490', trim: '#155e75' },
  amber: { body: '#f59e0b', roof: '#fcd34d', side: '#b45309', trim: '#78350f' },
  emerald: { body: '#10b981', roof: '#6ee7b7', side: '#047857', trim: '#064e3b' },
  violet: { body: '#a855f7', roof: '#d8b4fe', side: '#7e22ce', trim: '#581c87' },
  white: { body: '#e2e8f0', roof: '#ffffff', side: '#94a3b8', trim: '#475569' },
  rival: { body: '#fb7185', roof: '#fda4af', side: '#be123c', trim: '#881337' },
};

/**
 * Clean, ultra-readable HD Canvas 2D highway & stylized 3D vehicle renderer.
 * Uses continuous smooth splines for the multi-split highway, stylized 3D buildings & trees,
 * warm streetlights, crisp crosswalks, and detailed 3D-shaded sports/city cars.
 */
export class PixelRenderer {
  public bufW: number;
  public bufH: number;

  constructor(initialW = 480, initialH = 270) {
    this.bufW = initialW;
    this.bufH = initialH;
  }

  private getViewMetrics(targetCanvas: HTMLCanvasElement): {
    W: number;
    H: number;
    zoom: number;
    halfW: number;
  } {
    const W = Math.max(480, targetCanvas.width || 960);
    const H = Math.max(320, targetCanvas.height || 540);
    const zoom = H / 285;
    this.bufH = 270;
    this.bufW = Math.max(380, Math.min(580, Math.round(270 * (W / H))));
    return { W, H, zoom, halfW: W * 0.5 };
  }

  private drawBuilding25D(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    w: number,
    h: number,
    depth: number,
    seed: number,
    accentHex: string
  ): void {
    const x0 = cx - w * 0.5;
    const y0 = cy - h * 0.5;

    // Ground shadow
    ctx.fillStyle = 'rgba(3, 7, 16, 0.55)';
    ctx.beginPath();
    ctx.roundRect(x0 + depth * 0.6, y0 + depth * 0.7, w + depth * 0.4, h + depth * 0.4, 4);
    ctx.fill();

    // Extruded dark navy front wall
    ctx.fillStyle = '#0f1c33';
    ctx.fillRect(x0, y0 + h - depth, w, depth + 2);

    // Roof top
    ctx.fillStyle = '#182b4d';
    ctx.beginPath();
    ctx.roundRect(x0, y0 - depth * 0.4, w, h, 3);
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Warm lit windows on front wall & roof edge
    const stepX = Math.max(7, w * 0.2);
    const stepY = Math.max(6, depth * 0.38);
    for (let wy = y0 + h - depth + 4; wy < y0 + h - 3; wy += stepY) {
      for (let wx = x0 + 5; wx < x0 + w - 7; wx += stepX) {
        const lit = ((Math.floor(wx) * 17 + Math.floor(wy) * 11 + seed) & 3) !== 0;
        ctx.fillStyle = lit ? (seed % 5 === 0 ? accentHex : '#fbbf24') : '#1e293b';
        ctx.fillRect(wx, wy, 4, 4);
      }
    }
  }

  private drawLowPolyTree(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    radius: number,
    seed: number
  ): void {
    // Shadow
    ctx.fillStyle = 'rgba(2, 6, 16, 0.42)';
    ctx.beginPath();
    ctx.ellipse(cx + radius * 0.28, cy + radius * 0.28, radius * 0.95, radius * 0.6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Trunk
    ctx.fillStyle = '#451a03';
    ctx.fillRect(cx - radius * 0.16, cy - radius * 0.1, radius * 0.32, radius * 0.55);

    // Stylized low-poly canopy layers
    ctx.fillStyle = seed % 2 === 0 ? '#166534' : '#15803d';
    ctx.beginPath();
    ctx.arc(cx, cy - radius * 0.25, radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.arc(cx - radius * 0.22, cy - radius * 0.45, radius * 0.62, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#4ade80';
    ctx.beginPath();
    ctx.arc(cx - radius * 0.32, cy - radius * 0.55, radius * 0.28, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawStreetLamp(
    ctx: CanvasRenderingContext2D,
    postX: number,
    lampY: number,
    poolX: number,
    zoom: number
  ): void {
    // Warm amber pool of light on asphalt
    const poolR = 22 * zoom;
    const pool = ctx.createRadialGradient(poolX, lampY, 2, poolX, lampY, poolR);
    pool.addColorStop(0, 'rgba(251, 191, 36, 0.24)');
    pool.addColorStop(0.55, 'rgba(245, 158, 11, 0.09)');
    pool.addColorStop(1, 'rgba(245, 158, 11, 0)');
    ctx.fillStyle = pool;
    ctx.beginPath();
    ctx.arc(poolX, lampY, poolR, 0, Math.PI * 2);
    ctx.fill();

    // Lamp pole & head
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = Math.max(1.5, 1.4 * zoom);
    ctx.beginPath();
    ctx.moveTo(postX, lampY + 4 * zoom);
    ctx.lineTo(postX, lampY - 8 * zoom);
    ctx.lineTo(poolX * 0.35 + postX * 0.65, lampY - 8 * zoom);
    ctx.stroke();

    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(poolX * 0.35 + postX * 0.65, lampY - 8 * zoom, Math.max(2, 1.6 * zoom), 0, Math.PI * 2);
    ctx.fill();
  }

  /**
   * Draws a crisp, stylized 3D-shaded car (like modern low-poly 3D urban racers).
   */
  private drawStylizedCar3D(
    ctx: CanvasRenderingContext2D,
    sx: number,
    sy: number,
    colorKey: CarColorKey,
    braking: boolean,
    angle: number,
    zoom: number,
    isPlayer: boolean
  ): void {
    const shade = CAR_SHADES[colorKey];
    const w = 13.5 * zoom;
    const h = 24 * zoom;

    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(angle);

    // 1. Forward warm headlight cones on asphalt
    const beamLen = (isPlayer ? 46 : 30) * zoom;
    const headGrad = ctx.createLinearGradient(0, -h * 0.45, 0, -h * 0.45 - beamLen);
    headGrad.addColorStop(0, 'rgba(254, 249, 195, 0.36)');
    headGrad.addColorStop(1, 'rgba(254, 249, 195, 0)');
    ctx.fillStyle = headGrad;
    ctx.beginPath();
    ctx.moveTo(-w * 0.38, -h * 0.46);
    ctx.lineTo(-w * 1.15, -h * 0.45 - beamLen);
    ctx.lineTo(w * 1.15, -h * 0.45 - beamLen);
    ctx.lineTo(w * 0.38, -h * 0.46);
    ctx.closePath();
    ctx.fill();

    // 2. Soft rear taillight glow on asphalt
    const tailLen = (braking ? 24 : 14) * zoom;
    const tailGrad = ctx.createLinearGradient(0, h * 0.45, 0, h * 0.45 + tailLen);
    tailGrad.addColorStop(0, braking ? 'rgba(255, 45, 70, 0.58)' : 'rgba(239, 68, 68, 0.32)');
    tailGrad.addColorStop(1, 'rgba(239, 68, 68, 0)');
    ctx.fillStyle = tailGrad;
    ctx.fillRect(-w * 0.45, h * 0.44, w * 0.9, tailLen);

    // 3. Soft 3D ground shadow
    ctx.fillStyle = 'rgba(2, 6, 14, 0.62)';
    ctx.beginPath();
    ctx.roundRect(-w * 0.54 + 2 * zoom, -h * 0.46 + 2.5 * zoom, w * 1.08, h * 0.98, 4 * zoom);
    ctx.fill();

    // 4. Four dark tires slightly recessed under fenders
    ctx.fillStyle = '#090d16';
    const tw = w * 0.14;
    const th = h * 0.21;
    ctx.fillRect(-w * 0.55, -h * 0.34, tw, th);
    ctx.fillRect(w * 0.41, -h * 0.34, tw, th);
    ctx.fillRect(-w * 0.55, h * 0.14, tw, th);
    ctx.fillRect(w * 0.41, h * 0.14, tw, th);

    // 5. Main 3D body shell (side bevel + sculpted metallic hood/trunk)
    ctx.fillStyle = shade.side;
    ctx.beginPath();
    ctx.roundRect(-w * 0.5, -h * 0.5, w, h, 4.5 * zoom);
    ctx.fill();

    const bodyGrad = ctx.createLinearGradient(-w * 0.42, 0, w * 0.42, 0);
    bodyGrad.addColorStop(0, shade.body);
    bodyGrad.addColorStop(0.5, shade.roof);
    bodyGrad.addColorStop(1, shade.body);
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.roundRect(-w * 0.43, -h * 0.48, w * 0.86, h * 0.94, 4 * zoom);
    ctx.fill();

    // Subtle hood lines
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.lineWidth = Math.max(0.8, 0.6 * zoom);
    ctx.beginPath();
    ctx.moveTo(-w * 0.22, -h * 0.42);
    ctx.lineTo(-w * 0.18, -h * 0.16);
    ctx.moveTo(w * 0.22, -h * 0.42);
    ctx.lineTo(w * 0.18, -h * 0.16);
    ctx.stroke();

    // 6. Tinted 3D Cabin Glass (front windshield, side windows, rear glass)
    ctx.fillStyle = '#0b1528';
    ctx.beginPath();
    ctx.roundRect(-w * 0.36, -h * 0.19, w * 0.72, h * 0.48, 3 * zoom);
    ctx.fill();

    // Front windshield glass highlight
    ctx.fillStyle = 'rgba(186, 230, 253, 0.35)';
    ctx.beginPath();
    ctx.moveTo(-w * 0.31, -h * 0.16);
    ctx.lineTo(w * 0.31, -h * 0.16);
    ctx.lineTo(w * 0.24, -h * 0.04);
    ctx.lineTo(-w * 0.24, -h * 0.04);
    ctx.closePath();
    ctx.fill();

    // Raised 3D roof panel
    ctx.fillStyle = shade.roof;
    ctx.beginPath();
    ctx.roundRect(-w * 0.27, -h * 0.03, w * 0.54, h * 0.22, 2.5 * zoom);
    ctx.fill();

    // Side mirrors
    ctx.fillStyle = shade.side;
    ctx.fillRect(-w * 0.58, -h * 0.15, w * 0.1, h * 0.07);
    ctx.fillRect(w * 0.48, -h * 0.15, w * 0.1, h * 0.07);

    // Rear spoiler on player car
    if (isPlayer) {
      ctx.fillStyle = shade.trim;
      ctx.beginPath();
      ctx.roundRect(-w * 0.44, h * 0.38, w * 0.88, h * 0.09, 1.5 * zoom);
      ctx.fill();
    }

    // Bright LED headlights
    ctx.fillStyle = '#fefce8';
    ctx.beginPath();
    ctx.roundRect(-w * 0.38, -h * 0.49, w * 0.22, h * 0.07, 1 * zoom);
    ctx.roundRect(w * 0.16, -h * 0.49, w * 0.22, h * 0.07, 1 * zoom);
    ctx.fill();

    // Bright red brake / taillights
    ctx.fillStyle = braking ? '#ff1e4d' : '#ef4444';
    ctx.beginPath();
    ctx.roundRect(-w * 0.4, h * 0.44, w * 0.24, h * 0.07, 1 * zoom);
    ctx.roundRect(w * 0.16, h * 0.44, w * 0.24, h * 0.07, 1 * zoom);
    ctx.fill();

    ctx.restore();
  }

  public renderSimulation(targetCanvas: HTMLCanvasElement, sim: GameSimulation): void {
    const ctx = targetCanvas.getContext('2d');
    if (!ctx) return;
    const { W, H, zoom, halfW } = this.getViewMetrics(targetCanvas);
    const camY = sim.cameraY;
    const rCount = sim.routeCount;
    const roadLen = sim.roadLength;
    const theme = MISSION_THEMES[sim.missionId];
    const pulse = Math.sin(sim.elapsedGlobal * 7) * 0.5 + 0.5;

    const worldToScreenY = (wy: number) => H - (wy - camY) * zoom;

    // ── Pass 0: Clean Stylized Night City Ground & Subtle Park Grid ──
    ctx.fillStyle = '#0b1829';
    ctx.fillRect(0, 0, W, H);

    // Subtle urban block lines scrolling smoothly
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.045)';
    ctx.lineWidth = 1;
    const gridStep = 55 * zoom;
    const yStartWorld = Math.floor(camY / 55) * 55;
    for (let wy = yStartWorld; wy <= camY + H / zoom + 60; wy += 55) {
      const sy = worldToScreenY(wy);
      ctx.beginPath();
      ctx.moveTo(0, sy);
      ctx.lineTo(W, sy);
      ctx.stroke();
    }
    for (let gx = (halfW % gridStep) - gridStep; gx < W; gx += gridStep) {
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, H);
      ctx.stroke();
    }

    // ── Pass 1: Cross-Streets with Clean White Zebra Crosswalks ──
    for (const ct of CROSS_STREETS_T) {
      const wy = ct * roadLen;
      const sy = worldToScreenY(wy);
      if (sy < -40 * zoom || sy > H + 40 * zoom) continue;
      const bandH = 20 * zoom;
      ctx.fillStyle = '#182438';
      ctx.fillRect(0, sy - bandH * 0.5, W, bandH);
      ctx.fillStyle = '#334155';
      ctx.fillRect(0, sy - bandH * 0.5, W, 2 * zoom);
      ctx.fillRect(0, sy + bandH * 0.5 - 2 * zoom, W, 2 * zoom);

      // Zebra crosswalk stripes outside/across road
      ctx.fillStyle = 'rgba(241, 245, 249, 0.55)';
      for (let sx = halfW - 220 * zoom; sx <= halfW + 220 * zoom; sx += 12 * zoom) {
        ctx.fillRect(sx, sy - bandH * 0.34, 6 * zoom, bandH * 0.68);
      }
    }

    // ── Pass 2: Continuous Smooth Multi-Split Highway Branches ──
    const minWorldY = Math.max(-20, camY - 24);
    const maxWorldY = Math.min(roadLen + 60, camY + H / zoom + 32);
    const yStep = 10;
    const samples: number[] = [];
    for (let wy = minWorldY; wy <= maxWorldY; wy += yStep) samples.push(wy);
    if (samples[samples.length - 1] !== maxWorldY) samples.push(maxWorldY);

    for (let rIdx = 0; rIdx < rCount; rIdx++) {
      const isRed = sim.visual.redRouteIdx === rIdx;
      const isGreen = sim.visual.greenRouteIdx === rIdx;
      const isNash = sim.visual.nashRouteIndices.includes(rIdx);
      const isPlayer = sim.visual.selectedPlayerRoute === rIdx;
      const cong = sim.visual.congestionByRoute[rIdx] ?? 0.25;

      // Filter active samples (stop eliminated branch smoothly after split 0)
      const branchPts = samples
        .map((wy) => {
          const t = clamp(wy / roadLen, 0, 1);
          const cx = halfW + getRouteCenterX(rIdx, rCount, wy, roadLen) * zoom;
          const hw = getRoadHalfWidth(t, rCount) * zoom;
          const sy = worldToScreenY(wy);
          const { envelope } = getSplitEnvelope(t);
          const eliminated = sim.visual.eliminatedPlayerRoutes.includes(rIdx) && t > 0.36;
          return { wy, t, cx, hw, sy, inSplit: envelope > 0.15, eliminated };
        })
        .filter((p) => !p.eliminated);

      if (branchPts.length < 2) continue;

      // Outer curb / sidewalk polygon
      ctx.fillStyle = '#293548';
      ctx.beginPath();
      branchPts.forEach((p, i) => {
        if (i === 0) ctx.moveTo(p.cx - p.hw - 4 * zoom, p.sy);
        else ctx.lineTo(p.cx - p.hw - 4 * zoom, p.sy);
      });
      for (let i = branchPts.length - 1; i >= 0; i--) {
        const p = branchPts[i]!;
        ctx.lineTo(p.cx + p.hw + 4 * zoom, p.sy);
      }
      ctx.closePath();
      ctx.fill();

      // Main asphalt polygon
      ctx.fillStyle = cong > 0.62 && sim.missionId === 3 && rIdx === 2 ? '#291a26' : '#1b273b';
      ctx.beginPath();
      branchPts.forEach((p, i) => {
        if (i === 0) ctx.moveTo(p.cx - p.hw, p.sy);
        else ctx.lineTo(p.cx - p.hw, p.sy);
      });
      for (let i = branchPts.length - 1; i >= 0; i--) {
        const p = branchPts[i]!;
        ctx.lineTo(p.cx + p.hw, p.sy);
      }
      ctx.closePath();
      ctx.fill();

      // Subtle glossy center lane highlight
      ctx.fillStyle = 'rgba(255, 255, 255, 0.035)';
      ctx.beginPath();
      branchPts.forEach((p, i) => {
        if (i === 0) ctx.moveTo(p.cx - p.hw * 0.45, p.sy);
        else ctx.lineTo(p.cx - p.hw * 0.45, p.sy);
      });
      for (let i = branchPts.length - 1; i >= 0; i--) {
        const p = branchPts[i]!;
        ctx.lineTo(p.cx + p.hw * 0.45, p.sy);
      }
      ctx.closePath();
      ctx.fill();

      // Clean edge lines (subtle semantic tint in split zones)
      for (let i = 0; i < branchPts.length - 1; i++) {
        const p0 = branchPts[i]!;
        const p1 = branchPts[i + 1]!;
        if (p0.eliminated) continue;

        let edgeCol = '#e2e8f0';
        if (p0.inSplit) {
          if (isRed) edgeCol = '#fb7185';
          else if (isGreen) edgeCol = '#4ade80';
          else if (isNash && pulse > 0.25) edgeCol = '#facc15';
          else if (isPlayer) edgeCol = '#22d3ee';
          else edgeCol = '#f59e0b';
        }

        ctx.strokeStyle = edgeCol;
        ctx.lineWidth = Math.max(1.5, 1.5 * zoom);
        ctx.beginPath();
        ctx.moveTo(p0.cx - p0.hw + 1.5 * zoom, p0.sy);
        ctx.lineTo(p1.cx - p1.hw + 1.5 * zoom, p1.sy);
        ctx.moveTo(p0.cx + p0.hw - 1.5 * zoom, p0.sy);
        ctx.lineTo(p1.cx + p1.hw - 1.5 * zoom, p1.sy);
        ctx.stroke();
      }

      // Crisp dashed center line
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.78)';
      ctx.lineWidth = Math.max(1.4, 1.3 * zoom);
      ctx.setLineDash([8 * zoom, 8 * zoom]);
      ctx.lineDashOffset = (camY * zoom) % (16 * zoom);
      ctx.beginPath();
      branchPts.forEach((p, i) => {
        if (i === 0) ctx.moveTo(p.cx, p.sy);
        else ctx.lineTo(p.cx, p.sy);
      });
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // ── Pass 3: Start, Finish & Split Route Badges ──
    const drawCheckers = (worldY: number, label: string, accent: string) => {
      const sy = worldToScreenY(worldY);
      if (sy < -30 * zoom || sy > H + 30 * zoom) return;
      const cx = halfW + getRouteCenterX(0, rCount, worldY, roadLen) * zoom;
      const span = 42 * zoom;
      const sq = 6 * zoom;
      for (let bx = cx - span; bx <= cx + span; bx += sq) {
        const odd = Math.floor((bx - cx) / sq) & 1;
        ctx.fillStyle = odd ? accent : '#0f172a';
        ctx.fillRect(bx, sy - 3 * zoom, sq, 6 * zoom);
      }
      ctx.fillStyle = 'rgba(6, 15, 30, 0.85)';
      ctx.beginPath();
      ctx.roundRect(cx - 34 * zoom, sy - 18 * zoom, 68 * zoom, 11 * zoom, 3 * zoom);
      ctx.fill();
      ctx.fillStyle = accent;
      ctx.font = `900 ${Math.round(7.5 * zoom)}px monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, cx, sy - 12.2 * zoom);
    };
    drawCheckers(18, 'DÉPART', '#e2e8f0');
    drawCheckers(roadLen, 'ARRIVÉE', '#4ade80');

    // Clean painted branch badges inside each split
    for (const sw of SPLIT_WINDOWS) {
      const signY = (sw.peakStartT + 0.025) * roadLen;
      const sy = worldToScreenY(signY);
      if (sy < -20 * zoom || sy > H + 20 * zoom) continue;
      for (let rIdx = 0; rIdx < rCount; rIdx++) {
        if (sim.visual.eliminatedPlayerRoutes.includes(rIdx) && sw.id > 0) continue;
        const cx = halfW + getRouteCenterX(rIdx, rCount, signY, roadLen) * zoom;
        const tag = rCount === 2 ? (rIdx === 0 ? 'A' : 'B') : `R${rIdx + 1}`;
        ctx.fillStyle = 'rgba(6, 15, 30, 0.82)';
        ctx.strokeStyle =
          sim.visual.redRouteIdx === rIdx
            ? '#fb7185'
            : sim.visual.greenRouteIdx === rIdx
              ? '#4ade80'
              : '#38bdf8';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(cx - 11 * zoom, sy - 7 * zoom, 22 * zoom, 14 * zoom, 3 * zoom);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#f8fafc';
        ctx.font = `900 ${Math.round(8.5 * zoom)}px monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(tag, cx, sy + 0.5);
      }
    }

    // ── Pass 4: Tire Skid Marks ──
    for (const sk of sim.skidMarks) {
      const sy = worldToScreenY(sk.y);
      if (sy < -10 || sy > H + 10) continue;
      const sx = halfW + sk.x * zoom;
      ctx.fillStyle = `rgba(10, 15, 25, ${sk.life * 0.7})`;
      ctx.fillRect(sx - 1.5 * zoom, sy - 2 * zoom, 3 * zoom, 4 * zoom);
    }

    // ── Pass 5: Detailed 3D-Shaded Cars ──
    const sorted = [...sim.vehicles].sort((a, b) => a.y - b.y);
    for (const v of sorted) {
      const sy = worldToScreenY(v.y);
      if (sy < -50 * zoom || sy > H + 50 * zoom) continue;
      const sx = halfW + v.x * zoom;
      this.drawStylizedCar3D(ctx, sx, sy, v.colorKey, v.braking, v.angle, zoom, v.role === 'player');
    }

    // ── Pass 6: Stylized 3D Roadside Buildings, Trees & Streetlamps ──
    const minRowY = Math.floor(Math.max(0, camY - 50) / 115) * 115;
    const maxRowY = camY + H / zoom + 70;
    const outerSpread = rCount === 3 ? 178 : 154;

    for (let wy = minRowY; wy <= maxRowY; wy += 115) {
      if (wy < 40 || wy > roadLen - 20) continue;
      const sy = worldToScreenY(wy);
      const seed = Math.abs(Math.floor(wy / 115) * 59);
      const t = clamp(wy / roadLen, 0, 1);
      const { envelope } = getSplitEnvelope(t);

      const edgeL = halfW + (getRouteCenterX(0, rCount, wy, roadLen) - getRoadHalfWidth(t, rCount) - 5) * zoom;
      const edgeR = halfW + (getRouteCenterX(rCount - 1, rCount, wy, roadLen) + getRoadHalfWidth(t, rCount) + 5) * zoom;
      this.drawStreetLamp(ctx, edgeL, sy, edgeL + 16 * zoom, zoom);
      this.drawStreetLamp(ctx, edgeR, sy, edgeR - 16 * zoom, zoom);

      const leftX = halfW - (outerSpread + (seed % 14)) * zoom;
      const rightX = halfW + (outerSpread + (seed % 14)) * zoom;
      if ((seed & 1) === 0) {
        this.drawBuilding25D(ctx, leftX, sy, 34 * zoom, 26 * zoom, 12 * zoom, seed, theme.accentHex);
        this.drawLowPolyTree(ctx, rightX, sy + 8 * zoom, 9.5 * zoom, seed + 2);
      } else {
        this.drawLowPolyTree(ctx, leftX + 4 * zoom, sy + 5 * zoom, 9 * zoom, seed + 1);
        this.drawBuilding25D(ctx, rightX, sy, 36 * zoom, 28 * zoom, 13 * zoom, seed + 5, theme.accentHex);
      }

      if (envelope > 0.72) {
        if (rCount === 2) {
          const medX = halfW + (getRouteCenterX(0, rCount, wy, roadLen) + 90) * zoom;
          if ((seed & 2) === 0) this.drawLowPolyTree(ctx, medX, sy, 8.5 * zoom, seed + 9);
          else this.drawBuilding25D(ctx, medX, sy, 24 * zoom, 18 * zoom, 9 * zoom, seed + 11, theme.accentHex);
        } else {
          this.drawLowPolyTree(ctx, halfW - 60 * zoom, sy, 7.5 * zoom, seed + 7);
          this.drawLowPolyTree(ctx, halfW + 60 * zoom, sy, 7.5 * zoom, seed + 13);
        }
      }
    }

    // ── Pass 7: Collision Sparks & Dust ──
    for (const sp of sim.sparks) {
      const sy = worldToScreenY(sp.y);
      if (sy < -10 || sy > H + 10) continue;
      const sx = halfW + sp.x * zoom;
      ctx.fillStyle =
        sp.colorType === 'dust'
          ? `rgba(212, 188, 132, ${sp.life})`
          : sp.life > 0.4
            ? `rgba(254, 240, 138, ${sp.life})`
            : `rgba(244, 63, 94, ${sp.life})`;
      ctx.beginPath();
      ctx.arc(sx, sy, 2 * zoom, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  /**
   * Clean Highway Showcase used when TitleScreen backdrop is inactive.
   */
  public renderTitleBackdrop(targetCanvas: HTMLCanvasElement, timeSec: number): void {
    const ctx = targetCanvas.getContext('2d');
    if (!ctx) return;
    const { W, H, zoom, halfW } = this.getViewMetrics(targetCanvas);
    const scrollY = timeSec * 90;

    ctx.fillStyle = '#091324';
    ctx.fillRect(0, 0, W, H);

    const roadHW = 74 * zoom;
    ctx.fillStyle = '#293548';
    ctx.fillRect(halfW - roadHW - 5 * zoom, 0, (roadHW + 5 * zoom) * 2, H);
    ctx.fillStyle = '#1b273b';
    ctx.fillRect(halfW - roadHW, 0, roadHW * 2, H);

    ctx.strokeStyle = 'rgba(250, 204, 21, 0.75)';
    ctx.lineWidth = Math.max(1.4, 1.3 * zoom);
    ctx.setLineDash([8 * zoom, 8 * zoom]);
    ctx.lineDashOffset = (scrollY * zoom) % (16 * zoom);
    ctx.beginPath();
    ctx.moveTo(halfW, 0);
    ctx.lineTo(halfW, H);
    ctx.stroke();
    ctx.setLineDash([]);

    const lanes = [-46, -16, 16, 46];
    const colors: CarColorKey[] = ['red', 'amber', 'player', 'emerald', 'violet', 'white'];
    for (let i = 0; i < 6; i++) {
      const sy = H - (((scrollY * 0.55 + i * 75) % (H / zoom + 60)) - 30) * zoom;
      const sx = halfW + lanes[i % lanes.length]! * zoom;
      this.drawStylizedCar3D(ctx, sx, sy, colors[i % colors.length]!, i % 4 === 0, 0, zoom, colors[i % colors.length] === 'red');
    }
  }
}
