import { LitElement, html, css } from 'lit';
import { DIMENSIONS, AESTHETIC_TYPES } from '../constants.js';
import { t } from '../i18n/index.js';
import { passesDeviceFilter, isHeatmapRelevant } from '../utils/filterUtils.js';
import { getHeatmapColor } from '../utils/luts.js';
import { getCameraDirection } from '../utils/cameraDirection.js';
import { resolveWindowConfig } from '../utils/configResolver.js';
import {
  resolveEntityWorldPosition,
  findExteriorSensorValue,
  getOpeningState,
  isEntityActive,
  resolveCameraFOV,
} from '../utils/floorplanLogic.js';

const AESTHETIC_COLOR_MAP = new Map(AESTHETIC_TYPES.map((a) => [a.id, a.color]));

// ── Hand-crafted Pixel-Art Sprite Matrices ──────────────────────────────────
// Each character maps to a palette color ('.' = transparent).

const SPRITE_BULB_ON = [
  '....oooo....',
  '..ooYYYYoo..',
  '.oYYWWWWYYo.',
  '.oYWWYYYYYo.',
  '.oYYYYYYYYo.',
  '..oYYYYYYo..',
  '...oYYYYo...',
  '...oGGGGoo..',
  '...oDDDDoo..',
  '....oooo....',
];

const SPRITE_BULB_OFF = [
  '....oooo....',
  '..ooSSSSoo..',
  '.oSSLLLLSSo.',
  '.oSSSSSSSSo.',
  '.oSSSSSSSSo.',
  '..oSSSSSSo..',
  '...oSSSSo...',
  '...oDDDDoo..',
  '...oDDDDoo..',
  '....oooo....',
];

const SPRITE_CAMERA = [
  '..oooooooo..',
  '.oPPPPPPPoo.',
  '.oPRPPPPPCCo',
  '.oPPPPPPPCCo',
  '.oPPPPPPPCCo',
  '.oDDDDDDDoo.',
  '..oooooooo..',
  '....oDDo....',
];

const SPRITE_CLIMATE = [
  '.oooooooooo.',
  'oWWWWWWWWWWo',
  'oWCCCCCCCCWo',
  'oWCWWWWWWCWo',
  'oWCWCCCCWCWo',
  'oWCWWWWWWCWo',
  'oWCCCCCCCCWo',
  'oWWWWWWWWWWo',
  '.oooooooooo.',
];

const SPRITE_SENSOR = [
  '...oooooo...',
  '.ooBBBBBBoo.',
  'oBBWWWWWWBBo',
  'oBWWBBBBWWBo',
  'oBWBWWWWBWBo',
  'oBWWBBBBWWBo',
  'oBBWWWWWWBBo',
  '.ooBBBBBBoo.',
  '...oooooo...',
];

const SPRITE_COVER = [
  'oooooooooooo',
  'oCCCCCCCCCCo',
  'oooooooooooo',
  'oWWWWWWWWWWo',
  'oDDDDDDDDDDo',
  'oWWWWWWWWWWo',
  'oDDDDDDDDDDo',
  'oooooooooooo',
];

const SPRITE_SWITCH = [
  '..oooooooo..',
  '.oWWWWWWWWo.',
  '.oWCCCCCCWo.',
  '.oWCWWWWCWo.',
  '.oWCWWWWCWo.',
  '.oWCCCCCCWo.',
  '.oWWWWWWWWo.',
  '..oooooooo..',
];

const SPRITE_TV = [
  '.oooooooooooo.',
  'oDDDDDDDDDDDDo',
  'oDCCCCCCCCCCDo',
  'oDCWWCCCCWWCDo',
  'oDCCCCCCCCCCDo',
  'oDMMCCCCCCMMDo',
  'oDDDDDDDDDDDDo',
  '.oooooooooooo.',
  '.....oDDo.....',
  '...ooDDDDoo...',
];

const SPRITE_SPEAKER = [
  '..oooooooo..',
  '.oDDDDDDDDo.',
  '.oDDCCCCDDo.',
  '.oDDDDDDDDo.',
  '.oDooooooDo.',
  '.oDoCCCCoDo.',
  '.oDoCWWCoDo.',
  '.oDoCCCCoDo.',
  '.oDooooooDo.',
  '..oooooooo..',
];

const SPRITE_MEDIA = [
  '.oooooooooo.',
  'oDDDDDDDDDDo',
  'oDDCCDDDDDDo',
  'oDDCCCDDDDDo',
  'oDDCCCCDDDDo',
  'oDDCCCDDDDDo',
  'oDDCCDDDDDDo',
  'oDDDDDDDDDDo',
  '.oooooooooo.',
];

const SPRITE_FAN_A = [
  '....oooo....',
  '...oCCCCo...',
  '...oCCCCo...',
  '.oo..oo..oo.',
  'oCCooWWooCCo',
  '.oo..oo..oo.',
  '...oCCCCo...',
  '...oCCCCo...',
  '....oooo....',
];

const SPRITE_FAN_B = [
  '.oo......oo.',
  'oCCo....oCCo',
  '.oCCo..oCCo.',
  '..ooWWWWoo..',
  '...oWWWWo...',
  '..ooWWWWoo..',
  '.oCCo..oCCo.',
  'oCCo....oCCo',
  '.oo......oo.',
];

const SPRITE_LOCK = [
  '...oooooo...',
  '..oSSSSSSo..',
  '..oSo..oSo..',
  '.oooooooooo.',
  'oCCCCCCCCCCo',
  'oCCCCooCCCCo',
  'oCCCCooCCCCo',
  'oCCCCCCCCCCo',
  '.oooooooooo.',
];

const SPRITE_VACUUM = [
  '...oooooo...',
  '.ooDDDDDDoo.',
  'oDDCCCCCCDD.',
  'oDCWWDDDDCDo',
  'oDDDDDDDDDDo',
  'oDDWWWWWWDD.',
  '.ooDDDDDDoo.',
  '...oooooo...',
];

const SPRITE_PLANT = [
  '....oooo....',
  '..ooGGGGoo..',
  '.oGGLLLLGGo.',
  'oGGLLGGLLGGo',
  'oGGGGGGGGGG.',
  '.oDDDDDDDD..',
  '..oTTTTTTo..',
  '..oTBBBBTo..',
  '...oTTTTo...',
  '...oooooo...',
];

const SPRITE_CAT_RIGHT = [
  '.......o..o.',
  '......oOoooO',
  'o.....oOOOOo',
  'oO...oOOEOOo',
  '.oO.ooOOOOOo',
  '..oOOOOOOOOo',
  '..oOODDOOOo.',
  '..oOOOOOOo..',
  '..oOo..oOo..',
];

const SPRITE_CAT_BLINK = [
  '.......o..o.',
  '......oOoooO',
  'o.....oOOOOo',
  'oO...oOOOOOo',
  '.oO.ooOOOOOo',
  '..oOOOOOOOOo',
  '..oOODDOOOo.',
  '..oOOOOOOo..',
  '..oOo..oOo..',
];

const SPRITE_ALARM = [
  '....oooo....',
  '..ooCCCCoo..',
  '.oCCWWWWCCo.',
  '.oCCWCCWCCo.',
  '.oCCWCCWCCo.',
  '..oCCCCCCo..',
  '...oCCCCo...',
  '....oCCo....',
  '.....oo.....',
];

const SPRITE_MOTION = [
  '.....oo.....',
  '....oWWo....',
  '....oooo....',
  '..ooCCCCoo..',
  '.oC.oCCo.Co.',
  '....oCCo....',
  '...oC..Co...',
  '..oC....Co..',
];

const SPRITE_DOOR_SENSOR = [
  '.ooooo......',
  '.oCCCo.oooo.',
  '.oCWCo.oWWo.',
  '.oCCCo.oWWo.',
  '.oCCCo.oWWo.',
  '.oCCCo.oooo.',
  '.ooooo......',
];

const SPRITE_WIFI = [
  '..oooooooo..',
  '.oCCooooCCo.',
  'oC..oooo..Co',
  '...oCCCCo...',
  '..oC.oo.Co..',
  '.....oo.....',
  '....oWWo....',
  '.....oo.....',
];

const SPRITE_PC = [
  '.ooooooo.ooo',
  'oCCCCCCCoWD.',
  'oCWCCCCCoWD.',
  'oCCCCCCCoDD.',
  '.ooooooo.DD.',
  '...oDo...DD.',
  '..ooooo..ooo',
];

const SPRITE_TABLET = [
  '..oooooooo..',
  '.oDDDDDDDDo.',
  '.oDCCCCCCDo.',
  '.oDCWCCCCDo.',
  '.oDCCCCCCDo.',
  '.oDCCCCCCDo.',
  '.oDDDWWDDDo.',
  '..oooooooo..',
];

const SPRITE_PROJECTOR = [
  '....oooo....',
  '.....oo.....',
  '.oooooooooo.',
  'oDDDDCCWWCDo',
  'oDWWDCWWCCDo',
  'oDDDDCCCCCCo',
  '.oooooooooo.',
];

const SPRITE_GARAGE = [
  '.....oo.....',
  '...ooCCoo...',
  '.ooCCCCCCoo.',
  'oCCooooooCCo',
  'oCoWWWWWWoCo',
  'oCoDDDDDDoCo',
  'oCoWWWWWWoCo',
  'ooo......ooo',
];

const SPRITE_GATE = [
  'oo........oo',
  'oCo.oooo.oCo',
  'oCoCCCCCCoCo',
  'oCoCooooCoCo',
  'oCoCCCCCCoCo',
  'oCo.oooo.oCo',
  'oo........oo',
];

const SPRITE_PLUG = [
  '..oooooooo..',
  '.oWWWWWWWWo.',
  '.oWWoWWoWWo.',
  '.oWWoWWoWWo.',
  '.oWWWWWWWWo.',
  '.oWWWCCWWWo.',
  '.oWWWWWWWWo.',
  '..oooooooo..',
];

const SPRITE_SPOT = [
  '.oooooooooo.',
  'oDDDDDDDDDDo',
  '.oDYYYYYYDo.',
  '..ooWWWWoo..',
  '..Y..YY..Y..',
  '.Y...YY...Y.',
];

const SPRITE_LAMP = [
  '...oooooo...',
  '..oYYYYYYo..',
  '.oYYWWWWYYo.',
  '.oooooooooo.',
  '.....oo.....',
  '.....oo.....',
  '.....oo.....',
  '...oooooo...',
];

// ── Color & Geometry helpers ────────────────────────────────────────────────

