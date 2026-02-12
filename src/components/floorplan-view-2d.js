import { LitElement, html, svg, css } from 'lit';
import { getTempColor, getProjectedDist } from '../utils/helpers';
import { getIcon } from '../utils/icons';
import { DIMENSIONS } from '../constants';
import { resolveEntityPosition, resolveRoomCenter, resolveWindowConfig } from '../utils/configResolver';

export class FloorplanView2D extends LitElement {
  static properties = {
    config: { type: Object },
    entities: { type: Object },
    layer: { type: String }
  };

  static styles = css`
    :host {
      display: block;
      width: 100%;
      height: 100%;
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
    const padding = 10;
    const viewBox = `${minX - padding} ${minZ - padding} ${maxX - minX + padding*2} ${maxZ - minZ + padding*2}`;

    // Exterior Temperature
    let extTemp = 15; // default
    let extColor = '#777777';
    if(this.layer === 'climate') {
        const extSensor = this.config.entities.find(e => e.type === 'sensor' && (e.entity_id.includes('exterior') || e.entity_id.includes('outdoor')));
        if (extSensor && this.entities[extSensor.entity_id]) {
            extTemp = parseFloat(this.entities[extSensor.entity_id].state);
            extColor = getTempColor(extTemp);
        } else {
             // Try to find any entity with 'exterior' in ID directly in entities if config fails
             // (Simple fallback)
             // extColor = '#555'; 
        }
    }

    return html`
      <svg width="100%" height="100%" viewBox="${viewBox}" preserveAspectRatio="xMidYMid meet">
        <defs>
          ${this.layer === 'climate' ? this.config.rooms.map(room => {
             const tempSensor = this.config.entities.find(e => e.room === room.id && e.type === 'sensor' && (e.entity_id.includes('temp') || e.entity_id.includes('climate')));
             
             if(tempSensor && this.entities[tempSensor.entity_id]) {
                  const roomTemp = parseFloat(this.entities[tempSensor.entity_id].state);
                  const centerColor = getTempColor(roomTemp);
                  const mix = (roomTemp * 0.7) + (extTemp * 0.3);
                  const edgeColor = getTempColor(mix);
                  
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

        <!-- Exterior Background -->
        ${this.layer === 'climate' ? svg`
            <rect x="${minX - 100}" y="${minZ - 100}" width="${maxX - minX + 200}" height="${maxZ - minZ + 200}" fill="${extColor}" opacity="0.6"/>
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
             if (this.layer === 'climate') {
                const tempSensor = this.config.entities.find(e => e.room === resolvedRoom.id && e.type === 'sensor' && (e.entity_id.includes('temp') || e.entity_id.includes('climate')));
                if (tempSensor && this.entities[tempSensor.entity_id]) {
                    // Use gradient
                    fillColor = `url(#grad-${resolvedRoom.id})`;
                } else {
                    fillColor = '#555';
                }
             } else if(this.layer === 'lights') {
                // Dim rooms if lights layer is active but just show color for now or specific light logic
                // React version just kept room color for lights layer, 
                // but we could dim it. Sticking to original logic.
             }

             return svg`
              <!-- Room fill area -->
              <path 
                class="room"
                d="${fillPathData}"
                fill="${fillColor}"
                stroke="none"
                @click="${() => this._handleRoomClick(resolvedRoom)}"
              />
              <!-- Room walls -->
              <path 
                class="room-walls"
                d="${wallPathData}"
                fill="none"
                stroke="#333"
                stroke-width="${DIMENSIONS.LINE_WIDTH_2D}"
                @click="${() => this._handleRoomClick(resolvedRoom)}"
              />
              <!-- Room Label -->
              ${resolvedRoom.center ? svg`
                 <text x="${resolvedRoom.center.x}" y="${resolvedRoom.center.z}" 
                       text-anchor="middle" fill="#222" font-size="${DIMENSIONS.FONT_SIZE_2D}" font-weight="bold" opacity="0.6">
                   ${resolvedRoom.name}
                 </text>
              ` : ''}
             `;
          })}
        </g>
        
        <!-- Windows -->
        <g>
            ${this.config.windows ? this.config.windows.map(win => {
                // Resolve window configuration (width/height from percentage or explicit values)
                const resolvedWin = resolveWindowConfig(win, 1661, DIMENSIONS.WALL_HEIGHT);
                const w = resolvedWin.w;
                const h = DIMENSIONS.WALL_THICKNESS; // Wall thickness in 2D (thickness of wall line)
                return svg`
                  <g transform="translate(${win.x}, ${win.z}) rotate(${win.rot || 0})">
                    <!-- White sill -->
                    <rect x="${-w/2}" y="${-h/2}" width="${w}" height="${h}" fill="#f0f0f0" />
                    
                    <!-- Frame Sides -->
                    <rect x="${-w/2}" y="${-h/2}" width="4" height="${h}" fill="#333" />
                    <rect x="${w/2 - 4}" y="${-h/2}" width="4" height="${h}" fill="#333" />
                    
                    <!-- Glass Pane -->
                    <rect x="${-w/2 + 4}" y="-2" width="${w - 8}" height="4" fill="#bfdbfe" stroke="#64748b" stroke-width="${DIMENSIONS.LINE_WIDTH_2D/6}" />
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
                
                // Check door state from entity
                let isOpen = false;
                if (door.entity_id && this.entities && this.entities[door.entity_id]) {
                  const state = this.entities[door.entity_id].state;
                  isOpen = (state === 'on' || state === 'open');
                }
                
                return svg`
                  <g transform="translate(${door.x}, ${door.z}) rotate(${door.rot || 0})">
                     <!-- Clear floor -->
                     <rect x="${-w/2}" y="${-h/2}" width="${w}" height="${h}" fill-opacity="0" />

                     <!-- Jambs -->
                     <rect x="${-w/2}" y="${-h/2}" width="5" height="${h}" fill="#402e20" />
                     <rect x="${w/2 - 5}" y="${-h/2}" width="5" height="${h}" fill="#402e20" />
                     
                     ${isOpen ? svg`
                       <!-- Door Leaf (Open - parallel to frame, along the wall) -->
                       <rect x="${-w/2}" y="${swingOut ? DIMENSIONS.WALL_THICKNESS/2 - 2.5 : -DIMENSIONS.WALL_THICKNESS/2 - 2.5}" width="${w}" height="5" 
                             fill="#8b5a2b" stroke="#3e2723" stroke-width="${DIMENSIONS.LINE_WIDTH_2D/6}" opacity="0.8" />
                     ` : svg`
                       <!-- Door Leaf (Closed - in frame) -->
                       <rect x="${-w/2}" y="${swingOut ? 0 : -w}" width="5" height="${w}" 
                             fill="#8b5a2b" stroke="#3e2723" stroke-width="${DIMENSIONS.LINE_WIDTH_2D/6}" />
                       
                       <!-- Swing Arc (only show when closed) -->
                       <path d="${swingOut ? 
                         `M ${-w/2 + 5} 0 A ${w} ${w} 0 0 0 ${w/2} ${w}` : 
                         `M ${-w/2 + 5} ${-w} A ${w} ${w} 0 0 1 ${w/2} 0`}" 
                             fill="none" 
                             stroke="#8b5a2b" 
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
               // Resolve entity position with defaults
               const resolvedEnt = resolveEntityPosition(ent);
               
               if (!resolvedEnt.room) return '';
               const room = this.config.rooms.find(r => r.id === resolvedEnt.room);
               if(!room) return '';
               
               // Calculate Room Origin
               let rMinX = Infinity, rMinZ = Infinity;
               room.points.forEach(p => {
                   rMinX = Math.min(rMinX, p[0]);
                   rMinZ = Math.min(rMinZ, p[1]);
               });

               // Determine Global Position
               let cx = room.center ? room.center.x : (rMinX + 100);
               let cz = room.center ? room.center.z : (rMinZ + 100);

               if (typeof resolvedEnt.x === 'number' && typeof resolvedEnt.z === 'number') {
                   cx = rMinX + resolvedEnt.x;
                   cz = rMinZ + resolvedEnt.z;
               }

               // Only show relevant icons
               let visible = true;
               if (this.layer === 'lights' && resolvedEnt.type !== 'light') visible = false;
               if (this.layer === 'climate' && !resolvedEnt.entity_id.includes('temp') && !resolvedEnt.entity_id.includes('climate')) visible = false;
               if (this.layer === 'camera' && resolvedEnt.type !== 'camera') visible = false;
               
               if(!visible) return '';

               const stateObj = this.entities[resolvedEnt.entity_id];
               const isActive = stateObj && stateObj.state !== 'off' && stateObj.state !== 'unavailable';
               const iconColor = isActive ? '#fbbf24' : '#555';
               
               // Scale for CM (Icon box ~24px, scale by FONT_SIZE_ICONS_2D)
               const scale = DIMENSIONS.FONT_SIZE_ICONS_2D; 
               const offset = 12 * scale; // Center the icon

               return svg`
                  <circle cx="${cx}" cy="${cz}" r="15" fill="white" stroke="#333" stroke-width="${DIMENSIONS.LINE_WIDTH_2D/4}"/>
                  <g transform="translate(${cx - offset}, ${cz - offset}) scale(${scale})">
                      <g fill="${iconColor}" stroke="${iconColor}">
                        ${getIcon(resolvedEnt.entity_id)}
                      </g>
                  </g>
               `;
           })}
        </g>
      </svg>
    `;
  }

  _handleRoomClick(room) {
     this.dispatchEvent(new CustomEvent('room-select', { 
         detail: { room },
         bubbles: true, 
         composed: true 
     }));
  }
}

customElements.define('floorplan-view-2d', FloorplanView2D);
