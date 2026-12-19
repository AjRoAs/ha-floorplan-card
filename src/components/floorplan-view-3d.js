import { LitElement, html, css, unsafeCSS } from 'lit';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { DIMENSIONS, COLORS, COMPASS } from '../constants';
import { getItemEntities, resolveRoomCenter } from '../utils/configResolver';
import { passesDeviceFilter, isHeatmapRelevant } from '../utils/filterUtils';
import { getHeatmapColor } from '../utils/luts';
import { findExteriorSensorValue, calculateHeatmapGradientColors, getOpeningState, isEntityActive } from '../utils/floorplanLogic';
import { buildFloorplan } from '../scene/SceneBuilder';
import { doorLeafAngle } from '../assets/models3d/doors.js';
import { t } from '../i18n/index.js';
import {
  getThemeColors,
  updateThemeColors,
  updateSunPosition,
  updateLightsState,
  createBackdropTexture,
  createGroundGridTexture,
  createStudioEnvMap,
  getBackdropEdgeColor,
  buildExteriorSurroundings,
} from '../scene/LightingManager';
import { updateWallObstructions } from '../scene/WallManager';
import { centerCamera, constrainCameraToEllipse, updateCameraTransition } from '../scene/CameraManager';

function _disposeMaterial(mat) {
  if (!mat || mat.userData?._sharedGltfMaterial || mat.userData?._sharedWallPalette) return;
  if (mat.map && !mat.map.userData?.shared) mat.map.dispose();
  if (mat.alphaMap && !mat.alphaMap.userData?.shared) mat.alphaMap.dispose();
  mat.dispose();
}

function _disposeObject3D(root, { skipRoot = false } = {}) {
  if (!root) return;
  root.traverse((obj) => {
    if (skipRoot && obj === root) return;
    if (obj.isInstancedMesh) {
      obj.dispose();
    }
    if (obj.geometry && !obj.geometry.userData?._sharedGltfGeometry) {
      obj.geometry.dispose();
    }
    if (obj.material) {
      if (Array.isArray(obj.material)) {
        obj.material.forEach(_disposeMaterial);
      } else {
        _disposeMaterial(obj.material);
      }
    }
  });
}

export class FloorplanView3D extends LitElement {
  static properties = {
    hass: { type: Object },
    config: { type: Object },
    entities: { type: Object },
    viewSubMode: { type: String },
    deviceFilters: { type: Object },
    heatmapSensorType: { type: String },
    selectedRoomId: { type: String },
    focusTarget: { type: Object },
    theme: { type: String },
    allFloors: { type: Array },
    showAllFloors: { type: Boolean },
    activeFloorIndex: { type: Number },
  };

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
    this._wallMeshes = [];
    this._wallMaterials = null;
    this.lightsMap = {};
    this.modelGroup = null;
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
    this._sceneGeneration = 0;
    this._initResizeTimer = null;
    this._compassRose = null;

    this._lastShowLights = undefined;
    this._needsRender = true;
    this._lastFrameTime = 0;
    this._isInteracting = false;
    this._inTick = false;

