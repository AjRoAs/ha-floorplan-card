import { LitElement, html, css } from 'lit';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { getTempColor, getProjectedDist } from '../utils/helpers';
import { DIMENSIONS } from '../constants';
import { resolveEntityPosition, resolveWindowConfig, resolveRoomCenter } from '../utils/configResolver';

export class FloorplanView3D extends LitElement {
  static properties = {
    hass: { type: Object },
    config: { type: Object },
    entities: { type: Object },
    layer: { type: String },
    selectedRoomId: { type: String },
    theme: { type: String } // 'light' or 'dark'
  };

  static styles = css`
    :host {
      display: block;
      width: 100%;
      height: 100%;
      position: relative;
    }
    #mount {
      width: 100%;
      height: 100%;
      cursor: move;
    }
  `;

  constructor() {
    super();
    this.renderer = null;
    this.scene = null;
    this.camera = null;
    this.controls = null;
    this.meshes = [];
    this.lightsMap = {}; // { roomId: { light, bulbMesh } }
    this.modelGroup = null; // Group container for applying model offset
    this.animationId = null;
    this.raycaster = new THREE.Raycaster();
    this.mouse = new THREE.Vector2();
    this.selectedRoomId = null;
    this.targetZoom = 1;
    this.targetLookAt = null;

    this._handleResize = this._handleResize.bind(this);
    this._handleClick = this._handleClick.bind(this);
    this._handleSystemThemeChange = this._handleSystemThemeChange.bind(this);
  }

  connectedCallback() {
      super.connectedCallback();
      this._systemThemeQuery = window.matchMedia('(prefers-color-scheme: dark)');
      this._systemThemeQuery.addEventListener('change', this._handleSystemThemeChange);
      // Initial check
      this._updateTheme();
  }

  firstUpdated() {
    this.initScene();
    window.addEventListener('resize', this._handleResize);
    // Observe resize of component itself
    this.resizeObserver = new ResizeObserver(() => this._handleResize());
    this.resizeObserver.observe(this.renderRoot.querySelector('#mount'));
    
    // Force a resize check after a short delay to ensure layout is settled
    setTimeout(() => this._handleResize(), 100);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this._systemThemeQuery?.removeEventListener('change', this._handleSystemThemeChange);
    window.removeEventListener('resize', this._handleResize);
    this.resizeObserver?.disconnect();
    this.mount?.removeEventListener('click', this._handleClick);
    if (this.renderer) {
      this.renderer.dispose();
      this.renderer.forceContextLoss();
    }
    cancelAnimationFrame(this.animationId);
  }

  updated(changedProperties) {
     if (changedProperties.has('layer') || changedProperties.has('entities')) {
        this.updateLayerVisuals();
     }
     if (changedProperties.has('entities')) {
        this.updateLightsState();
        this.updateDoorsState();
        // Check if sun entity changed to update environment
        if (this.hass && this.hass.states['sun.sun']) {
           this.updateSunPosition();
        }
     }
     if (changedProperties.has('hass')) {
         this._updateTheme();
         if (!changedProperties.has('entities')) { 
             // If hass changed but entities not (rare in Lit unless specific binding), check manual
             this.updateSunPosition();
         }
     }
     if (changedProperties.has('theme')) {
         this.updateThemeColors();
     }
     if (changedProperties.has('config')) {
        // Full rebuild if config changes (simplified)
        // ideally we diff, but recreating scene is safer for config changes
        this.rebuildScene();
     }
  }

  _handleSystemThemeChange(e) {
      // Only react to system changes if HA isn't dictating the theme effectively
      if (!this.hass || !this.hass.themes) {
           this.theme = e.matches ? 'dark' : 'light';
      }
  }

  _updateTheme() {
      // Priority 1: Home Assistant Explicit Theme
      if (this.hass && this.hass.themes) {
          // Modern HA
          if (typeof this.hass.themes.darkMode === 'boolean') {
              const newTheme = this.hass.themes.darkMode ? 'dark' : 'light';
              if (this.theme !== newTheme) this.theme = newTheme;
              return;
          }
      }

      // Priority 2: System Preference
      if (window.matchMedia) {
          const isSystemDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
          const newTheme = isSystemDark ? 'dark' : 'light';
          if (this.theme !== newTheme) this.theme = newTheme;
      }
  }

  getThemeColors() {
      const isDark = this.theme !== 'light';
      return {
          background: isDark ? 0x222222 : 0xf5f5f5,
          ground: isDark ? 0x1a1a1a : 0xe0e0e0,
          wall: isDark ? 0x94a3b8 : 0xffffff, // Darker slate in dark mode? or keep light walls? 
          // Actually in 3D dark mode: walls often dark grey. Light mode: White.
          // Let's adjust:
          // Dark Mode: Walls Slate-600 (0x475569) or lighter for contrast?
          // Let's keep walls relatively neutral.
          // Dark Mode:
          // Wall: 0x5a6370 (Grey)
          // Floor Default: 0x333333
          // Light Mode:
          // Wall: 0xffffff
          // Floor Default: 0xdddddd
          wall: isDark ? 0x5a6370 : 0xffffff,
          lines: isDark ? 0x555555 : 0xcccccc
      };
  }

  updateThemeColors() {
      if(!this.scene) return;
      const c = this.getThemeColors();
      this.scene.background.set(c.background);
      
      // Update Ground if NOT in Climate mode
      if (this.layer !== 'climate' && this.groundMesh) {
          this.groundMesh.material.color.set(c.ground);
          this.groundMesh.material.map = null;
          this.groundMesh.material.needsUpdate = true;
      }

      // Rebuild to update wall defaults if needed, or iterate materials
      // Since walls have individual materials now, we iterate
      this.meshes.forEach(m => {
          if (m.userData && m.userData.type === 'wall') {
              m.material.color.set(c.wall);
          }
      });
  }

