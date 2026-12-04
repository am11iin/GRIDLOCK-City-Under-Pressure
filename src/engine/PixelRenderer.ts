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
import { packColor, SUMMER_PALETTE, unpackRGBA, type CityPalette } from '../game/seasons';
import type { MissionId } from '../types/game';
import { getCarSprite, getGlyph, type CarColorKey } from './PixelSprites';

const HORIZON_Y = 48;
const PLAYER_SCREEN_Y = 214;
const PERSPECTIVE_PAD = 16;
const REF_SPAN = PLAYER_SCREEN_Y - HORIZON_Y + PERSPECTIVE_PAD;
const Z_REF = 105;
const Z_OFFSET = 37;

function lerpChannel(a: number, b: number, t: number): number {
  return Math.round(a + (b - a) * t);
}

function blendColor(colA: number, colB: number, t: number): number {
  if (t <= 0) return colA;
  if (t >= 1) return colB;
  const [r1, g1, b1] = unpackRGBA(colA);
  const [r2, g2, b2] = unpackRGBA(colB);
  return packColor(lerpChannel(r1, r2, t), lerpChannel(g1, g2, t), lerpChannel(b1, b2, t));
}

/**
 * Pseudo-3D arcade software renderer using a direct Uint32Array ImageData buffer.
 * Projects the multi-split highway, alternating terrain speed bands, extruded 3D city blocks,
 * highway lamp posts, overhead arches, and scaled vehicles toward a Downtown horizon.
 */
export class PixelRenderer {
  private offscreen: HTMLCanvasElement;
  private offCtx: CanvasRenderingContext2D;
  private imageData: ImageData;
  private buf32: Uint32Array;
  public bufW: number;
  public bufH: number;

  constructor(initialW = 480, initialH = 270) {
    this.bufW = initialW;
    this.bufH = initialH;
    this.offscreen = document.createElement('canvas');
    this.offscreen.width = initialW;
    this.offscreen.height = initialH;
    const ctx = this.offscreen.getContext('2d');
    if (!ctx) throw new Error('Could not acquire 2D context for offscreen pixel buffer');
    this.offCtx = ctx;
    this.imageData = this.offCtx.createImageData(initialW, initialH);
    this.buf32 = new Uint32Array(this.imageData.data.buffer);
  }

  public syncBufferSize(displayWidth: number, displayHeight: number): void {
    if (displayWidth <= 0 || displayHeight <= 0) return;
    const targetH = 270;
    const aspect = displayWidth / displayHeight;
    const targetW = Math.max(380, Math.min(580, Math.round(targetH * aspect)));
    if (targetW !== this.bufW || targetH !== this.bufH) {
      this.bufW = targetW;
      this.bufH = targetH;
      this.offscreen.width = targetW;
      this.offscreen.height = targetH;
      this.imageData = this.offCtx.createImageData(targetW, targetH);
      this.buf32 = new Uint32Array(this.imageData.data.buffer);
    }
  }

  private projectWorldY(wy: number, camY: number): { sy: number; scale: number } | null {
    const z = wy - camY;
    const denom = z + Z_OFFSET;
    if (denom <= 6) return null;
    const scale = Z_REF / denom;
    if (scale < 0.08 || scale > 1.75) return null;
    const sy = Math.round(HORIZON_Y + scale * REF_SPAN - PERSPECTIVE_PAD);
    return { sy, scale };
  }

  private setPx(x: number, y: number, color: number): void {
    if (x < 0 || x >= this.bufW || y < 0 || y >= this.bufH) return;
    this.buf32[y * this.bufW + x] = color;
  }

  private addLightPx(x: number, y: number, rAdd: number, gAdd: number, bAdd: number): void {
    if (x < 0 || x >= this.bufW || y < 0 || y >= this.bufH) return;
    const idx = y * this.bufW + x;
    const [r, g, b] = unpackRGBA(this.buf32[idx]!);
    this.buf32[idx] = packColor(
      Math.min(255, r + rAdd),
      Math.min(255, g + gAdd),
      Math.min(255, b + bAdd),
      255
    );
  }

  private fillRect(x: number, y: number, w: number, h: number, color: number): void {
    const x0 = Math.max(0, Math.floor(x));
    const y0 = Math.max(0, Math.floor(y));
    const x1 = Math.min(this.bufW, Math.floor(x + w));
    const y1 = Math.min(this.bufH, Math.floor(y + h));
    for (let py = y0; py < y1; py++) {
      const rowOffset = py * this.bufW;
      for (let px = x0; px < x1; px++) {
        this.buf32[rowOffset + px] = color;
      }
    }
  }

  private drawCircle(cx: number, cy: number, radius: number, color: number): void {
    const r2 = radius * radius;
    const x0 = Math.max(0, Math.floor(cx - radius));
    const x1 = Math.min(this.bufW - 1, Math.ceil(cx + radius));
    const y0 = Math.max(0, Math.floor(cy - radius));
    const y1 = Math.min(this.bufH - 1, Math.ceil(cy + radius));
    for (let py = y0; py <= y1; py++) {
      const dy = py - cy;
      for (let px = x0; px <= x1; px++) {
        const dx = px - cx;
        if (dx * dx + dy * dy <= r2) {
          this.buf32[py * this.bufW + px] = color;
        }
      }
    }
  }

