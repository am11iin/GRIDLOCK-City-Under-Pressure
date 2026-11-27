import type { GameSimulation } from '../game/GameSimulation';
import { getCrossroadsYs, getMergeBounds, getRoadCorridorsAtY, Y_BRIDGE_END, Y_BRIDGE_START, Y_SPLIT_END, Y_SPLIT_START } from '../game/roadGeometry';
import { SEASON_PALETTES, packColor, unpackRGBA, type SeasonPalette } from '../game/seasons';
import type { MissionConfig, SeasonId } from '../types/game';
import { getCarSprite, getGlyph, type CarColorKey } from './PixelSprites';

/**
 * High-speed native HTML5 Canvas software renderer using a direct Uint32Array ImageData buffer.
 * Zero ctx.fillRect/strokeRect path calls for world rendering — every pixel is written directly into memory
 * and uploaded via putImageData().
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
    const targetW = Math.max(320, Math.min(580, Math.round(targetH * aspect)));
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
    const cur = this.buf32[idx]!;
    const [r, g, b] = unpackRGBA(cur);
    const nr = Math.min(255, r + rAdd);
    const ng = Math.min(255, g + gAdd);
    const nb = Math.min(255, b + bAdd);
    this.buf32[idx] = packColor(nr, ng, nb, 255);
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

  private drawRing(cx: number, cy: number, radius: number, color: number): void {
    const steps = Math.max(16, Math.round(radius * 6));
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      const px = Math.round(cx + Math.cos(a) * radius);
      const py = Math.round(cy + Math.sin(a) * radius);
      this.setPx(px, py, color);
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
              if (scale === 1) {
                this.setPx(cursor + gx, yBase + gy, color);
              } else {
                this.fillRect(cursor + gx * scale, yBase + gy * scale, scale, scale, color);
              }
            }
          }
        }
      }
      cursor += 4 * scale;
    }
  }

  private drawCarSprite(
    sx: number,
    sy: number,
    colorKey: CarColorKey,
    braking: boolean,
    lean: number,
    rotatedHorizontal = false,
    facingRight = true
  ): void {
    const sprite = getCarSprite(colorKey, braking);
    const { width, height, pixels } = sprite;
    const cx = Math.round(sx);
    const cy = Math.round(sy);

    if (!rotatedHorizontal) {
      const halfW = width >> 1;
      const halfH = height >> 1;
      // Drop shadow under car
      this.fillRect(cx - halfW + 1, cy - halfH + 2, width, height - 1, packColor(8, 12, 18));

      for (let py = 0; py < height; py++) {
        // Subtle pixel shear for steering feel!
        const shear = Math.round(lean * ((halfH - py) * 0.14));
        const destY = cy - halfH + py;
        if (destY < 0 || destY >= this.bufH) continue;
        const rowOff = destY * this.bufW;
        for (let px = 0; px < width; px++) {
          const col = pixels[py * width + px]!;
          if (col === 0) continue;
          const destX = cx - halfW + px + shear;
          if (destX >= 0 && destX < this.bufW) {
            this.buf32[rowOff + destX] = col;
          }
        }
      }
      return;
    }

    // Horizontal orientation for crossroads rival cars!
    const halfW = height >> 1;
    const halfH = width >> 1;
    this.fillRect(cx - halfW + 1, cy - halfH + 2, height, width, packColor(8, 12, 18));
    for (let py = 0; py < height; py++) {
      for (let px = 0; px < width; px++) {
        const col = pixels[py * width + px]!;
        if (col === 0) continue;
        const rx = facingRight ? height - 1 - py : py;
        const ry = px;
        const destX = cx - halfW + rx;
        const destY = cy - halfH + ry;
        this.setPx(destX, destY, col);
      }
    }
  }

  private drawHeadlightCone(sx: number, sy: number, pal: SeasonPalette): void {
    const [hr, hg, hb] = pal.headlightRGB;
    const baseX = Math.round(sx);
    const baseY = Math.round(sy - 10);
    const coneHeight = 46;

    for (let dy = 1; dy <= coneHeight; dy++) {
      const py = baseY - dy;
      if (py < 0 || py >= this.bufH) continue;
      const halfSpan = Math.round(4 + dy * 0.36);
      const falloff = (1 - dy / coneHeight) * 0.24;
      const rAdd = Math.round(hr * falloff);
      const gAdd = Math.round(hg * falloff);
      const bAdd = Math.round(hb * falloff);
      for (let dx = -halfSpan; dx <= halfSpan; dx++) {
        const px = baseX + dx;
        if (px >= 0 && px < this.bufW) {
          this.addLightPx(px, py, rAdd, gAdd, bAdd);
        }
      }
    }
  }

  private drawSceneryProp(
    screenX: number,
    screenY: number,
    seed: number,
    pal: SeasonPalette,
    isTree: boolean
  ): void {
    if (screenY < -40 || screenY > this.bufH + 40) return;
    if (isTree) {
      // Trunk
      this.fillRect(screenX - 1, screenY + 2, 3, 5, pal.treeTrunk);
      // Canopy
      this.drawCircle(screenX, screenY - 2, 7 + (seed % 2), pal.treeCanopy);
      this.drawCircle(screenX - 2, screenY - 4, 3, pal.treeAccent);
    } else {
      // Pixel city building block
      const bw = 24 + (seed % 3) * 6;
      const bh = 22 + (seed % 4) * 5;
      const x0 = Math.round(screenX - bw / 2);
      const y0 = Math.round(screenY - bh / 2);
      this.fillRect(x0 + 2, y0 + 2, bw, bh, packColor(5, 8, 14)); // shadow
      this.fillRect(x0, y0, bw, bh, pal.buildingWall);
      this.fillRect(x0 + 2, y0 + 2, bw - 4, bh - 4, pal.buildingRoof);
      // Lit windows
      for (let wy = y0 + 5; wy < y0 + bh - 5; wy += 5) {
        for (let wx = x0 + 5; wx < x0 + bw - 5; wx += 5) {
          const lit = ((wx * 13 + wy * 7 + seed) & 3) !== 0;
          this.fillRect(wx, wy, 2, 2, lit ? pal.buildingWindowLit : pal.buildingWindowDim);
        }
      }
    }
  }

  public renderSimulation(
    targetCanvas: HTMLCanvasElement,
    sim: GameSimulation,
    seasonId: SeasonId
  ): void {
    this.syncBufferSize(targetCanvas.width, targetCanvas.height);
    const pal = SEASON_PALETTES[seasonId];
    const W = this.bufW;
    const H = this.bufH;
    const halfW = W >> 1;

    const shakeX = sim.screenShake > 0 ? Math.round((Math.random() - 0.5) * sim.screenShake) : 0;
    const shakeY = sim.screenShake > 0 ? Math.round((Math.random() - 0.5) * sim.screenShake) : 0;

    // Camera reference: worldY at screen row sy
    const camCenterY = sim.cameraY;
    const screenAnchorY = Math.round(H * 0.72) + shakeY;
    const worldToScreenY = (wy: number): number => Math.round(screenAnchorY - (wy - (camCenterY - 68)));

    const geomParams = { mission: sim.mission, shortcutOpen: sim.shortcutOpen };
    const crossYs = getCrossroadsYs(sim.mission);
    const { mergeStart, mergeEnd } = getMergeBounds(sim.mission);

    // ── Pass 1: Scanline World Render (Grass + Sidewalks + Multi-branch Asphalt + Lines) ──
    for (let sy = 0; sy < H; sy++) {
      const wy = Math.round(camCenterY - 68 + (screenAnchorY - sy));
      const rowOffset = sy * W;

      // Check horizontal cross-street
      let isCrossRow = false;
      let crossDelta = 999;
      for (const cy of crossYs) {
        const d = Math.abs(wy - cy);
        if (d <= 22) {
          isCrossRow = true;
          crossDelta = d;
          break;
        }
      }

      const corridors = getRoadCorridorsAtY(wy, geomParams);

      // Start with grass background + subtle noise texture
      for (let sx = 0; sx < W; sx++) {
        const wx = sx - halfW - shakeX;
        const hash = ((wx * 374761393 + wy * 668265263) >>> 16) & 15;
        let pixel = hash === 0 ? pal.grassHighlight : hash <= 3 ? pal.grassShade : pal.grassBase;

        // Cross-street asphalt across whole width
        if (isCrossRow) {
          if (crossDelta >= 20) {
            pixel = pal.curb;
          } else {
            pixel = (hash & 3) === 0 ? pal.asphaltGrain : pal.asphalt;
            if (crossDelta <= 1 && Math.floor(Math.abs(wx) / 8) % 2 === 0) {
              pixel = pal.centerLine;
            }
          }
        }

        this.buf32[rowOffset + sx] = pixel;
      }

      // Draw each active road corridor on this scanline
      for (const c of corridors) {
        const isShortcut = c.branch === 'shortcut';
        const leftEdge = Math.round(halfW + shakeX + c.centerX - c.halfWidth);
        const rightEdge = Math.round(halfW + shakeX + c.centerX + c.halfWidth);
        const swLeft = Math.max(0, leftEdge - 5);
        const swRight = Math.min(W - 1, rightEdge + 5);

        for (let sx = swLeft; sx <= swRight; sx++) {
          if (sx >= leftEdge && sx <= rightEdge) {
            const localX = sx - (halfW + shakeX + c.centerX);
            const hash = ((sx * 73856093 + wy * 19349663) >>> 12) & 7;

            if (isShortcut) {
              const stripe = (Math.floor((wy + localX) / 8) & 1) === 0;
              if (Math.abs(localX) >= c.halfWidth - 2) {
                this.buf32[rowOffset + sx] = stripe ? pal.shortcutStripe : pal.curb;
              } else {
                this.buf32[rowOffset + sx] = hash === 0 ? pal.asphaltGrain : pal.shortcutDeck;
              }
            } else {
              let col = hash === 0 ? pal.asphaltGrain : pal.asphalt;
              // Road shoulder lines
              if (Math.abs(localX) >= c.halfWidth - 1) {
                col = pal.laneLine;
              } else if (Math.abs(localX) <= 0.6 && !isCrossRow) {
                // Dashed center line
                if (Math.floor(wy / 14) % 2 === 0) {
                  col = pal.centerLine;
                }
              } else if (c.halfWidth > 50 && Math.abs(Math.abs(localX) - 34) <= 0.6 && !isCrossRow) {
                if (Math.floor(wy / 14) % 2 === 0) {
                  col = pal.laneLine;
                }
              }
              this.buf32[rowOffset + sx] = col;
            }
          } else if (!isCrossRow && !isShortcut) {
            // Sidewalk & curb
            const onCurb = sx === leftEdge - 1 || sx === rightEdge + 1;
            this.buf32[rowOffset + sx] = onCurb ? pal.curb : pal.sidewalk;
          }
        }
      }

      // Checkered Finish Banner Line at roadLength
      const finishDist = Math.abs(wy - sim.mission.roadLength);
      if (finishDist <= 7) {
        for (let sx = halfW + shakeX - 68; sx <= halfW + shakeX + 68; sx++) {
          if (sx < 0 || sx >= W) continue;
          const checker = (Math.floor((sx - halfW) / 6) + Math.floor(finishDist / 4)) & 1;
          this.buf32[rowOffset + sx] = checker ? packColor(250, 250, 255) : packColor(18, 22, 32);
        }
      }

      // Crosswalk zebra stripes just before crossroads
      for (const cy of crossYs) {
        if (Math.abs(wy - (cy - 26)) <= 4 || Math.abs(wy - (cy + 26)) <= 4) {
          for (let sx = halfW + shakeX - 58; sx <= halfW + shakeX + 58; sx++) {
            if (sx < 0 || sx >= W) continue;
            if (Math.floor(Math.abs(sx - halfW) / 6) % 2 === 0) {
              this.buf32[rowOffset + sx] = pal.laneLine;
            }
          }
        }
      }
    }

    // ── Pass 2: Procedural Scenery (Trees & Buildings alongside road & median) ──
    const minWorldY = Math.floor((camCenterY - 68 - H) / 72) * 72;
    const maxWorldY = Math.ceil((camCenterY - 68 + H) / 72) * 72;
    for (let wy = minWorldY; wy <= maxWorldY; wy += 72) {
      if (wy < 20 || wy > sim.mission.roadLength + 80) continue;
      // Avoid overlapping cross streets
      if (crossYs.some((cy) => Math.abs(wy - cy) < 48)) continue;

      const sy = worldToScreenY(wy);
      const seed = Math.abs(Math.floor(wy / 72) * 97 + sim.mission.id * 31);

      // Outer left & right buildings/trees
      const outerOffset = sim.mission.branches === 3 ? 190 : 165;
      this.drawSceneryProp(halfW + shakeX - outerOffset, sy, seed, pal, (seed & 1) === 0);
      this.drawSceneryProp(halfW + shakeX + outerOffset, sy, seed + 5, pal, ((seed + 1) & 1) === 0);

      // Center median trees between split branches (when bridge not cutting through)
      if (
        wy > Y_SPLIT_END + 30 &&
        wy < mergeStart - 30 &&
        !(sim.mission.hasShortcut && sim.shortcutOpen && wy > Y_BRIDGE_START - 30 && wy < Y_BRIDGE_END + 30)
      ) {
        if (sim.mission.branches === 2) {
          this.drawSceneryProp(halfW + shakeX, sy, seed + 11, pal, true);
        } else {
          this.drawSceneryProp(halfW + shakeX - 62, sy, seed + 13, pal, true);
          this.drawSceneryProp(halfW + shakeX + 62, sy, seed + 17, pal, true);
        }
      }
    }

    // ── Pass 3: Painted Road Labels, Closed Shortcut Cones, Toll Gate ──
    if (Y_SPLIT_START - 60 > camCenterY - 220 && Y_SPLIT_START - 60 < camCenterY + 180) {
      const sySign = worldToScreenY(Y_SPLIT_START - 52);
      this.drawMiniText('<Q', halfW + shakeX - 46, sySign, pal.centerLine, 2);
      this.drawMiniText('D>', halfW + shakeX + 28, sySign, pal.centerLine, 2);
      if (sim.mission.branches === 3) {
        this.drawMiniText('Z', halfW + shakeX - 3, sySign, pal.laneLine, 2);
      }
    }

    // Road barrier cones if Mission 2/4 shortcut is CLOSED
    if (sim.mission.hasShortcut && !sim.shortcutOpen) {
      const syBarrier = worldToScreenY(Y_BRIDGE_START + 20);
      if (syBarrier > -20 && syBarrier < H + 20) {
        const bx = halfW + shakeX + (sim.mission.branches === 3 ? -82 : -55);
        for (let i = 0; i < 4; i++) {
          this.fillRect(bx - 3, syBarrier - 10 + i * 7, 6, 4, packColor(251, 146, 60));
          this.fillRect(bx - 2, syBarrier - 9 + i * 7, 4, 2, packColor(255, 255, 255));
        }
        this.drawMiniText('CLOSED', bx + 8, syBarrier - 3, packColor(251, 113, 133), 1);
      }
    }

    // Toll Gate on Left Express when hasTollGate
    if (sim.mission.hasTollGate) {
      const tollY = 720;
      const syToll = worldToScreenY(tollY);
      if (syToll > -30 && syToll < H + 30) {
        const tx = halfW + shakeX + (sim.mission.branches === 3 ? -124 : -96);
        const gateCol = sim.tollAmount > 0 ? packColor(250, 204, 21) : packColor(74, 222, 128);
        this.fillRect(tx - 32, syToll - 2, 64, 3, gateCol);
        this.fillRect(tx - 38, syToll - 8, 9, 14, packColor(30, 41, 59));
        this.drawMiniText(`$${sim.tollAmount}`, tx - 10, syToll - 11, gateCol, 2);
      }
    }

    // Finish line banner text
    const syFinish = worldToScreenY(sim.mission.roadLength + 24);
    if (syFinish > -20 && syFinish < H + 20) {
      this.drawMiniText('DOWNTOWN', halfW + shakeX - 30, syFinish, packColor(74, 222, 128), 2);
    }

    // Merge reminder sign
    const syMerge = worldToScreenY(mergeEnd + 16);
    if (syMerge > -20 && syMerge < H + 20) {
      this.drawMiniText('MERGE', halfW + shakeX - 18, syMerge, pal.laneLine, 2);
    }

    // ── Pass 4: Skid Marks ──
    for (const sk of sim.skids) {
      const sy = worldToScreenY(sk.y);
      const sx = Math.round(halfW + shakeX + sk.x);
      if (sy >= 0 && sy < H && sx >= 0 && sx < W) {
        const dark = Math.round(22 * (1 - sk.alpha * 0.5));
        this.setPx(sx, sy, packColor(dark, dark, dark + 4));
        this.setPx(sx, sy + 1, packColor(dark, dark, dark + 4));
      }
    }

    // ── Pass 5: Crossroads Rival Cars ──
    for (const rival of sim.crossroadsRivals) {
      const sy = worldToScreenY(rival.y);
      const sx = Math.round(halfW + shakeX + rival.x);
      if (sy > -25 && sy < H + 25) {
        const facingRight = rival.vx >= 0;
        this.drawCarSprite(sx, sy, 'rival', rival.aiChoice === 'stop' && Math.abs(rival.x) < 75, 0, true, facingRight);
        // Blinking warning indicator if unresolved
        if (!rival.resolved && Math.floor(sim.elapsedSec * 6) % 2 === 0) {
          this.drawMiniText('!', sx - 1, sy - 14, packColor(251, 113, 133), 2);
        }
      }
    }

    // ── Pass 6: AI Commuter Cars ──
    for (const car of sim.aiCars) {
      const sy = worldToScreenY(car.y);
      const sx = Math.round(halfW + shakeX + car.x);
      if (sy > -24 && sy < H + 24) {
        this.drawCarSprite(sx, sy, car.colorKey, car.braking, 0);
        if (car.jammed) {
          // Small red/amber jam dot above jammed cars so congestion is instantly readable!
          this.fillRect(sx - 2, sy - 13, 5, 2, packColor(251, 113, 133));
        }
        if (car.honkFlash > 0) {
          this.drawMiniText('!', sx - 1, sy - 19, packColor(250, 204, 21), 1);
        }
      }
    }

    // ── Pass 7: Player Car + Headlight Cone + Horn Pulse ──
    const psx = Math.round(halfW + shakeX + sim.player.x);
    const psy = worldToScreenY(sim.player.y);

    this.drawHeadlightCone(psx, psy, pal);

    const flashColor: CarColorKey =
      sim.player.crashTimer > 0 && Math.floor(sim.player.crashTimer * 18) % 2 === 0
        ? 'red'
        : 'player';
    this.drawCarSprite(psx, psy, flashColor, sim.player.braking, sim.player.steerLean);

    // Subtle "YOU" chevron under player car
    this.setPx(psx, psy + 13, packColor(34, 211, 238));
    this.setPx(psx - 1, psy + 14, packColor(34, 211, 238));
    this.setPx(psx + 1, psy + 14, packColor(34, 211, 238));

    if (sim.player.hornPulse > 0) {
      const rad = Math.round((1 - sim.player.hornPulse) * 26 + 6);
      this.drawRing(psx, psy, rad, packColor(250, 204, 21));
    }

    // ── Pass 8: Crash Sparks ──
    for (const sp of sim.sparks) {
      const sx = Math.round(halfW + shakeX + sp.x);
      const sy = worldToScreenY(sp.y);
      const col = sp.life > 0.4 ? packColor(254, 240, 138) : packColor(251, 146, 60);
      this.fillRect(sx, sy, 2, 2, col);
    }

    // ── Pass 9: Seasonal Weather Particles ──
    for (const wp of sim.weather) {
      const col = wp.variant === 0 ? pal.particlePrimary : pal.particleSecondary;
      this.fillRect(Math.round(wp.x), Math.round(wp.y), wp.size, wp.size, col);
    }

    // ── Blit ImageData -> Offscreen Canvas -> Main Canvas (pixel-crisp) ──
    this.offCtx.putImageData(this.imageData, 0, 0);
    const outCtx = targetCanvas.getContext('2d');
    if (outCtx) {
      outCtx.imageSmoothingEnabled = false;
      outCtx.drawImage(this.offscreen, 0, 0, targetCanvas.width, targetCanvas.height);
    }
  }

  /**
   * Renders an autonomous background highway showcase on the Title / Menu screen
   * so the ImageData pixel engine shines right from the first second!
   */
  public renderTitleBackdrop(
    targetCanvas: HTMLCanvasElement,
    timeSec: number,
    seasonId: SeasonId,
    missionPreview: MissionConfig
  ): void {
    this.syncBufferSize(targetCanvas.width, targetCanvas.height);
    const pal = SEASON_PALETTES[seasonId];
    const W = this.bufW;
    const H = this.bufH;
    const halfW = W >> 1;
    const scrollY = Math.floor(timeSec * 95);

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
            else if (Math.abs(Math.abs(wx) - 33) <= 0.6 && Math.floor(wy / 14) % 2 === 0) col = pal.laneLine;
          }
        }
        this.buf32[rowOffset + sx] = col;
      }
    }

    // Scenery props along sides
    const minRow = Math.floor(scrollY / 64) * 64;
    for (let wy = minRow; wy <= scrollY + H + 64; wy += 64) {
      const sy = H - (wy - scrollY);
      const seed = Math.abs(Math.floor(wy / 64) * 73 + missionPreview.id * 11);
      this.drawSceneryProp(halfW - 115, sy, seed, pal, (seed & 1) === 0);
      this.drawSceneryProp(halfW + 115, sy, seed + 3, pal, ((seed + 1) & 1) === 0);
    }

    // Cruise demo cars
    const lanes = [-48, -16, 16, 48];
    const colors: CarColorKey[] = ['player', 'amber', 'red', 'emerald', 'violet', 'white'];
    for (let i = 0; i < 9; i++) {
      const laneX = halfW + lanes[i % lanes.length]!;
      const spd = 45 + (i % 4) * 18;
      const carY = ((timeSec * spd + i * 52) % (H + 60)) - 30;
      const sy = Math.round(H - carY);
      const colKey = colors[i % colors.length]!;
      if (colKey === 'player') {
        this.drawHeadlightCone(laneX, sy, pal);
      }
      this.drawCarSprite(laneX, sy, colKey, i % 5 === 0, 0);
    }

    // Seasonal floating particles
    for (let i = 0; i < 36; i++) {
      const px = Math.round(((i * 97 - timeSec * (16 + (i % 5) * 3)) % W + W) % W);
      const py = Math.round(((i * 53 + timeSec * (20 + (i % 4) * 4)) % H + H) % H);
      this.fillRect(px, py, i % 3 === 0 ? 2 : 1, i % 3 === 0 ? 2 : 1, i % 2 === 0 ? pal.particlePrimary : pal.particleSecondary);
    }

    this.offCtx.putImageData(this.imageData, 0, 0);
    const outCtx = targetCanvas.getContext('2d');
    if (outCtx) {
      outCtx.imageSmoothingEnabled = false;
      outCtx.drawImage(this.offscreen, 0, 0, targetCanvas.width, targetCanvas.height);
    }
  }
}
