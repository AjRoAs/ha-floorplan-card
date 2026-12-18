import { LitElement, html, css } from 'lit';
import { DIMENSIONS, AESTHETIC_TYPES } from '../constants.js';
import { t } from '../i18n/index.js';
import { passesDeviceFilter, isHeatmapRelevant } from '../utils/filterUtils.js';
import { getHeatmapColor } from '../utils/luts.js';
import { getCameraDirection } from '../utils/cameraDirection.js';
import {
  resolveEntityWorldPosition,
  findExteriorSensorValue,
  isDoorOpen,
  isEntityActive,
  resolveCameraFOV,
} from '../utils/floorplanLogic.js';

const AESTHETIC_COLOR_MAP = new Map(AESTHETIC_TYPES.map((a) => [a.id, a.color]));

// ── Color helpers ───────────────────────────────────────────────────────────

function _hexToRgb(hex) {
  if (!hex || typeof hex !== 'string') return [148, 163, 184];
  const m = hex.match(/^#?([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (!m) {
    const rgb = hex.match(/rgb\((\d+),\s*(\d+),\s*(\d+)\)/i);
    if (rgb) return [+rgb[1], +rgb[2], +rgb[3]];
    return [148, 163, 184];
  }
  let h = m[1];
  if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
  return [
    parseInt(h.slice(0, 2), 16),
    parseInt(h.slice(2, 4), 16),
    parseInt(h.slice(4, 6), 16),
  ];
}

function _shade(hex, factor, alpha = 1) {
  const [r, g, b] = Array.isArray(hex) ? hex : _hexToRgb(hex);
  const clamp = (v) => Math.max(0, Math.min(255, Math.round(v)));
  const cr = clamp(r * factor);
  const cg = clamp(g * factor);
  const cb = clamp(b * factor);
  return alpha < 1 ? `rgba(${cr},${cg},${cb},${alpha})` : `rgb(${cr},${cg},${cb})`;
}

function _pointInPolygon(x, z, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i][0], zi = pts[i][1];
    const xj = pts[j][0], zj = pts[j][1];
    const intersect = ((zi > z) !== (zj > z)) &&
      (x < ((xj - xi) * (z - zi)) / (zj - zi + 1e-9) + xi);
    if (intersect) inside = !inside;
  }
  return inside;
}

function _rotateRel(dx, dz, rotStep) {
  switch (rotStep & 3) {
    case 1: return { rx: -dz, rz: dx };
    case 2: return { rx: -dx, rz: -dz };
    case 3: return { rx: dz, rz: -dx };
    default: return { rx: dx, rz: dz };
  }
}

function _unrotateRel(rx, rz, rotStep) {
  return _rotateRel(rx, rz, (4 - (rotStep & 3)) & 3);
}

/**
 * Fun Isometric Pixel-Art View for HA Floorplan Card.
 * Renders a chunky, retro 16-bit isometric smart-home diorama onto a crisp
 * nearest-neighbor pixelated canvas with animated lights, climate particles,
 * day/night sky, 90° camera rotation, interactive entities, and a cozy pixel cat!
 */
export class FloorplanViewPixel extends LitElement {
  static properties = {
    config: { type: Object },
    hass: { attribute: false },
    entities: { type: Object },
    viewSubMode: { type: String },
    deviceFilters: { type: Object },
    heatmapSensorType: { type: String },
    selectedRoomId: { type: String },
    editorSelection: { type: Object },
    _rotStep: { state: true },
    _showPet: { state: true },
    _tooltip: { state: true },
  };

  static styles = css`
    :host {
      display: block;
      width: 100%;
      height: 100%;
      position: relative;
      overflow: hidden;
      user-select: none;
      touch-action: none;
      background: #14182e;
    }
    canvas {
      display: block;
      width: 100%;
      height: 100%;
      image-rendering: pixelated;
      image-rendering: crisp-edges;
      cursor: grab;
    }
    canvas.dragging {
      cursor: grabbing;
    }
    canvas.pointer {
      cursor: pointer;
    }
    .pixel-hud {
      position: absolute;
      bottom: 12px;
      left: 12px;
      z-index: 6;
      display: flex;
      gap: 4px;
      padding: 4px;
      background: rgba(16, 20, 38, 0.88);
      border: 2px solid #475569;
      box-shadow: 0 3px 0 #090c18, inset 0 1px 0 rgba(255, 255, 255, 0.14);
      font-family: 'Courier New', ui-monospace, monospace;
    }
    .px-btn {
      background: #1e293b;
      border: 2px solid #64748b;
      color: #e2e8f0;
      padding: 3px 7px;
      font-size: 11px;
      font-weight: 700;
      font-family: inherit;
      cursor: pointer;
      line-height: 1.1;
      box-shadow: inset 0 -2px 0 rgba(0, 0, 0, 0.35);
      transition: transform 0.06s;
    }
    .px-btn:hover {
      background: #334155;
      border-color: #93c5fd;
      color: #fff;
    }
    .px-btn:active {
      transform: translateY(1px);
    }
    .px-btn.active {
      background: #1d4ed8;
      border-color: #60a5fa;
      color: #fff;
    }
    .px-badge {
      position: absolute;
      top: 10px;
      left: 12px;
      z-index: 6;
      padding: 3px 8px;
      background: rgba(16, 20, 38, 0.82);
      border: 2px solid #475569;
      color: #fcd34d;
      font-family: 'Courier New', ui-monospace, monospace;
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 0.8px;
      text-transform: uppercase;
      pointer-events: none;
      box-shadow: 0 2px 0 #090c18;
    }
    .px-tooltip {
      position: absolute;
      z-index: 12;
      pointer-events: none;
      transform: translate(-50%, calc(-100% - 12px));
      background: #0f172a;
      color: #f8fafc;
      border: 2px solid #60a5fa;
      box-shadow: 0 3px 0 #020617;
      padding: 5px 8px;
      font-family: 'Courier New', ui-monospace, monospace;
      font-size: 11px;
      line-height: 1.3;
      white-space: nowrap;
    }
    .px-tooltip-state {
      color: #fcd34d;
      font-size: 10px;
    }
  `;

  constructor() {
    super();
    this._rotStep = 0;
    this._showPet = true;
    this._tooltip = null;

    this._zoom = 1;
    this._panX = 0;
    this._panY = 0;
    this._pixelScale = 3; // 1 internal pixel = 3x3 CSS pixels for chunky 16-bit look

    this._isDragging = false;
    this._didDrag = false;
    this._dragStart = { x: 0, y: 0 };
    this._panStart = { x: 0, y: 0 };

    this._rafId = null;
    this._animTime = 0;
    this._lastTick = 0;
    this._hitTargets = [];
    this._hoverTarget = null;
    this._bounds = null;
    this._stars = Array.from({ length: 48 }, (_, i) => ({
      x: ((i * 73 + 19) % 100) / 100,
      y: ((i * 41 + 7) % 55) / 100,
      phase: i * 0.9,
      big: i % 5 === 0,
    }));

    // Cozy wandering pixel cat state
    this._pet = { x: 0, z: 0, tx: 0, tz: 0, roomId: null, wait: 0, facing: 1, initialized: false };

    this._boundTick = this._tick.bind(this);
    this._boundResize = this._resizeCanvas.bind(this);
    this._boundPointerMove = this._onPointerMove.bind(this);
    this._boundPointerUp = this._onPointerUp.bind(this);
  }

