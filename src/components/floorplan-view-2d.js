import { LitElement, html, svg, css } from 'lit';
import { getProjectedDist } from '../utils/helpers';
import { getIcon } from '../utils/icons';
import { DIMENSIONS, COLORS } from '../constants';
import { resolveWindowConfig } from '../utils/configResolver';
import { passesDeviceFilter, isHeatmapRelevant } from '../utils/filterUtils';
import { getHeatmapColor } from '../utils/luts';
import { getCameraDirection } from '../utils/cameraDirection';
import {
  resolveEntityWorldPosition,
  findExteriorSensorValue,
  calculateHeatmapGradientColors,
  isDoorOpen,
  resolveCameraFOV,
} from '../utils/floorplanLogic';

export class FloorplanView2D extends LitElement {
  static properties = {
    config: { type: Object },
    entities: { type: Object },
    viewSubMode: { type: String },
    deviceFilters: { type: Object },
    heatmapSensorType: { type: String },
    selectedRoomId: { type: String },
    editorSelection: { type: Object },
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
    .editor-selected { stroke: #03a9f4; stroke-width: 3; stroke-dasharray: 6,4; }
    text {
      pointer-events: none;
      user-select: none;
    }
  `;

  constructor() {
    super();
    this._uid = Math.random().toString(36).slice(2, 8);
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

    const roomMap = new Map(this.config.rooms.map(r => [r.id, r]));

    // Exterior sensor for heatmap edge color
    const isHeatmap = this.viewSubMode === 'heatmap';
    let extVal = null;
    let extColor = COLORS.CLIMATE_EXTERIOR_DEFAULT;
    if (isHeatmap) {
      const ext = findExteriorSensorValue(this.config.entities, this.entities);
      if (ext.sensor) {
        extVal = ext.value;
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
        const { centerColor, edgeColor } = calculateHeatmapGradientColors(val, extVal, this.heatmapSensorType);

        return svg`
                    <radialGradient id="grad-${this._uid}-${room.id}" cx="50%" cy="50%" r="50%" fx="50%" fy="50%">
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
      // Always generate closed polygon path for fill
      const fillPathData = room.points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p[0]} ${p[1]}`).join(' ') + ' Z';

      // Generate wall lines path with door cutouts
      const wallSegments = [];
      const wallIndices = room.walls || [...Array(room.points.length).keys()];

      wallIndices.forEach(i => {
        const a = room.points[i];
        const b = room.points[(i + 1) % room.points.length];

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

       let fillColor = room.color;
       let heatmapValue = null;
       let heatmapUnit = '';
       if (isHeatmap) {
         const sensor = this.config.entities.find(e => e.room === room.id && isHeatmapRelevant(e, this.heatmapSensorType || 'temperature', this.entities));
         if (sensor && this.entities?.[sensor.entity_id]) {
           fillColor = `url(#grad-${this._uid}-${room.id})`;
           heatmapValue = this.entities[sensor.entity_id].state;
           heatmapUnit = this.entities[sensor.entity_id].attributes?.unit_of_measurement || '';
         } else if (room.open_walls?.length > 0) {
           fillColor = extColor;
         } else {
           fillColor = COLORS.CLIMATE_MISSING;
         }
       }