  private drawMiniText(text: string, startX: number, startY: number, color: number, scale = 1): void {
    let cursor = Math.round(startX);
    const yBase = Math.round(startY);
    for (let i = 0; i < text.length; i++) {
      const glyph = getGlyph(text[i]!);
      if (glyph) {
        for (let gy = 0; gy < 5; gy++) {
          const rowBits = glyph[gy]!;
          for (let gx = 0; gx < 3; gx++) {
            if ((rowBits >> (2 - gx)) & 1) {
              if (scale === 1) this.setPx(cursor + gx, yBase + gy, color);
              else this.fillRect(cursor + gx * scale, yBase + gy * scale, scale, scale, color);
            }
          }
        }
      }
      cursor += 4 * scale;
    }
  }

  /**
   * Renders the 3D Sky & Distant Downtown Skyline above HORIZON_Y with mission-specific lighting.
   */
  private drawSkyAndSkyline(camXOffset: number, missionId: MissionId = 1): void {
    const W = this.bufW;
    const halfW = W >> 1;
    const theme = MISSION_THEMES[missionId];
    const [tr, tg, tb] = theme.skyTopRGB;
    const [br, bg, bb] = theme.skyBottomRGB;
    const [sr, sg, sb] = theme.sunRGB;
    const [lr, lg, lb] = theme.horizonLineRGB;

    for (let sy = 0; sy < HORIZON_Y; sy++) {
      const t = sy / HORIZON_Y;
      const r = lerpChannel(tr, br, t * t);
      const g = lerpChannel(tg, bg, t);
      const b = lerpChannel(tb, bb, t);
      const skyCol = packColor(r, g, b);
      const rowOff = sy * W;
      for (let sx = 0; sx < W; sx++) {
        this.buf32[rowOff + sx] = skyCol;
      }
    }

    // Warm horizon sun / neon atmospheric glow
    const sunX = halfW - Math.round(camXOffset * 0.15);
    const sunY = HORIZON_Y - 6;
    for (let sy = Math.max(4, sunY - 20); sy < HORIZON_Y; sy++) {
      const dy = sy - sunY;
      for (let sx = Math.max(0, sunX - 38); sx < Math.min(W, sunX + 38); sx++) {
        const dx = sx - sunX;
        const dist2 = dx * dx + dy * dy * 2.2;
        if (dist2 < 120) {
          this.addLightPx(sx, sy, Math.round(sr * 0.35), Math.round(sg * 0.35), Math.round(sb * 0.35));
        } else if (dist2 < 650) {
          const fall = (1 - dist2 / 650) * 0.18;
          this.addLightPx(sx, sy, Math.round(sr * fall), Math.round(sg * fall), Math.round(sb * fall));
        }
      }
    }

    // Distant Downtown Skyline silhouettes with lit neon windows
    const towerSpec = [
      { ox: -195, w: 22, h: 24 },
      { ox: -165, w: 16, h: 31 },
      { ox: -135, w: 24, h: 19 },
      { ox: -102, w: 18, h: 28 },
      { ox: -72, w: 20, h: 22 },
      { ox: -42, w: 15, h: 34 },
      { ox: -16, w: 22, h: 29 },
      { ox: 14, w: 18, h: 36 },
      { ox: 44, w: 24, h: 25 },
      { ox: 76, w: 16, h: 31 },
      { ox: 105, w: 22, h: 21 },
      { ox: 138, w: 18, h: 29 },
      { ox: 170, w: 24, h: 23 },
    ];

    const bCol = packColor(15, 24, 44);
    const bSide = packColor(10, 18, 34);
    const winAccent = packColor(lr, lg, lb);
    const winWarm = packColor(sr, sg, sb);

    for (let i = 0; i < towerSpec.length; i++) {
      const sp = towerSpec[i]!;
      const bx = halfW + sp.ox - Math.round(camXOffset * 0.25);
      const topY = HORIZON_Y - sp.h;
      this.fillRect(bx, topY, sp.w, sp.h, bCol);
      this.fillRect(bx + sp.w - 4, topY + 2, 4, sp.h - 2, bSide);
      for (let wy = topY + 4; wy < HORIZON_Y - 3; wy += 4) {
        for (let wx = bx + 3; wx < bx + sp.w - 6; wx += 4) {
          if (((wx * 13 + wy * 7 + i) & 3) === 0) {
            this.setPx(wx, wy, ((i + wy) & 1) === 0 ? winAccent : winWarm);
          }
        }
      }
    }

    // Crisp horizon separator line
    const horCol = packColor(lr, lg, lb);
    const rowOff = (HORIZON_Y - 1) * W;
    for (let sx = 0; sx < W; sx++) {
      this.buf32[rowOff + sx] = blendColor(this.buf32[rowOff + sx]!, horCol, 0.42);
    }
  }

