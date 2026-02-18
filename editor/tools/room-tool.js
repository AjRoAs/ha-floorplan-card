import Konva from 'konva';
import { store } from '../state/editor-store.js';
import { snapToGridIfEnabled, smartSnapToWalls, findNearbySharedVertices } from '../utils/snap.js';
import { findSharedEdgePoints, areSegmentsColinear, isPointOnSegment } from '../utils/geometry.js';

/** Constrain point to angle from last vertex (degrees: 15, 45, 90) */
function snapPointToAngle(last, cursor, angleStepDeg) {
  if (!angleStepDeg || angleStepDeg <= 0) return cursor;
  const dx = cursor.x - last[0];
  const dy = cursor.y - last[1];
  const dist = Math.hypot(dx, dy);
  if (dist < 1) return cursor;
  let angle = Math.atan2(dy, dx) * 180 / Math.PI;
  if (angle < 0) angle += 360;
  const snapped = Math.round(angle / angleStepDeg) * angleStepDeg;
  const rad = (snapped % 360) * Math.PI / 180;
  return {
    x: last[0] + dist * Math.cos(rad),
    y: last[1] + dist * Math.sin(rad)
  };
}

const COLOR_PALETTE = [
  '#e2e8f0', '#dbeafe', '#fce7f3', '#fef3c7', 
  '#d1fae5', '#ede9fe', '#fee2e2', '#cffafe'
];

export class RoomTool {
  constructor(stage, layer) {
    this.stage = stage;
    this.layer = layer;
    this.vertices = [];
    this.tempShapes = [];
    this.colorIndex = 0;
    this.isActive = false;
    this.otherVerticesShapes = []; // Circles from other rooms
    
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
  }
  
