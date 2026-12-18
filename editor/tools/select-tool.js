import Konva from 'konva';
import { store } from '../state/editor-store.js';
import { hitAny, hitEntitiesInRect, hitDoorsInRect, hitWindowsInRect, hitRoomsInRect, hitVerticesInRect, hitWallsInRect, hitAestheticsInRect } from '../utils/hit-test.js';
import { snapToGridIfEnabled } from '../utils/snap.js';
import { stageToContent, findContainingRoom, buildRoomBoundsMap, isPointOnPolygonEdge, wallClearances } from '../utils/geometry.js';
import { snapOpeningToWall } from '../utils/wall-detector.js';
import { DOOR_WIDTH, WINDOW_WIDTH } from '../constants.js';
import { DIMENSIONS } from '../../src/constants.js';
import { t } from '../../src/i18n/index.js';
import { LENGTH_HANDLE_NAME } from '../canvas/layers/length-handles.js';

/** True when a door/window centre sits on one of the room's walls. */
function openingOnRoom(o, room) {
  const rad = ((o.rot ?? 0) * Math.PI) / 180;
  const off = typeof o.offset === 'number' ? o.offset : 0;
  return isPointOnPolygonEdge({ x: o.x + Math.cos(rad) * off, y: o.z + Math.sin(rad) * off }, room.points, DIMENSIONS.WALL_THICKNESS);
}

