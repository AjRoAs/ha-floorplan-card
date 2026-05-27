import Konva from 'konva';
import { store } from '../state/editor-store.js';
import { hitAny, hitEntitiesInRect, hitDoorsInRect, hitWindowsInRect, hitRoomsInRect, hitVerticesInRect, hitWallsInRect, hitAestheticsInRect } from '../utils/hit-test.js';
import { snapToGridIfEnabled } from '../utils/snap.js';

export class SelectTool {
  constructor(stage, layer, marqueeLayer = null) {
    this.stage = stage;
    this.layer = layer;
    this.marqueeLayer = marqueeLayer || layer;
    this.isActive = false;
    this.isDragging = false;
    this.dragStart = null;
    this.draggedSelection = null;

    // Marquee (box-select) state
    this._marquee = null;       // Konva.Rect
    this._marqueeStart = null;  // { x, y } in content coords
    this._isMarquee = false;

    // Alignment guides for aesthetic smart snap
    this._alignGuideLines = [];
    // Track whether history was pushed for the current drag (push once per drag)
    this._didPushHistory = false;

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
    // Convert screen coords → content/cm space (accounts for zoom and pan)
    const contentPos = {
      x: (pos.x - this.stage.x()) / this.stage.scaleX(),
      y: (pos.y - this.stage.y()) / this.stage.scaleY()
    };
    const uiState = store.getState().ui;
    const additive = e.evt.ctrlKey || e.evt.shiftKey || e.evt.metaKey;

    // Calibration mode: capture two points in content space
    if (uiState.calibrationMode) {
      const points = [...(uiState.calibrationPoints || []), { x: contentPos.x, y: contentPos.y }];
      store.setUI({ calibrationPoints: points.slice(0, 2) });
      return;
    }

    const config = store.getState().config;
    let hit = hitAny(config, contentPos);

    // Filter by visibility/lock of the hit element's own layer only
    if (hit) {
      const hitLayer = this._layerKeyForHit(hit);
      if (hitLayer && !this._isLayerVisible(hitLayer, uiState)) hit = null;
      if (hit && hitLayer && this._isLayerLocked(hitLayer, uiState)) hit = null;
    }

    if (hit) {
      if (hit.type === 'room' && uiState.editPoints) {
        const alreadySelected = uiState.selection?.type === 'room' && uiState.selection?.id === hit.id;
        if (alreadySelected) {
          if (uiState.subSelection) store.setUI({ subSelection: null });
          return;
        }
        store.setUI({ selection: hit, subSelection: null });
        store.clearMultiSubSelection();
        return;
      }
      if (additive) {
        store.toggleMultiSelection(hit);
        store.setUI({ selection: hit });
        store.clearMultiSubSelection();
        return;
      }

      const multi = store.getState().ui.multiSelection || [];
      if (multi.length > 1 && store.isInMultiSelection(hit)) {
        this.draggedSelection = null;
        this.isDragging = true;
        this.dragStart = { ...pos };
        store.setUI({ selection: hit });
        return;
      }

      // Normal mode: select + start drag
      this.draggedSelection = hit;
      this.isDragging = true;
      this.dragStart = { ...pos };
      store.setUI({ selection: hit });
      store.clearMultiSubSelection();
      store.clearMultiSelection();
      return;
    }

    // Empty area click → start marquee (for elements or room points)
    // Store in content-space coords so the rect renders correctly at any zoom/pan
    this._marqueeStart = {
      x: (pos.x - this.stage.x()) / this.stage.scaleX(),
      y: (pos.y - this.stage.y()) / this.stage.scaleY()
    };
    this._isMarquee = true;

    // If no modifier, clear existing multi-selection
    if (!additive) {
      store.clearMultiSubSelection();
      store.clearMultiSelection();
    }

    store.setUI({ subSelection: null });
    return;
  }