  handleClick(e) {
    if (!this.isActive || e.evt.button !== 0) return;
    
    const pos = this.stage.getPointerPosition();
    let pt = { x: pos.x, y: pos.y };
    
    // **SPECIAL CASE: CLOSING POLYGON with Ctrl/Cmd + Click**
    // Allow closing at any time with 3+ vertices using modifier key
    if (this.vertices.length >= 3 && (e.evt.ctrlKey || e.evt.metaKey)) {
      // Close polygon directamente - no agregar punto extra
      this.closePolygon();
      return;
    }
    
    if (this.vertices.length >= 1) {
      const angleSnap = store.getState().ui.angleSnap || 0;
      pt = snapPointToAngle(this.vertices[this.vertices.length - 1], pt, angleSnap);
    }
    
    // Try to snap to walls of other rooms (inter-room, supports rotated walls)
    const allRooms = store.getState().config.rooms;
    const wallSnap = smartSnapToWalls(pt.x, pt.y, allRooms, null, 12);
    
    // Prefer wall snap if found, otherwise grid snap
    if (wallSnap.snappedWall) {
      pt = { x: wallSnap.x, y: wallSnap.y };
    } else {
      const snapped = snapToGridIfEnabled(pt, store);
      pt = snapped;
    }
    
    // Also check for nearby shared vertices (for exact point matching)
    const nearby = findNearbySharedVertices(pt.x, pt.y, allRooms, null, 8);
    if (nearby.length > 0) {
      // Snap to nearest vertex from other room
      pt = { x: nearby[0].point[0], y: nearby[0].point[1] };
    }
    
    // **CLOSING POLYGON: Auto-close if clicking ON first vertex (snap zone)**
    // If 3+ vertices and clicking very close to first vertex, auto-close with snap
    if (this.vertices.length >= 3) {
      const first = this.vertices[0];
      const dist = Math.hypot(pt.x - first[0], pt.y - first[1]);
      // Threshold 25px for automatic snap-close
      if (dist < 25) {
        // Close sin agregar punto extra - closePolygon() usa vertices existentes
        this.closePolygon();
        return;
      }
    }
    
    const point = [Math.round(pt.x), Math.round(pt.y)];
    
    // Validation: Check if point intercepts with existing rooms (geometry collision)
    const validityCheck = this._validateNewVertex(point);
    if (!validityCheck.valid) {
      const msg = validityCheck.message;
      if (validityCheck.canForce) {
        if (!confirm(msg + '\n¿Forzar creación?')) {
          return;
        }
      } else {
        alert(msg);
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
    this._drawOtherRoomVertices(); // Show other rooms' vertices
    
    // Get cursor position for snap detection
    const allRooms = store.getState().config.rooms;
    const pos = this.stage.getPointerPosition();
    let cursorSnap = { x: pos.x, y: pos.y };
    
    // Try to find what the cursor would snap to
    const nearby = findNearbySharedVertices(pos.x, pos.y, allRooms, null, 8);
    if (nearby.length > 0) {
      cursorSnap = { x: nearby[0].point[0], y: nearby[0].point[1] };
    }
    
    // Draw current room vertices
    this.vertices.forEach((v, i) => {
      const circle = new Konva.Circle({
        x: v[0], y: v[1], radius: 6,
        fill: i === 0 ? '#10b981' : '#ef4444', // First = green, others = red
        stroke: 'white', strokeWidth: 2
      });
      this.tempShapes.push(circle);
      this.layer.add(circle);
    });
    
    // Highlight snapeable vertices from other rooms
    for (const nearby of findNearbySharedVertices(pos.x, pos.y, allRooms, null, 15)) {
      const halo = new Konva.Circle({
        x: nearby.point[0],
        y: nearby.point[1],
        radius: 12,
        fill: 'rgba(34, 197, 94, 0.1)',
        stroke: '#22c55e',
        strokeWidth: 2,
        dash: [3, 3]
      });
      this.tempShapes.push(halo);
      this.layer.add(halo);
    }
    
    // Draw lines between vertices
    if (this.vertices.length > 1) {
      const points = this.vertices.flat();
      const line = new Konva.Line({
        points, stroke: '#3b82f6', strokeWidth: 2
      });
      this.tempShapes.push(line);
      this.layer.add(line);
    }
    
    // Draw dashed line from last to cursor (with snap preview)
    if (this.vertices.length > 0) {
      const last = this.vertices[this.vertices.length - 1];
      let preview = { x: pos.x, y: pos.y };
      const angleSnap = store.getState().ui.angleSnap || 0;
      if (angleSnap > 0) preview = snapPointToAngle(last, preview, angleSnap);
      preview = snapToGridIfEnabled(preview, store);
      
      // Apply shared vertex snap if close
      if (nearby.length > 0) {
        preview = { x: cursorSnap.x, y: cursorSnap.y };
      }
      
      // Check if close to first vertex (for closing)
      let dashed, dashStyle = [5, 5];
      let dashStroke = '#6b7280';
      if (this.vertices.length >= 3) {
        const first = this.vertices[0];
        const distToClose = Math.hypot(preview.x - first[0], preview.y - first[1]);
        if (distToClose < 25) {
          // Close enough to close polygon - update visuals
          preview = { x: first[0], y: first[1] };
          dashStroke = '#10b981'; // Use green to indicate closing is possible
          dashStyle = [3, 3];     // Denser dash pattern
        }
      }
      
      dashed = new Konva.Line({
        points: [last[0], last[1], preview.x, preview.y],
        stroke: dashStroke, strokeWidth: 1,
        dash: dashStyle
      });
      this.tempShapes.push(dashed);
      this.layer.add(dashed);
    }
    
    // Draw polygon fill if enough vertices
    if (this.vertices.length >= 3) {
      const poly = new Konva.Line({
        points: this.vertices.flat(),
        fill: 'rgba(59, 130, 246, 0.2)',
        closed: true
      });
      this.tempShapes.push(poly);
      this.layer.add(poly);
      
      // Draw closing instructions as overlay text
      const first = this.vertices[0];
      const instructionText = new Konva.Text({
        x: first[0] + 15,
        y: first[1] - 30,
        text: 'Click cerca • Ctrl+Click • Enter • Doble-Click',
        fontSize: 11,
        fontFamily: 'monospace',
        fill: '#10b981',
        backgroundColor: 'rgba(0,0,0,0.6)',
        padding: 4,
        cornerRadius: 3,
        listening: false
      });
      this.tempShapes.push(instructionText);
      this.layer.add(instructionText);
    }
    
    this.layer.batchDraw();
  }

  /**
   * Draw vertices from all other rooms (for visual reference when creating)
   * Shows as small semi-transparent circles
   */
  _drawOtherRoomVertices() {
    this._clearOtherVertices();
    const allRooms = store.getState().config.rooms;
    
    for (const room of allRooms) {
      for (const vertex of room.points) {
        // Check if this vertex is already in current room
        if (this.vertices.some(v => v[0] === vertex[0] && v[1] === vertex[1])) {
          continue; // Skip if already added
        }
        
        const circle = new Konva.Circle({
          x: vertex[0],
          y: vertex[1],
          radius: 3,
          fill: '#94a3b8', // Gray for reference
          stroke: '#334155', // Dark gray border
          strokeWidth: 0.5,
          opacity: 0.6
        });
        this.otherVerticesShapes.push(circle);
        this.layer.add(circle);
      }
    }
    
    this.layer.batchDraw();
  }

  _clearOtherVertices() {
    this.otherVerticesShapes.forEach(s => s.destroy());
    this.otherVerticesShapes = [];
  }
  
  clearTemp() {
    this.tempShapes.forEach(s => s.destroy());
    this.tempShapes = [];
  }
  
  closePolygon() {
    const name = prompt('Room name:', `Room ${store.getState().config.rooms.length + 1}`);
    if (!name) {
      this.clearTemp();
      this._clearOtherVertices();
      this.vertices = [];
      return;
    }
    
    const id = name.toLowerCase().replace(/[^a-z0-9]/g, '_');
    const color = COLOR_PALETTE[this.colorIndex % COLOR_PALETTE.length];
    this.colorIndex++;
    
    const points = this.vertices.map(v => [Math.round(v[0]), Math.round(v[1])]);
    
    // Final validation: check if room would have invalid geometry
    const validation = this._validateRoomGeometry(points);
    if (!validation.valid) {
      if (validation.isWarning) {
        if (!confirm(validation.message + '\n¿Crear de todas formas?')) {
          return;
        }
      } else {
        alert(validation.message);
        return;
      }
    }
    
    const room = {
      id,
      name,
      color,
      points,
      open_walls: []
    };
    
    const rooms = [...store.getState().config.rooms, room];
    store.setConfig({ rooms });
    
    this.clearTemp();
    this._clearOtherVertices();
    this.vertices = [];
    store.setActiveTool('select');
  }

  /**
   * Validate a new vertex before adding it
   * Checks for: self-intersection with room being drawn, collision with existing rooms, etc.
   */
  _validateNewVertex(point) {
    const rooms = store.getState().config.rooms;
    
    // Check if point is inside any existing room
    for (const room of rooms) {
      const inside = this._pointInPolygon(point, room.points);
      if (inside) {
        return {
          valid: false,
          message: `Punto dentro de habitación "${room.name}". No se pueden superponer habitaciones.`,
          canForce: false
        };
      }
    }
    
    return { valid: true };
  }

  /**
   * Validate complete room geometry
   * Checks for: self-intersections, minimum vertices, reasonable bounds
   */
  _validateRoomGeometry(points) {
    // Check minimum vertices
    if (points.length < 3) {
      return { valid: false, isWarning: false, message: 'Mínimo 3 vértices requeridos' };
    }

    // Check for self-intersections
    if (this._hasSegmentIntersections(points)) {
      return { 
        valid: false, 
        isWarning: false, 
        message: 'La habitación tiene autointersecciones (sides that cross)' 
      };
    }

    // Warn if very small
    const area = this._polygonArea(points);
    if (area < 100) {
      return { 
        valid: true, 
        isWarning: true, 
        message: 'Área muy pequeña. ¿Continuar?' 
      };
    }

    return { valid: true, isWarning: false };
  }

  _pointInPolygon(point, polygon) {
    let inside = false;
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
      const xi = polygon[i][0], yi = polygon[i][1];
      const xj = polygon[j][0], yj = polygon[j][1];
      
      const intersect = ((yi > point[1]) !== (yj > point[1])) &&
        (point[0] < (xj - xi) * (point[1] - yi) / (yj - yi) + xi);
      if (intersect) inside = !inside;
    }
    return inside;
  }

  /**
   * Check if polygon has self-intersecting edges
   */
  _hasSegmentIntersections(points) {
    for (let i = 0; i < points.length; i++) {
      for (let j = i + 2; j < points.length; j++) {
        // Don't check adjacent segments
        if (j === (i + 1) % points.length) continue;
        if (i === 0 && j === points.length - 1) continue;
        
        const p1 = points[i];
        const p2 = points[(i + 1) % points.length];
        const p3 = points[j];
        const p4 = points[(j + 1) % points.length];
        
        if (this._segmentsIntersect(p1, p2, p3, p4)) {
          return true;
        }
      }
    }
    return false;
  }

  /**
   * Check if two segments intersect (excluding endpoints)
   */
  _segmentsIntersect(p1, p2, p3, p4) {
    const ccw = (A, B, C) => (C[1] - A[1]) * (B[0] - A[0]) > (B[1] - A[1]) * (C[0] - A[0]);
    return ccw(p1, p3, p4) !== ccw(p2, p3, p4) && ccw(p1, p2, p3) !== ccw(p1, p2, p4);
  }

  _polygonArea(points) {
    let area = 0;
    for (let i = 0; i < points.length; i++) {
      const p1 = points[i];
      const p2 = points[(i + 1) % points.length];
      area += p1[0] * p2[1] - p2[0] * p1[1];
    }
    return Math.abs(area / 2);
  }
}
