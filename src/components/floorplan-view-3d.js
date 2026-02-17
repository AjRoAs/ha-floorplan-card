import { LitElement, html, css, unsafeCSS } from 'lit';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { getProjectedDist } from '../utils/helpers';
import { DIMENSIONS, COLORS, THEME, COMPASS } from '../constants';
import { resolveEntityPosition, resolveWindowConfig, getItemEntities } from '../utils/configResolver';
import { passesDeviceFilter, isHeatmapRelevant } from '../utils/filterUtils';
import { getHeatmapColor } from '../utils/luts';
import { getCameraDirection } from '../utils/cameraDirection';

export class FloorplanView3D extends LitElement {
    static properties = {
        hass: { type: Object },
        config: { type: Object },
        entities: { type: Object },
        viewSubMode: { type: String },
        deviceFilters: { type: Object },
        heatmapSensorType: { type: String },
        selectedRoomId: { type: String },
        theme: { type: String }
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
        this.targetZoom = 1;
        this.targetLookAt = null;
        this.targetCameraPosition = null;
        this._zoomTransitioning = false;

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
        const t = isDark ? THEME.DARK : THEME.LIGHT;
        return {
            background: t.BACKGROUND,
            ground: t.GROUND,
            wall: t.WALL,
            lines: t.LINES
        };
    }

