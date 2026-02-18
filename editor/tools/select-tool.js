import Konva from 'konva';
import { store } from '../state/editor-store.js';
import { hitAny, hitVerticesInRect, hitWallsInRect } from '../utils/hit-test.js';
import { snapToGridIfEnabled } from '../utils/snap.js';

export class SelectTool {
  constructor(stage, layer) {
    this.stage = stage;
    this.layer = layer;
    this.isActive = false;
    this.isDragging = false;
    this.dragStart = null;
    this.draggedSelection = null;

    // Marquee (box-select) state
    this._marquee = null;       // Konva.Rect
    this._marqueeStart = null;  // { x, y } in content coords
    this._isMarquee = false;

    this.handleMouseDown = this.handleMouseDown.bind(this);
    this.handleMouseMove = this.handleMouseMove.bind(this);
    this.handleMouseUp = this.handleMouseUp.bind(this);
    this.handleKeyDown = this.handleKeyDown.bind(this);
  }

  activate() {
    this.isActive = true;
    this.stage.on('mousedown', this.handleMouseDown);
    this.stage.on('mousemove', this.handleMouseMove);
    this.stage.on('mouseup', this.handleMouseUp);
    document.addEventListener('keydown', this.handleKeyDown);
  }

  deactivate() {
    this.isActive = false;
    this.stage.off('mousedown', this.handleMouseDown);
    this.stage.off('mousemove', this.handleMouseMove);
    this.stage.off('mouseup', this.handleMouseUp);
    document.removeEventListener('keydown', this.handleKeyDown);
    this._clearMarquee();
  }

  handleMouseDown(e) {
    if (!this.isActive || e.evt.button !== 0) return;

    const pos = this.stage.getPointerPosition();
    const ui = store.getState().ui;

    // Calibration mode: capture two points in content space
    if (ui.calibrationMode) {
      const sx = this.stage.scaleX();
      const sy = this.stage.scaleY();
      const contentX = (pos.x - this.stage.x()) / sx;
      const contentY = (pos.y - this.stage.y()) / sy;
      const points = [...(ui.calibrationPoints || []), { x: contentX, y: contentY }];
      store.setUI({ calibrationPoints: points.slice(0, 2) });
      return;
    }

    const config = store.getState().config;
    const hit = hitAny(config, pos);

    if (hit) {
      if (hit.type === 'room' && ui.editPoints) {
        const alreadySelected = ui.selection?.type === 'room' && ui.selection?.id === hit.id;
        if (alreadySelected) {
          if (ui.subSelection) store.setUI({ subSelection: null });
          return;
        }
        store.setUI({ selection: hit, subSelection: null });
        store.clearMultiSubSelection();
        return;
      }
      // Normal mode: select + start drag
      this.draggedSelection = hit;
      this.isDragging = true;
      this.dragStart = { ...pos };
      store.setUI({ selection: hit });
      store.clearMultiSubSelection();
      return;
    }

    // Empty area click in editPoints mode → start marquee
    if (ui.editPoints && ui.selection?.type === 'room') {
      this._marqueeStart = { ...pos };
      this._isMarquee = true;

      // If no modifier, clear existing multi-selection
      if (!e.evt.ctrlKey && !e.evt.shiftKey && !e.evt.metaKey) {
        store.clearMultiSubSelection();
      }

      store.setUI({ subSelection: null });
      return;
    }

    store.setUI({ selection: null, subSelection: null });
    store.clearMultiSubSelection();
  }

  handleMouseMove(e) {
    if (!this.isActive) return;

    // Marquee drag
    if (this._isMarquee && this._marqueeStart) {
      const pos = this.stage.getPointerPosition();
      const x = Math.min(this._marqueeStart.x, pos.x);
      const y = Math.min(this._marqueeStart.y, pos.y);
      const w = Math.abs(pos.x - this._marqueeStart.x);
      const h = Math.abs(pos.y - this._marqueeStart.y);

      if (!this._marquee) {
        this._marquee = new Konva.Rect({
          x, y, width: w, height: h,
          stroke: '#4A90D9',
          strokeWidth: 1.5,
          dash: [6, 4],
          fill: 'rgba(74, 144, 217, 0.08)',
          listening: false,
        });
        this.layer.add(this._marquee);
      } else {
        this._marquee.setAttrs({ x, y, width: w, height: h });
      }
      this.layer.batchDraw();
      return;
    }

    // Normal drag
    if (!this.isDragging || !this.dragStart) return;

    const pos = this.stage.getPointerPosition();
    const dx = pos.x - this.dragStart.x;
    const dy = pos.y - this.dragStart.y;
    const config = store.getState().config;

    // Multi-vertex drag
    const multi = store.getState().ui.multiSubSelection;
    if (multi.length > 0 && this.draggedSelection === null) {
      this._moveMultiSelection(dx, dy, config, multi);
      this.dragStart = { x: pos.x, y: pos.y };
      return;
    }

    if (this.draggedSelection.type === 'room') {
      const room = config.rooms.find(r => r.id === this.draggedSelection.id);
      if (!room) return;
      const updatedPoints = room.points.map(p => [p[0] + dx, p[1] + dy]);
      store.setConfig({
        rooms: config.rooms.map(r =>
          r.id === room.id ? { ...r, points: updatedPoints } : r
        )
      });
    } else if (this.draggedSelection.type === 'door') {
      const doors = [...config.doors];
      const d = doors[this.draggedSelection.index];
      doors[this.draggedSelection.index] = { ...d, x: d.x + dx, z: d.z + dy };
      store.setConfig({ doors });
    } else if (this.draggedSelection.type === 'window') {
      const windows = [...config.windows];
      const w = windows[this.draggedSelection.index];
      windows[this.draggedSelection.index] = { ...w, x: w.x + dx, z: w.z + dy };
      store.setConfig({ windows });
    } else if (this.draggedSelection.type === 'entity') {
      const entities = [...config.entities];
      const entity = entities[this.draggedSelection.index];
      const room = config.rooms.find(r => r.id === entity.room);
      if (!room) return;
      entity.x = Math.round(entity.x + dx);
      entity.z = Math.round(entity.z + dy);
      store.setConfig({ entities });
    }

    this.dragStart = { x: pos.x, y: pos.y };
  }

