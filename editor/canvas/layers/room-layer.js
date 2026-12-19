import Konva from 'konva';
import { store } from '../../state/editor-store.js';
import { smartSnap, smartSnapToWalls, findNearbySharedVertices } from '../../utils/snap.js';
import { recalculateOpenWalls, polygonAreaM2 } from '../../utils/geometry.js';

function _getContrastTextColor(hex) {
  if (!hex || typeof hex !== 'string' || !hex.startsWith('#')) return '#1e293b';
  const clean = hex.slice(1);
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  if (full.length !== 6) return '#1e293b';
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.55 ? '#1e293b' : '#f8fafc';
}

const _editorFloorPatternCache = new Map();

function _getEditorFloorPatternCanvas(material, color) {
  if (!material || material === 'default' || typeof document === 'undefined') return null;
  const key = `${material}|${color || '#e2e8f0'}`;
  if (_editorFloorPatternCache.has(key)) return _editorFloorPatternCache.get(key);
  const cvs = document.createElement('canvas');
  cvs.width = 64;
  cvs.height = 64;
  const ctx = cvs.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = color || '#e2e8f0';
  ctx.fillRect(0, 0, 64, 64);

  if (material === 'wood') {
    ctx.strokeStyle = 'rgba(0,0,0,0.18)';
    ctx.lineWidth = 1;
    for (let y = 0; y < 64; y += 16) {
      ctx.beginPath(); ctx.moveTo(0, y + 0.5); ctx.lineTo(64, y + 0.5); ctx.stroke();
      const jx = ((y * 2 + 24) % 64);
      ctx.beginPath(); ctx.moveTo(jx + 0.5, y); ctx.lineTo(jx + 0.5, y + 16); ctx.stroke();
    }
  } else if (material === 'ceramic') {
    ctx.strokeStyle = 'rgba(0,0,0,0.2)';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(0.5, 0.5, 32, 32);
    ctx.strokeRect(32.5, 32.5, 32, 32);
  } else if (material === 'stone') {
    ctx.strokeStyle = 'rgba(0,0,0,0.2)';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(1, 1, 30, 30);
    ctx.strokeRect(33, 1, 30, 30);
    ctx.strokeRect(-15, 33, 30, 30);
    ctx.strokeRect(17, 33, 30, 30);
    ctx.strokeRect(49, 33, 30, 30);
  } else if (material === 'carpet') {
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    for (let y = 2; y < 64; y += 8) for (let x = 2; x < 64; x += 8) ctx.fillRect(x, y, 2, 2);
  } else if (material === 'grass') {
    ctx.strokeStyle = 'rgba(0,0,0,0.2)';
    ctx.lineWidth = 1.1;
    [[10, 18], [34, 14], [50, 34], [18, 48], [44, 56]].forEach(([x, y]) => {
      ctx.beginPath(); ctx.moveTo(x - 2, y); ctx.lineTo(x, y - 5); ctx.lineTo(x + 2, y); ctx.stroke();
    });
  } else if (material === 'dirt') {
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    [[8, 12, 2], [28, 8, 1.5], [48, 20, 2.5], [16, 40, 2], [42, 48, 2], [56, 54, 1.5]].forEach(([x, y, r]) => {
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    });
  } else if (material === 'marble') {
    ctx.strokeStyle = 'rgba(0,0,0,0.14)';
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(0, 18); ctx.quadraticCurveTo(32, 12, 64, 48); ctx.stroke();
  } else if (material === 'concrete') {
    ctx.fillStyle = 'rgba(0,0,0,0.11)';
    [[12, 14], [44, 24], [24, 50], [52, 46]].forEach(([x, y]) => ctx.fillRect(x, y, 2, 2));
  }

  _editorFloorPatternCache.set(key, cvs);
  return cvs;
}