      const effectiveSelectedRoomId = this.editorSelection?.type === 'room' ? this.editorSelection.id : this.selectedRoomId;
      const isDimmed = effectiveSelectedRoomId && effectiveSelectedRoomId !== room.id;
      const isEditorSelectedRoom = this.editorSelection?.type === 'room' && this.editorSelection?.id === room.id;
      const roomOpacity = isDimmed ? DIMENSIONS.ENTITIES_3D.ROOM_DIM_OPACITY_2D : 1;
      return svg`
              <!-- Room fill area -->
              <path 
                class="room"
                d="${fillPathData}"
                fill="${fillColor}"
                stroke="none"
                opacity="${roomOpacity}"
                @click="${() => this._handleRoomClick(room)}"
              />
              <!-- Room walls -->
              <path 
                class="room-walls ${isEditorSelectedRoom ? 'editor-selected' : ''}"
                d="${wallPathData}"
                fill="none"
                stroke="${isEditorSelectedRoom ? '#03a9f4' : COLORS.WALL_2D}"
                stroke-width="${isEditorSelectedRoom ? 3 : DIMENSIONS.LINE_WIDTH_2D}"
                opacity="${roomOpacity}"
                @click="${() => this._handleRoomClick(room)}"
              />
              <!-- Room Label -->
              ${room.center ? svg`
                 <text x="${room.center.x}" y="${room.center.z}" 
                       text-anchor="middle" fill="${COLORS.ROOM_LABEL}" font-size="${DIMENSIONS.FONT_SIZE_2D}" font-weight="bold" opacity="${DIMENSIONS.ROOM_LABEL_OPACITY}">
                   ${room.name}
                 </text>
                 ${isHeatmap && heatmapValue != null ? svg`
                   <text x="${room.center.x}" y="${room.center.z + 24}" 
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
            ${this.config.windows ? this.config.windows.map((win, wi) => {
      // Resolve window configuration (width/height from percentage or explicit values)
      const resolvedWin = resolveWindowConfig(win, DIMENSIONS.DEFAULT_WALL_LENGTH, DIMENSIONS.WALL_HEIGHT);
      const w = resolvedWin.w;
      const h = DIMENSIONS.WALL_THICKNESS; // Wall thickness in 2D (thickness of wall line)
      const isEditorSelectedWindow = this.editorSelection?.type === 'window' && this.editorSelection?.index === wi;
      return svg`
                  <g transform="translate(${win.x}, ${win.z}) rotate(${win.rot || 0})"
                     @click="${(e) => { e.stopPropagation(); this._dispatchFloorplanSelect({ type: 'window', index: wi }); }}">
                     ${isEditorSelectedWindow ? svg`<rect x="${-w / 2 - 4}" y="${-h / 2 - 4}" width="${w + 8}" height="${h + 8}" fill="none" stroke="#03a9f4" stroke-width="3"/>` : ''}
                     ${this._renderWindowSvg(resolvedWin, w, h)}
                  </g>
                `;
    }) : ''}
        </g>

        <!-- Doors -->
        <g>
            ${this.config.doors ? this.config.doors.map((door, di) => {
      const w = door.w || DIMENSIONS.DOOR_WIDTH;
      const h = DIMENSIONS.WALL_THICKNESS;
      const swingOut = door.swing === 'out';

      const isOpen = isDoorOpen(door, this.entities);
      const isEditorSelectedDoor = this.editorSelection?.type === 'door' && this.editorSelection?.index === di;

      return svg`
                  <g transform="translate(${door.x}, ${door.z}) rotate(${door.rot || 0})"
                     @click="${(e) => { e.stopPropagation(); this._dispatchFloorplanSelect({ type: 'door', index: di }); }}">
                     ${isEditorSelectedDoor ? svg`<rect x="${-w / 2 - 6}" y="${-Math.max(w, h) / 2 - 6}" width="${w + 12}" height="${Math.max(w, h) + 12}" fill="none" stroke="#03a9f4" stroke-width="3"/>` : ''}
                     <!-- Clear floor -->
                     <rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" fill-opacity="0" />

                     <!-- Jambs -->
                     <rect x="${-w / 2}" y="${-h / 2}" width="5" height="${h}" fill="${COLORS.DOOR_FRAME}" />
                     <rect x="${w / 2 - 5}" y="${-h / 2}" width="5" height="${h}" fill="${COLORS.DOOR_FRAME}" />
                     
                     ${this._renderDoorSvg(door, w, h, isOpen, swingOut)}
                  </g>
                `;
    }) : ''}
        </g>
        
        <!-- Entities Icons Overlay -->
        <g>
           ${this.config.entities.map(ent => {
      const pos = resolveEntityWorldPosition(ent, roomMap);
      if (!pos.valid) return '';
      const { resolvedEnt, x: cx, z: cz } = pos;

      const isHeatmapMode = this.viewSubMode === 'heatmap';
      const visible = !isHeatmapMode && passesDeviceFilter(resolvedEnt, this.deviceFilters);
      if (!visible) return '';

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
      const camFov = resolveCameraFOV(resolvedEnt);
      const fovRange2D = camFov.range * DIMENSIONS.ENTITIES_3D.CAMERA_FOV_RANGE_2D_SCALE;
      const { angleRad } = getCameraDirection(resolvedEnt, cx, cz, { invertZ: true });
      const leftA = angleRad - camFov.fovRad;
      const rightA = angleRad + camFov.fovRad;
      const x1 = cx + fovRange2D * Math.cos(leftA);
      const z1 = cz - fovRange2D * Math.sin(leftA);
      const x2 = cx + fovRange2D * Math.cos(rightA);
      const z2 = cz - fovRange2D * Math.sin(rightA);
      const fovPath = `M ${cx} ${cz} L ${x1} ${z1} L ${x2} ${z2} Z`;
      const baseCx = (x1 + x2) / 2;
      const baseCz = (z1 + z2) / 2;

      const glowRadius = DIMENSIONS.LIGHT_GLOW_RADIUS ?? 80;
      const isEditorSelectedEntity = this.editorSelection?.type === 'entity' && this.editorSelection?.id === resolvedEnt.entity_id;

       return svg`
                  <g cursor="pointer" @click="${(e) => { e.stopPropagation(); this._dispatchFloorplanSelect({ type: 'entity', id: resolvedEnt.entity_id }); }}">
                   ${showLightGlow ? svg`
                     <defs>
                       <radialGradient id="light-glow-${this._uid}-${resolvedEnt.entity_id.replace(/\./g, '-')}" cx="50%" cy="50%" r="50%" fx="50%" fy="50%">
                         <stop offset="0%" stop-color="${lightGlowColor}" stop-opacity="0.4"/>
                         <stop offset="50%" stop-color="${lightGlowColor}" stop-opacity="0.15"/>
                         <stop offset="100%" stop-color="${lightGlowColor}" stop-opacity="0"/>
                       </radialGradient>
                     </defs>
                     <circle cx="${cx}" cy="${cz}" r="${glowRadius}" fill="url(#light-glow-${this._uid}-${resolvedEnt.entity_id.replace(/\./g, '-')})" />
                   ` : ''}
                   ${showFov ? svg`
                     <defs>
                       <linearGradient id="fov-gradient-${this._uid}-${resolvedEnt.entity_id.replace(/\./g, '-')}" x1="${cx}" y1="${cz}" x2="${baseCx}" y2="${baseCz}" gradientUnits="userSpaceOnUse">
                         <stop offset="0%" stop-color="#22c55e" stop-opacity="0.4"/>
                         <stop offset="30%" stop-color="#22c55e" stop-opacity="0.08"/>
                         <stop offset="100%" stop-color="#22c55e" stop-opacity="0"/>
                       </linearGradient>
                     </defs>
                     <path d="${fovPath}" fill="url(#fov-gradient-${this._uid}-${resolvedEnt.entity_id.replace(/\./g, '-')})" stroke="none"/>
                   ` : ''}
                  <circle cx="${cx}" cy="${cz}" r="15" fill="${COLORS.ICON_BG}" stroke="${isEditorSelectedEntity ? '#03a9f4' : COLORS.WALL_2D}" stroke-width="${isEditorSelectedEntity ? 3 : DIMENSIONS.LINE_WIDTH_2D / 4}"/>
                  <g transform="translate(${cx - offset}, ${cz - offset}) scale(${scale})">
                      <g fill="${iconColor}" stroke="${iconColor}">
                        ${getIcon(resolvedEnt.entity_id, isActive)}
                      </g>
                  </g>
                  </g>
               `;
    })}
        </g>
        </g>
      </svg>
    `;
  }

