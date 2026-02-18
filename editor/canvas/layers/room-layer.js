import Konva from 'konva';
import { store } from '../../state/editor-store.js';
import { smartSnap } from '../../utils/snap.js';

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
      if (e.detail.type === 'config' || e.detail.type === 'ui') {
        this.render();
      }
    });

    this.render();
  }

  setHandlesLayer(layer) {
    this.handlesLayer = layer;
    this.render();
  }

  render() {
    const { rooms } = store.getState().config;
    const { selection, editPoints, multiSubSelection } = store.getState().ui;

    // Dirty flag: include multiSubSelection in hash
    const multiHash = multiSubSelection?.length ? JSON.stringify(multiSubSelection) : '';
    const currentHash = `${rooms.map(r => `${r.id}-${JSON.stringify(r.points)}-${r.color}-${r.name}-${JSON.stringify(r.open_walls)}`).join('|')}|${selection?.type}-${selection?.id}|${editPoints}|${multiHash}`;
    if (this._lastRoomsHash === currentHash) return;
    this._lastRoomsHash = currentHash;

    this.group.destroyChildren();
    if (this.handlesLayer) this.handlesLayer.destroyChildren();

    rooms.forEach(room => {
      const isSelected = selection?.type === 'room' && selection?.id === room.id;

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
          stroke: isSelected ? '#3b82f6' : '#4b5563',
          strokeWidth: isSelected ? 6 : 4,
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
        store.setUI({ subSelection: { kind: 'vertex', roomId: room.id, index: i } });
      });

      handle.on('dragmove', () => {
        const sibs = this._siblings(room, i);
        const s = smartSnap(handle.x(), handle.y(), sibs);
        handle.x(s.x); handle.y(s.y);
        const flat = poly.points().slice();
        flat[i * 2] = s.x; flat[i * 2 + 1] = s.y;
        poly.points(flat);
        this._drawGuides(s.guides);
        this._layer.batchDraw();
        if (this.handlesLayer) this.handlesLayer.batchDraw();
      });

      handle.on('dragend', () => {
        this._isDraggingHandle = false;
        this._clearGuides();
        const sibs = this._siblings(room, i);
        const s = smartSnap(handle.x(), handle.y(), sibs);
        const newPoints = room.points.map((pt, idx) =>
          idx === i ? [Math.round(s.x), Math.round(s.y)] : pt
        );
        const config = store.getState().config;
        store.setConfig({
          rooms: config.rooms.map(r => r.id === room.id ? { ...r, points: newPoints } : r)
        });
      });

      handle.on('dblclick', () => {
        if (room.points.length <= 3) return;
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
        store.setUI({ subSelection: { kind: 'wall', roomId: room.id, index: i } });
      });

      handle.on('dragmove', () => {
        const dx = handle.x() - mx;
        const dy = handle.y() - my;
        const proj = dx * nx + dy * ny;
        const testA = smartSnap(a[0] + proj * nx, a[1] + proj * ny, []);
        const snappedProj = (testA.x - a[0]) * nx + (testA.y - a[1]) * ny;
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
        const newPoints = currentRoom.points.map((p, idx) => {
          if (idx === iA || idx === iB) {
            const s = smartSnap(p[0] + proj * nx, p[1] + proj * ny, []);
            return [Math.round(s.x), Math.round(s.y)];
          }
          return p;
        });
        store.setConfig({
          rooms: config.rooms.map(r => r.id === room.id ? { ...r, points: newPoints } : r)
        });
      });

      handle.on('dblclick', () => {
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