  initScene() {
    this.mount = this.renderRoot.querySelector('#mount');
    const w = this.mount.clientWidth;
    const h = this.mount.clientHeight;
    
    const colors = this.getThemeColors();

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(colors.background);

    // Create model group for applying offset and centering
    this.modelGroup = new THREE.Group();
    const { SCALE } = DIMENSIONS.MODEL_3D;
    // Position will be set in centerCamera() to center the model
    this.modelGroup.scale.setScalar(SCALE);
    this.scene.add(this.modelGroup);

    // Scale camera for CM dimensions using constants
    const { VIEW_SIZE, NEAR_PLANE, FAR_PLANE, POSITION } = DIMENSIONS.CAMERA_3D;
    const aspect = w / h;
    this.camera = new THREE.OrthographicCamera(
        -VIEW_SIZE * aspect,  // left
        VIEW_SIZE * aspect,   // right
        VIEW_SIZE,            // top
        -VIEW_SIZE,           // bottom
        NEAR_PLANE,          // near - very small to avoid near clipping
        FAR_PLANE            // far - very far to avoid far clipping
    );
    this.camera.position.set(POSITION.x, POSITION.y, POSITION.z);
    this.camera.lookAt(this.scene.position);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(window.devicePixelRatio || 1);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    
    this.mount.innerHTML = '';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.display = 'block';
    this.mount.appendChild(this.renderer.domElement);
    this.mount.addEventListener('click', this._handleClick);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.minDistance = DIMENSIONS.CAMERA_3D.MIN_DISTANCE;
    this.controls.maxDistance = DIMENSIONS.CAMERA_3D.MAX_DISTANCE;
    
    // Auto-center camera if config is available
    if(this.config && this.config.rooms) {
       this.centerCamera();
    } else {
       this.controls.target.set(800, 0, 800);
    }
    this.controls.update();

    // Global Lights
    this.ambientLight = new THREE.AmbientLight(0xffffff, 0.15);
    this.hemiLight = new THREE.HemisphereLight(0xffffff, 0x444444, 0.2);
    
    this.sunLight = new THREE.DirectionalLight(0xffffff, 0.3);
    this.sunLight.position.set(500, 600, 500);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.width = 2048;
    this.sunLight.shadow.mapSize.height = 2048;
    this.sunLight.shadow.bias = -0.0001;
    this.sunLight.shadow.normalBias = 0.05;
    const d = 2000;  // Increased shadow camera size
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.camera.near = 0.01;  // Very small near plane for shadows
    this.sunLight.shadow.camera.far = 5000;   // Far enough for all geometry
    this.scene.add(this.ambientLight, this.hemiLight, this.sunLight);

    // Initial Sun Update
    this.updateSunPosition();

    // Ground Plane (to see shadows outside) - scaled for CM
    const groundGeom = new THREE.PlaneGeometry(3000, 3000);
    groundGeom.rotateX(-Math.PI / 2);
    const groundMat = new THREE.MeshStandardMaterial({ color: colors.ground, roughness: 0.8, metalness: 0.2 });
    this.groundMesh = new THREE.Mesh(groundGeom, groundMat);
    this.groundMesh.position.y = -0.1;
    this.groundMesh.receiveShadow = true;
    this.scene.add(this.groundMesh);

    this.buildFloorplan();
    this.animate();
  }

  rebuildScene() {
      if(!this.scene) return;
      
      this.meshes.forEach(m => {
          if(m.geometry) m.geometry.dispose();
          if(this.modelGroup) this.modelGroup.remove(m);
      });
      this.meshes = [];
      this.lightsMap = {};
      
      // Clear all children from modelGroup
      if(this.modelGroup) {
          while(this.modelGroup.children.length > 0) {
              this.modelGroup.remove(this.modelGroup.children[0]);
          }
      }
      
      this.buildFloorplan();
      this.centerCamera();
  }

  centerCamera() {
      if(!this.config || !this.config.rooms || this.config.rooms.length === 0) return;

      let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
      
      this.config.rooms.forEach(room => {
          room.points.forEach(p => {
              if (p[0] < minX) minX = p[0];
              if (p[0] > maxX) maxX = p[0];
              if (p[1] < minZ) minZ = p[1];
              if (p[1] > maxZ) maxZ = p[1];
          });
      });

      if (minX === Infinity) return;

      const centerX = (minX + maxX) / 2;
      const centerZ = (minZ + maxZ) / 2;
      const width = maxX - minX;
      const depth = maxZ - minZ;
      
      // Center the model on the base by translating the modelGroup
      // This makes the model's center be at world origin (0, 0, 0)
      if (this.modelGroup) {
          const offset = DIMENSIONS.MODEL_3D.OFFSET;
          this.modelGroup.position.set(
              -centerX + offset.x,
              offset.y,
              -centerZ + offset.z
          );
      }
      
      // Store model bounds for elliptical orbit constraint
      // After centering, the model center is at origin
      this.modelBounds = {
          centerX: 0,
          centerZ: 0,
          width,
          depth,
          minX: -width / 2,
          maxX: width / 2,
          minZ: -depth / 2,
          maxZ: depth / 2,
          radiusX: (width / 2) + 300,   // Add padding for comfort
          radiusZ: (depth / 2) + 300
      };
      
      this.targetLookAt = new THREE.Vector3(0, 0, 0);
      
      // Initial jump if start up
      if(this.controls && !this.sceneReady) {
         this.controls.target.copy(this.targetLookAt);
         this.controls.update();
         this.sceneReady = true;
      }
  }

  /**
   * Constrain camera position to follow elliptical orbit matching model dimensions
   */
  constrainCameraToEllipse() {
      if (!this.modelBounds || !this.camera || !this.controls) return;

      const { centerX, centerZ, radiusX, radiusZ } = this.modelBounds;
      const camPos = this.camera.position;
      const target = this.controls.target;

      // Calculate camera distance from target (zoom level)
      const cameraDistance = camPos.distanceTo(target);
      
      // Scale ellipse based on camera distance (further out = larger ellipse)
      // Base distance is initial camera position distance (~1500cm)
      const baseDistance = 1500;
      const distanceScale = Math.max(1, cameraDistance / baseDistance);
      
      // Apply distance scale to ellipse radii
      const scaledRadiusX = radiusX * distanceScale;
      const scaledRadiusZ = radiusZ * distanceScale;

      // Translate camera position relative to center
      const relX = camPos.x - centerX;
      const relZ = camPos.z - centerZ;

      // Calculate ellipse distance: (x/a)² + (z/b)²
      const ellipseDistance = Math.sqrt(
          Math.pow(relX / scaledRadiusX, 2) + Math.pow(relZ / scaledRadiusZ, 2)
      );

      // If outside ellipse, project back to ellipse boundary
      if (ellipseDistance > 1) {
          const scale = 1 / ellipseDistance;
          camPos.x = centerX + (relX * scale);
          camPos.z = centerZ + (relZ * scale);
      }
  }