  // ─── Door type renderers (SVG) ─────────────────────────────────────────

  _renderDoorSvg(door, w, h, isOpen, swingOut) {
    const type = door.door_type || 'single';
    switch (type) {
      case 'double':     return this._renderDoorDouble(w, h, isOpen, swingOut);
      case 'swing-both': return this._renderDoorSwingBoth(w, h, isOpen, swingOut);
      case 'folding':    return this._renderDoorFolding(w, h, isOpen);
      case 'sliding':    return this._renderDoorSliding(w, h, isOpen);
      case 'custom':     return this._renderDoorCustom(w, h);
      default:           return this._renderDoorSingle(w, h, isOpen, swingOut);
    }
  }

  /** Single leaf door — identical to previous inline rendering */
  _renderDoorSingle(w, h, isOpen, swingOut) {
    const sw = DIMENSIONS.LINE_WIDTH_2D / 6;
    if (isOpen) {
      return svg`
        <rect x="${-w / 2}" y="${swingOut ? DIMENSIONS.WALL_THICKNESS / 2 - 2.5 : -DIMENSIONS.WALL_THICKNESS / 2 - 2.5}" width="${w}" height="5"
              fill="${COLORS.DOOR_LEAF}" stroke="${COLORS.DOOR_STROKE}" stroke-width="${sw}" opacity="0.8" />
      `;
    }
    return svg`
      <rect x="${-w / 2}" y="${swingOut ? 0 : -w}" width="5" height="${w}"
            fill="${COLORS.DOOR_LEAF}" stroke="${COLORS.DOOR_STROKE}" stroke-width="${sw}" />
      <path d="${swingOut
        ? `M ${-w / 2 + 5} 0 A ${w} ${w} 0 0 0 ${w / 2} ${w}`
        : `M ${-w / 2 + 5} ${-w} A ${w} ${w} 0 0 1 ${w / 2} 0`}"
            fill="none" stroke="${COLORS.DOOR_LEAF}" stroke-width="${sw}"
            stroke-dasharray="10,10" opacity="0.7" />
    `;
  }