export class RoomLayer {
  constructor(parentLayer) {
    this.group = new Konva.Group();
    this._layer = parentLayer;
    parentLayer.add(this.group);
    this.handlesLayer = null;
    this._isDraggingHandle = false;
    this._guides = [];
    this._lastRoomsHash = null;

    this._onStoreChange = (e) => {
      if (this._isDraggingHandle) return;
      const { type, keys } = e.detail || {};
      if (type === 'ui') {
        this.render();
        return;
      }
      if (type === 'config' && (!keys || keys.some((k) => ['rooms', 'floors', 'scale_factor'].includes(k)))) {
        this.render();
      }
    };
    store.addEventListener('change', this._onStoreChange);

    this.render();
  }

  setHandlesLayer(layer) {
    this.handlesLayer = layer;
    this.render();
  }

  _getInvScale() {
    const stage = this._layer.getStage?.();
    return 1 / Math.max(stage?.scaleX?.() || 1, 0.2);
  }

  render() {
    const { rooms, scale_factor: sf = 1 } = store.getState().config;
    const { selection, subSelection, editPoints, multiSubSelection, multiSelection, layerVisibility, layerLocked } = store.getState().ui;
    const rev = store.configRevision;

    const isVisible = layerVisibility?.structure !== false;
    this.group.visible(isVisible);
    if (this.handlesLayer) this.handlesLayer.visible(isVisible);
    if (!isVisible) {
      this._lastRoomsHash = null;
      this._layer.batchDraw();
      if (this.handlesLayer) this.handlesLayer.batchDraw();
      return;
    }

    const isLocked = layerLocked?.structure === true;
    const subHash = subSelection ? `${subSelection.kind}-${subSelection.roomId}-${subSelection.index}` : '';
    const multiHash = multiSubSelection?.length ? JSON.stringify(multiSubSelection) : '';
    const multiSelHash = multiSelection?.length ? JSON.stringify(multiSelection) : '';
    const invScaleBucket = Math.round(this._getInvScale() * 10);
    const currentHash = `${rev}|${selection?.type}-${selection?.id}|${subHash}|${editPoints}|${isLocked}|${invScaleBucket}|${multiHash}|${multiSelHash}`;
    if (this._lastRoomsHash === currentHash) return;
    this._lastRoomsHash = currentHash;

    this.group.destroyChildren();
    if (this.handlesLayer) this.handlesLayer.destroyChildren();

    rooms.forEach((room) => {
      if (!room.points?.length) return;
      const isSelected = selection?.type === 'room' && selection?.id === room.id;
      const isMulti = (multiSelection || []).some((s) => s.type === 'room' && s.id === room.id);

      const patImg = _getEditorFloorPatternCanvas(room.floor_material, room.color || '#e2e8f0');
      const poly = new Konva.Line({
        points: room.points.flat(),
        ...(patImg
          ? { fillPatternImage: patImg, fillPatternRepeat: 'repeat' }
          : { fill: room.color || '#e2e8f0' }),
        stroke: 'transparent',
        strokeWidth: 0,
        closed: true,
        opacity: 0.85,
        hitStrokeWidth: 12,
      });
      this.group.add(poly);

      // Draw each wall segment and keep references so live handle dragging updates walls too
      const openWalls = room.open_walls || [];
      const pts = room.points;
      const wallLines = [];
      const invScale = this._getInvScale();
      for (let wi = 0; wi < pts.length; wi++) {
        const wa = pts[wi];
        const wb = pts[(wi + 1) % pts.length];
        const isOpen = openWalls.includes(wi);
        const wallLine = new Konva.Line({
          points: [wa[0], wa[1], wb[0], wb[1]],
          stroke: isSelected ? '#3b82f6' : isMulti ? '#f59e0b' : '#4b5563',
          strokeWidth: isSelected ? 6 : isMulti ? 5 : 4,
          lineCap: 'round',
          lineJoin: 'round',
          dash: isOpen ? [8, 8] : [],
          opacity: isOpen ? 0.5 : 1,
          hitStrokeWidth: 12,
          listening: false,
        });
        this.group.add(wallLine);
        wallLines.push(wallLine);

        // Architectural wall length dimension tag for selected room
        if (isSelected) {
          const dx = wb[0] - wa[0];
          const dy = wb[1] - wa[1];
          const lenCm = Math.hypot(dx, dy) * sf;
          if (lenCm >= 25) {
            const mx = (wa[0] + wb[0]) / 2;
            const my = (wa[1] + wb[1]) / 2;
            const dimLabel = lenCm >= 100 ? `${(lenCm / 100).toFixed(2)} m` : `${Math.round(lenCm)} cm`;
            const dimText = new Konva.Text({
              text: dimLabel,
              fontSize: 10 * invScale,
              fontStyle: 'bold',
              fill: '#93c5fd',
              padding: 2 * invScale,
              listening: false,
            });
            const pw = dimText.width() + 4 * invScale;
            const ph = dimText.height();
            const dimGrp = new Konva.Group({ x: mx, y: my, listening: false });
            dimGrp.add(new Konva.Rect({
              x: -pw / 2,
              y: -ph / 2,
              width: pw,
              height: ph,
              fill: 'rgba(15, 23, 42, 0.86)',
              stroke: 'rgba(59, 130, 246, 0.55)',
              strokeWidth: 1 * invScale,
              cornerRadius: 3 * invScale,
              listening: false,
            }));
            dimText.x(-dimText.width() / 2);
            dimText.y(-dimText.height() / 2);
            dimGrp.add(dimText);
            this.group.add(dimGrp);
          }
        }
      }

      if (room.name) {
        const cx = room.points.reduce((s, p) => s + p[0], 0) / room.points.length;
        const cy = room.points.reduce((s, p) => s + p[1], 0) / room.points.length;
        const textColor = _getContrastTextColor(room.color || '#e2e8f0');
        const areaM2 = polygonAreaM2(room.points, sf);
        const textStr = areaM2 >= 0.1 ? `${room.name}\n${areaM2.toFixed(1)} m²` : room.name;
        const label = new Konva.Text({
          x: cx,
          y: cy,
          text: textStr,
          fill: textColor,
          fontSize: 13,
          fontStyle: 'bold',
          lineHeight: 1.3,
          align: 'center',
          listening: false,
        });
        label.offsetX(label.width() / 2);
        label.offsetY(label.height() / 2);
        this.group.add(label);
      }

      const tgt = this.handlesLayer || this._layer;

      if (isSelected && editPoints) {
        const roomLocked = isLocked || room.locked === true;
        this._renderVertexHandles(room, poly, wallLines, tgt, subSelection, multiSubSelection || [], roomLocked);
        this._renderWallHandles(room, poly, wallLines, tgt, subSelection, multiSubSelection || [], roomLocked);
      }
    });

    this._layer.batchDraw();
    if (this.handlesLayer) this.handlesLayer.batchDraw();
  }

