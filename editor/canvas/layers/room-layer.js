import Konva from 'konva';
import { store } from '../../state/editor-store.js';
import { smartSnap, smartSnapToWalls, findNearbySharedVertices } from '../../utils/snap.js';

export class RoomLayer {
  constructor(parentLayer) {
    this.group = new Konva.Group();
    this._layer = parentLayer;
    parentLayer.add(this.group);
    this.handlesLayer = null;
    this._isDraggingHandle = false;
    this._guides = [];
    this._lastRoomsHash = null;

    store.addEventListener('change', (e) => {
      if (this._isDraggingHandle) return;
      const { type, keys } = e.detail;
      if (type === 'ui') { this.render(); return; }
      if (type === 'config' && (!keys || keys.some(k => ['rooms', 'floors'].includes(k)))) this.render();
    });

    this.render();
  }

  setHandlesLayer(layer) {
    this.handlesLayer = layer;
    this.render();
  }

  render() {
    const { rooms } = store.getState().config;
    const { selection, editPoints, multiSubSelection, multiSelection, layerVisibility } = store.getState().ui;
    const rev = store.configRevision;

    const isVisible = layerVisibility?.structure !== false;
    this.group.visible(isVisible);
    if (this.handlesLayer) this.handlesLayer.visible(isVisible);
    if (!isVisible) {
      this._lastRoomsHash = null; // force re-render when made visible again
      this._layer.batchDraw();
      if (this.handlesLayer) this.handlesLayer.batchDraw();
      return;
    }

    // Dirty flag: use revision counter for config changes, include UI state separately
    const multiHash = multiSubSelection?.length ? JSON.stringify(multiSubSelection) : '';
    const multiSelHash = multiSelection?.length ? JSON.stringify(multiSelection) : '';
    const currentHash = `${rev}|${selection?.type}-${selection?.id}|${editPoints}|${multiHash}|${multiSelHash}`;
    if (this._lastRoomsHash === currentHash) return;
    this._lastRoomsHash = currentHash;

    this.group.destroyChildren();
    if (this.handlesLayer) this.handlesLayer.destroyChildren();

    rooms.forEach(room => {
      const isSelected = selection?.type === 'room' && selection?.id === room.id;
      const isMulti = (multiSelection || []).some(s => s.type === 'room' && s.id === room.id);

      // Fill polygon (no stroke — walls drawn individually below)
      const poly = new Konva.Line({
        points: room.points.flat(),
        fill: room.color,
        stroke: 'transparent',
        strokeWidth: 0,
        closed: true,
        opacity: 0.8,
        hitStrokeWidth: 12
      });
      this.group.add(poly);

      // Draw each wall segment (open walls = dashed)
      const openWalls = room.open_walls || [];
      const pts = room.points;
      for (let wi = 0; wi < pts.length; wi++) {
        const wa = pts[wi];
        const wb = pts[(wi + 1) % pts.length];
        const isOpen = openWalls.includes(wi);
        const wallLine = new Konva.Line({
          points: [wa[0], wa[1], wb[0], wb[1]],
          stroke: isSelected ? '#3b82f6' : (isMulti ? '#f59e0b' : '#4b5563'),
          strokeWidth: isSelected ? 6 : (isMulti ? 5 : 4),
          dash: isOpen ? [8, 8] : [],
          opacity: isOpen ? 0.5 : 1,
          hitStrokeWidth: 12,
          listening: false
        });
        this.group.add(wallLine);
      }

      if (room.name) {
        const cx = room.points.reduce((s, p) => s + p[0], 0) / room.points.length;
        const cy = room.points.reduce((s, p) => s + p[1], 0) / room.points.length;
        const label = new Konva.Text({
          x: cx, y: cy, text: room.name,
          fill: '#333', fontSize: 13,
          offsetX: 0, offsetY: 0, listening: false
        });
        label.offsetX(label.width() / 2);
        label.offsetY(label.height() / 2);
        this.group.add(label);
      }

      const tgt = this.handlesLayer || this._layer;

      if (isSelected && editPoints) {
        const subSel = store.getState().ui.subSelection;
        const multiSub = store.getState().ui.multiSubSelection || [];
        this._renderVertexHandles(room, poly, tgt, subSel, multiSub);
        this._renderWallHandles(room, poly, tgt, subSel, multiSub);
      }
    });

    this._layer.batchDraw();
    if (this.handlesLayer) this.handlesLayer.batchDraw();
  }

  _siblings(room, excludeIndex) {
    return room.points.filter((_, i) => i !== excludeIndex);
  }

