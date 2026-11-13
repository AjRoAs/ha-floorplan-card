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

export class EditorCanvas extends LitElement {
  static styles = css`
    :host { display: block; width: 100%; height: 100%; position: relative; }
    #canvas-container { width: 100%; height: 100%; background: #1a1a1a; }
  `;

  render() {
    // Use light DOM for Konva canvas (events don't work in Shadow DOM)
    return html`<div id="canvas-container"></div>`;
  }

  firstUpdated() {
    const container = this.renderRoot.getElementById('canvas-container');

    // Create stage
    this.stage = new Konva.Stage({
      container: container,
      width: container.clientWidth,
      height: container.clientHeight,
      draggable: false
    });

    // Layer 1: Grid (non-interactive, listening: false for performance)
    this.gridLayer = new GridLayer(this.stage);

    // Layer 2: Background image (between grid and content, non-interactive when locked)
    this.backgroundImageLayer = new BackgroundImageLayer(this.stage);

    // Layer 3: Content (rooms, doors, windows, entities share one layer via Groups)
    this.contentLayer = new Konva.Layer();
    this.stage.add(this.contentLayer);
    this.roomLayer = new RoomLayer(this.contentLayer);
    this.doorLayer = new DoorLayer(this.contentLayer);
    this.windowLayer = new WindowLayer(this.contentLayer);
    this.aestheticLayer = new AestheticLayer(this.contentLayer);
    this.entityLayer = new EntityLayer(this.contentLayer);

    // Layer 3: Handles (draggable vertex/wall handles on top)
    this.handlesLayer = new Konva.Layer();
    this.stage.add(this.handlesLayer);
    this.roomLayer.setHandlesLayer(this.handlesLayer);

    // Layer 4: Marquee overlay (selection rectangle)
    this.marqueeLayer = new Konva.Layer();
    this.marqueeLayer.listening(false);
    this.stage.add(this.marqueeLayer);

    // Layer 4: Calibration line overlay (when calibrating scale)
    this.calibrationLayer = new Konva.Layer();
    this.calibrationLayer.listening(false);
    this.stage.add(this.calibrationLayer);

    // Create tools (they add temp shapes to the content layer)
    this.roomTool = new RoomTool(this.stage, this.contentLayer);
    this.selectTool = new SelectTool(this.stage, this.contentLayer, this.marqueeLayer);
    this.doorTool = new DoorTool(this.stage, this.contentLayer);
    this.windowTool = new WindowTool(this.stage, this.contentLayer);
    this.entityTool = new EntityTool(this.stage, this.contentLayer);
    this.aestheticTool = new AestheticTool(this.stage);

    // Activate default tool (select is functional but not visually active)
    this.switchTool(null);

    // Listen for tool changes and calibration overlay
    // IMPORTANT: only call switchTool when activeTool actually changes — calling it on
    // every UI update (e.g. store.setUI({ subSelection: null })) would deactivate the
    // current tool mid-gesture, destroying marquee state in the same synchronous tick.
    let _currentToolName = store.getState().ui.activeTool;
    store.addEventListener('change', (e) => {
      if (e.detail.type === 'ui') {
        const newTool = store.getState().ui.activeTool;
        if (newTool !== _currentToolName) {
          _currentToolName = newTool;
          this.switchTool(newTool);
        }
        this._updateCalibrationLine();
      }
    });

    // Push initial history state
    history.pushState(store.getState().config);

    // Listen for config changes to push history
    let lastConfig = JSON.stringify(store.getState().config);
    store.addEventListener('change', (e) => {
      if (e.detail.type === 'config') {
        const newConfig = JSON.stringify(store.getState().config);
        // undo/redo manage the stacks themselves — re-pushing here would wipe the
        // redo stack (pushState clears it). Just resync our baseline and skip.
        if (e.detail.fromHistory) {
          lastConfig = newConfig;
          return;
        }
        // Edits made through store.pushHistory() (tools, etc.) already recorded the
        // pre-change snapshot, so don't record it twice.
        if (store.consumeHistoryCheckpoint()) {
          lastConfig = newConfig;
          return;
        }
        if (newConfig !== lastConfig) {
          // Record the snapshot from *before* this change so the first undo reverts
          // it (the post-change state is already live on screen).
          history.pushState(JSON.parse(lastConfig));
          // Refresh undo/redo button state so they enable after an edit.
          store.updateHistoryUI();
          lastConfig = newConfig;
        }
      }
    });

    // Track mouse position in content space (cm)
    this._handleMouseMove = (e) => {
      const rect = container.getBoundingClientRect();
      const sx = this.stage.scaleX();
      const sy = this.stage.scaleY();
      const cx = (e.clientX - rect.left - this.stage.x()) / sx;
      const cy = (e.clientY - rect.top - this.stage.y()) / sy;
      store.setMousePos({ x: Math.round(cx), y: Math.round(cy) });
    };
    container.addEventListener('mousemove', this._handleMouseMove);

    // Zoom with scroll (zoom toward pointer)
    container.addEventListener('wheel', (e) => {
      e.preventDefault();
      const scaleBy = 1.1;
      const oldScale = this.stage.scaleX();
      const newScale = e.deltaY < 0 ? oldScale * scaleBy : oldScale / scaleBy;
      if (newScale >= 0.1 && newScale <= 10) {
        const rect = container.getBoundingClientRect();
        const pointerX = e.clientX - rect.left;
        const pointerY = e.clientY - rect.top;
        const mousePointTo = {
          x: (pointerX - this.stage.x()) / oldScale,
          y: (pointerY - this.stage.y()) / oldScale
        };
        this.stage.scale({ x: newScale, y: newScale });
        this.stage.x(pointerX - mousePointTo.x * newScale);
        this.stage.y(pointerY - mousePointTo.y * newScale);
        store.setUI({ zoom: newScale, pan: { x: this.stage.x(), y: this.stage.y() } });
        this.stage.batchDraw();
      }
    });

    // Pan: middle mouse, right-click drag, or Space+left-click drag
    let isPanning = false;
    let lastPos = null;
    let spaceDown = false;

    this._handleKeyDown = (e) => { if (e.code === 'Space' && !e.repeat) { spaceDown = true; } };
    this._handleKeyUp = (e) => { if (e.code === 'Space') { spaceDown = false; } };
    document.addEventListener('keydown', this._handleKeyDown);
    document.addEventListener('keyup', this._handleKeyUp);

    // Disable context menu on canvas so right-click can pan
    this._handleContextMenu = (e) => e.preventDefault();
    container.addEventListener('contextmenu', this._handleContextMenu);

    this.stage.on('mousedown', (e) => {
      const btn = e.evt.button;
      if (btn === 1 || btn === 2 || (btn === 0 && spaceDown)) {
        isPanning = true;
        lastPos = { x: e.evt.clientX, y: e.evt.clientY };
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

    this.stage.on('mouseup', () => {
      isPanning = false;
      container.style.cursor = 'default';
    });

    // Resize handler — ResizeObserver reacts to sidebar drag, window resize, etc.
    this._resizeObserver = new ResizeObserver(() => {
      this.stage.width(container.clientWidth);
      this.stage.height(container.clientHeight);
      // Grid lines span the visible area, which depends on stage size — regenerate
      // them so the grid keeps filling the canvas after a resize.
      this.gridLayer.draw();
      this.stage.batchDraw();
    });
    this._resizeObserver.observe(container);

    // Drag & drop YAML import
    this._dropOverlay = null;
    container.addEventListener('dragover', (e) => {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
      if (!this._dropOverlay) {
        this._dropOverlay = document.createElement('div');
        Object.assign(this._dropOverlay.style, {
          position: 'absolute', inset: '0', background: 'rgba(59,130,246,0.15)',
          border: '3px dashed #3b82f6', borderRadius: '8px',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          color: '#3b82f6', fontSize: '18px', fontWeight: '600',
          pointerEvents: 'none', zIndex: '100'
        });
        this._dropOverlay.textContent = 'Drop YAML file here';
        container.style.position = 'relative';
        container.appendChild(this._dropOverlay);
      }
    });
    container.addEventListener('dragleave', () => {
      if (this._dropOverlay) { this._dropOverlay.remove(); this._dropOverlay = null; }
    });
    container.addEventListener('drop', async (e) => {
      e.preventDefault();
      if (this._dropOverlay) { this._dropOverlay.remove(); this._dropOverlay = null; }
      const file = e.dataTransfer.files[0];
      if (!file || (!file.name.endsWith('.yaml') && !file.name.endsWith('.yml'))) return;
      try {
        const text = await file.text();
        const { yamlToConfig } = await import('../utils/yaml-parser.js');
        const result = yamlToConfig(text);
        if (result.config) {
          const c = result.config;
          const summary = [
            `${c.rooms?.length || 0} rooms`,
            `${c.doors?.length || 0} doors`,
            `${c.windows?.length || 0} windows`,
            `${c.entities?.length || 0} entities`
          ].join(', ');
          const warnings = result.errors?.length
            ? `\n\nWarnings (${result.errors.length}):\n• ${result.errors.join('\n• ')}`
            : '';
          store.setUI({
            importPending: { file: file.name, result, summary, warnings }
          });
        } else {
          alert('Could not parse YAML: ' + (result.errors?.[0] || 'Unknown error'));
        }
      } catch (err) {
        alert('Error importing: ' + err.message);
      }
    });
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    if (this._resizeObserver) this._resizeObserver.disconnect();
    const container = this.shadowRoot?.querySelector('.canvas-container');
    if (container) {
      container.removeEventListener('mousemove', this._handleMouseMove);
      container.removeEventListener('contextmenu', this._handleContextMenu);
    }
    document.removeEventListener('keydown', this._handleKeyDown);
    document.removeEventListener('keyup', this._handleKeyUp);
  }

  zoomIn() {
    const s = this.stage.scaleX() * 1.25;
    if (s <= 10) {
      this.stage.scale({ x: s, y: s });
      store.setUI({ zoom: s });
      this.stage.batchDraw();
    }
  }

  zoomOut() {
    const s = this.stage.scaleX() / 1.25;
    if (s >= 0.05) {
      this.stage.scale({ x: s, y: s });
      store.setUI({ zoom: s });
      this.stage.batchDraw();
    }
  }

  fitContent() {
    const config = store.getState().config;
    const allPts = config.rooms.flatMap(r => r.points);
    if (allPts.length === 0) return;
    const xs = allPts.map(p => p[0]);
    const ys = allPts.map(p => p[1]);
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

  exportPng() {
    if (!this.stage) return;
    // Temporarily hide grid and calibration overlays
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
    const allPts = config.rooms.flatMap(r => r.points);
    if (allPts.length === 0) return;
    const xs = allPts.map(p => p[0]);
    const ys = allPts.map(p => p[1]);
    const minX = Math.min(...xs);
    const minY = Math.min(...ys);
    if (minX === 0 && minY === 0) return;
    const dx = -minX;
    const dy = -minY;
    const rooms = config.rooms.map(r => ({
      ...r,
      points: r.points.map(p => [p[0] + dx, p[1] + dy])
    }));
    const doors = config.doors.map(d => ({ ...d, x: d.x + dx, z: d.z + dy }));
    const windows = config.windows.map(w => ({ ...w, x: w.x + dx, z: w.z + dy }));
    store.setConfig({ rooms, doors, windows });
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
    const line = new Konva.Line({
      points: flat,
      stroke: '#03a9f4',
      strokeWidth: 3,
      lineCap: 'round',
      lineJoin: 'round'
    });
    this.calibrationLayer.add(line);
    this.calibrationLayer.batchDraw();
  }

  switchTool(toolName) {
    // Deactivate all tools
    this.roomTool.deactivate();
    this.selectTool.deactivate();
    this.doorTool.deactivate();
    this.windowTool.deactivate();
    this.entityTool.deactivate();
    this.aestheticTool.deactivate();

    // Activate selected tool
    switch (toolName) {
      case 'room':
        this.roomTool.activate();
        break;
      case 'door':
        this.doorTool.activate();
        break;
      case 'window':
        this.windowTool.activate();
        break;
      case 'entity':
        this.entityTool.activate();
        break;
      case 'aesthetic':
        this.aestheticTool.activate();
        break;
      case 'select':
      default:
        this.selectTool.activate();
        break;
    }
  }
}
customElements.define('editor-canvas', EditorCanvas);
