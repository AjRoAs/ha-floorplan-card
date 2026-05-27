import { LitElement, html, svg, css } from 'lit';
import { t } from '../i18n/index.js';
import { getProjectedDist } from '../utils/helpers';
import { getIcon } from '../utils/icons';
import { DIMENSIONS, COLORS } from '../constants';
import { resolveWindowConfig } from '../utils/configResolver';
import { passesDeviceFilter, isHeatmapRelevant } from '../utils/filterUtils';
import { getHeatmapColor } from '../utils/luts';
import { getCameraDirection } from '../utils/cameraDirection';
import { renderDoorSvg, renderWindowSvg } from '../utils/graphics-svg';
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
    this._cachedBounds = null;
    this._lastConfigForBounds = null;
    this._entityPosCache = new Map(); // entity_id → pos result
    this._lastConfigForEntityPos = null;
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

    // Memoize bounds — only recalculate when config reference changes
    if (this.config !== this._lastConfigForBounds) {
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
      this._cachedBounds = {
        minX, minZ, maxX, maxZ,
        vbWidth: maxX - minX + padding * 2,
        vbHeight: maxZ - minZ + padding * 2,
      };
      this._lastConfigForBounds = this.config;
    }
    const { minX, minZ, vbWidth, vbHeight } = this._cachedBounds;
    const viewBox = `${minX - DIMENSIONS.VIEW_2D_PADDING} ${minZ - DIMENSIONS.VIEW_2D_PADDING} ${vbWidth} ${vbHeight}`;
    this._vbWidth = vbWidth;
    this._vbHeight = vbHeight;

    const roomMap = new Map(this.config.rooms.map(r => [r.id, r]));

    // Memoize entity positions — only recompute when config reference changes
    if (this.config !== this._lastConfigForEntityPos) {
      this._entityPosCache = new Map();
      this._lastConfigForEntityPos = this.config;
    }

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
      const openWallSegments = [];
      const wallIndices = room.walls || [...Array(room.points.length).keys()];
      const openWallSet = new Set(room.open_walls || []);

      wallIndices.forEach(i => {
        const a = room.points[i];
        const b = room.points[(i + 1) % room.points.length];
        const isOpen = openWallSet.has(i);

        // Open walls render dashed without door cutouts
        if (isOpen) {
          openWallSegments.push(`M ${a[0]} ${a[1]} L ${b[0]} ${b[1]}`);
          return;
        }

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
      const openWallPathData = openWallSegments.join(' ');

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
              ${openWallPathData ? svg`
              <path
                d="${openWallPathData}"
                fill="none"
                stroke="${isEditorSelectedRoom ? '#03a9f4' : COLORS.WALL_2D}"
                stroke-width="${isEditorSelectedRoom ? 3 : DIMENSIONS.LINE_WIDTH_2D}"
                stroke-dasharray="8 8"
                opacity="${roomOpacity * 0.45}"
                pointer-events="none"
              />` : ''}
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
              <!-- Wall dimension labels (shown when room is selected) -->
              ${isEditorSelectedRoom ? room.points.map((pt, i) => {
                const next = room.points[(i + 1) % room.points.length];
                const mx = (pt[0] + next[0]) / 2;
                const mz = (pt[1] + next[1]) / 2;
                const len = Math.round(Math.hypot(next[0] - pt[0], next[1] - pt[1]));
                const dx = next[0] - pt[0];
                const dz = next[1] - pt[1];
                const angle = Math.atan2(dz, dx) * 180 / Math.PI;
                const normA = ((angle % 360) + 360) % 360;
                const flip = normA > 90 && normA < 270;
                const labelAngle = flip ? angle + 180 : angle;
                const perp = angle * Math.PI / 180 - Math.PI / 2;
                const ox = Math.cos(perp) * 12;
                const oz = Math.sin(perp) * 12;
                return svg`
                  <g transform="translate(${mx + ox}, ${mz + oz}) rotate(${labelAngle})">
                    <text text-anchor="middle" dominant-baseline="middle"
                          fill="#03a9f4" font-size="11" font-weight="600"
                          stroke="rgba(0,0,0,0.5)" stroke-width="3" paint-order="stroke">
                      ${len} cm
                    </text>
                  </g>`;
              }) : ''}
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
                     ${renderWindowSvg(resolvedWin.window_type || 'standard', w, h)}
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
                     
                     ${renderDoorSvg(door.door_type || 'single', w, h, isOpen, swingOut)}
                  </g>
                `;
    }) : ''}
        </g>
        
        <!-- Aesthetics Overlay (furniture/decorative elements) -->
        <g>
          ${(this.config.aesthetics || []).map(aesthetic => {
      const room = roomMap.get(aesthetic.room);
      if (!room) return '';
      const roomMinX = Math.min(...room.points.map(p => p[0]));
      const roomMinZ = Math.min(...room.points.map(p => p[1]));
      const absX = roomMinX + (aesthetic.x || 0);
      const absZ = roomMinZ + (aesthetic.z || 0);
      const w = aesthetic.w || 100;
      const d = aesthetic.d || 100;
      const rot = aesthetic.rot || 0;
      const color = aesthetic.color || '#607d8b';
      const cx = absX + w / 2;
      const cz = absZ + d / 2;
      const isRound = aesthetic.type === 'table_round' || aesthetic.type === 'plant';
      const isSelected = this.editorSelection?.type === 'aesthetic' && this.editorSelection?.id === aesthetic.id;
      return svg`
        <g transform="translate(${cx},${cz}) rotate(${rot})" opacity="0.85">
          ${isSelected ? svg`<rect x="${-w/2-4}" y="${-d/2-4}" width="${w+8}" height="${d+8}" fill="none" stroke="#03a9f4" stroke-width="2" stroke-dasharray="5,3" rx="2"/>` : ''}
          ${isRound
            ? svg`<circle r="${Math.min(w,d)/2}" fill="${color}55" stroke="${color}" stroke-width="1.5"/>`
            : svg`<rect x="${-w/2}" y="${-d/2}" width="${w}" height="${d}" fill="${color}55" stroke="${color}" stroke-width="1.5" rx="3"/>`
          }
        </g>
      `;
    })}
        </g>

        <!-- Entities Icons Overlay -->
        <g>
           ${this.config.entities.map(ent => {
      const cacheId = ent.entity_id ?? JSON.stringify(ent);
      let pos = this._entityPosCache.get(cacheId);
      if (!pos) {
        pos = resolveEntityWorldPosition(ent, roomMap);
        this._entityPosCache.set(cacheId, pos);
      }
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

      const tooltipLabel = resolvedEnt.name_override || resolvedEnt.entity_id;
      const tooltipState = stateObj
        ? `${stateObj.state}${stateObj.attributes?.unit_of_measurement ? ' ' + stateObj.attributes.unit_of_measurement : ''}`
        : t('common.na');

       return svg`
                  <g cursor="pointer" @click="${(e) => { e.stopPropagation(); this._dispatchFloorplanSelect({ type: 'entity', id: resolvedEnt.entity_id }); }}">
                  <title>${tooltipLabel}: ${tooltipState}</title>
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