  /** Double door — two mirrored half-leaves with arcs */
  _renderDoorDouble(w, h, isOpen, swingOut) {
    const sw = DIMENSIONS.LINE_WIDTH_2D / 6;
    const halfW = w / 2;
    if (isOpen) {
      return svg`
        <rect x="${-w / 2}" y="${swingOut ? DIMENSIONS.WALL_THICKNESS / 2 - 2.5 : -DIMENSIONS.WALL_THICKNESS / 2 - 2.5}" width="${halfW}" height="5"
              fill="${COLORS.DOOR_LEAF}" stroke="${COLORS.DOOR_STROKE}" stroke-width="${sw}" opacity="0.8" />
        <rect x="0" y="${swingOut ? DIMENSIONS.WALL_THICKNESS / 2 - 2.5 : -DIMENSIONS.WALL_THICKNESS / 2 - 2.5}" width="${halfW}" height="5"
              fill="${COLORS.DOOR_LEAF}" stroke="${COLORS.DOOR_STROKE}" stroke-width="${sw}" opacity="0.8" />
      `;
    }
    return svg`
      <!-- Left half-leaf -->
      <rect x="${-w / 2}" y="${swingOut ? 0 : -halfW}" width="5" height="${halfW}"
            fill="${COLORS.DOOR_LEAF}" stroke="${COLORS.DOOR_STROKE}" stroke-width="${sw}" />
      <!-- Left arc -->
      <path d="${swingOut
        ? `M ${-w / 2 + 5} 0 A ${halfW} ${halfW} 0 0 0 0 ${halfW}`
        : `M ${-w / 2 + 5} ${-halfW} A ${halfW} ${halfW} 0 0 1 0 0`}"
            fill="none" stroke="${COLORS.DOOR_LEAF}" stroke-width="${sw}"
            stroke-dasharray="10,10" opacity="0.7" />
      <!-- Right half-leaf -->
      <rect x="${w / 2 - 5}" y="${swingOut ? 0 : -halfW}" width="5" height="${halfW}"
            fill="${COLORS.DOOR_LEAF}" stroke="${COLORS.DOOR_STROKE}" stroke-width="${sw}" />
      <!-- Right arc (mirrored) -->
      <path d="${swingOut
        ? `M ${w / 2 - 5} 0 A ${halfW} ${halfW} 0 0 1 0 ${halfW}`
        : `M ${w / 2 - 5} ${-halfW} A ${halfW} ${halfW} 0 0 0 0 0`}"
            fill="none" stroke="${COLORS.DOOR_LEAF}" stroke-width="${sw}"
            stroke-dasharray="10,10" opacity="0.7" />
    `;
  }