  _drawGuides(guides) {
    this._clearGuides();
    const tgt = this.handlesLayer || this._layer;
    for (const g of guides) {
      const line = new Konva.Line({
        points: g.axis === 'x'
          ? [g.value, -99999, g.value, 99999]
          : [-99999, g.value, 99999, g.value],
        stroke: '#f97316', strokeWidth: 1, dash: [4, 4],
        listening: false, name: '_guide'
      });
      tgt.add(line);
      this._guides.push(line);
    }
    tgt.batchDraw();
  }

  _clearGuides() {
    this._guides.forEach(l => l.destroy());
    this._guides = [];
  }

  _renderVertexHandles(room, poly, targetLayer, subSel, multiSub) {
    room.points.forEach((p, i) => {
      const isSub = subSel?.kind === 'vertex' && subSel?.index === i;
      const isMulti = multiSub.some(s => s.kind === 'vertex' && s.roomId === room.id && s.index === i);

      let fill = '#3b82f6';
      let radius = 8;
      if (isSub) { fill = '#ef4444'; radius = 10; }
      else if (isMulti) { fill = '#f59e0b'; radius = 9; }

      const handle = new Konva.Circle({
        x: p[0], y: p[1], radius,
        fill,
        stroke: 'white', strokeWidth: 2,
        draggable: true
      });

      // Block stage-level mousedown so select-tool doesn't interfere with drag
      handle.on('mousedown', (e) => { e.cancelBubble = true; });

      handle.on('click', (e) => {
        e.cancelBubble = true;
        store.setUI({ subSelection: { kind: 'vertex', roomId: room.id, index: i } });
      });

      handle.on('dragstart', () => {
        this._isDraggingHandle = true;
        store.pushHistory();
        store.setUI({ subSelection: { kind: 'vertex', roomId: room.id, index: i } });
      });

      handle.on('dragmove', () => {
        const sibs = this._siblings(room, i);
        const s = smartSnap(handle.x(), handle.y(), sibs);
        
        // Also try wall snapping to other rooms (rotated walls)
        const allRooms = store.getState().config.rooms;
        const wallSnap = smartSnapToWalls(handle.x(), handle.y(), allRooms, room.id, 12);
        
        // Prefer wall snap if found, otherwise smart snap
        let finalSnap = s;
        if (wallSnap.snappedWall && wallSnap.guides.length > 0) {
          finalSnap = { x: wallSnap.x, y: wallSnap.y, guides: wallSnap.guides };
        }
        
        // Check for nearby shared vertices
        const nearby = findNearbySharedVertices(finalSnap.x, finalSnap.y, allRooms, room.id, 8);
        if (nearby.length > 0) {
          finalSnap = { x: nearby[0].point[0], y: nearby[0].point[1], guides: finalSnap.guides };
        }
        
        handle.x(finalSnap.x); 
        handle.y(finalSnap.y);
        const flat = poly.points().slice();
        flat[i * 2] = finalSnap.x; 
        flat[i * 2 + 1] = finalSnap.y;
        poly.points(flat);
        this._drawGuides(finalSnap.guides);
        this._layer.batchDraw();
        if (this.handlesLayer) this.handlesLayer.batchDraw();
      });

      handle.on('dragend', () => {
        this._isDraggingHandle = false;
        this._clearGuides();
        const sibs = this._siblings(room, i);
        const s = smartSnap(handle.x(), handle.y(), sibs);
        
        // Also try wall snapping 
        const allRooms = store.getState().config.rooms;
        const wallSnap = smartSnapToWalls(handle.x(), handle.y(), allRooms, room.id, 12);
        
        let finalSnap = s;
        if (wallSnap.snappedWall && wallSnap.guides.length > 0) {
          finalSnap = { x: wallSnap.x, y: wallSnap.y };
        }
        
        // Check for nearby shared vertices
        const nearby = findNearbySharedVertices(finalSnap.x, finalSnap.y, allRooms, room.id, 8);
        if (nearby.length > 0) {
          finalSnap = { x: nearby[0].point[0], y: nearby[0].point[1] };
        }
        
        const newPoints = room.points.map((pt, idx) =>
          idx === i ? [Math.round(finalSnap.x), Math.round(finalSnap.y)] : pt
        );
        const config = store.getState().config;
        store.setConfig({
          rooms: config.rooms.map(r => r.id === room.id ? { ...r, points: newPoints } : r)
        });
      });

      handle.on('dblclick', () => {
        if (room.points.length <= 3) return;
        store.pushHistory();
        const config = store.getState().config;
        store.setConfig({
          rooms: config.rooms.map(r =>
            r.id === room.id ? { ...r, points: r.points.filter((_, idx) => idx !== i) } : r
          )
        });
        store.setUI({ subSelection: null });
      });

      targetLayer.add(handle);
    });
  }