  handleMouseMove(e) {
    if (!this.isActive) return;

    // Marquee drag — use content-space coordinates to follow pan/zoom correctly
    if (this._isMarquee && this._marqueeStart) {
      const pos = this.stage.getPointerPosition();
      const cx = (pos.x - this.stage.x()) / this.stage.scaleX();
      const cy = (pos.y - this.stage.y()) / this.stage.scaleY();
      const x = Math.min(this._marqueeStart.x, cx);
      const y = Math.min(this._marqueeStart.y, cy);
      const w = Math.abs(cx - this._marqueeStart.x);
      const h = Math.abs(cy - this._marqueeStart.y);
      // Inverse-scale the stroke so it visually stays ~1.5px at any zoom
      const invScale = 1 / this.stage.scaleX();

      if (!this._marquee) {
        this._marquee = new Konva.Rect({
          x, y, width: w, height: h,
          stroke: '#4A90D9',
          strokeWidth: 1.5 * invScale,
          dash: [6 * invScale, 4 * invScale],
          fill: 'rgba(74, 144, 217, 0.12)',
          listening: false,
        });
        this.marqueeLayer.add(this._marquee);
      } else {
        this._marquee.setAttrs({
          x, y, width: w, height: h,
          strokeWidth: 1.5 * invScale,
          dash: [6 * invScale, 4 * invScale]
        });
      }
      this.marqueeLayer.batchDraw();
      return;
    }

    // Normal drag
    if (!this.isDragging || !this.dragStart) return;

    const pos = this.stage.getPointerPosition();
    const dx = pos.x - this.dragStart.x;
    const dy = pos.y - this.dragStart.y;
    const config = store.getState().config;

    // Push history once at the start of a drag so it can be undone in one step
    if (!this._didPushHistory) {
      store.pushHistory();
      this._didPushHistory = true;
    }
    const ui = store.getState().ui;

    // Multi-vertex drag
    const multi = store.getState().ui.multiSubSelection;
    if (multi.length > 0 && this.draggedSelection === null) {
      this._moveMultiSelection(dx, dy, config, multi);
      this.dragStart = { x: pos.x, y: pos.y };
      return;
    }

    // Multi-element drag (rooms/doors/windows/entities)
    const multiElements = ui.multiSelection || [];
    if (!ui.editPoints && multiElements.length > 0 && this.draggedSelection === null) {
      this._moveMultiSelectionElements(dx, dy, config, multiElements, ui);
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
    } else if (this.draggedSelection.type === 'aesthetic') {
      const aesthetics = config.aesthetics.map(a => {
        if (a.id !== this.draggedSelection.id) return a;
        const room = config.rooms.find(r => r.id === a.room);
        let newX = (a.x || 0) + dx;
        let newZ = (a.z || 0) + dy;
        if (room) {
          const xs = room.points.map(p => p[0]);
          const zs = room.points.map(p => p[1]);
          const roomW = Math.max(...xs) - Math.min(...xs);
          const roomD = Math.max(...zs) - Math.min(...zs);
          newX = Math.max(0, Math.min(newX, roomW - (a.w || 100)));
          newZ = Math.max(0, Math.min(newZ, roomD - (a.d || 100)));
        }

        // Smart alignment snap
        const snapped = this._snapAestheticAlignment(
          { ...a, x: newX, z: newZ },
          config.aesthetics,
          config.rooms,
          newX, newZ
        );
        this._drawAlignGuides(snapped.guides);
        return { ...a, x: snapped.x, z: snapped.z };
      });
      store.setConfig({ aesthetics });
    }

    this.dragStart = { x: pos.x, y: pos.y };
  }