  /** Swing-both — single leaf with primary + secondary arcs */
  _renderDoorSwingBoth(w, h, isOpen, swingOut) {
    const sw = DIMENSIONS.LINE_WIDTH_2D / 6;
    if (isOpen) {
      return svg`
        <rect x="${-w / 2}" y="${swingOut ? DIMENSIONS.WALL_THICKNESS / 2 - 2.5 : -DIMENSIONS.WALL_THICKNESS / 2 - 2.5}" width="${w}" height="5"
              fill="${COLORS.DOOR_LEAF}" stroke="${COLORS.DOOR_STROKE}" stroke-width="${sw}" opacity="0.8" />
      `;
    }
    return svg`
      <rect x="${-w / 2}" y="${swingOut ? 0 : -w}" width="5" height="${w}"
            fill="${COLORS.DOOR_LEAF}" stroke="${COLORS.DOOR_STROKE}" stroke-width="${sw}" />
      <!-- Primary arc -->
      <path d="${swingOut
        ? `M ${-w / 2 + 5} 0 A ${w} ${w} 0 0 0 ${w / 2} ${w}`
        : `M ${-w / 2 + 5} ${-w} A ${w} ${w} 0 0 1 ${w / 2} 0`}"
            fill="none" stroke="${COLORS.DOOR_LEAF}" stroke-width="${sw}"
            stroke-dasharray="10,10" opacity="0.7" />
      <!-- Secondary arc (opposite side) -->
      <path d="${swingOut
        ? `M ${-w / 2 + 5} 0 A ${w} ${w} 0 0 1 ${w / 2} ${-w}`
        : `M ${-w / 2 + 5} ${w} A ${w} ${w} 0 0 0 ${w / 2} 0`}"
            fill="none" stroke="${COLORS.DOOR_LEAF}" stroke-width="${sw}"
            stroke-dasharray="6,4" opacity="0.4" />
    `;
  }

  /** Folding door — zigzag polyline with fold circles */
  _renderDoorFolding(w, h, isOpen) {
    const sw = DIMENSIONS.LINE_WIDTH_2D / 6;
    const foldDepth = 8;
    const folds = 4;
    const segW = w / folds;
    if (isOpen) {
      // Compressed zigzag near left jamb
      const compSeg = 5;
      const pts = [];
      for (let i = 0; i <= folds; i++) {
        const px = -w / 2 + i * compSeg;
        const py = i % 2 === 0 ? 0 : foldDepth / 2;
        pts.push(`${px},${py}`);
      }
      return svg`
        <polyline points="${pts.join(' ')}" fill="none"
                  stroke="${COLORS.DOOR_LEAF}" stroke-width="${sw + 1}" stroke-linejoin="round" />
        ${pts.slice(1, -1).map(p => {
          const [cx, cy] = p.split(',');
          return svg`<circle cx="${cx}" cy="${cy}" r="2" fill="${COLORS.DOOR_FRAME}" />`;
        })}
      `;
    }
    const pts = [];
    for (let i = 0; i <= folds; i++) {
      const px = -w / 2 + i * segW;
      const py = i % 2 === 0 ? 0 : foldDepth;
      pts.push(`${px},${py}`);
    }
    return svg`
      <polyline points="${pts.join(' ')}" fill="none"
                stroke="${COLORS.DOOR_LEAF}" stroke-width="${sw + 1}" stroke-linejoin="round" />
      ${pts.slice(1, -1).map(p => {
        const [cx, cy] = p.split(',');
        return svg`<circle cx="${cx}" cy="${cy}" r="2" fill="${COLORS.DOOR_FRAME}" />`;
      })}
    `;
  }

