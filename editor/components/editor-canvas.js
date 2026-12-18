import { LitElement, html, css } from 'lit';
import Konva from 'konva';
import { store } from '../state/editor-store.js';
import { GridLayer } from '../canvas/layers/grid-layer.js';
import { BackgroundImageLayer } from '../canvas/layers/background-image-layer.js';
import { RoomLayer } from '../canvas/layers/room-layer.js';
import { DoorLayer } from '../canvas/layers/door-layer.js';
import { WindowLayer } from '../canvas/layers/window-layer.js';
import { EntityLayer } from '../canvas/layers/entity-layer.js';
import { AestheticLayer } from '../canvas/layers/aesthetic-layer.js';
import { RoomTool } from '../tools/room-tool.js';
import { SelectTool } from '../tools/select-tool.js';
import { DoorTool } from '../tools/door-tool.js';
import { WindowTool } from '../tools/window-tool.js';
import { EntityTool } from '../tools/entity-tool.js';
import { AestheticTool } from '../tools/aesthetic-tool.js';
import { history } from '../state/history.js';
import { importFile } from '../importers/importer-registry.js';
import { findContainingRoom, stageToContent } from '../utils/geometry.js';
import { IsolationLayer } from '../canvas/layers/isolation-layer.js';
import { LengthHandles } from '../canvas/layers/length-handles.js';
import { traceRoom, orthogonalize } from '../utils/room-tracer.js';
import { AESTHETIC_TYPES } from '../../src/constants.js';
import { t } from '../../src/i18n/index.js';
import { uiIcon, entitySpriteSvg, furnitureSpriteSvg } from '../utils/icons.js';

export class EditorCanvas extends LitElement {
  static styles = css`
    :host { display: block; width: 100%; height: 100%; position: relative; }
    #canvas-container { width: 100%; height: 100%; background: #12151c; }

    /* ── Floating Contextual Action Bar (top-center HUD) ── */
    .isolation-hud { top: auto !important; bottom: 12px; box-shadow: 0 0 0 1px #38bdf8, 0 6px 18px rgba(0,0,0,0.45); }
    .canvas-hud {
      position: absolute;
      top: 12px;
      left: 50%;
      transform: translateX(-50%);
      z-index: 30;
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      justify-content: center;
      gap: 4px;
      padding: 5px 8px;
      background: rgba(20, 24, 33, 0.92);
      backdrop-filter: blur(10px);
      border: 1px solid #334155;
      border-radius: 11px;
      box-shadow: 0 10px 30px rgba(0, 0, 0, 0.45);
      color: #e2e8f0;
      font-size: 11.5px;
      user-select: none;
      max-width: calc(100% - 24px);
    }
    .hud-badge {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 0 6px;
      font-weight: 600;
      color: #f8fafc;
      white-space: nowrap;
    }
    .hud-hint {
      font-size: 10.5px;
      color: #94a3b8;
      padding-right: 4px;
      white-space: nowrap;
    }
    .hud-sep { width: 1px; height: 18px; background: #2d3748; margin: 0 3px; }
    .hud-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 4px;
      height: 28px;
      padding: 0 8px;
      border: 1px solid transparent;
      border-radius: 7px;
      background: transparent;
      color: #cbd5e1;
      font-size: 11px;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.12s;
      white-space: nowrap;
    }
    .hud-btn.icon { width: 28px; padding: 0; }
    .hud-btn:hover { background: #262e40; border-color: #3f4b63; color: #fff; }
    .hud-btn.active { background: #2563eb; border-color: #3b82f6; color: #fff; }
    .hud-btn.danger:hover { background: rgba(239, 68, 68, 0.22); border-color: rgba(239, 68, 68, 0.45); color: #f87171; }

    /* ── Empty Canvas Welcome Card ── */
    .welcome-wrap {
      position: absolute;
      inset: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      pointer-events: none;
      z-index: 15;
    }
    .welcome-card {
      pointer-events: auto;
      width: 390px;
      max-width: calc(100% - 32px);
      background: rgba(20, 24, 33, 0.92);
      backdrop-filter: blur(12px);
      border: 1px solid #2e3748;
      border-radius: 16px;
      padding: 24px;
      box-shadow: 0 20px 50px rgba(0, 0, 0, 0.5);
      text-align: center;
      color: #e2e8f0;
    }
    .welcome-icon {
      width: 44px;
      height: 44px;
      margin: 0 auto 12px;
      border-radius: 12px;
      background: linear-gradient(135deg, rgba(59, 130, 246, 0.25), rgba(20, 184, 166, 0.22));
      border: 1px solid rgba(96, 165, 250, 0.4);
      color: #60a5fa;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .welcome-title { font-size: 16px; font-weight: 700; color: #f8fafc; margin-bottom: 6px; }
    .welcome-sub { font-size: 12px; color: #94a3b8; line-height: 1.45; margin-bottom: 18px; }
    .welcome-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
    .welcome-btn {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 7px;
      padding: 10px 12px;
      border-radius: 9px;
      border: 1px solid #334155;
      background: #1e2432;
      color: #e2e8f0;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.14s;
    }
    .welcome-btn:hover { background: #293245; border-color: #475569; transform: translateY(-1px); }
    .welcome-btn.primary {
      background: linear-gradient(135deg, #2563eb, #1d4ed8);
      border-color: #3b82f6;
      color: #ffffff;
    }
    .welcome-btn.primary:hover { filter: brightness(1.08); }
    .welcome-btn.accent {
      background: rgba(20, 184, 166, 0.16);
      border-color: rgba(20, 184, 166, 0.45);
      color: #5eead4;
    }
    .welcome-btn.accent:hover { background: rgba(20, 184, 166, 0.25); }

    /* ── Smart Context Menu ── */
    .ctx-menu {
      position: absolute;
      z-index: 60;
      min-width: 176px;
      background: #1b202b;
      border: 1px solid #334155;
      border-radius: 10px;
      padding: 5px;
      box-shadow: 0 14px 36px rgba(0, 0, 0, 0.58);
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    .ctx-item {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 7px 10px;
      border: none;
      border-radius: 6px;
      background: transparent;
      color: #e2e8f0;
      font-size: 12px;
      cursor: pointer;
      text-align: left;
    }
    .ctx-item:hover { background: #293245; }
    .ctx-item.danger { color: #f87171; }
    .ctx-item.danger:hover { background: rgba(239, 68, 68, 0.16); }
    .ctx-kbd { margin-left: auto; font-size: 10px; color: #64748b; }
    .ctx-sep { height: 1px; background: #2c3445; margin: 3px 6px; }
  `;