/** Whether a hit/selection item belongs to the isolated room (its furniture, devices and openings). */
export function belongsToRoom(item, config, roomId) {
  const room = config.rooms.find(r => r.id === roomId);
  if (!room) return false;
  switch (item.type) {
    case 'entity': return config.entities[item.index]?.room === roomId;
    case 'aesthetic': return (config.aesthetics || []).find(a => a.id === item.id)?.room === roomId;
    case 'door': return Boolean(config.doors[item.index]) && openingOnRoom(config.doors[item.index], room);
    case 'window': return Boolean(config.windows[item.index]) && openingOnRoom(config.windows[item.index], room);
    default: return false;
  }
}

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
  }

  activate() {
    this.isActive = true;
    this.stage.on('mousedown', this.handleMouseDown);
    this.stage.on('mousemove', this.handleMouseMove);
    this.stage.on('mouseup', this.handleMouseUp);
  }

  deactivate() {
    this.isActive = false;
    this.stage.off('mousedown', this.handleMouseDown);
    this.stage.off('mousemove', this.handleMouseMove);
    this.stage.off('mouseup', this.handleMouseUp);
    this._clearMarquee();
    this._clearAlignGuides();
    this._roomContents = null;
    if (this._didPushHistory) {
      store.endTransaction();
      this._didPushHistory = false;
    }
    this.isDragging = false;
  }

  handleMouseDown(e) {
    if (!this.isActive || e.evt.button !== 0) return;

    // Ignore clicks on Konva.Transformer anchors so rotating/resizing never triggers marquee
    if (e.target && (e.target.getClassName?.() === 'Transformer' || e.target.getParent?.()?.getClassName?.() === 'Transformer')) {
      return;
    }
    // Resize handles drag themselves
    if (e.target?.hasName?.(LENGTH_HANDLE_NAME)) return;

    const contentPos = stageToContent(this.stage);
    if (!contentPos) return;
    const uiState = store.getState().ui;
    const additive = e.evt.ctrlKey || e.evt.shiftKey || e.evt.metaKey;

    if (uiState.traceMode) {
      document.dispatchEvent(new CustomEvent('editor-trace-room', { detail: { x: contentPos.x, y: contentPos.y } }));
      return;
    }

    if (uiState.calibrationMode) {
      const points = [...(uiState.calibrationPoints || []), { x: contentPos.x, y: contentPos.y }];
      store.setUI({ calibrationPoints: points.slice(0, 2) });
      return;
    }

    const config = store.getState().config;
    // Filter hidden/locked layers directly inside hitAny so they never block layers underneath
    let hit = hitAny(config, contentPos, {
      visible: uiState.layerVisibility,
      locked: uiState.layerLocked,
      zoom: this.stage.scaleX(),
    });
    // Isolated room: only its contents are interactive; its floor behaves as empty space (marquee)
    if (hit && uiState.isolatedRoomId && !belongsToRoom(hit, config, uiState.isolatedRoomId)) hit = null;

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

      // Grouped element: clicking any member selects (and drags) the whole group
      const group = store.selectionItem(hit)?.group;
      if (group && !store.isInMultiSelection(hit)) {
        const members = store.groupMembers(group);
        if (members.length > 1) store.setMultiSelection(members);
      }

      const multi = store.getState().ui.multiSelection || [];
      if (multi.length > 1 && store.isInMultiSelection(hit)) {
        this.draggedSelection = null;
        this.isDragging = true;
        this._dragArmed = true;
        this.dragStart = { ...contentPos };
        store.setUI({ selection: hit });
        return;
      }

      // Normal mode: select + start drag in content space
      this._openingRaw = null;
      this._openingOnWall = false;
      this._aestheticRaw = null;
      // Locked elements can be selected (to unlock them in the panel) but never dragged
      const canDrag = !store.isItemLocked(hit);
      this.draggedSelection = canDrag ? hit : null;
      this.isDragging = canDrag;
      this._dragArmed = canDrag;
      this.dragStart = canDrag ? { ...contentPos } : null;
      store.setUI({ selection: hit });
      store.clearMultiSubSelection();
      store.clearMultiSelection();
      return;
    }

    // Empty area click → start marquee in content space
    this._marqueeStart = { ...contentPos };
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

    // Normal drag (in content/cm coordinates — accurate at any zoom level)
    if (!this.isDragging || !this.dragStart) return;

    const contentPos = stageToContent(this.stage);
    if (!contentPos) return;
    const dx = contentPos.x - this.dragStart.x;
    const dy = contentPos.y - this.dragStart.y;
    if (dx === 0 && dy === 0) return;
    // Ignore jitter below the pan threshold so a plain click never nudges the item
    if (this._dragArmed) {
      if (Math.hypot(dx, dy) * this.stage.scaleX() < DIMENSIONS.PAN_DRAG_THRESHOLD) return;
      this._dragArmed = false;
    }
    const config = store.getState().config;

    // Start single atomic history transaction for the entire drag
    if (!this._didPushHistory) {
      store.beginTransaction();
      this._didPushHistory = true;
    }
    const ui = store.getState().ui;

    // Multi-vertex drag
    const multi = store.getState().ui.multiSubSelection;
    if (multi.length > 0 && this.draggedSelection === null) {
      this._moveMultiSelection(dx, dy, config, multi);
      this.dragStart = { ...contentPos };
      return;
    }

    // Multi-element drag (rooms/doors/windows/entities/aesthetics)
    const multiElements = ui.multiSelection || [];
    if (!ui.editPoints && multiElements.length > 0 && this.draggedSelection === null) {
      this._moveMultiSelectionElements(dx, dy, config, multiElements, ui);
      this.dragStart = { ...contentPos };
      return;
    }

    if (this.draggedSelection.type === 'room') {
      const room = config.rooms.find(r => r.id === this.draggedSelection.id);
      if (!room) return;
      if (!this._roomContents) this._roomContents = this._collectRoomContents(config, room);
      this._translateRoom(config, room.id, dx, dy);
    } else if (this.draggedSelection.type === 'door' || this.draggedSelection.type === 'window') {
      this._dragOpening(this.draggedSelection, dx, dy, config);
    } else if (this.draggedSelection.type === 'entity') {
      const entities = config.entities.map((ent, idx) =>
        idx === this.draggedSelection.index
          ? { ...ent, x: (ent.x || 0) + dx, z: (ent.z || 0) + dy }
          : ent
      );
      store.setConfig({ entities });
      this._clearAlignGuides();
      this._drawLiveDims(this.draggedSelection);
    } else if (this.draggedSelection.type === 'aesthetic') {
      const aesthetics = config.aesthetics.map(a => {
        if (a.id !== this.draggedSelection.id) return a;
        // Snap from the unsnapped cursor-driven position, otherwise a guide never lets go.
        // No room clamp: the item may cross into another room (reassigned on mouseup).
        if (!this._aestheticRaw) this._aestheticRaw = { x: a.x || 0, z: a.z || 0 };
        this._aestheticRaw = { x: this._aestheticRaw.x + dx, z: this._aestheticRaw.z + dy };
        const newX = this._aestheticRaw.x;
        const newZ = this._aestheticRaw.z;

        // Alt = fine positioning: no alignment guides
        const snapped = e.evt.altKey
          ? { x: Math.round(newX), z: Math.round(newZ), guides: [] }
          : this._snapAestheticAlignment({ ...a, x: newX, z: newZ }, config.aesthetics, config.rooms, newX, newZ);
        this._drawAlignGuides(snapped.guides);
        return { ...a, x: snapped.x, z: snapped.z };
      });
      store.setConfig({ aesthetics });
      this._drawLiveDims(this.draggedSelection);
    }

    this.dragStart = { ...contentPos };
  }

  /**
   * Doors/windows slide along any room wall: the raw drag position is tracked separately so the
   * opening can leave a wall again, and while near a wall it is projected onto it and re-oriented.
   */
  _dragOpening(sel, dx, dy, config) {
    const isDoor = sel.type === 'door';
    const key = isDoor ? 'doors' : 'windows';
    const list = [...(config[key] || [])];
    const item = list[sel.index];
    if (!item) return;

    const rot = item.rot ?? 0;
    const rad = (rot * Math.PI) / 180;
    const offset = typeof item.offset === 'number' ? item.offset : 0;
    // Track the rendered centre (x,z + offset along the wall), unsnapped
    if (!this._openingRaw) {
      this._openingRaw = { x: item.x + Math.cos(rad) * offset, y: item.z + Math.sin(rad) * offset };
    }
    this._openingRaw = { x: this._openingRaw.x + dx, y: this._openingRaw.y + dy };

    const width = item.w || (isDoor ? DOOR_WIDTH : WINDOW_WIDTH);
    // Openings live in walls: always ride the nearest wall, never float free
    const snap = snapOpeningToWall(config.rooms, this._openingRaw, width, rot, Infinity);

    let next;
    if (snap) {
      const r = (snap.rot * Math.PI) / 180;
      next = { ...item, x: Math.round(snap.x - Math.cos(r) * offset), z: Math.round(snap.z - Math.sin(r) * offset), rot: snap.rot };
    } else {
      next = { ...item, x: this._openingRaw.x - Math.cos(rad) * offset, z: this._openingRaw.y - Math.sin(rad) * offset };
    }
    this._openingOnWall = Boolean(snap);
    list[sel.index] = next;
    store.setConfig({ [key]: list });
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

          if (ui.isolatedRoomId) items = items.filter(it => belongsToRoom(it, config, ui.isolatedRoomId));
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
      const isOpening = this.draggedSelection.type === 'door' || this.draggedSelection.type === 'window';
      if (isOpening && this._openingOnWall) {
        // already wall-snapped; grid snapping would pull it off the wall
      } else if (grid.snap && !e.evt.altKey) {
        this._snapDraggedSelection();
      } else if (this.draggedSelection.type === 'entity') {
        const config = store.getState().config;
        const entities = config.entities.map((ent, idx) =>
          idx === this.draggedSelection.index
            ? { ...ent, x: Math.round(ent.x), z: Math.round(ent.z) }
            : ent
        );
        store.setConfig({ entities });
      }
      if (!this._dragArmed) this._reassignRoom(this.draggedSelection);
      const roomContents = this._roomContents;
      if (roomContents?.count > 0 && this._didPushHistory) {
        const room = store.getState().config.rooms.find(r => r.id === this.draggedSelection.id);
        const ok = confirm(t('editor.room.confirmMove', { name: room?.name || room?.id || '', count: roomContents.count }));
        if (!ok) {
          store.cancelTransaction();
          this._didPushHistory = false;
        }
      }
    }
    this._clearAlignGuides();
    this._openingRaw = null;
    this._aestheticRaw = null;
    this._roomContents = null;
    this._dragArmed = false;
    this._openingOnWall = false;
    if (this._didPushHistory) {
      store.endTransaction();
      this._didPushHistory = false;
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

  _moveMultiSelectionElements(dx, dy, config, allMulti, ui) {
    const locked = ui.layerLocked || {};
    const multi = allMulti.filter((m) => !store.isItemLocked(m));
    const roomIds = new Set(multi.filter(m => m.type === 'room').map(m => m.id));
    const doorIdx = new Set(multi.filter(m => m.type === 'door').map(m => m.index));
    const windowIdx = new Set(multi.filter(m => m.type === 'window').map(m => m.index));
    const entityIdx = new Set(multi.filter(m => m.type === 'entity').map(m => m.index));
    const aestheticIds = new Set(multi.filter(m => m.type === 'aesthetic').map(m => m.id));

    if (locked.structure) roomIds.clear();
    if (locked.openings) { doorIdx.clear(); windowIdx.clear(); }
    if (locked.entities) entityIdx.clear();
    if (locked.aesthetics) aestheticIds.clear();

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

    const aesthetics = (config.aesthetics || []).map(a => {
      if (!aestheticIds.has(a.id)) return a;
      if (roomIds.has(a.room)) return a;
      return { ...a, x: (a.x || 0) + dx, z: (a.z || 0) + dy };
    });

    store.setConfig({ rooms, doors, windows, entities, aesthetics });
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
      if (room?.points?.length) {
        const [px, py] = room.points[0];
        const s = snapToGridIfEnabled({ x: px, y: py }, store);
        this._translateRoom(config, room.id, Math.round(s.x) - px, Math.round(s.y) - py);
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

  /**
   * What travels with a room: entities/aesthetics follow automatically (room-relative coords),
   * doors/windows are absolute so the ones sitting on its walls are captured by index.
   */
  _collectRoomContents(config, room) {
    const onWall = (o) => openingOnRoom(o, room);
    const doors = (config.doors || []).flatMap((o, i) => (onWall(o) ? [i] : []));
    const windows = (config.windows || []).flatMap((o, i) => (onWall(o) ? [i] : []));
    const count = doors.length + windows.length
      + (config.entities || []).filter(e => e.room === room.id).length
      + (config.aesthetics || []).filter(a => a.room === room.id).length;
    return { doors: new Set(doors), windows: new Set(windows), count };
  }

  _translateRoom(config, roomId, dx, dy) {
    if (!dx && !dy) return;
    const c = this._roomContents;
    const shift = (set) => (o, i) => (set?.has(i) ? { ...o, x: o.x + dx, z: o.z + dy } : o);
    store.setConfig({
      rooms: config.rooms.map(r => (r.id === roomId ? { ...r, points: r.points.map(p => [p[0] + dx, p[1] + dy]) } : r)),
      ...(c?.doors.size ? { doors: config.doors.map(shift(c.doors)) } : {}),
      ...(c?.windows.size ? { windows: config.windows.map(shift(c.windows)) } : {}),
    });
  }

  /**
   * Entities and aesthetics store room-relative coordinates: when a drag ends with the item's
   * anchor (entity position / aesthetic centre) inside another room, move it to that room
   * keeping its absolute position.
   */
  _reassignRoom(sel) {
    if (sel.type !== 'entity' && sel.type !== 'aesthetic') return;
    // Isolation pins items to the room being edited
    if (store.getState().ui.isolatedRoomId) return;
    const config = store.getState().config;
    const bounds = buildRoomBoundsMap(config.rooms);
    const isEntity = sel.type === 'entity';
    const item = isEntity ? config.entities[sel.index] : config.aesthetics.find(a => a.id === sel.id);
    const from = item && bounds.get(item.room);
    if (!from) return;

    const halfW = isEntity ? 0 : (item.w || 100) / 2;
    const halfD = isEntity ? 0 : (item.d || 100) / 2;
    const absX = from.minX + (item.x || 0) + halfW;
    const absZ = from.minZ + (item.z || 0) + halfD;
    const target = findContainingRoom(config.rooms, { x: absX, y: absZ });
    if (!target || target.id === item.room) return;

    const to = bounds.get(target.id);
    const moved = { ...item, room: target.id, x: Math.round(absX - to.minX - halfW), z: Math.round(absZ - to.minZ - halfD) };
    if (isEntity) {
      store.setConfig({ entities: config.entities.map((e, i) => (i === sel.index ? moved : e)) });
    } else {
      store.setConfig({ aesthetics: config.aesthetics.map(a => (a.id === sel.id ? moved : a)) });
    }
  }

  // ─── Aesthetic alignment snap (smart guides) ────────────────────────────

  _snapAestheticAlignment(aesthetic, allAesthetics, rooms, rawX, rawZ) {
    // ~8 screen px regardless of zoom
    const THRESHOLD = 8 / Math.max(this.stage.scaleX?.() || 1, 0.05);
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
    // Only align against furniture of the same room: guides from across the plan are noise
    for (const other of allAesthetics) {
      if (other.id === aesthetic.id || other.room !== aesthetic.room) continue;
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

    const roomZs = room ? room.points.map(p => p[1]) : [];
    const roomXs = room ? room.points.map(p => p[0]) : [];
    for (const g of guides) {
      g.span = g.axis === 'x'
        ? [Math.min(...roomZs), Math.max(...roomZs)]
        : [Math.min(...roomXs), Math.max(...roomXs)];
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
          ? [g.value, g.span[0], g.value, g.span[1]]
          : [g.span[0], g.value, g.span[1], g.value],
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

  /**
   * Edge-to-wall dimensions (cm) for the dragged entity/furniture, against the room it is over.
   * Drawn into the guide list so they clear with the alignment guides.
   */
  _drawLiveDims(sel) {
    const config = store.getState().config;
    const item = store.selectionItem(sel);
    const b = item?.room ? buildRoomBoundsMap(config.rooms).get(item.room) : null;
    if (!item || !b) return;
    let box;
    if (sel.type === 'aesthetic') {
      const w = item.w || 100;
      const d = item.d || 100;
      const rad = ((item.rot || 0) * Math.PI) / 180;
      const hw = (Math.abs(Math.cos(rad)) * w + Math.abs(Math.sin(rad)) * d) / 2;
      const hd = (Math.abs(Math.sin(rad)) * w + Math.abs(Math.cos(rad)) * d) / 2;
      const cx = b.minX + (item.x || 0) + w / 2;
      const cz = b.minZ + (item.z || 0) + d / 2;
      box = { minX: cx - hw, maxX: cx + hw, minY: cz - hd, maxY: cz + hd };
    } else {
      const x = b.minX + (item.x || 0);
      const z = b.minZ + (item.z || 0);
      box = { minX: x, maxX: x, minY: z, maxY: z };
    }
    const centre = { x: (box.minX + box.maxX) / 2, y: (box.minY + box.maxY) / 2 };
    const room = findContainingRoom(config.rooms, centre) || config.rooms.find((r) => r.id === item.room);
    const inv = 1 / this.stage.scaleX();
    for (const dim of Object.values(wallClearances(box, room?.points))) {
      if (dim.dist < 1) continue;
      const line = new Konva.Arrow({
        points: [...dim.from, ...dim.to], pointerAtBeginning: true,
        pointerLength: 5 * inv, pointerWidth: 5 * inv,
        stroke: '#f472b6', fill: '#f472b6', strokeWidth: 1.2 * inv, listening: false,
      });
      const label = new Konva.Label({ x: (dim.from[0] + dim.to[0]) / 2, y: (dim.from[1] + dim.to[1]) / 2, listening: false });
      label.add(new Konva.Tag({ fill: '#831843', cornerRadius: 3 * inv, pointerDirection: 'none' }));
      label.add(new Konva.Text({ text: `${Math.round(dim.dist)} cm`, fontSize: 11 * inv, padding: 2 * inv, fill: '#fdf2f8' }));
      label.offsetX(label.width() / 2);
      label.offsetY(label.height() / 2);
      this.marqueeLayer.add(line, label);
      this._alignGuideLines.push(line, label);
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
}
