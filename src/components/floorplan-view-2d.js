import { LitElement, html, svg, css } from 'lit';
import { getProjectedDist } from '../utils/helpers';
import { getIcon } from '../utils/icons';
import { DIMENSIONS, COLORS } from '../constants';
import { resolveEntityPosition, resolveRoomCenter, resolveWindowConfig, getItemEntities } from '../utils/configResolver';
import { passesDeviceFilter, isHeatmapRelevant } from '../utils/filterUtils';
import { getHeatmapColor } from '../utils/luts';
import { getCameraDirection } from '../utils/cameraDirection';

export class FloorplanView2D extends LitElement {
  static properties = {
    config: { type: Object },
    entities: { type: Object },
    viewSubMode: { type: String },
    deviceFilters: { type: Object },
    heatmapSensorType: { type: String },
    selectedRoomId: { type: String },
    _panX: { state: true },
    _panY: { state: true },
    _zoom: { state: true },
    _isPanning: { state: true },
  };

  static styles = css`
    :host {
      display: block;
      width: 100%;
      height: 100%;
      cursor: grab;
      overflow: hidden;
      touch-action: none;
    }
    :host(.panning) {
      cursor: grabbing;
    }
    .room {
      cursor: pointer;
      transition: fill 0.3s ease;
    }
    .room:hover {
        filter: brightness(0.95);
    }
    text {
      pointer-events: none;
      user-select: none;
    }
  `;

  constructor() {
    super();
    this._panX = 0;
    this._panY = 0;
    this._zoom = 1;
    this._isPanning = false;
    this._lastPointer = { x: 0, y: 0 };
    this._panStart = { x: 0, y: 0 };
    this._didPan = false;
    this._lastPinchDist = 0;
    this._lastPinchCenter = null;
  }

  connectedCallback() {
    super.connectedCallback();
    this._boundWheel = this._handleWheel.bind(this);
    this._boundPointerDown = this._handlePointerDown.bind(this);
    this._boundPointerMove = this._handlePointerMove.bind(this);
    this._boundPointerUp = this._handlePointerUp.bind(this);
    this._boundTouchMove = this._handleTouchMove.bind(this);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    window.removeEventListener('pointermove', this._boundPointerMove);
    window.removeEventListener('pointerup', this._boundPointerUp);
    this.removeEventListener('touchmove', this._boundTouchMove, { passive: false });
  }

  firstUpdated() {
    this.addEventListener('touchmove', this._boundTouchMove, { passive: false });
  }

  updated(changedProperties) {
    super.updated?.(changedProperties);
    this.classList.toggle('panning', this._isPanning);
  }

  _screenToSvg(clientX, clientY) {
    const svg = this.shadowRoot?.querySelector('svg');
    if (!svg) return null;
    const pt = svg.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;
    const ctm = svg.getScreenCTM();
    if (!ctm) return null;
    return pt.matrixTransform(ctm.inverse());
  }

  _handleWheel(e) {
    e.preventDefault();
    const svg = this.shadowRoot?.querySelector('svg');
    if (!svg) return;
    const pt = this._screenToSvg(e.clientX, e.clientY);
    if (!pt) return;
    const factor = 1 - e.deltaY * DIMENSIONS.ZOOM_SENSITIVITY;
    const newZoom = Math.max(DIMENSIONS.ZOOM_MIN, Math.min(DIMENSIONS.ZOOM_MAX, this._zoom * factor));
    this._panX = pt.x - (pt.x - this._panX) * (newZoom / this._zoom);
    this._panY = pt.y - (pt.y - this._panY) * (newZoom / this._zoom);
    this._zoom = newZoom;
  }

  _handlePointerDown(e) {
    if (e.button !== 0) return;
    this._panStart = { x: e.clientX, y: e.clientY };
    this._lastPointer = { x: e.clientX, y: e.clientY };
    this._didPan = false;
    this._isPanning = true;
    window.addEventListener('pointermove', this._boundPointerMove);
    window.addEventListener('pointerup', this._boundPointerUp);
  }

