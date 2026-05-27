import { LitElement, html, css, unsafeCSS } from 'lit';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { DIMENSIONS, COLORS, COMPASS } from '../constants';
import { getItemEntities, resolveRoomCenter } from '../utils/configResolver';
import { passesDeviceFilter, isHeatmapRelevant } from '../utils/filterUtils';
import { getHeatmapColor } from '../utils/luts';
import { findExteriorSensorValue, calculateHeatmapGradientColors, isDoorOpen } from '../utils/floorplanLogic';
import { buildFloorplan } from '../scene/SceneBuilder';
import { t } from '../i18n/index.js';
import { getThemeColors, updateThemeColors, updateSunPosition, updateLightsState } from '../scene/LightingManager';
import { updateWallObstructions } from '../scene/WallManager';
import { centerCamera, constrainCameraToEllipse, updateCameraTransition } from '../scene/CameraManager';

export class FloorplanView3D extends LitElement {
    static properties = {
        hass: { type: Object },
        config: { type: Object },
        entities: { type: Object },
        viewSubMode: { type: String },
        deviceFilters: { type: Object },
        heatmapSensorType: { type: String },
        selectedRoomId: { type: String },
        theme: { type: String },
        allFloors: { type: Array },
        showAllFloors: { type: Boolean },
        activeFloorIndex: { type: Number }
    };

    shouldUpdate(changedProperties) {
        // Skip template re-render if only entities changed (scene updates handled separately)
        if (changedProperties.size === 1 && changedProperties.has('entities')) {
            return false;
        }
        return true;
    }