  _syncWallLinesFromPoly(poly, wallLines) {
    const flat = poly.points();
    const n = wallLines.length;
    for (let i = 0; i < n; i++) {
      const next = (i + 1) % n;
      wallLines[i].points([flat[i * 2], flat[i * 2 + 1], flat[next * 2], flat[next * 2 + 1]]);
    }
  }

  _siblings(room, excludeIndex) {
    return room.points.filter((_, i) => i !== excludeIndex);
  }

  _drawGuides(guides) {
    this._clearGuides();
    const tgt = this.handlesLayer || this._layer;
    const invScale = this._getInvScale();
    for (const g of guides || []) {
      let pts = null;
      if (g.axis === 'x' && typeof g.value === 'number') {
        pts = [g.value, -99999, g.value, 99999];
      } else if (g.axis === 'y' && typeof g.value === 'number') {
        pts = [-99999, g.value, 99999, g.value];
      } else if (g.axis === 'perpendicular' && typeof g.x === 'number' && typeof g.targetX === 'number') {
        pts = [g.x, g.y, g.targetX, g.targetY];
      }
      if (!pts) continue;

      const line = new Konva.Line({
        points: pts,
        stroke: '#f97316',
        strokeWidth: 1.2 * invScale,
        dash: [4 * invScale, 4 * invScale],
        listening: false,
        name: '_guide',
      });
      tgt.add(line);
      this._guides.push(line);
    }
    tgt.batchDraw();
  }