    this._boundTick = this._tick.bind(this);
    this._handleResize = this._handleResize.bind(this);
    this._handleClick = this._handleClick.bind(this);
    this._handlePointerDown = this._handlePointerDown.bind(this);
    this._handlePointerMove = this._handlePointerMove.bind(this);
    this._handlePointerUp = this._handlePointerUp.bind(this);
    this._handleSystemThemeChange = this._handleSystemThemeChange.bind(this);
    this._handleControlsChange = this._handleControlsChange.bind(this);
    this._handleControlsStart = this._handleControlsStart.bind(this);
    this._handleControlsEnd = this._handleControlsEnd.bind(this);
    this._pointerDownPos = null;
    this._didOrbit = false;
    this._cameraDirty = true;
    this._lastCamX = 0;
    this._lastCamY = 0;
    this._lastCamZ = 0;
    this._lastTargetX = 0;
    this._lastTargetY = 0;
    this._lastTargetZ = 0;
    this._lastZoom = 1;
  }

  connectedCallback() {
    super.connectedCallback();
    this._systemThemeQuery = window.matchMedia?.('(prefers-color-scheme: dark)');
    this._systemThemeQuery?.addEventListener('change', this._handleSystemThemeChange);
    this._updateTheme();
  }

  firstUpdated() {
    this._compassRose = this.renderRoot?.querySelector('#compass-rose');
    this.initScene();
    window.addEventListener('resize', this._handleResize);
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this._handleResize());
      const mount = this.renderRoot.querySelector('#mount');
      if (mount) this.resizeObserver.observe(mount);
    }

    this._initResizeTimer = setTimeout(() => {
      this._initResizeTimer = null;
      this._handleResize();
    }, DIMENSIONS.MODEL_3D.INIT_RESIZE_DELAY_MS);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this._sceneGeneration++;
    if (this._initResizeTimer) {
      clearTimeout(this._initResizeTimer);
      this._initResizeTimer = null;
    }
    if (this.animationId) {
      cancelAnimationFrame(this.animationId);
      this.animationId = null;
    }
    this._systemThemeQuery?.removeEventListener('change', this._handleSystemThemeChange);
    window.removeEventListener('resize', this._handleResize);
    this.resizeObserver?.disconnect();
    this.mount?.removeEventListener('click', this._handleClick);
    this.mount?.removeEventListener('pointerdown', this._handlePointerDown);
    window.removeEventListener('pointermove', this._handlePointerMove);
    window.removeEventListener('pointerup', this._handlePointerUp);

    if (this.controls) {
      this.controls.removeEventListener('change', this._handleControlsChange);
      this.controls.removeEventListener('start', this._handleControlsStart);
      this.controls.removeEventListener('end', this._handleControlsEnd);
      this.controls.dispose();
      this.controls = null;
    }

    _disposeObject3D(this.modelGroup, { skipRoot: true });
    _disposeObject3D(this.groundMesh);
    _disposeObject3D(this.exteriorGroup);
    this.exteriorGroup = null;
    if (this._envMapRT) {
      this._envMapRT.dispose();
      this._envMapRT = null;
    }
    if (this._wallMaterials) {
      Object.values(this._wallMaterials).forEach((m) => m?.dispose?.());
      this._wallMaterials = null;
    }
    Object.values(this.lightsMap).forEach((bundle) => {
      if (bundle.light?.shadow?.map) bundle.light.shadow.map.dispose();
      bundle.light?.dispose?.();
    });
    if (this.sunLight?.shadow?.map) this.sunLight.shadow.map.dispose();
    if (this.scene?.background?.isTexture) this.scene.background.dispose();
    if (this.renderer) {
      this.renderer.dispose();
      this.renderer.forceContextLoss();
      this.renderer = null;
    }
    this.meshes = [];
    this._wallMeshes = [];
    this.lightsMap = {};
  }

  /**
   * Schedule an on-demand WebGL render frame (avoids burning 60 FPS GPU when idle).
   */
  requestRender() {
    this._needsRender = true;
    if (this._inTick || this.animationId || this._compiling || !this.renderer || !this.scene || !this.camera) return;

    // Compile shaders off the frame (KHR_parallel_shader_compile) once per scene build;
    // a synchronous first render blocks the rAF handler for hundreds of ms.
    if (this.renderer.compileAsync && this._compiledGeneration !== this._sceneGeneration) {
      const gen = this._sceneGeneration;
      this._compiling = true;
      this.renderer.compileAsync(this.scene, this.camera)
        .catch(() => {})
        .finally(() => {
          this._compiling = false;
          this._compiledGeneration = gen;
          this.requestRender();
        });
      return;
    }

    this._lastFrameTime = performance.now();
    this.animationId = requestAnimationFrame(this._boundTick);
  }

  /**
   * Mark static directional shadow map dirty so it re-bakes once on the next frame
   * instead of re-rendering shadows on every camera orbit frame.
   */
  markShadowsDirty() {
    if (this.renderer?.shadowMap) {
      this.renderer.shadowMap.needsUpdate = true;
    }
  }

  _handleControlsStart() {
    this._isInteracting = true;
    this.requestRender();
  }

  _handleControlsEnd() {
    this._isInteracting = false;
    this.requestRender();
  }

  _handleControlsChange() {
    if (this._inTick) return;
    this.requestRender();
  }

  updated(changedProperties) {
    if (changedProperties.has('selectedRoomId')) {
      this._cameraDirty = true;
    }
    if (
      changedProperties.has('selectedRoomId') &&
      this.config?.rooms &&
      this.camera &&
      this._modelCenterX != null &&
      this._modelCenterZ != null
    ) {
      const floorY = this.showAllFloors ? (this.config?.elevation ?? 0) : 0;
      if (this.selectedRoomId) {
        const baseRoom = this._roomMap?.get(this.selectedRoomId);
        if (baseRoom?.center) {
          const wx = baseRoom.center.x - this._modelCenterX;
          const wz = baseRoom.center.z - this._modelCenterZ;
          // Preserve a smooth isometric horizontal offset to avoid OrbitControls gimbal lock
          const curTarget = this.controls?.target || new THREE.Vector3(0, floorY, 0);
          let offX = this.camera.position.x - curTarget.x;
          let offZ = this.camera.position.z - curTarget.z;
          const horiz = Math.hypot(offX, offZ);
          const minHoriz = 260;
          if (horiz < minHoriz) {
            offX = 0;
            offZ = minHoriz;
          } else {
            const scale = Math.min(1, 520 / horiz);
            offX *= scale;
            offZ *= scale;
          }
          this.targetLookAt = new THREE.Vector3(wx, floorY, wz);
          this.targetCameraPosition = new THREE.Vector3(wx + offX, Math.max(floorY + 350, this.camera.position.y), wz + offZ);
          this.targetZoom = DIMENSIONS.ENTITIES_3D.ZOOM_SELECT_ROOM;
          this._zoomTransitioning = true;
        }
      } else {
        this.targetLookAt = new THREE.Vector3(0, floorY, 0);
        this.targetCameraPosition = null;
        this.targetZoom = 1;
        this._zoomTransitioning = true;
      }
      this.requestRender();
    }

    // Standby Mode live auto-zoom onto changed entity/room
    if (
      changedProperties.has('focusTarget') &&
      this.camera &&
      this._modelCenterX != null &&
      this._modelCenterZ != null
    ) {
      const floorY = this.showAllFloors ? (this.config?.elevation ?? 0) : 0;
      const ft = this.focusTarget;
      if (ft && typeof ft.x === 'number' && typeof ft.z === 'number') {
        const wx = ft.x - this._modelCenterX;
        const wz = ft.z - this._modelCenterZ;
        const curTarget = this.controls?.target || new THREE.Vector3(0, floorY, 0);
        let offX = this.camera.position.x - curTarget.x;
        let offZ = this.camera.position.z - curTarget.z;
        const horiz = Math.hypot(offX, offZ);
        if (horiz < 240) {
          offX = 180;
          offZ = 220;
        } else {
          const scale = Math.min(1, 460 / horiz);
          offX *= scale;
          offZ *= scale;
        }
        this.targetLookAt = new THREE.Vector3(wx, floorY, wz);
        this.targetCameraPosition = new THREE.Vector3(wx + offX, Math.max(floorY + 320, this.camera.position.y), wz + offZ);
        this.targetZoom = 1.95;
        this._zoomTransitioning = true;
        this._cameraDirty = true;
        this.requestRender();
      } else if (!this.selectedRoomId) {
        this.targetLookAt = new THREE.Vector3(0, floorY, 0);
        this.targetCameraPosition = null;
        this.targetZoom = 1;
        this._zoomTransitioning = true;
        this._cameraDirty = true;
        this.requestRender();
      }
    }

    if (
      changedProperties.has('config') ||
      changedProperties.has('showAllFloors') ||
      changedProperties.has('allFloors') ||
      changedProperties.has('activeFloorIndex')
    ) {
      this.rebuildScene();
    }

    if (
      changedProperties.has('viewSubMode') ||
      changedProperties.has('deviceFilters') ||
      changedProperties.has('heatmapSensorType') ||
      changedProperties.has('entities') ||
      changedProperties.has('selectedRoomId')
    ) {
      this.updateLayerVisuals();
    }
    if (changedProperties.has('entities') || changedProperties.has('hass')) {
      this.updateLightsState();
      this.updateDoorsState();
      this.updateWindowsState();
      if (this.hass?.states?.['sun.sun']) {
        this.updateSunPosition();
      }
    }
    if (changedProperties.has('hass')) {
      this._updateTheme();
      if (!changedProperties.has('entities')) {
        this.updateSunPosition();
      }
    }
    if (changedProperties.has('theme')) {
      this.updateThemeColors();
    }
  }

  _handleSystemThemeChange(e) {
    if (!this.hass || !this.hass.themes) {
      this.theme = e.matches ? 'dark' : 'light';
    }
  }

  _updateTheme() {
    if (this.hass?.themes && typeof this.hass.themes.darkMode === 'boolean') {
      const newTheme = this.hass.themes.darkMode ? 'dark' : 'light';
      if (this.theme !== newTheme) this.theme = newTheme;
      return;
    }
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

  _rebuildIndexMaps() {
    const roomsList = this.showAllFloors && this.allFloors?.length > 1
      ? this.allFloors.flatMap((f) => f.rooms || [])
      : this.config?.rooms || [];
    const entitiesList = this.showAllFloors && this.allFloors?.length > 1
      ? this.allFloors.flatMap((f) => f.entities || [])
      : this.config?.entities || [];

    this._roomMap = new Map(roomsList.map((r) => [r.id, r]));
    this._entityByRoom = new Map();
    for (const e of entitiesList) {
      if (!this._entityByRoom.has(e.room)) this._entityByRoom.set(e.room, []);
      this._entityByRoom.get(e.room).push(e);
    }
    this._entityById = new Map(entitiesList.map((e) => [e.entity_id, e]));
  }

  initScene() {
    this.mount = this.renderRoot.querySelector('#mount');
    if (!this.mount) return;
    const w = this.mount.clientWidth || 800;
    const h = this.mount.clientHeight || 600;

    const colors = this.getThemeColors();

    this.scene = new THREE.Scene();
    const sunEl = this.hass?.states?.['sun.sun']?.attributes?.elevation;
    const el = typeof sunEl === 'number' && Number.isFinite(sunEl) ? sunEl : 45;
    const bgTex = createBackdropTexture(this.theme, el);
    this.scene.background = bgTex || new THREE.Color(colors.background);
    this.scene.fog = new THREE.FogExp2(getBackdropEdgeColor(this.theme, el), 0.00011);

    this.modelGroup = new THREE.Group();
    const { SCALE } = DIMENSIONS.MODEL_3D;
    this.modelGroup.scale.setScalar(SCALE);
    this.scene.add(this.modelGroup);

    const { VIEW_SIZE, NEAR_PLANE, FAR_PLANE, POSITION } = DIMENSIONS.CAMERA_3D;
    const aspect = w / h;
    this.camera = new THREE.OrthographicCamera(
      (-VIEW_SIZE * aspect) / 2,
      (VIEW_SIZE * aspect) / 2,
      VIEW_SIZE / 2,
      -VIEW_SIZE / 2,
      NEAR_PLANE,
      FAR_PLANE
    );
    this.camera.position.set(POSITION.x, POSITION.y, POSITION.z);
    this.camera.lookAt(this.scene.position);

    try {
      this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      this.renderer.setSize(w, h, false);
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      this.renderer.shadowMap.autoUpdate = false;
      this.renderer.shadowMap.needsUpdate = true;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.12;
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
      const envRT = createStudioEnvMap(this.renderer, this.theme, el);
      if (envRT) {
        this._envMapRT = envRT;
        this.scene.environment = envRT.texture;
        if ('environmentIntensity' in this.scene) {
          this.scene.environmentIntensity = this.theme === 'light' ? 0.65 : (el < -4 ? 0.38 : 0.55);
        }
      }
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
    this.controls.dampingFactor = 0.12;
    this.controls.minDistance = DIMENSIONS.CAMERA_3D.MIN_DISTANCE;
    this.controls.maxDistance = DIMENSIONS.CAMERA_3D.MAX_DISTANCE;
    this.controls.addEventListener('change', this._handleControlsChange);
    this.controls.addEventListener('start', this._handleControlsStart);
    this.controls.addEventListener('end', this._handleControlsEnd);

    if (this.config && this.config.rooms) {
      this.centerCamera();
    } else {
      const targetDef = DIMENSIONS.CAMERA_3D.TARGET_DEFAULT;
      this.controls.target.set(targetDef.x, targetDef.y, targetDef.z);
    }
    this.controls.update();

    const L = DIMENSIONS.LIGHTS_3D;
    this.ambientLight = new THREE.AmbientLight(L.AMBIENT_COLOR, L.AMBIENT_INTENSITY);
    this.hemiLight = new THREE.HemisphereLight(L.HEMI_SKY, L.HEMI_GROUND, L.HEMI_INTENSITY);

    this.sunLight = new THREE.DirectionalLight(L.AMBIENT_COLOR, L.SUN_INTENSITY);
    this.sunLight.position.set(L.SUN_POSITION.x, L.SUN_POSITION.y, L.SUN_POSITION.z);
    this.sunLight.castShadow = true;
    const shadowSize = Math.max(L.SHADOW_MAP_SIZE, 2048);
    this.sunLight.shadow.mapSize.width = shadowSize;
    this.sunLight.shadow.mapSize.height = shadowSize;
    this.sunLight.shadow.bias = L.SHADOW_BIAS;
    this.sunLight.shadow.normalBias = L.SHADOW_NORMAL_BIAS;
    this.sunLight.shadow.radius = 2.5;
    const d = DIMENSIONS.MODEL_3D.SHADOW_CAMERA_SIZE;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.camera.near = DIMENSIONS.MODEL_3D.SHADOW_NEAR;
    this.sunLight.shadow.camera.far = DIMENSIONS.MODEL_3D.SHADOW_FAR;
    this.fillLight = new THREE.DirectionalLight(0xdbeafe, 0.38);
    this.fillLight.position.set(-L.SUN_POSITION.x, 420, -L.SUN_POSITION.z);
    this.scene.add(this.ambientLight, this.hemiLight, this.sunLight, this.fillLight);

    this.updateSunPosition();

    // Seamless circular ground plane fading smoothly into the horizon backdrop
    const groundRadius = Math.max(DIMENSIONS.MODEL_3D.GROUND_PLANE_SIZE * 0.9, 2800);
    const groundGeom = new THREE.CircleGeometry(groundRadius, 64);
    groundGeom.rotateX(-Math.PI / 2);
    const groundTex = createGroundGridTexture(this.theme, el);
    const groundMat = new THREE.MeshStandardMaterial({
      color: groundTex ? 0xffffff : colors.ground,
      map: groundTex || null,
      transparent: Boolean(groundTex),
      depthWrite: !groundTex,
      roughness: 0.9,
      metalness: 0.04,
    });
    this.groundMesh = new THREE.Mesh(groundGeom, groundMat);
    this.groundMesh.position.y = -DIMENSIONS.FLOOR_THICKNESS - 15.5;
    this.groundMesh.receiveShadow = true;
    this.scene.add(this.groundMesh);

    this._rebuildIndexMaps();
    this.buildFloorplan();
    if (this.modelBounds) buildExteriorSurroundings(this);
    this._cameraDirty = true;
    this.requestRender();
  }

  rebuildScene() {
    if (!this.scene || !this.modelGroup) return;
    this._sceneGeneration++;

    _disposeObject3D(this.modelGroup, { skipRoot: true });
    while (this.modelGroup.children.length > 0) {
      this.modelGroup.remove(this.modelGroup.children[0]);
    }

    Object.values(this.lightsMap).forEach((bundle) => {
      if (bundle.light?.shadow?.map) bundle.light.shadow.map.dispose();
      bundle.light?.dispose?.();
    });

    this.meshes = [];
    this._wallMeshes = [];
    this.lightsMap = {};
    this._lastShowLights = undefined;

    this._rebuildIndexMaps();
    this.buildFloorplan();
    this.centerCamera();
    buildExteriorSurroundings(this);
    this.updateSunPosition();
    this.markShadowsDirty();
    this._cameraDirty = true;
    this.requestRender();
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
    this._wallMeshes = this.meshes.filter((m) => m.userData?.type === 'wall');
    this.markShadowsDirty();
  }

  updateLayerVisuals() {
    if (!this.config || !this.meshes.length) return;

    const isHeatmap = this.viewSubMode === 'heatmap';
    const showLights = !isHeatmap && this.deviceFilters?.light !== false;
    const sensorType = this.heatmapSensorType || 'temperature';

    const { value: cachedExtVal } = findExteriorSensorValue(this.config.entities || [], this.entities, sensorType);

    if (isHeatmap && this.groundMesh) {
      if (this.groundMesh.material.map) {
        this.groundMesh.material.map.dispose();
        this.groundMesh.material.map = null;
        this.groundMesh.material.needsUpdate = true;
      }
      if (!Number.isNaN(cachedExtVal)) {
        this.groundMesh.material.color.set(getHeatmapColor(sensorType, cachedExtVal, undefined, undefined));
      } else {
        this.groundMesh.material.color.set(COLORS.CLIMATE_MISSING);
      }
    } else if (this.groundMesh) {
      if (!this.groundMesh.material.map) {
        const gridTex = createGroundGridTexture(this.theme);
        this.groundMesh.material.map = gridTex;
        this.groundMesh.material.color.set(gridTex ? 0xffffff : this.getThemeColors().ground);
        this.groundMesh.material.needsUpdate = true;
      }
    }

    const activeFloorIdx = this.activeFloorIndex ?? 0;

    (this.config.rooms || []).forEach((room) => {
      const floorMesh = this.meshes.find(
        (m) =>
          m.userData?.id === room.id &&
          m.userData?.type === 'floor' &&
          (m.userData?.floorIndex == null || m.userData.floorIndex === activeFloorIdx)
      );
      if (!floorMesh) return;

      const baseColor = new THREE.Color(room.color);

      if (isHeatmap) {
        const sensor = this._entityByRoom.get(room.id)?.find((e) => isHeatmapRelevant(e, sensorType, this.entities));

        if (sensor && this.entities?.[sensor.entity_id]) {
          const tempState = this.entities[sensor.entity_id].state;
          baseColor.set(getHeatmapColor(sensorType, tempState, undefined, undefined));

          const extVal = !Number.isNaN(cachedExtVal) ? cachedExtVal : DIMENSIONS.ENTITIES_3D.EXTERIOR_TEMP_DEFAULT;
          const roomVal = parseFloat(tempState);
          if (!Number.isNaN(roomVal) && !Number.isNaN(extVal)) {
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

              if (floorMesh.material.map) {
                floorMesh.material.map.dispose();
              }
              const tex = new THREE.CanvasTexture(cvs);
              tex.colorSpace = THREE.SRGBColorSpace;
              floorMesh.material.map = tex;
              floorMesh.material.color.set(COLORS.WALL);
              floorMesh.material.needsUpdate = true;
              floorMesh.userData._heatmapKey = cacheKey;
            }
          }
        } else {
          const hasOpenWalls = room.open_walls && room.open_walls.length > 0;
          if (hasOpenWalls) {
            const extValDefault = !Number.isNaN(cachedExtVal) ? cachedExtVal : DIMENSIONS.ENTITIES_3D.EXTERIOR_TEMP_DEFAULT;
            baseColor.set(getHeatmapColor(sensorType, extValDefault, undefined, undefined));
          } else {
            baseColor.set(COLORS.CLIMATE_MISSING);
          }
          if (floorMesh.material.map) {
            floorMesh.material.map.dispose();
            floorMesh.material.map = null;
            floorMesh.userData._heatmapKey = null;
            floorMesh.material.needsUpdate = true;
          }
        }
      } else {
        if (floorMesh.material.map) {
          floorMesh.material.map.dispose();
          floorMesh.material.map = null;
          floorMesh.userData._heatmapKey = null;
          floorMesh.material.needsUpdate = true;
        }
        floorMesh.material.color.copy(baseColor);
      }

      if (this.selectedRoomId && this.selectedRoomId !== room.id) {
        if (floorMesh.material.map) {
          floorMesh.material.color.set(COLORS.FOCUS_DIM_BASE);
        } else {
          baseColor.lerp(new THREE.Color(COLORS.BLACK), DIMENSIONS.ENTITIES_3D.FOCUS_DIM_FACTOR);
          floorMesh.material.color.copy(baseColor);
        }
      } else if (!floorMesh.material.map) {
        floorMesh.material.color.copy(baseColor);
      }
    });

    if (showLights !== this._lastShowLights) {
      Object.values(this.lightsMap).forEach((l) => {
        l.light.visible = showLights && l.light.intensity > 0;
        l.bulbMesh.visible = showLights;
        if (l.mesh) l.mesh.visible = showLights;
        if (l.glowSprite) l.glowSprite.visible = showLights && l.light.intensity > 0;
      });
      this._lastShowLights = showLights;
    }

    this.updateEntityMeshesVisibility();
    this.requestRender();
  }

  updateEntityMeshesVisibility() {
    if (!this.config || !this.modelGroup) return;
    const isHeatmap = this.viewSubMode === 'heatmap';

    const climateColors = {
      heat: 0xff6b35,
      cool: 0x03a9f4,
      heat_cool: 0xab47bc,
      auto: 0x66bb6a,
      fan_only: 0x26a69a,
      dry: 0xffb300,
      idle: 0x9e9e9e,
      off: 0x607d8b,
    };

    this.meshes.forEach((m) => {
      const eid = m.userData?.entityId;
      if (!eid) return;
      const stateObj = this.entities?.[eid];

      // Linked decorative element (aesthetic with entity_id)
      if (m.userData?.type === 'aesthetic') {
        const active = isEntityActive(stateObj);
        m.traverse((child) => {
          if (child.isMesh && child.material?.emissive && !child.material.userData?._sharedGltfMaterial) {
            child.material.emissive.setHex(active ? 0x0ea5e9 : 0x000000);
            child.material.emissiveIntensity = active ? 0.25 : 0;
          }
        });
        return;
      }

      const ent = this._entityById?.get(eid);
      if (!ent) return;

      if (isHeatmap) {
        m.visible = false;
        return;
      }

      m.visible = passesDeviceFilter(ent, this.deviceFilters);
      if (m.userData?.type === 'climate' && stateObj) {
        const state = stateObj.state;
        const targetHex = climateColors[state] ?? 0x607d8b;
        m.traverse((child) => {
          if (child.userData?.type === 'climate-dial' && child.material?.color) {
            child.material.color.setHex(targetHex);
          }
        });
      } else if (m.userData?.type && !['light', 'camera', 'sensor', 'climate'].includes(m.userData.type)) {
        const active = isEntityActive(stateObj);
        const accentHex = {
          tv: 0x38bdf8,
          tv_wall: 0x0ea5e9,
          speaker: 0xf472b6,
          speaker_ceiling: 0xe879f9,
          media: 0xec4899,
          fan: 0x2dd4bf,
          fan_ceiling: 0x14b8a6,
          fan_pedestal: 0x5eead4,
          ac_wall: 0x38bdf8,
          ac_portable: 0x7dd3fc,
          alarm: 0xef4444,
          lock: 0xf59e0b,
          vacuum: 0x818cf8,
          vacuum_dock: 0x818cf8,
          projector: 0xa78bfa,
          plug: 0x84cc16,
          access_point: 0x06b6d4,
          desktop_pc: 0x6366f1,
          tablet: 0x8b5cf6,
          person: 0x4ade80,
          auto_door: 0xfb923c,
          auto_gate: 0xf97316,
          garage_door: 0xea580c,
          switch: 0x34d399,
          cover: 0xfb923c,
          door_sensor: 0xf59e0b,
          motion_sensor: 0x38bdf8,
        }[m.userData.type] ?? 0x38bdf8;
        m.traverse((child) => {
          if (child.userData?.type === 'device-accent' && child.material) {
            child.material.color.setHex(active ? accentHex : 0x334155);
            if (child.material.emissive) {
              child.material.emissive.setHex(active ? accentHex : 0x000000);
              child.material.emissiveIntensity = active ? 0.9 : 0;
            }
          }
        });
      }
    });
    this.requestRender();
  }

  updateLightsState() {
    updateLightsState(this);
  }

  updateDoorsState() {
    if (!this.config || !this.entities) return;

    const floorList = this.showAllFloors && this.allFloors?.length > 1
      ? this.allFloors.map((f, idx) => ({ doors: f.doors || [], floorIndex: idx }))
      : [{ doors: this.config.doors || [], floorIndex: this.activeFloorIndex ?? 0 }];

    for (const { doors, floorIndex } of floorList) {
      doors.forEach((door, doorIndex) => {
        const entities = getItemEntities(door);
        if (!entities.length) return;

        const opening = getOpeningState(door, this.entities);
        const isOpen = opening.isOpen;
        const isLocked = opening.isLocked;
        const swingOut = door.swing === 'out';

        const doorGroup = this.meshes.find(
          (m) =>
            m.userData?.type === 'door' &&
            m.userData?.doorIndex === doorIndex &&
            (m.userData?.floorIndex == null || m.userData.floorIndex === floorIndex)
        );
        if (!doorGroup) return;

        const doorType = doorGroup.userData.doorType || door.door_type || 'single';
        const width = doorGroup.userData.doorWidth || door.w || DIMENSIONS.DOOR_WIDTH;
        const depth = doorGroup.userData.doorDepth || DIMENSIONS.DOOR_DEPTH;

        if (doorType === 'double') {
          doorGroup.children.forEach((child) => {
            if (child.userData?.type !== 'door-pivot') return;
            child.rotation.y = doorLeafAngle(child.userData.side === 'right', swingOut, isOpen, isLocked);
          });
        } else if (doorType === 'folding') {
          doorGroup.children.forEach((child) => {
            if (child.userData?.type !== 'door-folding-panel') return;
            const { panelIndex: i, panelW } = child.userData;
            if (isOpen) {
              child.position.set(-width / 2 + panelW / 2, child.position.y, i * (depth + 1));
            } else {
              child.position.set(-width / 2 + panelW / 2 + i * panelW, child.position.y, i % 2 === 0 ? 0 : depth);
            }
          });
        } else if (doorType === 'sliding') {
          const panel = doorGroup.children.find((c) => c.userData?.type === 'door-sliding-panel');
          if (panel) {
            panel.position.x = isOpen ? width / 2 : 0;
          }
        } else {
          const pivot = doorGroup.children.find((child) => child.userData?.type === 'door-pivot');
          if (pivot) {
            pivot.rotation.y = doorLeafAngle(false, swingOut, isOpen, isLocked);
          }
        }

        const led = doorGroup.children.find((c) => c.userData?.type === 'opening-status-led');
        if (led?.material) {
          const hex = opening.state === 'open' ? 0xf59e0b : opening.state === 'locked' ? 0x22c55e : 0x64748b;
          const active = opening.state === 'open' || opening.state === 'locked';
          led.material.color.setHex(hex);
          if (led.material.emissive) {
            led.material.emissive.setHex(active ? hex : 0x000000);
            led.material.emissiveIntensity = active ? 1.1 : 0;
          }
        }
      });
    }
    this.markShadowsDirty();
    this.requestRender();
  }

  updateWindowsState() {
    if (!this.config || !this.entities) return;

    const floorList = this.showAllFloors && this.allFloors?.length > 1
      ? this.allFloors.map((f, idx) => ({ windows: f.windows || [], floorIndex: idx }))
      : [{ windows: this.config.windows || [], floorIndex: this.activeFloorIndex ?? 0 }];

    for (const { windows, floorIndex } of floorList) {
      windows.forEach((win, windowIndex) => {
        const entities = getItemEntities(win);
        if (!entities.length) return;

        const opening = getOpeningState(win, this.entities);
        const isOpen = opening.isOpen;

        const winGroup = this.meshes.find(
          (m) =>
            m.userData?.type === 'window' &&
            m.userData?.windowIndex === windowIndex &&
            (m.userData?.floorIndex == null || m.userData.floorIndex === floorIndex)
        );
        if (!winGroup) return;

        const winType = winGroup.userData.windowType || win.window_type || 'standard';
        if (winType === 'sliding') {
          const pane = winGroup.children.find((c) => c.userData?.type === 'window-sliding-pane');
          if (pane) {
            const halfW = pane.userData.halfW || (winGroup.userData.width || DIMENSIONS.WINDOW_WIDTH) / 2;
            pane.position.x = isOpen ? -halfW * 0.25 : halfW / 2;
          }
        } else if (winType === 'french') {
          winGroup.children.forEach((c) => {
            if (c.userData?.type !== 'window-pivot') return;
            const sign = c.userData.side === 'right' ? -1 : 1;
            c.rotation.y = isOpen ? sign * (Math.PI / 5) : 0;
          });
        } else {
          const pivot = winGroup.children.find((c) => c.userData?.type === 'window-pivot');
          if (pivot) {
            pivot.rotation.y = isOpen ? (winType === 'casement' ? Math.PI / 4 : Math.PI / 5) : 0;
          }
        }

        const led = winGroup.children.find((c) => c.userData?.type === 'opening-status-led');
        if (led?.material) {
          const hex = opening.state === 'open' ? 0xf59e0b : opening.state === 'locked' ? 0x22c55e : 0x64748b;
          const active = opening.state === 'open' || opening.state === 'locked';
          led.material.color.setHex(hex);
          if (led.material.emissive) {
            led.material.emissive.setHex(active ? hex : 0x000000);
            led.material.emissiveIntensity = active ? 1.1 : 0;
          }
        }
      });
    }
    this.markShadowsDirty();
    this.requestRender();
  }

  updateWallObstructions() {
    updateWallObstructions(this);
  }

  _tick(now) {
    this.animationId = null;
    if (!this.renderer || !this.scene || !this.camera) return;

    this._inTick = true;
    const dt = this._lastFrameTime ? (now - this._lastFrameTime) / 1000 : 0.016;
    this._lastFrameTime = now;

    let isTransitioning = false;
    let cameraMoved = false;
    if (this.controls) {
      isTransitioning = updateCameraTransition(this, dt);
      this.constrainCameraToEllipse();

      const cx = this.camera.position.x;
      const cy = this.camera.position.y;
      const cz = this.camera.position.z;
      const tx = this.controls.target.x;
      const ty = this.controls.target.y;
      const tz = this.controls.target.z;
      const zoom = this.camera.zoom;
      cameraMoved =
        Math.abs(cx - this._lastCamX) > 0.1 ||
        Math.abs(cy - this._lastCamY) > 0.1 ||
        Math.abs(cz - this._lastCamZ) > 0.1 ||
        Math.abs(tx - this._lastTargetX) > 0.1 ||
        Math.abs(ty - this._lastTargetY) > 0.1 ||
        Math.abs(tz - this._lastTargetZ) > 0.1 ||
        Math.abs(zoom - this._lastZoom) > 0.0005;

      if (this._cameraDirty || cameraMoved) {
        this.updateWallObstructions();

        const rose = this._compassRose || (this._compassRose = this.renderRoot?.querySelector('#compass-rose'));
        if (rose) {
          const azimuth = Math.atan2(cx - tx, cz - tz);
          const northOffset = ((this.config?.north_offset || 0) * Math.PI) / 180;
          const rotationDeg = ((azimuth + northOffset) * 180) / Math.PI;
          rose.style.transform = `rotate(${rotationDeg}deg)`;
        }

        this._lastCamX = cx;
        this._lastCamY = cy;
        this._lastCamZ = cz;
        this._lastTargetX = tx;
        this._lastTargetY = ty;
        this._lastTargetZ = tz;
        this._lastZoom = zoom;
        this._cameraDirty = false;
      }
    }

    this.renderer.render(this.scene, this.camera);
    this._needsRender = false;
    this._inTick = false;

    // Keep animating only while dragging, camera transition, coasting damping, or new dirty state is active
    if (this._isInteracting || isTransitioning || cameraMoved || this._needsRender) {
      this.animationId = requestAnimationFrame(this._boundTick);
    }
  }

  _handleResize() {
    if (!this.mount || !this.camera || !this.renderer) return;
    const w = this.mount.clientWidth;
    const h = this.mount.clientHeight;
    if (w === 0 || h === 0) return;

    const asp = w / h;
    const frustumSize = DIMENSIONS.CAMERA_3D.VIEW_SIZE;
    this.camera.left = (-frustumSize * asp) / 2;
    this.camera.right = (frustumSize * asp) / 2;
    this.camera.top = frustumSize / 2;
    this.camera.bottom = -frustumSize / 2;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    this.requestRender();
  }

  _handlePointerDown(e) {
    if (e.button !== 0) return;
    this._pointerDownPos = { x: e.clientX, y: e.clientY };
    this._didOrbit = false;
  }

  _handlePointerMove(e) {
    if (this._pointerDownPos === null || this._didOrbit) return;
    const dx = e.clientX - this._pointerDownPos.x;
    const dy = e.clientY - this._pointerDownPos.y;
    if (Math.hypot(dx, dy) > DIMENSIONS.PAN_DRAG_THRESHOLD) {
      this._didOrbit = true;
      if (this.selectedRoomId) {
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
    const ox = e.clientX - rect.left - rect.width / 2;
    const oy = e.clientY - rect.top - rect.height / 2;
    const angle = (Math.atan2(ox, -oy) * 180) / Math.PI;
    const deg = (angle + 360) % 360;
    const dir = deg < 45 || deg >= 315 ? 'n' : deg < 135 ? 'e' : deg < 225 ? 's' : 'w';

    const target = this.controls.target;
    const camPos = this.camera.position;
    const radius = Math.hypot(camPos.x - target.x, camPos.z - target.z) || DIMENSIONS.CAMERA_3D.COMPASS_FALLBACK_RADIUS;
    const height = camPos.y - target.y;
    const northOffsetRad = ((this.config?.north_offset || 0) * Math.PI) / 180;

    // Aligns N at top (rotation = 0°), S at bottom (180°), E right (-90°), W left (+90°)
    const dirAngles = {
      n: -northOffsetRad,
      s: Math.PI - northOffsetRad,
      e: -Math.PI / 2 - northOffsetRad,
      w: Math.PI / 2 - northOffsetRad,
    };
    const azimuth = dirAngles[dir] ?? 0;
    const newX = target.x + radius * Math.sin(azimuth);
    const newZ = target.z + radius * Math.cos(azimuth);
    this.targetCameraPosition = new THREE.Vector3(newX, target.y + height, newZ);
    this._cameraDirty = true;
    this.requestRender();
  }

  _handleClick(e) {
    if (!this.mount || !this.camera) return;
    if (this._didOrbit) return;

    const rect = this.mount.getBoundingClientRect();
    this.mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.mouse, this.camera);
    const intersects = this.raycaster.intersectObjects(this.meshes, true);

    // Direct 3D entity interaction: clicking a visible smart device toggles/inspects it
    for (const hit of intersects) {
      let cur = hit.object;
      while (cur && !cur.userData?.entityId && cur.parent) cur = cur.parent;
      if (cur?.userData?.entityId && cur.visible) {
        const ent = this._entityById?.get(cur.userData.entityId)
          || { entity_id: cur.userData.entityId, type: cur.userData.type || 'other' };
        this.dispatchEvent(new CustomEvent('entity-interact', {
          detail: { entity: ent, action: 'tap' },
          bubbles: true,
          composed: true,
        }));
        return;
      }
    }

    let room = null;
    const floorHit = intersects.find((i) => i.object.userData?.type === 'floor');

    if (floorHit) {
      const id = floorHit.object.userData.id;
      if (id && this.selectedRoomId !== id) {
        room = (this.config.rooms || []).find((r) => r.id === id) || null;
      }
    }

    this.dispatchEvent(new CustomEvent('room-select', {
      detail: { room },
      bubbles: true,
      composed: true,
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
                <stop offset="0%" stop-color="rgba(255,255,255,0.2)"/>
                <stop offset="50%" stop-color="rgba(255,255,255,0.05)"/>
                <stop offset="100%" stop-color="rgba(0,0,0,0.3)"/>
              </linearGradient>
              <radialGradient id="compass-inner" cx="35%" cy="30%" r="65%">
                <stop offset="0%" stop-color="#222"/>
                <stop offset="100%" stop-color="${COMPASS.INNER_FILL}"/>
              </radialGradient>
            </defs>
            <circle cx="20" cy="20" r="19" fill="url(#compass-inner)" stroke="url(#compass-bezel)" stroke-width="1"/>
            <g class="rose" id="compass-rose">
              <polygon points="20,6 18,16 20,14 22,16" fill="${COMPASS.N_NEEDLE_FILL}"/>
              <polygon points="20,34 18,24 20,26 22,24" fill="rgba(255,255,255,0.25)"/>
              <text class="cardinal cardinal-n" x="20" y="9">N</text>
              <text class="cardinal" x="20" y="32">S</text>
              <text class="cardinal" x="32" y="20">E</text>
              <text class="cardinal" x="8" y="20">W</text>
            </g>
          </svg>
        </div>
      </div>
    `;
  }
}

if (!customElements.get('floorplan-view-3d')) {
  customElements.define('floorplan-view-3d', FloorplanView3D);
}