  handleMouseUp(e) {
    // Marquee end → select elements or room points
    if (this._isMarquee && this._marqueeStart) {
      const pos = this.stage.getPointerPosition();
      const cx = (pos.x - this.stage.x()) / this.stage.scaleX();
      const cy = (pos.y - this.stage.y()) / this.stage.scaleY();
      const x = Math.min(this._marqueeStart.x, cx);
      const y = Math.min(this._marqueeStart.y, cy);
      const w = Math.abs(cx - this._marqueeStart.x);
      const h = Math.abs(cy - this._marqueeStart.y);

      if (w > 4 && h > 4) {
        const config = store.getState().config;
        const ui = store.getState().ui;
        const rect = { x, y, w, h };

        if (ui.editPoints && ui.selection?.type === 'room') {
          const rooms = config.rooms.filter(r => r.id === ui.selection.id);
          const vertices = hitVerticesInRect(rooms, rect);
          const walls = hitWallsInRect(rooms, rect);
          const items = [...vertices, ...walls];

          const additive = e.evt.ctrlKey || e.evt.shiftKey || e.evt.metaKey;
          if (additive) {
            for (const item of items) store.addToMultiSubSelection(item);
          } else {
            store.setMultiSubSelection(items);
          }
        } else {
          // Collect from every visible, unlocked layer
          let items = [];
          if (this._isLayerVisible('structure', ui) && !this._isLayerLocked('structure', ui)) {
            items.push(...hitRoomsInRect(config.rooms, rect));
          }
          if (this._isLayerVisible('openings', ui) && !this._isLayerLocked('openings', ui)) {
            items.push(...hitDoorsInRect(config.doors, rect), ...hitWindowsInRect(config.windows, rect));
          }
          if (this._isLayerVisible('entities', ui) && !this._isLayerLocked('entities', ui)) {
            items.push(...hitEntitiesInRect(config.entities, config.rooms, rect));
          }
          if (this._isLayerVisible('aesthetics', ui) && !this._isLayerLocked('aesthetics', ui)) {
            items.push(...hitAestheticsInRect(config.aesthetics, config.rooms, rect));
          }

          const additive = e.evt.ctrlKey || e.evt.shiftKey || e.evt.metaKey;
          if (additive) {
            for (const item of items) store.addToMultiSelection(item);
          } else {
            store.setMultiSelection(items);
          }
          store.setUI({ selection: items[0] || null });
          store.clearMultiSubSelection();
        }
      } else {
        store.setUI({ selection: null, subSelection: null });
        store.clearMultiSubSelection();
        store.clearMultiSelection();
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
    this._clearAlignGuides();
    this._didPushHistory = false;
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

  _moveMultiSelectionElements(dx, dy, config, multi, ui) {
    const locked = ui.layerLocked || {};
    const roomIds = new Set(multi.filter(m => m.type === 'room').map(m => m.id));
    const doorIdx = new Set(multi.filter(m => m.type === 'door').map(m => m.index));
    const windowIdx = new Set(multi.filter(m => m.type === 'window').map(m => m.index));
    const entityIdx = new Set(multi.filter(m => m.type === 'entity').map(m => m.index));

    if (locked.structure) roomIds.clear();
    if (locked.openings) { doorIdx.clear(); windowIdx.clear(); }
    if (locked.entities) entityIdx.clear();

    const rooms = config.rooms.map(r =>
      roomIds.has(r.id)
        ? { ...r, points: r.points.map(p => [p[0] + dx, p[1] + dy]) }
        : r
    );

    const doors = config.doors.map((d, i) =>
      doorIdx.has(i) ? { ...d, x: d.x + dx, z: d.z + dy } : d
    );

    const windows = config.windows.map((w, i) =>
      windowIdx.has(i) ? { ...w, x: w.x + dx, z: w.z + dy } : w
    );

    const entities = config.entities.map((e, i) => {
      if (!entityIdx.has(i)) return e;
      if (roomIds.has(e.room)) return e;
      return { ...e, x: e.x + dx, z: e.z + dy };
    });

    store.setConfig({ rooms, doors, windows, entities });
  }

  startMultiDrag(pos) {
    this.isDragging = true;
    this.dragStart = { ...pos };
    this.draggedSelection = null;
  }

  _hitMatchesLayer(hit, layer, ui) {
    if (!this._isLayerVisible(layer, ui)) return false;
    if (this._isLayerLocked(layer, ui)) return false;
    if (layer === 'structure') return hit.type === 'room';
    if (layer === 'openings') return hit.type === 'door' || hit.type === 'window';
    if (layer === 'entities') return hit.type === 'entity';
    if (layer === 'aesthetics') return hit.type === 'aesthetic';
    return true;
  }

  _layerKeyForHit(hit) {
    if (hit.type === 'room') return 'structure';
    if (hit.type === 'door' || hit.type === 'window') return 'openings';
    if (hit.type === 'entity') return 'entities';
    if (hit.type === 'aesthetic') return 'aesthetics';
    return null;
  }

  _isLayerVisible(layer, ui) {
    const visibility = ui.layerVisibility || {};
    return visibility[layer] !== false;
  }

  _isLayerLocked(layer, ui) {
    const locked = ui.layerLocked || {};
    return locked[layer] === true;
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
    } else if (sel.type === 'aesthetic') {
      const aesthetic = config.aesthetics.find(a => a.id === sel.id);
      if (aesthetic) {
        const room = config.rooms.find(r => r.id === aesthetic.room);
        if (room) {
          const roomMinX = Math.min(...room.points.map(p => p[0]));
          const roomMinZ = Math.min(...room.points.map(p => p[1]));
          const absPos = { x: roomMinX + (aesthetic.x || 0), y: roomMinZ + (aesthetic.z || 0) };
          const s = snapToGridIfEnabled(absPos, store);
          store.setConfig({
            aesthetics: config.aesthetics.map(a =>
              a.id === sel.id
                ? { ...a, x: Math.round(s.x - roomMinX), z: Math.round(s.y - roomMinZ) }
                : a
            )
          });
        }
      }
    }
  }

  // ─── Aesthetic alignment snap (smart guides) ────────────────────────────

  _snapAestheticAlignment(aesthetic, allAesthetics, rooms, rawX, rawZ) {
    const THRESHOLD = 15;
    const w = aesthetic.w || 100;
    const d = aesthetic.d || 100;

    // Dragged edges in absolute coords
    const room = rooms.find(r => r.id === aesthetic.room);
    const roomMinX = room ? Math.min(...room.points.map(p => p[0])) : 0;
    const roomMinZ = room ? Math.min(...room.points.map(p => p[1])) : 0;
    const absX = roomMinX + rawX;
    const absZ = roomMinZ + rawZ;

    const drag = {
      left: absX, right: absX + w, cx: absX + w / 2,
      top: absZ, bottom: absZ + d, cz: absZ + d / 2
    };

    let snappedAbsX = absX;
    let snappedAbsZ = absZ;
    const guides = [];

    // Collect candidate edges from all other aesthetics
    for (const other of allAesthetics) {
      if (other.id === aesthetic.id) continue;
      const otherRoom = rooms.find(r => r.id === other.room);
      if (!otherRoom) continue;
      const orMinX = Math.min(...otherRoom.points.map(p => p[0]));
      const orMinZ = Math.min(...otherRoom.points.map(p => p[1]));
      const ox = orMinX + (other.x || 0);
      const oz = orMinZ + (other.z || 0);
      const ow = other.w || 100;
      const od = other.d || 100;

      const xEdges = [ox, ox + ow / 2, ox + ow];
      const zEdges = [oz, oz + od / 2, oz + od];
      const dragXEdges = [drag.left, drag.cx, drag.right];
      const dragZEdges = [drag.top, drag.cz, drag.bottom];

      // Check X-axis alignment
      for (const de of dragXEdges) {
        for (const oe of xEdges) {
          if (Math.abs(de - oe) < THRESHOLD) {
            const offset = de - absX; // de is which edge of the drag shape
            snappedAbsX = oe - offset;
            guides.push({ axis: 'x', value: oe });
          }
        }
      }

      // Check Z-axis alignment
      for (const de of dragZEdges) {
        for (const oe of zEdges) {
          if (Math.abs(de - oe) < THRESHOLD) {
            const offset = de - absZ;
            snappedAbsZ = oe - offset;
            guides.push({ axis: 'z', value: oe });
          }
        }
      }
    }

    return {
      x: Math.round(snappedAbsX - roomMinX),
      z: Math.round(snappedAbsZ - roomMinZ),
      guides
    };
  }

  _drawAlignGuides(guides) {
    this._clearAlignGuides();
    for (const g of guides) {
      const line = new Konva.Line({
        points: g.axis === 'x'
          ? [g.value, -99999, g.value, 99999]
          : [-99999, g.value, 99999, g.value],
        stroke: '#06b6d4',
        strokeWidth: 1,
        dash: [4, 4],
        listening: false,
        name: '_alignGuide'
      });
      this.marqueeLayer.add(line);
      this._alignGuideLines.push(line);
    }
    this.marqueeLayer.batchDraw();
  }

  _clearAlignGuides() {
    this._alignGuideLines.forEach(l => l.destroy());
    this._alignGuideLines = [];
    this.marqueeLayer.batchDraw();
  }

  _clearMarquee() {
    if (this._marquee) {
      this._marquee.destroy();
      this._marquee = null;
      this.marqueeLayer.batchDraw();
    }
    this._marqueeStart = null;
    this._isMarquee = false;
  }

  handleKeyDown(e) {
    const key = e.key.toLowerCase();
    const isDelete = e.key === 'Delete' || e.key === 'Backspace';
    const isDuplicate = (e.ctrlKey || e.metaKey) && key === 'd';

    if (isDuplicate) {
      e.preventDefault();
      const multiElements = store.getState().ui.multiSelection || [];
      if (multiElements.length > 0) {
        store.duplicateMultiSelection();
      } else {
        store.duplicateSelection();
      }
      return;
    }

    if (!isDelete) return;
    const multi = store.getState().ui.multiSubSelection;
    const multiElements = store.getState().ui.multiSelection || [];
    if (multi.length > 0) {
      store.deleteMultiSubSelection(); // pushes its own history
    } else if (multiElements.length > 0) {
      store.pushHistory();
      store.deleteMultiSelection();
    } else {
      store.pushHistory();
      store.deleteSelection();
    }
    this.draggedSelection = null;
  }
}