  /** Sliding door — track + sliding panel */
  _renderDoorSliding(w, h, isOpen) {
    const sw = DIMENSIONS.LINE_WIDTH_2D / 6;
    const panelW = w * 0.6;
    const panelX = isOpen ? w / 2 - panelW : -w / 2;
    const arrowDir = isOpen ? -1 : 1;
    const arrowX = panelX + panelW / 2;
    return svg`
      <!-- Track -->
      <rect x="${-w / 2}" y="-3" width="${w}" height="6"
            fill="none" stroke="${COLORS.DOOR_FRAME}" stroke-width="${sw}" />
      <!-- Panel -->
      <rect x="${panelX}" y="-2.5" width="${panelW}" height="5"
            fill="${COLORS.DOOR_LEAF}" stroke="${COLORS.DOOR_STROKE}" stroke-width="${sw}" />
      <!-- Direction arrow -->
      <polygon points="${arrowX + arrowDir * 4},-5 ${arrowX - arrowDir * 2},-8 ${arrowX - arrowDir * 2},-2"
               fill="${COLORS.DOOR_LEAF}" opacity="0.6" />
    `;
  }

  /** Custom door — dashed rect with diagonal */
  _renderDoorCustom(w, h) {
    const sw = DIMENSIONS.LINE_WIDTH_2D / 6;
    return svg`
      <rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}"
            fill="none" stroke="${COLORS.DOOR_FRAME}" stroke-width="${sw}"
            stroke-dasharray="5,3" />
      <line x1="${-w / 2}" y1="${-h / 2}" x2="${w / 2}" y2="${h / 2}"
            stroke="${COLORS.DOOR_FRAME}" stroke-width="${sw}" stroke-dasharray="5,3" opacity="0.5" />
    `;
  }

  // ─── Window type renderers (SVG) ────────────────────────────────────────

  _renderWindowSvg(win, w, h) {
    const type = win.window_type || 'standard';
    switch (type) {
      case 'sliding':        return this._renderWindowSliding(w, h);
      case 'picture':        return this._renderWindowPicture(w, h);
      case 'picture-double': return this._renderWindowPictureDouble(w, h);
      case 'picture-triple': return this._renderWindowPictureTriple(w, h);
      case 'french':         return this._renderWindowFrench(w, h);
      case 'full-wall':      return this._renderWindowFullWall(w, h);
      case 'casement':       return this._renderWindowCasement(w, h);
      case 'custom':         return this._renderWindowCustom(w, h);
      default:               return this._renderWindowStandard(w, h);
    }
  }

  /** Standard window — sill + left/right frame (4px) + center glass line */
  _renderWindowStandard(w, h) {
    return svg`
      <!-- White sill -->
      <rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" fill="${COLORS.WINDOW_SILL}" />
      <rect x="${-w / 2}" y="${-h / 2}" width="4" height="${h}" fill="${COLORS.WINDOW_FRAME}" />
      <rect x="${w / 2 - 4}" y="${-h / 2}" width="4" height="${h}" fill="${COLORS.WINDOW_FRAME}" />
      <rect x="${-w / 2 + 4}" y="-2" width="${w - 8}" height="4" fill="${COLORS.WINDOW_GLASS}" stroke="${COLORS.WINDOW_GLASS_STROKE}" stroke-width="${DIMENSIONS.LINE_WIDTH_2D / 6}" />
    `;
  }

  /** Sliding window — two overlapping panels with opposing arrows */
  _renderWindowSliding(w, h) {
    return svg`
      <!-- Sill background -->
      <rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" fill="${COLORS.WINDOW_SILL}" />
      <!-- Left panel -->
      <rect x="${-w / 2}" y="${-h / 2}" width="${w / 2 + 2}" height="${h}" fill="${COLORS.WINDOW_GLASS}" opacity="0.5" />
      <!-- Right panel -->
      <rect x="${-2}" y="${-h / 2}" width="${w / 2 + 2}" height="${h}" fill="${COLORS.WINDOW_GLASS}" opacity="0.5" />
      <!-- Left frame -->
      <rect x="${-w / 2}" y="${-h / 2}" width="4" height="${h}" fill="${COLORS.WINDOW_FRAME}" />
      <!-- Right frame -->
      <rect x="${w / 2 - 4}" y="${-h / 2}" width="4" height="${h}" fill="${COLORS.WINDOW_FRAME}" />
      <!-- Center divider -->
      <line x1="0" y1="${-h / 2}" x2="0" y2="${h / 2}" stroke="${COLORS.WINDOW_FRAME}" stroke-width="1" />
      <!-- Left arrow (pointing left) -->
      <polygon points="${-w / 4 - 3},0 ${-w / 4 + 2},-3 ${-w / 4 + 2},3" fill="${COLORS.WINDOW_FRAME}" opacity="0.6" />
      <!-- Right arrow (pointing right) -->
      <polygon points="${w / 4 + 3},0 ${w / 4 - 2},-3 ${w / 4 - 2},3" fill="${COLORS.WINDOW_FRAME}" opacity="0.6" />
    `;
  }