    static styles = css`
    :host {
      display: block;
      width: 100%;
      height: 100%;
      position: relative;
    }
    .view-3d-wrapper {
      position: relative;
      width: 100%;
      height: 100%;
    }
    #mount {
      width: 100%;
      height: 100%;
      cursor: move;
    }
    .compass {
      position: absolute;
      bottom: ${unsafeCSS(COMPASS.BOTTOM + 'px')};
      left: ${unsafeCSS(COMPASS.LEFT + 'px')};
      width: ${unsafeCSS(COMPASS.SIZE + 'px')};
      height: ${unsafeCSS(COMPASS.SIZE + 'px')};
      border-radius: 50%;
      background: radial-gradient(ellipse 80% 80% at 30% 25%, rgba(255,255,255,0.25), transparent 50%),
                  radial-gradient(ellipse 60% 60% at 70% 70%, rgba(0,0,0,0.4), transparent 50%),
                  linear-gradient(145deg, ${unsafeCSS(COMPASS.BG_GRADIENT[0])} 0%, ${unsafeCSS(COMPASS.BG_GRADIENT[1])} 50%, ${unsafeCSS(COMPASS.BG_GRADIENT[2])} 100%);
      backdrop-filter: blur(6px);
      border: 1px solid rgba(255, 255, 255, 0.15);
      box-shadow: inset 0 2px 4px rgba(255,255,255,0.08),
                  inset 0 -2px 6px rgba(0,0,0,0.5),
                  0 4px 12px rgba(0,0,0,0.6),
                  0 1px 0 rgba(255,255,255,0.05);
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      transition: transform 0.15s, box-shadow 0.2s;
      z-index: 10;
    }
    .compass:hover {
      transform: scale(1.03);
      box-shadow: inset 0 2px 4px rgba(255,255,255,0.1),
                  inset 0 -2px 6px rgba(0,0,0,0.4),
                  0 6px 16px rgba(0,0,0,0.7),
                  0 1px 0 rgba(255,255,255,0.08);
    }
    .compass svg {
      width: ${unsafeCSS(COMPASS.SVG_SIZE + 'px')};
      height: ${unsafeCSS(COMPASS.SVG_SIZE + 'px')};
      pointer-events: none;
    }
    .compass .rose {
      transform-origin: center;
    }
    .compass .cardinal {
      font-size: 9px;
      font-weight: bold;
      fill: rgba(255, 255, 255, 0.9);
      text-anchor: middle;
      dominant-baseline: central;
      cursor: pointer;
    }
    .compass .cardinal:hover {
      fill: ${unsafeCSS(COMPASS.CARDINAL_HOVER)};
    }
    .compass .cardinal-n {
      fill: ${unsafeCSS(COMPASS.N_NEEDLE_FILL)};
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
        this.allFloors = [];
        this.showAllFloors = false;
        this.activeFloorIndex = 0;
        this.targetZoom = 1;
        this.targetLookAt = null;
        this.targetCameraPosition = null;
        this._zoomTransitioning = false;

        this._heatmapTextureCache = new Map(); // key: `${roomId}:${roomVal}:${extVal}:${sensorType}`
        this._lastShowLights = undefined;

        this._boundAnimate = this.animate.bind(this);
        this._handleResize = this._handleResize.bind(this);
        this._handleClick = this._handleClick.bind(this);
        this._handlePointerDown = this._handlePointerDown.bind(this);
        this._handlePointerMove = this._handlePointerMove.bind(this);
        this._handlePointerUp = this._handlePointerUp.bind(this);
        this._handleSystemThemeChange = this._handleSystemThemeChange.bind(this);
        this._pointerDownPos = null;
        this._didOrbit = false;
        this._cameraDirty = true; // Flag for wall obstruction updates (skip if camera hasn't moved)
        this._lastCamX = 0;
        this._lastCamY = 0;
        this._lastCamZ = 0;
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
        setTimeout(() => this._handleResize(), DIMENSIONS.MODEL_3D.INIT_RESIZE_DELAY_MS);
    }

    disconnectedCallback() {
        super.disconnectedCallback();
        this._systemThemeQuery?.removeEventListener('change', this._handleSystemThemeChange);
        window.removeEventListener('resize', this._handleResize);
        this.resizeObserver?.disconnect();
        this.mount?.removeEventListener('click', this._handleClick);
        this.mount?.removeEventListener('pointerdown', this._handlePointerDown);
        window.removeEventListener('pointermove', this._handlePointerMove);
        window.removeEventListener('pointerup', this._handlePointerUp);
        if (this.renderer) {
            this.renderer.dispose();
            this.renderer.forceContextLoss();
        }
        cancelAnimationFrame(this.animationId);
    }

    updated(changedProperties) {
        if (changedProperties.has('selectedRoomId')) {
            this._cameraDirty = true; // Force wall obstruction recalc on selection change
        }
        if (changedProperties.has('selectedRoomId') && this.config?.rooms && this.camera && this._modelCenterX != null && this._modelCenterZ != null) {
            if (this.selectedRoomId) {
                const baseRoom = this._roomMap?.get(this.selectedRoomId);
                if (baseRoom) {
                    if (baseRoom.center) {
                        const wx = baseRoom.center.x - this._modelCenterX;
                        const wz = baseRoom.center.z - this._modelCenterZ;
                        this.targetLookAt = new THREE.Vector3(wx, 0, wz);
                        this.targetCameraPosition = new THREE.Vector3(wx, this.camera.position.y, wz);
                        this.targetZoom = DIMENSIONS.ENTITIES_3D.ZOOM_SELECT_ROOM;
                        this._zoomTransitioning = true;
                    }
                }
            } else {
                this.targetLookAt = new THREE.Vector3(0, 0, 0);
                this.targetCameraPosition = new THREE.Vector3(0, this.camera.position.y, 0);
                this.targetZoom = 1;
                this._zoomTransitioning = true;
            }
        }
        if (changedProperties.has('viewSubMode') || changedProperties.has('deviceFilters') || changedProperties.has('heatmapSensorType') || changedProperties.has('entities') || changedProperties.has('selectedRoomId')) {
            this.updateLayerVisuals();
        }
        if (changedProperties.has('entities') || changedProperties.has('hass')) {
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
        if (changedProperties.has('config') || changedProperties.has('showAllFloors')
            || changedProperties.has('allFloors') || changedProperties.has('activeFloorIndex')) {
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
        return getThemeColors(this.theme);
    }

    updateThemeColors() {
        updateThemeColors(this);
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

        // Try to create WebGL renderer, fallback to 2D if fails
        try {
            this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
            this.renderer.setPixelRatio(window.devicePixelRatio || 1);
            this.renderer.shadowMap.enabled = true;
            this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        } catch (e) {
            console.warn('WebGL initialization failed, falling back to 2D view:', e);
            this._webGLError = true;
            this.dispatchEvent(new CustomEvent('webgl-error', { detail: e, bubbles: true, composed: true }));
            return;
        }

        this.mount.innerHTML = '';
        this.renderer.domElement.style.width = '100%';
        this.renderer.domElement.style.height = '100%';
        this.renderer.domElement.style.display = 'block';
        this.mount.appendChild(this.renderer.domElement);
        this.mount.addEventListener('click', this._handleClick);
        this.mount.addEventListener('pointerdown', this._handlePointerDown);
        window.addEventListener('pointermove', this._handlePointerMove);
        window.addEventListener('pointerup', this._handlePointerUp);

        this.controls = new OrbitControls(this.camera, this.renderer.domElement);
        this.controls.enableDamping = true;
        this.controls.minDistance = DIMENSIONS.CAMERA_3D.MIN_DISTANCE;
        this.controls.maxDistance = DIMENSIONS.CAMERA_3D.MAX_DISTANCE;

        // Auto-center camera if config is available
        if (this.config && this.config.rooms) {
            this.centerCamera();
        } else {
            const t = DIMENSIONS.CAMERA_3D.TARGET_DEFAULT;
            this.controls.target.set(t.x, t.y, t.z);
        }
        this.controls.update();

        const L = DIMENSIONS.LIGHTS_3D;
        this.ambientLight = new THREE.AmbientLight(L.AMBIENT_COLOR, L.AMBIENT_INTENSITY);
        this.hemiLight = new THREE.HemisphereLight(L.HEMI_SKY, L.HEMI_GROUND, L.HEMI_INTENSITY);

        this.sunLight = new THREE.DirectionalLight(L.AMBIENT_COLOR, L.SUN_INTENSITY);
        this.sunLight.position.set(L.SUN_POSITION.x, L.SUN_POSITION.y, L.SUN_POSITION.z);
        this.sunLight.castShadow = true;
        this.sunLight.shadow.mapSize.width = L.SHADOW_MAP_SIZE;
        this.sunLight.shadow.mapSize.height = L.SHADOW_MAP_SIZE;
        this.sunLight.shadow.bias = L.SHADOW_BIAS;
        this.sunLight.shadow.normalBias = L.SHADOW_NORMAL_BIAS;
        const d = DIMENSIONS.MODEL_3D.SHADOW_CAMERA_SIZE;
        this.sunLight.shadow.camera.left = -d;
        this.sunLight.shadow.camera.right = d;
        this.sunLight.shadow.camera.top = d;
        this.sunLight.shadow.camera.bottom = -d;
        this.sunLight.shadow.camera.near = DIMENSIONS.MODEL_3D.SHADOW_NEAR;
        this.sunLight.shadow.camera.far = DIMENSIONS.MODEL_3D.SHADOW_FAR;
        this.scene.add(this.ambientLight, this.hemiLight, this.sunLight);

        // Initial Sun Update
        this.updateSunPosition();

        const groundGeom = new THREE.PlaneGeometry(DIMENSIONS.MODEL_3D.GROUND_PLANE_SIZE, DIMENSIONS.MODEL_3D.GROUND_PLANE_SIZE);
        groundGeom.rotateX(-Math.PI / 2);
        const groundMat = new THREE.MeshStandardMaterial({ color: colors.ground, roughness: 0.8, metalness: 0.2 });
        this.groundMesh = new THREE.Mesh(groundGeom, groundMat);
        this.groundMesh.position.y = -0.1;
        this.groundMesh.receiveShadow = true;
        this.scene.add(this.groundMesh);

        // Initialize entity and room maps before building
        this._roomMap = new Map((this.config?.rooms || []).map(r => [r.id, r]));
        this._entityByRoom = new Map();
        for (const e of (this.config?.entities || [])) {
            if (!this._entityByRoom.has(e.room)) this._entityByRoom.set(e.room, []);
            this._entityByRoom.get(e.room).push(e);
        }
        this._entityById = new Map((this.config?.entities || []).map(e => [e.entity_id, e]));

        this.buildFloorplan();
        this.animate();
    }

    rebuildScene() {
        if (!this.scene) return;

        // Dispose geometry AND materials to prevent memory leaks
        this.meshes.forEach(m => {
            if (m.geometry) m.geometry.dispose();
            if (m.material) {
                if (Array.isArray(m.material)) {
                    m.material.forEach(mat => {
                        if (mat.map) mat.map.dispose();
                        if (mat.alphaMap) mat.alphaMap.dispose();
                        mat.dispose();
                    });
                } else {
                    if (m.material.map) m.material.map.dispose();
                    if (m.material.alphaMap) m.material.alphaMap.dispose();
                    m.material.dispose();
                }
            }
            if (this.modelGroup) this.modelGroup.remove(m);
        });

        // Dispose CanvasTextures from camera FOV cones
        this.scene.traverse(obj => {
            if (obj.material && obj.material.alphaMap instanceof THREE.CanvasTexture) {
                obj.material.alphaMap.dispose();
            }
        });

        // Dispose light objects from lightsMap
        Object.values(this.lightsMap).forEach(bundle => {
            if (bundle.light) {
                if (bundle.light.shadow?.map) bundle.light.shadow.map.dispose();
                bundle.light.dispose?.();
            }
        });

        this.meshes = [];
        this.lightsMap = {};

        this._roomMap = new Map((this.config?.rooms || []).map(r => [r.id, r]));
        this._entityByRoom = new Map();
        for (const e of (this.config?.entities || [])) {
            if (!this._entityByRoom.has(e.room)) this._entityByRoom.set(e.room, []);
            this._entityByRoom.get(e.room).push(e);
        }
        this._entityById = new Map((this.config?.entities || []).map(e => [e.entity_id, e]));

        // Clear all children from modelGroup and dispose their resources
        this.modelGroup.traverse(obj => {
            if (obj !== this.modelGroup) { // Don't dispose the group itself
                if (obj.geometry) obj.geometry.dispose();
                if (obj.material) {
                    if (Array.isArray(obj.material)) {
                        obj.material.forEach(mat => {
                            if (mat.map) mat.map.dispose();
                            if (mat.alphaMap) mat.alphaMap.dispose();
                            mat.dispose();
                        });
                    } else {
                        if (obj.material.map) obj.material.map.dispose();
                        if (obj.material.alphaMap) obj.material.alphaMap.dispose();
                        obj.material.dispose();
                    }
                }
            }
        });
        while (this.modelGroup.children.length > 0) {
            this.modelGroup.remove(this.modelGroup.children[0]);
        }

        this.buildFloorplan();
        this.centerCamera();
    }

    centerCamera() {
        centerCamera(this);
    }

    constrainCameraToEllipse() {
        constrainCameraToEllipse(this);
    }

    updateSunPosition() {
        updateSunPosition(this);
    }

    buildFloorplan() {
        buildFloorplan(this);
    }

    updateLayerVisuals() {
        if (!this.config || !this.meshes.length) return;

        const isHeatmap = this.viewSubMode === 'heatmap';
        const showLights = !isHeatmap && (this.deviceFilters?.light !== false);

        // Cache exterior sensor value (used in heatmap gradient calculations)
        const { value: cachedExtVal } = findExteriorSensorValue(this.config.entities, this.entities);

        if (isHeatmap && this.groundMesh) {
            if (!isNaN(cachedExtVal)) {
                this.groundMesh.material.color.set(getHeatmapColor(this.heatmapSensorType || 'temperature', cachedExtVal, undefined, undefined));
            } else {
                this.groundMesh.material.color.set(COLORS.CLIMATE_MISSING);
            }
        } else if (this.groundMesh) {
            this.groundMesh.material.color.set(this.getThemeColors().ground);
        }

        this.config.rooms.forEach(room => {
            const floorMesh = this.meshes.find(m => m.userData?.id === room.id && m.userData?.type === 'floor');
            if (!floorMesh) return;

            let baseColor = new THREE.Color(room.color);
            let tempState = null;

            if (isHeatmap) {
                const sensor = this._entityByRoom.get(room.id)?.find(e => isHeatmapRelevant(e, this.heatmapSensorType || 'temperature', this.entities));

                if (sensor && this.entities?.[sensor.entity_id]) {
                    tempState = this.entities[sensor.entity_id].state;
                    baseColor.set(getHeatmapColor(this.heatmapSensorType || 'temperature', tempState, undefined, undefined));

                    // --- Gradient Logic ---
                    // We use a canvas texture to create a "hot spot" in center fading to edge
                    // Only create texture if not exists or temp changed significantly (optimization)
                    // For simplicitly, recreate.

                    const extVal = !isNaN(cachedExtVal) ? cachedExtVal : DIMENSIONS.ENTITIES_3D.EXTERIOR_TEMP_DEFAULT;

                    const roomVal = parseFloat(tempState);
                    if (!isNaN(roomVal) && !isNaN(extVal)) {
                        const sensorType = this.heatmapSensorType || 'temperature';
                        const cacheKey = `${room.id}:${roomVal.toFixed(1)}:${extVal.toFixed(1)}:${sensorType}`;

                        if (floorMesh.userData._heatmapKey !== cacheKey) {
                            const cvs = document.createElement('canvas');
                            const gs = DIMENSIONS.ENTITIES_3D.CLIMATE_GRADIENT_SIZE;
                            cvs.width = gs;
                            cvs.height = gs;
                            const ctx = cvs.getContext('2d');

                            const { centerColor: cCenter, edgeColor: cEdge } = calculateHeatmapGradientColors(roomVal, extVal, sensorType);

                            const g = DIMENSIONS.ENTITIES_3D.CLIMATE_GRADIENT_RADII;
                            const grd = ctx.createRadialGradient(gs / 2, gs / 2, g.inner, gs / 2, gs / 2, g.outer);
                            grd.addColorStop(0, cCenter);
                            grd.addColorStop(1, cEdge);

                            ctx.fillStyle = grd;
                            ctx.fillRect(0, 0, gs, gs);

                            // Dispose previous texture to prevent GPU memory leak
                            if (floorMesh.material.map) {
                                floorMesh.material.map.dispose();
                            }
                            const tex = new THREE.CanvasTexture(cvs);
                            floorMesh.material.map = tex;
                            floorMesh.material.color.set(COLORS.WALL);
                            floorMesh.material.needsUpdate = true;
                            floorMesh.userData._heatmapKey = cacheKey;
                        }
                    }

                } else {
                    const hasOpenWalls = room.open_walls && room.open_walls.length > 0;
                    if (hasOpenWalls) {
                        const extValDefault = !isNaN(cachedExtVal) ? cachedExtVal : DIMENSIONS.ENTITIES_3D.EXTERIOR_TEMP_DEFAULT;
                        baseColor.set(getHeatmapColor(this.heatmapSensorType || 'temperature', extValDefault, undefined, undefined));
                    } else {
                        baseColor.set(COLORS.CLIMATE_MISSING);
                    }
                    floorMesh.material.map = null;
                }
            }

            if (!isHeatmap) {
                if (floorMesh.material.map) {
                    floorMesh.material.map.dispose();
                    floorMesh.material.map = null;
                    floorMesh.userData._heatmapKey = null;
                    floorMesh.material.needsUpdate = true;
                }
                floorMesh.material.color.copy(baseColor);
            }

            // Apply Focus Dimming
            if (this.selectedRoomId && this.selectedRoomId !== room.id) {
                // Darken other rooms
                // If textured, darken color
                if (floorMesh.material.map) {
                    floorMesh.material.color.set(COLORS.FOCUS_DIM_BASE);
                } else {
                    baseColor.lerp(new THREE.Color(COLORS.BLACK), DIMENSIONS.ENTITIES_3D.FOCUS_DIM_FACTOR);
                    floorMesh.material.color.copy(baseColor);
                }
            } else if (!floorMesh.material.map) {
                // If not selected or focused and no map, normal color
                floorMesh.material.color.copy(baseColor);
            }
        });

        if (showLights !== this._lastShowLights) {
            Object.values(this.lightsMap).forEach(l => {
                l.light.visible = showLights;
                l.bulbMesh.visible = showLights;
                if (l.mesh) l.mesh.visible = showLights;
            });
            this._lastShowLights = showLights;
        }

        this.updateEntityMeshesVisibility();
    }

    updateEntityMeshesVisibility() {
        if (!this.config || !this.modelGroup) return;
        const isHeatmap = this.viewSubMode === 'heatmap';
        if (isHeatmap) return;
        this.meshes.forEach(m => {
            const eid = m.userData?.entityId;
            if (!eid) return;
            const ent = this._entityById?.get(eid);
            if (!ent) return;
            m.visible = passesDeviceFilter(ent, this.deviceFilters);
            if (m.userData?.type === 'climate' && this.entities?.[eid]) {
                const state = this.entities[eid].state;
                const climateColors = {
                    heat: 0xff6b35, cool: 0x03a9f4, heat_cool: 0xab47bc,
                    auto: 0x66bb6a, fan_only: 0x26a69a, dry: 0xffb300,
                    idle: 0x9e9e9e, off: 0x607d8b
                };
                const dial = m.children.find(c => c.userData?.type === 'climate-dial');
                if (dial?.material) {
                    dial.material.color.setHex(climateColors[state] ?? 0x607d8b);
                }
            }
        });
    }

    updateLightsState() {
        updateLightsState(this);
    }

    updateDoorsState() {
        if (!this.config || !this.config.doors || !this.entities) return;

        this.config.doors.forEach((door, doorIndex) => {
            const entities = getItemEntities(door);
            if (!entities.length) return;

            const isOpen = isDoorOpen(door, this.entities);
            const swingOut = door.swing === 'out';

            // Find the door group by index (doors built in same order)
            const doorGroup = this.meshes.find(m =>
                m.userData?.type === 'door' && m.userData?.doorIndex === doorIndex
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
        updateWallObstructions(this);
    }

    animate() {
        this.animationId = requestAnimationFrame(this._boundAnimate);

        // Update compass rotation to match camera azimuth
        const rose = this.renderRoot?.querySelector('#compass-rose');
        if (rose && this.camera && this.controls) {
            const target = this.controls.target;
            const camPos = this.camera.position;
            const azimuth = Math.atan2(camPos.x - target.x, camPos.z - target.z);
            const northOffset = (this.config?.north_offset || 0) * Math.PI / 180;
            const rotationDeg = azimuth * 180 / Math.PI + northOffset * 180 / Math.PI;
            rose.style.transform = `rotate(${rotationDeg}deg)`;
        }

        // Smooth Transition
        if (this.controls) {
            updateCameraTransition(this);
            this.constrainCameraToEllipse();

            // Only update wall obstructions when camera actually moves (saves material iterations at 60fps)
            if (this.camera) {
                const cx = this.camera.position.x;
                const cy = this.camera.position.y;
                const cz = this.camera.position.z;
                if (this._cameraDirty || Math.abs(cx - this._lastCamX) > 1.0 || Math.abs(cy - this._lastCamY) > 1.0 || Math.abs(cz - this._lastCamZ) > 1.0) {
                    this.updateWallObstructions();
                    this._lastCamX = cx;
                    this._lastCamY = cy;
                    this._lastCamZ = cz;
                    this._cameraDirty = false;
                }
            }
        }

        if (this.renderer && this.scene && this.camera) {
            this.renderer.render(this.scene, this.camera);
        }
    }

    _handleResize() {
        if (!this.mount || !this.camera || !this.renderer) return;
        const w = this.mount.clientWidth;
        const h = this.mount.clientHeight;

        // Wait for non-zero dimensions
        if (w === 0 || h === 0) return;

        const asp = w / h;
        const frustumSize = DIMENSIONS.CAMERA_3D.VIEW_SIZE;
        this.camera.left = -frustumSize * asp / 2;
        this.camera.right = frustumSize * asp / 2;
        this.camera.top = frustumSize / 2;
        this.camera.bottom = -frustumSize / 2;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(w, h, false);
    }

    _handlePointerDown(e) {
        if (e.button !== 0) return;
        this._pointerDownPos = { x: e.clientX, y: e.clientY };
        this._didOrbit = false;
    }

    _handlePointerMove(e) {
        if (this._pointerDownPos === null) return;
        const dx = e.clientX - this._pointerDownPos.x;
        const dy = e.clientY - this._pointerDownPos.y;
        if (Math.abs(dx) > DIMENSIONS.PAN_DRAG_THRESHOLD || Math.abs(dy) > DIMENSIONS.PAN_DRAG_THRESHOLD) {
            this._didOrbit = true;
            if (this.selectedRoomId) {
                this.selectedRoomId = null;
                this.targetZoom = 1;
                this._zoomTransitioning = true;
                this.centerCamera();
                this.targetLookAt = new THREE.Vector3(0, 0, 0);
                this.targetCameraPosition = null;
                this.updateLayerVisuals();
                this.dispatchEvent(new CustomEvent('room-select', { detail: { room: null }, bubbles: true, composed: true }));
            }
        }
    }

    _handlePointerUp() {
        this._pointerDownPos = null;
    }

    _handleCompassClick(e) {
        const compass = e.currentTarget;
        if (!compass || !this.camera || !this.controls) return;
        const rect = compass.getBoundingClientRect();
        const cx = rect.width / 2;
        const cy = rect.height / 2;
        const ox = e.clientX - rect.left - cx;
        const oy = e.clientY - rect.top - cy;
        const angle = Math.atan2(ox, -oy) * 180 / Math.PI;
        const deg = ((angle + 360) % 360);
        const dir = deg < 45 || deg >= 315 ? 'n' : deg < 135 ? 'e' : deg < 225 ? 's' : 'w';
        const target = this.controls.target;
        const camPos = this.camera.position;
        const dx = camPos.x - target.x;
        const dz = camPos.z - target.z;
        const radius = Math.sqrt(dx * dx + dz * dz) || DIMENSIONS.CAMERA_3D.COMPASS_FALLBACK_RADIUS;
        const height = camPos.y - target.y;
        const northOffsetRad = (this.config?.north_offset || 0) * Math.PI / 180;
        const dirAngles = { n: Math.PI - northOffsetRad, s: -northOffsetRad, e: Math.PI / 2 - northOffsetRad, w: -Math.PI / 2 - northOffsetRad };
        const azimuth = dirAngles[dir] ?? 0;
        const newX = target.x + radius * Math.sin(azimuth);
        const newZ = target.z + radius * Math.cos(azimuth);
        this.camera.position.set(newX, target.y + height, newZ);
    }

    _handleClick(e) {
        if (!this.mount) return;

        // Ignore selection logic if user was orbiting/dragging
        if (this._didOrbit) {
            this.updateLayerVisuals();
            return;
        }

        const rect = this.mount.getBoundingClientRect();
        this.mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        this.mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        this.raycaster.setFromCamera(this.mouse, this.camera);
        const intersects = this.raycaster.intersectObjects(this.meshes);

        let room = null;
        const floorHit = intersects.find(i => i.object.userData && i.object.userData.type === 'floor');

        if (floorHit) {
            const id = floorHit.object.userData.id;
            if (id) {
                room = this.config.rooms.find(r => r.id === id);

                if (this.selectedRoomId === id) {
                    this.selectedRoomId = null;
                    this.targetZoom = 1;
                    this._zoomTransitioning = true;
                    this.centerCamera();
                    this.targetLookAt = new THREE.Vector3(0, 0, 0);
                    this.targetCameraPosition = null;
                } else {
                    this.selectedRoomId = id;
                    this.targetZoom = DIMENSIONS.ENTITIES_3D.ZOOM_SELECT_ROOM;
                    this._zoomTransitioning = true;
                    const baseRoom = this.config.rooms.find(r => r.id === id);
                    if (baseRoom) {
                        const resolvedRoom = resolveRoomCenter(baseRoom);
                        if (resolvedRoom.center && this._modelCenterX != null && this._modelCenterZ != null) {
                            const wx = resolvedRoom.center.x - this._modelCenterX;
                            const wz = resolvedRoom.center.z - this._modelCenterZ;
                            this.targetLookAt = new THREE.Vector3(wx, 0, wz);
                            this.targetCameraPosition = new THREE.Vector3(wx, this.camera.position.y, wz);
                        } else {
                            this.targetLookAt = new THREE.Vector3(0, 0, 0);
                            this.targetCameraPosition = null;
                        }
                    }
                }
            }
        } else {
            if (this.selectedRoomId) {
                this.selectedRoomId = null;
                this.targetZoom = 1;
                this._zoomTransitioning = true;
                this.centerCamera();
                this.targetLookAt = new THREE.Vector3(0, 0, 0);
                this.targetCameraPosition = null;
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
        if (this._webGLError) {
            return html`
              <div style="display: flex; align-items: center; justify-content: center; height: 100%; color: #666; font-size: 16px;">
                ${t('card.error.webglNotSupported')}
              </div>
            `;
        }
        return html`
      <div class="view-3d-wrapper">
        <div id="mount"></div>
        <div class="compass" id="compass" @click="${this._handleCompassClick}">
          <svg viewBox="0 0 40 40">
            <defs>
              <linearGradient id="compass-bezel" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stop-color="rgba(80,80,80,0.9)"/>
                <stop offset="50%" stop-color="rgba(40,40,40,0.95)"/>
                <stop offset="100%" stop-color="rgba(25,25,25,0.9)"/>
              </linearGradient>
              <filter id="compass-shadow" x="-20%" y="-20%" width="140%" height="140%">
                <feDropShadow dx="0" dy="1" stdDeviation="0.5" flood-opacity="0.4"/>
              </filter>
            </defs>
            <circle cx="20" cy="20" r="19" fill="url(#compass-bezel)" opacity="0.8"/>
            <circle cx="20" cy="20" r="17" fill="${COMPASS.INNER_FILL}" stroke="rgba(0,0,0,0.5)" stroke-width="0.5"/>
            <circle cx="20" cy="20" r="16" fill="none" stroke="rgba(255,255,255,0.15)" stroke-width="0.5"/>
            <g class="rose" id="compass-rose">
              <line x1="20" y1="4" x2="20" y2="12" stroke="rgba(255,255,255,0.5)" stroke-width="1.5"/>
              <line x1="20" y1="28" x2="20" y2="36" stroke="rgba(255,255,255,0.5)" stroke-width="1"/>
              <line x1="4" y1="20" x2="12" y2="20" stroke="rgba(255,255,255,0.5)" stroke-width="1"/>
              <line x1="28" y1="20" x2="36" y2="20" stroke="rgba(255,255,255,0.5)" stroke-width="1"/>
              <polygon points="20,6 17,14 20,12 23,14" fill="${COMPASS.N_NEEDLE_FILL}"/>
              <text class="cardinal cardinal-n" data-direction="n" x="20" y="6">N</text>
              <text class="cardinal" data-direction="s" x="20" y="34">S</text>
              <text class="cardinal" data-direction="w" x="4" y="20">W</text>
              <text class="cardinal" data-direction="e" x="36" y="20">E</text>
            </g>
          </svg>
        </div>
      </div>
    `;
    }
}

customElements.define('floorplan-view-3d', FloorplanView3D);