    updateThemeColors() {
        if (!this.scene) return;
        const c = this.getThemeColors();
        this.scene.background.set(c.background);

        const isHeatmap = this.viewSubMode === 'heatmap';
        if (!isHeatmap && this.groundMesh) {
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
        if (!this.config || !this.config.rooms || this.config.rooms.length === 0) return;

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
        // Store for converting room coords (model space) to world space
        this._modelCenterX = centerX;
        this._modelCenterZ = centerZ;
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
            radiusX: (width / 2) + DIMENSIONS.MODEL_3D.ELLIPSE_PADDING,
            radiusZ: (depth / 2) + DIMENSIONS.MODEL_3D.ELLIPSE_PADDING
        };

        this.targetLookAt = new THREE.Vector3(0, 0, 0);

        // Initial jump if start up
        if (this.controls && !this.sceneReady) {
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
        const baseDistance = DIMENSIONS.CAMERA_3D.ORBIT_BASE_DISTANCE;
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
        if (!this.scene || !this.sunLight || !this.ambientLight) return;

        const L = DIMENSIONS.LIGHTS_3D;
        let elevation = L.SUN_DEFAULT_ELEVATION;
        let azimuth = L.SUN_DEFAULT_AZIMUTH;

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

        if (elevation > L.ELEVATION_DAY_THRESHOLD) {
            // DAY
            sunColor.setHSL(0.1, 0.05, 1); // White/Warm
            sunInt = 0.8;
            ambColor.setHSL(0.6, 0.1, 0.8); // Blueish tint
            ambInt = 0.3;
            hemiSky.setHSL(0.6, 0.2, 0.9);
        } else if (elevation > L.ELEVATION_SUNSET_THRESHOLD) {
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
        const dist = L.SUN_DISTANCE;

        const x = dist * Math.cos(THREE.MathUtils.degToRad(elevation)) * Math.sin(radAz);
        const z = dist * Math.cos(THREE.MathUtils.degToRad(elevation)) * -Math.cos(radAz);
        const y = dist * Math.sin(THREE.MathUtils.degToRad(elevation));

        const t = this.controls?.target || DIMENSIONS.CAMERA_3D.TARGET_DEFAULT;
        const cx = t.x;
        const cz = t.z;

        if (y > 0) {
            this.sunLight.position.set(cx + x, y, cz + z);
            this.sunLight.visible = true;
        } else {
            // Sun below horizon
            this.sunLight.visible = (elevation > L.ELEVATION_NIGHT_VISIBLE);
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
            room.points.forEach((p, i) => i === 0 ? shape.moveTo(p[0], p[1]) : shape.lineTo(p[0], p[1]));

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
                // Check if this wall should be drawn (open_walls excludes segments for terraces/balconies)
                if (!room.walls.includes(i)) {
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
                wallShape.moveTo(0, 0);
                wallShape.lineTo(length, 0);
                wallShape.lineTo(length, WALL_HEIGHT);
                wallShape.lineTo(0, WALL_HEIGHT);
                wallShape.lineTo(0, 0);

                if (this.config.windows) {
                    this.config.windows.forEach(win => {
                        const d = getProjectedDist(win.x, win.z, a[0], a[1], b[0], b[1]);
                        if (d !== null) {
                            // Resolve window configuration (width/height from percentage or explicit values)
                            const resolvedWin = resolveWindowConfig(win, length, WALL_HEIGHT);
                            const w = resolvedWin.w;
                            const h = resolvedWin.h;
                            const y = resolvedWin.y;

                            // Ensure window fits vertically
                            const finalH = (y + h > WALL_HEIGHT) ? (WALL_HEIGHT - y) : h;

                            const hole = new THREE.Path();
                            hole.moveTo(d - w / 2, y);
                            hole.lineTo(d + w / 2, y);
                            hole.lineTo(d + w / 2, y + finalH);
                            hole.lineTo(d - w / 2, y + finalH);
                            hole.lineTo(d - w / 2, y);
                            wallShape.holes.push(hole);
                        }
                    });
                }
                if (this.config.doors) {
                    this.config.doors.forEach(door => {
                        const d = getProjectedDist(door.x, door.z, a[0], a[1], b[0], b[1]);
                        if (d !== null) {
                            const w = door.w || DIMENSIONS.DOOR_WIDTH;
                            const h = door.h || DIMENSIONS.DOOR_HEIGHT;
                            const hole = new THREE.Path();
                            hole.moveTo(d - w / 2, 0);
                            hole.lineTo(d + w / 2, 0);
                            hole.lineTo(d + w / 2, h);
                            hole.lineTo(d - w / 2, h);
                            hole.lineTo(d - w / 2, 0);
                            wallShape.holes.push(hole);
                        }
                    });
                }

                const wallGeom = new THREE.ExtrudeGeometry(wallShape, { depth: WALL_THICKNESS, bevelEnabled: false });
                wallGeom.translate(0, 0, -WALL_THICKNESS / 2);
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
            line.position.y = 0.02; // Slight offset to avoid z-fighting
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
                const r = this._roomMap.get(resolvedEnt.room);
                if (r) {
                    let minX = Infinity, minZ = Infinity;
                    r.points.forEach(p => {
                        if (p[0] < minX) minX = p[0];
                        if (p[1] < minZ) minZ = p[1];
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
                    light = new THREE.SpotLight(DIMENSIONS.ENTITIES_3D.LIGHT_COLOR, 0);
                    light.position.set(x, y, z);

                    const angleDeg = resolvedEnt.fov ?? resolvedEnt.angle ?? DIMENSIONS.ENTITIES_3D.SPOT_ANGLE_DEFAULT;
                    light.angle = angleDeg * (Math.PI / 180);
                    light.penumbra = 0.4;
                    light.decay = 2;
                    light.distance = DIMENSIONS.ENTITIES_3D.SPOT_DISTANCE;

                    const tx = x + (resolvedEnt.target_offset ? (resolvedEnt.target_offset.x || 0) : 0);
                    const tz = z + (resolvedEnt.target_offset ? (resolvedEnt.target_offset.z || 0) : 0);

                    light.target.position.set(tx, 0, tz);
                    this.modelGroup.add(light);
                    this.modelGroup.add(light.target);

                    // Visual: Cone
                    const sz = DIMENSIONS.LIGHT_BULB_SIZE;
                    const geom = new THREE.ConeGeometry(sz, sz * 0.7, 16);
                    const mat = new THREE.MeshStandardMaterial({ color: COLORS.GROUND, roughness: 0.5 });
                    const simpleFixture = new THREE.Mesh(geom, mat);
                    simpleFixture.position.set(x, y, z);

                    simpleFixture.rotation.set(0, 0, 0);
                    simpleFixture.lookAt(tx, 0, tz);
                    simpleFixture.rotateX(Math.PI / 2);

                    this.modelGroup.add(simpleFixture);
                    mesh = simpleFixture;

                    const lens = new THREE.Mesh(new THREE.CircleGeometry(sz * 0.8, 16), new THREE.MeshStandardMaterial({ color: COLORS.WALL, emissive: COLORS.BLACK }));
                    lens.rotation.x = Math.PI / 2;
                    lens.position.y = -(sz * 0.7) / 2 - 0.1;
                    simpleFixture.add(lens);
                    bulbMesh = lens;

                } else if (resolvedEnt.light_type === 'strip') {
                    // Strip
                    light = new THREE.PointLight(DIMENSIONS.ENTITIES_3D.LIGHT_COLOR, 0, DIMENSIONS.ENTITIES_3D.STRIP_DISTANCE, 2);
                    light.position.set(x, y, z);
                    this.modelGroup.add(light);

                    const len = resolvedEnt.length ?? DIMENSIONS.ENTITIES_3D.STRIP_LENGTH_DEFAULT;
                    const geom = new THREE.BoxGeometry(len, 3, 3);
                    const mat = new THREE.MeshStandardMaterial({ color: COLORS.WALL, emissive: COLORS.BLACK });
                    const stripMesh = new THREE.Mesh(geom, mat);
                    stripMesh.position.set(x, y, z);
                    stripMesh.rotation.y = (resolvedEnt.rot || 0) * Math.PI / 180;
                    this.modelGroup.add(stripMesh);
                    mesh = stripMesh;
                    bulbMesh = stripMesh;

                } else {
                    // Bulb
                    light = new THREE.PointLight(DIMENSIONS.ENTITIES_3D.LIGHT_COLOR, 0, DIMENSIONS.ENTITIES_3D.POINT_DISTANCE, 2);
                    light.position.set(x, y, z);
                    this.modelGroup.add(light);

                    const geom = new THREE.SphereGeometry(8, 16, 12);
                    const mat = new THREE.MeshStandardMaterial({ color: THEME.DARK.BACKGROUND, emissive: COLORS.BLACK });
                    const bMesh = new THREE.Mesh(geom, mat);
                    bMesh.position.copy(light.position);
                    this.modelGroup.add(bMesh);
                    mesh = bMesh;
                    bulbMesh = bMesh;
                }

                light.castShadow = true;
                light.shadow.mapSize.width = DIMENSIONS.ENTITIES_3D.LIGHT_SHADOW_MAP_SIZE;
                light.shadow.mapSize.height = DIMENSIONS.ENTITIES_3D.LIGHT_SHADOW_MAP_SIZE;
                light.shadow.bias = DIMENSIONS.LIGHTS_3D.SHADOW_BIAS;

                mesh.userData = { entityId: resolvedEnt.entity_id };
                this.meshes.push(mesh);
                this.lightsMap[resolvedEnt.entity_id] = { light, bulbMesh, mesh, type: resolvedEnt.light_type || 'bulb' };

            } else if (resolvedEnt.type === 'camera') {
                let hRatio = typeof resolvedEnt.height_offset === 'number' ? resolvedEnt.height_offset : 0.9;
                const y = hRatio * WALL_HEIGHT;

                const { targetX, targetZ } = getCameraDirection(resolvedEnt, x, z, { invertX: true, invertZ: true });
                const dx = targetX - x;
                const dz = targetZ - z;

                const camGroup = new THREE.Group();
                camGroup.position.set(x, y, z);
                camGroup.userData = { type: 'camera', entityId: resolvedEnt.entity_id };
                camGroup.rotation.y = Math.atan2(dx, -dz);

                const fov = resolvedEnt.fov ?? DIMENSIONS.ENTITIES_3D.CAMERA_FOV_DEFAULT ?? 90;
                const range = resolvedEnt.fov_range ?? DIMENSIONS.ENTITIES_3D.CAMERA_FOV_RANGE ?? 300;
                const fovRad = (fov / 2) * Math.PI / 180;
                const coneRadius = range * Math.tan(fovRad);
                const coneGeom = new THREE.ConeGeometry(coneRadius, range, 24, 1, false);
                coneGeom.translate(0, -range / 2, 0);
                const gradCanvas = document.createElement('canvas');
                gradCanvas.width = 1;
                gradCanvas.height = 64;
                const gradCtx = gradCanvas.getContext('2d');
                const grad = gradCtx.createLinearGradient(0, 0, 0, 64);
                grad.addColorStop(0, 'rgba(255,255,255,1)');   // tip: opaque
                grad.addColorStop(0.12, 'rgba(80,80,80,0.4)');
                grad.addColorStop(0.25, 'rgba(0,0,0,0)');     // base: fully invisible
                grad.addColorStop(1, 'rgba(0,0,0,0)');
                gradCtx.fillStyle = grad;
                gradCtx.fillRect(0, 0, 1, 64);
                const alphaTex = new THREE.CanvasTexture(gradCanvas);
                alphaTex.needsUpdate = true;
                const coneMat = new THREE.MeshBasicMaterial({
                    color: 0x22c55e,
                    transparent: true,
                    opacity: 0.25,
                    side: THREE.DoubleSide,
                    depthWrite: false,
                    alphaMap: alphaTex,
                });
                const fovCone = new THREE.Mesh(coneGeom, coneMat);
                fovCone.userData = { type: 'camera-fov' };
                fovCone.rotation.x = Math.PI / 2;
                camGroup.add(fovCone);

                // Body
                const b = DIMENSIONS.ENTITIES_3D.CAMERA_BODY;
                const body = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.h, b.d), new THREE.MeshStandardMaterial({ color: THEME.DARK.BACKGROUND }));
                camGroup.add(body);

                // Lens
                const l = DIMENSIONS.ENTITIES_3D.CAMERA_LENS;
                const lens = new THREE.Mesh(new THREE.CylinderGeometry(l.r, l.r, l.h, 16), new THREE.MeshStandardMaterial({ color: COLORS.CAMERA_LENS_DARK }));
                lens.rotation.x = Math.PI / 2; // Point cylinder along Z
                lens.position.z = 6; // Stick out front
                camGroup.add(lens);

                // Status LED
                const ledS = new THREE.Mesh(new THREE.SphereGeometry(1), new THREE.MeshBasicMaterial({ color: DIMENSIONS.ENTITIES_3D.CAMERA_LED_COLOR }));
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
                sGroup.userData = { type: 'sensor', entityId: resolvedEnt.entity_id };
                if (typeof resolvedEnt.rot === 'number') sGroup.rotation.y = resolvedEnt.rot * Math.PI / 180;

                const E = DIMENSIONS.ENTITIES_3D;
                let color = E.SENSOR_COLOR_DEFAULT;
                if (resolvedEnt.entity_id.includes('temp')) color = E.SENSOR_COLOR_TEMP;
                if (resolvedEnt.entity_id.includes('motion') || resolvedEnt.entity_id.includes('occupancy')) color = E.SENSOR_COLOR_MOTION;

                const geom = new THREE.CylinderGeometry(DIMENSIONS.SENSOR_SIZE / 2, DIMENSIONS.SENSOR_SIZE / 2, E.SENSOR_CYLINDER_HEIGHT, E.SENSOR_CYLINDER_SEGMENTS);
                geom.rotateX(Math.PI / 2); // Face Z (wall mount assumption)
                const mesh = new THREE.Mesh(geom, new THREE.MeshStandardMaterial({ color }));
                sGroup.add(mesh);

                this.modelGroup.add(sGroup);
                this.meshes.push(sGroup);
            }
        });

        // Windows & Doors Geometry (simplified copy from react version)
        // Windows
        if (this.config.windows) {
            this.config.windows.forEach(win => {
                // Resolve window configuration (width/height from percentage or explicit values)
                const resolvedWin = resolveWindowConfig(win, DIMENSIONS.DEFAULT_WALL_LENGTH, DIMENSIONS.WALL_HEIGHT);
                const width = resolvedWin.w;
                const height = resolvedWin.h;
                const glassThickness = 2; // cm
                const frameDepth = WALL_THICKNESS + 4;
                const frameThick = 5;

                const isRotated = win.rot === 90;
                const group = new THREE.Group();

                // Align with hole logic
                const y = resolvedWin.y;
                group.position.set(win.x, y + height / 2, win.z);
                group.rotation.y = isRotated ? Math.PI / 2 : 0;

                const pane = new THREE.Mesh(
                    new THREE.BoxGeometry(width, height, glassThickness),
                    new THREE.MeshPhysicalMaterial({ color: COLORS.WINDOW_GLASS, transparent: true, opacity: DIMENSIONS.ENTITIES_3D.WINDOW_GLASS_OPACITY, roughness: 0.1, metalness: 0.1, side: THREE.DoubleSide })
                );
                pane.castShadow = false;
                pane.receiveShadow = true;
                group.add(pane);

                // Frame
                const frameMat = new THREE.MeshStandardMaterial({ color: COLORS.WINDOW_FRAME });
                // Top
                const top = new THREE.Mesh(new THREE.BoxGeometry(width + frameThick * 2, frameThick, frameDepth), frameMat);
                top.position.y = height / 2 + frameThick / 2;
                top.castShadow = true;
                top.receiveShadow = true;
                group.add(top);

                // Bottom
                const bot = top.clone();
                bot.position.y = -height / 2 - frameThick / 2;
                group.add(bot);

                // Sides (Jambs)
                const sideGeom = new THREE.BoxGeometry(frameThick, height, frameDepth);
                const left = new THREE.Mesh(sideGeom, frameMat);
                left.position.x = -width / 2 - frameThick / 2;
                left.castShadow = true;
                left.receiveShadow = true;
                group.add(left);

                const right = left.clone();
                right.position.x = width / 2 + frameThick / 2;
                group.add(right);

                this.modelGroup.add(group);
                this.meshes.push(group);
            });
        }

        // Doors
        if (this.config.doors) {
            this.config.doors.forEach((door, doorIndex) => {
                const width = door.w || DIMENSIONS.DOOR_WIDTH;
                const height = door.h || DIMENSIONS.DOOR_HEIGHT;
                const depth = DIMENSIONS.DOOR_DEPTH;
                const frameThick = DIMENSIONS.DOOR_FRAME_THICKNESS;
                const frameDepth = WALL_THICKNESS + 2;

                const isRotated = door.rot === 90;
                const offset = typeof door.offset === 'number' ? door.offset : 0;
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

                const grp = new THREE.Group();
                grp.position.set(door.x + (isRotated ? 0 : offset), 0, door.z + (isRotated ? offset : 0));
                grp.rotation.y = isRotated ? Math.PI / 2 : 0;
                grp.userData = { type: 'door', doorIndex, entities: doorEntities, swing: door.swing };

                // Frame
                const fm = new THREE.MeshStandardMaterial({ color: COLORS.DOOR_FRAME });
                const top = new THREE.Mesh(new THREE.BoxGeometry(width + frameThick * 2, frameThick, frameDepth), fm);
                top.position.set(0, height + frameThick / 2, 0);
                top.castShadow = true;
                top.receiveShadow = true;
                grp.add(top);

                const p1 = new THREE.Mesh(new THREE.BoxGeometry(frameThick, height, frameDepth), fm);
                p1.position.set(-width / 2 - frameThick / 2, height / 2, 0);
                p1.castShadow = true;
                p1.receiveShadow = true;
                grp.add(p1);

                const p2 = p1.clone();
                p2.position.set(width / 2 + frameThick / 2, height / 2, 0);
                grp.add(p2);

                // Door leaf with pivot
                const pivot = new THREE.Group();
                pivot.position.set(-width / 2, 0, 0);
                pivot.userData = { type: 'door-pivot' };

                const doorM = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), new THREE.MeshStandardMaterial({ color: COLORS.DOOR_LEAF }));
                doorM.position.set(width / 2, height / 2, 0);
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
        if (!this.config || !this.meshes.length) return;

        const isHeatmap = this.viewSubMode === 'heatmap';
        const showLights = !isHeatmap && (this.deviceFilters?.light !== false);

        // Cache exterior sensor lookup (used multiple times below)
        const extSensor = this.config.entities.find(e => e.type === 'sensor' && (e.entity_id.includes('exterior') || e.entity_id.includes('outdoor')));
        let cachedExtVal = NaN;
        if (extSensor && this.entities?.[extSensor.entity_id]) {
            cachedExtVal = parseFloat(this.entities[extSensor.entity_id].state);
        }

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
                        const cvs = document.createElement('canvas');
                        const gs = DIMENSIONS.ENTITIES_3D.CLIMATE_GRADIENT_SIZE;
                        cvs.width = gs;
                        cvs.height = gs;
                        const ctx = cvs.getContext('2d');

                        const cCenter = getHeatmapColor(this.heatmapSensorType || 'temperature', roomVal, undefined, undefined);
                        const mixVal = (roomVal * 0.7) + (extVal * 0.3);
                        const cEdge = getHeatmapColor(this.heatmapSensorType || 'temperature', mixVal, undefined, undefined);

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
                floorMesh.material.map = null; // Clear texture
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

        Object.values(this.lightsMap).forEach(l => {
            l.light.visible = showLights;
            l.bulbMesh.visible = showLights;
            if (l.mesh) l.mesh.visible = showLights;
        });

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
            if (ent) m.visible = passesDeviceFilter(ent, this.deviceFilters);
        });
    }

