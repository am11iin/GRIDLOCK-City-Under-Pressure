import type { GameSimulation } from '../game/GameSimulation';
import {
  clamp,
  CROSS_STREETS_T,
  getRoadHalfWidth,
  getRouteCenterX,
  getSplitEnvelope,
  SPLIT_WINDOWS,
} from '../game/roadGeometry';
import { packColor, SUMMER_PALETTE, unpackRGBA, type CityPalette } from '../game/seasons';
import { getCarSprite, getGlyph, type CarColorKey } from './PixelSprites';

/**
 * High-speed native HTML5 Canvas software renderer using a direct Uint32Array ImageData buffer.
 * Renders the scrolling multi-split Summer highway, smoothly rotated pixel vehicles,
 * tire skid marks, headlight cones, 2.5D city buildings, traffic signals, and Game Theory highlights.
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
   * Inverse-affine nearest-neighbor sprite blitter for silky smooth car rotation without pixel holes.
   */
  private drawRotatedCar(
    sx: number,
    sy: number,
    colorKey: CarColorKey,
    braking: boolean,
    angle: number
  ): void {
    const sprite = getCarSprite(colorKey, braking);
    const { width, height, pixels } = sprite;
    const cx = Math.round(sx);
    const cy = Math.round(sy);
    const halfW = (width - 1) * 0.5;
    const halfH = (height - 1) * 0.5;

    // 2.5D isometric drop shadow underneath vehicle
    this.fillRect(cx - 5, cy - 7, 11, 15, packColor(5, 10, 14));

    if (Math.abs(angle) < 0.03) {
      const x0 = cx - (width >> 1);
      const y0 = cy - (height >> 1);
      for (let py = 0; py < height; py++) {
        const destY = y0 + py;
        if (destY < 0 || destY >= this.bufH) continue;
        const rowOff = destY * this.bufW;
        for (let px = 0; px < width; px++) {
          const col = pixels[py * width + px]!;
          if (col === 0) continue;
          const destX = x0 + px;
          if (destX >= 0 && destX < this.bufW) {
            this.buf32[rowOff + destX] = col;
          }
        }
      }
      return;
    }

    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    const radius = Math.ceil(Math.hypot(halfW, halfH)) + 1;
    const minY = Math.max(0, cy - radius);
    const maxY = Math.min(this.bufH - 1, cy + radius);
    const minX = Math.max(0, cx - radius);
    const maxX = Math.min(this.bufW - 1, cx + radius);

    for (let destY = minY; destY <= maxY; destY++) {
      const dy = destY - cy;
      const rowOff = destY * this.bufW;
      for (let destX = minX; destX <= maxX; destX++) {
        const dx = destX - cx;
        // Inverse rotate screen delta into sprite space (0 rad = pointing up -sy)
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

  private drawHeadlightCone(sx: number, sy: number, angle: number, pal: CityPalette): void {
    const [hr, hg, hb] = pal.headlightRGB;
    const sinA = Math.sin(angle);
    const cosA = Math.cos(angle);
    const baseX = sx + sinA * 9;
    const baseY = sy - cosA * 9;
    const coneHeight = 36;

    for (let d = 1; d <= coneHeight; d++) {
      const cx = baseX + sinA * d;
      const cy = baseY - cosA * d;
      const py = Math.round(cy);
      if (py < 0 || py >= this.bufH) continue;
      const halfSpan = Math.round(3 + d * 0.32);
      const falloff = (1 - d / coneHeight) * 0.22;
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

  private drawBuilding25D(
    x: number,
    y: number,
    w: number,
    h: number,
    seed: number,
    pal: CityPalette
  ): void {
    if (y < -40 || y > this.bufH + 40) return;
    const x0 = Math.round(x - w / 2);
    const y0 = Math.round(y - h / 2);
    const roofOffset = 5;

    this.fillRect(x0 + 3, y0 + 3, w + 2, h + 2, packColor(5, 8, 14));
    this.fillRect(x0, y0 + roofOffset, w, h, pal.buildingWall);
    this.fillRect(x0, y0, w, h - 4, pal.buildingRoof);
    this.fillRect(x0 + 1, y0 + 1, w - 2, 1, packColor(210, 228, 248));

    for (let wy = y0 + 4; wy < y0 + h - 5; wy += 4) {
      for (let wx = x0 + 3; wx < x0 + w - 4; wx += 4) {
        const lit = ((wx * 17 + wy * 11 + seed) & 3) !== 0;
        this.fillRect(wx, wy, 2, 2, lit ? pal.buildingWindowLit : pal.buildingWindowDim);
      }
    }
  }

  private drawTree(x: number, y: number, seed: number, pal: CityPalette): void {
    if (y < -15 || y > this.bufH + 15) return;
    this.fillRect(x + 1, y + 3, 3, 4, packColor(8, 12, 18));
    this.fillRect(x - 1, y + 1, 3, 5, pal.treeTrunk);
    this.drawCircle(x, y - 2, 6 + (seed % 2), pal.treeCanopy);
    this.drawCircle(x - 2, y - 4, 2, pal.treeAccent);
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

    // ── Pass 1: Scrolling Summer Meadow, Cross Avenues & Multi-Split Highway ──
    for (let sy = 0; sy < H; sy++) {
      const wy = camY + (H - sy);
      const t = clamp(wy / roadLen, 0, 1);
      const rowOff = sy * W;

      // Check cross street intersection line
      let onCross = false;
      let crossEdge = false;
      let crossCenter = false;
      if (wy >= 20 && wy <= roadLen - 20) {
        for (const ct of CROSS_STREETS_T) {
          const d = Math.abs(wy - ct * roadLen);
          if (d <= 9) {
            onCross = true;
            if (d >= 7.5) crossEdge = true;
            if (d <= 0.7) crossCenter = true;
            break;
          }
        }
      }

      // Fill background Summer isometric parcel grass + cross street
      for (let sx = 0; sx < W; sx++) {
        const wx = sx - halfW;
        const wyInt = Math.floor(wy);
        const hash = ((wx * 374761393 + wyInt * 668265263) >>> 16) & 15;
        let col = hash === 0 ? pal.grassHighlight : hash <= 3 ? pal.grassShade : pal.grassBase;
        const isoGrid =
          Math.abs((wx + wyInt * 2) % 38) === 0 || Math.abs((wx - wyInt * 2) % 38) === 0;
        if (isoGrid && hash < 11) col = pal.grassShade;

        if (onCross) {
          if (crossEdge) {
            col = pal.curb;
          } else {
            col = (hash & 3) === 0 ? pal.asphaltGrain : pal.asphalt;
            if (crossCenter && Math.floor(Math.abs(wx) / 9) % 2 === 0) {
              col = pal.laneLine;
            }
          }
        }
        this.buf32[rowOff + sx] = col;
      }

      // Draw each active highway branch on this scanline
      const roadHalfW = Math.round(getRoadHalfWidth(t, rCount));
      const { envelope } = getSplitEnvelope(t);
      const inSplit = envelope > 0.15;

      for (let rIdx = 0; rIdx < rCount; rIdx++) {
        // After Start Plaza, eliminated routes fade out into red ghost rumble strip
        const isEliminated = sim.visual.eliminatedPlayerRoutes.includes(rIdx) && t > 0.36;
        const elimAnim = sim.visual.routeEliminationAnim[rIdx] ?? 0;
        const cx = halfW + Math.round(getRouteCenterX(rIdx, rCount, wy, roadLen));

        if (isEliminated && elimAnim >= 1) {
          if (Math.floor(wy / 6) % 2 === 0) {
            this.setPx(cx - 4, sy, packColor(220, 60, 70));
            this.setPx(cx + 4, sy, packColor(220, 60, 70));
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

        const swL = Math.max(0, cx - roadHalfW - 3);
        const swR = Math.min(W - 1, cx + roadHalfW + 3);
        const wyInt = Math.floor(wy);

        for (let sx = swL; sx <= swR; sx++) {
          const dx = sx - cx;
          const absDx = Math.abs(dx);

          if (absDx <= roadHalfW) {
            const hash = ((sx * 73856093 + wyInt * 19349663) >>> 12) & 7;
            let col = hash === 0 ? pal.asphaltGrain : pal.asphalt;

            if (inSplit && cong > 0.55) {
              const [ar, ag, ab] = unpackRGBA(col);
              const heat = Math.round((cong - 0.5) * 65);
              col = packColor(Math.min(255, ar + heat), ag, ab);
            }

            if (absDx >= roadHalfW - 1) {
              if (inSplit && isRed) col = packColor(244, 63, 94);
              else if (inSplit && isGreen) col = packColor(74, 222, 128);
              else if (inSplit && isNash && pulse > 0.25) col = packColor(250, 204, 21);
              else if (inSplit && isPlayer) col = packColor(34, 211, 238);
              else if (inSplit && isAi) col = packColor(245, 158, 11);
              else col = pal.laneLine;
            } else if (absDx <= 0.6 && Math.floor(wyInt / 12) % 2 === 0) {
              col = inSplit && isRed ? packColor(244, 63, 94) : pal.centerLine;
            }
            this.buf32[rowOff + sx] = col;
          } else {
            this.buf32[rowOff + sx] = absDx === roadHalfW + 1 ? pal.curb : pal.sidewalk;
          }
        }
      }
    }

    // ── Pass 2: Start Line, Checkered Downtown Finish Line & Split Paint Signs ──
    const drawCheckerLine = (worldY: number, colorA: number, label: string, labelCol: number) => {
      const sy = Math.round(H - (worldY - camY));
      if (sy < -20 || sy > H + 20) return;
      const cx = halfW + Math.round(getRouteCenterX(0, rCount, worldY, roadLen));
      for (let bx = cx - 42; bx <= cx + 42; bx += 4) {
        const odd = Math.floor((bx - cx) / 4) & 1;
        this.fillRect(bx, sy - 2, 4, 4, odd ? colorA : packColor(20, 24, 34));
      }
      this.drawMiniText(label, cx - Math.round(label.length * 2), sy - 11, labelCol, 1);
    };

    drawCheckerLine(14, packColor(240, 245, 255), 'START', packColor(226, 232, 240));
    drawCheckerLine(roadLen, packColor(74, 222, 128), 'FINISH', packColor(74, 222, 128));

    // Painted route fork badges (A/B or R1/R2/R3) at the entry & midpoint of each split window
    for (const sw of SPLIT_WINDOWS) {
      const signY = (sw.peakStartT + 0.025) * roadLen;
      const sy = Math.round(H - (signY - camY));
      if (sy >= -12 && sy <= H + 12) {
        for (let rIdx = 0; rIdx < rCount; rIdx++) {
          if (sim.visual.eliminatedPlayerRoutes.includes(rIdx) && sw.id > 0) continue;
          const cx = halfW + Math.round(getRouteCenterX(rIdx, rCount, signY, roadLen));
          const tag = rCount === 2 ? (rIdx === 0 ? 'A' : 'B') : `R${rIdx + 1}`;
          const isRed = sim.visual.redRouteIdx === rIdx;
          const isGreen = sim.visual.greenRouteIdx === rIdx;
          const badgeCol = isRed
            ? packColor(244, 63, 94)
            : isGreen
              ? packColor(74, 222, 128)
              : packColor(248, 250, 252);
          this.fillRect(cx - 7, sy - 4, 13, 8, packColor(10, 16, 28));
          this.drawMiniText(tag, cx - (tag.length === 1 ? 1 : 3), sy - 2, badgeCol, 1);
        }
      }
    }

    // ── Pass 3: Scrolling 2.5D Summer Buildings, Trees & Live Traffic Signals ──
    const minRowY = Math.floor(Math.max(0, camY - 40) / 110) * 110;
    const maxRowY = camY + H + 60;
    const outerSpread = rCount === 3 ? 174 : 152;

    for (let wy = minRowY; wy <= maxRowY; wy += 110) {
      if (wy < 40 || wy > roadLen - 20) continue;
      const sy = Math.round(H - (wy - camY));
      const seed = Math.abs(Math.floor(wy / 110) * 59);
      const t = clamp(wy / roadLen, 0, 1);
      const { envelope } = getSplitEnvelope(t);

      // Outer Summer city blocks & palms
      const leftX = halfW - outerSpread - (seed % 14);
      const rightX = halfW + outerSpread + (seed % 14);
      if ((seed & 1) === 0) {
        this.drawBuilding25D(leftX, sy, 28, 22, seed, pal);
        this.drawTree(rightX, sy + 12, seed + 2, pal);
      } else {
        this.drawTree(leftX + 4, sy + 6, seed + 1, pal);
        this.drawBuilding25D(rightX, sy, 30, 24, seed + 5, pal);
      }

      // Median scenery when branches are widely separated
      if (envelope > 0.72) {
        const medX = halfW + Math.round(getRouteCenterX(0, rCount, wy, roadLen) + 90);
        if (rCount === 2) {
          if ((seed & 2) === 0) this.drawTree(medX, sy, seed + 9, pal);
          else this.drawBuilding25D(medX, sy, 24, 18, seed + 11, pal);
        } else {
          this.drawTree(halfW - 60, sy, seed + 7, pal);
          this.drawTree(halfW + 60, sy, seed + 13, pal);
        }
      }
    }

    // Traffic signals at cross intersections
    for (const ct of CROSS_STREETS_T) {
      const cy = Math.round(H - (ct * roadLen - camY));
      if (cy < -15 || cy > H + 15) continue;
      for (let rIdx = 0; rIdx < rCount; rIdx++) {
        if (sim.visual.eliminatedPlayerRoutes.includes(rIdx) && ct > 0.36) continue;
        const cx = halfW + Math.round(getRouteCenterX(rIdx, rCount, ct * roadLen, roadLen));
        const rHalf = Math.round(getRoadHalfWidth(ct, rCount));
        const cong = sim.visual.congestionByRoute[rIdx] ?? 0.25;
        const sigCol =
          cong > 0.65
            ? packColor(244, 63, 94)
            : cong > 0.42
              ? packColor(250, 204, 21)
              : packColor(74, 222, 128);
        this.fillRect(cx + rHalf + 3, cy - 11, 3, 6, packColor(15, 20, 30));
        this.setPx(cx + rHalf + 4, cy - 9, sigCol);
        this.setPx(cx + rHalf + 4, cy - 8, sigCol);
      }
    }

    // ── Pass 4: Tire Skid Marks on Asphalt ──
    for (const sk of sim.skidMarks) {
      const sx = halfW + Math.round(sk.x);
      const sy = Math.round(H - (sk.y - camY));
      if (sy >= 0 && sy < H && sx >= 0 && sx < W) {
        const shade = sk.life > 0.5 ? packColor(20, 22, 28) : packColor(38, 42, 52);
        this.fillRect(sx, sy, 2, 2, shade);
      }
    }

    // ── Pass 5: Vehicles (Sorted Bottom-to-Top, Rotated Smoothly!) ──
    const sorted = [...sim.vehicles].sort((a, b) => a.y - b.y);
    for (const v of sorted) {
      const sy = Math.round(H - (v.y - camY));
      if (sy < -26 || sy > H + 26) continue;
      const sx = halfW + Math.round(v.x);

      if (v.role === 'player') {
        this.drawHeadlightCone(sx, sy, v.angle, pal);
      }
      this.drawRotatedCar(sx, sy, v.colorKey, v.braking, v.angle);

      if (v.role === 'player') {
        this.setPx(sx, sy + 13, packColor(34, 211, 238));
        this.setPx(sx - 1, sy + 14, packColor(34, 211, 238));
        this.setPx(sx + 1, sy + 14, packColor(34, 211, 238));
      }
    }

    // ── Pass 6: Collision Sparks, Dust & Summer Breeze Particles ──
    for (const sp of sim.sparks) {
      const sx = halfW + Math.round(sp.x);
      const sy = Math.round(H - (sp.y - camY));
      if (sy < 0 || sy >= H || sx < 0 || sx >= W) continue;
      const col =
        sp.colorType === 'dust'
          ? packColor(212, 188, 132)
          : sp.life > 0.4
            ? packColor(254, 240, 138)
            : packColor(244, 63, 94);
      this.fillRect(sx, sy, 2, 2, col);
    }

    for (const wp of sim.summerParticles) {
      this.fillRect(
        Math.round(wp.x),
        Math.round(wp.y),
        wp.size,
        wp.size,
        wp.variant === 0 ? pal.particlePrimary : pal.particleSecondary
      );
    }

    // Blit offscreen buffer cleanly onto viewport canvas
    this.offCtx.putImageData(this.imageData, 0, 0);
    const outCtx = targetCanvas.getContext('2d');
    if (outCtx) {
      outCtx.imageSmoothingEnabled = false;
      outCtx.drawImage(this.offscreen, 0, 0, targetCanvas.width, targetCanvas.height);
    }
  }

  /**
   * Title & Mission Select live Summer pixel highway showcase.
   */
  public renderTitleBackdrop(targetCanvas: HTMLCanvasElement, timeSec: number): void {
    this.syncBufferSize(targetCanvas.width, targetCanvas.height);
    const pal = SUMMER_PALETTE;
    const W = this.bufW;
    const H = this.bufH;
    const halfW = W >> 1;
    const scrollY = Math.floor(timeSec * 96);

    for (let sy = 0; sy < H; sy++) {
      const wy = scrollY + (H - sy);
      const rowOffset = sy * W;
      for (let sx = 0; sx < W; sx++) {
        const wx = sx - halfW;
        const hash = ((wx * 374761393 + wy * 668265263) >>> 16) & 15;
        let col = hash === 0 ? pal.grassHighlight : hash <= 3 ? pal.grassShade : pal.grassBase;

        if (Math.abs(wx) <= 72) {
          if (Math.abs(wx) >= 66) {
            col = Math.abs(wx) === 66 ? pal.curb : pal.sidewalk;
          } else {
            col = (hash & 3) === 0 ? pal.asphaltGrain : pal.asphalt;
            if (Math.abs(wx) >= 64) col = pal.laneLine;
            else if (Math.abs(wx) <= 0.6 && Math.floor(wy / 14) % 2 === 0) col = pal.centerLine;
            else if (Math.abs(Math.abs(wx) - 33) <= 0.6 && Math.floor(wy / 14) % 2 === 0) {
              col = pal.laneLine;
            }
          }
        }
        this.buf32[rowOffset + sx] = col;
      }
    }

    const minRow = Math.floor(scrollY / 64) * 64;
    for (let wy = minRow; wy <= scrollY + H + 64; wy += 64) {
      const sy = H - (wy - scrollY);
      const seed = Math.abs(Math.floor(wy / 64) * 73);
      if ((seed & 1) === 0) this.drawTree(halfW - 118, sy, seed, pal);
      else this.drawBuilding25D(halfW - 118, sy, 28, 24, seed, pal);
      if (((seed + 1) & 1) === 0) this.drawTree(halfW + 118, sy, seed + 3, pal);
      else this.drawBuilding25D(halfW + 118, sy, 28, 24, seed + 3, pal);
    }

    const lanes = [-48, -16, 16, 48];
    const colors: CarColorKey[] = ['player', 'amber', 'red', 'emerald', 'violet', 'white'];
    for (let i = 0; i < 8; i++) {
      const laneX = halfW + lanes[i % lanes.length]!;
      const spd = 46 + (i % 4) * 16;
      const carY = ((timeSec * spd + i * 54) % (H + 60)) - 30;
      const sy = Math.round(H - carY);
      const colKey = colors[i % colors.length]!;
      if (colKey === 'player') this.drawHeadlightCone(laneX, sy, 0, pal);
      this.drawRotatedCar(laneX, sy, colKey, i % 5 === 0, 0);
    }

    for (let i = 0; i < 28; i++) {
      const px = Math.round(((i * 97 - timeSec * (14 + (i % 5) * 3)) % W + W) % W);
      const py = Math.round(((i * 53 + timeSec * (18 + (i % 4) * 4)) % H + H) % H);
      this.fillRect(
        px,
        py,
        i % 3 === 0 ? 2 : 1,
        i % 3 === 0 ? 2 : 1,
        i % 2 === 0 ? pal.particlePrimary : pal.particleSecondary
      );
    }

    this.offCtx.putImageData(this.imageData, 0, 0);
    const outCtx = targetCanvas.getContext('2d');
    if (outCtx) {
      outCtx.imageSmoothingEnabled = false;
      outCtx.drawImage(this.offscreen, 0, 0, targetCanvas.width, targetCanvas.height);
    }
  }
}