  static properties = {
    _selection: { state: true },
    _multiSelection: { state: true },
    _pendingPreset: { state: true },
    _calibrationMode: { state: true },
    _editPoints: { state: true },
    _isolatedRoom: { state: true },
    _activeTool: { state: true },
    _roomShape: { state: true },
    _isEmpty: { state: true },
    _ctxMenu: { state: true },
    _traceMode: { state: true },
    _traceMsg: { state: true },
  };

  constructor() {
    super();
    this._selection = null;
    this._multiSelection = [];
    this._pendingPreset = null;
    this._calibrationMode = false;
    this._editPoints = false;
    this._isEmpty = true;
    this._ctxMenu = null;
    this._syncOverlayState();
  }

  _syncOverlayState() {
    const { ui, config } = store.getState();
    this._selection = ui.selection || null;
    this._multiSelection = ui.multiSelection || [];
    this._pendingPreset = ui.pendingPreset || null;
    this._calibrationMode = !!ui.calibrationMode;
    if (this._traceMode && !ui.traceMode) this._traceMsg = '';
    this._traceMode = !!ui.traceMode;
    this._editPoints = !!ui.editPoints;
    this._isolatedRoom = ui.isolatedRoomId ? (config.rooms || []).find((r) => r.id === ui.isolatedRoomId) || null : null;
    this._activeTool = ui.activeTool;
    this._roomShape = ui.roomShape || 'polygon';
    const hasBg = !!ui.backgroundImage?.url;
    const hasRooms = (config.rooms?.length || 0) > 0;
    const hasEntities = (config.entities?.length || 0) > 0;
    this._isEmpty = !hasRooms && !hasEntities && !hasBg;
  }