    updateLightsState() {
        const entities = this.entities ?? this.hass?.states;
        if (!this.config || !entities) return;

        // Better loop: config entities -> state
        this.config.entities.forEach(confEnt => {
            if (confEnt.type === 'light' && this.lightsMap[confEnt.entity_id]) {
                const stateObj = entities[confEnt.entity_id];
                const bundle = this.lightsMap[confEnt.entity_id];

                // Check if entity is really ON
                const isOn = stateObj && stateObj.state === 'on';

                // --- Color Calc ---
                const color = new THREE.Color(DIMENSIONS.ENTITIES_3D.LIGHT_COLOR);

                if (stateObj?.attributes) {
                    if (stateObj.attributes.rgb_color) {
                        const rgb = stateObj.attributes.rgb_color;
                        color.setRGB(rgb[0] / 255, rgb[1] / 255, rgb[2] / 255);
                    }
                }

                const brightness = (stateObj?.attributes?.brightness !== undefined)
                    ? stateObj.attributes.brightness
                    : 255;

                // Base Intensity varies by type
                const E = DIMENSIONS.ENTITIES_3D;
                let maxLightInt = E.MAX_INTENSITY_BULB;
                if (bundle.type === 'spot') maxLightInt = E.MAX_INTENSITY_SPOT;
                if (bundle.type === 'strip') maxLightInt = E.MAX_INTENSITY_STRIP;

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
                    bundle.bulbMesh.material.emissiveIntensity = (brightness / 255) * E.EMISSIVE_INTENSITY_FACTOR;
                } else {
                    bundle.bulbMesh.material.color.set(THEME.DARK.BACKGROUND);
                    bundle.bulbMesh.material.emissive.set(COLORS.BLACK);
                    bundle.bulbMesh.material.emissiveIntensity = 0;
                }
            }
        });
    }

    updateDoorsState() {
        if (!this.config || !this.config.doors || !this.entities) return;

        this.config.doors.forEach((door, doorIndex) => {
            const entities = getItemEntities(door);
            if (!entities.length) return;

            const isOpen = entities.some(eid => {
                const s = this.entities[eid]?.state;
                return s === 'on' || s === 'open';
            });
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
        if (!this.config || !this.meshes.length || !this.camera || !this.controls) return;

        const walls = this.meshes.filter(m => m.userData && m.userData.type === 'wall');
        const opacity = DIMENSIONS.ENTITIES_3D.WALL_OPACITY_DIM;
        const elevationMax = DIMENSIONS.ENTITIES_3D.WALL_OPACITY_ELEVATION_MAX ?? 0.75;

        // Reset all walls to opaque
        walls.forEach(w => {
            const targetOpacity = 1;
            // Only update material if opacity actually changed
            if (!w.userData._lastOpacity || Math.abs(w.userData._lastOpacity - targetOpacity) > 0.01) {
                w.material.opacity = targetOpacity;
                w.material.transparent = false;
                w.material.needsUpdate = true;
                w.userData._lastOpacity = targetOpacity;
            }
        });

        const target = this.controls.target;
        const camPos = this.camera.position;

        if (!this.selectedRoomId) {
            // Vista libre: reducir opacidad según ángulo de elevación (más cenital = más transparente)
            const dy = camPos.y - target.y;
            const horizDist = Math.sqrt((camPos.x - target.x) ** 2 + (camPos.z - target.z) ** 2) || 1;
            const elevationRad = Math.atan2(dy, horizDist);
            const elevationDeg = Math.min(90, elevationRad * 180 / Math.PI);
            const t = (elevationDeg / 90) * elevationMax;
            const wallOpacity = 1 - t;
            if (wallOpacity < 1) {
                walls.forEach(w => {
                    // Only update if opacity changed significantly
                    if (!w.userData._lastOpacity || Math.abs(w.userData._lastOpacity - wallOpacity) > 0.01) {
                        w.material.opacity = wallOpacity;
                        w.material.transparent = true;
                        w.material.needsUpdate = true;
                        w.userData._lastOpacity = wallOpacity;
                    }
                });
            }
            return;
        }

        const baseRoom = this._roomMap?.get(this.selectedRoomId);
        if (!baseRoom) return;

        const rCenter = new THREE.Vector3(baseRoom.center.x - this._modelCenterX, 0, baseRoom.center.z - this._modelCenterZ);
        const camPosClone = camPos.clone();

        walls.forEach(w => {
            if (w.userData.id === this.selectedRoomId) {
                // Walls of selected room: dim if between camera and room floor
                if (!w.geometry.boundingSphere) w.geometry.computeBoundingSphere();
                const wallCenter = w.geometry.boundingSphere.center.clone();
                wallCenter.applyMatrix4(w.matrixWorld);
                const distWall = camPosClone.distanceTo(wallCenter);
                const distCenter = camPosClone.distanceTo(rCenter);
                if (distWall < distCenter - 2) {
                    // Only update if opacity changed
                    if (!w.userData._lastOpacity || Math.abs(w.userData._lastOpacity - opacity) > 0.01) {
                        w.material.opacity = opacity;
                        w.material.transparent = true;
                        w.material.needsUpdate = true;
                        w.userData._lastOpacity = opacity;
                    }
                }
            } else {
                // Walls of other rooms: always translucent (5%)
                // Only update if opacity changed
                if (!w.userData._lastOpacity || Math.abs(w.userData._lastOpacity - opacity) > 0.01) {
                    w.material.opacity = opacity;
                    w.material.transparent = true;
                    w.material.needsUpdate = true;
                    w.userData._lastOpacity = opacity;
                }
            }
        });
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
            const targetDist = this.targetLookAt ? this.controls.target.distanceTo(this.targetLookAt) : 0;
            const cameraDist = this.targetCameraPosition && this.camera ? this.targetCameraPosition.distanceTo(this.camera.position) : 0;
            const zoomDist = this.camera ? Math.abs(this.camera.zoom - this.targetZoom) : 0;
            const isTransitioning = (this.targetLookAt && targetDist > 2) || (this.targetCameraPosition && cameraDist > 2) || (this._zoomTransitioning && zoomDist > 0.01);

            // Camera Zoom (always runs, independent of transition)
            if (this.camera) {
                if (this._zoomTransitioning && zoomDist > 0.01) {
                    this.camera.zoom += (this.targetZoom - this.camera.zoom) * DIMENSIONS.ENTITIES_3D.SMOOTH_TRANSITION_FACTOR;
                    this.camera.updateProjectionMatrix();
                } else {
                    if (this._zoomTransitioning) this._zoomTransitioning = false;
                    this.targetZoom = this.camera.zoom;
                }
            }

            if (isTransitioning) {
                // During transition: disable user input, drive camera manually.
                // Do NOT call controls.update() — it fights our lerps via internal state.
                this.controls.enabled = false;

                if (this.targetLookAt) {
                    const dist = this.controls.target.distanceTo(this.targetLookAt);
                    if (dist > 2) {
                        this.controls.target.lerp(this.targetLookAt, DIMENSIONS.ENTITIES_3D.SMOOTH_TRANSITION_FACTOR);
                    } else {
                        this.controls.target.copy(this.targetLookAt);
                        this.targetLookAt = null;
                    }
                }
                if (this.targetCameraPosition && this.camera) {
                    const dp = this.targetCameraPosition.distanceTo(this.camera.position);
                    if (dp > 2) {
                        this.camera.position.lerp(this.targetCameraPosition, DIMENSIONS.ENTITIES_3D.SMOOTH_TRANSITION_FACTOR);
                    } else {
                        this.camera.position.copy(this.targetCameraPosition);
                        this.targetCameraPosition = null;
                    }
                }
                this._wasTransitioning = true;
            } else {
                if (this._wasTransitioning) {
                    // Transition just finished. OrbitControls' internal state is stale
                    // (panOffset/sphericalDelta still think the old target is correct).
                    // saveState() + reset() forces OrbitControls to adopt our new
                    // target and camera position as its baseline.
                    this._wasTransitioning = false;

                    // Snap any remaining lerp targets before resetting controls
                    if (this.targetLookAt) {
                        this.controls.target.copy(this.targetLookAt);
                        this.targetLookAt = null;
                    }
                    if (this.targetCameraPosition) {
                        this.camera.position.copy(this.targetCameraPosition);
                        this.targetCameraPosition = null;
                    }

                    this.controls.target0 = this.controls.target.clone();
                    this.controls.position0 = this.camera.position.clone();
                    this.controls.zoom0 = this.camera.zoom;
                    this.controls.reset();
                }
                if (!this.controls.enabled) this.controls.enabled = true;
                this.controls.update();
            }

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
                WebGL not supported on this device. Please use the 2D view.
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