  _handlePointerMove(e) {
    if (!this._isPanning) return;
    const dx = e.clientX - this._lastPointer.x;
    const dy = e.clientY - this._lastPointer.y;
    if (Math.abs(dx) > DIMENSIONS.PAN_DRAG_THRESHOLD || Math.abs(dy) > DIMENSIONS.PAN_DRAG_THRESHOLD) {
      if (!this._didPan) {
        this._didPan = true;
        this.setPointerCapture?.(e.pointerId);
        if (this.selectedRoomId) {
          this.dispatchEvent(new CustomEvent('room-select', { detail: { room: null }, bubbles: true, composed: true }));
        }
      }
    }
    const svg = this.shadowRoot?.querySelector('svg');
    if (!svg || !this._vbWidth || !this._vbHeight) return;
    const rect = svg.getBoundingClientRect();
    const scale = Math.min(rect.width / this._vbWidth, rect.height / this._vbHeight);
    if (scale <= 0) return;
    this._panX += dx / scale;
    this._panY += dy / scale;
    this._lastPointer = { x: e.clientX, y: e.clientY };
  }

  _handlePointerUp(e) {
    if (!this._isPanning) return;
    this._isPanning = false;
    if (this._didPan) this.releasePointerCapture?.(e.pointerId);
    window.removeEventListener('pointermove', this._boundPointerMove);
    window.removeEventListener('pointerup', this._boundPointerUp);
  }

