import Konva from 'konva';
import { store } from '../state/editor-store.js';
import { snapToGridIfEnabled, smartSnapToWalls, findNearbySharedVertices } from '../utils/snap.js';
import {
  stageToContent,
  polygonAreaM2,
  isPointOnPolygonEdge,
  buildRectPoints,
  buildCirclePoints,
  buildEllipsePoints,
} from '../utils/geometry.js';
import { t } from '../../src/i18n/index.js';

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

/**
 * Compute intersection of line (p1→p2) with finite segment (s1→s2) if it exists within [0, 1].
 * Lets an angle-locked wall (e.g. horizontal/vertical) terminate flush on an existing room wall.
 */
function intersectLineWithSegment(p1, p2, s1, s2) {
  const rX = p2.x - p1[0];
  const rY = p2.y - p1[1];
  const sX = s2[0] - s1[0];
  const sY = s2[1] - s1[1];
  const denom = rX * sY - rY * sX;
  if (Math.abs(denom) < 1e-6) return null;
  const qpx = s1[0] - p1[0];
  const qpy = s1[1] - p1[1];
  const u = (qpx * rY - qpy * rX) / denom;
  const tRay = (qpx * sY - qpy * sX) / denom;
  if (u >= -0.02 && u <= 1.02 && tRay > 0) {
    const uc = Math.max(0, Math.min(1, u));
    return { x: s1[0] + uc * sX, y: s1[1] + uc * sY };
  }
  return null;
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
    this.dragStart = null;
    this.isDraggingShape = false;
    this.tempShapes = [];
    this.colorIndex = 0;
    this.isActive = false;
    this.otherVerticesShapes = [];

    this.handleMouseDown = this.handleMouseDown.bind(this);
    this.handleMouseMove = this.handleMouseMove.bind(this);
    this.handleMouseUp = this.handleMouseUp.bind(this);
    this.handleKeyDown = this.handleKeyDown.bind(this);
    this.handleDblClick = this.handleDblClick.bind(this);
    this._onStoreChange = (e) => {
      if (e.detail?.type === 'ui' && this.isActive) {
        // Reset in-progress drawing when switching roomShape
        const shape = this._shape();
        if (shape !== this._lastShape) {
          this._lastShape = shape;
          this._resetDrawing();
          this.drawTemp();
        }
      }
    };
  }

  _shape() {
    return store.getState().ui.roomShape || 'polygon';
  }

  activate() {
    this.isActive = true;
    this._lastShape = this._shape();
    this.stage.on('mousedown', this.handleMouseDown);
    this.stage.on('mousemove', this.handleMouseMove);
    this.stage.on('mouseup', this.handleMouseUp);
    this.stage.on('dblclick', this.handleDblClick);
    document.addEventListener('keydown', this.handleKeyDown);
    store.addEventListener('change', this._onStoreChange);
    this._drawOtherRoomVertices();
  }

  deactivate() {
    this.isActive = false;
    this.stage.off('mousedown', this.handleMouseDown);
    this.stage.off('mousemove', this.handleMouseMove);
    this.stage.off('mouseup', this.handleMouseUp);
    this.stage.off('dblclick', this.handleDblClick);
    document.removeEventListener('keydown', this.handleKeyDown);
    store.removeEventListener('change', this._onStoreChange);
    this._resetDrawing();
    this._clearOtherVertices();
  }

  _resetDrawing() {
    this.clearTemp();
    this.vertices = [];
    this.dragStart = null;
    this.isDraggingShape = false;
  }

  /**
   * Unified magnetic point resolver:
   *  1. Existing room vertex snap (strong magnet)
   *  2. Existing room wall segment snap (connects flush onto any wall of another room!)
   *  3. Angle snap (for polygon walls) + Grid snap
   */
  _resolvePoint(rawPos, prevVertex = null, { allowAngleSnap = true } = {}) {
    const allRooms = store.getState().config.rooms || [];
    const invScale = 1 / Math.max(this.stage.scaleX(), 0.15);

    // 1) Direct snap to existing room corners (highest priority — guarantees airtight shared corners!)
    const nearbyVerts = findNearbySharedVertices(rawPos.x, rawPos.y, allRooms, null, 14 * invScale);
    if (nearbyVerts.length > 0) {
      return {
        x: nearbyVerts[0].point[0],
        y: nearbyVerts[0].point[1],
        snapKind: 'vertex',
        snappedWall: null,
      };
    }

    // 2) Apply angle constraint when extending a polygon wall
    let pt = { x: rawPos.x, y: rawPos.y };
    const angleSnap = allowAngleSnap && prevVertex ? (store.getState().ui.angleSnap || 0) : 0;
    if (angleSnap > 0 && prevVertex) {
      pt = snapPointToAngle(prevVertex, pt, angleSnap);
    }

    // 3) Snap magnetically to existing room wall segments (finite [0,1] segments!)
    const wallSnap = smartSnapToWalls(pt.x, pt.y, allRooms, null, 16 * invScale);
    if (wallSnap.snappedWall) {
      let wx = wallSnap.x;
      let wy = wallSnap.y;
      // If angle-constrained, try intersecting the exact angle ray with the wall segment
      // so horizontal/vertical walls land squarely ON the other room's wall!
      if (angleSnap > 0 && prevVertex && wallSnap.snappedWall.segStart && wallSnap.snappedWall.segEnd) {
        const hit = intersectLineWithSegment(
          prevVertex,
          pt,
          wallSnap.snappedWall.segStart,
          wallSnap.snappedWall.segEnd
        );
        if (hit && Math.hypot(hit.x - wallSnap.x, hit.y - wallSnap.y) < 28 * invScale) {
          wx = Math.round(hit.x);
          wy = Math.round(hit.y);
        }
      }
      return {
        x: wx,
        y: wy,
        snapKind: 'wall',
        snappedWall: wallSnap.snappedWall,
      };
    }

    // Also check wall snap on raw cursor if angle constraint pulled it away from a nearby wall
    if (angleSnap > 0) {
      const rawWallSnap = smartSnapToWalls(rawPos.x, rawPos.y, allRooms, null, 12 * invScale);
      if (rawWallSnap.snappedWall) {
        return {
          x: rawWallSnap.x,
          y: rawWallSnap.y,
          snapKind: 'wall',
          snappedWall: rawWallSnap.snappedWall,
        };
      }
    }

    // 4) Grid snap fallback. With an angle lock, snap only the length so the
    // segment keeps its exact angle (an off-grid start vertex would otherwise drift).
    if (angleSnap > 0 && prevVertex) {
      const { grid } = store.getState().ui;
      const len = Math.hypot(pt.x - prevVertex[0], pt.y - prevVertex[1]);
      const step = grid?.snap && grid.size > 0 ? grid.size : 1;
      const k = len > 0 ? (Math.round(len / step) * step) / len : 0;
      return {
        x: Math.round(prevVertex[0] + (pt.x - prevVertex[0]) * k),
        y: Math.round(prevVertex[1] + (pt.y - prevVertex[1]) * k),
        snapKind: 'grid',
        snappedWall: null,
      };
    }
    const snapped = snapToGridIfEnabled(pt, store);
    return {
      x: Math.round(snapped.x),
      y: Math.round(snapped.y),
      snapKind: 'grid',
      snappedWall: null,
    };
  }

  _computeShapePoints(shape, start, end, shiftKey = false) {
    let dx = end.x - start.x;
    let dy = end.y - start.y;

    if (shape === 'rect') {
      if (shiftKey) {
        const side = Math.max(Math.abs(dx), Math.abs(dy));
        dx = Math.sign(dx || 1) * side;
        dy = Math.sign(dy || 1) * side;
      }
      return buildRectPoints(start.x, start.y, start.x + dx, start.y + dy);
    }

    if (shape === 'circle') {
      const r = Math.max(10, Math.round(Math.hypot(dx, dy)));
      return buildCirclePoints(start.x, start.y, r, 28);
    }

    if (shape === 'ellipse') {
      if (shiftKey) {
        const side = Math.max(Math.abs(dx), Math.abs(dy));
        dx = Math.sign(dx || 1) * side;
        dy = Math.sign(dy || 1) * side;
      }
      const cx = start.x + dx / 2;
      const cy = start.y + dy / 2;
      const rx = Math.max(10, Math.abs(dx) / 2);
      const ry = Math.max(10, Math.abs(dy) / 2);
      return buildEllipsePoints(cx, cy, rx, ry, 32);
    }

    return [];
  }

  handleMouseDown(e) {
    if (!this.isActive || e.evt.button !== 0) return;
    if (store.getState().ui.layerLocked?.structure) return;

    const contentPos = stageToContent(this.stage);
    if (!contentPos) return;

    const shape = this._shape();
    if (shape === 'polygon') {
      // Native click count; Konva fires dblclick for 2 fast clicks at different spots
      this._lastDownDetail = e.evt.detail || 1;
      if (this._lastDownDetail >= 2) return;
      this._handlePolygonClick(e, contentPos);
      return;
    }

    // Simple shape tools (rect / circle / ellipse): support BOTH click-drag AND 2-click!
    const resolved = this._resolvePoint(contentPos, null, { allowAngleSnap: false });
    if (!this.dragStart) {
      this.dragStart = { x: resolved.x, y: resolved.y };
      this.isDraggingShape = true;
      this.drawTemp(e.evt);
    } else {
      // Second click finishes the shape
      this._finishSimpleShape(resolved, e.evt.shiftKey);
    }
  }

  handleMouseUp(e) {
    if (!this.isActive || e.evt.button !== 0) return;
    const shape = this._shape();
    if (shape === 'polygon' || !this.isDraggingShape || !this.dragStart) return;

    const contentPos = stageToContent(this.stage);
    if (!contentPos) return;
    const resolved = this._resolvePoint(contentPos, null, { allowAngleSnap: false });

    // If user dragged > 15cm, finish immediately on mouseup; otherwise stay armed for 2nd click!
    const dist = Math.hypot(resolved.x - this.dragStart.x, resolved.y - this.dragStart.y);
    if (dist >= 15) {
      this._finishSimpleShape(resolved, e.evt.shiftKey);
    } else {
      this.isDraggingShape = false;
    }
  }

  _finishSimpleShape(endPt, shiftKey = false) {
    const shape = this._shape();
    const start = this.dragStart;
    if (!start) return;

    const dx = Math.abs(endPt.x - start.x);
    const dy = Math.abs(endPt.y - start.y);
    const dist = Math.hypot(dx, dy);
    if (dist < 15 || (shape !== 'circle' && (dx < 10 || dy < 10))) {
      this._resetDrawing();
      this.drawTemp();
      return;
    }

    const points = this._computeShapePoints(shape, start, endPt, shiftKey);
    this._commitRoom(points);
  }

  _handlePolygonClick(e, contentPos) {
    // Close polygon with Ctrl/Cmd + Click
    if (this.vertices.length >= 3 && (e.evt.ctrlKey || e.evt.metaKey)) {
      this.closePolygon();
      return;
    }

    const invScale = 1 / Math.max(this.stage.scaleX(), 0.15);
    const prev = this.vertices.length > 0 ? this.vertices[this.vertices.length - 1] : null;
    const resolved = this._resolvePoint(contentPos, prev, { allowAngleSnap: true });

    // Auto-close when clicking near first vertex
    if (this.vertices.length >= 3) {
      const first = this.vertices[0];
      if (Math.hypot(resolved.x - first[0], resolved.y - first[1]) < 22 * invScale) {
        this.closePolygon();
        return;
      }
    }

    const point = [Math.round(resolved.x), Math.round(resolved.y)];

    // Avoid duplicate consecutive vertices
    if (prev && Math.hypot(point[0] - prev[0], point[1] - prev[1]) < 2) return;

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
    this.drawTemp(e.evt);
  }

  handleMouseMove(e) {
    if (!this.isActive) return;
    this.drawTemp(e?.evt);
  }

  handleDblClick() {
    if (this._shape() === 'polygon' && this.vertices.length >= 3 && this._lastDownDetail >= 2) {
      this.closePolygon();
    }
  }

  handleKeyDown(e) {
    if (!this.isActive) return;
    if (e.key === 'Escape') {
      this._resetDrawing();
      this.drawTemp();
    }
    if (e.key === 'Backspace' && this._shape() === 'polygon' && this.vertices.length > 0) {
      e.preventDefault();
      e.stopPropagation();
      this.vertices.pop();
      this.drawTemp();
    }
    if (e.key === 'Enter' && this._shape() === 'polygon' && this.vertices.length >= 3) {
      this.closePolygon();
    }
  }

  drawTemp(evt = null) {
    this.clearTemp();
    this._drawOtherRoomVertices();

    const pos = stageToContent(this.stage);
    if (!pos) {
      this.layer.batchDraw();
      return;
    }

    const sf = store.getState().config.scale_factor || 1;
    const invScale = 1 / Math.max(this.stage.scaleX(), 0.15);
    const shape = this._shape();
    const prev = shape === 'polygon' && this.vertices.length > 0
      ? this.vertices[this.vertices.length - 1]
      : null;

    const resolved = this._resolvePoint(pos, prev, { allowAngleSnap: shape === 'polygon' });

    // ── Magnetic snap visual feedback (works BEFORE 1st click and while drawing!) ──
    if (resolved.snappedWall?.segStart && resolved.snappedWall?.segEnd) {
      const { segStart, segEnd } = resolved.snappedWall;
      const wallHi = new Konva.Line({
        points: [segStart[0], segStart[1], segEnd[0], segEnd[1]],
        stroke: '#10b981',
        strokeWidth: 4 * invScale,
        opacity: 0.75,
        listening: false,
      });
      this.tempShapes.push(wallHi);
      this.layer.add(wallHi);
    }

    if (resolved.snapKind === 'vertex' || resolved.snapKind === 'wall') {
      const snapRing = new Konva.Circle({
        x: resolved.x,
        y: resolved.y,
        radius: (resolved.snapKind === 'vertex' ? 9 : 7) * invScale,
        fill: 'rgba(16, 185, 129, 0.22)',
        stroke: '#10b981',
        strokeWidth: 2 * invScale,
        listening: false,
      });
      this.tempShapes.push(snapRing);
      this.layer.add(snapRing);
    }

    // ── Simple shape preview (Rect / Circle / Ellipse) ──
    if (shape !== 'polygon') {
      if (this.dragStart) {
        const pts = this._computeShapePoints(shape, this.dragStart, resolved, !!evt?.shiftKey);
        if (pts.length >= 3) {
          const poly = new Konva.Line({
            points: pts.flat(),
            fill: 'rgba(59, 130, 246, 0.22)',
            stroke: '#3b82f6',
            strokeWidth: 2 * invScale,
            closed: true,
            listening: false,
          });
          this.tempShapes.push(poly);
          this.layer.add(poly);

          // Live dimensions + area badge
          const xs = pts.map((p) => p[0]);
          const ys = pts.map((p) => p[1]);
          const wCm = Math.round((Math.max(...xs) - Math.min(...xs)) * sf);
          const dCm = Math.round((Math.max(...ys) - Math.min(...ys)) * sf);
          const areaM2 = polygonAreaM2(pts, sf).toFixed(1);
          const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
          const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
          const labelTxt = shape === 'circle'
            ? `Ø ${wCm} cm · ${areaM2} m²`
            : `${wCm} × ${dCm} cm · ${areaM2} m²`;

          const lbl = new Konva.Label({ x: cx, y: cy, listening: false });
          lbl.add(new Konva.Tag({
            fill: 'rgba(15, 23, 42, 0.9)',
            stroke: '#3b82f6',
            strokeWidth: 1 * invScale,
            cornerRadius: 4 * invScale,
          }));
          lbl.add(new Konva.Text({
            text: labelTxt,
            fontSize: 11 * invScale,
            fontFamily: 'monospace',
            fill: '#e0f2fe',
            padding: 4 * invScale,
          }));
          lbl.offsetX(lbl.width() / 2);
          lbl.offsetY(lbl.height() / 2);
          this.tempShapes.push(lbl);
          this.layer.add(lbl);
        }

        // Start anchor dot
        const startDot = new Konva.Circle({
          x: this.dragStart.x,
          y: this.dragStart.y,
          radius: 5 * invScale,
          fill: '#10b981',
          stroke: '#fff',
          strokeWidth: 1.5 * invScale,
          listening: false,
        });
        this.tempShapes.push(startDot);
        this.layer.add(startDot);
      }

      this.layer.batchDraw();
      return;
    }

    // ── Polygon mode preview ──
    if (this.vertices.length === 0) {
      this.layer.batchDraw();
      return;
    }

    // Placed vertices
    this.vertices.forEach((v, i) => {
      const circle = new Konva.Circle({
        x: v[0],
        y: v[1],
        radius: 5.5 * invScale,
        fill: i === 0 ? '#10b981' : '#3b82f6',
        stroke: 'white',
        strokeWidth: 1.8 * invScale,
        listening: false,
      });
      this.tempShapes.push(circle);
      this.layer.add(circle);
    });

    // Placed wall segments
    if (this.vertices.length > 1) {
      const line = new Konva.Line({
        points: this.vertices.flat(),
        stroke: '#3b82f6',
        strokeWidth: 2.2 * invScale,
        listening: false,
      });
      this.tempShapes.push(line);
      this.layer.add(line);
    }

    // Rubber-band active segment
    const last = this.vertices[this.vertices.length - 1];
    let preview = { x: resolved.x, y: resolved.y };
    let dashStyle = [5 * invScale, 5 * invScale];
    let dashStroke = resolved.snapKind === 'wall' || resolved.snapKind === 'vertex' ? '#10b981' : '#60a5fa';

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
      strokeWidth: 1.8 * invScale,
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
        fill: 'rgba(15, 23, 42, 0.88)',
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

    // Polygon preview fill + live area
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
        fill: 'rgba(15, 23, 42, 0.88)',
        stroke: '#10b981',
        strokeWidth: 1 * invScale,
        cornerRadius: 4 * invScale,
      }));
      hint.add(new Konva.Text({
        text: `${areaM2} m² · Enter`,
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
    const allRooms = store.getState().config.rooms || [];
    const invScale = 1 / Math.max(this.stage.scaleX(), 0.15);

    for (const room of allRooms) {
      for (const vertex of room.points) {
        if (this.vertices.some((v) => v[0] === vertex[0] && v[1] === vertex[1])) continue;
        const circle = new Konva.Circle({
          x: vertex[0],
          y: vertex[1],
          radius: 3.5 * invScale,
          fill: '#38bdf8',
          stroke: '#0f172a',
          strokeWidth: 0.8 * invScale,
          opacity: 0.72,
          listening: false,
        });
        this.otherVerticesShapes.push(circle);
        this.layer.add(circle);
      }
    }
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
    const points = this.vertices.map((v) => [Math.round(v[0]), Math.round(v[1])]);
    this._commitRoom(points);
  }

  _commitRoom(points) {
    const validation = this._validateRoomGeometry(points);
    if (!validation.valid) {
      if (validation.isWarning) {
        if (!confirm(validation.message)) return;
      } else {
        alert(validation.message);
        return;
      }
    }

    const roomsList = store.getState().config.rooms || [];
    const name = `${t('editor.props.room')} ${roomsList.length + 1}`;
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

    const room = { id, name, color, points, open_walls: [] };

    store.pushHistory();
    store.setConfig({ rooms: [...roomsList, room] });

    this._resetDrawing();
    this._clearOtherVertices();
    store.setUI({ activeTool: 'select', selection: { type: 'room', id } });
  }

  _validateNewVertex(point) {
    const rooms = store.getState().config.rooms || [];
    for (const room of rooms) {
      // Points ON another room's wall or corner are valid shared-wall connections!
      if (isPointOnPolygonEdge(point, room.points, 3)) continue;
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