  _uploadBgFromWelcome() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/png,image/jpeg,image/svg+xml,image/webp';
    input.onchange = (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const url = URL.createObjectURL(file);
      this.dispatchEvent(new CustomEvent('load-background-image', {
        detail: { url },
        bubbles: true,
        composed: true,
      }));
    };
    input.click();
  }

  _renderIsolationBar() {
    if (!this._isolatedRoom) return '';
    return html`
      <div class="canvas-hud isolation-hud">
        <span class="hud-badge">${uiIcon('crosshair', 14)} ${t('editor.isolate.badge', { name: this._isolatedRoom.name || this._isolatedRoom.id })}</span>
        <div class="hud-sep"></div>
        <button class="hud-btn" title="${t('editor.isolate.exitTip')}" @click="${() => store.setUI({ isolatedRoomId: null })}">
          ${uiIcon('close', 13)} ${t('editor.isolate.exit')}
        </button>
      </div>
    `;
  }

  /**
   * Trace the room under `pos` (content cm) on the background image and add it as a room.
   * The image is analysed downsampled (longest side ≤ TRACE_MAX_PX) for speed.
   */
  _traceRoomAt(pos) {
    const img = this.backgroundImageLayer?._nativeImage;
    const bg = store.getState().ui.backgroundImage;
    if (!img || !bg?.url) return;
    const TRACE_MAX_PX = 1000;
    const k = Math.min(1, TRACE_MAX_PX / Math.max(img.width, img.height));
    if (this._traceCache?.img !== img) {
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * k);
      c.height = Math.round(img.height * k);
      const ctx = c.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(img, 0, 0, c.width, c.height);
      this._traceCache = { img, data: ctx.getImageData(0, 0, c.width, c.height) };
    }
    const rad = ((bg.rotation || 0) * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    // content → image pixels: undo translate, rotation, then scale
    const lx = pos.x - bg.x;
    const ly = pos.y - bg.y;
    const px = (lx * cos + ly * sin) / bg.scaleX;
    const py = (-lx * sin + ly * cos) / bg.scaleY;
    const poly = traceRoom(this._traceCache.data, { x: px * k, y: py * k });
    if (!poly) {
      this._traceMsg = t('editor.trace.notFound');
      return;
    }
    const points = orthogonalize(poly).map(([ix, iy]) => {
      const sx = (ix / k) * bg.scaleX;
      const sy = (iy / k) * bg.scaleY;
      return [Math.round(bg.x + sx * cos - sy * sin), Math.round(bg.y + sx * sin + sy * cos)];
    });
    const rooms = store.getState().config.rooms || [];
    const id = store._uniqueId('room_traced', new Set(rooms.map((r) => r.id)));
    store.pushHistory();
    store.setConfig({ rooms: [...rooms, { id, name: `${t('editor.props.room')} ${rooms.length + 1}`, points, open_walls: [] }] });
    store.setUI({ selection: { type: 'room', id } });
    this._traceMsg = t('editor.trace.added', { count: points.length });
  }

  _renderHud() {
    if (this._traceMode) {
      return html`
        <div class="canvas-hud">
          <span class="hud-badge">${uiIcon('sparkles', 14)} ${this._traceMsg || t('editor.trace.hint')}</span>
          <div class="hud-sep"></div>
          <button class="hud-btn" @click="${() => store.setUI({ traceMode: false })}">
            ${uiIcon('close', 13)} ${t('editor.trace.done')}
          </button>
        </div>
      `;
    }

    if (this._calibrationMode) {
      return html`
        <div class="canvas-hud">
          <span class="hud-badge">${uiIcon('ruler', 14)} ${t('editor.hud.calibrating')}</span>
          <div class="hud-sep"></div>
          <button class="hud-btn danger" @click="${() => store.setUI({ calibrationMode: false, calibrationPoints: [] })}">
            ${uiIcon('close', 13)} ${t('editor.calibrate.cancel')}
          </button>
        </div>
      `;
    }

    if (this._pendingPreset) {
      const { kind, type } = this._pendingPreset;
      const label = kind === 'entity' ? t(`common.entityType.${type}`) : t(`aesthetic.type.${type}`);
      const furn = kind === 'aesthetic' ? AESTHETIC_TYPES.find((a) => a.id === type) : null;
      return html`
        <div class="canvas-hud">
          <span class="hud-badge">
            ${kind === 'entity' ? entitySpriteSvg(type, 20) : furnitureSpriteSvg(type, furn?.color || '#60a5fa', 20)}
            ${t('editor.hud.placing')}: ${label}
          </span>
          <span class="hud-hint">${t('editor.hud.placingHint')}</span>
          <button class="hud-btn danger" @click="${() => store.setActiveTool('select')}">
            ${uiIcon('close', 13)}
          </button>
        </div>
      `;
    }

    if (this._activeTool === 'room') {
      const shapes = [
        ['polygon', 'room'], ['rect', 'shapeRect'], ['circle', 'shapeCircle'], ['ellipse', 'shapeEllipse'],
      ];
      return html`
        <div class="canvas-hud">
          ${shapes.map(([id, icon]) => html`
            <button class="hud-btn ${this._roomShape === id ? 'active' : ''}"
                    title="${t(`editor.roomShape.${id}`)}"
                    @click="${() => store.setUI({ roomShape: id })}">
              ${uiIcon(icon, 14)} ${t(`editor.roomShape.${id}`)}
            </button>
          `)}
          <span class="hud-hint">${t(this._roomShape === 'polygon' ? 'editor.roomShape.polygonHint' : 'editor.roomShape.shapeHint')}</span>
        </div>
      `;
    }

    const multi = this._multiSelection || [];
    if (multi.length > 1) {
      return html`
        <div class="canvas-hud">
          <span class="hud-badge">${multi.length} ${t('editor.multi.selected')}</span>
          <div class="hud-sep"></div>
          <button class="hud-btn icon" title="${t('editor.align.left')}" @click="${() => store.alignMultiSelection('left')}">${uiIcon('alignLeft', 14)}</button>
          <button class="hud-btn icon" title="${t('editor.align.centerX')}" @click="${() => store.alignMultiSelection('centerX')}">${uiIcon('alignCenterH', 14)}</button>
          <button class="hud-btn icon" title="${t('editor.align.right')}" @click="${() => store.alignMultiSelection('right')}">${uiIcon('alignRight', 14)}</button>
          <div class="hud-sep"></div>
          <button class="hud-btn icon" title="${t('editor.align.top')}" @click="${() => store.alignMultiSelection('top')}">${uiIcon('alignTop', 14)}</button>
          <button class="hud-btn icon" title="${t('editor.align.centerY')}" @click="${() => store.alignMultiSelection('centerY')}">${uiIcon('alignCenterV', 14)}</button>
          <button class="hud-btn icon" title="${t('editor.align.bottom')}" @click="${() => store.alignMultiSelection('bottom')}">${uiIcon('alignBottom', 14)}</button>
          ${multi.length > 2 ? html`
            <div class="hud-sep"></div>
            <button class="hud-btn icon" title="${t('editor.align.distributeX')}" @click="${() => store.alignMultiSelection('distributeX')}">${uiIcon('distributeH', 14)}</button>
            <button class="hud-btn icon" title="${t('editor.align.distributeY')}" @click="${() => store.alignMultiSelection('distributeY')}">${uiIcon('distributeV', 14)}</button>
          ` : ''}
          <div class="hud-sep"></div>
          ${this._renderGroupLockButtons(multi)}
          <button class="hud-btn icon" title="${t('editor.multi.duplicateTip')}" @click="${() => store.duplicateMultiSelection()}">${uiIcon('duplicate', 14)}</button>
          <button class="hud-btn icon danger" title="${t('editor.multi.deleteTip')}" @click="${() => { store.pushHistory(); store.deleteMultiSelection(); }}">${uiIcon('trash', 14)}</button>
        </div>
      `;
    }

    const sel = this._selection;
    if (!sel) return '';

    const canRotate = sel.type !== 'room';
    return html`
      <div class="canvas-hud">
        ${sel.type === 'room' ? html`
          <button class="hud-btn ${this._editPoints ? 'active' : ''}"
                  @click="${() => store.setUI({ editPoints: !this._editPoints, subSelection: null })}">
            ${uiIcon('editPoints', 14)} ${this._editPoints ? t('editor.edit.editing') : t('editor.edit.edit')}
          </button>
          <button class="hud-btn" title="${t('editor.isolate.enterTip')}"
                  @click="${() => { store.setUI({ isolatedRoomId: sel.id, selection: null, editPoints: false }); store.clearMultiSelection(); }}">
            ${uiIcon('crosshair', 14)} ${t('editor.isolate.enter')}
          </button>
          <div class="hud-sep"></div>
        ` : ''}
        ${canRotate ? html`
          <button class="hud-btn icon" title="${t('editor.hud.rotateLeft')}" @click="${() => store.rotateSelection(-90)}">${uiIcon('rotateLeft', 14)}</button>
          <button class="hud-btn icon" title="${t('editor.hud.rotateRight')}" @click="${() => store.rotateSelection(90)}">${uiIcon('rotateRight', 14)}</button>
          <div class="hud-sep"></div>
        ` : ''}
        ${this._renderGroupLockButtons([sel])}
        <button class="hud-btn icon" title="${t('editor.layers.focus')}" @click="${() => this.focusItem(sel)}">${uiIcon('recenter', 14)}</button>
        <button class="hud-btn icon" title="${t('editor.multi.duplicateTip')}" @click="${() => store.duplicateSelection()}">${uiIcon('duplicate', 14)}</button>
        <button class="hud-btn icon danger" title="${t('editor.multi.deleteTip')}" @click="${() => { store.pushHistory(); store.deleteSelection(); }}">${uiIcon('trash', 14)}</button>
      </div>
    `;
  }

  _renderGroupLockButtons(items) {
    const objs = items.map((s) => store.selectionItem(s)).filter(Boolean);
    if (!objs.length) return '';
    const allLocked = objs.every((o) => o.locked === true);
    const shared = objs[0].group && objs.every((o) => o.group === objs[0].group) ? objs[0].group : null;
    const act = (fn) => () => { fn(); this.requestUpdate(); };
    return html`
      ${shared || objs.length > 1 ? html`
        <button class="hud-btn icon ${shared ? 'active' : ''}" title="${t(shared ? 'editor.group.ungroup' : 'editor.group.group')} (Ctrl+G)"
                @click="${act(() => store.toggleGroupSelection())}">${uiIcon(shared ? 'ungroup' : 'group', 14)}</button>
      ` : ''}
      <button class="hud-btn icon ${allLocked ? 'active' : ''}" title="${t(allLocked ? 'editor.lock.unlock' : 'editor.lock.lock')} (L)"
              @click="${act(() => store.toggleLockSelection())}">${uiIcon(allLocked ? 'lock' : 'unlock', 14)}</button>
    `;
  }

  render() {
    return html`
      <div id="canvas-container" @mousedown="${() => { if (this._ctxMenu) this._ctxMenu = null; }}"></div>
      ${this._renderIsolationBar()}
      ${this._renderHud()}
      ${this._isEmpty ? html`
        <div class="welcome-wrap">
          <div class="welcome-card">
            <div class="welcome-icon">${uiIcon('blueprint', 22)}</div>
            <div class="welcome-title">${t('editor.welcome.title')}</div>
            <div class="welcome-sub">${t('editor.welcome.subtitle')}</div>
            <div class="welcome-grid">
              <button class="welcome-btn primary" @click="${() => store.setActiveTool('room')}">
                ${uiIcon('room', 15)} ${t('editor.welcome.drawRoom')}
              </button>
              <button class="welcome-btn accent" @click="${() => document.dispatchEvent(new CustomEvent('editor-load-template', { detail: { id: 'demo_house' } }))}">
                ${uiIcon('sparkles', 15)} ${t('editor.welcome.loadDemo')}
              </button>
              <button class="welcome-btn" @click="${() => document.dispatchEvent(new CustomEvent('editor-open-import'))}">
                ${uiIcon('import', 15)} ${t('editor.welcome.importFile')}
              </button>
              <button class="welcome-btn" @click="${this._uploadBgFromWelcome}">
                ${uiIcon('image', 15)} ${t('editor.welcome.uploadBg')}
              </button>
            </div>
          </div>
        </div>
      ` : ''}
      ${this._ctxMenu ? html`
        <div class="ctx-menu" style="left:${this._ctxMenu.x}px; top:${this._ctxMenu.y}px" @click="${(e) => e.stopPropagation()}">
          ${this._selection ? html`
            ${this._selection.type === 'room' ? html`
              <button class="ctx-item" @click="${() => { store.setUI({ editPoints: !this._editPoints }); this._ctxMenu = null; }}">
                ${uiIcon('editPoints', 14)} ${t('editor.edit.edit')} <span class="ctx-kbd">R</span>
              </button>
            ` : html`
              <button class="ctx-item" @click="${() => { store.rotateSelection(90); this._ctxMenu = null; }}">
                ${uiIcon('rotateRight', 14)} ${t('editor.hud.rotateRight')} <span class="ctx-kbd">R</span>
              </button>
            `}
            <button class="ctx-item" @click="${() => { store.duplicateSelection(); this._ctxMenu = null; }}">
              ${uiIcon('duplicate', 14)} ${t('editor.multi.duplicate')} <span class="ctx-kbd">Ctrl+D</span>
            </button>
            <button class="ctx-item" @click="${() => { this.focusItem(this._selection); this._ctxMenu = null; }}">
              ${uiIcon('recenter', 14)} ${t('editor.layers.focus')}
            </button>
            <div class="ctx-sep"></div>
            <button class="ctx-item danger" @click="${() => { store.pushHistory(); store.deleteSelection(); this._ctxMenu = null; }}">
              ${uiIcon('trash', 14)} ${t('editor.props.delete')} <span class="ctx-kbd">Del</span>
            </button>
          ` : html`
            <button class="ctx-item" @click="${() => { store.setActiveTool('room'); this._ctxMenu = null; }}">
              ${uiIcon('room', 14)} ${t('editor.tool.room')} <span class="ctx-kbd">2</span>
            </button>
            <button class="ctx-item" @click="${() => { this.fitContent(); this._ctxMenu = null; }}">
              ${uiIcon('fit', 14)} ${t('editor.status.fit')} <span class="ctx-kbd">F</span>
            </button>
            <button class="ctx-item" @click="${() => { this.recenterOrigin(); this._ctxMenu = null; }}">
              ${uiIcon('recenter', 14)} ${t('editor.status.recenter')}
            </button>
          `}
        </div>
      ` : ''}
    `;
  }

  firstUpdated() {
    const container = this.renderRoot.getElementById('canvas-container');
    this._container = container;

    this.stage = new Konva.Stage({
      container,
      width: container.clientWidth || 800,
      height: container.clientHeight || 600,
      draggable: false,
    });

    // Apply persisted zoom/pan if restored from autosave
    const initUI = store.getState().ui;
    if (initUI.zoom && initUI.zoom !== 1) {
      this.stage.scale({ x: initUI.zoom, y: initUI.zoom });
    }
    if (initUI.pan && (initUI.pan.x || initUI.pan.y)) {
      this.stage.position({ x: initUI.pan.x, y: initUI.pan.y });
    }

    // Layer 1: Grid
    this.gridLayer = new GridLayer(this.stage);

    // Layer 2: Background image
    this.backgroundImageLayer = new BackgroundImageLayer(this.stage);

    // Layer 3: Content
    this.contentLayer = new Konva.Layer();
    this.stage.add(this.contentLayer);
    this.roomLayer = new RoomLayer(this.contentLayer);
    this.doorLayer = new DoorLayer(this.contentLayer);
    this.windowLayer = new WindowLayer(this.contentLayer);

    // Room isolation mask sits between content and handles
    this.isolationLayer = new IsolationLayer(this.stage);

    // Layer 4: Handles (on top of content — holds room handles and aesthetic Transformer)
    this.handlesLayer = new Konva.Layer();
    this.stage.add(this.handlesLayer);
    this.roomLayer.setHandlesLayer(this.handlesLayer);

    this.aestheticLayer = new AestheticLayer(this.contentLayer, this.handlesLayer);
    this.entityLayer = new EntityLayer(this.contentLayer);
    this.lengthHandles = new LengthHandles(this.stage, this.handlesLayer);

    // Layer 5: Marquee overlay
    this.marqueeLayer = new Konva.Layer();
    this.marqueeLayer.listening(false);
    this.stage.add(this.marqueeLayer);

    // Layer 6: Calibration overlay
    this.calibrationLayer = new Konva.Layer();
    this.calibrationLayer.listening(false);
    this.stage.add(this.calibrationLayer);

    // Tools
    this.roomTool = new RoomTool(this.stage, this.contentLayer);
    this.selectTool = new SelectTool(this.stage, this.contentLayer, this.marqueeLayer);
    this.doorTool = new DoorTool(this.stage, this.contentLayer);
    this.windowTool = new WindowTool(this.stage, this.contentLayer);
    this.entityTool = new EntityTool(this.stage, this.contentLayer, this.marqueeLayer);
    this.aestheticTool = new AestheticTool(this.stage, this.marqueeLayer);

    this.switchTool(null);

    // Room isolation: double-click a room to focus it, double-click outside (or Esc) to leave
    this.stage.on('dblclick', (e) => {
      const ui = store.getState().ui;
      if (e.evt.button !== 0 || ui.activeTool !== 'select' || ui.editPoints) return;
      const pos = stageToContent(this.stage);
      const rooms = store.getState().config.rooms;
      const room = pos && findContainingRoom(rooms, pos);
      if (ui.isolatedRoomId) {
        if (!room || room.id !== ui.isolatedRoomId) store.setUI({ isolatedRoomId: null });
      } else if (room) {
        store.setUI({ isolatedRoomId: room.id, selection: null, subSelection: null });
        store.clearMultiSelection();
      }
    });

    let currentToolName = store.getState().ui.activeTool;
    let currentIsolation = store.getState().ui.isolatedRoomId || null;
    this._onToolStoreChange = (e) => {
      if (e.detail?.type === 'ui') {
        const iso = store.getState().ui.isolatedRoomId || null;
        if (iso !== currentIsolation) {
          currentIsolation = iso;
          if (iso) this.focusItem({ type: 'room', id: iso });
        }
        const newTool = store.getState().ui.activeTool;
        if (newTool !== currentToolName) {
          currentToolName = newTool;
          this.switchTool(newTool);
        }
        this._updateCalibrationLine();
      }
      if (e.detail?.type === 'ui' || e.detail?.type === 'config') {
        this._syncOverlayState();
      }
    };
    store.addEventListener('change', this._onToolStoreChange);

    if (history.getUndoCount() === 0) {
      history.pushState(store.getState().config);
    }

    let lastConfig = JSON.stringify(store.getState().config);
    this._onHistoryStoreChange = (e) => {
      if (e.detail?.type === 'config') {
        const newConfig = JSON.stringify(store.getState().config);
        if (e.detail.fromHistory) {
          lastConfig = newConfig;
          return;
        }
        if (store.consumeHistoryCheckpoint()) {
          lastConfig = newConfig;
          return;
        }
        if (newConfig !== lastConfig) {
          history.pushState(JSON.parse(lastConfig));
          store.updateHistoryUI();
          lastConfig = newConfig;
        }
      }
    };
    store.addEventListener('change', this._onHistoryStoreChange);

    // Track mouse position in content space (cm)
    this._handleMouseMove = (e) => {
      const rect = container.getBoundingClientRect();
      const sx = this.stage.scaleX() || 1;
      const sy = this.stage.scaleY() || 1;
      const cx = (e.clientX - rect.left - this.stage.x()) / sx;
      const cy = (e.clientY - rect.top - this.stage.y()) / sy;
      store.setMousePos({ x: Math.round(cx), y: Math.round(cy) });
    };
    container.addEventListener('mousemove', this._handleMouseMove);

    // Zoom with scroll (toward pointer)
    this._handleWheel = (e) => {
      e.preventDefault();
      if (e.altKey) {
        const step = (store.getState().ui.angleSnap || 15) * Math.sign(e.deltaY || e.deltaX);
        const ui = store.getState().ui;
        if (ui.pendingPreset?.kind === 'aesthetic') {
          this.aestheticTool._ghostRot = (((this.aestheticTool._ghostRot + step) % 360) + 360) % 360;
          const rect = container.getBoundingClientRect();
          this.aestheticTool._updateGhost({
            x: (e.clientX - rect.left - this.stage.x()) / this.stage.scaleX(),
            y: (e.clientY - rect.top - this.stage.y()) / this.stage.scaleY(),
          });
        } else {
          store.rotateSelection(step);
        }
        return;
      }
      const scaleBy = 1.1;
      const oldScale = this.stage.scaleX();
      const newScale = e.deltaY < 0 ? oldScale * scaleBy : oldScale / scaleBy;
      if (newScale >= 0.05 && newScale <= 10) {
        const rect = container.getBoundingClientRect();
        const pointerX = e.clientX - rect.left;
        const pointerY = e.clientY - rect.top;
        const mousePointTo = {
          x: (pointerX - this.stage.x()) / oldScale,
          y: (pointerY - this.stage.y()) / oldScale,
        };
        this.stage.scale({ x: newScale, y: newScale });
        this.stage.x(pointerX - mousePointTo.x * newScale);
        this.stage.y(pointerY - mousePointTo.y * newScale);
        store.setUI({ zoom: newScale, pan: { x: this.stage.x(), y: this.stage.y() } });
        this.stage.batchDraw();
      }
    };
    container.addEventListener('wheel', this._handleWheel, { passive: false });

    // Pan: middle mouse, right-click drag, or Space+left-click drag.
    // Short right-click without drag (< 4px) opens the smart context menu!
    let isPanning = false;
    let lastPos = null;
    let panStartPos = null;
    let panButton = null;
    let spaceDown = false;

    this._handleKeyDown = (e) => { if (e.code === 'Space' && !e.repeat) spaceDown = true; };
    this._handleKeyUp = (e) => { if (e.code === 'Space') spaceDown = false; };
    document.addEventListener('keydown', this._handleKeyDown);
    document.addEventListener('keyup', this._handleKeyUp);
    this._handleTraceRoom = (e) => this._traceRoomAt(e.detail);
    document.addEventListener('editor-trace-room', this._handleTraceRoom);

    this._handleContextMenu = (e) => e.preventDefault();
    container.addEventListener('contextmenu', this._handleContextMenu);

    this.stage.on('mousedown', (e) => {
      const btn = e.evt.button;
      if (btn === 1 || btn === 2 || (btn === 0 && spaceDown)) {
        isPanning = true;
        panButton = btn;
        lastPos = { x: e.evt.clientX, y: e.evt.clientY };
        panStartPos = { x: e.evt.clientX, y: e.evt.clientY };
        container.style.cursor = 'grabbing';
        e.evt.preventDefault();
      }
    });

    this.stage.on('mousemove', (e) => {
      if (isPanning && lastPos) {
        const dx = e.evt.clientX - lastPos.x;
        const dy = e.evt.clientY - lastPos.y;
        this.stage.x(this.stage.x() + dx);
        this.stage.y(this.stage.y() + dy);
        lastPos = { x: e.evt.clientX, y: e.evt.clientY };
        store.setUI({ pan: { x: this.stage.x(), y: this.stage.y() } });
        this.stage.batchDraw();
      }
    });

    // Listen on window so releasing mouse outside canvas never leaves panning stuck
    this._handleWindowMouseUp = (e) => {
      if (isPanning) {
        if (panButton === 2 && panStartPos) {
          const moved = Math.hypot((e.clientX ?? 0) - panStartPos.x, (e.clientY ?? 0) - panStartPos.y);
          if (moved < 4) {
            const rect = container.getBoundingClientRect();
            const mx = Math.max(8, Math.min(rect.width - 190, e.clientX - rect.left));
            const my = Math.max(8, Math.min(rect.height - 180, e.clientY - rect.top));
            this._ctxMenu = { x: mx, y: my };
          }
        }
        isPanning = false;
        panButton = null;
        panStartPos = null;
        container.style.cursor = 'default';
      }
    };
    window.addEventListener('mouseup', this._handleWindowMouseUp);

    // ResizeObserver keeps stage aligned with layout changes
    this._resizeObserver = new ResizeObserver(() => {
      if (!container.clientWidth || !container.clientHeight) return;
      this.stage.width(container.clientWidth);
      this.stage.height(container.clientHeight);
      this.gridLayer.draw();
      this.stage.batchDraw();
    });
    this._resizeObserver.observe(container);

    // Drag & drop: sprites from catalog OR file import (YAML, DXF, SVG, SH3D)
    this._dropOverlay = null;
    const clientToContent = (e) => {
      const rect = container.getBoundingClientRect();
      return {
        x: (e.clientX - rect.left - this.stage.x()) / (this.stage.scaleX() || 1),
        y: (e.clientY - rect.top - this.stage.y()) / (this.stage.scaleY() || 1),
      };
    };
    const clearDropGhosts = () => {
      this.aestheticTool._clearGhost();
      this.entityTool._clearGhost();
    };
    this._handleDragOver = (e) => {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
      if (e.dataTransfer.types?.includes('application/x-floorplan-sprite')) {
        // Payload is unreadable during dragover; the sprite panel armed the preset on dragstart
        const kind = store.getState().ui.pendingPreset?.kind;
        if (kind === 'aesthetic') this.aestheticTool._updateGhost(clientToContent(e));
        else if (kind === 'entity') this.entityTool._updateGhost(clientToContent(e));
        return;
      }
      if (!this._dropOverlay) {
        this._dropOverlay = document.createElement('div');
        Object.assign(this._dropOverlay.style, {
          position: 'absolute', inset: '0', background: 'rgba(59,130,246,0.15)',
          border: '3px dashed #3b82f6', borderRadius: '8px',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          color: '#3b82f6', fontSize: '18px', fontWeight: '600',
          pointerEvents: 'none', zIndex: '100',
        });
        this._dropOverlay.textContent = t('editor.toolbar.import');
        container.style.position = 'relative';
        container.appendChild(this._dropOverlay);
      }
    };
    this._handleDragLeave = (e) => {
      // dragleave also fires when crossing into child nodes; only clear when leaving the container
      if (!container.contains(e.relatedTarget)) clearDropGhosts();
      if (this._dropOverlay) {
        this._dropOverlay.remove();
        this._dropOverlay = null;
      }
    };
    this._handleDrop = async (e) => {
      e.preventDefault();
      if (this._dropOverlay) {
        this._dropOverlay.remove();
        this._dropOverlay = null;
      }

      // 1. Sprite drag-and-drop from catalog
      const spritePayload = e.dataTransfer.getData('application/x-floorplan-sprite');
      if (spritePayload) {
        clearDropGhosts();
        let placed = false;
        try {
          const { kind, type } = JSON.parse(spritePayload);
          const pos = clientToContent(e);
          const room = findContainingRoom(store.getState().config.rooms, pos);
          if (room && kind === 'aesthetic' && !store.getState().ui.layerLocked?.aesthetics) {
            const typeInfo = AESTHETIC_TYPES.find((a) => a.id === type);
            if (typeInfo) {
              this.aestheticTool.placeAesthetic(pos, room, typeInfo, { rot: this.aestheticTool._ghostRot });
              placed = true;
            }
          } else if (room && kind === 'entity' && !store.getState().ui.layerLocked?.entities) {
            this.entityTool.placeEntity(pos, room, type);
            placed = true;
          }
        } catch {
          // Ignore malformed sprite drop
        }
        // Outside any room (the ghost was red): disarm instead of leaving the tool armed
        if (!placed) store.setUI({ activeTool: 'select', pendingPreset: null });
        return;
      }

      // 2. File import drop
      const file = e.dataTransfer.files?.[0];
      if (!file) return;
      try {
        const result = await importFile(file);
        if (result.config) {
          const c = result.config;
          const summary = [
            `${c.rooms?.length || 0} rooms`,
            `${c.doors?.length || 0} doors`,
            `${c.windows?.length || 0} windows`,
            `${c.entities?.length || 0} entities`,
          ].join(', ');
          const warnings = result.errors?.length
            ? `\n\nWarnings (${result.errors.length}):\n• ${result.errors.join('\n• ')}`
            : '';
          store.setUI({
            importPending: { file: file.name, result, summary, warnings },
          });
        } else {
          alert(`${t('editor.import.parseFailed')} ${result.errors?.[0] || t('editor.import.unknownError')}`);
        }
      } catch (err) {
        alert(`${t('editor.import.error')} ${err.message}`);
      }
    };
    container.addEventListener('dragover', this._handleDragOver);
    container.addEventListener('dragleave', this._handleDragLeave);
    container.addEventListener('drop', this._handleDrop);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this._resizeObserver?.disconnect();
    if (this._onToolStoreChange) store.removeEventListener('change', this._onToolStoreChange);
    if (this._onHistoryStoreChange) store.removeEventListener('change', this._onHistoryStoreChange);
    if (this._container) {
      this._container.removeEventListener('mousemove', this._handleMouseMove);
      this._container.removeEventListener('wheel', this._handleWheel);
      this._container.removeEventListener('contextmenu', this._handleContextMenu);
      this._container.removeEventListener('dragover', this._handleDragOver);
      this._container.removeEventListener('dragleave', this._handleDragLeave);
      this._container.removeEventListener('drop', this._handleDrop);
    }
    document.removeEventListener('keydown', this._handleKeyDown);
    document.removeEventListener('keyup', this._handleKeyUp);
    document.removeEventListener('editor-trace-room', this._handleTraceRoom);
    window.removeEventListener('mouseup', this._handleWindowMouseUp);

    this.roomTool?.deactivate();
    this.selectTool?.deactivate();
    this.doorTool?.deactivate();
    this.windowTool?.deactivate();
    this.entityTool?.deactivate();
    this.aestheticTool?.deactivate();

    this.gridLayer?.destroy();
    this.backgroundImageLayer?.destroy();
    this.roomLayer?.destroy();
    this.doorLayer?.destroy();
    this.windowLayer?.destroy();
    this.aestheticLayer?.destroy();
    this.entityLayer?.destroy();
    this.isolationLayer?.destroy();
    this.lengthHandles?.destroy();
    this.stage?.destroy();
    this.stage = null;
  }

  _zoomBy(factor) {
    if (!this.stage) return;
    const oldScale = this.stage.scaleX();
    const newScale = Math.max(0.05, Math.min(10, oldScale * factor));
    if (newScale === oldScale) return;
    // Zoom toward viewport center instead of (0, 0)
    const cx = this.stage.width() / 2;
    const cy = this.stage.height() / 2;
    const centerContent = {
      x: (cx - this.stage.x()) / oldScale,
      y: (cy - this.stage.y()) / oldScale,
    };
    this.stage.scale({ x: newScale, y: newScale });
    this.stage.x(cx - centerContent.x * newScale);
    this.stage.y(cy - centerContent.y * newScale);
    store.setUI({ zoom: newScale, pan: { x: this.stage.x(), y: this.stage.y() } });
    this.stage.batchDraw();
  }

  zoomIn() {
    this._zoomBy(1.25);
  }

  zoomOut() {
    this._zoomBy(1 / 1.25);
  }

  fitContent() {
    if (!this.stage) return;
    const config = store.getState().config;
    const allPts = config.rooms.flatMap((r) => r.points);
    if (allPts.length === 0) return;
    const xs = allPts.map((p) => p[0]);
    const ys = allPts.map((p) => p[1]);
    const minX = Math.min(...xs), maxX = Math.max(...xs);
    const minY = Math.min(...ys), maxY = Math.max(...ys);
    const w = maxX - minX || 100;
    const h = maxY - minY || 100;
    const cw = this.stage.width();
    const ch = this.stage.height();
    const pad = 60;
    const scale = Math.min((cw - pad * 2) / w, (ch - pad * 2) / h, 5);
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    this.stage.scale({ x: scale, y: scale });
    this.stage.x(cw / 2 - cx * scale);
    this.stage.y(ch / 2 - cy * scale);
    store.setUI({ zoom: scale, pan: { x: this.stage.x(), y: this.stage.y() } });
    this.stage.batchDraw();
  }

  /**
   * Center & zoom the canvas viewport onto a specific room, door, window, entity, or furniture item.
   */
  focusItem(item) {
    if (!this.stage || !item) return;
    const cfg = store.getState().config;
    const roomOrigin = (roomId) => {
      const r = cfg.rooms?.find((rm) => rm.id === roomId);
      if (!r?.points?.length) return { ox: 0, oz: 0 };
      return {
        ox: Math.min(...r.points.map((p) => p[0])),
        oz: Math.min(...r.points.map((p) => p[1])),
      };
    };

    let cx = null;
    let cy = null;
    let span = 220;

    if (item.type === 'room') {
      const r = cfg.rooms?.find((rm) => rm.id === item.id);
      if (r?.points?.length) {
        const xs = r.points.map((p) => p[0]);
        const ys = r.points.map((p) => p[1]);
        cx = (Math.min(...xs) + Math.max(...xs)) / 2;
        cy = (Math.min(...ys) + Math.max(...ys)) / 2;
        span = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys), 180) * 1.4;
      }
    } else if (item.type === 'door' && cfg.doors?.[item.index]) {
      cx = cfg.doors[item.index].x;
      cy = cfg.doors[item.index].z;
    } else if (item.type === 'window' && cfg.windows?.[item.index]) {
      cx = cfg.windows[item.index].x;
      cy = cfg.windows[item.index].z;
    } else if (item.type === 'entity') {
      const e = cfg.entities?.[item.index] || cfg.entities?.find((en) => en.entity_id === item.id);
      if (e) {
        const { ox, oz } = e.room ? roomOrigin(e.room) : { ox: 0, oz: 0 };
        cx = ox + (e.x ?? 0);
        cy = oz + (e.z ?? 0);
      }
    } else if (item.type === 'aesthetic') {
      const a = (cfg.aesthetics || []).find((it) => it.id === item.id);
      if (a) {
        const { ox, oz } = a.room ? roomOrigin(a.room) : { ox: 0, oz: 0 };
        cx = ox + (a.x ?? 0);
        cy = oz + (a.z ?? 0);
        span = Math.max(a.w || 100, a.d || 100, 180) * 2.2;
      }
    }

    if (cx === null || cy === null) return;
    const cw = this.stage.width();
    const ch = this.stage.height();
    const scale = Math.max(0.5, Math.min(3.0, Math.min(cw, ch) / span));
    this.stage.scale({ x: scale, y: scale });
    this.stage.x(cw / 2 - cx * scale);
    this.stage.y(ch / 2 - cy * scale);
    store.setUI({ zoom: scale, pan: { x: this.stage.x(), y: this.stage.y() } });
    this.stage.batchDraw();
  }

  exportPng() {
    if (!this.stage) return;
    const gridVisible = this.gridLayer?.group?.visible();
    this.gridLayer?.group?.visible(false);
    this.calibrationLayer?.visible(false);
    this.stage.batchDraw();

    const dataUrl = this.stage.toDataURL({ pixelRatio: 2, mimeType: 'image/png' });

    this.gridLayer?.group?.visible(gridVisible ?? true);
    this.calibrationLayer?.visible(true);
    this.stage.batchDraw();

    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = 'floorplan.png';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  recenterOrigin() {
    const config = store.getState().config;
    const allPts = config.rooms.flatMap((r) => r.points);
    if (allPts.length === 0) return;
    const xs = allPts.map((p) => p[0]);
    const ys = allPts.map((p) => p[1]);
    const minX = Math.min(...xs);
    const minY = Math.min(...ys);
    if (minX === 0 && minY === 0) return;
    const dx = -minX;
    const dy = -minY;
    const rooms = config.rooms.map((r) => ({
      ...r,
      points: r.points.map((p) => [p[0] + dx, p[1] + dy]),
    }));
    const doors = config.doors.map((d) => ({ ...d, x: d.x + dx, z: d.z + dy }));
    const windows = config.windows.map((w) => ({ ...w, x: w.x + dx, z: w.z + dy }));
    // Shift exterior entities (room == null) as well; room-relative entities & aesthetics shift with their room
    const entities = config.entities.map((e) =>
      !e.room && typeof e.x === 'number' && typeof e.z === 'number'
        ? { ...e, x: e.x + dx, z: e.z + dy }
        : e
    );
    store.pushHistory();
    store.setConfig({ rooms, doors, windows, entities });
    this.fitContent();
  }

  _updateCalibrationLine() {
    this.calibrationLayer?.destroyChildren();
    const ui = store.getState().ui;
    if (!ui.calibrationMode || !ui.calibrationPoints?.length) {
      this.calibrationLayer?.batchDraw();
      return;
    }
    const points = ui.calibrationPoints;
    const flat = points.length === 2
      ? [points[0].x, points[0].y, points[1].x, points[1].y]
      : [points[0].x, points[0].y, points[0].x, points[0].y];
    const invScale = 1 / Math.max(this.stage?.scaleX?.() || 1, 0.2);
    const line = new Konva.Line({
      points: flat,
      stroke: '#03a9f4',
      strokeWidth: 3 * invScale,
      lineCap: 'round',
      lineJoin: 'round',
    });
    this.calibrationLayer.add(line);
    this.calibrationLayer.batchDraw();
  }

  switchTool(toolName) {
    this.roomTool?.deactivate();
    this.selectTool?.deactivate();
    this.doorTool?.deactivate();
    this.windowTool?.deactivate();
    this.entityTool?.deactivate();
    this.aestheticTool?.deactivate();

    if (this._container) {
      const isDrawTool = ['room', 'door', 'window', 'entity', 'aesthetic'].includes(toolName);
      this._container.style.cursor = isDrawTool ? 'crosshair' : 'default';
    }

    switch (toolName) {
      case 'room':
        this.roomTool?.activate();
        break;
      case 'door':
        this.doorTool?.activate();
        break;
      case 'window':
        this.windowTool?.activate();
        break;
      case 'entity':
        this.entityTool?.activate();
        break;
      case 'aesthetic':
        this.aestheticTool?.activate();
        break;
      case 'select':
      default:
        this.selectTool?.activate();
        break;
    }
  }
}

if (!customElements.get('editor-canvas')) {
  customElements.define('editor-canvas', EditorCanvas);
}