  /** Picture window — single thick-framed pane, clean glass */
  _renderWindowPicture(w, h) {
    return svg`
      <!-- Sill background -->
      <rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" fill="${COLORS.WINDOW_SILL}" />
      <!-- Glass fill -->
      <rect x="${-w / 2 + 3}" y="${-h / 2 + 3}" width="${w - 6}" height="${h - 6}" fill="${COLORS.WINDOW_GLASS}" opacity="0.4" />
      <!-- Outer frame -->
      <rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" fill="none" stroke="${COLORS.WINDOW_FRAME}" stroke-width="3" />
    `;
  }

  /** Picture-double — two panels with central mullion */
  _renderWindowPictureDouble(w, h) {
    return svg`
      <!-- Sill background -->
      <rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" fill="${COLORS.WINDOW_SILL}" />
      <!-- Glass fill -->
      <rect x="${-w / 2 + 3}" y="${-h / 2 + 3}" width="${w - 6}" height="${h - 6}" fill="${COLORS.WINDOW_GLASS}" opacity="0.4" />
      <!-- Outer frame -->
      <rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" fill="none" stroke="${COLORS.WINDOW_FRAME}" stroke-width="3" />
      <!-- Center mullion -->
      <rect x="${-1.5}" y="${-h / 2}" width="3" height="${h}" fill="${COLORS.WINDOW_FRAME}" />
    `;
  }

  /** Picture-triple — three panels with two mullions */
  _renderWindowPictureTriple(w, h) {
    const m1 = -w / 2 + w / 3;
    const m2 = -w / 2 + (2 * w) / 3;
    return svg`
      <!-- Sill background -->
      <rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" fill="${COLORS.WINDOW_SILL}" />
      <!-- Glass fill -->
      <rect x="${-w / 2 + 3}" y="${-h / 2 + 3}" width="${w - 6}" height="${h - 6}" fill="${COLORS.WINDOW_GLASS}" opacity="0.4" />
      <!-- Outer frame -->
      <rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" fill="none" stroke="${COLORS.WINDOW_FRAME}" stroke-width="3" />
      <!-- Mullion 1 -->
      <rect x="${m1 - 1.5}" y="${-h / 2}" width="3" height="${h}" fill="${COLORS.WINDOW_FRAME}" />
      <!-- Mullion 2 -->
      <rect x="${m2 - 1.5}" y="${-h / 2}" width="3" height="${h}" fill="${COLORS.WINDOW_FRAME}" />
    `;
  }

  /** French window — door-window hybrid with swing arcs and center mullion */
  _renderWindowFrench(w, h) {
    const arcR = w / 4;
    return svg`
      <!-- Sill background -->
      <rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" fill="${COLORS.WINDOW_SILL}" />
      <!-- Left frame -->
      <rect x="${-w / 2}" y="${-h / 2}" width="4" height="${h}" fill="${COLORS.WINDOW_FRAME}" />
      <!-- Right frame -->
      <rect x="${w / 2 - 4}" y="${-h / 2}" width="4" height="${h}" fill="${COLORS.WINDOW_FRAME}" />
      <!-- Glass center line -->
      <rect x="${-w / 2 + 4}" y="-2" width="${w - 8}" height="4" fill="${COLORS.WINDOW_GLASS}" stroke="${COLORS.WINDOW_GLASS_STROKE}" stroke-width="${DIMENSIONS.LINE_WIDTH_2D / 6}" />
      <!-- Center mullion -->
      <line x1="0" y1="${-h / 2}" x2="0" y2="${h / 2}" stroke="${COLORS.WINDOW_FRAME}" stroke-width="2" />
      <!-- Left swing arc -->
      <path d="M ${-w / 2 + 4} ${h / 2} A ${arcR} ${arcR} 0 0 1 ${-w / 2 + 4 + arcR} ${h / 2 + arcR}"
            fill="none" stroke="${COLORS.WINDOW_FRAME}" stroke-width="1" stroke-dasharray="4,3" opacity="0.5" />
      <!-- Right swing arc -->
      <path d="M ${w / 2 - 4} ${h / 2} A ${arcR} ${arcR} 0 0 0 ${w / 2 - 4 - arcR} ${h / 2 + arcR}"
            fill="none" stroke="${COLORS.WINDOW_FRAME}" stroke-width="1" stroke-dasharray="4,3" opacity="0.5" />
    `;
  }

