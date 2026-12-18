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
import { findContainingRoom } from '../utils/geometry.js';
import { AESTHETIC_TYPES } from '../../src/constants.js';
import { t } from '../../src/i18n/index.js';

export class EditorCanvas extends LitElement {
  static styles = css`
    :host { display: block; width: 100%; height: 100%; position: relative; }
    #canvas-container { width: 100%; height: 100%; background: #1a1a1a; }
  `;

  render() {
    return html`<div id="canvas-container"></div>`;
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

    // Layer 4: Handles (on top of content — holds room handles and aesthetic Transformer)
    this.handlesLayer = new Konva.Layer();
    this.stage.add(this.handlesLayer);
    this.roomLayer.setHandlesLayer(this.handlesLayer);

    this.aestheticLayer = new AestheticLayer(this.contentLayer, this.handlesLayer);
    this.entityLayer = new EntityLayer(this.contentLayer);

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

    let currentToolName = store.getState().ui.activeTool;
    this._onToolStoreChange = (e) => {
      if (e.detail?.type === 'ui') {
        const newTool = store.getState().ui.activeTool;
        if (newTool !== currentToolName) {
          currentToolName = newTool;
          this.switchTool(newTool);
        }
        this._updateCalibrationLine();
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

    // Pan: middle mouse, right-click drag, or Space+left-click drag
    let isPanning = false;
    let lastPos = null;
    let spaceDown = false;

    this._handleKeyDown = (e) => { if (e.code === 'Space' && !e.repeat) spaceDown = true; };
    this._handleKeyUp = (e) => { if (e.code === 'Space') spaceDown = false; };
    document.addEventListener('keydown', this._handleKeyDown);
    document.addEventListener('keyup', this._handleKeyUp);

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

    // Listen on window so releasing mouse outside canvas never leaves panning stuck
    this._handleWindowMouseUp = () => {
      if (isPanning) {
        isPanning = false;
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
    this._handleDragOver = (e) => {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
      if (e.dataTransfer.types?.includes('application/x-floorplan-sprite')) {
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
    this._handleDragLeave = () => {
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
        try {
          const { kind, type } = JSON.parse(spritePayload);
          const rect = container.getBoundingClientRect();
          const sx = this.stage.scaleX() || 1;
          const sy = this.stage.scaleY() || 1;
          const pos = {
            x: (e.clientX - rect.left - this.stage.x()) / sx,
            y: (e.clientY - rect.top - this.stage.y()) / sy,
          };
          const room = findContainingRoom(store.getState().config.rooms, pos);
          if (!room) return;
          if (kind === 'aesthetic' && !store.getState().ui.layerLocked?.aesthetics) {
            const typeInfo = AESTHETIC_TYPES.find((a) => a.id === type);
            if (typeInfo) this.aestheticTool.placeAesthetic(pos, room, typeInfo);
          } else if (kind === 'entity' && !store.getState().ui.layerLocked?.entities) {
            this.entityTool.placeEntity(pos, room, type);
          }
        } catch {
          // Ignore malformed sprite drop
        }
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