  // Adjust Sun & Ambient light based on time/elevation
  updateSunPosition() {
      if(!this.scene || !this.sunLight || !this.ambientLight) return;

      let elevation = 45; // Default day
      let azimuth = 180;  // South

      if (this.hass && this.hass.states['sun.sun']) {
          const sun = this.hass.states['sun.sun'];
          elevation = sun.attributes.elevation;
          azimuth = sun.attributes.azimuth;
      } else {
          // Fallback: simple hour based simulation if no HA sun
          // Or just leave default
          // const h = new Date().getHours();
          // elevation = (h - 6) * (180/12); // rough arc
          // For now stick to default if missing
      }

      // Convert Elevation (-90 to 90) to Intensity/Color
      // Day: Elev > 10. Normal
      // Sunset: Elev 0 to 10. Gold/Red.
      // Night: Elev < 0. Blue/Black.

      let sunColor = new THREE.Color(0xffffff);
      let sunInt = 0.5;
      let ambColor = new THREE.Color(0xffffff);
      let ambInt = 0.2;
      let hemiSky = new THREE.Color(0xffffff);
      let hemiGround = new THREE.Color(0x444444);

      if (elevation > 10) {
          // DAY
          sunColor.setHSL(0.1, 0.05, 1); // White/Warm
          sunInt = 0.8;
          ambColor.setHSL(0.6, 0.1, 0.8); // Blueish tint
          ambInt = 0.3;
          hemiSky.setHSL(0.6, 0.2, 0.9);
      } else if (elevation > -5) {
          // SUNSET / SUNRISE
          // Interpolate?
          sunColor.setHSL(0.08, 0.8, 0.6); // Orange/Red
          sunInt = 0.5;
          ambColor.setHSL(0.05, 0.4, 0.5);
          ambInt = 0.2;
          hemiSky.setHSL(0.05, 0.6, 0.6);
      } else {
          // NIGHT
          sunColor.setHSL(0.6, 0.4, 0.2); // Blue moonlight
          sunInt = 0.1; // Moon is dim
          ambColor.setHSL(0.65, 0.5, 0.05); // Very dark blue
          ambInt = 0.05; // Almost pitch black env
          hemiSky.setHSL(0.66, 0.6, 0.1);
          hemiGround.setHSL(0.66, 0.4, 0.05);
      }

      // Apply
      this.sunLight.color.copy(sunColor);
      this.sunLight.intensity = sunInt;
      
      this.ambientLight.color.copy(ambColor);
      this.ambientLight.intensity = ambInt;

      this.hemiLight.color.copy(hemiSky);
      this.hemiLight.groundColor.copy(hemiGround);
      this.hemiLight.intensity = ambInt * 1.5;

      // Position Sun
      // Convert Az/El to XYZ
      // Azimuth 180 = South (+Z). 90 = East (+X). (HA convention: N=0/360, E=90, S=180, W=270)
      // ThreeJS: +Z is South? (Usually +Z is camera facing user).
      // Let's assume standard top-down map: X=East, Z=South, Y=Up.
      // Elevation: relative to horizon (XZ plane).
      
      const phi = THREE.MathUtils.degToRad(90 - elevation); // Angle from top (Y)
      const theta = THREE.MathUtils.degToRad(azimuth - 180); // Rotate to align 0=South?

      // Apply North Offset
      // If north_offset is 0, Top (-Z) is North.
      // If north_offset is 90, Right (+X) is North.
      // We alter the effective Azimuth we use for calculation.
      // Real Sun at 0 (North). We want it at +X (90).
      // So effectiveAzimuth = 0 + 90.
      
      const offset = (this.config && this.config.north_offset) ? this.config.north_offset : 0;
      const effectiveAzimuth = azimuth + offset;
      
      const radAz = THREE.MathUtils.degToRad(effectiveAzimuth);
      const dist = 1500; // CM units - distance for sun to orbit around center
      
      const x = dist * Math.cos(THREE.MathUtils.degToRad(elevation)) * Math.sin(radAz);
      const z = dist * Math.cos(THREE.MathUtils.degToRad(elevation)) * -Math.cos(radAz);
      const y = dist * Math.sin(THREE.MathUtils.degToRad(elevation));

      // Sun revolves around center of house
      let cx = 830, cz = 500; // Default center for ~1700x1000 apartment
      if (this.controls) {
         cx = this.controls.target.x;
         cz = this.controls.target.z;
      }

      if (y > 0) {
        this.sunLight.position.set(cx + x, y, cz + z);
        this.sunLight.visible = true;
      } else {
        // Sun below horizon
        this.sunLight.visible = (elevation > -15); // Keep visible slightly for twilight
        this.sunLight.position.set(cx + x, y, cz + z); // Still move it for shadow calc consistency
      }
      
      // Update sun target to track house
      this.sunLight.target.position.set(cx, 0, cz);
      this.sunLight.target.updateMatrixWorld();
  }