  /**
   * Perspective-scaled, inverse-affine car renderer with 3D undercarriage shadow & roof elevation.
   */
  private drawScaledRotatedCar(
    sx: number,
    sy: number,
    colorKey: CarColorKey,
    braking: boolean,
    angle: number,
    scale: number
  ): void {
    const sprite = getCarSprite(colorKey, braking);
    const { width, height, pixels } = sprite;
    const invScale = 1 / Math.max(0.2, scale);
    const cx = Math.round(sx);
    const cy = Math.round(sy);
    const halfW = (width - 1) * 0.5;
    const halfH = (height - 1) * 0.5;

    // 3D ground contact shadow (offset downward-right)
    const shW = Math.max(3, Math.round(width * scale * 0.95));
    const shH = Math.max(3, Math.round(height * scale * 0.85));
    this.fillRect(cx - (shW >> 1) + 1, cy - (shH >> 1) + Math.max(1, Math.round(2 * scale)), shW, shH, packColor(5, 9, 14));

    // Subtle 3D chassis thickness lift
    const liftY = Math.round(1.8 * scale);
    const drawCy = cy - liftY;

    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    const outW = width * scale;
    const outH = height * scale;
    const radius = Math.ceil(Math.hypot(outW * 0.5, outH * 0.5)) + 1;
    const minY = Math.max(HORIZON_Y - 2, drawCy - radius);
    const maxY = Math.min(this.bufH - 1, drawCy + radius);
    const minX = Math.max(0, cx - radius);
    const maxX = Math.min(this.bufW - 1, cx + radius);

    for (let destY = minY; destY <= maxY; destY++) {
      const dy = (destY - drawCy) * invScale;
      const rowOff = destY * this.bufW;
      for (let destX = minX; destX <= maxX; destX++) {
        const dx = (destX - cx) * invScale;
        const srcX = Math.round(dx * cosA + dy * sinA + halfW);
        const srcY = Math.round(-dx * sinA + dy * cosA + halfH);
        if (srcX >= 0 && srcX < width && srcY >= 0 && srcY < height) {
          const col = pixels[srcY * width + srcX]!;
          if (col !== 0) {
            this.buf32[rowOff + destX] = col;
          }
        }
      }
    }
  }

  private drawHeadlightCone(sx: number, sy: number, angle: number, scale: number, pal: CityPalette): void {
    const [hr, hg, hb] = pal.headlightRGB;
    const sinA = Math.sin(angle);
    const cosA = Math.cos(angle);
    const baseX = sx + sinA * 9 * scale;
    const baseY = sy - cosA * 9 * scale;
    const coneHeight = Math.round(34 * scale);

    for (let d = 1; d <= coneHeight; d++) {
      const cx = baseX + sinA * d;
      const cy = baseY - cosA * d;
      const py = Math.round(cy);
      if (py < HORIZON_Y || py >= this.bufH) continue;
      const halfSpan = Math.round((3 + d * 0.34) * Math.max(0.5, scale));
      const falloff = (1 - d / coneHeight) * 0.24;
      const rAdd = Math.round(hr * falloff);
      const gAdd = Math.round(hg * falloff);
      const bAdd = Math.round(hb * falloff);
      const centerPx = Math.round(cx);
      for (let dx = -halfSpan; dx <= halfSpan; dx++) {
        const px = centerPx + dx;
        if (px >= 0 && px < this.bufW) {
          this.addLightPx(px, py, rAdd, gAdd, bAdd);
        }
      }
    }
  }

  /**
   * True 3D extruded building with depth side-wall facing the road center + roof + lit windows.
   */
  private drawBuilding3D(
    x: number,
    y: number,
    baseW: number,
    baseH: number,
    scale: number,
    seed: number,
    pal: CityPalette,
    sideDir: -1 | 1 // -1 if left of road (depth extends right), +1 if right (depth extends left)
  ): void {
    const w = Math.max(6, Math.round(baseW * scale));
    const h = Math.max(6, Math.round(baseH * scale));
    const height3D = Math.max(5, Math.round((14 + (seed % 12)) * scale));
    if (y + h < HORIZON_Y || y - height3D > this.bufH + 20) return;

    const x0 = Math.round(x - w / 2);
    const y0 = Math.round(y - h / 2);
    const roofY = y0 - height3D;
    const depthX = Math.max(3, Math.round(5 * scale)) * (sideDir === -1 ? 1 : -1);

    // Ground shadow
    this.fillRect(x0 + 3, y0 + 2, w + 3, h + 3, packColor(6, 10, 16));
    // Front extruded wall
    this.fillRect(x0, roofY + h, w, height3D, pal.buildingWall);
    // Side 3D perspective wall
    const sideWallCol = packColor(14, 24, 40);
    if (sideDir === -1) {
      this.fillRect(x0 + w, roofY + 2, Math.abs(depthX), h + height3D - 2, sideWallCol);
    } else {
      this.fillRect(x0 - Math.abs(depthX), roofY + 2, Math.abs(depthX), h + height3D - 2, sideWallCol);
    }
    // Roof top
    this.fillRect(x0, roofY, w, h, pal.buildingRoof);
    this.fillRect(x0 + 1, roofY + 1, Math.max(2, w - 2), 1, packColor(186, 230, 253));

    // Lit front facade windows
    const step = Math.max(3, Math.round(4 * scale));
    const winSz = Math.max(1, Math.round(2 * scale));
    for (let wy = roofY + h + 2; wy < y0 + h - 2; wy += step) {
      for (let wx = x0 + 2; wx < x0 + w - 2; wx += step) {
        const lit = ((wx * 17 + wy * 11 + seed) & 3) !== 0;
        this.fillRect(wx, wy, winSz, winSz, lit ? pal.buildingWindowLit : pal.buildingWindowDim);
      }
    }
  }

