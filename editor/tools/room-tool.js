import Konva from 'konva';
import { store } from '../state/editor-store.js';
import { snapToGridIfEnabled, smartSnapToWalls, findNearbySharedVertices } from '../utils/snap.js';
import { stageToContent, polygonAreaM2 } from '../utils/geometry.js';

/** Constrain point to angle from last vertex (degrees: 15, 45, 90) */
function snapPointToAngle(last, cursor, angleStepDeg) {
  if (!angleStepDeg || angleStepDeg <= 0) return cursor;
  const dx = cursor.x - last[0];
  const dy = cursor.y - last[1];
  const dist = Math.hypot(dx, dy);
  if (dist < 1) return cursor;
  let angle = (Math.atan2(dy, dx) * 180) / Math.PI;
  if (angle < 0) angle += 360;
  const snapped = Math.round(angle / angleStepDeg) * angleStepDeg;
  const rad = ((snapped % 360) * Math.PI) / 180;
  return {
    x: last[0] + dist * Math.cos(rad),
    y: last[1] + dist * Math.sin(rad),
  };
}

const COLOR_PALETTE = [
  '#e2e8f0', '#dbeafe', '#fce7f3', '#fef3c7',
  '#d1fae5', '#ede9fe', '#fee2e2', '#cffafe',
];

export class RoomTool {
  constructor(stage, layer) {
    this.stage = stage;
    this.layer = layer;
    this.vertices = [];
    this.tempShapes = [];
    this.colorIndex = 0;
    this.isActive = false;
    this.otherVerticesShapes = [];

    this.handleClick = this.handleClick.bind(this);
    this.handleMouseMove = this.handleMouseMove.bind(this);
    this.handleKeyDown = this.handleKeyDown.bind(this);
    this.handleDblClick = this.handleDblClick.bind(this);
  }

  activate() {
    this.isActive = true;
    this.stage.on('click', this.handleClick);
    this.stage.on('mousemove', this.handleMouseMove);
    this.stage.on('dblclick', this.handleDblClick);
    document.addEventListener('keydown', this.handleKeyDown);
  }

  deactivate() {
    this.isActive = false;
    this.stage.off('click', this.handleClick);
    this.stage.off('mousemove', this.handleMouseMove);
    this.stage.off('dblclick', this.handleDblClick);
    document.removeEventListener('keydown', this.handleKeyDown);
    this.clearTemp();
    this._clearOtherVertices();
    this.vertices = [];
  }

  handleClick(e) {
    if (!this.isActive || e.evt.button !== 0) return;
    if (store.getState().ui.layerLocked?.structure) return;

    const contentPos = stageToContent(this.stage);
    if (!contentPos) return;
    let pt = { x: contentPos.x, y: contentPos.y };

    // Close polygon with Ctrl/Cmd + Click
    if (this.vertices.length >= 3 && (e.evt.ctrlKey || e.evt.metaKey)) {
      this.closePolygon();
      return;
    }

    if (this.vertices.length >= 1) {
      const angleSnap = store.getState().ui.angleSnap || 0;
      pt = snapPointToAngle(this.vertices[this.vertices.length - 1], pt, angleSnap);
    }

    const allRooms = store.getState().config.rooms;
    const invScale = 1 / Math.max(this.stage.scaleX(), 0.15);
    const wallSnap = smartSnapToWalls(pt.x, pt.y, allRooms, null, 12 * invScale);

    if (wallSnap.snappedWall) {
      pt = { x: wallSnap.x, y: wallSnap.y };
    } else {
      pt = snapToGridIfEnabled(pt, store);
    }

    const nearby = findNearbySharedVertices(pt.x, pt.y, allRooms, null, 8 * invScale);
    if (nearby.length > 0) {
      pt = { x: nearby[0].point[0], y: nearby[0].point[1] };
    }

    // Auto-close when clicking near first vertex
    if (this.vertices.length >= 3) {
      const first = this.vertices[0];
      const dist = Math.hypot(pt.x - first[0], pt.y - first[1]);
      if (dist < 22 * invScale) {
        this.closePolygon();
        return;
      }
    }

    const point = [Math.round(pt.x), Math.round(pt.y)];

    // Avoid duplicate consecutive vertices (e.g. from double-click firing two clicks first)
    if (this.vertices.length > 0) {
      const prev = this.vertices[this.vertices.length - 1];
      if (Math.hypot(point[0] - prev[0], point[1] - prev[1]) < 2) return;
    }

    const validityCheck = this._validateNewVertex(point);
    if (!validityCheck.valid) {
      if (validityCheck.canForce) {
        if (!confirm(validityCheck.message)) return;
      } else {
        alert(validityCheck.message);
        return;
      }
    }

    this.vertices.push(point);
    this.drawTemp();
  }

  handleMouseMove() {
    if (!this.isActive || this.vertices.length === 0) return;
    this.drawTemp();
  }

  handleDblClick() {
    if (this.vertices.length >= 3) {
      this.closePolygon();
    }
  }