  render() {
    if (!this.config) return html``;
    
    // Bounds calculation
    let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity;
    this.config.rooms.forEach(r => {
        r.points.forEach(p => {
            minX = Math.min(minX, p[0]);
            maxX = Math.max(maxX, p[0]);
            minZ = Math.min(minZ, p[1]);
            maxZ = Math.max(maxZ, p[1]);
        });
    });
    const padding = DIMENSIONS.VIEW_2D_PADDING;
    const vbWidth = maxX - minX + padding * 2;
    const vbHeight = maxZ - minZ + padding * 2;
    const viewBox = `${minX - padding} ${minZ - padding} ${vbWidth} ${vbHeight}`;
    this._vbWidth = vbWidth;
    this._vbHeight = vbHeight;

    // Exterior sensor for heatmap edge color
    let extVal = null;
    let extColor = COLORS.CLIMATE_EXTERIOR_DEFAULT;
    const isHeatmap = this.viewSubMode === 'heatmap';
    if (isHeatmap) {
        const extSensor = this.config.entities.find(e => e.type === 'sensor' && (e.entity_id.includes('exterior') || e.entity_id.includes('outdoor')));
        if (extSensor && this.entities?.[extSensor.entity_id]) {
            extVal = parseFloat(this.entities[extSensor.entity_id].state);
            const dc = this.entities[extSensor.entity_id]?.attributes?.device_class;
            extColor = getHeatmapColor(this.heatmapSensorType || 'temperature', extVal, undefined, undefined);
        }
    }

    const transform = `translate(${this._panX}, ${this._panY}) scale(${this._zoom})`;

    return html`
      <svg 
        width="100%" 
        height="100%" 
        viewBox="${viewBox}" 
        preserveAspectRatio="xMidYMid meet"
        @wheel="${this._handleWheel}"
        @pointerdown="${this._handlePointerDown}"
        @dblclick="${this._handleDoubleClick}"
      >
        <g transform="${transform}">
        <defs>
          ${isHeatmap ? this.config.rooms.map(room => {
             const sensor = this.config.entities.find(e => e.room === room.id && isHeatmapRelevant(e, this.heatmapSensorType || 'temperature', this.entities));
             
             if (sensor && this.entities?.[sensor.entity_id]) {
                  const val = parseFloat(this.entities[sensor.entity_id].state);
                  const centerColor = getHeatmapColor(this.heatmapSensorType || 'temperature', val, undefined, undefined);
                  const mixVal = extVal != null ? (val * 0.7) + (extVal * 0.3) : val;
                  const edgeColor = getHeatmapColor(this.heatmapSensorType || 'temperature', mixVal, undefined, undefined);
                  
                  return svg`
                    <radialGradient id="grad-${room.id}" cx="50%" cy="50%" r="50%" fx="50%" fy="50%">
                        <stop offset="0%" stop-color="${centerColor}" />
                        <stop offset="85%" stop-color="${edgeColor}" />
                    </radialGradient>
                  `;
             }
             return '';
          }) : ''}
        </defs>

        <!-- Exterior Background (heatmap mode) -->
        ${isHeatmap ? svg`
            <rect x="${minX - DIMENSIONS.VIEW_2D_EXTERIOR_EXPAND}" y="${minZ - DIMENSIONS.VIEW_2D_EXTERIOR_EXPAND}" width="${maxX - minX + DIMENSIONS.VIEW_2D_EXTERIOR_EXPAND * 2}" height="${maxZ - minZ + DIMENSIONS.VIEW_2D_EXTERIOR_EXPAND * 2}" fill="${extColor}" opacity="0.6"/>
        ` : ''}

        <!-- Rooms -->
        <g>
          ${this.config.rooms.map(room => {
             // Resolve room center (auto-calculate if not provided)
             const resolvedRoom = resolveRoomCenter(room);
             
             // Always generate closed polygon path for fill
             const fillPathData = resolvedRoom.points.map((p, i) => `${i===0?'M':'L'} ${p[0]} ${p[1]}`).join(' ') + ' Z';
             
             // Generate wall lines path with door cutouts
             const wallSegments = [];
             const wallIndices = resolvedRoom.walls || [...Array(resolvedRoom.points.length).keys()];
             
             wallIndices.forEach(i => {
               const a = resolvedRoom.points[i];
               const b = resolvedRoom.points[(i + 1) % resolvedRoom.points.length];
               
               // Find doors on this wall segment
               const doorsOnWall = [];
               if (this.config.doors) {
                 this.config.doors.forEach(door => {
                   const d = getProjectedDist(door.x, door.z, a[0], a[1], b[0], b[1]);
                   if (d !== null) {
                     const doorW = door.w || DIMENSIONS.DOOR_WIDTH;
                     doorsOnWall.push({ dist: d, halfWidth: doorW / 2 });
                   }
                 });
               }
               
               // Sort doors by position along the wall
               doorsOnWall.sort((x, y) => x.dist - y.dist);
               
               // Calculate wall direction
               const dx = b[0] - a[0];
               const dz = b[1] - a[1];
               const wallLength = Math.hypot(dx, dz);
               const dirX = dx / wallLength;
               const dirZ = dz / wallLength;
               
               // Generate segments between doors
               let prevEnd = 0;
               doorsOnWall.forEach(door => {
                 const doorStart = Math.max(0, door.dist - door.halfWidth);
                 const doorEnd = Math.min(wallLength, door.dist + door.halfWidth);
                 
                 // Draw segment before door if there's space
                 if (doorStart > prevEnd + 1) {
                   const sx = a[0] + dirX * prevEnd;
                   const sz = a[1] + dirZ * prevEnd;
                   const ex = a[0] + dirX * doorStart;
                   const ez = a[1] + dirZ * doorStart;
                   wallSegments.push(`M ${sx} ${sz} L ${ex} ${ez}`);
                 }
                 
                 prevEnd = doorEnd;
               });
               
               // Draw final segment after last door
               if (prevEnd < wallLength - 1) {
                 const sx = a[0] + dirX * prevEnd;
                 const sz = a[1] + dirZ * prevEnd;
                 wallSegments.push(`M ${sx} ${sz} L ${b[0]} ${b[1]}`);
               } else if (doorsOnWall.length === 0) {
                 // No doors on this wall, draw complete segment
                 wallSegments.push(`M ${a[0]} ${a[1]} L ${b[0]} ${b[1]}`);
               }
             });
             
             const wallPathData = wallSegments.join(' ');
             
             let fillColor = resolvedRoom.color;
             let heatmapValue = null;
             let heatmapUnit = '';
             if (isHeatmap) {
                const sensor = this.config.entities.find(e => e.room === resolvedRoom.id && isHeatmapRelevant(e, this.heatmapSensorType || 'temperature', this.entities));
                if (sensor && this.entities?.[sensor.entity_id]) {
                    fillColor = `url(#grad-${resolvedRoom.id})`;
                    heatmapValue = this.entities[sensor.entity_id].state;
                    heatmapUnit = this.entities[sensor.entity_id].attributes?.unit_of_measurement || '';
                } else if (resolvedRoom.open_walls?.length > 0) {
                    fillColor = extColor;
                } else {
                    fillColor = COLORS.CLIMATE_MISSING;
                }
             }