  firstUpdated() {
    this._canvas = this.renderRoot.querySelector('canvas');
    this._ctx = this._canvas?.getContext('2d', { alpha: false });
    this._resizeObserver = new ResizeObserver(this._boundResize);
    this._resizeObserver.observe(this);
    this._resizeCanvas();
    this._startLoop();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    if (this._rafId) cancelAnimationFrame(this._rafId);
    this._rafId = null;
    this._resizeObserver?.disconnect();
    window.removeEventListener('pointermove', this._boundPointerMove);
    window.removeEventListener('pointerup', this._boundPointerUp);
  }

  updated(changed) {
    if (changed.has('config')) {
      this._bounds = null;
      this._pet.initialized = false;
    }
  }

  _startLoop() {
    if (this._rafId) return;
    this._lastTick = performance.now();
    this._rafId = requestAnimationFrame(this._boundTick);
  }

  _resizeCanvas() {
    if (!this._canvas) return;
    const w = Math.max(160, this.clientWidth || 640);
    const h = Math.max(120, this.clientHeight || 420);
    const pw = Math.max(120, Math.floor(w / this._pixelScale));
    const ph = Math.max(90, Math.floor(h / this._pixelScale));
    if (this._canvas.width !== pw || this._canvas.height !== ph) {
      this._canvas.width = pw;
      this._canvas.height = ph;
    }
    if (this._ctx) {
      this._ctx.imageSmoothingEnabled = false;
    }
  }