  handleKeyDown(e) {
    if (e.key === 'Escape') {
      this.clearTemp();
      this._clearOtherVertices();
      this.vertices = [];
    }
    if (e.key === 'Enter' && this.vertices.length >= 3) {
      this.closePolygon();
    }
  }

  drawTemp() {
    this.clearTemp();
    this._drawOtherRoomVertices();

    const pos = stageToContent(this.stage);
    if (!pos) return;

    const allRooms = store.getState().config.rooms;
    const sf = store.getState().config.scale_factor || 1;
    const invScale = 1 / Math.max(this.stage.scaleX(), 0.15);

    let cursorSnap = { x: pos.x, y: pos.y };
    const nearby = findNearbySharedVertices(pos.x, pos.y, allRooms, null, 8 * invScale);
    if (nearby.length > 0) {
      cursorSnap = { x: nearby[0].point[0], y: nearby[0].point[1] };
    }

    // Current vertices
    this.vertices.forEach((v, i) => {
      const circle = new Konva.Circle({
        x: v[0],
        y: v[1],
        radius: 5.5 * invScale,
        fill: i === 0 ? '#10b981' : '#ef4444',
        stroke: 'white',
        strokeWidth: 1.8 * invScale,
        listening: false,
      });
      this.tempShapes.push(circle);
      this.layer.add(circle);
    });

    // Nearby snap halos
    for (const nb of findNearbySharedVertices(pos.x, pos.y, allRooms, null, 15 * invScale)) {
      const halo = new Konva.Circle({
        x: nb.point[0],
        y: nb.point[1],
        radius: 10 * invScale,
        fill: 'rgba(34, 197, 94, 0.12)',
        stroke: '#22c55e',
        strokeWidth: 1.5 * invScale,
        dash: [3 * invScale, 3 * invScale],
        listening: false,
      });
      this.tempShapes.push(halo);
      this.layer.add(halo);
    }

    // Segments between placed vertices
    if (this.vertices.length > 1) {
      const line = new Konva.Line({
        points: this.vertices.flat(),
        stroke: '#3b82f6',
        strokeWidth: 2 * invScale,
        listening: false,
      });
      this.tempShapes.push(line);
      this.layer.add(line);
    }

    // Active rubber-band segment + live dimension/angle badge
    if (this.vertices.length > 0) {
      const last = this.vertices[this.vertices.length - 1];
      let preview = { x: pos.x, y: pos.y };
      const angleSnap = store.getState().ui.angleSnap || 0;
      if (angleSnap > 0) preview = snapPointToAngle(last, preview, angleSnap);
      preview = snapToGridIfEnabled(preview, store);
      if (nearby.length > 0) preview = { x: cursorSnap.x, y: cursorSnap.y };

      let dashStyle = [5 * invScale, 5 * invScale];
      let dashStroke = '#60a5fa';
      if (this.vertices.length >= 3) {
        const first = this.vertices[0];
        if (Math.hypot(preview.x - first[0], preview.y - first[1]) < 22 * invScale) {
          preview = { x: first[0], y: first[1] };
          dashStroke = '#10b981';
          dashStyle = [3 * invScale, 3 * invScale];
        }
      }

      const dashed = new Konva.Line({
        points: [last[0], last[1], preview.x, preview.y],
        stroke: dashStroke,
        strokeWidth: 1.5 * invScale,
        dash: dashStyle,
        listening: false,
      });
      this.tempShapes.push(dashed);
      this.layer.add(dashed);

      // Live segment length & angle tag
      const segLen = Math.round(Math.hypot(preview.x - last[0], preview.y - last[1]) * sf);
      if (segLen > 1) {
        let deg = Math.round((Math.atan2(preview.y - last[1], preview.x - last[0]) * 180) / Math.PI);
        if (deg < 0) deg += 360;
        const dimLabel = new Konva.Label({
          x: (last[0] + preview.x) / 2,
          y: (last[1] + preview.y) / 2 - 14 * invScale,
          listening: false,
        });
        dimLabel.add(new Konva.Tag({
          fill: 'rgba(15, 23, 42, 0.85)',
          cornerRadius: 3 * invScale,
        }));
        dimLabel.add(new Konva.Text({
          text: `${segLen} cm · ${deg}°`,
          fontSize: 11 * invScale,
          fontFamily: 'monospace',
          fill: '#e2e8f0',
          padding: 3 * invScale,
        }));
        this.tempShapes.push(dimLabel);
        this.layer.add(dimLabel);
      }
    }

    // Polygon preview fill + live area + closing hint (proper Konva.Label + Tag)
    if (this.vertices.length >= 3) {
      const poly = new Konva.Line({
        points: this.vertices.flat(),
        fill: 'rgba(59, 130, 246, 0.2)',
        closed: true,
        listening: false,
      });
      this.tempShapes.push(poly);
      this.layer.add(poly);

      const areaM2 = polygonAreaM2(this.vertices, sf).toFixed(1);
      const first = this.vertices[0];
      const hint = new Konva.Label({
        x: first[0] + 12 * invScale,
        y: first[1] - 28 * invScale,
        listening: false,
      });
      hint.add(new Konva.Tag({
        fill: 'rgba(15, 23, 42, 0.85)',
        stroke: '#10b981',
        strokeWidth: 1 * invScale,
        cornerRadius: 4 * invScale,
      }));
      hint.add(new Konva.Text({
        text: `${areaM2} m² • Enter / Ctrl+Click`,
        fontSize: 11 * invScale,
        fontFamily: 'monospace',
        fill: '#34d399',
        padding: 4 * invScale,
      }));
      this.tempShapes.push(hint);
      this.layer.add(hint);
    }

    this.layer.batchDraw();
  }