  _clearGuides() {
    this._guides.forEach((l) => l.destroy());
    this._guides = [];
  }

  _renderVertexHandles(room, poly, wallLines, targetLayer, subSel, multiSub, isLocked) {
    const invScale = this._getInvScale();
    room.points.forEach((p, i) => {
      const isSub = subSel?.kind === 'vertex' && subSel?.roomId === room.id && subSel?.index === i;
      const isMulti = multiSub.some((s) => s.kind === 'vertex' && s.roomId === room.id && s.index === i);

      let fill = '#3b82f6';
      let radius = 7 * invScale;
      if (isSub) {
        fill = '#ef4444';
        radius = 9 * invScale;
      } else if (isMulti) {
        fill = '#f59e0b';
        radius = 8 * invScale;
      }

      const handle = new Konva.Circle({
        x: p[0],
        y: p[1],
        radius,
        fill,
        stroke: 'white',
        strokeWidth: 1.8 * invScale,
        draggable: !isLocked,
      });

      handle.on('mousedown', (e) => { e.cancelBubble = true; });
      handle.on('click', (e) => {
        e.cancelBubble = true;
        store.setUI({ subSelection: { kind: 'vertex', roomId: room.id, index: i } });
      });

      if (!isLocked) {
        handle.on('dragstart', () => {
          this._isDraggingHandle = true;
          store.beginTransaction();
          store.setUI({ subSelection: { kind: 'vertex', roomId: room.id, index: i } });
        });

        handle.on('dragmove', () => {
          const sibs = this._siblings(room, i);
          const s = smartSnap(handle.x(), handle.y(), sibs);
          const allRooms = store.getState().config.rooms;
          const wallSnap = smartSnapToWalls(handle.x(), handle.y(), allRooms, room.id, 12);

          let finalSnap = s;
          if (wallSnap.snappedWall && wallSnap.guides.length > 0) {
            finalSnap = { x: wallSnap.x, y: wallSnap.y, guides: wallSnap.guides };
          }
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
          this._syncWallLinesFromPoly(poly, wallLines);
          this._drawGuides(finalSnap.guides);
          this._layer.batchDraw();
          if (this.handlesLayer) this.handlesLayer.batchDraw();
        });

        handle.on('dragend', () => {
          this._isDraggingHandle = false;
          this._clearGuides();
          const sibs = this._siblings(room, i);
          const s = smartSnap(handle.x(), handle.y(), sibs);
          const allRooms = store.getState().config.rooms;
          const wallSnap = smartSnapToWalls(handle.x(), handle.y(), allRooms, room.id, 12);

          let finalSnap = s;
          if (wallSnap.snappedWall && wallSnap.guides.length > 0) {
            finalSnap = { x: wallSnap.x, y: wallSnap.y };
          }
          const nearby = findNearbySharedVertices(finalSnap.x, finalSnap.y, allRooms, room.id, 8);
          if (nearby.length > 0) {
            finalSnap = { x: nearby[0].point[0], y: nearby[0].point[1] };
          }

          const newPoints = room.points.map((pt, idx) =>
            idx === i ? [Math.round(finalSnap.x), Math.round(finalSnap.y)] : pt
          );
          const config = store.getState().config;
          store.setConfig({
            rooms: config.rooms.map((r) => (r.id === room.id ? { ...r, points: newPoints } : r)),
          });
          store.endTransaction();
        });

        handle.on('dblclick', () => {
          if (room.points.length <= 3) return;
          store.pushHistory();
          const config = store.getState().config;
          store.setConfig({
            rooms: config.rooms.map((r) =>
              r.id === room.id
                ? {
                    ...r,
                    points: r.points.filter((_, idx) => idx !== i),
                    open_walls: recalculateOpenWalls(r.open_walls, 'delete', i),
                  }
                : r
            ),
          });
          store.setUI({ subSelection: null });
        });
      }

      targetLayer.add(handle);
    });
  }