  buildFloorplan() {
     if (!this.config || !this.scene) return;

     const WALL_HEIGHT = DIMENSIONS.WALL_HEIGHT;
     const WALL_THICKNESS = DIMENSIONS.WALL_THICKNESS;
     const FLOOR_THICKNESS = DIMENSIONS.FLOOR_THICKNESS;

     this.config.rooms.forEach(room => {
      // Floor
      const shape = new THREE.Shape();
      room.points.forEach((p, i) => i===0 ? shape.moveTo(p[0], p[1]) : shape.lineTo(p[0], p[1]));
      
      const floorGeom = new THREE.ExtrudeGeometry(shape, { depth: FLOOR_THICKNESS, bevelEnabled: false });
      floorGeom.rotateX(Math.PI / 2);
      const floorMat = new THREE.MeshStandardMaterial({ color: room.color, roughness: 0.8, metalness: 0.1, side: THREE.DoubleSide });
      const floorMesh = new THREE.Mesh(floorGeom, floorMat);
      floorMesh.position.y = 0;
      floorMesh.receiveShadow = true;
      floorMesh.userData = { id: room.id, type: 'floor' }; 
      this.modelGroup.add(floorMesh);
      this.meshes.push(floorMesh);

      // Walls
      // Note: We create unique material per wall to allow individual fading
      const wallColor = this.getThemeColors().wall;

      for (let i = 0; i < room.points.length; i++) {
        // Check if this wall should be drawn (support for terraces/balconies)
        // If room.walls is defined, only draw walls with indices in that array
        if (room.walls && !room.walls.includes(i)) {
          continue;
        }
        
        const wallMat = new THREE.MeshStandardMaterial({ color: wallColor, roughness: 0.5, metalness: 0.1, side: THREE.DoubleSide });

        const a = room.points[i];
        const b = room.points[(i + 1) % room.points.length];
        const dx = b[0] - a[0];
        const dz = b[1] - a[1];
        const length = Math.hypot(dx, dz);
        const angle = Math.atan2(dz, dx);
        
        const wallShape = new THREE.Shape();
        wallShape.moveTo(0,0);
        wallShape.lineTo(length, 0);
        wallShape.lineTo(length, WALL_HEIGHT);
        wallShape.lineTo(0, WALL_HEIGHT);
        wallShape.lineTo(0, 0);

        if(this.config.windows) {
           this.config.windows.forEach(win => {
              const d = getProjectedDist(win.x, win.z, a[0], a[1], b[0], b[1]);
              if(d !== null) {
                  // Resolve window configuration (width/height from percentage or explicit values)
                  const resolvedWin = resolveWindowConfig(win, length, WALL_HEIGHT);
                  const w = resolvedWin.w;
                  const h = resolvedWin.h;
                  const y = resolvedWin.y;
                  
                  // Ensure window fits vertically
                  const finalH = (y + h > WALL_HEIGHT) ? (WALL_HEIGHT - y) : h;

                  const hole = new THREE.Path();
                  hole.moveTo(d - w/2, y);
                  hole.lineTo(d + w/2, y);
                  hole.lineTo(d + w/2, y + finalH);
                  hole.lineTo(d - w/2, y + finalH);
                  hole.lineTo(d - w/2, y);
                  wallShape.holes.push(hole);
              }
           });
        }
        if(this.config.doors) {
           this.config.doors.forEach(door => {
              const d = getProjectedDist(door.x, door.z, a[0], a[1], b[0], b[1]);
              if(d !== null) {
                  const w = door.w || DIMENSIONS.DOOR_WIDTH;
                  const h = door.h || DIMENSIONS.DOOR_HEIGHT;
                  const hole = new THREE.Path();
                  hole.moveTo(d - w/2, 0);
                  hole.lineTo(d + w/2, 0);
                  hole.lineTo(d + w/2, h);
                  hole.lineTo(d - w/2, h);
                  hole.lineTo(d - w/2, 0);
                  wallShape.holes.push(hole);
              }
           });
        }

        const wallGeom = new THREE.ExtrudeGeometry(wallShape, { depth: WALL_THICKNESS, bevelEnabled: false });
        wallGeom.translate(0, 0, -WALL_THICKNESS/2); 
        const wallMesh = new THREE.Mesh(wallGeom, wallMat);
        wallMesh.position.set(a[0], 0, a[1]);
        wallMesh.rotation.y = -angle; 
        wallMesh.castShadow = true;
        wallMesh.receiveShadow = true;
        wallMesh.userData = { id: room.id, type: 'wall' };
        this.modelGroup.add(wallMesh);
        this.meshes.push(wallMesh);
      }
      
      const edges = new THREE.EdgesGeometry(floorGeom);
      const line = new THREE.LineSegments(edges, new THREE.LineBasicMaterial({ 
          color: this.getThemeColors().lines,
          linewidth: DIMENSIONS.LINE_WIDTH_3D
      }));
      line.position.y = 0.02;
      this.modelGroup.add(line);
      this.meshes.push(line);
    });

    // Entities (Lights, Cameras, Sensors)
    this.config.entities.forEach(ent => {
       // Apply default positions if not specified
       const resolvedEnt = resolveEntityPosition(ent);
       
       // 1. Resolve Global Coordinates (Generic for all entities)
       let x = resolvedEnt.x || 0;
       let z = resolvedEnt.z || 0;
       let roomBounds = { x: 0, z: 0 }; 

       if (resolvedEnt.room) {
           const r = this.config.rooms.find(rm => rm.id === resolvedEnt.room);
           if (r) {
               let minX = Infinity, minZ = Infinity;
               r.points.forEach(p => {
                   if(p[0] < minX) minX = p[0];
                   if(p[1] < minZ) minZ = p[1];
               });
               roomBounds = { x: minX, z: minZ };
               if (r.center) { 
                   // Only use center as fallback if x/z not provided
                   if (!ent.x && !ent.z && resolvedEnt.x === DIMENSIONS.ENTITY_POSITION_DEFAULTS[resolvedEnt.type]?.x) {
                       x = r.center.x; 
                       z = r.center.z;
                   }
               }
           }
       }

       if (typeof resolvedEnt.x === 'number' && typeof resolvedEnt.z === 'number') {
           if (resolvedEnt.room) {
               // Relative to Room Origin (Top-Left / Min)
               x = roomBounds.x + resolvedEnt.x;
               z = roomBounds.z + resolvedEnt.z;
           } else {
               // Absolute
               x = resolvedEnt.x;
               z = resolvedEnt.z;
           }
       } else if (!resolvedEnt.room) {
           return; // Skip if no position info
       }

       // 2. Render based on Type
       if (resolvedEnt.type === 'light') {
           // Lights need specific height handling
           let hRatio = 0.8;
           if (resolvedEnt.light_type === 'spot') hRatio = 0.98;
           if (resolvedEnt.light_type === 'strip') hRatio = 0.95;
           if (typeof resolvedEnt.height_offset === 'number') hRatio = resolvedEnt.height_offset;
           
           const y = hRatio * WALL_HEIGHT;

           let light, mesh, bulbMesh;

           if (resolvedEnt.light_type === 'spot') {
               // SpotLight
               light = new THREE.SpotLight(0xffd27f, 0);
               light.position.set(x, y, z);

               const angleDeg = resolvedEnt.angle || 30;
               light.angle = angleDeg * (Math.PI / 180);
               light.penumbra = 0.4;
               light.decay = 2;
               light.distance = 800;

               const tx = x + (resolvedEnt.target_offset ? (resolvedEnt.target_offset.x || 0) : 0);
               const tz = z + (resolvedEnt.target_offset ? (resolvedEnt.target_offset.z || 0) : 0);
               
               light.target.position.set(tx, 0, tz);
               this.modelGroup.add(light);
               this.modelGroup.add(light.target);

               // Visual: Cone
               const sz = DIMENSIONS.LIGHT_BULB_SIZE;
               const geom = new THREE.ConeGeometry(sz, sz*0.7, 16);
               const mat = new THREE.MeshStandardMaterial({ color: 0x444444, roughness: 0.5 });
               const simpleFixture = new THREE.Mesh(geom, mat);
               simpleFixture.position.set(x, y, z);
               
               simpleFixture.rotation.set(0,0,0); 
               simpleFixture.lookAt(tx, 0, tz);
               simpleFixture.rotateX(Math.PI / 2); 

               this.modelGroup.add(simpleFixture);
               mesh = simpleFixture;

               const lens = new THREE.Mesh(new THREE.CircleGeometry(sz*0.8, 16), new THREE.MeshStandardMaterial({ color:0xffffff, emissive:0x000000 }));
               lens.rotation.x = Math.PI/2; 
               lens.position.y = -(sz*0.7)/2 - 0.1;     
               simpleFixture.add(lens);
               bulbMesh = lens;

           } else if (resolvedEnt.light_type === 'strip') {
               // Strip
               light = new THREE.PointLight(0xffd27f, 0, 600, 2);
               light.position.set(x, y, z);
               this.modelGroup.add(light);
               
               const len = resolvedEnt.length || 100;
               const geom = new THREE.BoxGeometry(len, 3, 3);
               const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x000000 });
               const stripMesh = new THREE.Mesh(geom, mat);
               stripMesh.position.set(x, y, z);
               stripMesh.rotation.y = (resolvedEnt.rot || 0) * Math.PI / 180;
               this.modelGroup.add(stripMesh);
               mesh = stripMesh;
               bulbMesh = stripMesh;

           } else {
               // Bulb
               light = new THREE.PointLight(0xffd27f, 0, 800, 2); 
               light.position.set(x, y, z);
               this.modelGroup.add(light);

               const geom = new THREE.SphereGeometry(8, 16, 12);
               const mat = new THREE.MeshStandardMaterial({ color: 0x222222, emissive: 0x000000 });
               const bMesh = new THREE.Mesh(geom, mat);
               bMesh.position.copy(light.position);
               this.modelGroup.add(bMesh);
               mesh = bMesh;
               bulbMesh = bMesh;
           }

           light.castShadow = true;
           light.shadow.mapSize.width = 512;
           light.shadow.mapSize.height = 512;
           light.shadow.bias = -0.0001;

           this.meshes.push(mesh);
           this.lightsMap[resolvedEnt.entity_id] = { light, bulbMesh, type: resolvedEnt.light_type || 'bulb' };

       } else if (resolvedEnt.type === 'camera') {
           // Camera Rendering
           let hRatio = typeof resolvedEnt.height_offset === 'number' ? resolvedEnt.height_offset : 0.9;
           const y = hRatio * WALL_HEIGHT;

           const camGroup = new THREE.Group();
           camGroup.position.set(x, y, z);
           if (typeof resolvedEnt.rot === 'number') camGroup.rotation.y = resolvedEnt.rot * Math.PI / 180;

           // Body
           const body = new THREE.Mesh(new THREE.BoxGeometry(15, 8, 10), new THREE.MeshStandardMaterial({color: 0x222222}));
           camGroup.add(body);

           // Lens
           const lens = new THREE.Mesh(new THREE.CylinderGeometry(4, 4, 5, 16), new THREE.MeshStandardMaterial({color: 0x111111}));
           lens.rotation.x = Math.PI / 2; // Point cylinder along Z
           lens.position.z = 6; // Stick out front
           camGroup.add(lens);

           // Status LED
           const ledS = new THREE.Mesh(new THREE.SphereGeometry(1), new THREE.MeshBasicMaterial({color: 0x00ff00}));
           ledS.position.set(5, 2, 5.5);
           camGroup.add(ledS);

           this.modelGroup.add(camGroup);
           this.meshes.push(camGroup);

       } else if (resolvedEnt.type === 'sensor') {
           // Sensor Rendering
           let hRatio = typeof resolvedEnt.height_offset === 'number' ? resolvedEnt.height_offset : 0.5;
           const y = hRatio * WALL_HEIGHT;

           const sGroup = new THREE.Group();
           sGroup.position.set(x, y, z);
           if (typeof resolvedEnt.rot === 'number') sGroup.rotation.y = resolvedEnt.rot * Math.PI / 180;

           let color = 0xcccccc;
           if (resolvedEnt.entity_id.includes('temp')) color = 0xef4444; 
           if (resolvedEnt.entity_id.includes('motion') || resolvedEnt.entity_id.includes('occupancy')) color = 0x3b82f6;

           // Puck shape
           const geom = new THREE.CylinderGeometry(DIMENSIONS.SENSOR_SIZE/2, DIMENSIONS.SENSOR_SIZE/2, 3, 24);
           geom.rotateX(Math.PI/2); // Face Z (wall mount assumption)
           const mesh = new THREE.Mesh(geom, new THREE.MeshStandardMaterial({ color }));
           sGroup.add(mesh);

           this.modelGroup.add(sGroup);
           this.meshes.push(sGroup);
       }
    });

    // Windows & Doors Geometry (simplified copy from react version)
    // Windows
    if(this.config.windows) {
      this.config.windows.forEach(win => {
         // Resolve window configuration (width/height from percentage or explicit values)
         const resolvedWin = resolveWindowConfig(win, 1661, DIMENSIONS.WALL_HEIGHT);
         const width = resolvedWin.w;
         const height = resolvedWin.h;
         const glassThickness = 2; // cm
         const frameDepth = WALL_THICKNESS + 4;
         const frameThick = 5;

         const isRotated = win.rot === 90;
         const group = new THREE.Group();
         
         // Align with hole logic
         const y = resolvedWin.y;
         group.position.set(win.x, y + height/2, win.z);
         group.rotation.y = isRotated ? Math.PI / 2 : 0;
         
         const pane = new THREE.Mesh(
             new THREE.BoxGeometry(width, height, glassThickness), 
             new THREE.MeshPhysicalMaterial({ color: 0xa5f3fc, transparent: true, opacity: 0.3, roughness: 0.1, metalness: 0.1, side: THREE.DoubleSide })
         );
         pane.castShadow = false; 
         pane.receiveShadow = true;
         group.add(pane);

         // Frame
         const frameMat = new THREE.MeshStandardMaterial({color:0x333333});
         // Top
         const top = new THREE.Mesh(new THREE.BoxGeometry(width + frameThick*2, frameThick, frameDepth), frameMat);
         top.position.y = height/2 + frameThick/2;
         top.castShadow = true;
         top.receiveShadow = true;
         group.add(top);
         
         // Bottom
         const bot = top.clone();
         bot.position.y = -height/2 - frameThick/2;
         group.add(bot);

         // Sides (Jambs)
         const sideGeom = new THREE.BoxGeometry(frameThick, height, frameDepth);
         const left = new THREE.Mesh(sideGeom, frameMat);
         left.position.x = -width/2 - frameThick/2;
         left.castShadow = true;
         left.receiveShadow = true;
         group.add(left);

         const right = left.clone();
         right.position.x = width/2 + frameThick/2;
         group.add(right);
         
         this.modelGroup.add(group);
         this.meshes.push(group);
      });
    }

    // Doors
    if(this.config.doors) {
      this.config.doors.forEach(door => {
        const width = door.w || DIMENSIONS.DOOR_WIDTH;
        const height = door.h || DIMENSIONS.DOOR_HEIGHT;
        const depth = DIMENSIONS.DOOR_DEPTH;
        const frameThick = DIMENSIONS.DOOR_FRAME_THICKNESS;
        const frameDepth = WALL_THICKNESS + 2; 
        
        const isRotated = door.rot === 90;
        const offset = typeof door.offset === 'number' ? door.offset : 0;
        const swingOut = door.swing === 'out';
        
        // Check door state from entity
        let isOpen = false;
        if (door.entity_id && this.entities && this.entities[door.entity_id]) {
          const state = this.entities[door.entity_id].state;
          isOpen = (state === 'on' || state === 'open');
        }
        
        const grp = new THREE.Group();
        grp.position.set(door.x + (isRotated?0:offset), 0, door.z + (isRotated?offset:0));
        grp.rotation.y = isRotated ? Math.PI / 2 : 0;
        grp.userData = { type: 'door', entity_id: door.entity_id, swing: door.swing };

        // Frame
        const fm = new THREE.MeshStandardMaterial({color:0x5a3b1d});
        const top = new THREE.Mesh(new THREE.BoxGeometry(width+frameThick*2, frameThick, frameDepth), fm);
        top.position.set(0, height+frameThick/2, 0);
        top.castShadow = true;
        top.receiveShadow = true;
        grp.add(top);
        
        const p1 = new THREE.Mesh(new THREE.BoxGeometry(frameThick, height, frameDepth), fm);
        p1.position.set(-width/2-frameThick/2, height/2, 0);
        p1.castShadow = true;
        p1.receiveShadow = true;
        grp.add(p1);
        
        const p2 = p1.clone();
        p2.position.set(width/2+frameThick/2, height/2, 0);
        grp.add(p2);

        // Door leaf with pivot
        const pivot = new THREE.Group();
        pivot.position.set(-width/2, 0, 0);
        pivot.userData = { type: 'door-pivot' };
        
        const doorM = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), new THREE.MeshStandardMaterial({color: 0x8b5a2b}));
        doorM.position.set(width/2, height/2, 0);
        doorM.castShadow = true; 
        doorM.receiveShadow = true;
        pivot.add(doorM);
        
        // Set rotation based on state and swing direction
        // Swing in: negative rotation (inward), Swing out: positive rotation (outward)
        const openAngle = swingOut ? Math.PI / 2 : -Math.PI / 2;
        const closedAngle = swingOut ? Math.PI / 6 : -Math.PI / 6;
        pivot.rotation.y = isOpen ? openAngle : closedAngle;
        
        grp.add(pivot);

        this.modelGroup.add(grp);
        this.meshes.push(grp);
      });
    }

    this.updateLightsState();
    this.updateLayerVisuals();
  }

  updateLayerVisuals() {
      if(!this.config || !this.meshes.length) return;

      // 1. Handle Exterior Temp (Ground)
      if (this.layer === 'climate' && this.groundMesh) {
          // Find exterior sensor (configured or hardcoded search)
          // Simple search for now: entity_id contains 'exterior' or 'outdoor'
          let extSensor = this.config.entities.find(e => e.type === 'sensor' && (e.entity_id.includes('exterior') || e.entity_id.includes('outdoor')));
          // Or from helper state directly if we have a naming convention
          
          if (extSensor && this.entities[extSensor.entity_id]) {
               const val = this.entities[extSensor.entity_id].state;
               this.groundMesh.material.color.set(getTempColor(val));
          } else {
               // Default exterior temp color if missing logic?
               this.groundMesh.material.color.set('#555555'); 
          }
      } else if (this.groundMesh) {
          // Reset to theme
          this.groundMesh.material.color.set(this.getThemeColors().ground);
      }

      this.config.rooms.forEach(room => {
        const floorMesh = this.meshes.find(m => m.userData?.id === room.id && m.userData?.type === 'floor');
        if(!floorMesh) return;

        let baseColor = new THREE.Color(room.color);
        let tempState = null;

        if (this.layer === 'climate') {
            const tempSensor = this.config.entities.find(e => e.room === room.id && e.type === 'sensor' && (e.entity_id.includes('temp') || e.entity_id.includes('climate')));
            
            if (tempSensor && this.entities[tempSensor.entity_id]) {
                tempState = this.entities[tempSensor.entity_id].state;
                baseColor.set(getTempColor(tempState));
                
                // --- Gradient Logic ---
                // We use a canvas texture to create a "hot spot" in center fading to edge
                // Only create texture if not exists or temp changed significantly (optimization)
                // For simplicitly, recreate.
                
                // Get Exterior Temp for edge mixing
                let extTemp = 15; // default
                const extSensor = this.config.entities.find(e => e.type === 'sensor' && (e.entity_id.includes('exterior')));
                if (extSensor && this.entities[extSensor.entity_id]) {
                     extTemp = parseFloat(this.entities[extSensor.entity_id].state);
                }
                
                const roomTemp = parseFloat(tempState);
                if (!isNaN(roomTemp) && !isNaN(extTemp)) {
                     // Generate Gradient Texture
                     const cvs = document.createElement('canvas');
                     cvs.width = 128; cvs.height = 128;
                     const ctx = cvs.getContext('2d');
                     
                     // Center Color
                     const cCenter = getTempColor(roomTemp);
                     
                     // Edge Color: Mix room temp and ext temp
                     // Simple average for edge
                     const mixTemp = (roomTemp * 0.7) + (extTemp * 0.3); 
                     const cEdge = getTempColor(mixTemp);
                     
                     const grd = ctx.createRadialGradient(64, 64, 10, 64, 64, 80);
                     grd.addColorStop(0, cCenter);
                     grd.addColorStop(1, cEdge);
                     
                     ctx.fillStyle = grd;
                     ctx.fillRect(0,0,128,128);
                     
                     const tex = new THREE.CanvasTexture(cvs);
                     floorMesh.material.map = tex;
                     floorMesh.material.color.set(0xffffff); // White base for texture
                     floorMesh.material.needsUpdate = true;
                }

            } else {
                baseColor.set('#555'); 
                floorMesh.material.map = null;
            }
        }
        
        if (this.layer !== 'climate') {
             floorMesh.material.map = null; // Clear texture
             floorMesh.material.color.copy(baseColor);
        }

        // Apply Focus Dimming
        if (this.selectedRoomId && this.selectedRoomId !== room.id) {
             // Darken other rooms
             // If textured, darken color
             if (floorMesh.material.map) {
                  floorMesh.material.color.set(0x888888); // Dim the white base
             } else {
                  baseColor.lerp(new THREE.Color(0x000000), 0.5);
                  floorMesh.material.color.copy(baseColor);
             }
        } else if (!floorMesh.material.map) {
             // If not selected or focused and no map, normal color
             floorMesh.material.color.copy(baseColor);
        }
     });

     Object.values(this.lightsMap).forEach(l => {
         l.light.visible = (this.layer === 'lights');
         l.bulbMesh.visible = (this.layer === 'lights');
     });
  }

  updateLightsState() {
     if(!this.config || !this.entities) return;

     // Better loop: config entities -> state
     this.config.entities.forEach(confEnt => {
         if(confEnt.type === 'light' && this.lightsMap[confEnt.entity_id]) {
             const stateObj = this.entities[confEnt.entity_id];
             const bundle = this.lightsMap[confEnt.entity_id];
             
             // Check if entity is really ON
             const isOn = stateObj && stateObj.state === 'on';

             // --- Color Calc ---
             const color = new THREE.Color(0xffd27f); // Start with default warm white
             
             if (stateObj && stateObj.attributes) {
                // If RGB provided
                if (stateObj.attributes.rgb_color) {
                    const rgb = stateObj.attributes.rgb_color;
                    // RGB is typically 0-255 in HA
                    color.setRGB(rgb[0]/255, rgb[1]/255, rgb[2]/255);
                } 
                // Else could check color_temp, but we'll stick to default warm for now if no RGB
             }

             // --- Intensity Calc ---
             // Brightness is usually 0-255.
             const brightness = (stateObj && stateObj.attributes.brightness !== undefined) 
                                ? stateObj.attributes.brightness 
                                : 255; 
             
             // Base Intensity varies by type
             let maxLightInt = 150; 
             if (bundle.type === 'spot') maxLightInt = 600; // Spots are more focused/intense
             if (bundle.type === 'strip') maxLightInt = 100; // Strips often softer

             // Actual ThreeJS intensity
             const intensity = isOn ? (brightness / 255) * maxLightInt : 0;

             // Apply to Light Source
             bundle.light.color.copy(color);
             bundle.light.intensity = intensity;

             // --- Mesh Emissive Visual ---
             if (isOn) {
                 // Make the bulb mesh glow consistently
                 bundle.bulbMesh.material.color.copy(color);
                 bundle.bulbMesh.material.emissive.copy(color);
                 
                 // Emissive intensity needs to be reasonable so it looks like a light source
                 // 1.0 is minimal glow, 5-10 is bright.
                 bundle.bulbMesh.material.emissiveIntensity = (brightness / 255) * 8.0; 
             } else {
                 bundle.bulbMesh.material.color.set(0x222222); // Dark grey when off
                 bundle.bulbMesh.material.emissive.set(0x000000);
                 bundle.bulbMesh.material.emissiveIntensity = 0;
             }
         }
     });
  }

  updateDoorsState() {
     if(!this.config || !this.config.doors || !this.entities) return;

     // Find all door groups in meshes and update their pivot rotation
     this.config.doors.forEach(door => {
         if (!door.entity_id) return;
         
         const stateObj = this.entities[door.entity_id];
         if (!stateObj) return;
         
         const isOpen = (stateObj.state === 'on' || stateObj.state === 'open');
         const swingOut = door.swing === 'out';
         
         // Find the door group in meshes
         const doorGroup = this.meshes.find(m => 
             m.userData?.type === 'door' && m.userData?.entity_id === door.entity_id
         );
         
         if (doorGroup) {
             // Find the pivot group inside
             const pivot = doorGroup.children.find(child => child.userData?.type === 'door-pivot');
             if (pivot) {
                 // Update rotation based on state and swing direction
                 const openAngle = swingOut ? Math.PI / 2 : -Math.PI / 2;
                 const closedAngle = swingOut ? Math.PI / 6 : -Math.PI / 6;
                 pivot.rotation.y = isOpen ? openAngle : closedAngle;
             }
         }
     });
  }

  updateWallObstructions() {
      if(!this.config || !this.meshes.length) return;

      const walls = this.meshes.filter(m => m.userData && m.userData.type === 'wall');

      // 1. Reset all walls to opaque
      walls.forEach(w => {
          if(w.material.opacity < 1) {
              w.material.opacity = 1;
              w.material.transparent = false;
              w.material.needsUpdate = true;
          }
      });

      if(!this.selectedRoomId) return;

      const baseRoom = this.config.rooms.find(r => r.id === this.selectedRoomId);
      if(!baseRoom) return;
      
      const room = resolveRoomCenter(baseRoom);

      const rCenter = new THREE.Vector3(room.center.x, 0, room.center.z);
      const camPos = this.camera.position.clone();

      // Distance from camera to room center
      const distCenter = camPos.distanceTo(rCenter);

      // 2. Hide "Front" Walls
      // Strategy: Any wall belonging to this room that is CLOSER to the camera than the Room Center
      // is potentially blocking the view.
      
      walls.forEach(w => {
          // Check if this wall belongs to the selected room
          if (w.userData.id === this.selectedRoomId) {
              // Calculate wall center (approx)
              // Walls are placed at 'a', length rotated. 
              // Simplest: use object position? No, object pos is 'a'.
              // We need the midpoint of the wall.
              // We used ExtrudeGeometry, centered geometry? No.
              // But we can use bounding sphere.
              if (!w.geometry.boundingSphere) w.geometry.computeBoundingSphere();
              
              const wallCenter = w.geometry.boundingSphere.center.clone();
              wallCenter.applyMatrix4(w.matrixWorld);
              
              const distWall = camPos.distanceTo(wallCenter);

              // If wall is significantly closer (e.g. > 2 units margin)
              if (distWall < distCenter - 2) {
                  w.material.opacity = 0.15;
                  w.material.transparent = true;
                  w.material.needsUpdate = true;
              }
          }
      });
  }

  animate() {
    this.animationId = requestAnimationFrame(this.animate.bind(this));
    
    // Smooth Transition
    if(this.controls) {
        // Camera Zoom
        if(this.camera && Math.abs(this.camera.zoom - this.targetZoom) > 0.01) {
            this.camera.zoom += (this.targetZoom - this.camera.zoom) * 0.05;
            this.camera.updateProjectionMatrix();
        }

        // Camera LookAt
        if(this.targetLookAt) {
             const dist = this.controls.target.distanceTo(this.targetLookAt);
             if(dist > 0.1) {
                 const step = this.targetLookAt.clone().sub(this.controls.target).multiplyScalar(0.05);
                 this.controls.target.add(step);
             }
        }
        
        this.controls.update();
        
        // Constrain camera to elliptical orbit matching model dimensions
        this.constrainCameraToEllipse();
        
        // Update Obstructions if camera moved or room selected
        if(this.selectedRoomId) {
            this.updateWallObstructions();
        } else {
             // Ensure reset if we just deselected
             // Optimization: Use a flag "needsReset" instead of running every frame
             // For now running the reset logic inside updateWallObstructions handles it cheaply enough
             this.updateWallObstructions();
        }
    }

    if(this.renderer && this.scene && this.camera) {
        this.renderer.render(this.scene, this.camera);
    }
  }

  _handleResize() {
     if(!this.mount || !this.camera || !this.renderer) return;
     const w = this.mount.clientWidth;
     const h = this.mount.clientHeight;

     // Wait for non-zero dimensions
     if (w === 0 || h === 0) return;

     const asp = w/h;
     const frustumSize = 1000; // CM units - covers ~1700x1000 apartment
     this.camera.left = -frustumSize * asp / 2;
     this.camera.right = frustumSize * asp / 2;
     this.camera.top = frustumSize / 2;
     this.camera.bottom = -frustumSize / 2;
     this.camera.updateProjectionMatrix();
     this.renderer.setSize(w, h, false);
  }

  _handleClick(e) {
      if(!this.mount) return;
      const rect = this.mount.getBoundingClientRect();
      this.mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      this.raycaster.setFromCamera(this.mouse, this.camera);
      const intersects = this.raycaster.intersectObjects(this.meshes);
      
      let room = null;
      // Filter for floor meshes
      const floorHit = intersects.find(i => i.object.userData && i.object.userData.type === 'floor');
      
      if(floorHit) {
          const id = floorHit.object.userData.id;
          if(id) {
            room = this.config.rooms.find(r => r.id === id);
            
            // Toggle selection
            if (this.selectedRoomId === id) {
                this.selectedRoomId = null;
                this.targetZoom = 1;
                this.centerCamera(); // Re-center on house
            } else {
                this.selectedRoomId = id;
                this.targetZoom = 1.8; // Slight zoom
                const baseRoom = this.config.rooms.find(r => r.id === id);
                if (baseRoom) {
                    const room = resolveRoomCenter(baseRoom);
                    this.targetLookAt = new THREE.Vector3(room.center.x, 0, room.center.z);
                }
            }
          }
      } else {
          // Clicked outside/empty space -> deselect
          // But only if we have a selection
          if (this.selectedRoomId) {
            this.selectedRoomId = null;
            this.targetZoom = 1;
            this.centerCamera();
          }
      }

      this.updateLayerVisuals();
      
      this.dispatchEvent(new CustomEvent('room-select', { 
         detail: { room },
         bubbles: true, 
         composed: true 
      }));
  }

  render() {
    return html`<div id="mount"></div>`;
  }
}

customElements.define('floorplan-view-3d', FloorplanView3D);