  _drawOtherRoomVertices() {
    this._clearOtherVertices();
    const allRooms = store.getState().config.rooms;
    const invScale = 1 / Math.max(this.stage.scaleX(), 0.15);

    for (const room of allRooms) {
      for (const vertex of room.points) {
        if (this.vertices.some((v) => v[0] === vertex[0] && v[1] === vertex[1])) continue;
        const circle = new Konva.Circle({
          x: vertex[0],
          y: vertex[1],
          radius: 3 * invScale,
          fill: '#94a3b8',
          stroke: '#334155',
          strokeWidth: 0.5 * invScale,
          opacity: 0.6,
          listening: false,
        });
        this.otherVerticesShapes.push(circle);
        this.layer.add(circle);
      }
    }
    this.layer.batchDraw();
  }

  _clearOtherVertices() {
    this.otherVerticesShapes.forEach((s) => s.destroy());
    this.otherVerticesShapes = [];
  }

  clearTemp() {
    this.tempShapes.forEach((s) => s.destroy());
    this.tempShapes = [];
  }

  closePolygon() {
    const roomsList = store.getState().config.rooms;
    const name = prompt('Room name:', `Room ${roomsList.length + 1}`);
    if (!name) {
      this.clearTemp();
      this._clearOtherVertices();
      this.vertices = [];
      return;
    }

    const baseId = name
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '') || 'room';
    const existingIds = new Set(roomsList.map((r) => r.id));
    const id = store._uniqueId(baseId, existingIds);

    const color = COLOR_PALETTE[this.colorIndex % COLOR_PALETTE.length];
    this.colorIndex++;

    const points = this.vertices.map((v) => [Math.round(v[0]), Math.round(v[1])]);
    const validation = this._validateRoomGeometry(points);
    if (!validation.valid) {
      if (validation.isWarning) {
        if (!confirm(validation.message)) return;
      } else {
        alert(validation.message);
        return;
      }
    }

    const room = { id, name, color, points, open_walls: [] };

    store.pushHistory();
    store.setConfig({ rooms: [...roomsList, room] });

    this.clearTemp();
    this._clearOtherVertices();
    this.vertices = [];
    store.setUI({ activeTool: 'select', selection: { type: 'room', id } });
  }

  _validateNewVertex(point) {
    const rooms = store.getState().config.rooms;
    for (const room of rooms) {
      if (this._pointInPolygon(point, room.points)) {
        return {
          valid: false,
          message: `Point inside existing room "${room.name}".`,
          canForce: false,
        };
      }
    }
    return { valid: true };
  }

  _validateRoomGeometry(points) {
    if (points.length < 3) {
      return { valid: false, isWarning: false, message: 'Minimum 3 vertices required.' };
    }
    if (this._hasSegmentIntersections(points)) {
      return { valid: false, isWarning: false, message: 'Room polygon has self-intersecting edges.' };
    }
    if (this._polygonArea(points) < 100) {
      return { valid: true, isWarning: true, message: 'Room area is very small. Continue?' };
    }
    return { valid: true, isWarning: false };
  }

  _pointInPolygon(point, polygon) {
    let inside = false;
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
      const xi = polygon[i][0], yi = polygon[i][1];
      const xj = polygon[j][0], yj = polygon[j][1];
      const intersect = ((yi > point[1]) !== (yj > point[1])) &&
        (point[0] < ((xj - xi) * (point[1] - yi)) / (yj - yi) + xi);
      if (intersect) inside = !inside;
    }
    return inside;
  }

  _hasSegmentIntersections(points) {
    const n = points.length;
    for (let i = 0; i < n; i++) {
      const a1 = points[i], a2 = points[(i + 1) % n];
      for (let j = i + 2; j < n; j++) {
        if (i === 0 && j === n - 1) continue;
        const b1 = points[j], b2 = points[(j + 1) % n];
        if (this._segmentsIntersect(a1, a2, b1, b2)) return true;
      }
    }
    return false;
  }

  _segmentsIntersect(a1, a2, b1, b2) {
    const ccw = (p1, p2, p3) => (p3[1] - p1[1]) * (p2[0] - p1[0]) > (p2[1] - p1[1]) * (p3[0] - p1[0]);
    return ccw(a1, b1, b2) !== ccw(a2, b1, b2) && ccw(a1, a2, b1) !== ccw(a1, a2, b2);
  }

  _polygonArea(points) {
    let area = 0;
    for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
      area += points[j][0] * points[i][1] - points[i][0] * points[j][1];
    }
    return Math.abs(area) / 2;
  }
}