             const isDimmed = this.selectedRoomId && this.selectedRoomId !== resolvedRoom.id;
             const roomOpacity = isDimmed ? DIMENSIONS.ENTITIES_3D.ROOM_DIM_OPACITY_2D : 1;
             return svg`
              <!-- Room fill area -->
              <path 
                class="room"
                d="${fillPathData}"
                fill="${fillColor}"
                stroke="none"
                opacity="${roomOpacity}"
                @click="${() => this._handleRoomClick(resolvedRoom)}"
              />
              <!-- Room walls -->
              <path 
                class="room-walls"
                d="${wallPathData}"
                fill="none"
                stroke="${COLORS.WALL_2D}"
                stroke-width="${DIMENSIONS.LINE_WIDTH_2D}"
                opacity="${roomOpacity}"
                @click="${() => this._handleRoomClick(resolvedRoom)}"
              />
              <!-- Room Label -->
              ${resolvedRoom.center ? svg`
                 <text x="${resolvedRoom.center.x}" y="${resolvedRoom.center.z}" 
                       text-anchor="middle" fill="${COLORS.ROOM_LABEL}" font-size="${DIMENSIONS.FONT_SIZE_2D}" font-weight="bold" opacity="${DIMENSIONS.ROOM_LABEL_OPACITY}">
                   ${resolvedRoom.name}
                 </text>
                 ${isHeatmap && heatmapValue != null ? svg`
                   <text x="${resolvedRoom.center.x}" y="${resolvedRoom.center.z + 24}" 
                         text-anchor="middle" fill="${COLORS.ROOM_LABEL}" font-size="${DIMENSIONS.FONT_SIZE_2D * 0.9}" opacity="0.95">
                     ${heatmapValue}${heatmapUnit}
                   </text>
                 ` : ''}
              ` : ''}
             `;
          })}
        </g>
        
        <!-- Windows -->
        <g>
            ${this.config.windows ? this.config.windows.map(win => {
                // Resolve window configuration (width/height from percentage or explicit values)
                const resolvedWin = resolveWindowConfig(win, DIMENSIONS.DEFAULT_WALL_LENGTH, DIMENSIONS.WALL_HEIGHT);
                const w = resolvedWin.w;
                const h = DIMENSIONS.WALL_THICKNESS; // Wall thickness in 2D (thickness of wall line)
                return svg`
                  <g transform="translate(${win.x}, ${win.z}) rotate(${win.rot || 0})">
                    <!-- White sill -->
                    <rect x="${-w/2}" y="${-h/2}" width="${w}" height="${h}" fill="${COLORS.WINDOW_SILL}" />
                    <rect x="${-w/2}" y="${-h/2}" width="4" height="${h}" fill="${COLORS.WINDOW_FRAME}" />
                    <rect x="${w/2 - 4}" y="${-h/2}" width="4" height="${h}" fill="${COLORS.WINDOW_FRAME}" />
                    <rect x="${-w/2 + 4}" y="-2" width="${w - 8}" height="4" fill="${COLORS.WINDOW_GLASS}" stroke="${COLORS.WINDOW_GLASS_STROKE}" stroke-width="${DIMENSIONS.LINE_WIDTH_2D/6}" />
                  </g>
                `;
            }): ''}
        </g>

        <!-- Doors -->
        <g>
            ${this.config.doors ? this.config.doors.map(door => {
                const w = door.w || DIMENSIONS.DOOR_WIDTH;
                const h = DIMENSIONS.WALL_THICKNESS;
                const swingOut = door.swing === 'out';
                
                // Check door state from entities (any open = door open)
                let isOpen = false;
                const doorEntities = getItemEntities(door);
                if (this.entities && doorEntities.length) {
                  isOpen = doorEntities.some(eid => {
                    const s = this.entities[eid]?.state;
                    return s === 'on' || s === 'open';
                  });
                }
                
                return svg`
                  <g transform="translate(${door.x}, ${door.z}) rotate(${door.rot || 0})">
                     <!-- Clear floor -->
                     <rect x="${-w/2}" y="${-h/2}" width="${w}" height="${h}" fill-opacity="0" />

                     <!-- Jambs -->
                     <rect x="${-w/2}" y="${-h/2}" width="5" height="${h}" fill="${COLORS.DOOR_FRAME}" />
                     <rect x="${w/2 - 5}" y="${-h/2}" width="5" height="${h}" fill="${COLORS.DOOR_FRAME}" />
                     
                     ${isOpen ? svg`
                       <!-- Door Leaf (Open - parallel to frame, along the wall) -->
                       <rect x="${-w/2}" y="${swingOut ? DIMENSIONS.WALL_THICKNESS/2 - 2.5 : -DIMENSIONS.WALL_THICKNESS/2 - 2.5}" width="${w}" height="5" 
                             fill="${COLORS.DOOR_LEAF}" stroke="${COLORS.DOOR_STROKE}" stroke-width="${DIMENSIONS.LINE_WIDTH_2D/6}" opacity="0.8" />
                     ` : svg`
                       <!-- Door Leaf (Closed - in frame) -->
                       <rect x="${-w/2}" y="${swingOut ? 0 : -w}" width="5" height="${w}" 
                             fill="${COLORS.DOOR_LEAF}" stroke="${COLORS.DOOR_STROKE}" stroke-width="${DIMENSIONS.LINE_WIDTH_2D/6}" />
                       
                       <!-- Swing Arc (only show when closed) -->
                       <path d="${swingOut ? 
                         `M ${-w/2 + 5} 0 A ${w} ${w} 0 0 0 ${w/2} ${w}` : 
                         `M ${-w/2 + 5} ${-w} A ${w} ${w} 0 0 1 ${w/2} 0`}" 
                             fill="none" 
                             stroke="${COLORS.DOOR_LEAF}" 
                             stroke-width="${DIMENSIONS.LINE_WIDTH_2D/6}" 
                             stroke-dasharray="10,10" 
                             opacity="0.7" />
                     `}
                  </g>
                `;
            }) : ''}
        </g>
        
        <!-- Entities Icons Overlay -->
        <g>
           ${this.config.entities.map(ent => {
               const resolvedEnt = resolveEntityPosition(ent);
               
               if (!resolvedEnt.room) return '';
               const room = this.config.rooms.find(r => r.id === resolvedEnt.room);
               if(!room) return '';
               
               let rMinX = Infinity, rMinZ = Infinity;
               room.points.forEach(p => {
                   rMinX = Math.min(rMinX, p[0]);
                   rMinZ = Math.min(rMinZ, p[1]);
               });

               const fallback = DIMENSIONS.ROOM_CENTER_FALLBACK_OFFSET;
               let cx = room.center ? room.center.x : (rMinX + fallback);
               let cz = room.center ? room.center.z : (rMinZ + fallback);

               if (typeof resolvedEnt.x === 'number' && typeof resolvedEnt.z === 'number') {
                   cx = rMinX + resolvedEnt.x;
                   cz = rMinZ + resolvedEnt.z;
               }

               const isHeatmapMode = this.viewSubMode === 'heatmap';
               const visible = !isHeatmapMode && passesDeviceFilter(resolvedEnt, this.deviceFilters);
               if(!visible) return '';

               const stateObj = this.entities?.[resolvedEnt.entity_id];
               const isActive = stateObj && stateObj.state !== 'off' && stateObj.state !== 'unavailable';
               const isUnavailable = !stateObj || stateObj.state === 'unavailable';
               const iconColor = isActive ? COLORS.ICON_ACTIVE : (isUnavailable ? COLORS.ICON_UNAVAILABLE : COLORS.ICON_INACTIVE);
               
               const scale = DIMENSIONS.FONT_SIZE_ICONS_2D; 
               const offset = DIMENSIONS.ICON_CENTER_OFFSET * scale;

               const isLight = resolvedEnt.type === 'light';
               const showLightGlow = isLight && isActive && this.deviceFilters?.light !== false;
               let lightGlowColor = '#fbbf24';
               if (showLightGlow && stateObj?.attributes?.rgb_color) {
                 const [r, g, b] = stateObj.attributes.rgb_color;
                 lightGlowColor = `rgb(${r},${g},${b})`;
               }

               const showFov = resolvedEnt.type === 'camera' && this.deviceFilters?.camera !== false;
               const fov = resolvedEnt.fov ?? DIMENSIONS.ENTITIES_3D?.CAMERA_FOV_DEFAULT ?? 90;
               const range = (resolvedEnt.fov_range ?? DIMENSIONS.ENTITIES_3D?.CAMERA_FOV_RANGE ?? 300) * DIMENSIONS.ENTITIES_3D.CAMERA_FOV_RANGE_2D_SCALE;
               const { angleRad } = getCameraDirection(resolvedEnt, cx, cz, { invertZ: true });
               const halfFov = (fov / 2) * Math.PI / 180;
               const leftA = angleRad - halfFov;
               const rightA = angleRad + halfFov;
               const x1 = cx + range * Math.cos(leftA);
               const z1 = cz - range * Math.sin(leftA);
               const x2 = cx + range * Math.cos(rightA);
               const z2 = cz - range * Math.sin(rightA);
               const fovPath = `M ${cx} ${cz} L ${x1} ${z1} L ${x2} ${z2} Z`;
               const baseCx = (x1 + x2) / 2;
               const baseCz = (z1 + z2) / 2;

               const glowRadius = DIMENSIONS.LIGHT_GLOW_RADIUS ?? 80;

               return svg`
                  ${showLightGlow ? svg`
                    <defs>
                      <radialGradient id="light-glow-${resolvedEnt.entity_id.replace(/\./g, '-')}" cx="50%" cy="50%" r="50%" fx="50%" fy="50%">
                        <stop offset="0%" stop-color="${lightGlowColor}" stop-opacity="0.4"/>
                        <stop offset="50%" stop-color="${lightGlowColor}" stop-opacity="0.15"/>
                        <stop offset="100%" stop-color="${lightGlowColor}" stop-opacity="0"/>
                      </radialGradient>
                    </defs>
                    <circle cx="${cx}" cy="${cz}" r="${glowRadius}" fill="url(#light-glow-${resolvedEnt.entity_id.replace(/\./g, '-')})" />
                  ` : ''}
                  ${showFov ? svg`
                    <defs>
                      <linearGradient id="fov-gradient-${resolvedEnt.entity_id.replace(/\./g, '-')}" x1="${cx}" y1="${cz}" x2="${baseCx}" y2="${baseCz}" gradientUnits="userSpaceOnUse">
                        <stop offset="0%" stop-color="#22c55e" stop-opacity="0.4"/>
                        <stop offset="30%" stop-color="#22c55e" stop-opacity="0.08"/>
                        <stop offset="100%" stop-color="#22c55e" stop-opacity="0"/>
                      </linearGradient>
                    </defs>
                    <path d="${fovPath}" fill="url(#fov-gradient-${resolvedEnt.entity_id.replace(/\./g, '-')})" stroke="none"/>
                  ` : ''}
                  <circle cx="${cx}" cy="${cz}" r="15" fill="${COLORS.ICON_BG}" stroke="${COLORS.WALL_2D}" stroke-width="${DIMENSIONS.LINE_WIDTH_2D/4}"/>
                  <g transform="translate(${cx - offset}, ${cz - offset}) scale(${scale})">
                      <g fill="${iconColor}" stroke="${iconColor}">
                        ${getIcon(resolvedEnt.entity_id, isActive)}
                      </g>
                  </g>
               `;
           })}
        </g>
        </g>
      </svg>
    `;
  }

  _handleRoomClick(room) {
     if (this._didPan) return;
     this.dispatchEvent(new CustomEvent('room-select', { 
         detail: { room },
         bubbles: true, 
         composed: true 
     }));
  }

  _handleDoubleClick() {
     this._panX = 0;
     this._panY = 0;
     this._zoom = 1;
  }

  _handleTouchMove(e) {
    if (e.touches.length !== 2) {
      this._lastPinchDist = 0;
      return;
    }
    e.preventDefault();
    const t0 = e.touches[0];
    const t1 = e.touches[1];
    const dist = Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);
    const centerX = (t0.clientX + t1.clientX) / 2;
    const centerY = (t0.clientY + t1.clientY) / 2;
    const svg = this.shadowRoot?.querySelector('svg');
    if (!svg) return;
    const pt = this._screenToSvg(centerX, centerY);
    if (!pt) return;
    if (this._lastPinchDist > 0) {
      const scale = dist / this._lastPinchDist;
      const newZoom = Math.max(DIMENSIONS.ZOOM_MIN, Math.min(DIMENSIONS.ZOOM_MAX, this._zoom * scale));
      this._panX = pt.x - (pt.x - this._panX) * (newZoom / this._zoom);
      this._panY = pt.y - (pt.y - this._panY) * (newZoom / this._zoom);
      this._zoom = newZoom;
    }
    this._lastPinchDist = dist;
  }
}

customElements.define('floorplan-view-2d', FloorplanView2D);