  private drawTree3D(x: number, y: number, scale: number, seed: number, pal: CityPalette): void {
    if (y < HORIZON_Y - 12 || y > this.bufH + 18) return;
    const r = Math.max(2, Math.round((6 + (seed % 2)) * scale));
    const trunkH = Math.max(2, Math.round(6 * scale));
    const trunkW = Math.max(1, Math.round(3 * scale));
    this.fillRect(x - (trunkW >> 1) + 1, y - trunkH + 2, trunkW + 1, trunkH, packColor(7, 12, 18));
    this.fillRect(x - (trunkW >> 1), y - trunkH, trunkW, trunkH, pal.treeTrunk);
    this.drawCircle(x, y - trunkH - Math.round(2 * scale), r, pal.treeCanopy);
    if (r >= 3) {
      this.drawCircle(x - Math.max(1, r >> 2), y - trunkH - Math.round(3 * scale), Math.max(1, r >> 1), pal.treeAccent);
    }
  }

  private drawLampPost3D(x: number, y: number, scale: number, sideDir: -1 | 1): void {
    if (y < HORIZON_Y || y > this.bufH + 12 || scale < 0.16) return;
    const poleH = Math.max(4, Math.round(18 * scale));
    const armW = Math.max(2, Math.round(6 * scale));
    const poleCol = packColor(100, 116, 139);
    const bulbCol = packColor(254, 240, 138);
    this.fillRect(x, y - poleH, Math.max(1, Math.round(1.5 * scale)), poleH, poleCol);
    const armX = sideDir === -1 ? x : x - armW;
    this.fillRect(armX, y - poleH, armW, 1, poleCol);
    const bulbX = sideDir === -1 ? x + armW : x - armW;
    this.fillRect(bulbX - 1, y - poleH + 1, 2, 2, bulbCol);
  }

  private drawOverheadArch3D(
    cx: number,
    sy: number,
    halfSpan: number,
    scale: number,
    bannerCol: number,
    label: string,
    labelCol: number
  ): void {
    if (sy < HORIZON_Y + 4 || sy > this.bufH + 20 || scale < 0.14) return;
    const archH = Math.max(8, Math.round(22 * scale));
    const pillarW = Math.max(2, Math.round(4 * scale));
    const barH = Math.max(3, Math.round(8 * scale));
    const metal = packColor(51, 65, 85);

    this.fillRect(cx - halfSpan - pillarW, sy - archH, pillarW, archH, metal);
    this.fillRect(cx + halfSpan, sy - archH, pillarW, archH, metal);
    this.fillRect(cx - halfSpan - pillarW, sy - archH, halfSpan * 2 + pillarW * 2, barH, bannerCol);

    if (scale > 0.35) {
      const textW = label.length * 4;
      this.drawMiniText(label, cx - (textW >> 1), sy - archH + Math.max(1, (barH - 5) >> 1), labelCol, 1);
    }
  }