  _renderWallHandles(room, poly, wallLines, targetLayer, subSel, multiSub, isLocked) {
    const pts = room.points;
    const invScale = this._getInvScale();
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      const mx = (a[0] + b[0]) / 2;
      const my = (a[1] + b[1]) / 2;

      const isSub = subSel?.kind === 'wall' && subSel?.roomId === room.id && subSel?.index === i;
      const isMulti = multiSub.some((s) => s.kind === 'wall' && s.roomId === room.id && s.index === i);

      let fill = '#3b82f6';
      let handleRadius = 5.5 * invScale;
      if (isSub) {
        fill = '#ef4444';
        handleRadius = 7.5 * invScale;
      } else if (isMulti) {
        fill = '#06b6d4';
        handleRadius = 6.5 * invScale;
      }

      const handle = new Konva.RegularPolygon({
        x: mx,
        y: my,
        sides: 4,
        radius: handleRadius,
        fill,
        stroke: 'white',
        strokeWidth: 1.5 * invScale,
        draggable: !isLocked,
        rotation: 45,
      });

      const wallDx = b[0] - a[0];
      const wallDy = b[1] - a[1];
      const wallLen = Math.hypot(wallDx, wallDy) || 1;
      const nx = -wallDy / wallLen;
      const ny = wallDx / wallLen;
      const iA = i;
      const iB = (i + 1) % pts.length;

      handle.on('mousedown', (e) => { e.cancelBubble = true; });
      handle.on('click', (e) => {
        e.cancelBubble = true;
        store.setUI({ subSelection: { kind: 'wall', roomId: room.id, index: i } });
      });

      if (!isLocked) {
        handle.on('dragstart', () => {
          this._isDraggingHandle = true;
          store.beginTransaction();
          store.setUI({ subSelection: { kind: 'wall', roomId: room.id, index: i } });
        });

        handle.on('dragmove', () => {
          const dx = handle.x() - mx;
          const dy = handle.y() - my;
          const proj = dx * nx + dy * ny;
          const testA = smartSnap(a[0] + proj * nx, a[1] + proj * ny, []);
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
          this._syncWallLinesFromPoly(poly, wallLines);
          this._layer.batchDraw();
          if (this.handlesLayer) this.handlesLayer.batchDraw();
        });

        handle.on('dragend', () => {
          this._isDraggingHandle = false;
          const dx = handle.x() - mx;
          const dy = handle.y() - my;
          const proj = dx * nx + dy * ny;
          const config = store.getState().config;
          const currentRoom = config.rooms.find((r) => r.id === room.id);
          if (!currentRoom) {
            store.endTransaction();
            return;
          }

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
            rooms: config.rooms.map((r) => (r.id === room.id ? { ...r, points: newPoints } : r)),
          });
          store.endTransaction();
        });

        handle.on('dblclick', () => {
          store.pushHistory();
          const config = store.getState().config;
          const currentRoom = config.rooms.find((r) => r.id === room.id);
          if (!currentRoom) return;
          const insertAt = iA + 1;
          const newPoints = [
            ...currentRoom.points.slice(0, insertAt),
            [Math.round(mx), Math.round(my)],
            ...currentRoom.points.slice(insertAt),
          ];
          store.setConfig({
            rooms: config.rooms.map((r) =>
              r.id === room.id
                ? {
                    ...r,
                    points: newPoints,
                    open_walls: recalculateOpenWalls(r.open_walls, 'insert', insertAt),
                  }
                : r
            ),
          });
          store.setUI({ subSelection: null });
        });
      }

      targetLayer.add(handle);
    }
  }

  destroy() {
    store.removeEventListener('change', this._onStoreChange);
    this._clearGuides();
    this.group.destroy();
  }
}