  _renderWallHandles(room, poly, targetLayer, subSel, multiSub) {
    const pts = room.points;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      const mx = (a[0] + b[0]) / 2;
      const my = (a[1] + b[1]) / 2;

      const isSub = subSel?.kind === 'wall' && subSel?.index === i;
      const isMulti = multiSub.some(s => s.kind === 'wall' && s.roomId === room.id && s.index === i);

      let fill = '#3b82f6';
      let handleRadius = 6;
      if (isSub) { fill = '#ef4444'; handleRadius = 8; }
      else if (isMulti) { fill = '#06b6d4'; handleRadius = 7; }

      const handle = new Konva.RegularPolygon({
        x: mx, y: my, sides: 4, radius: handleRadius,
        fill,
        stroke: 'white', strokeWidth: 1.5,
        draggable: true, rotation: 45
      });

      const wallDx = b[0] - a[0];
      const wallDy = b[1] - a[1];
      const wallLen = Math.hypot(wallDx, wallDy) || 1;
      const nx = -wallDy / wallLen;
      const ny = wallDx / wallLen;
      const iA = i;
      const iB = (i + 1) % pts.length;

      // Block stage-level mousedown so select-tool doesn't interfere
      handle.on('mousedown', (e) => { e.cancelBubble = true; });

      handle.on('click', (e) => {
        e.cancelBubble = true;
        store.setUI({ subSelection: { kind: 'wall', roomId: room.id, index: i } });
      });

      handle.on('dragstart', () => {
        this._isDraggingHandle = true;
        store.pushHistory();
        store.setUI({ subSelection: { kind: 'wall', roomId: room.id, index: i } });
      });

      handle.on('dragmove', () => {
        const dx = handle.x() - mx;
        const dy = handle.y() - my;
        const proj = dx * nx + dy * ny;
        const testA = smartSnap(a[0] + proj * nx, a[1] + proj * ny, []);
        
        // Also try wall snapping for extended walls
        const allRooms = store.getState().config.rooms;
        const wallSnap = smartSnapToWalls(a[0] + proj * nx, a[1] + proj * ny, allRooms, room.id, 12);
        
        let finalPoint = testA;
        if (wallSnap.snappedWall && wallSnap.guides.length > 0) {
          finalPoint = { x: wallSnap.x, y: wallSnap.y };
        }
        
        const snappedProj = (finalPoint.x - a[0]) * nx + (finalPoint.y - a[1]) * ny;
        handle.x(mx + snappedProj * nx);
        handle.y(my + snappedProj * ny);
        const flat = poly.points().slice();
        flat[iA * 2] = a[0] + snappedProj * nx;
        flat[iA * 2 + 1] = a[1] + snappedProj * ny;
        flat[iB * 2] = b[0] + snappedProj * nx;
        flat[iB * 2 + 1] = b[1] + snappedProj * ny;
        poly.points(flat);
        this._layer.batchDraw();
        if (this.handlesLayer) this.handlesLayer.batchDraw();
      });

      handle.on('dragend', () => {
        this._isDraggingHandle = false;
        const dx = handle.x() - mx;
        const dy = handle.y() - my;
        const proj = dx * nx + dy * ny;
        const config = store.getState().config;
        const currentRoom = config.rooms.find(r => r.id === room.id);
        if (!currentRoom) return;
        
        // Try wall snapping when finishing drag
        const allRooms = config.rooms;
        const testPointA = a[0] + proj * nx;
        const testPointB = a[1] + proj * ny;
        const wallSnap = smartSnapToWalls(testPointA, testPointB, allRooms, room.id, 12);
        
        let finalA = [testPointA, testPointB];
        if (wallSnap.snappedWall && wallSnap.guides.length > 0) {
          const finalProj = (wallSnap.x - a[0]) * nx + (wallSnap.y - a[1]) * ny;
          finalA = [a[0] + finalProj * nx, a[1] + finalProj * ny];
        }
        
        const newPoints = currentRoom.points.map((p, idx) => {
          if (idx === iA) return [Math.round(finalA[0]), Math.round(finalA[1])];
          if (idx === iB) return [Math.round(finalA[0] + (b[0] - a[0])), Math.round(finalA[1] + (b[1] - a[1]))];
          return p;
        });
        store.setConfig({
          rooms: config.rooms.map(r => r.id === room.id ? { ...r, points: newPoints } : r)
        });
      });

      handle.on('dblclick', () => {
        store.pushHistory();
        const config = store.getState().config;
        const currentRoom = config.rooms.find(r => r.id === room.id);
        if (!currentRoom) return;
        const insertAt = iA + 1;
        const newPoints = [
          ...currentRoom.points.slice(0, insertAt),
          [Math.round(mx), Math.round(my)],
          ...currentRoom.points.slice(insertAt)
        ];
        store.setConfig({
          rooms: config.rooms.map(r => r.id === room.id ? { ...r, points: newPoints } : r)
        });
        store.setUI({ subSelection: null });
      });

      targetLayer.add(handle);
    }
  }
}