function _parseColor(hex) {
  if (!hex || typeof hex !== 'string') return { rgb: [148, 163, 184], alpha: 1 };
  const m = hex.match(/^#?([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (m) {
    let h = m[1];
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    return {
      rgb: [
        parseInt(h.slice(0, 2), 16),
        parseInt(h.slice(2, 4), 16),
        parseInt(h.slice(4, 6), 16),
      ],
      alpha: 1,
    };
  }
  const rgba = hex.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([0-9.]+))?\s*\)/i);
  if (rgba) {
    return {
      rgb: [+rgba[1], +rgba[2], +rgba[3]],
      alpha: rgba[4] !== undefined ? parseFloat(rgba[4]) : 1,
    };
  }
  return { rgb: [148, 163, 184], alpha: 1 };
}

function _hexToRgb(hex) {
  return _parseColor(hex).rgb;
}

function _shade(hex, factor, alpha = 1) {
  const parsed = Array.isArray(hex) ? { rgb: hex, alpha: 1 } : _parseColor(hex);
  const [r, g, b] = parsed.rgb;
  const a = alpha * parsed.alpha;
  const clamp = (v) => Math.max(0, Math.min(255, Math.round(v)));
  const cr = clamp(r * factor);
  const cg = clamp(g * factor);
  const cb = clamp(b * factor);
  return a < 1 ? `rgba(${cr},${cg},${cb},${a})` : `rgb(${cr},${cg},${cb})`;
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
 * Crisp HD Isometric Pixel-Art View for HA Floorplan Card.
 *
 * Renders at native crisp resolution (zero blurry browser upscaling!) using
 * true stepped pixel-art blocks (PX=2), hand-crafted pixel sprite bitmaps,
 * cutaway isometric walls, animated lights/climate particles, day/night sky,
 * crystal-clear monospace labels, 90° camera rotation, and a cozy pixel cat!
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
    focusTarget: { type: Object },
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
      background: rgba(15, 23, 42, 0.92);
      border: 2px solid #475569;
      box-shadow: 0 3px 0 #020617, inset 0 1px 0 rgba(255, 255, 255, 0.14);
      font-family: 'Consolas', 'Courier New', ui-monospace, monospace;
    }
    .px-btn {
      background: #1e293b;
      border: 2px solid #64748b;
      color: #e2e8f0;
      padding: 4px 8px;
      font-size: 12px;
      font-weight: 700;
      font-family: inherit;
      cursor: pointer;
      line-height: 1;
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
      bottom: 50px;
      left: 12px;
      z-index: 6;
      padding: 4px 10px;
      background: rgba(15, 23, 42, 0.9);
      border: 2px solid #475569;
      color: #fcd34d;
      font-family: 'Consolas', 'Courier New', ui-monospace, monospace;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.8px;
      text-transform: uppercase;
      pointer-events: none;
      box-shadow: 0 2px 0 #020617;
    }
    .px-tooltip {
      position: absolute;
      z-index: 12;
      pointer-events: none;
      transform: translate(-50%, calc(-100% - 14px));
      background: #0f172a;
      color: #f8fafc;
      border: 2px solid #60a5fa;
      box-shadow: 0 4px 0 #020617;
      padding: 6px 10px;
      font-family: 'Consolas', 'Courier New', ui-monospace, monospace;
      font-size: 12px;
      line-height: 1.35;
      white-space: nowrap;
    }
    .px-tooltip-state {
      color: #fcd34d;
      font-size: 11px;
      font-weight: 700;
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
    this._targetZoom = null;
    this._targetPanX = null;
    this._targetPanY = null;
    this._px = 2; // 2x2 CSS pixel blocks for razor-sharp retro pixel art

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
    this._cssW = 800;
    this._cssH = 600;
    this._dpr = 1;

    this._stars = Array.from({ length: 56 }, (_, i) => ({
      x: ((i * 73 + 19) % 100) / 100,
      y: ((i * 41 + 7) % 58) / 100,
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
    if (changed.has('focusTarget')) {
      const ft = this.focusTarget;
      if (ft && typeof ft.x === 'number' && typeof ft.z === 'number') {
        if (!this._bounds) this._bounds = this._computeBounds();
        const pw = this._cssW || 800;
        const ph = this._cssH || 500;
        const fitScale = Math.min(pw / (this._bounds.span * 1.15), ph / (this._bounds.span * 0.72));
        const z = 1.95;
        const scale = fitScale * z;
        const { rx, rz } = _rotateRel(ft.x - this._bounds.cx, ft.z - this._bounds.cz, this._rotStep);
        this._targetZoom = z;
        this._targetPanX = -(rx - rz) * 0.5 * scale;
        this._targetPanY = -(rx + rz) * 0.25 * scale;
      } else {
        this._targetZoom = 1;
        this._targetPanX = 0;
        this._targetPanY = 0;
      }
    }
  }

  _startLoop() {
    if (this._rafId) return;
    this._lastTick = performance.now();
    this._rafId = requestAnimationFrame(this._boundTick);
  }

  _resizeCanvas() {
    if (!this._canvas) return;
    const w = Math.max(240, Math.floor(this.clientWidth || 800));
    const h = Math.max(180, Math.floor(this.clientHeight || 500));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this._cssW = w;
    this._cssH = h;
    this._dpr = dpr;
    const bw = Math.round(w * dpr);
    const bh = Math.round(h * dpr);
    if (this._canvas.width !== bw || this._canvas.height !== bh) {
      this._canvas.width = bw;
      this._canvas.height = bh;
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
    const pw = this._cssW || 800;
    const ph = this._cssH || 500;
    const fitScale = Math.min(pw / (this._bounds.span * 1.15), ph / (this._bounds.span * 0.72));
    const scale = fitScale * this._zoom;
    const originX = Math.round(pw * 0.5 + this._panX);
    const originY = Math.round(ph * 0.55 + this._panY);
    return { scale, originX, originY, pw, ph };
  }

  _snapPx(v) {
    return Math.round(v / this._px) * this._px;
  }

  _project(wx, wz, wy = 0, proj) {
    const { rx, rz } = _rotateRel(wx - this._bounds.cx, wz - this._bounds.cz, this._rotStep);
    return {
      x: this._snapPx(proj.originX + (rx - rz) * 0.5 * proj.scale),
      y: this._snapPx(proj.originY + (rx + rz) * 0.25 * proj.scale - wy * 0.55 * proj.scale),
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
      const speed = 55;
      const step = Math.min(dist, speed * dt);
      pet.x += (dx / dist) * step;
      pet.z += (dz / dist) * step;
      const { rx } = _rotateRel(dx, dz, this._rotStep);
      if (Math.abs(rx) > 2) pet.facing = rx >= 0 ? 1 : -1;
    } else {
      pet.wait -= dt;
      if (pet.wait <= 0) {
        const targetRoom = rooms[Math.floor((Math.sin(this._animTime * 1.7) * 0.5 + 0.5) * rooms.length) % rooms.length];
        const pts = targetRoom?.points || [];
        if (pts.length >= 3) {
          const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length;
          const cz = pts.reduce((s, p) => s + p[1], 0) / pts.length;
          const jitterX = Math.cos(this._animTime * 3.1) * 35;
          const jitterZ = Math.sin(this._animTime * 2.3) * 35;
          pet.tx = _pointInPolygon(cx + jitterX, cz + jitterZ, pts) ? cx + jitterX : cx;
          pet.tz = _pointInPolygon(cx + jitterX, cz + jitterZ, pts) ? cz + jitterZ : cz;
          pet.roomId = targetRoom.id;
        }
        pet.wait = 2.5 + Math.abs(Math.sin(this._animTime)) * 3.0;
      }
    }
  }

  _tick(now) {
    this._rafId = requestAnimationFrame(this._boundTick);
    const elapsed = now - this._lastTick;
    if (!this._isDragging && elapsed < 50) return;
    const dt = Math.min(0.1, elapsed / 1000);
    this._lastTick = now;
    this._animTime += dt;

    // Smooth camera lerp for Standby focusTarget auto-zoom
    if (!this._isDragging && this._targetZoom !== null) {
      const f = 1 - Math.exp(-6 * dt);
      this._zoom += (this._targetZoom - this._zoom) * f;
      this._panX += (this._targetPanX - this._panX) * f;
      this._panY += (this._targetPanY - this._panY) * f;
      if (
        Math.abs(this._targetZoom - this._zoom) < 0.01 &&
        Math.abs(this._targetPanX - this._panX) < 1 &&
        Math.abs(this._targetPanY - this._panY) < 1
      ) {
        this._zoom = this._targetZoom;
        this._panX = this._targetPanX;
        this._panY = this._targetPanY;
        this._targetZoom = null;
      }
    }

    if (!this._ctx || !this.config) return;
    this._renderPixelScene(dt);
  }

  // ── Razor-sharp Pixel-Art Primitives ────────────────────────────────────

  /**
   * Stepped Bresenham pixel line (draws crisp PX×PX blocks — zero fuzzy anti-aliasing!).
   */
  _pixelLine(ctx, x0, y0, x1, y1, color, step = this._px) {
    let ax = Math.round(x0 / step);
    let ay = Math.round(y0 / step);
    const bx = Math.round(x1 / step);
    const by = Math.round(y1 / step);
    const dx = Math.abs(bx - ax);
    const dy = Math.abs(by - ay);
    const sx = ax < bx ? 1 : -1;
    const sy = ay < by ? 1 : -1;
    let err = dx - dy;

    ctx.fillStyle = color;
    let guard = 0;
    while (guard++ < 2000) {
      ctx.fillRect(ax * step, ay * step, step, step);
      if (ax === bx && ay === by) break;
      const e2 = err * 2;
      if (e2 > -dy) { err -= dy; ax += sx; }
      if (e2 < dx) { err += dx; ay += sy; }
    }
  }

  /**
   * Render a crisp hand-crafted pixel-art sprite bitmap centered at (cx, cy).
   */
  _drawSprite(ctx, matrix, palette, cx, cy, px = this._px, flipX = false) {
    const h = matrix.length;
    const w = matrix[0].length;
    const ox = this._snapPx(cx - (w * px) / 2);
    const oy = this._snapPx(cy - (h * px) / 2);
    for (let r = 0; r < h; r++) {
      const row = matrix[r];
      for (let c = 0; c < w; c++) {
        const ch = row[flipX ? w - 1 - c : c];
        if (ch === '.' || ch === ' ') continue;
        const col = palette[ch];
        if (!col) continue;
        ctx.fillStyle = col;
        ctx.fillRect(ox + c * px, oy + r * px, px, px);
      }
    }
  }

  /**
   * Fill an isometric polygon and optionally outline it with crisp stepped pixel edges.
   */
  _fillIsoPoly(ctx, pts, fill, outline = null) {
    if (pts.length < 3) return;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (outline) {
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i];
        const b = pts[(i + 1) % pts.length];
        this._pixelLine(ctx, a.x, a.y, b.x, b.y, outline, this._px);
      }
    }
  }

  /**
   * Draw a crisp shaded isometric voxel/box resting on y0 with height h.
   */
  /**
   * Iso box rotated by `rot` (deg, clockwise like the 2D SVG). `oz`/`ox` offset the box centre in the
   * item's local frame (rotated with it); local -z is the back side, as in the 2D/editor/3D models.
   */
  _drawIsoBox(ctx, proj, wx, wz, w, d, y0, h, color, { outline = '#0f172a', rot = 0, ox = 0, oz = 0 } = {}) {
    const rad = (rot * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const hw = w / 2;
    const hd = d / 2;
    const corners = [
      [ox - hw, oz - hd],
      [ox + hw, oz - hd],
      [ox + hw, oz + hd],
      [ox - hw, oz + hd],
    ].map(([lx, lz]) => ({
      x: wx + lx * cos - lz * sin,
      z: wz + lx * sin + lz * cos,
    }));

    const bot = corners.map((c) => this._project(c.x, c.z, y0, proj));
    const top = corners.map((c) => this._project(c.x, c.z, y0 + h, proj));

    const faces = [];
    for (let i = 0; i < 4; i++) {
      const ni = (i + 1) % 4;
      const depth = (bot[i].depth + bot[ni].depth) * 0.5;
      faces.push({ i, ni, depth });
    }
    faces.sort((a, b) => a.depth - b.depth);
    const visibleFaces = faces.slice(2);
    visibleFaces.forEach((f, idx) => {
      const shadeFactor = idx === 0 ? 0.72 : 0.85;
      this._fillIsoPoly(
        ctx,
        [bot[f.i], bot[f.ni], top[f.ni], top[f.i]],
        _shade(color, shadeFactor),
        outline
      );
    });
    this._fillIsoPoly(ctx, top, _shade(color, 1.08), outline);
    return { top, bot };
  }

  _drawIsoCylinder(ctx, proj, wx, wz, rx, rz, y0, h, color, { outline = '#0f172a', segments = 10 } = {}) {
    const ring = [];
    for (let i = 0; i < segments; i++) {
      const a = (i / segments) * Math.PI * 2;
      ring.push({ x: wx + Math.cos(a) * rx, z: wz + Math.sin(a) * rz });
    }
    const bot = ring.map((c) => this._project(c.x, c.z, y0, proj));
    const top = ring.map((c) => this._project(c.x, c.z, y0 + h, proj));
    if (h > 1) {
      const faces = [];
      for (let i = 0; i < segments; i++) {
        const ni = (i + 1) % segments;
        faces.push({ i, ni, depth: (bot[i].depth + bot[ni].depth) * 0.5 });
      }
      faces.sort((a, b) => a.depth - b.depth);
      const half = Math.floor(segments / 2);
      for (let k = half; k < segments; k++) {
        const f = faces[k];
        const shadeFactor = 0.7 + ((k - half) / Math.max(1, segments - half)) * 0.2;
        this._fillIsoPoly(ctx, [bot[f.i], bot[f.ni], top[f.ni], top[f.i]], _shade(color, shadeFactor), null);
      }
    }
    this._fillIsoPoly(ctx, top, _shade(color, 1.08), outline);
  }

  /**
   * Draw a crisp retro pill tag with native-resolution sharp monospace text.
   */
  _drawPixelLabel(ctx, x, y, text, {
    bg = 'rgba(15, 23, 42, 0.88)',
    border = '#475569',
    color = '#f8fafc',
    fontSize = 11,
  } = {}) {
    ctx.font = `700 ${fontSize}px Consolas, "Courier New", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const tw = Math.ceil(ctx.measureText(text).width);
    const padX = 6;
    const w = tw + padX * 2;
    const h = fontSize + 6;
    const rx = Math.round(x - w / 2);
    const ry = Math.round(y - h / 2);

    // Drop shadow
    ctx.fillStyle = 'rgba(2, 6, 23, 0.75)';
    ctx.fillRect(rx + 2, ry + 2, w, h);
    // Border (pixel 2px frame)
    ctx.fillStyle = border;
    ctx.fillRect(rx - 1, ry - 1, w + 2, h + 2);
    // Background fill
    ctx.fillStyle = bg;
    ctx.fillRect(rx, ry, w, h);
    // Crisp text
    ctx.fillStyle = color;
    ctx.fillText(text, Math.round(x), Math.round(y) + 0.5);
  }

  _drawSky(ctx, pw, ph, sunEl) {
    const isNight = sunEl < -4;
    const isSunset = sunEl >= -4 && sunEl <= 12;
    const px = this._px;

    // Banded retro sky (horizontal pixel bands instead of smooth muddy gradients)
    const bands = isNight
      ? ['#070b1a', '#0c1229', '#121b38', '#182447', '#1f2d54']
      : isSunset
        ? ['#24143d', '#4c1d57', '#7c2d5c', '#a94847', '#352242']
        : ['#162b4d', '#1e3a5f', '#264b78', '#223f66', '#182b47'];

    const bandH = Math.ceil(ph / bands.length);
    bands.forEach((col, i) => {
      ctx.fillStyle = col;
      ctx.fillRect(0, i * bandH, pw, bandH + 1);
    });

    if (isNight) {
      const t = this._animTime;
      for (const s of this._stars) {
        const twinkle = Math.sin(t * 2.2 + s.phase);
        if (twinkle < -0.45) continue;
        const sx = this._snapPx(s.x * pw);
        const sy = this._snapPx(s.y * ph);
        ctx.fillStyle = twinkle > 0.4 ? '#fef08a' : '#cbd5e1';
        ctx.fillRect(sx, sy, px, px);
        if (s.big && twinkle > 0.55) {
          ctx.fillStyle = 'rgba(254, 240, 138, 0.45)';
          ctx.fillRect(sx - px, sy, px * 3, px);
          ctx.fillRect(sx, sy - px, px, px * 3);
        }
      }

      // Crisp pixel crescent moon
      const mx = this._snapPx(pw - 56);
      const my = this._snapPx(36);
      const moon = [
        '...oooo...',
        '..oYYYYo..',
        '.oYYYYoo..',
        '.oYYYoo...',
        '.oYYYoo...',
        '.oYYYYoo..',
        '..oYYYYo..',
        '...oooo...',
      ];
      this._drawSprite(ctx, moon, { o: '#090d1f', Y: '#fef08a' }, mx, my, px * 1.5);
    } else if (!isSunset) {
      // Drifting chunky pixel clouds
      ctx.fillStyle = 'rgba(226, 232, 240, 0.14)';
      for (let i = 0; i < 4; i++) {
        const cx = this._snapPx(((i * 220 + this._animTime * (7 + i * 2)) % (pw + 120)) - 60);
        const cy = this._snapPx(26 + (i % 3) * 34);
        ctx.fillRect(cx, cy, px * 22, px * 5);
        ctx.fillRect(cx + px * 4, cy - px * 3, px * 14, px * 3);
        ctx.fillRect(cx + px * 8, cy - px * 5, px * 7, px * 2);
      }
    }

    // Subtle pixel blueprint dots
    ctx.fillStyle = 'rgba(255,255,255,0.035)';
    for (let y = 16; y < ph; y += 32) {
      for (let x = 16; x < pw; x += 32) {
        ctx.fillRect(x, y, px, px);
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

    ctx.save();
    ctx.setTransform(this._dpr, 0, 0, this._dpr, 0, 0);
    ctx.imageSmoothingEnabled = false;

    this._updatePet(dt, rooms);
    this._drawSky(ctx, pw, ph, sunEl);

    if (!rooms.length) {
      ctx.restore();
      return;
    }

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

    // ── Pass 1: Diorama slab & room floors ─────────────────────────────────
    const sortedRooms = rooms
      .filter((r) => r.points?.length >= 3)
      .map((r) => {
        const rb = roomBounds.get(r.id);
        const cProj = this._project(rb.cx, rb.cz, 0, proj);
        return { room: r, rb, depth: cProj.depth };
      })
      .sort((a, b) => a.depth - b.depth);

    const SLAB_H = 26;
    const WALL_BACK_H = 118;
    const WALL_INT_H = 54;
    const WALL_FRONT_H = 20;

    for (const { room, rb } of sortedRooms) {
      const pts = room.points;
      const isSelected = this.selectedRoomId === room.id;
      const isDimmed = Boolean(this.selectedRoomId && !isSelected);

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

      const ambientDim = isDimmed ? 0.52 : (isNight && !isHeatmap ? 0.65 : 1.0);
      const topPts = pts.map((p) => this._project(p[0], p[1], 0, proj));
      const botPts = pts.map((p) => this._project(p[0], p[1], -SLAB_H, proj));

      // Floating diorama slab sides
      for (let i = 0; i < pts.length; i++) {
        const ni = (i + 1) % pts.length;
        const midX = (pts[i][0] + pts[ni][0]) * 0.5;
        const midZ = (pts[i][1] + pts[ni][1]) * 0.5;
        const midRot = _rotateRel(midX - rb.cx, midZ - rb.cz, this._rotStep);
        if (midRot.rx + midRot.rz > 0) {
          this._fillIsoPoly(
            ctx,
            [topPts[i], topPts[ni], botPts[ni], botPts[i]],
            _shade('#475569', midRot.rx > midRot.rz ? 0.72 : 0.56),
            '#0f172a'
          );
        }
      }

      // Main floor fill
      this._fillIsoPoly(ctx, topPts, _shade(floorColor, ambientDim), null);

      // Clean pixel tile checkerboard clipped to room floor
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(topPts[0].x, topPts[0].y);
      for (let i = 1; i < topPts.length; i++) ctx.lineTo(topPts[i].x, topPts[i].y);
      ctx.closePath();
      ctx.clip();

      const floorMat = !isHeatmap ? (room.floor_material || 'default') : 'default';
      const stepX = floorMat === 'wood' ? 90 : floorMat === 'ceramic' ? 45 : floorMat === 'stone' ? 65 : 60;
      const stepZ = floorMat === 'wood' ? 24 : floorMat === 'ceramic' ? 45 : floorMat === 'stone' ? 40 : 60;
      const tileDark = _shade(floorColor, ambientDim * (floorMat === 'carpet' ? 0.94 : floorMat === 'grass' ? 0.87 : 0.91));
      let rMinX = Infinity, rMaxX = -Infinity, rMinZ = Infinity, rMaxZ = -Infinity;
      for (const p of pts) {
        if (p[0] < rMinX) rMinX = p[0];
        if (p[0] > rMaxX) rMaxX = p[0];
        if (p[1] < rMinZ) rMinZ = p[1];
        if (p[1] > rMaxZ) rMaxZ = p[1];
      }
      const startX = Math.floor(rMinX / stepX) * stepX;
      const startZ = Math.floor(rMinZ / stepZ) * stepZ;
      ctx.fillStyle = tileDark;
      for (let tx = startX; tx < rMaxX; tx += stepX) {
        for (let tz = startZ; tz < rMaxZ; tz += stepZ) {
          const ix = Math.round(tx / stepX);
          const iz = Math.round(tz / stepZ);
          if (floorMat === 'grass' || floorMat === 'dirt') {
            if (((ix * 7 + iz * 13) & 3) !== 0) continue;
            const pm = this._project(tx + stepX * 0.5, tz + stepZ * 0.5, 0, proj);
            ctx.fillRect(pm.x - 2, pm.y - 1, floorMat === 'grass' ? 3 : 4, floorMat === 'grass' ? 5 : 3);
            continue;
          }
          if (((ix + iz) & 1) === 0) continue;
          const p0 = this._project(tx, tz, 0, proj);
          const p1 = this._project(tx + stepX, tz, 0, proj);
          const p2 = this._project(tx + stepX, tz + stepZ, 0, proj);
          const p3 = this._project(tx, tz + stepZ, 0, proj);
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

      // Floor perimeter crisp outline
      const borderCol = isSelected
        ? (Math.sin(this._animTime * 5) > 0 ? '#38bdf8' : '#e0f2fe')
        : _shade(floorColor, ambientDim * 0.62);
      for (let i = 0; i < topPts.length; i++) {
        this._pixelLine(ctx, topPts[i].x, topPts[i].y, topPts[(i + 1) % topPts.length].x, topPts[(i + 1) % topPts.length].y, borderCol, this._px);
      }
    }

    // ── Pass 2: Warm pixel light pools on floor ────────────────────────────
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
        const radius = Math.max(22, Math.round(75 * proj.scale));
        const pulse = 1 + Math.sin(this._animTime * 3 + pos.x) * 0.04;
        const rx = this._snapPx(radius * pulse);
        const ry = this._snapPx(rx * 0.5);
        ctx.save();
        ctx.fillStyle = _shade(lightRgb, 1, isNight ? 0.34 : 0.17);
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = _shade(lightRgb, 1.15, isNight ? 0.28 : 0.14);
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, Math.round(rx * 0.52), Math.round(ry * 0.52), 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // ── Pass 3: Deduplicate walls & classify back / interior / front cutaway ──
    const wallMap = new Map();
    for (const { room, rb } of sortedRooms) {
      const pts = room.points;
      const openWalls = new Set(room.open_walls || []);
      for (let i = 0; i < pts.length; i++) {
        if (openWalls.has(i)) continue;
        const a = pts[i];
        const b = pts[(i + 1) % pts.length];
        const ax = Math.round(a[0] / 5) * 5;
        const az = Math.round(a[1] / 5) * 5;
        const bx = Math.round(b[0] / 5) * 5;
        const bz = Math.round(b[1] / 5) * 5;
        const k1 = `${ax},${az}-${bx},${bz}`;
        const k2 = `${bx},${bz}-${ax},${az}`;
        const key = wallMap.has(k1) ? k1 : (wallMap.has(k2) ? k2 : k1);
        if (wallMap.has(key)) {
          wallMap.get(key).count++;
        } else {
          wallMap.set(key, { a, b, rb, count: 1 });
        }
      }
    }

    const drawables = [];
    const wallPalette = isNight ? '#64748b' : '#e2dfd7';
    const wallDepths = []; // { a, b, depth } — openings inherit their host wall's paint order

    for (const { a, b, rb, count } of wallMap.values()) {
      const midX = (a[0] + b[0]) * 0.5;
      const midZ = (a[1] + b[1]) * 0.5;
      const relMidHouse = _rotateRel(midX - this._bounds.cx, midZ - this._bounds.cz, this._rotStep);
      const relMidRoom = _rotateRel(midX - rb.cx, midZ - rb.cz, this._rotStep);

      let height;
      if (count > 1) {
        height = WALL_INT_H;
      } else if (relMidRoom.rx + relMidRoom.rz > 8 || relMidHouse.rx + relMidHouse.rz > this._bounds.span * 0.28) {
        height = WALL_FRONT_H;
      } else {
        height = WALL_BACK_H;
      }

      const pa = this._project(a[0], a[1], 0, proj);
      const pb = this._project(b[0], b[1], 0, proj);
      const depth = (pa.depth + pb.depth) * 0.5 - (height === WALL_BACK_H ? 10 : 0);
      wallDepths.push({ a, b, depth, height });

      const rdx = _rotateRel(b[0] - a[0], b[1] - a[1], this._rotStep);
      const shadeFactor = Math.abs(rdx.rx) > Math.abs(rdx.rz) ? 0.96 : 0.80;

      drawables.push({
        depth,
        draw: () => {
          const p0 = this._project(a[0], a[1], 0, proj);
          const p1 = this._project(b[0], b[1], 0, proj);
          const t0 = this._project(a[0], a[1], height, proj);
          const t1 = this._project(b[0], b[1], height, proj);
          this._fillIsoPoly(ctx, [p0, p1, t1, t0], _shade(wallPalette, shadeFactor), '#1e293b');
          // Baseboard stripe
          const bbH = Math.min(14, height * 0.35);
          const bb0 = this._project(a[0], a[1], bbH, proj);
          const bb1 = this._project(b[0], b[1], bbH, proj);
          this._fillIsoPoly(ctx, [p0, p1, bb1, bb0], _shade(wallPalette, shadeFactor * 0.78));
          // Crisp highlight cap along top edge
          this._pixelLine(ctx, t0.x, t0.y, t1.x, t1.y, _shade(wallPalette, 1.15), this._px);
        },
      });
    }

    // A wall is painted at its midpoint depth, so an opening near the far end of a back wall would
    // sort before it and be hidden. Paint openings right after the wall segment they sit on.
    const openingHost = (x, z, ownDepth) => {
      let best = null;
      let bestDist = Infinity;
      for (const w of wallDepths) {
        const dx = w.b[0] - w.a[0];
        const dz = w.b[1] - w.a[1];
        const len2 = dx * dx + dz * dz || 1;
        const t = Math.max(0, Math.min(1, ((x - w.a[0]) * dx + (z - w.a[1]) * dz) / len2));
        const d = Math.hypot(x - (w.a[0] + t * dx), z - (w.a[1] + t * dz));
        if (d < bestDist) {
          bestDist = d;
          best = w;
        }
      }
      if (best && bestDist < 30) {
        return { depth: Math.max(ownDepth, best.depth), height: best.height };
      }
      return { depth: ownDepth, height: WALL_BACK_H };
    };

    // 3b. Windows (crisp pixel sky glass, clamped to cutaway wall height, with open/closed/locked state!)
    (this.config.windows || []).forEach((win, winIdx) => {
      const resolvedWin = resolveWindowConfig(win);
      const w = resolvedWin.w;
      const wType = win.window_type || 'standard';
      const opening = getOpeningState(win, this.entities);
      const rad = ((win.rot || 0) * Math.PI) / 180;
      const dx = Math.cos(rad) * (w / 2);
      const dz = Math.sin(rad) * (w / 2);
      const pCenter = this._project(win.x, win.z, 0, proj);
      const host = openingHost(win.x, win.z, pCenter.depth);
      const isWinSelected = this.editorSelection?.type === 'window' && this.editorSelection?.index === winIdx;
      drawables.push({
        depth: host.depth + 2,
        draw: () => {
          const maxH = Math.max(12, host.height - 4);
          const yBot = wType === 'full-wall' || wType === 'french' ? 2 : Math.min(24, Math.round(maxH * 0.25));
          const yTop = Math.min(88, maxH);
          if (yTop <= yBot + 4) return;
          const p0 = this._project(win.x - dx, win.z - dz, yBot, proj);
          const p1 = this._project(win.x + dx, win.z + dz, yBot, proj);
          const t0 = this._project(win.x - dx, win.z - dz, yTop, proj);
          const t1 = this._project(win.x + dx, win.z + dz, yTop, proj);
          const frameCol = isWinSelected
            ? '#38bdf8'
            : opening.isOpen
              ? '#f59e0b'
              : opening.isLocked
                ? '#22c55e'
                : '#0f172a';
          const glassCol = opening.isOpen
            ? 'rgba(253, 224, 71, 0.35)'
            : (isNight ? '#1e3a5f' : '#7dd3fc');
          this._fillIsoPoly(ctx, [p0, p1, t1, t0], glassCol, frameCol);

          // Open sash visual in pixel mode
          if (opening.isOpen) {
            const sx = -Math.sin(rad) * Math.min(24, w * 0.3);
            const sz = Math.cos(rad) * Math.min(24, w * 0.3);
            const op1 = this._project(win.x + sx, win.z + sz, yBot, proj);
            const ot1 = this._project(win.x + sx, win.z + sz, yTop, proj);
            this._fillIsoPoly(ctx, [p0, op1, ot1, t0], isNight ? 'rgba(56,189,248,0.55)' : 'rgba(186,230,253,0.75)', '#f59e0b');
          }

          // Type-specific mullions & panes
          const mullionCount = wType === 'picture-triple' ? 2
            : (wType === 'picture-double' || wType === 'sliding' || wType === 'french' || wType === 'casement') ? 1
            : 0;
          for (let m = 1; m <= mullionCount; m++) {
            const frac = m / (mullionCount + 1);
            const mb = this._project(win.x - dx + dx * 2 * frac, win.z - dz + dz * 2 * frac, yBot, proj);
            const mt = this._project(win.x - dx + dx * 2 * frac, win.z - dz + dz * 2 * frac, yTop, proj);
            this._pixelLine(ctx, mb.x, mb.y, mt.x, mt.y, frameCol, this._px);
          }
          if (wType === 'french') {
            const ym = (yBot + yTop) * 0.5;
            const ml = this._project(win.x - dx, win.z - dz, ym, proj);
            const mr = this._project(win.x + dx, win.z + dz, ym, proj);
            this._pixelLine(ctx, ml.x, ml.y, mr.x, mr.y, frameCol, this._px);
          } else if (wType === 'sliding') {
            const ym = (yBot + yTop) * 0.5;
            const ml = this._project(win.x - dx * 0.35, win.z - dz * 0.35, ym, proj);
            const mr = this._project(win.x + dx * 0.35, win.z + dz * 0.35, ym, proj);
            this._pixelLine(ctx, ml.x, ml.y, mr.x, mr.y, '#f0f9ff', this._px);
          } else if (wType !== 'custom' && !opening.isOpen) {
            this._pixelLine(
              ctx,
              (p0.x + t0.x) * 0.5,
              (p0.y + t0.y) * 0.5,
              (t0.x + t1.x) * 0.5,
              (t0.y + t1.y) * 0.5,
              isNight ? '#38bdf8' : '#f0f9ff',
              this._px
            );
          }

          // Linked state pixel indicator dot (amber=open, green=locked, slate=closed)
          if (opening.hasEntities) {
            const pm = this._project(win.x, win.z, yTop, proj);
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(pm.x - 4, pm.y - 4, 8, 8);
            ctx.fillStyle = opening.isOpen ? '#f59e0b' : opening.isLocked ? '#22c55e' : '#64748b';
            ctx.fillRect(pm.x - 3, pm.y - 3, 6, 6);
          }
        },
      });
    });

    // 3c. Doors (wooden pixel panel + brass knob; clamped to cutaway wall height; all 6 door types + open/closed/locked!)
    (this.config.doors || []).forEach((door, doorIdx) => {
      const w = door.w || DIMENSIONS.DOOR_WIDTH;
      const dType = door.door_type || 'single';
      const opening = getOpeningState(door, this.entities);
      const open = opening.isOpen;
      const rad = ((door.rot || 0) * Math.PI) / 180;
      const offset = typeof door.offset === 'number' ? door.offset : 0;
      const cx = door.x + Math.cos(rad) * offset;
      const cz = door.z + Math.sin(rad) * offset;
      const pCenter = this._project(cx, cz, 0, proj);
      const host = openingHost(cx, cz, pCenter.depth);
      const isDoorSelected = this.editorSelection?.type === 'door' && this.editorSelection?.index === doorIdx;
      drawables.push({
        depth: host.depth + 3,
        draw: () => {
          const doorH = Math.min(88, Math.max(18, host.height - 2));
          const frameOutline = isDoorSelected
            ? '#38bdf8'
            : opening.isOpen
              ? '#f59e0b'
              : opening.isLocked
                ? '#22c55e'
                : '#422006';
          const fillCol = dType === 'custom' ? 'rgba(161, 98, 7, 0.55)' : (open ? '#a16207' : '#854d0e');

          if (dType === 'sliding') {
            const slideShift = open ? w * 0.72 : 0;
            const hx = cx + Math.cos(rad) * (-w / 2 + slideShift);
            const hz = cz + Math.sin(rad) * (-w / 2 + slideShift);
            const ex = hx + Math.cos(rad) * w;
            const ez = hz + Math.sin(rad) * w;
            const p0 = this._project(hx, hz, 0, proj);
            const p1 = this._project(ex, ez, 0, proj);
            const t0 = this._project(hx, hz, doorH, proj);
            const t1 = this._project(ex, ez, doorH, proj);
            this._fillIsoPoly(ctx, [p0, p1, t1, t0], fillCol, frameOutline);
          } else if (dType === 'folding') {
            const panels = 4;
            const panelLen = w / panels;
            const side = door.swing === 'out' ? 1 : -1;
            const foldSpan = open ? panelLen * 0.35 : panelLen;
            const foldDepth = open ? panelLen * 0.7 : 0;
            let px0 = cx - Math.cos(rad) * (w / 2);
            let pz0 = cz - Math.sin(rad) * (w / 2);
            for (let i = 0; i < panels; i++) {
              const zig = (i % 2 === 0 ? 1 : -1) * foldDepth * side;
              const px1 = px0 + Math.cos(rad) * foldSpan - Math.sin(rad) * zig;
              const pz1 = pz0 + Math.sin(rad) * foldSpan + Math.cos(rad) * zig;
              const p0 = this._project(px0, pz0, 0, proj);
              const p1 = this._project(px1, pz1, 0, proj);
              const t0 = this._project(px0, pz0, doorH, proj);
              const t1 = this._project(px1, pz1, doorH, proj);
              this._fillIsoPoly(ctx, [p0, p1, t1, t0], fillCol, frameOutline);
              px0 = px1;
              pz0 = pz1;
            }
          } else {
            // Leaves: [hinge offset along the wall, closed direction (+1 → +x), length]
            const leaves = dType === 'double'
              ? [[-w / 2, 1, w / 2], [w / 2, -1, w / 2]]
              : [[-w / 2, 1, w]];
            const side = door.swing === 'out' ? 1 : -1;
            for (const [off, dir, len] of leaves) {
              const hx = cx + Math.cos(rad) * off;
              const hz = cz + Math.sin(rad) * off;
              const lx = open ? -Math.sin(rad) * side : Math.cos(rad) * dir;
              const lz = open ? Math.cos(rad) * side : Math.sin(rad) * dir;
              const ex = hx + lx * len;
              const ez = hz + lz * len;
              const p0 = this._project(hx, hz, 0, proj);
              const p1 = this._project(ex, ez, 0, proj);
              const t0 = this._project(hx, hz, doorH, proj);
              const t1 = this._project(ex, ez, doorH, proj);
              this._fillIsoPoly(ctx, [p0, p1, t1, t0], fillCol, frameOutline);
              if (dType !== 'custom') {
                const kx = this._snapPx(p0.x + (p1.x - p0.x) * 0.8);
                const ky = this._snapPx(p0.y + (t0.y - p0.y) * 0.45 + (p1.y - p0.y) * 0.8);
                ctx.fillStyle = '#facc15';
                ctx.fillRect(kx, ky, this._px * 2, this._px * 2);
              }
            }
          }

          if (opening.hasEntities) {
            const pm = this._project(cx, cz, doorH, proj);
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(pm.x - 4, pm.y - 4, 8, 8);
            ctx.fillStyle = opening.isOpen ? '#f59e0b' : opening.isLocked ? '#22c55e' : '#64748b';
            ctx.fillRect(pm.x - 3, pm.y - 3, 6, 6);
          }
        },
      });
    });

    // 3d. Furniture / Aesthetics
    (this.config.aesthetics || []).forEach((item, aestIdx) => {
      const rb = roomBounds.get(item.room);
      if (!rb) return;
      const w = item.w || 100;
      const d = item.d || 100;
      const wx = rb.minX + (item.x || 0) + w / 2;
      const wz = rb.minZ + (item.z || 0) + d / 2;
      const rot = item.rot || 0;
      const color = item.color || AESTHETIC_COLOR_MAP.get(item.type) || '#8b7355';
      const p = this._project(wx, wz, 0, proj);
      const isRug = item.type === 'rug' || item.type === 'rug_round' || item.type === 'presence_zone';
      const linkedState = item.entity_id ? this.entities?.[item.entity_id] : null;
      const linkedActive = Boolean(linkedState && isEntityActive(linkedState));
      const isAestSelected = this.editorSelection?.type === 'aesthetic' && this.editorSelection?.index === aestIdx;

      drawables.push({
        depth: isRug ? -99999 : p.depth + 4,
        draw: () => {
          this._drawPixelFurniture(ctx, proj, item.type, wx, wz, w, d, rot, color, linkedActive);
          if (isAestSelected) {
            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 2;
            ctx.strokeRect(p.x - 16, p.y - 26, 32, 32);
          }
          if (item.name && this._zoom >= 0.85) {
            this._drawPixelLabel(ctx, p.x, p.y - 26, item.name, {
              bg: 'rgba(15, 23, 42, 0.72)',
              border: '#475569',
              color: '#e2e8f0',
              fontSize: 9,
            });
          }
          if (item.entity_id) {
            if (linkedActive) {
              ctx.strokeStyle = '#38bdf8';
              ctx.lineWidth = 2;
              ctx.strokeRect(p.x - 14, p.y - 24, 28, 28);
            }
            this._hitTargets.push({
              entity: { entity_id: item.entity_id, type: item.type, name_override: item.name },
              stateObj: linkedState,
              x: p.x,
              y: p.y - 10,
              r: 20,
            });
          }
        },
      });
    });

    // 3e. Cozy wandering Pixel Cat
    if (this._showPet && this._pet.initialized) {
      const petP = this._project(this._pet.x, this._pet.z, 0, proj);
      drawables.push({
        depth: petP.depth + 6,
        draw: () => this._drawPixelCat(ctx, petP.x, petP.y),
      });
    }

    // 3f. Entities (interactive crisp pixel sprites)
    const pendingEntityBadges = [];
    if (!isHeatmap) {
      for (const ent of this.config.entities || []) {
        const pos = resolveEntityWorldPosition(ent, roomMap);
        if (!pos.valid) continue;
        const { resolvedEnt, x: ex, z: ez } = pos;
        if (!passesDeviceFilter(resolvedEnt, this.deviceFilters)) continue;

        const st = this.entities?.[resolvedEnt.entity_id];
        const isActive = isEntityActive(st);
        const hRatio = typeof resolvedEnt.height_offset === 'number' ? resolvedEnt.height_offset : 0.55;
        const wy = Math.round(hRatio * 96);
        const p = this._project(ex, ez, wy, proj);
        const floorP = this._project(ex, ez, 0, proj);

        drawables.push({
          depth: floorP.depth + 10,
          draw: () => {
            this._drawPixelEntity(ctx, proj, resolvedEnt, st, isActive, ex, ez, p.x, p.y, floorP.x, floorP.y, pendingEntityBadges);
            this._hitTargets.push({
              entity: resolvedEnt,
              stateObj: st,
              x: p.x,
              y: p.y,
              r: 18,
            });
          },
        });
      }
    }

    drawables.sort((a, b) => a.depth - b.depth);
    for (const d of drawables) d.draw();

    // ── Pass 4: Crystal-clear native-resolution labels (rooms + sensor chips) ──
    for (const { room, rb } of sortedRooms) {
      if (!room.name) continue;
      const p = this._project(rb.cx, rb.cz, 0, proj);
      const isSelected = this.selectedRoomId === room.id;
      this._drawPixelLabel(ctx, p.x, p.y + 8, room.name, {
        bg: isSelected ? 'rgba(12, 74, 110, 0.92)' : 'rgba(15, 23, 42, 0.82)',
        border: isSelected ? '#38bdf8' : '#475569',
        color: isSelected ? '#e0f2fe' : '#f1f5f9',
        fontSize: 11,
      });
    }

    for (const badge of pendingEntityBadges) {
      this._drawPixelLabel(ctx, badge.x, badge.y, badge.text, {
        bg: 'rgba(15, 23, 42, 0.92)',
        border: '#60a5fa',
        color: '#93c5fd',
        fontSize: 10,
      });
    }

    // Standby radar ping box around focused entity/room
    if (this.focusTarget && typeof this.focusTarget.x === 'number') {
      const fp = this._project(this.focusTarget.x, this.focusTarget.z, 24, proj);
      const pulse = (this._animTime * 2) % 1;
      const half = Math.round(14 + pulse * 28);
      ctx.strokeStyle = `rgba(56, 189, 248, ${(1 - pulse).toFixed(2)})`;
      ctx.lineWidth = 2;
      ctx.strokeRect(fp.x - half, fp.y - half, half * 2, half * 2);
    }

    ctx.restore();
  }

  _drawPixelFurniture(ctx, proj, type, wx, wz, w, d, rot, color, active = false) {
    switch (type) {
      case 'presence_zone':
        ctx.globalAlpha = active ? 0.45 + 0.15 * Math.sin(this._animTime * 4) : 0.15;
        this._drawIsoBox(ctx, proj, wx, wz, w, d, 0, 1, color, { outline: color, rot });
        ctx.globalAlpha = 1;
        break;
      case 'rug':
        this._drawIsoBox(ctx, proj, wx, wz, w, d, 0, 2, color, { outline: _shade(color, 0.55), rot });
        this._drawIsoBox(ctx, proj, wx, wz, w * 0.72, d * 0.72, 2, 1, _shade(color, 1.22), { outline: null, rot });
        break;
      case 'rug_round':
        this._drawIsoCylinder(ctx, proj, wx, wz, w * 0.5, d * 0.5, 0, 2, color, { outline: _shade(color, 0.55) });
        this._drawIsoCylinder(ctx, proj, wx, wz, w * 0.34, d * 0.34, 2, 1, _shade(color, 1.22), { outline: null });
        break;
      case 'sofa':
        this._drawIsoBox(ctx, proj, wx, wz, w, d, 0, 26, color, { rot });
        this._drawIsoBox(ctx, proj, wx, wz, w, d * 0.3, 26, 22, _shade(color, 0.84), { rot, oz: -d * 0.35 });
        break;
      case 'chair':
        this._drawIsoBox(ctx, proj, wx, wz, w * 0.85, d * 0.85, 0, 18, _shade(color, 0.72), { rot });
        this._drawIsoBox(ctx, proj, wx, wz, w, d, 18, 6, color, { rot });
        this._drawIsoBox(ctx, proj, wx, wz, w, d * 0.24, 24, 22, _shade(color, 0.85), { rot, oz: -d * 0.38 });
        break;
      case 'bed':
        this._drawIsoBox(ctx, proj, wx, wz, w, d, 0, 22, '#78350f', { rot });
        this._drawIsoBox(ctx, proj, wx, wz, w * 0.94, d * 0.94, 18, 14, color, { rot });
        this._drawIsoBox(ctx, proj, wx, wz, w * 0.78, d * 0.22, 32, 8, '#f8fafc', { rot, oz: -d * 0.33 });
        break;
      case 'nightstand':
        this._drawIsoBox(ctx, proj, wx, wz, w, d, 0, 28, color, { rot });
        this._drawIsoBox(ctx, proj, wx, wz, w * 0.4, d * 0.4, 28, 10, '#fef08a', { outline: '#f59e0b', rot });
        break;
      case 'crib':
        this._drawIsoBox(ctx, proj, wx, wz, w, d, 0, 12, color, { rot });
        this._drawIsoBox(ctx, proj, wx, wz, w * 0.9, d * 0.86, 12, 8, '#e0f2fe', { rot });
        this._drawIsoBox(ctx, proj, wx, wz, w, d * 0.08, 20, 26, color, { rot, oz: -d * 0.46 });
        this._drawIsoBox(ctx, proj, wx, wz, w, d * 0.08, 20, 26, color, { rot, oz: d * 0.46 });
        break;
      case 'table_rect':
        this._drawIsoBox(ctx, proj, wx, wz, w * 0.35, d * 0.35, 0, 36, _shade(color, 0.65), { rot });
        this._drawIsoBox(ctx, proj, wx, wz, w, d, 34, 8, color, { rot });
        break;
      case 'cabinet_table':
        this._drawIsoBox(ctx, proj, wx, wz, w * 0.9, d * 0.86, 0, 8, '#334155', { rot });
        this._drawIsoBox(ctx, proj, wx, wz, w * 0.94, d * 0.9, 8, 32, _shade(color, 0.88), { rot });
        this._drawIsoBox(ctx, proj, wx, wz, w * 1.02, d * 1.02, 40, 6, _shade(color, 1.12), { rot });
        break;
      case 'table_round':
        this._drawIsoCylinder(ctx, proj, wx, wz, w * 0.16, d * 0.16, 0, 34, _shade(color, 0.65));
        this._drawIsoCylinder(ctx, proj, wx, wz, w * 0.5, d * 0.5, 34, 8, color);
        break;
      case 'desk': {
        this._drawIsoBox(ctx, proj, wx, wz, w * 0.12, d * 0.85, 0, 34, _shade(color, 0.68), { rot, ox: -w * 0.42 });
        this._drawIsoBox(ctx, proj, wx, wz, w * 0.12, d * 0.85, 0, 34, _shade(color, 0.68), { rot, ox: w * 0.42 });
        this._drawIsoBox(ctx, proj, wx, wz, w, d, 34, 7, color, { rot });
        this._drawIsoBox(ctx, proj, wx, wz, w * 0.45, 8, 41, 24, '#0f172a', { rot, oz: -d / 2 + 8 });
        const p = this._project(wx, wz, 53, proj);
        ctx.fillStyle = Math.sin(this._animTime * 4) > 0 ? '#38bdf8' : '#7dd3fc';
        ctx.fillRect(p.x - 6, p.y - 4, 12, 6);
        break;
      }
      case 'tv': {
        this._drawIsoBox(ctx, proj, wx, wz, w, d, 0, 24, color, { rot });
        this._drawIsoBox(ctx, proj, wx, wz, w * 0.78, 8, 24, 34, '#0f172a', { rot, oz: -d / 2 + 8 });
        const p = this._project(wx, wz, 42, proj);
        ctx.fillStyle = (Math.floor(this._animTime * 3) % 2 === 0) ? '#38bdf8' : '#818cf8';
        ctx.fillRect(p.x - 8, p.y - 4, 16, 8);
        break;
      }
      case 'tv_wall': {
        this._drawIsoBox(ctx, proj, wx, wz, w, d, 30, 34, color, { rot });
        const p = this._project(wx, wz, 47, proj);
        ctx.fillStyle = (Math.floor(this._animTime * 3) % 2 === 0) ? '#38bdf8' : '#818cf8';
        ctx.fillRect(p.x - 8, p.y - 4, 16, 8);
        break;
      }
      case 'plant': {
        const plantPx = Math.max(1, Math.min(3, Math.round(proj.scale * Math.min(w, d) / 14)));
        const p = this._project(wx, wz, 14, proj);
        this._drawSprite(ctx, SPRITE_PLANT, {
          o: '#0f172a',
          G: color || '#22c55e',
          L: _shade(color || '#22c55e', 1.3),
          D: _shade(color || '#22c55e', 0.7),
          T: '#b45309',
          B: '#78350f',
        }, p.x, p.y, plantPx);
        break;
      }
      case 'stairs': {
        const steps = 5;
        for (let i = 0; i < steps; i++) {
          const stepH = (i + 1) * 16;
          this._drawIsoBox(ctx, proj, wx, wz, w, d / steps, 0, stepH, color, { rot, oz: d / 2 - (d / steps) * (i + 0.5) });
        }
        break;
      }
      case 'bathtub':
        this._drawIsoBox(ctx, proj, wx, wz, w, d, 0, 30, color || '#f1f5f9', { rot });
        this._drawIsoBox(ctx, proj, wx, wz, w * 0.76, d * 0.82, 24, 4, '#38bdf8', { outline: '#0284c7', rot });
        break;
      case 'toilet':
        this._drawIsoBox(ctx, proj, wx, wz, w, d * 0.34, 0, 42, color || '#e8e8e8', { rot, oz: -d * 0.32 });
        this._drawIsoBox(ctx, proj, wx, wz, w * 0.84, d * 0.62, 0, 22, color || '#e8e8e8', { rot, oz: d * 0.16 });
        this._drawIsoBox(ctx, proj, wx, wz, w * 0.58, d * 0.42, 22, 2, '#bae6fd', { outline: '#0284c7', rot, oz: d * 0.16 });
        break;
      case 'bidet':
        this._drawIsoBox(ctx, proj, wx, wz, w * 0.82, d * 0.86, 0, 20, color || '#e8e8e8', { rot });
        this._drawIsoBox(ctx, proj, wx, wz, w * 0.54, d * 0.52, 20, 2, '#bae6fd', { outline: '#0284c7', rot, oz: d * 0.08 });
        break;
      case 'sink':
        this._drawIsoBox(ctx, proj, wx, wz, w * 0.42, d * 0.42, 0, 36, _shade(color || '#e8e8e8', 0.85), { rot });
        this._drawIsoBox(ctx, proj, wx, wz, w, d, 36, 10, color || '#e8e8e8', { rot });
        this._drawIsoBox(ctx, proj, wx, wz, w * 0.65, d * 0.58, 46, 2, '#bae6fd', { outline: '#0284c7', rot });
        break;
      case 'kitchen_counter':
        this._drawIsoBox(ctx, proj, wx, wz, w, d, 0, 42, color, { rot });
        this._drawIsoBox(ctx, proj, wx, wz, w * 1.02, d * 1.02, 42, 4, '#e2e8f0', { rot });
        break;
      case 'dishwasher':
        this._drawIsoBox(ctx, proj, wx, wz, w, d, 0, 42, color, { rot });
        this._drawIsoBox(ctx, proj, wx, wz, w * 0.88, 4, 34, 6, '#334155', { rot, oz: d * 0.48 });
        break;
      case 'microwave':
        this._drawIsoBox(ctx, proj, wx, wz, w, d, 44, 22, color, { rot });
        this._drawIsoBox(ctx, proj, wx, wz, w * 0.62, 4, 48, 14, '#0f172a', { outline: '#38bdf8', rot, oz: d * 0.48, ox: -w * 0.1 });
        break;
      case 'shower':
        this._drawIsoBox(ctx, proj, wx, wz, w, d, 0, 8, '#e2e8f0', { rot });
        this._drawIsoBox(ctx, proj, wx, wz, w, d, 8, 85, 'rgba(125,211,252,0.22)', { outline: '#38bdf8', rot });
        break;
      case 'fridge':
        this._drawIsoBox(ctx, proj, wx, wz, w, d, 0, 96, color, { rot });
        break;
      case 'wardrobe':
        this._drawIsoBox(ctx, proj, wx, wz, w, d, 0, 100, color, { rot });
        break;
      case 'stove':
        this._drawIsoBox(ctx, proj, wx, wz, w, d, 0, 44, color, { rot });
        this._drawIsoBox(ctx, proj, wx, wz, w * 0.75, d * 0.75, 44, 3, '#1e293b', { rot });
        break;
      case 'washer': {
        this._drawIsoBox(ctx, proj, wx, wz, w, d, 0, 44, color, { rot });
        const p = this._project(wx, wz, 22, proj);
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(p.x - 4, p.y - 4, 8, 8);
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
        break;
      }
      case 'armchair':
        this._drawIsoBox(ctx, proj, wx, wz, w, d, 0, 24, color, { rot });
        this._drawIsoBox(ctx, proj, wx, wz, w, d * 0.28, 24, 20, _shade(color, 0.82), { rot, oz: -d * 0.36 });
        break;
      case 'coffee_table':
        this._drawIsoBox(ctx, proj, wx, wz, w * 0.76, d * 0.76, 0, 14, _shade(color, 0.68), { rot });
        this._drawIsoBox(ctx, proj, wx, wz, w, d, 14, 7, color, { rot });
        break;
      case 'bookshelf':
        this._drawIsoBox(ctx, proj, wx, wz, w, d, 0, 96, color, { rot });
        break;
      case 'fireplace': {
        this._drawIsoBox(ctx, proj, wx, wz, w, d, 0, 62, color, { rot });
        // Animated flickering pixel fire inside hearth!
        const p = this._project(wx, wz, 22, proj);
        const flicker = Math.floor(this._animTime * 8) % 2;
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(p.x - 10, p.y - 8, 20, 12);
        ctx.fillStyle = '#f97316';
        ctx.fillRect(p.x - 6, p.y - 4 - flicker * 2, 12, 6 + flicker * 2);
        ctx.fillStyle = '#fde047';
        ctx.fillRect(p.x - 3, p.y - 2, 6, 4);
        break;
      }
      case 'piano':
        this._drawIsoBox(ctx, proj, wx, wz, w, d, 0, 56, color || '#1e293b', { rot });
        this._drawIsoBox(ctx, proj, wx, wz, w * 0.92, d * 0.35, 36, 4, '#f8fafc', { rot, oz: d * 0.325 });
        break;
      case 'pool': {
        this._drawIsoBox(ctx, proj, wx, wz, w, d, 0, 4, '#e2e8f0', { rot });
        const shimmer = Math.sin(this._animTime * 2.5) > 0 ? '#0ea5e9' : '#38bdf8';
        this._drawIsoBox(ctx, proj, wx, wz, w * 0.88, d * 0.86, 4, 2, shimmer, { outline: '#7dd3fc', rot });
        break;
      }
      case 'tree': {
        // World-scaled isometric trunk + multi-tier pixel canopy matching (w, d)
        const tc = color || '#22c55e';
        this._drawIsoBox(ctx, proj, wx, wz, Math.max(16, w * 0.22), Math.max(16, d * 0.22), 0, 75, '#78350f', { rot });
        this._drawIsoBox(ctx, proj, wx, wz, w * 0.92, d * 0.92, 65, 55, _shade(tc, 0.72), { rot });
        this._drawIsoBox(ctx, proj, wx, wz, w * 0.68, d * 0.68, 118, 42, tc, { rot });
        this._drawIsoBox(ctx, proj, wx, wz, w * 0.36, d * 0.36, 158, 20, _shade(tc, 1.3), { rot });
        break;
      }
      case 'car':
        this._drawIsoBox(ctx, proj, wx, wz, w, d, 6, 30, color, { rot });
        this._drawIsoBox(ctx, proj, wx, wz, w * 0.82, d * 0.46, 36, 22, '#0f172a', { outline: '#7dd3fc', rot });
        break;
      case 'grill': {
        this._drawIsoBox(ctx, proj, wx, wz, w, d, 0, 48, color, { rot });
        const p = this._project(wx, wz, 52, proj);
        const smoke = (Math.floor(this._animTime * 5) % 4) * this._px;
        ctx.fillStyle = 'rgba(226, 232, 240, 0.45)';
        ctx.fillRect(p.x - 2, p.y - 6 - smoke, 4, 4);
        break;
      }
      case 'kitchen_sink':
        this._drawIsoBox(ctx, proj, wx, wz, w, d, 0, 44, color, { rot });
        this._drawIsoBox(ctx, proj, wx, wz, w * 0.5, d * 0.5, 44, 1, '#38bdf8', { outline: '#0284c7', rot });
        break;
      case 'oven':
        this._drawIsoBox(ctx, proj, wx, wz, w, d, 0, 100, color, { rot });
        break;
      case 'upper_cabinet':
        this._drawIsoBox(ctx, proj, wx, wz, w, d, 70, 30, color, { rot });
        break;
      case 'kitchen_island':
        this._drawIsoBox(ctx, proj, wx, wz, w, d, 0, 44, color, { rot });
        this._drawIsoBox(ctx, proj, wx, wz, w * 1.04, d * 1.04, 44, 4, '#e2e8f0', { rot });
        break;
      case 'fridge_double':
        this._drawIsoBox(ctx, proj, wx, wz, w, d, 0, 96, color, { rot });
        break;
      case 'dryer': {
        this._drawIsoBox(ctx, proj, wx, wz, w, d, 0, 44, color, { rot });
        const p = this._project(wx, wz, 22, proj);
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(p.x - 4, p.y - 4, 8, 8);
        ctx.fillStyle = '#fb923c';
        ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
        break;
      }
      case 'recliner':
        this._drawIsoBox(ctx, proj, wx, wz, w, d, 0, 24, color, { rot });
        this._drawIsoBox(ctx, proj, wx, wz, w, d * 0.28, 24, 24, _shade(color, 0.8), { rot, oz: -d * 0.36 });
        break;
      case 'bench':
        this._drawIsoBox(ctx, proj, wx, wz, w * 0.14, d * 0.8, 0, 18, _shade(color, 0.68), { rot, ox: -w * 0.38 });
        this._drawIsoBox(ctx, proj, wx, wz, w * 0.14, d * 0.8, 0, 18, _shade(color, 0.68), { rot, ox: w * 0.38 });
        this._drawIsoBox(ctx, proj, wx, wz, w, d, 18, 6, color, { rot });
        break;
      case 'side_table':
        this._drawIsoCylinder(ctx, proj, wx, wz, w * 0.18, d * 0.18, 0, 22, _shade(color, 0.68));
        this._drawIsoCylinder(ctx, proj, wx, wz, w * 0.5, d * 0.5, 22, 6, color);
        break;
      default:
        this._drawIsoBox(ctx, proj, wx, wz, w, d, 0, 34, color, { rot });
    }
  }

  _drawPixelCat(ctx, px, py) {
    const moving = Math.abs(this._pet.tx - this._pet.x) + Math.abs(this._pet.tz - this._pet.z) > 4;
    const bounce = moving ? (Math.floor(this._animTime * 8) % 2) * this._px : 0;
    const blink = (Math.floor(this._animTime * 2) % 9) === 0;

    // Ground shadow
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(px - 10, py + 2, 20, 4);

    this._drawSprite(
      ctx,
      blink ? SPRITE_CAT_BLINK : SPRITE_CAT_RIGHT,
      {
        o: '#1c1917',
        O: '#f97316',
        D: '#c2410c',
        E: '#0f172a',
      },
      px,
      py - 6 - bounce,
      this._px,
      this._pet.facing < 0
    );
  }

  _drawPixelEntity(ctx, proj, ent, st, isActive, ex, ez, px, py, fx, fy, pendingBadges) {
    const type = ent.type;
    const t = this._animTime;
    const step = Math.max(1, Math.min(3, Math.round(this._px * Math.min(1.4, Math.max(0.75, Math.sqrt(this._zoom))))));

    // Camera FOV cone on floor
    if (type === 'camera') {
      const camFov = resolveCameraFOV(ent);
      const range = camFov.range * (DIMENSIONS.ENTITIES_3D?.CAMERA_FOV_RANGE_2D_SCALE ?? 0.5);
      const { angleRad } = getCameraDirection(ent, ex, ez, { invertZ: true });
      const leftA = angleRad - camFov.fovRad;
      const rightA = angleRad + camFov.fovRad;
      const p1 = this._project(ex + range * Math.cos(leftA), ez - range * Math.sin(leftA), 0, proj);
      const p2 = this._project(ex + range * Math.cos(rightA), ez - range * Math.sin(rightA), 0, proj);
      this._fillIsoPoly(ctx, [{ x: fx, y: fy }, p1, p2], 'rgba(34, 197, 94, 0.22)');
    }

    // Subtle vertical pin to floor
    this._pixelLine(ctx, fx, fy, px, py, 'rgba(255,255,255,0.2)', step);

    const isUnavailable = !st || st.state === 'unavailable' || st.state === 'unknown';
    const isHovered = this._hoverTarget?.entity?.entity_id === ent.entity_id;
    const isEditorSelected = this.editorSelection?.type === 'entity' && this.editorSelection?.id === ent.entity_id;
    const bob = isActive && !isUnavailable ? Math.round(Math.sin(t * 4 + ex * 0.05)) * step : 0;
    const y = py + bob;

    // Hover or editor-selection highlight pixel box
    if (isHovered || isEditorSelected) {
      ctx.strokeStyle = isEditorSelected ? '#38bdf8' : '#ffffff';
      ctx.lineWidth = 2;
      ctx.strokeRect(px - 15, y - 15, 30, 30);
    }

    const prevAlpha = ctx.globalAlpha;
    if (isUnavailable) ctx.globalAlpha = 0.45;
    try {

    if (type === 'light') {
      let col = '#fbbf24';
      if (isActive && Array.isArray(st?.attributes?.rgb_color)) {
        const [r, g, b] = st.attributes.rgb_color;
        col = `rgb(${r},${g},${b})`;
      }
      const isTube = ent.light_type === 'tube';
      if (isTube || ent.light_type === 'strip') {
        // Linear fixture at real length along `rot`, like the 2D/3D views
        const len = ent.length ?? (isTube ? DIMENSIONS.ENTITIES_3D.TUBE_LENGTH_DEFAULT : DIMENSIONS.ENTITIES_3D.STRIP_LENGTH_DEFAULT);
        const a = ((ent.rot || 0) * Math.PI) / 180;
        const end = this._project(ex + (Math.cos(a) * len) / 2, ez + (Math.sin(a) * len) / 2, 0, proj);
        const dx = end.x - fx;
        const dy = end.y - fy;
        const lit = isActive ? (isTube ? '#f8fafc' : col) : '#64748b';
        for (const off of [-step, 0, step]) {
          this._pixelLine(ctx, px - dx, y - dy + off, px + dx, y + dy + off, off ? '#0f172a' : lit, step);
        }
        if (isActive) {
          ctx.globalAlpha = 0.25;
          this._pixelLine(ctx, px - dx, y - dy + 2 * step, px + dx, y + dy + 2 * step, lit, step);
          ctx.globalAlpha = 1;
        }
        return;
      }
      const lightSprite = ent.light_type === 'spot'
        ? SPRITE_SPOT
        : ent.light_type === 'lamp'
          ? SPRITE_LAMP
          : (isActive ? SPRITE_BULB_ON : SPRITE_BULB_OFF);
      this._drawSprite(
        ctx,
        lightSprite,
        {
          o: '#0f172a',
          Y: isActive ? col : '#64748b',
          W: isActive ? '#fef9c3' : '#94a3b8',
          G: '#cbd5e1',
          D: '#64748b',
          S: '#475569',
          L: '#64748b',
        },
        px,
        y,
        step
      );

      // Animated golden sparkles when ON
      if (isActive) {
        const sp = (Math.floor(t * 5) % 4) * step;
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(px - 14 + sp, y - 14, step, step);
        ctx.fillRect(px + 12 - sp, y - 12, step, step);
      }
    } else if (type === 'climate' || type === 'ac_wall' || type === 'ac_portable') {
      const mode = st?.state || 'off';
      const col = mode === 'heat' ? '#f97316' : mode === 'cool' ? '#38bdf8' : mode === 'auto' ? '#4ade80' : mode === 'dry' ? '#ffb300' : '#64748b';
      this._drawSprite(ctx, SPRITE_CLIMATE, { o: '#0f172a', W: '#e2e8f0', C: col }, px, y, step);

      if (mode === 'heat') {
        const rise = (Math.floor(t * 8) % 6) * step;
        ctx.fillStyle = '#fb923c';
        ctx.fillRect(px - 6, y - 14 - rise, step, step * 2);
        ctx.fillRect(px + 4, y - 18 - ((rise + 6) % 12), step, step * 2);
      } else if (mode === 'cool' || (isActive && (type === 'ac_wall' || type === 'ac_portable'))) {
        const fall = (Math.floor(t * 8) % 6) * step;
        ctx.fillStyle = '#7dd3fc';
        ctx.fillRect(px - 6, y + 12 + fall, step, step);
        ctx.fillRect(px + 4, y + 14 + ((fall + 6) % 12), step, step);
      }
    } else if (type === 'camera') {
      const recOn = Math.floor(t * 2.5) % 2 === 0;
      this._drawSprite(ctx, SPRITE_CAMERA, {
        o: '#0f172a',
        P: '#a78bfa',
        D: '#6d28d9',
        C: '#38bdf8',
        R: recOn ? '#ef4444' : '#7c3aed',
      }, px, y, step);
    } else if (type === 'motion_sensor') {
      this._drawSprite(ctx, SPRITE_MOTION, {
        o: '#0f172a',
        C: isActive ? '#38bdf8' : '#64748b',
        W: isActive ? '#e0f2fe' : '#94a3b8',
      }, px, y, step);
      if (isActive) pendingBadges.push({ x: px, y: y - 20, text: '!' });
    } else if (type === 'door_sensor') {
      this._drawSprite(ctx, SPRITE_DOOR_SENSOR, {
        o: '#0f172a',
        C: isActive ? '#f59e0b' : '#64748b',
        W: '#fef3c7',
      }, px, y, step);
      if (isActive) pendingBadges.push({ x: px, y: y - 20, text: '!' });
    } else if (type === 'access_point') {
      this._drawSprite(ctx, SPRITE_WIFI, {
        o: '#0f172a',
        C: isActive ? '#06b6d4' : '#64748b',
        W: isActive ? '#cffafe' : '#94a3b8',
      }, px, y, step);
      if (isActive) pendingBadges.push({ x: px, y: y - 20, text: 'WiFi' });
    } else if (type === 'sensor') {
      this._drawSprite(ctx, SPRITE_SENSOR, {
        o: '#0f172a',
        B: isActive ? '#38bdf8' : '#3b82f6',
        W: '#e0f2fe',
      }, px, y, step);

      const val = parseFloat(st?.state);
      if (Number.isFinite(val)) {
        const unit = st?.attributes?.unit_of_measurement || '';
        pendingBadges.push({
          x: px,
          y: y - 20,
          text: `${Math.round(val)}${unit}`,
        });
      } else if (isActive) {
        pendingBadges.push({ x: px, y: y - 20, text: '!' });
      }
    } else if (type === 'garage_door') {
      this._drawSprite(ctx, SPRITE_GARAGE, {
        o: '#0f172a',
        C: isActive ? '#ea580c' : '#64748b',
        W: '#fed7aa',
        D: '#9a3412',
      }, px, y, step);
    } else if (type === 'auto_gate') {
      this._drawSprite(ctx, SPRITE_GATE, {
        o: '#0f172a',
        C: isActive ? '#f97316' : '#64748b',
      }, px, y, step);
    } else if (type === 'cover' || type === 'auto_door') {
      this._drawSprite(ctx, SPRITE_COVER, {
        o: '#0f172a',
        C: isActive ? '#fb923c' : '#64748b',
        W: '#fed7aa',
        D: '#9a3412',
      }, px, y, step);
    } else if (type === 'desktop_pc') {
      this._drawSprite(ctx, SPRITE_PC, {
        o: '#020617',
        D: '#1e293b',
        C: isActive ? '#6366f1' : '#334155',
        W: isActive ? '#e0e7ff' : '#475569',
      }, px, y, step);
    } else if (type === 'tablet') {
      this._drawSprite(ctx, SPRITE_TABLET, {
        o: '#020617',
        D: '#1e293b',
        C: isActive ? '#8b5cf6' : '#334155',
        W: isActive ? '#ede9fe' : '#475569',
      }, px, y, step);
    } else if (type === 'projector') {
      if (isActive) {
        ctx.fillStyle = 'rgba(167, 139, 250, 0.25)';
        ctx.beginPath();
        ctx.moveTo(px, y);
        ctx.lineTo(px - 14, y + 22);
        ctx.lineTo(px + 14, y + 22);
        ctx.closePath();
        ctx.fill();
      }
      this._drawSprite(ctx, SPRITE_PROJECTOR, {
        o: '#020617',
        D: '#334155',
        C: isActive ? '#a78bfa' : '#475569',
        W: isActive ? '#f5f3ff' : '#94a3b8',
      }, px, y, step);
    } else if (type === 'tv' || type === 'tv_wall') {
      const alt = Math.floor(t * 3) % 2 === 0;
      this._drawSprite(ctx, SPRITE_TV, {
        o: '#020617',
        D: '#1e293b',
        C: isActive ? (alt ? '#38bdf8' : '#818cf8') : '#334155',
        W: isActive ? '#e0f2fe' : '#475569',
        M: isActive ? (alt ? '#f472b6' : '#34d399') : '#334155',
      }, px, y, step);
    } else if (type === 'speaker' || type === 'speaker_ceiling') {
      this._drawSprite(ctx, SPRITE_SPEAKER, {
        o: '#020617',
        D: '#1e293b',
        C: isActive ? '#f472b6' : '#64748b',
        W: isActive ? '#fbcfe8' : '#94a3b8',
      }, px, y, step);
      // Floating pixel music notes when playing!
      if (isActive) {
        const lift = (Math.floor(t * 6) % 7) * step;
        ctx.fillStyle = '#f472b6';
        ctx.fillRect(px + 10, y - 10 - lift, step * 2, step * 2);
        ctx.fillRect(px + 12, y - 14 - lift, step, step * 3);
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(px - 14, y - 14 - ((lift + 6) % 14), step * 2, step * 2);
      }
    } else if (type === 'media') {
      this._drawSprite(ctx, SPRITE_MEDIA, {
        o: '#020617',
        D: '#1e293b',
        C: isActive ? '#ec4899' : '#64748b',
      }, px, y, step);
      if (isActive) {
        const b1 = 2 + (Math.floor(t * 9) % 4);
        const b2 = 2 + (Math.floor(t * 11 + 1) % 4);
        const b3 = 2 + (Math.floor(t * 7 + 2) % 4);
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(px - 8, y - 12 - b1 * step, step * 2, b1 * step);
        ctx.fillStyle = '#ec4899';
        ctx.fillRect(px - 2, y - 12 - b2 * step, step * 2, b2 * step);
        ctx.fillStyle = '#fde047';
        ctx.fillRect(px + 4, y - 12 - b3 * step, step * 2, b3 * step);
      }
    } else if (type === 'fan' || type === 'fan_ceiling' || type === 'fan_pedestal') {
      const spin = isActive && (Math.floor(t * 10) % 2 === 1);
      this._drawSprite(ctx, spin ? SPRITE_FAN_B : SPRITE_FAN_A, {
        o: '#020617',
        C: isActive ? '#2dd4bf' : '#64748b',
        W: '#f8fafc',
      }, px, y, step);
    } else if (type === 'alarm') {
      this._drawSprite(ctx, SPRITE_ALARM, {
        o: '#020617',
        C: isActive ? '#ef4444' : '#22c55e',
        W: '#fef2f2',
      }, px, y, step);
    } else if (type === 'lock') {
      const unlocked = isActive;
      this._drawSprite(ctx, SPRITE_LOCK, {
        o: '#020617',
        S: '#cbd5e1',
        C: unlocked ? '#f59e0b' : '#22c55e',
      }, px, y, step);
    } else if (type === 'person') {
      // Cute 8-bit pixel resident avatar!
      ctx.fillStyle = '#020617';
      ctx.fillRect(px - 6, y - 12, 12, 22);
      ctx.fillStyle = '#fde68a';
      ctx.fillRect(px - 4, y - 10, 8, 8);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(px - 2, y - 7, 2, 2);
      ctx.fillRect(px + 2, y - 7, 2, 2);
      ctx.fillStyle = isActive ? '#4ade80' : '#64748b';
      ctx.fillRect(px - 4, y - 1, 8, 9);
    } else if (type === 'vacuum' || type === 'vacuum_dock') {
      if (type === 'vacuum_dock') {
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(px - 8, y - 16, 16, 6);
        ctx.fillStyle = isActive ? '#818cf8' : '#22c55e';
        ctx.fillRect(px - 2, y - 14, 4, 2);
      }
      this._drawSprite(ctx, SPRITE_VACUUM, {
        o: '#020617',
        D: '#1e293b',
        C: isActive ? '#818cf8' : '#64748b',
        W: '#e2e8f0',
      }, px, y, step);
    } else if (type === 'plug') {
      this._drawSprite(ctx, SPRITE_PLUG, {
        o: '#0f172a',
        W: '#f8fafc',
        C: isActive ? '#84cc16' : '#64748b',
      }, px, y, step);
    } else {
      this._drawSprite(ctx, SPRITE_SWITCH, {
        o: '#0f172a',
        W: '#f8fafc',
        C: isActive ? '#34d399' : '#64748b',
      }, px, y, step);
    }
    } finally {
      ctx.globalAlpha = prevAlpha;
    }
  }

  // ── Pointer & Wheel interactions ────────────────────────────────────────

  _clientToLocal(clientX, clientY) {
    const rect = this._canvas.getBoundingClientRect();
    return {
      px: clientX - rect.left,
      py: clientY - rect.top,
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
    this._targetZoom = null;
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
    const { px, py } = this._clientToLocal(e.clientX, e.clientY);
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
      this._tooltip = { x: px, y: py, label, state };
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
    const { px, py } = this._clientToLocal(e.clientX, e.clientY);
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
    const { px, py } = this._clientToLocal(e.clientX, e.clientY);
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
    this._targetZoom = null;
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

      <div class="px-badge">PIXEL ISO · ${dirs[this._rotStep]}</div>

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