  _computeBounds() {
    const rooms = this.config?.rooms || [];
    if (!rooms.length) return { minX: 0, maxX: 400, minZ: 0, maxZ: 400, cx: 200, cz: 200, span: 400 };
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const r of rooms) {
      for (const p of r.points || []) {
        if (p[0] < minX) minX = p[0];
        if (p[0] > maxX) maxX = p[0];
        if (p[1] < minZ) minZ = p[1];
        if (p[1] > maxZ) maxZ = p[1];
      }
    }
    if (!Number.isFinite(minX)) return { minX: 0, maxX: 400, minZ: 0, maxZ: 400, cx: 200, cz: 200, span: 400 };
    const cx = (minX + maxX) / 2;
    const cz = (minZ + maxZ) / 2;
    const span = Math.max(maxX - minX, maxZ - minZ, 200);
    return { minX, maxX, minZ, maxZ, cx, cz, span };
  }

  _getProjection() {
    if (!this._bounds) this._bounds = this._computeBounds();
    const pw = this._canvas?.width || 300;
    const ph = this._canvas?.height || 200;
    const fitScale = Math.min(pw / (this._bounds.span * 1.18), ph / (this._bounds.span * 0.72));
    const scale = fitScale * this._zoom;
    const originX = Math.round(pw * 0.5 + this._panX / this._pixelScale);
    const originY = Math.round(ph * 0.54 + this._panY / this._pixelScale);
    return { scale, originX, originY, pw, ph };
  }

  _project(wx, wz, wy = 0, proj) {
    const { rx, rz } = _rotateRel(wx - this._bounds.cx, wz - this._bounds.cz, this._rotStep);
    return {
      x: Math.round(proj.originX + (rx - rz) * 0.5 * proj.scale),
      y: Math.round(proj.originY + (rx + rz) * 0.25 * proj.scale - wy * 0.55 * proj.scale),
      depth: rx + rz,
    };
  }

  _unprojectFloor(px, py, proj) {
    const u = (px - proj.originX) / (0.5 * proj.scale);
    const v = (py - proj.originY) / (0.25 * proj.scale);
    const rx = (u + v) * 0.5;
    const rz = (v - u) * 0.5;
    const { rx: dx, rz: dz } = _unrotateRel(rx, rz, this._rotStep);
    return { wx: dx + this._bounds.cx, wz: dz + this._bounds.cz };
  }

  _getSunElevation() {
    const el = this.hass?.states?.['sun.sun']?.attributes?.elevation;
    return typeof el === 'number' && Number.isFinite(el) ? el : 45;
  }

  _updatePet(dt, rooms) {
    if (!this._showPet || !rooms.length) return;
    const pet = this._pet;
    if (!pet.initialized) {
      const r0 = rooms[0];
      const pts = r0.points || [];
      if (!pts.length) return;
      const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length;
      const cz = pts.reduce((s, p) => s + p[1], 0) / pts.length;
      pet.x = pet.tx = cx;
      pet.z = pet.tz = cz;
      pet.roomId = r0.id;
      pet.wait = 1.5;
      pet.initialized = true;
      return;
    }

    const dx = pet.tx - pet.x;
    const dz = pet.tz - pet.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 4) {
      const speed = 55; // cm/sec cozy stroll
      const step = Math.min(dist, speed * dt);
      pet.x += (dx / dist) * step;
      pet.z += (dz / dist) * step;
      const { rx } = _rotateRel(dx, dz, this._rotStep);
      if (Math.abs(rx) > 2) pet.facing = rx >= 0 ? 1 : -1;
    } else {
      pet.wait -= dt;
      if (pet.wait <= 0) {
        // Pick a random room center or spot inside a room
        const targetRoom = rooms[Math.floor((Math.sin(this._animTime * 1.7) * 0.5 + 0.5) * rooms.length) % rooms.length];
        const pts = targetRoom?.points || [];
        if (pts.length >= 3) {
          const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length;
          const cz = pts.reduce((s, p) => s + p[1], 0) / pts.length;
          const jitterX = (Math.cos(this._animTime * 3.1) * 35);
          const jitterZ = (Math.sin(this._animTime * 2.3) * 35);
          pet.tx = _pointInPolygon(cx + jitterX, cz + jitterZ, pts) ? cx + jitterX : cx;
          pet.tz = _pointInPolygon(cx + jitterX, cz + jitterZ, pts) ? cz + jitterZ : cz;
          pet.roomId = targetRoom.id;
        }
        pet.wait = 2.5 + (Math.abs(Math.sin(this._animTime)) * 3.0);
      }
    }
  }

  _tick(now) {
    this._rafId = requestAnimationFrame(this._boundTick);
    // Throttle pixel-art animation to crisp retro 15–24 FPS (~50ms) when idle, 60 FPS while dragging
    const elapsed = now - this._lastTick;
    if (!this._isDragging && elapsed < 55) return;
    const dt = Math.min(0.1, elapsed / 1000);
    this._lastTick = now;
    this._animTime += dt;

    if (!this._ctx || !this.config) return;
    this._renderPixelScene(dt);
  }

  // ── Low-level pixel drawing primitives ──────────────────────────────────

  _fillIsoPoly(ctx, pts, fill, stroke = null) {
    if (pts.length < 3) return;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }

  /**
   * Draw a crisp shaded isometric voxel/box centered at world (wx, wz) resting on y0 with height h.
   */
  _drawIsoBox(ctx, proj, wx, wz, w, d, y0, h, color, { outline = '#111827', rot = 0 } = {}) {
    const rad = (rot * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const hw = w / 2;
    const hd = d / 2;
    const corners = [
      [-hw, -hd],
      [hw, -hd],
      [hw, hd],
      [-hw, hd],
    ].map(([lx, lz]) => ({
      x: wx + lx * cos - lz * sin,
      z: wz + lx * sin + lz * cos,
    }));

    const bot = corners.map((c) => this._project(c.x, c.z, y0, proj));
    const top = corners.map((c) => this._project(c.x, c.z, y0 + h, proj));

    // Find the two front-facing side faces (largest depth edges)
    const faces = [];
    for (let i = 0; i < 4; i++) {
      const ni = (i + 1) % 4;
      const depth = (bot[i].depth + bot[ni].depth) * 0.5;
      faces.push({ i, ni, depth });
    }
    faces.sort((a, b) => a.depth - b.depth);
    // Only draw the two closest vertical faces
    const visibleFaces = faces.slice(2);
    visibleFaces.forEach((f, idx) => {
      const shadeFactor = idx === 0 ? 0.68 : 0.82;
      this._fillIsoPoly(
        ctx,
        [bot[f.i], bot[f.ni], top[f.ni], top[f.i]],
        _shade(color, shadeFactor),
        outline
      );
    });
    // Top face
    this._fillIsoPoly(ctx, top, _shade(color, 1.06), outline);
    return { top, bot };
  }

  _drawSky(ctx, pw, ph, sunEl) {
    const isNight = sunEl < -4;
    const isSunset = sunEl >= -4 && sunEl <= 12;

    if (isNight) {
      const grad = ctx.createLinearGradient(0, 0, 0, ph);
      grad.addColorStop(0, '#090d1f');
      grad.addColorStop(0.6, '#141b3a');
      grad.addColorStop(1, '#1e2647');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, pw, ph);

      // Twinkling pixel stars
      const t = this._animTime;
      for (const s of this._stars) {
        const twinkle = Math.sin(t * 2.2 + s.phase);
        if (twinkle < -0.5) continue;
        const sx = Math.floor(s.x * pw);
        const sy = Math.floor(s.y * ph);
        ctx.fillStyle = twinkle > 0.4 ? '#fef08a' : '#cbd5e1';
        ctx.fillRect(sx, sy, 1, 1);
        if (s.big && twinkle > 0.6) {
          ctx.fillStyle = 'rgba(254,240,138,0.45)';
          ctx.fillRect(sx - 1, sy, 3, 1);
          ctx.fillRect(sx, sy - 1, 1, 3);
        }
      }

      // Pixel crescent moon in top-right
      const mx = pw - 24;
      const my = 16;
      ctx.fillStyle = '#fef3c7';
      ctx.fillRect(mx - 4, my - 5, 8, 10);
      ctx.fillRect(mx - 5, my - 3, 10, 6);
      ctx.fillStyle = '#0e142d';
      ctx.fillRect(mx - 1, my - 5, 6, 8);
      ctx.fillRect(mx, my - 3, 6, 5);
    } else if (isSunset) {
      const grad = ctx.createLinearGradient(0, 0, 0, ph);
      grad.addColorStop(0, '#2e1a47');
      grad.addColorStop(0.45, '#7c2d5c');
      grad.addColorStop(0.8, '#c2593f');
      grad.addColorStop(1, '#261d34');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, pw, ph);
    } else {
      const grad = ctx.createLinearGradient(0, 0, 0, ph);
      grad.addColorStop(0, '#1e3a5f');
      grad.addColorStop(0.55, '#2b4c7e');
      grad.addColorStop(1, '#1b2845');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, pw, ph);

      // Gentle drifting fluffy pixel clouds
      ctx.fillStyle = 'rgba(226, 232, 240, 0.14)';
      for (let i = 0; i < 4; i++) {
        const cx = Math.floor(((i * 95 + this._animTime * (3 + i * 0.8)) % (pw + 50)) - 25);
        const cy = 12 + (i % 3) * 14;
        ctx.fillRect(cx, cy, 18, 5);
        ctx.fillRect(cx + 3, cy - 3, 11, 3);
        ctx.fillRect(cx + 6, cy - 5, 6, 2);
      }
    }

    // Subtle retro pixel grid dots in background
    ctx.fillStyle = 'rgba(255,255,255,0.03)';
    for (let y = 8; y < ph; y += 16) {
      for (let x = 8; x < pw; x += 16) {
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }

  _renderPixelScene(dt) {
    const ctx = this._ctx;
    const rooms = this.config?.rooms || [];
    const proj = this._getProjection();
    const { pw, ph } = proj;
    const sunEl = this._getSunElevation();
    const isNight = sunEl < -4;
    const isHeatmap = this.viewSubMode === 'heatmap';

    this._updatePet(dt, rooms);
    this._drawSky(ctx, pw, ph, sunEl);

    if (!rooms.length) return;

    this._hitTargets = [];

    const roomMap = new Map();
    const roomBounds = new Map();
    for (const r of rooms) {
      roomMap.set(r.id, r);
      if (r.points?.length) {
        let minX = Infinity, minZ = Infinity;
        let sx = 0, sz = 0;
        for (const p of r.points) {
          if (p[0] < minX) minX = p[0];
          if (p[1] < minZ) minZ = p[1];
          sx += p[0];
          sz += p[1];
        }
        roomBounds.set(r.id, { minX, minZ, cx: sx / r.points.length, cz: sz / r.points.length });
      }
    }

    const sensorType = this.heatmapSensorType || 'temperature';
    const { value: extVal } = isHeatmap
      ? findExteriorSensorValue(this.config.entities || [], this.entities, sensorType)
      : { value: NaN };

    // ── Pass 1: Diorama slab & room floors (sorted back-to-front by room center depth) ──
    const sortedRooms = rooms
      .filter((r) => r.points?.length >= 3)
      .map((r) => {
        const rb = roomBounds.get(r.id);
        const cProj = this._project(rb.cx, rb.cz, 0, proj);
        return { room: r, rb, depth: cProj.depth };
      })
      .sort((a, b) => a.depth - b.depth);

    const SLAB_H = 26;
    const WALL_H = 145;
    const CUTAWAY_H = 28;

    for (const { room, rb } of sortedRooms) {
      const pts = room.points;
      const isSelected = this.selectedRoomId === room.id;
      const isDimmed = Boolean(this.selectedRoomId && !isSelected);

      // Compute floor color (normal or heatmap)
      let floorColor = room.color || '#cbd5e1';
      if (isHeatmap) {
        const roomEnts = (this.config.entities || []).filter((e) => e.room === room.id);
        const sensor = roomEnts.find((e) => isHeatmapRelevant(e, sensorType, this.entities));
        if (sensor && this.entities?.[sensor.entity_id]) {
          floorColor = getHeatmapColor(sensorType, this.entities[sensor.entity_id].state);
        } else if (room.open_walls?.length > 0 && !Number.isNaN(extVal)) {
          floorColor = getHeatmapColor(sensorType, extVal);
        } else {
          floorColor = '#475569';
        }
      }

      const ambientDim = isDimmed ? 0.52 : (isNight && !isHeatmap ? 0.62 : 1.0);

      // Project floor vertices & diorama slab bottom
      const topPts = pts.map((p) => this._project(p[0], p[1], 0, proj));
      const botPts = pts.map((p) => this._project(p[0], p[1], -SLAB_H, proj));

      // Draw slab sides for front-facing edges so the house floats as a chunky diorama block
      for (let i = 0; i < pts.length; i++) {
        const ni = (i + 1) % pts.length;
        const midX = (pts[i][0] + pts[ni][0]) * 0.5;
        const midZ = (pts[i][1] + pts[ni][1]) * 0.5;
        const midRot = _rotateRel(midX - rb.cx, midZ - rb.cz, this._rotStep);
        if (midRot.rx + midRot.rz > 0) {
          this._fillIsoPoly(
            ctx,
            [topPts[i], topPts[ni], botPts[ni], botPts[i]],
            _shade('#475569', midRot.rx > midRot.rz ? 0.65 : 0.52),
            '#1e293b'
          );
        }
      }

      // Draw main floor polygon
      this._fillIsoPoly(ctx, topPts, _shade(floorColor, ambientDim), isSelected ? '#38bdf8' : _shade(floorColor, ambientDim * 0.65));

      // Pixel floor tile / plank texture clipped inside room polygon
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(topPts[0].x, topPts[0].y);
      for (let i = 1; i < topPts.length; i++) ctx.lineTo(topPts[i].x, topPts[i].y);
      ctx.closePath();
      ctx.clip();

      const tileStep = 45;
      const tileDark = _shade(floorColor, ambientDim * 0.88);
      let rMinX = Infinity, rMaxX = -Infinity, rMinZ = Infinity, rMaxZ = -Infinity;
      for (const p of pts) {
        if (p[0] < rMinX) rMinX = p[0];
        if (p[0] > rMaxX) rMaxX = p[0];
        if (p[1] < rMinZ) rMinZ = p[1];
        if (p[1] > rMaxZ) rMaxZ = p[1];
      }
      const startX = Math.floor(rMinX / tileStep) * tileStep;
      const startZ = Math.floor(rMinZ / tileStep) * tileStep;
      ctx.fillStyle = tileDark;
      for (let tx = startX; tx < rMaxX; tx += tileStep) {
        for (let tz = startZ; tz < rMaxZ; tz += tileStep) {
          if (((Math.round(tx / tileStep) + Math.round(tz / tileStep)) & 1) === 0) continue;
          const p0 = this._project(tx, tz, 0, proj);
          const p1 = this._project(tx + tileStep, tz, 0, proj);
          const p2 = this._project(tx + tileStep, tz + tileStep, 0, proj);
          const p3 = this._project(tx, tz + tileStep, 0, proj);
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.lineTo(p2.x, p2.y);
          ctx.lineTo(p3.x, p3.y);
          ctx.closePath();
          ctx.fill();
        }
      }
      ctx.restore();

      // Pulsing pixel highlight border for selected room
      if (isSelected) {
        ctx.strokeStyle = Math.sin(this._animTime * 5) > 0 ? '#38bdf8' : '#bae6fd';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(topPts[0].x, topPts[0].y);
        for (let i = 1; i < topPts.length; i++) ctx.lineTo(topPts[i].x, topPts[i].y);
        ctx.closePath();
        ctx.stroke();
      }
    }

    // ── Pass 2: Warm pixel light pools on floor (for active lights) ────────
    if (!isHeatmap && this.deviceFilters?.light !== false) {
      for (const ent of this.config.entities || []) {
        if (ent.type !== 'light') continue;
        const st = this.entities?.[ent.entity_id];
        if (!isEntityActive(st)) continue;
        const pos = resolveEntityWorldPosition(ent, roomMap);
        if (!pos.valid) continue;
        const p = this._project(pos.x, pos.z, 0, proj);
        let lightRgb = [253, 224, 71];
        if (Array.isArray(st?.attributes?.rgb_color)) {
          lightRgb = st.attributes.rgb_color;
        }
        const radius = Math.max(10, Math.round(70 * proj.scale));
        const pulse = 1 + Math.sin(this._animTime * 3 + pos.x) * 0.04;
        const rx = Math.round(radius * pulse);
        const ry = Math.round(rx * 0.5);
        ctx.save();
        ctx.fillStyle = _shade(lightRgb, 1, isNight ? 0.34 : 0.18);
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = _shade(lightRgb, 1.15, isNight ? 0.28 : 0.14);
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, Math.round(rx * 0.55), Math.round(ry * 0.55), 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // ── Pass 3: Build depth-sorted drawables (walls, doors, windows, furniture, entities, pet) ──
    const drawables = [];

    // 3a. Walls (split into back walls & front cutaway walls)
    const wallPalette = isNight ? '#58627a' : '#d6d3cb';
    const seenWallKeys = new Set();

    for (const { room, rb } of sortedRooms) {
      const pts = room.points;
      const openWalls = new Set(room.open_walls || []);
      for (let i = 0; i < pts.length; i++) {
        if (openWalls.has(i)) continue;
        const a = pts[i];
        const b = pts[(i + 1) % pts.length];
        // Deduplicate shared walls between adjacent rooms
        const k1 = `${Math.round(a[0])},${Math.round(a[1])}-${Math.round(b[0])},${Math.round(b[1])}`;
        const k2 = `${Math.round(b[0])},${Math.round(b[1])}-${Math.round(a[0])},${Math.round(a[1])}`;
        if (seenWallKeys.has(k1) || seenWallKeys.has(k2)) continue;
        seenWallKeys.add(k1);

        const midX = (a[0] + b[0]) * 0.5;
        const midZ = (a[1] + b[1]) * 0.5;
        const relMid = _rotateRel(midX - rb.cx, midZ - rb.cz, this._rotStep);
        const isFrontWall = (relMid.rx + relMid.rz) > 10;
        const height = isFrontWall ? CUTAWAY_H : WALL_H;

        const pa = this._project(a[0], a[1], 0, proj);
        const pb = this._project(b[0], b[1], 0, proj);
        const depth = (pa.depth + pb.depth) * 0.5 - (isFrontWall ? 0 : 8);

        // Determine shade based on wall orientation in rotated space
        const rdx = _rotateRel(b[0] - a[0], b[1] - a[1], this._rotStep);
        const shadeFactor = Math.abs(rdx.rx) > Math.abs(rdx.rz) ? 0.92 : 0.78;

        drawables.push({
          depth,
          draw: () => {
            const p0 = this._project(a[0], a[1], 0, proj);
            const p1 = this._project(b[0], b[1], 0, proj);
            const t0 = this._project(a[0], a[1], height, proj);
            const t1 = this._project(b[0], b[1], height, proj);
            this._fillIsoPoly(ctx, [p0, p1, t1, t0], _shade(wallPalette, shadeFactor), '#1e293b');
            // Baseboard trim
            const bb0 = this._project(a[0], a[1], Math.min(14, height * 0.4), proj);
            const bb1 = this._project(b[0], b[1], Math.min(14, height * 0.4), proj);
            this._fillIsoPoly(ctx, [p0, p1, bb1, bb0], _shade(wallPalette, shadeFactor * 0.78));
            // Top cap highlight
            ctx.strokeStyle = _shade(wallPalette, 1.15);
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(t0.x, t0.y);
            ctx.lineTo(t1.x, t1.y);
            ctx.stroke();
          },
        });
      }
    }

    // 3b. Windows (pixel glass panels with sky sheen)
    for (const win of this.config.windows || []) {
      const w = win.w || DIMENSIONS.WINDOW_WIDTH;
      const rad = ((win.rot || 0) * Math.PI) / 180;
      const dx = Math.cos(rad) * (w / 2);
      const dz = Math.sin(rad) * (w / 2);
      const pCenter = this._project(win.x, win.z, 0, proj);
      drawables.push({
        depth: pCenter.depth + 2,
        draw: () => {
          const yBot = 36;
          const yTop = 108;
          const p0 = this._project(win.x - dx, win.z - dz, yBot, proj);
          const p1 = this._project(win.x + dx, win.z + dz, yBot, proj);
          const t0 = this._project(win.x - dx, win.z - dz, yTop, proj);
          const t1 = this._project(win.x + dx, win.z + dz, yTop, proj);
          this._fillIsoPoly(ctx, [p0, p1, t1, t0], isNight ? '#1e3a5f' : '#7dd3fc', '#334155');
          // Diagonal pixel glint
          ctx.strokeStyle = isNight ? '#38bdf8' : '#e0f2fe';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(Math.round((p0.x + t0.x) * 0.5), Math.round((p0.y + t0.y) * 0.5));
          ctx.lineTo(Math.round((t0.x + t1.x) * 0.5), Math.round((t0.y + t1.y) * 0.5));
          ctx.stroke();
        },
      });
    }

    // 3c. Doors (pixel wood door panel + brass knob; swings open if HA sensor reports open)
    for (const door of this.config.doors || []) {
      const w = door.w || DIMENSIONS.DOOR_WIDTH;
      const open = isDoorOpen(door, this.entities);
      const rad = ((door.rot || 0) * Math.PI) / 180;
      const offset = typeof door.offset === 'number' ? door.offset : 0;
      const cx = door.x + Math.cos(rad) * offset;
      const cz = door.z + Math.sin(rad) * offset;
      const pCenter = this._project(cx, cz, 0, proj);
      drawables.push({
        depth: pCenter.depth + 3,
        draw: () => {
          const doorH = 115;
          const hx = cx - Math.cos(rad) * (w / 2);
          const hz = cz - Math.sin(rad) * (w / 2);
          const swingRad = open ? rad + (door.swing === 'out' ? -Math.PI / 2.3 : Math.PI / 2.3) : rad;
          const ex = hx + Math.cos(swingRad) * w;
          const ez = hz + Math.sin(swingRad) * w;
          const p0 = this._project(hx, hz, 0, proj);
          const p1 = this._project(ex, ez, 0, proj);
          const t0 = this._project(hx, hz, doorH, proj);
          const t1 = this._project(ex, ez, doorH, proj);
          this._fillIsoPoly(ctx, [p0, p1, t1, t0], open ? '#a16207' : '#854d0e', '#422006');
          // Brass doorknob pixel
          const kx = Math.round(p0.x + (p1.x - p0.x) * 0.8);
          const ky = Math.round(p0.y + (t0.y - p0.y) * 0.45 + (p1.y - p0.y) * 0.8);
          ctx.fillStyle = '#facc15';
          ctx.fillRect(kx, ky, 2, 2);
        },
      });
    }

    // 3d. Furniture / Aesthetics (chunky isometric pixel sprites!)
    for (const item of this.config.aesthetics || []) {
      const rb = roomBounds.get(item.room);
      if (!rb) continue;
      const w = item.w || 100;
      const d = item.d || 100;
      const wx = rb.minX + (item.x || 0) + w / 2;
      const wz = rb.minZ + (item.z || 0) + d / 2;
      const rot = item.rot || 0;
      const color = item.color || AESTHETIC_COLOR_MAP.get(item.type) || '#8b7355';
      const p = this._project(wx, wz, 0, proj);
      const isRug = item.type === 'rug';

      drawables.push({
        depth: isRug ? -99999 : p.depth + 4,
        draw: () => this._drawPixelFurniture(ctx, proj, item.type, wx, wz, w, d, rot, color),
      });
    }

    // 3e. Cozy wandering Pixel Cat!
    if (this._showPet && this._pet.initialized) {
      const petP = this._project(this._pet.x, this._pet.z, 0, proj);
      drawables.push({
        depth: petP.depth + 6,
        draw: () => this._drawPixelCat(ctx, petP.x, petP.y),
      });
    }

    // 3f. Entities (interactive animated pixel sprites)
    if (!isHeatmap) {
      for (const ent of this.config.entities || []) {
        const pos = resolveEntityWorldPosition(ent, roomMap);
        if (!pos.valid) continue;
        const { resolvedEnt, x: ex, z: ez } = pos;
        if (!passesDeviceFilter(resolvedEnt, this.deviceFilters)) continue;

        const st = this.entities?.[resolvedEnt.entity_id];
        const isActive = isEntityActive(st);
        const hRatio = typeof resolvedEnt.height_offset === 'number' ? resolvedEnt.height_offset : 0.55;
        const wy = Math.round(hRatio * 115);
        const p = this._project(ex, ez, wy, proj);
        const floorP = this._project(ex, ez, 0, proj);

        drawables.push({
          depth: floorP.depth + 10,
          draw: () => {
            this._drawPixelEntity(ctx, proj, resolvedEnt, st, isActive, ex, ez, p.x, p.y, floorP.x, floorP.y);
            this._hitTargets.push({
              entity: resolvedEnt,
              stateObj: st,
              x: p.x,
              y: p.y,
              r: 10,
            });
          },
        });
      }
    }

    // Sort all drawables back-to-front and render!
    drawables.sort((a, b) => a.depth - b.depth);
    for (const d of drawables) d.draw();

    // ── Pass 4: Crisp pixel room name tags ─────────────────────────────────
    ctx.font = 'bold 6px monospace';
    ctx.textAlign = 'center';
    for (const { room, rb } of sortedRooms) {
      if (!room.name) continue;
      const p = this._project(rb.cx, rb.cz, 4, proj);
      const label = room.name.slice(0, 14);
      const tw = ctx.measureText(label).width;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
      ctx.fillRect(Math.round(p.x - tw / 2 - 2), Math.round(p.y - 5), Math.round(tw + 4), 8);
      ctx.fillStyle = this.selectedRoomId === room.id ? '#7dd3fc' : '#f1f5f9';
      ctx.fillText(label, p.x, p.y + 1);
    }
  }

  _drawPixelFurniture(ctx, proj, type, wx, wz, w, d, rot, color) {
    switch (type) {
      case 'rug':
        this._drawIsoBox(ctx, proj, wx, wz, w, d, 0, 2, color, { outline: _shade(color, 0.6), rot });
        this._drawIsoBox(ctx, proj, wx, wz, w * 0.72, d * 0.72, 2, 1, _shade(color, 1.25), { outline: null, rot });
        break;
      case 'sofa':
        this._drawIsoBox(ctx, proj, wx, wz, w, d, 0, 26, color, { rot });
        this._drawIsoBox(ctx, proj, wx, wz, w, d * 0.3, 26, 22, _shade(color, 0.85), { rot });
        break;
      case 'bed':
        this._drawIsoBox(ctx, proj, wx, wz, w, d, 0, 24, '#78350f', { rot });
        this._drawIsoBox(ctx, proj, wx, wz, w * 0.94, d * 0.94, 20, 14, color, { rot });
        this._drawIsoBox(ctx, proj, wx, wz, w * 0.76, d * 0.22, 34, 8, '#f8fafc', { rot });
        break;
      case 'table_rect':
      case 'table_round':
        this._drawIsoBox(ctx, proj, wx, wz, w * 0.35, d * 0.35, 0, 38, _shade(color, 0.65), { rot });
        this._drawIsoBox(ctx, proj, wx, wz, w, d, 36, 8, color, { rot });
        break;
      case 'desk': {
        this._drawIsoBox(ctx, proj, wx, wz, w, d, 36, 7, color, { rot });
        this._drawIsoBox(ctx, proj, wx, wz, w * 0.45, 8, 43, 24, '#0f172a', { rot });
        // Glowing pixel screen
        const p = this._project(wx, wz, 55, proj);
        ctx.fillStyle = Math.sin(this._animTime * 4) > 0 ? '#38bdf8' : '#7dd3fc';
        ctx.fillRect(p.x - 3, p.y - 2, 6, 3);
        break;
      }
      case 'tv': {
        this._drawIsoBox(ctx, proj, wx, wz, w, d, 0, 26, color, { rot });
        this._drawIsoBox(ctx, proj, wx, wz, w * 0.78, 8, 26, 36, '#0f172a', { rot });
        const p = this._project(wx, wz, 46, proj);
        ctx.fillStyle = (Math.floor(this._animTime * 3) % 2 === 0) ? '#38bdf8' : '#818cf8';
        ctx.fillRect(p.x - 4, p.y - 2, 8, 4);
        break;
      }
      case 'plant': {
        const p = this._project(wx, wz, 0, proj);
        // Terracotta pixel pot
        ctx.fillStyle = '#b45309';
        ctx.fillRect(p.x - 3, p.y - 5, 6, 5);
        ctx.fillStyle = '#78350f';
        ctx.fillRect(p.x - 3, p.y - 5, 6, 1);
        // Bushy green pixel canopy
        ctx.fillStyle = '#15803d';
        ctx.fillRect(p.x - 5, p.y - 12, 10, 7);
        ctx.fillStyle = '#22c55e';
        ctx.fillRect(p.x - 4, p.y - 14, 8, 5);
        ctx.fillStyle = '#86efac';
        ctx.fillRect(p.x - 2, p.y - 13, 3, 2);
        break;
      }
      case 'stairs': {
        const steps = 5;
        for (let i = 0; i < steps; i++) {
          const stepH = (i + 1) * 18;
          this._drawIsoBox(ctx, proj, wx, wz - d / 2 + (d / steps) * (i + 0.5), w, d / steps, 0, stepH, color, { rot });
        }
        break;
      }
      case 'bathtub':
        this._drawIsoBox(ctx, proj, wx, wz, w, d, 0, 32, '#f1f5f9', { rot });
        this._drawIsoBox(ctx, proj, wx, wz, w * 0.76, d * 0.82, 26, 4, '#38bdf8', { outline: '#0284c7', rot });
        break;
      case 'shower':
        this._drawIsoBox(ctx, proj, wx, wz, w, d, 0, 8, '#e2e8f0', { rot });
        this._drawIsoBox(ctx, proj, wx, wz, w, d, 8, 95, 'rgba(125,211,252,0.22)', { outline: '#38bdf8', rot });
        break;
      case 'fridge':
        this._drawIsoBox(ctx, proj, wx, wz, w, d, 0, 105, color, { rot });
        break;
      case 'wardrobe':
        this._drawIsoBox(ctx, proj, wx, wz, w, d, 0, 110, color, { rot });
        break;
      case 'stove':
        this._drawIsoBox(ctx, proj, wx, wz, w, d, 0, 48, color, { rot });
        this._drawIsoBox(ctx, proj, wx, wz, w * 0.75, d * 0.75, 48, 3, '#1e293b', { rot });
        break;
      case 'washer': {
        this._drawIsoBox(ctx, proj, wx, wz, w, d, 0, 48, color, { rot });
        const p = this._project(wx, wz, 24, proj);
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(p.x - 1, p.y - 1, 2, 2);
        break;
      }
      default:
        this._drawIsoBox(ctx, proj, wx, wz, w, d, 0, 36, color, { rot });
    }
  }

  _drawPixelCat(ctx, px, py) {
    const f = this._pet.facing;
    const bounce = Math.abs(this._pet.tx - this._pet.x) + Math.abs(this._pet.tz - this._pet.z) > 4
      ? (Math.floor(this._animTime * 8) % 2)
      : 0;
    const y = py - bounce;

    // Ground shadow
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(px - 3, py, 7, 2);

    // Cute orange tabby pixel cat!
    ctx.fillStyle = '#f97316';
    ctx.fillRect(px - 3, y - 4, 6, 4); // body
    ctx.fillRect(px + (f > 0 ? 1 : -4), y - 7, 4, 4); // head
    // Ears
    ctx.fillRect(px + (f > 0 ? 1 : -4), y - 8, 1, 1);
    ctx.fillRect(px + (f > 0 ? 4 : -1), y - 8, 1, 1);
    // Tail (wagging!)
    const tailWag = Math.floor(this._animTime * 4) % 2;
    ctx.fillRect(px + (f > 0 ? -4 : 3), y - 5 - tailWag, 1, 3);
    // Tiny eyes (blink occasionally)
    const blink = (Math.floor(this._animTime * 2) % 9) === 0;
    if (!blink) {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(px + (f > 0 ? 3 : -3), y - 6, 1, 1);
    }
  }

  _drawPixelEntity(ctx, proj, ent, st, isActive, ex, ez, px, py, fx, fy) {
    const type = ent.type;
    const t = this._animTime;

    // Camera FOV cone on floor
    if (type === 'camera') {
      const camFov = resolveCameraFOV(ent);
      const range = camFov.range * 0.45;
      const { angleRad } = getCameraDirection(ent, ex, ez, { invertZ: true });
      const leftA = angleRad - camFov.fovRad;
      const rightA = angleRad + camFov.fovRad;
      const p1 = this._project(ex + range * Math.cos(leftA), ez - range * Math.sin(leftA), 0, proj);
      const p2 = this._project(ex + range * Math.cos(rightA), ez - range * Math.sin(rightA), 0, proj);
      this._fillIsoPoly(ctx, [{ x: fx, y: fy }, p1, p2], 'rgba(34, 197, 94, 0.22)');
    }

    // Subtle vertical drop pin from entity to floor
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(fx, fy);
    ctx.lineTo(px, py);
    ctx.stroke();

    const isHovered = this._hoverTarget?.entity?.entity_id === ent.entity_id;
    const bob = isActive ? Math.round(Math.sin(t * 4 + ex * 0.05)) : 0;
    const y = py + bob;

    // Hover outline ring
    if (isHovered) {
      ctx.strokeStyle = '#ffffff';
      ctx.strokeRect(px - 6, y - 6, 12, 12);
    }

    if (type === 'light') {
      let col = '#fbbf24';
      if (isActive && Array.isArray(st?.attributes?.rgb_color)) {
        const [r, g, b] = st.attributes.rgb_color;
        col = `rgb(${r},${g},${b})`;
      }
      // Pixel bulb sprite
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(px - 4, y - 5, 8, 8);
      ctx.fillStyle = isActive ? col : '#475569';
      ctx.fillRect(px - 3, y - 4, 6, 5);
      ctx.fillStyle = isActive ? '#fef9c3' : '#64748b';
      ctx.fillRect(px - 1, y - 3, 2, 2);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(px - 2, y + 1, 4, 2);

      // Animated pixel sparkles when ON
      if (isActive) {
        const sp = Math.floor(t * 5) % 4;
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(px - 6 + sp, y - 7, 1, 1);
        ctx.fillRect(px + 5 - sp, y - 6, 1, 1);
      }
    } else if (type === 'climate') {
      const mode = st?.state || 'off';
      const col = mode === 'heat' ? '#f97316' : mode === 'cool' ? '#38bdf8' : mode === 'auto' ? '#4ade80' : '#64748b';
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(px - 5, y - 5, 10, 9);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(px - 4, y - 4, 8, 7);
      ctx.fillStyle = col;
      ctx.fillRect(px - 2, y - 2, 4, 3);

      // Animated rising heat pixels or falling snowflakes!
      if (mode === 'heat') {
        const rise = Math.floor(t * 8) % 6;
        ctx.fillStyle = '#fb923c';
        ctx.fillRect(px - 2, y - 6 - rise, 1, 2);
        ctx.fillRect(px + 2, y - 8 - ((rise + 3) % 6), 1, 2);
      } else if (mode === 'cool') {
        const fall = Math.floor(t * 8) % 6;
        ctx.fillStyle = '#7dd3fc';
        ctx.fillRect(px - 3, y + 4 + fall, 1, 1);
        ctx.fillRect(px + 2, y + 5 + ((fall + 3) % 6), 1, 1);
      }
    } else if (type === 'camera') {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(px - 5, y - 4, 10, 7);
      ctx.fillStyle = '#a78bfa';
      ctx.fillRect(px - 4, y - 3, 7, 5);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(px + 3, y - 2, 2, 3);
      // Blinking REC LED
      if (Math.floor(t * 2.5) % 2 === 0) {
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(px - 3, y - 2, 1, 1);
      }
    } else if (type === 'sensor') {
      const col = isActive ? '#38bdf8' : '#60a5fa';
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(px - 4, y - 4, 8, 8);
      ctx.fillStyle = col;
      ctx.fillRect(px - 3, y - 3, 6, 6);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(px - 1, y - 1, 2, 2);
      // Compact value chip for temperature / humidity sensors
      const val = parseFloat(st?.state);
      if (Number.isFinite(val)) {
        const unit = st?.attributes?.unit_of_measurement || '';
        const chip = `${Math.round(val)}${unit.slice(0, 2)}`;
        ctx.font = 'bold 6px monospace';
        ctx.textAlign = 'center';
        const w = ctx.measureText(chip).width + 4;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
        ctx.fillRect(Math.round(px - w / 2), y - 13, Math.round(w), 7);
        ctx.fillStyle = '#93c5fd';
        ctx.fillText(chip, px, y - 7);
      } else if (isActive) {
        // Motion alert pixel "!"
        ctx.fillStyle = '#facc15';
        ctx.fillRect(px, y - 10, 1, 3);
        ctx.fillRect(px, y - 6, 1, 1);
      }
    } else if (type === 'cover') {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(px - 5, y - 5, 10, 9);
      ctx.fillStyle = isActive ? '#fb923c' : '#64748b';
      ctx.fillRect(px - 4, y - 4, 8, 2);
      ctx.fillRect(px - 4, y - 1, 8, 2);
      ctx.fillRect(px - 4, y + 2, 8, 1);
    } else {
      // Switch / other
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(px - 4, y - 4, 8, 8);
      ctx.fillStyle = isActive ? '#34d399' : '#64748b';
      ctx.fillRect(px - 3, y - 3, 6, 6);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(px - 1, y - 2, 2, 4);
    }
  }

  // ── Pointer & Wheel interactions ────────────────────────────────────────

  _clientToInternal(clientX, clientY) {
    const rect = this._canvas.getBoundingClientRect();
    return {
      px: ((clientX - rect.left) / rect.width) * this._canvas.width,
      py: ((clientY - rect.top) / rect.height) * this._canvas.height,
      localX: clientX - rect.left,
      localY: clientY - rect.top,
    };
  }

  _hitTestEntity(px, py) {
    for (let i = this._hitTargets.length - 1; i >= 0; i--) {
      const h = this._hitTargets[i];
      if (Math.hypot(px - h.x, py - h.y) <= h.r) return h;
    }
    return null;
  }

  _onPointerDown(e) {
    if (e.button !== 0) return;
    this._isDragging = true;
    this._didDrag = false;
    this._dragStart = { x: e.clientX, y: e.clientY };
    this._panStart = { x: this._panX, y: this._panY };
    this._canvas?.classList.add('dragging');
    window.addEventListener('pointermove', this._boundPointerMove);
    window.addEventListener('pointerup', this._boundPointerUp);
  }

  _onPointerMove(e) {
    if (this._isDragging) {
      const dx = e.clientX - this._dragStart.x;
      const dy = e.clientY - this._dragStart.y;
      if (Math.hypot(dx, dy) > 4) this._didDrag = true;
      this._panX = this._panStart.x + dx;
      this._panY = this._panStart.y + dy;
      return;
    }
    if (!this._canvas) return;
    const { px, py, localX, localY } = this._clientToInternal(e.clientX, e.clientY);
    const hit = this._hitTestEntity(px, py);
    this._hoverTarget = hit;
    this._canvas.classList.toggle('pointer', Boolean(hit));
    if (hit) {
      const label = hit.entity.name_override || hit.stateObj?.attributes?.friendly_name || hit.entity.entity_id;
      const state = hit.stateObj
        ? (typeof this.hass?.formatEntityState === 'function'
          ? this.hass.formatEntityState(hit.stateObj)
          : `${hit.stateObj.state}${hit.stateObj.attributes?.unit_of_measurement ? ' ' + hit.stateObj.attributes.unit_of_measurement : ''}`)
        : t('common.na');
      this._tooltip = { x: localX, y: localY, label, state };
    } else if (this._tooltip) {
      this._tooltip = null;
    }
  }

  _onPointerUp() {
    this._isDragging = false;
    this._canvas?.classList.remove('dragging');
    window.removeEventListener('pointermove', this._boundPointerMove);
    window.removeEventListener('pointerup', this._boundPointerUp);
  }

  _onClick(e) {
    if (this._didDrag || !this._canvas) return;
    const { px, py } = this._clientToInternal(e.clientX, e.clientY);
    const hit = this._hitTestEntity(px, py);
    if (hit) {
      this.dispatchEvent(new CustomEvent('floorplan-select', {
        detail: { type: 'entity', id: hit.entity.entity_id },
        bubbles: true,
        composed: true,
      }));
      this.dispatchEvent(new CustomEvent('entity-interact', {
        detail: { entity: hit.entity, action: 'tap' },
        bubbles: true,
        composed: true,
      }));
      return;
    }

    // Room click via inverse isometric floor projection
    const proj = this._getProjection();
    const { wx, wz } = this._unprojectFloor(px, py, proj);
    const room = (this.config?.rooms || []).find((r) => r.points?.length >= 3 && _pointInPolygon(wx, wz, r.points)) || null;
    const nextRoom = room && room.id !== this.selectedRoomId ? room : null;
    this.dispatchEvent(new CustomEvent('room-select', {
      detail: { room: nextRoom },
      bubbles: true,
      composed: true,
    }));
    if (nextRoom) {
      this.dispatchEvent(new CustomEvent('floorplan-select', {
        detail: { type: 'room', id: nextRoom.id },
        bubbles: true,
        composed: true,
      }));
    }
  }

  _onContextMenu(e) {
    e.preventDefault();
    if (!this._canvas) return;
    const { px, py } = this._clientToInternal(e.clientX, e.clientY);
    const hit = this._hitTestEntity(px, py);
    if (hit) {
      this.dispatchEvent(new CustomEvent('entity-interact', {
        detail: { entity: hit.entity, action: 'more-info' },
        bubbles: true,
        composed: true,
      }));
    }
  }

  _onWheel(e) {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
    this._zoom = Math.max(0.45, Math.min(3.5, this._zoom * factor));
  }

  _rotate(delta) {
    this._rotStep = (this._rotStep + delta + 4) & 3;
  }

  _resetView() {
    this._zoom = 1;
    this._panX = 0;
    this._panY = 0;
  }

  render() {
    const dirs = ['N', 'E', 'S', 'W'];
    return html`
      <canvas
        @pointerdown="${this._onPointerDown}"
        @pointermove="${(e) => { if (!this._isDragging) this._onPointerMove(e); }}"
        @pointerleave="${() => { this._tooltip = null; this._hoverTarget = null; }}"
        @click="${this._onClick}"
        @contextmenu="${this._onContextMenu}"
        @wheel="${this._onWheel}"
        @dblclick="${this._resetView}"
      ></canvas>

      <div class="px-badge">8-BIT ISO · ${dirs[this._rotStep]}</div>

      <div class="pixel-hud">
        <button class="px-btn" @click="${() => this._rotate(-1)}" title="${t('card.pixel.rotateLeft')}">↺</button>
        <button class="px-btn" @click="${() => this._rotate(1)}" title="${t('card.pixel.rotateRight')}">↻</button>
        <button class="px-btn" @click="${() => { this._zoom = Math.min(3.5, this._zoom * 1.2); }}" title="${t('editor.status.zoomIn')}">+</button>
        <button class="px-btn" @click="${() => { this._zoom = Math.max(0.45, this._zoom / 1.2); }}" title="${t('editor.status.zoomOut')}">−</button>
        <button class="px-btn" @click="${this._resetView}" title="${t('editor.status.fit')}">⌖</button>
        <button class="px-btn ${this._showPet ? 'active' : ''}" @click="${() => { this._showPet = !this._showPet; }}" title="${t('card.pixel.togglePet')}">🐾</button>
      </div>

      ${this._tooltip ? html`
        <div class="px-tooltip" style="left:${this._tooltip.x}px; top:${this._tooltip.y}px;">
          <div>${this._tooltip.label}</div>
          <div class="px-tooltip-state">${this._tooltip.state}</div>
        </div>
      ` : ''}
    `;
  }
}

if (!customElements.get('floorplan-view-pixel')) {
  customElements.define('floorplan-view-pixel', FloorplanViewPixel);
}