  handleMouseUp(e) {
    // Marquee end → populate multiSubSelection
    if (this._isMarquee && this._marqueeStart) {
      const pos = this.stage.getPointerPosition();
      const x = Math.min(this._marqueeStart.x, pos.x);
      const y = Math.min(this._marqueeStart.y, pos.y);
      const w = Math.abs(pos.x - this._marqueeStart.x);
      const h = Math.abs(pos.y - this._marqueeStart.y);

      if (w > 4 && h > 4) {
        const config = store.getState().config;
        const sel = store.getState().ui.selection;
        const rooms = sel?.type === 'room'
          ? config.rooms.filter(r => r.id === sel.id)
          : config.rooms;

        const rect = { x, y, w, h };
        const vertices = hitVerticesInRect(rooms, rect);
        const walls = hitWallsInRect(rooms, rect);
        const items = [...vertices, ...walls];

        const additive = e.evt.ctrlKey || e.evt.shiftKey || e.evt.metaKey;
        if (additive) {
          for (const item of items) store.addToMultiSubSelection(item);
        } else {
          store.setMultiSubSelection(items);
        }
      }

      this._clearMarquee();
      return;
    }

    // Normal drag end with snap
    if (this.isDragging && this.draggedSelection) {
      const { grid } = store.getState().ui;
      if (grid.snap) {
        this._snapDraggedSelection();
      }
    }
    this.isDragging = false;
    this.dragStart = null;
  }

  // ─── Multi-selection move ─────────────────────────────────────────────

  _moveMultiSelection(dx, dy, config, multi) {
    const verticesByRoom = new Map();
    for (const item of multi) {
      if (item.kind === 'vertex') {
        if (!verticesByRoom.has(item.roomId)) verticesByRoom.set(item.roomId, new Set());
        verticesByRoom.get(item.roomId).add(item.index);
      }
      if (item.kind === 'wall') {
        if (!verticesByRoom.has(item.roomId)) verticesByRoom.set(item.roomId, new Set());
        const room = config.rooms.find(r => r.id === item.roomId);
        if (room) {
          verticesByRoom.get(item.roomId).add(item.index);
          verticesByRoom.get(item.roomId).add((item.index + 1) % room.points.length);
        }
      }
    }

    if (verticesByRoom.size === 0) return;

    const newRooms = config.rooms.map(r => {
      const indices = verticesByRoom.get(r.id);
      if (!indices) return r;
      return {
        ...r,
        points: r.points.map((p, i) =>
          indices.has(i) ? [Math.round(p[0] + dx), Math.round(p[1] + dy)] : p
        )
      };
    });

    store.setConfig({ rooms: newRooms });
  }

  startMultiDrag(pos) {
    this.isDragging = true;
    this.dragStart = { ...pos };
    this.draggedSelection = null;
  }

  // ─── Snap after drag ──────────────────────────────────────────────────

  _snapDraggedSelection() {
    const config = store.getState().config;
    const sel = this.draggedSelection;

    if (sel.type === 'room') {
      const room = config.rooms.find(r => r.id === sel.id);
      if (room) {
        const snappedPoints = room.points.map(p => {
          const s = snapToGridIfEnabled({ x: p[0], y: p[1] }, store);
          return [Math.round(s.x), Math.round(s.y)];
        });
        store.setConfig({
          rooms: config.rooms.map(r =>
            r.id === room.id ? { ...r, points: snappedPoints } : r
          )
        });
      }
    } else if (sel.type === 'door') {
      const d = config.doors[sel.index];
      const s = snapToGridIfEnabled({ x: d.x, y: d.z }, store);
      const doors = [...config.doors];
      doors[sel.index] = { ...d, x: Math.round(s.x), z: Math.round(s.y) };
      store.setConfig({ doors });
    } else if (sel.type === 'window') {
      const w = config.windows[sel.index];
      const s = snapToGridIfEnabled({ x: w.x, y: w.z }, store);
      const windows = [...config.windows];
      windows[sel.index] = { ...w, x: Math.round(s.x), z: Math.round(s.y) };
      store.setConfig({ windows });
    } else if (sel.type === 'entity') {
      const entity = config.entities[sel.index];
      const room = config.rooms.find(r => r.id === entity.room);
      if (room) {
        const roomMinX = Math.min(...room.points.map(p => p[0]));
        const roomMinZ = Math.min(...room.points.map(p => p[1]));
        const absPos = { x: roomMinX + entity.x, y: roomMinZ + entity.z };
        const s = snapToGridIfEnabled(absPos, store);
        const entities = [...config.entities];
        entities[sel.index] = { ...entity, x: Math.round(s.x - roomMinX), z: Math.round(s.y - roomMinZ) };
        store.setConfig({ entities });
      }
    }
  }

  _clearMarquee() {
    if (this._marquee) {
      this._marquee.destroy();
      this._marquee = null;
      this.layer.batchDraw();
    }
    this._marqueeStart = null;
    this._isMarquee = false;
  }

  handleKeyDown(e) {
    if (e.key !== 'Delete' && e.key !== 'Backspace') return;
    const multi = store.getState().ui.multiSubSelection;
    if (multi.length > 0) {
      store.deleteMultiSubSelection();
    } else {
      store.deleteSelection();
    }
    this.draggedSelection = null;
  }
}