  public renderSimulation(targetCanvas: HTMLCanvasElement, sim: GameSimulation): void {
    this.syncBufferSize(targetCanvas.width, targetCanvas.height);
    const pal = SUMMER_PALETTE;
    const W = this.bufW;
    const H = this.bufH;
    const halfW = W >> 1;
    const camY = sim.cameraY;
    const rCount = sim.routeCount;
    const roadLen = sim.roadLength;
    const pulse = Math.sin(sim.elapsedGlobal * 7) * 0.5 + 0.5;
    const mTheme = MISSION_THEMES[sim.missionId];
    const [fr, fg, fb] = mTheme.horizonFogRGB;
    const horizonColor = packColor(fr, fg, fb);

    // ── Pass 0: 3D Sky & Downtown Skyline ──
    const playerX = sim.getPlayer().x;
    this.drawSkyAndSkyline(playerX, sim.missionId);

    // ── Pass 1: Pseudo-3D Perspective Terrain & Multi-Split Highway ──
    for (let sy = HORIZON_Y; sy < H; sy++) {
      const dy = sy - HORIZON_Y;
      const scale = (dy + PERSPECTIVE_PAD) / REF_SPAN;
      const z = Z_REF / scale - Z_OFFSET;
      const wy = camY + z;
      const wyInt = Math.floor(wy);
      const t = clamp(wy / roadLen, 0, 1);
      const fog = clamp(1 - scale * 1.15, 0, 0.52);
      const rowOff = sy * W;

      // Alternating OutRun-style 3D grass speed bands
      const band = Math.floor(wy / 34) & 1;
      const grassBase = blendColor(band === 0 ? pal.grassBase : pal.grassShade, horizonColor, fog);
      const grassStripe = blendColor(pal.grassHighlight, horizonColor, fog);

      // Cross street check
      let onCross = false;
      let crossEdge = false;
      let crossCenter = false;
      if (wy >= 20 && wy <= roadLen - 20) {
        for (const ct of CROSS_STREETS_T) {
          const d = Math.abs(wy - ct * roadLen);
          if (d <= 9) {
            onCross = true;
            if (d >= 7.2) crossEdge = true;
            if (d <= 0.8) crossCenter = true;
            break;
          }
        }
      }

      for (let sx = 0; sx < W; sx++) {
        if (onCross) {
          if (crossEdge) {
            this.buf32[rowOff + sx] = blendColor(pal.curb, horizonColor, fog);
          } else {
            const wxApprox = Math.round((sx - halfW) / Math.max(0.15, scale));
            let col = pal.asphalt;
            if (crossCenter && Math.floor(Math.abs(wxApprox) / 10) % 2 === 0) {
              col = pal.laneLine;
            }
            this.buf32[rowOff + sx] = blendColor(col, horizonColor, fog);
          }
        } else {
          const isoLine = band === 0 && (sx + sy) % 42 === 0;
          this.buf32[rowOff + sx] = isoLine ? grassStripe : grassBase;
        }
      }

      // Draw each active highway branch on this perspective scanline
      const roadHalfW = Math.max(3, Math.round(getRoadHalfWidth(t, rCount) * scale));
      const { envelope } = getSplitEnvelope(t);
      const inSplit = envelope > 0.15;
      const guardrailStripe = Math.floor(wy / 14) & 1;

      for (let rIdx = 0; rIdx < rCount; rIdx++) {
        const isEliminated = sim.visual.eliminatedPlayerRoutes.includes(rIdx) && t > 0.36;
        const elimAnim = sim.visual.routeEliminationAnim[rIdx] ?? 0;
        const cx = halfW + Math.round(getRouteCenterX(rIdx, rCount, wy, roadLen) * scale);

        if (isEliminated && elimAnim >= 1) {
          if (Math.floor(wy / 7) % 2 === 0) {
            this.setPx(cx - Math.max(1, Math.round(4 * scale)), sy, packColor(220, 60, 70));
            this.setPx(cx + Math.max(1, Math.round(4 * scale)), sy, packColor(220, 60, 70));
          }
          continue;
        }
        if (isEliminated && (Math.floor(wy + elimAnim * 35) % 4 === 0)) continue;

        const cong = sim.visual.congestionByRoute[rIdx] ?? 0.25;
        const isPlayer = sim.visual.selectedPlayerRoute === rIdx;
        const isAi = sim.visual.selectedAiRoute === rIdx;
        const isRed = sim.visual.redRouteIdx === rIdx;
        const isGreen = sim.visual.greenRouteIdx === rIdx;
        const isNash = sim.visual.nashRouteIndices.includes(rIdx);

        const railPad = Math.max(1, Math.round(3 * scale));
        const swL = Math.max(0, cx - roadHalfW - railPad);
        const swR = Math.min(W - 1, cx + roadHalfW + railPad);
        const curbCol = blendColor(
          guardrailStripe === 0 ? pal.curb : packColor(226, 232, 240),
          horizonColor,
          fog
        );
        const sideCol = blendColor(pal.sidewalk, horizonColor, fog);

        for (let sx = swL; sx <= swR; sx++) {
          const absDx = Math.abs(sx - cx);
          if (absDx <= roadHalfW) {
            let col = band === 0 ? pal.asphalt : pal.asphaltGrain;

            if (inSplit && cong > 0.55) {
              const [ar, ag, ab] = unpackRGBA(col);
              const heat = Math.round((cong - 0.5) * 65);
              col = packColor(Math.min(255, ar + heat), ag, ab);
            }

            const borderW = Math.max(1, Math.round(1.4 * scale));
            if (absDx >= roadHalfW - borderW) {
              if (inSplit && isRed) col = packColor(244, 63, 94);
              else if (inSplit && isGreen) col = packColor(74, 222, 128);
              else if (inSplit && isNash && pulse > 0.25) col = packColor(250, 204, 21);
              else if (inSplit && isPlayer) col = packColor(34, 211, 238);
              else if (inSplit && isAi) col = packColor(245, 158, 11);
              else col = pal.laneLine;
            } else if (absDx <= Math.max(0.6, 0.7 * scale) && Math.floor(wyInt / 16) % 2 === 0) {
              col = inSplit && isRed ? packColor(244, 63, 94) : pal.centerLine;
            }
            this.buf32[rowOff + sx] = blendColor(col, horizonColor, fog);
          } else {
            this.buf32[rowOff + sx] = absDx <= roadHalfW + 1 ? curbCol : sideCol;
          }
        }
      }
    }

    // ── Pass 2: Perspective Start/Finish Checkers & Split Badges ──
    const drawCheckerLine = (worldY: number, colorA: number) => {
      const proj = this.projectWorldY(worldY, camY);
      if (!proj || proj.sy < HORIZON_Y || proj.sy > H + 15) return;
      const cx = halfW + Math.round(getRouteCenterX(0, rCount, worldY, roadLen) * proj.scale);
      const span = Math.round(42 * proj.scale);
      const sq = Math.max(2, Math.round(4 * proj.scale));
      for (let bx = cx - span; bx <= cx + span; bx += sq) {
        const odd = Math.floor((bx - cx) / sq) & 1;
        this.fillRect(bx, proj.sy - 1, sq, Math.max(2, Math.round(3 * proj.scale)), odd ? colorA : packColor(20, 24, 34));
      }
    };

    drawCheckerLine(14, packColor(240, 245, 255));
    drawCheckerLine(roadLen, packColor(74, 222, 128));

    // Painted fork tags (A/B or R1/R2/R3)
    for (const sw of SPLIT_WINDOWS) {
      const signY = (sw.peakStartT + 0.025) * roadLen;
      const proj = this.projectWorldY(signY, camY);
      if (!proj || proj.sy < HORIZON_Y + 4 || proj.sy > H + 10 || proj.scale < 0.25) continue;
      for (let rIdx = 0; rIdx < rCount; rIdx++) {
        if (sim.visual.eliminatedPlayerRoutes.includes(rIdx) && sw.id > 0) continue;
        const cx = halfW + Math.round(getRouteCenterX(rIdx, rCount, signY, roadLen) * proj.scale);
        const tag = rCount === 2 ? (rIdx === 0 ? 'A' : 'B') : `R${rIdx + 1}`;
        const isRed = sim.visual.redRouteIdx === rIdx;
        const isGreen = sim.visual.greenRouteIdx === rIdx;
        const badgeCol = isRed
          ? packColor(244, 63, 94)
          : isGreen
            ? packColor(74, 222, 128)
            : packColor(248, 250, 252);
        this.fillRect(cx - 7, proj.sy - 4, 13, 8, packColor(10, 16, 28));
        this.drawMiniText(tag, cx - (tag.length === 1 ? 1 : 3), proj.sy - 2, badgeCol, 1);
      }
    }

    // ── Pass 3: 3D Roadside Buildings, Trees, Lamp Posts & Traffic Lights (Back-to-Front) ──
    const minRowY = Math.max(40, Math.floor(camY / 110) * 110);
    const maxRowY = Math.min(roadLen - 20, camY + 850);
    const outerSpread = rCount === 3 ? 176 : 154;

    const worldRows: number[] = [];
    for (let wy = minRowY; wy <= maxRowY; wy += 110) {
      worldRows.push(wy);
    }
    worldRows.sort((a, b) => b - a);

    for (const wy of worldRows) {
      const proj = this.projectWorldY(wy, camY);
      if (!proj) continue;
      const { sy, scale } = proj;
      const seed = Math.abs(Math.floor(wy / 110) * 59);
      const t = clamp(wy / roadLen, 0, 1);
      const { envelope } = getSplitEnvelope(t);

      const leftX = halfW - Math.round((outerSpread + (seed % 14)) * scale);
      const rightX = halfW + Math.round((outerSpread + (seed % 14)) * scale);

      // Highway lamp posts lining the main corridor
      const edgeL = halfW + Math.round((getRouteCenterX(0, rCount, wy, roadLen) - getRoadHalfWidth(t, rCount) - 5) * scale);
      const edgeR = halfW + Math.round((getRouteCenterX(rCount - 1, rCount, wy, roadLen) + getRoadHalfWidth(t, rCount) + 5) * scale);
      this.drawLampPost3D(edgeL, sy, scale, -1);
      this.drawLampPost3D(edgeR, sy, scale, 1);

      if ((seed & 1) === 0) {
        this.drawBuilding3D(leftX, sy, 28, 22, scale, seed, pal, -1);
        this.drawTree3D(rightX, sy + Math.round(8 * scale), scale, seed + 2, pal);
      } else {
        this.drawTree3D(leftX + Math.round(4 * scale), sy + Math.round(4 * scale), scale, seed + 1, pal);
        this.drawBuilding3D(rightX, sy, 30, 24, scale, seed + 5, pal, 1);
      }

      if (envelope > 0.72) {
        const medX = halfW + Math.round((getRouteCenterX(0, rCount, wy, roadLen) + 90) * scale);
        if (rCount === 2) {
          if ((seed & 2) === 0) this.drawTree3D(medX, sy, scale, seed + 9, pal);
          else this.drawBuilding3D(medX, sy, 22, 16, scale, seed + 11, pal, -1);
        } else {
          this.drawTree3D(halfW - Math.round(60 * scale), sy, scale, seed + 7, pal);
          this.drawTree3D(halfW + Math.round(60 * scale), sy, scale, seed + 13, pal);
        }
      }
    }

    // 3D Start & Finish Arches
    const startProj = this.projectWorldY(14, camY);
    if (startProj) {
      const cx = halfW + Math.round(getRouteCenterX(0, rCount, 14, roadLen) * startProj.scale);
      this.drawOverheadArch3D(
        cx,
        startProj.sy,
        Math.round(46 * startProj.scale),
        startProj.scale,
        packColor(14, 116, 144),
        'DEPART',
        packColor(236, 254, 255)
      );
    }
    const finProj = this.projectWorldY(roadLen, camY);
    if (finProj) {
      const cx = halfW + Math.round(getRouteCenterX(0, rCount, roadLen, roadLen) * finProj.scale);
      this.drawOverheadArch3D(
        cx,
        finProj.sy,
        Math.round(50 * finProj.scale),
        finProj.scale,
        packColor(22, 163, 74),
        'ARRIVEE',
        packColor(240, 253, 244)
      );
    }

    // Traffic signals at cross intersections
    for (const ct of CROSS_STREETS_T) {
      const wy = ct * roadLen;
      const proj = this.projectWorldY(wy, camY);
      if (!proj || proj.sy < HORIZON_Y + 4 || proj.sy > H + 10 || proj.scale < 0.2) continue;
      for (let rIdx = 0; rIdx < rCount; rIdx++) {
        if (sim.visual.eliminatedPlayerRoutes.includes(rIdx) && ct > 0.36) continue;
        const cx = halfW + Math.round(getRouteCenterX(rIdx, rCount, wy, roadLen) * proj.scale);
        const rHalf = Math.round(getRoadHalfWidth(ct, rCount) * proj.scale);
        const cong = sim.visual.congestionByRoute[rIdx] ?? 0.25;
        const sigCol =
          cong > 0.65
            ? packColor(244, 63, 94)
            : cong > 0.42
              ? packColor(250, 204, 21)
              : packColor(74, 222, 128);
        this.fillRect(cx + rHalf + 2, proj.sy - Math.round(10 * proj.scale), 3, Math.max(3, Math.round(6 * proj.scale)), packColor(15, 20, 30));
        this.setPx(cx + rHalf + 3, proj.sy - Math.round(8 * proj.scale), sigCol);
      }
    }

    // ── Pass 4: Tire Skid Marks in Perspective ──
    for (const sk of sim.skidMarks) {
      const proj = this.projectWorldY(sk.y, camY);
      if (!proj || proj.sy < HORIZON_Y || proj.sy >= H) continue;
      const sx = halfW + Math.round(sk.x * proj.scale);
      if (sx >= 0 && sx < W) {
        const shade = sk.life > 0.5 ? packColor(20, 22, 28) : packColor(38, 42, 52);
        this.fillRect(sx, proj.sy, Math.max(1, Math.round(2 * proj.scale)), Math.max(1, Math.round(2 * proj.scale)), shade);
      }
    }

    // ── Pass 5: Vehicles Sorted Back-to-Front (Descending World Y) in 3D Perspective ──
    const sorted = [...sim.vehicles].sort((a, b) => b.y - a.y);
    for (const v of sorted) {
      const proj = this.projectWorldY(v.y, camY);
      if (!proj || proj.sy < HORIZON_Y - 6 || proj.sy > H + 28) continue;
      const sx = halfW + Math.round(v.x * proj.scale);

      if (v.role === 'player') {
        this.drawHeadlightCone(sx, proj.sy, v.angle, proj.scale, pal);
      }
      this.drawScaledRotatedCar(sx, proj.sy, v.colorKey, v.braking, v.angle, proj.scale);

      if (v.role === 'player') {
        const markerY = proj.sy + Math.round(12 * proj.scale);
        this.setPx(sx, markerY, packColor(34, 211, 238));
        this.setPx(sx - 1, markerY + 1, packColor(34, 211, 238));
        this.setPx(sx + 1, markerY + 1, packColor(34, 211, 238));
      }
    }

    // ── Pass 6: Collision Sparks, Dust & Summer Breeze Particles ──
    for (const sp of sim.sparks) {
      const proj = this.projectWorldY(sp.y, camY);
      if (!proj || proj.sy < HORIZON_Y || proj.sy >= H) continue;
      const sx = halfW + Math.round(sp.x * proj.scale);
      if (sx < 0 || sx >= W) continue;
      const col =
        sp.colorType === 'dust'
          ? packColor(212, 188, 132)
          : sp.life > 0.4
            ? packColor(254, 240, 138)
            : packColor(244, 63, 94);
      this.fillRect(sx, proj.sy, 2, 2, col);
    }

    for (const wp of sim.summerParticles) {
      if (wp.y < HORIZON_Y) continue;
      this.fillRect(
        Math.round(wp.x),
        Math.round(wp.y),
        wp.size,
        wp.size,
        wp.variant === 0 ? pal.particlePrimary : pal.particleSecondary
      );
    }

    this.offCtx.putImageData(this.imageData, 0, 0);
    const outCtx = targetCanvas.getContext('2d');
    if (outCtx) {
      outCtx.imageSmoothingEnabled = false;
      outCtx.drawImage(this.offscreen, 0, 0, targetCanvas.width, targetCanvas.height);
    }
  }