  /** Full-wall window — minimalist, thin frame, full glass */
  _renderWindowFullWall(w, h) {
    const tick = 6;
    return svg`
      <!-- Full glass fill -->
      <rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" fill="${COLORS.WINDOW_GLASS}" opacity="0.35" />
      <!-- Thin frame -->
      <rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" fill="none" stroke="${COLORS.WINDOW_FRAME}" stroke-width="2" />
      <!-- Left tick -->
      <line x1="${-w / 2}" y1="${-tick / 2}" x2="${-w / 2}" y2="${tick / 2}" stroke="${COLORS.WINDOW_FRAME}" stroke-width="3" />
      <!-- Right tick -->
      <line x1="${w / 2}" y1="${-tick / 2}" x2="${w / 2}" y2="${tick / 2}" stroke="${COLORS.WINDOW_FRAME}" stroke-width="3" />
    `;
  }

  /** Casement window — standard frame + glass with opening arc on one side */
  _renderWindowCasement(w, h) {
    const arcR = w / 3;
    return svg`
      <!-- White sill -->
      <rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" fill="${COLORS.WINDOW_SILL}" />
      <!-- Left frame -->
      <rect x="${-w / 2}" y="${-h / 2}" width="4" height="${h}" fill="${COLORS.WINDOW_FRAME}" />
      <!-- Right frame -->
      <rect x="${w / 2 - 4}" y="${-h / 2}" width="4" height="${h}" fill="${COLORS.WINDOW_FRAME}" />
      <!-- Glass center line -->
      <rect x="${-w / 2 + 4}" y="-2" width="${w - 8}" height="4" fill="${COLORS.WINDOW_GLASS}" stroke="${COLORS.WINDOW_GLASS_STROKE}" stroke-width="${DIMENSIONS.LINE_WIDTH_2D / 6}" />
      <!-- Opening arc (~30°) from right edge outward -->
      <path d="M ${w / 2 - 4} ${-h / 2} A ${arcR} ${arcR} 0 0 1 ${w / 2 - 4 + arcR * Math.sin(Math.PI / 6)} ${-h / 2 + arcR * (1 - Math.cos(Math.PI / 6))}"
            fill="none" stroke="${COLORS.WINDOW_FRAME}" stroke-width="1" stroke-dasharray="4,3" opacity="0.5" />
    `;
  }

  /** Custom window — dashed rect with diagonal line */
  _renderWindowCustom(w, h) {
    return svg`
      <rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}"
            fill="none" stroke="${COLORS.WINDOW_FRAME}" stroke-width="${DIMENSIONS.LINE_WIDTH_2D / 6}"
            stroke-dasharray="5,3" />
      <line x1="${-w / 2}" y1="${-h / 2}" x2="${w / 2}" y2="${h / 2}"
            stroke="${COLORS.WINDOW_FRAME}" stroke-width="${DIMENSIONS.LINE_WIDTH_2D / 6}" stroke-dasharray="5,3" opacity="0.5" />
    `;
  }

  _dispatchFloorplanSelect(detail) {
    this.dispatchEvent(new CustomEvent('floorplan-select', { detail, bubbles: true, composed: true }));
  }

  _handleRoomClick(room) {
    if (this._didPan) return;
    this.dispatchEvent(new CustomEvent('room-select', {
      detail: { room },
      bubbles: true,
      composed: true
    }));
    this._dispatchFloorplanSelect({ type: 'room', id: room.id });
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