  /**
   * 3D Perspective Title & Mission Select Summer Highway Showcase.
   */
  public renderTitleBackdrop(targetCanvas: HTMLCanvasElement, timeSec: number): void {
    this.syncBufferSize(targetCanvas.width, targetCanvas.height);
    const pal = SUMMER_PALETTE;
    const W = this.bufW;
    const H = this.bufH;
    const halfW = W >> 1;
    const scrollY = timeSec * 125;
    const horizonColor = packColor(28, 66, 98);

    this.drawSkyAndSkyline(Math.sin(timeSec * 0.4) * 12);

    for (let sy = HORIZON_Y; sy < H; sy++) {
      const dy = sy - HORIZON_Y;
      const scale = (dy + PERSPECTIVE_PAD) / REF_SPAN;
      const z = Z_REF / scale - Z_OFFSET;
      const wy = scrollY + z;
      const fog = clamp(1 - scale * 1.15, 0, 0.52);
      const band = Math.floor(wy / 34) & 1;
      const grassCol = blendColor(band === 0 ? pal.grassBase : pal.grassShade, horizonColor, fog);
      const roadHalf = Math.round(70 * scale);
      const rowOffset = sy * W;

      for (let sx = 0; sx < W; sx++) {
        const dx = Math.abs(sx - halfW);
        if (dx <= roadHalf) {
          let col = band === 0 ? pal.asphalt : pal.asphaltGrain;
          if (dx >= roadHalf - Math.max(1, Math.round(2 * scale))) {
            col = pal.laneLine;
          } else if (dx <= Math.max(0.6, 0.8 * scale) && Math.floor(wy / 16) % 2 === 0) {
            col = pal.centerLine;
          } else if (Math.abs(dx - 34 * scale) <= Math.max(0.6, 0.7 * scale) && Math.floor(wy / 16) % 2 === 0) {
            col = pal.laneLine;
          }
          this.buf32[rowOffset + sx] = blendColor(col, horizonColor, fog);
        } else if (dx <= roadHalf + Math.max(2, Math.round(4 * scale))) {
          const curbCol = Math.floor(wy / 14) & 1 ? pal.curb : packColor(226, 232, 240);
          this.buf32[rowOffset + sx] = blendColor(curbCol, horizonColor, fog);
        } else {
          this.buf32[rowOffset + sx] = grassCol;
        }
      }
    }

    // Scrolling 3D buildings, trees & streetlamps
    const minRow = Math.floor(scrollY / 96) * 96;
    const rows: number[] = [];
    for (let wy = minRow; wy <= scrollY + 820; wy += 96) rows.push(wy);
    rows.sort((a, b) => b - a);

    for (const wy of rows) {
      const proj = this.projectWorldY(wy, scrollY);
      if (!proj) continue;
      const seed = Math.abs(Math.floor(wy / 96) * 73);
      const lx = halfW - Math.round(122 * proj.scale);
      const rx = halfW + Math.round(122 * proj.scale);
      this.drawLampPost3D(halfW - Math.round(74 * proj.scale), proj.sy, proj.scale, -1);
      this.drawLampPost3D(halfW + Math.round(74 * proj.scale), proj.sy, proj.scale, 1);
      if ((seed & 1) === 0) this.drawTree3D(lx, proj.sy, proj.scale, seed, pal);
      else this.drawBuilding3D(lx, proj.sy, 28, 24, proj.scale, seed, pal, -1);
      if (((seed + 1) & 1) === 0) this.drawTree3D(rx, proj.sy, proj.scale, seed + 3, pal);
      else this.drawBuilding3D(rx, proj.sy, 28, 24, proj.scale, seed + 3, pal, 1);
    }

    // 3D demo cars
    const lanes = [-48, -17, 17, 48];
    const colors: CarColorKey[] = ['player', 'amber', 'red', 'emerald', 'violet', 'white'];
    const cars = Array.from({ length: 7 }, (_, i) => ({
      i,
      z: ((i * 110 + timeSec * (55 + (i % 3) * 20)) % 680) + 20,
      laneWx: lanes[i % lanes.length]!,
      colKey: colors[i % colors.length]!,
    })).sort((a, b) => b.z - a.z);

    for (const c of cars) {
      const proj = this.projectWorldY(scrollY + c.z, scrollY);
      if (!proj || proj.sy < HORIZON_Y) continue;
      const sx = halfW + Math.round(c.laneWx * proj.scale);
      if (c.colKey === 'player') this.drawHeadlightCone(sx, proj.sy, 0, proj.scale, pal);
      this.drawScaledRotatedCar(sx, proj.sy, c.colKey, c.i % 5 === 0, 0, proj.scale);
    }

    this.offCtx.putImageData(this.imageData, 0, 0);
    const outCtx = targetCanvas.getContext('2d');
    if (outCtx) {
      outCtx.imageSmoothingEnabled = false;
      outCtx.drawImage(this.offscreen, 0, 0, targetCanvas.width, targetCanvas.height);
    }
  }
}
