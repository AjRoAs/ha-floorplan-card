/**
 * LightingManager — Sun position, ambient lighting, entity light states, and theme colors.
 */

import * as THREE from 'three';
import { DIMENSIONS, COLORS, THEME } from '../constants.js';
import { isEntityActive } from '../utils/floorplanLogic.js';

/**
 * Resolve theme color palette based on current theme setting.
 *
 * @param {string} theme - 'dark' or 'light'
 */
export function getThemeColors(theme) {
  const isDark = theme !== 'light';
  const t = isDark ? THEME.DARK : THEME.LIGHT;
  return {
    background: t.BACKGROUND,
    ground: t.GROUND,
    wall: t.WALL,
    lines: t.LINES,
  };
}

/**
 * Resolve horizon / fog color matching the outer edge of the backdrop.
 */
export function getBackdropEdgeColor(theme, sunElevation = 45) {
  const isLight = theme === 'light';
  const isNight = !isLight && sunElevation < -4;
  const isSunset = !isLight && sunElevation >= -4 && sunElevation <= 12;
  if (isLight) return 0xcfdbe8;
  if (isSunset) return 0x16162b;
  if (isNight) return 0x070d1a;
  return 0x0e1829;
}

/**
 * Build an atmospheric architectural sky/studio backdrop texture for the 3D scene.
 */
export function createBackdropTexture(theme, sunElevation = 45) {
  const cvs = document.createElement('canvas');
  cvs.width = 512;
  cvs.height = 512;
  const ctx = cvs.getContext('2d');
  if (!ctx) return null;

  const isLight = theme === 'light';
  const isNight = !isLight && sunElevation < -4;
  const isSunset = !isLight && sunElevation >= -4 && sunElevation <= 12;

  // Vertical sky-to-horizon atmospheric gradient
  const vGrad = ctx.createLinearGradient(0, 0, 0, 512);
  if (isLight) {
    vGrad.addColorStop(0, '#dbeafe');
    vGrad.addColorStop(0.45, '#eef4fb');
    vGrad.addColorStop(0.78, '#dde6f0');
    vGrad.addColorStop(1, '#cfdbe8');
  } else if (isSunset) {
    vGrad.addColorStop(0, '#13162d');
    vGrad.addColorStop(0.42, '#2d2246');
    vGrad.addColorStop(0.72, '#5c3348');
    vGrad.addColorStop(1, '#16162b');
  } else if (isNight) {
    vGrad.addColorStop(0, '#050914');
    vGrad.addColorStop(0.5, '#0c162b');
    vGrad.addColorStop(0.82, '#12213d');
    vGrad.addColorStop(1, '#070d1a');
  } else {
    vGrad.addColorStop(0, '#111d33');
    vGrad.addColorStop(0.45, '#1d304d');
    vGrad.addColorStop(0.78, '#17253b');
    vGrad.addColorStop(1, '#0e1829');
  }
  ctx.fillStyle = vGrad;
  ctx.fillRect(0, 0, 512, 512);

  // Soft studio/solar radial glow behind the diorama
  const rGrad = ctx.createRadialGradient(256, 210, 20, 256, 230, 340);
  if (isLight) {
    rGrad.addColorStop(0, 'rgba(255, 255, 255, 0.55)');
    rGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  } else if (isSunset) {
    rGrad.addColorStop(0, 'rgba(251, 146, 60, 0.24)');
    rGrad.addColorStop(0.5, 'rgba(192, 132, 252, 0.08)');
    rGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  } else if (isNight) {
    rGrad.addColorStop(0, 'rgba(56, 189, 248, 0.14)');
    rGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  } else {
    rGrad.addColorStop(0, 'rgba(125, 211, 252, 0.18)');
    rGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  }
  ctx.fillStyle = rGrad;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle deterministic starfield in night mode
  if (isNight) {
    for (let i = 0; i < 65; i++) {
      const sx = ((i * 97 + 31) % 508) + 2;
      const sy = ((i * 53 + 17) % 240) + 4;
      const alpha = 0.22 + ((i * 19) % 55) / 100;
      const sz = i % 7 === 0 ? 2 : 1;
      ctx.fillStyle = `rgba(226, 232, 240, ${alpha.toFixed(2)})`;
      ctx.fillRect(sx, sy, sz, sz);
    }
  }

  const tex = new THREE.CanvasTexture(cvs);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Build a seamless radial-fading architectural terrain & blueprint grid texture.
 * Fades smoothly to transparent at the perimeter so no hard ground edge is ever visible.
 */
export function createGroundGridTexture(theme, sunElevation = 45) {
  const cvs = document.createElement('canvas');
  cvs.width = 1024;
  cvs.height = 1024;
  const ctx = cvs.getContext('2d');
  if (!ctx) return null;

  const isLight = theme === 'light';
  const isNight = !isLight && sunElevation < -4;
  const cx = 512;
  const cy = 512;

  ctx.clearRect(0, 0, 1024, 1024);

  // Soft radial landscaped exterior ground fading cleanly to transparent at outer radius
  const bg = ctx.createRadialGradient(cx, cy, 40, cx, cy, 500);
  if (isLight) {
    bg.addColorStop(0, 'rgba(221, 231, 222, 0.96)');
    bg.addColorStop(0.45, 'rgba(210, 222, 218, 0.88)');
    bg.addColorStop(0.78, 'rgba(203, 215, 226, 0.48)');
    bg.addColorStop(1, 'rgba(203, 215, 226, 0)');
  } else if (isNight) {
    bg.addColorStop(0, 'rgba(20, 32, 48, 0.96)');
    bg.addColorStop(0.45, 'rgba(15, 25, 40, 0.86)');
    bg.addColorStop(0.78, 'rgba(10, 18, 32, 0.42)');
    bg.addColorStop(1, 'rgba(10, 18, 32, 0)');
  } else {
    bg.addColorStop(0, 'rgba(29, 45, 62, 0.96)');
    bg.addColorStop(0.45, 'rgba(22, 36, 52, 0.86)');
    bg.addColorStop(0.78, 'rgba(15, 26, 42, 0.44)');
    bg.addColorStop(1, 'rgba(15, 26, 42, 0)');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 1024);

  // Clip grid & contour details to soft circular mask
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';

  // Subtle exterior organic noise speckles (lawn/stone micro-variation)
  for (let i = 0; i < 900; i++) {
    const nx = (i * 317 + 73) % 1024;
    const ny = (i * 541 + 29) % 1024;
    const rad = 2 + (i % 5);
    ctx.fillStyle = isLight
      ? (i % 2 === 0 ? 'rgba(134, 168, 144, 0.08)' : 'rgba(255, 255, 255, 0.09)')
      : (i % 2 === 0 ? 'rgba(56, 189, 248, 0.035)' : 'rgba(74, 222, 128, 0.03)');
    ctx.beginPath();
    ctx.arc(nx, ny, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  // Minor architectural grid (32px) + Major grid (128px)
  const drawGrid = (step, color, lw) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = lw;
    for (let i = 0; i <= 1024; i += step) {
      ctx.beginPath();
      ctx.moveTo(i + 0.5, 0);
      ctx.lineTo(i + 0.5, 1024);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i + 0.5);
      ctx.lineTo(1024, i + 0.5);
      ctx.stroke();
    }
  };
  drawGrid(32, isLight ? 'rgba(71, 85, 105, 0.07)' : 'rgba(148, 163, 184, 0.065)', 1);
  drawGrid(128, isLight ? 'rgba(71, 85, 105, 0.14)' : 'rgba(148, 163, 184, 0.13)', 1.2);

  // Subtle concentric architectural site rings
  ctx.strokeStyle = isLight ? 'rgba(100, 116, 139, 0.13)' : 'rgba(148, 163, 184, 0.12)';
  ctx.lineWidth = 1.2;
  [210, 340, 460].forEach((r) => {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  });

  ctx.restore();

  const tex = new THREE.CanvasTexture(cvs);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generate a lightweight procedural PMREM environment map for crisp PBR reflections
 * on glass windows, metallic handles, appliances, and smooth surfaces.
 */
export function createStudioEnvMap(renderer, theme, sunElevation = 45) {
  if (!renderer || typeof THREE.PMREMGenerator !== 'function') return null;
  try {
    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader?.();

    const envScene = new THREE.Scene();
    const isLight = theme === 'light';
    const isNight = !isLight && sunElevation < -4;
    const isSunset = !isLight && sunElevation >= -4 && sunElevation <= 12;

    const skyColor = isLight ? 0xe0f2fe : isSunset ? 0xfb923c : isNight ? 0x1e3a5f : 0x60a5fa;
    const groundColor = isLight ? 0xcbd5e1 : isNight ? 0x0f172a : 0x1e293b;
    envScene.background = new THREE.Color(isLight ? 0xe2e8f0 : isNight ? 0x0b1324 : 0x1b2c44);

    // Bright overhead sky dome panel + warm sun reflection panel for crisp glass highlights
    const topLight = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 24),
      new THREE.MeshBasicMaterial({ color: skyColor, side: THREE.DoubleSide })
    );
    topLight.position.set(0, 12, 0);
    topLight.rotation.x = Math.PI / 2;
    envScene.add(topLight);

    const sunPanel = new THREE.Mesh(
      new THREE.CircleGeometry(4.5, 24),
      new THREE.MeshBasicMaterial({
        color: isSunset ? 0xfdba74 : isNight ? 0x93c5fd : 0xffffff,
        side: THREE.DoubleSide,
      })
    );
    sunPanel.position.set(10, 8, 8);
    sunPanel.lookAt(0, 0, 0);
    envScene.add(sunPanel);

    const rimPanel = new THREE.Mesh(
      new THREE.PlaneGeometry(18, 6),
      new THREE.MeshBasicMaterial({ color: isLight ? 0xf8fafc : 0x38bdf8, side: THREE.DoubleSide })
    );
    rimPanel.position.set(-12, 4, -8);
    rimPanel.lookAt(0, 0, 0);
    envScene.add(rimPanel);

    const floorBounce = new THREE.Mesh(
      new THREE.PlaneGeometry(30, 30),
      new THREE.MeshBasicMaterial({ color: groundColor, side: THREE.DoubleSide })
    );
    floorBounce.position.set(0, -10, 0);
    floorBounce.rotation.x = -Math.PI / 2;
    envScene.add(floorBounce);

    const rt = pmrem.fromScene(envScene, 0.04);
    pmrem.dispose();
    return rt;
  } catch {
    return null;
  }
}

/**
 * Build subtle architectural surroundings outside the floorplan:
 * - Grounded stepped foundation plinth beneath the rooms
 * - Subtle garden/patio border apron + stylized perimeter greenery well outside the lot
 */
export function buildExteriorSurroundings(view) {
  if (!view.scene || !view.modelBounds) return;

  if (view.exteriorGroup) {
    view.exteriorGroup.traverse((child) => {
      if (child.isMesh) {
        child.geometry?.dispose?.();
        if (Array.isArray(child.material)) child.material.forEach((m) => m?.dispose?.());
        else child.material?.dispose?.();
      }
    });
    view.scene.remove(view.exteriorGroup);
    view.exteriorGroup = null;
  }

  const isLight = view.theme === 'light';
  const isHeatmap = view.viewSubMode === 'heatmap';
  const { width, depth } = view.modelBounds;
  const padX = Math.max(90, width * 0.12);
  const padZ = Math.max(90, depth * 0.12);
  const plinthW = width + padX * 2;
  const plinthD = depth + padZ * 2;

  const group = new THREE.Group();
  group.userData = { type: 'exterior-surroundings' };

  // 1. Stepped architectural concrete plinth grounding the entire floorplan
  const plinthH = 14;
  const plinthMat = new THREE.MeshStandardMaterial({
    color: isLight ? 0xdbe3ec : 0x1e293b,
    roughness: 0.86,
    metalness: 0.06,
  });
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(plinthW, plinthH, plinthD), plinthMat);
  plinth.position.set(0, -DIMENSIONS.FLOOR_THICKNESS - plinthH / 2 + 1, 0);
  plinth.receiveShadow = true;
  group.add(plinth);

  // Crisp subtle edge trim around the plinth
  const trimMat = new THREE.MeshStandardMaterial({
    color: isLight ? 0x94a3b8 : 0x334155,
    roughness: 0.6,
    metalness: 0.18,
  });
  const trim = new THREE.Mesh(new THREE.BoxGeometry(plinthW + 10, 2.5, plinthD + 10), trimMat);
  trim.position.set(0, -DIMENSIONS.FLOOR_THICKNESS - plinthH + 1.2, 0);
  trim.receiveShadow = true;
  group.add(trim);

  // 2. Subtle landscaped exterior lawn apron & stylized trees well outside the plinth (hidden in heatmap mode)
  if (!isHeatmap) {
    const lawnW = plinthW + 260;
    const lawnD = plinthD + 260;
    const lawnMat = new THREE.MeshStandardMaterial({
      color: isLight ? 0xc7dcc6 : 0x182b29,
      roughness: 0.94,
      metalness: 0.0,
    });
    const lawn = new THREE.Mesh(new THREE.BoxGeometry(lawnW, 2, lawnD), lawnMat);
    lawn.position.set(0, -DIMENSIONS.FLOOR_THICKNESS - plinthH - 0.5, 0);
    lawn.receiveShadow = true;
    group.add(lawn);

    // Subtle low-poly architectural trees/shrubs framing the outer corners of the lot
    const trunkMat = new THREE.MeshStandardMaterial({ color: isLight ? 0x78563a : 0x473527, roughness: 0.9 });
    const leafMatA = new THREE.MeshStandardMaterial({ color: isLight ? 0x4d8b55 : 0x1e4d3b, roughness: 0.85 });
    const leafMatB = new THREE.MeshStandardMaterial({ color: isLight ? 0x65a36a : 0x28634a, roughness: 0.85 });
    const baseY = -DIMENSIONS.FLOOR_THICKNESS - plinthH + 0.5;

    const cornerOffsets = [
      [-plinthW / 2 - 85, -plinthD / 2 - 75, 1.0],
      [plinthW / 2 + 85, -plinthD / 2 - 70, 0.85],
      [-plinthW / 2 - 90, plinthD / 2 + 75, 0.78],
      [plinthW / 2 + 90, plinthD / 2 + 80, 0.92],
      [-plinthW / 2 - 95, 0, 0.65],
      [plinthW / 2 + 95, -depth * 0.15, 0.7],
    ];

    cornerOffsets.forEach(([tx, tz, s], idx) => {
      const tree = new THREE.Group();
      tree.position.set(tx, baseY, tz);
      const trunkH = 55 * s;
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(4 * s, 6.5 * s, trunkH, 7), trunkMat);
      trunk.position.y = trunkH / 2;
      trunk.castShadow = false;
      tree.add(trunk);

      const canopy1 = new THREE.Mesh(new THREE.DodecahedronGeometry(34 * s, 1), idx % 2 === 0 ? leafMatA : leafMatB);
      canopy1.position.y = trunkH + 22 * s;
      canopy1.scale.set(1, 0.88, 1);
      canopy1.receiveShadow = true;
      tree.add(canopy1);

      const shrub = new THREE.Mesh(new THREE.DodecahedronGeometry(16 * s, 0), leafMatB);
      shrub.position.set(22 * s * (idx % 2 === 0 ? 1 : -1), 10 * s, 14 * s);
      shrub.scale.set(1.2, 0.7, 1.1);
      tree.add(shrub);

      group.add(tree);
    });
  }

  view.exteriorGroup = group;
  view.scene.add(group);
}

/**
 * Apply theme colors to existing scene objects (background, ground, walls).
 *
 * @param {object} view - FloorplanView3D instance
 */
export function updateThemeColors(view) {
  if (!view.scene) return;
  const c = getThemeColors(view.theme);
  const sunEl = view.hass?.states?.['sun.sun']?.attributes?.elevation;
  const el = typeof sunEl === 'number' && Number.isFinite(sunEl) ? sunEl : 45;

  const newBg = createBackdropTexture(view.theme, el);
  if (newBg) {
    if (view.scene.background?.isTexture) view.scene.background.dispose();
    view.scene.background = newBg;
  } else {
    view.scene.background = new THREE.Color(c.background);
  }

  // Smooth horizon fog matching backdrop edge
  const fogHex = getBackdropEdgeColor(view.theme, el);
  if (view.scene.fog) {
    view.scene.fog.color.setHex(fogHex);
  } else {
    view.scene.fog = new THREE.FogExp2(fogHex, 0.00011);
  }

  // Update studio PBR environment map for glass & metallic reflections
  if (view.renderer) {
    const envRT = createStudioEnvMap(view.renderer, view.theme, el);
    if (envRT) {
      view._envMapRT?.dispose?.();
      view._envMapRT = envRT;
      view.scene.environment = envRT.texture;
      if ('environmentIntensity' in view.scene) {
        view.scene.environmentIntensity = view.theme === 'light' ? 0.65 : (el < -4 ? 0.38 : 0.55);
      }
    }
  }

  const isHeatmap = view.viewSubMode === 'heatmap';
  if (!isHeatmap && view.groundMesh) {
    const gridTex = createGroundGridTexture(view.theme, el);
    if (view.groundMesh.material.map) view.groundMesh.material.map.dispose();
    view.groundMesh.material.map = gridTex;
    view.groundMesh.material.color.set(gridTex ? 0xffffff : c.ground);
    view.groundMesh.material.transparent = Boolean(gridTex);
    view.groundMesh.material.needsUpdate = true;
  }

  if (view.modelBounds) {
    buildExteriorSurroundings(view);
  }

  const topCapColor = new THREE.Color(c.wall).multiplyScalar(0.76);
  if (view._wallMaterials) {
    view._wallMaterials.opaque.color.set(c.wall);
    view._wallMaterials.fade.color.set(c.wall);
    if (view._wallMaterials.frontCutaway) view._wallMaterials.frontCutaway.color.set(c.wall);
    view._wallMaterials.dim.color.set(c.wall);
    view._wallMaterials.inactive.color.set(c.wall);
    view._wallMaterials.capOpaque.color.copy(topCapColor);
    view._wallMaterials.capFade.color.copy(topCapColor);
    if (view._wallMaterials.capFront) view._wallMaterials.capFront.color.copy(topCapColor);
    view._wallMaterials.capDim.color.copy(topCapColor);
  }
  view.requestRender?.();
}

/**
 * Update sun position, ambient light, and hemisphere light based on HA sun entity.
 *
 * @param {object} view - FloorplanView3D instance
 */
export function updateSunPosition(view) {
  if (!view.scene || !view.sunLight || !view.ambientLight) return;

  const L = DIMENSIONS.LIGHTS_3D;
  let elevation = L.SUN_DEFAULT_ELEVATION;
  let azimuth = L.SUN_DEFAULT_AZIMUTH;

  const sun = view.hass?.states?.['sun.sun'];
  if (sun?.attributes) {
    if (typeof sun.attributes.elevation === 'number' && Number.isFinite(sun.attributes.elevation)) {
      elevation = sun.attributes.elevation;
    }
    if (typeof sun.attributes.azimuth === 'number' && Number.isFinite(sun.attributes.azimuth)) {
      azimuth = sun.attributes.azimuth;
    }
  }

  const sunColor = new THREE.Color(0xffffff);
  let sunInt = 0.5;
  const ambColor = new THREE.Color(0xffffff);
  let ambInt = 0.25;
  const hemiSky = new THREE.Color(0xffffff);
  const hemiGround = new THREE.Color(0x444444);

  if (elevation > L.ELEVATION_DAY_THRESHOLD) {
    sunColor.setHSL(0.1, 0.14, 0.99);
    sunInt = 1.35;
    ambColor.setHSL(0.58, 0.16, 0.9);
    ambInt = 0.42;
    hemiSky.setHSL(0.58, 0.28, 0.96);
    hemiGround.setHSL(0.58, 0.16, 0.36);
  } else if (elevation > L.ELEVATION_SUNSET_THRESHOLD) {
    sunColor.setHSL(0.07, 0.84, 0.66);
    sunInt = 0.88;
    ambColor.setHSL(0.08, 0.38, 0.6);
    ambInt = 0.34;
    hemiSky.setHSL(0.07, 0.55, 0.68);
    hemiGround.setHSL(0.62, 0.22, 0.25);
  } else {
    // Moonlight blue tint — crisp architectural twilight
    sunColor.setHSL(0.6, 0.48, 0.46);
    sunInt = 0.38;
    ambColor.setHSL(0.62, 0.4, 0.36);
    ambInt = 0.28;
    hemiSky.setHSL(0.61, 0.5, 0.42);
    hemiGround.setHSL(0.63, 0.28, 0.22);
  }

  view.sunLight.color.copy(sunColor);
  view.sunLight.intensity = sunInt;

  view.ambientLight.color.copy(ambColor);
  view.ambientLight.intensity = ambInt;

  view.hemiLight.color.copy(hemiSky);
  view.hemiLight.groundColor.copy(hemiGround);
  view.hemiLight.intensity = ambInt * 1.45;

  // Sculpt shadowed faces & glass edges with a subtle opposing cool/warm fill light
  if (view.fillLight) {
    const isSunset = elevation <= L.ELEVATION_DAY_THRESHOLD && elevation > L.ELEVATION_SUNSET_THRESHOLD;
    const isNight = elevation <= L.ELEVATION_SUNSET_THRESHOLD;
    view.fillLight.color.setHex(isSunset ? 0x93c5fd : isNight ? 0x38bdf8 : 0xdbeafe);
    view.fillLight.intensity = isNight ? 0.22 : isSunset ? 0.32 : 0.42;
  }

  if (view.renderer) {
    view.renderer.toneMappingExposure = elevation <= L.ELEVATION_SUNSET_THRESHOLD ? 1.02 : 1.12;
  }

  const offset = view.config?.north_offset || 0;
  const effectiveAzimuth = azimuth + offset;

  const radAz = THREE.MathUtils.degToRad(effectiveAzimuth);
  const radEl = THREE.MathUtils.degToRad(elevation);
  const dist = L.SUN_DISTANCE;

  const x = dist * Math.cos(radEl) * Math.sin(radAz);
  const z = dist * Math.cos(radEl) * -Math.cos(radAz);
  const y = dist * Math.sin(radEl);

  const t = view.controls?.target || DIMENSIONS.CAMERA_3D.TARGET_DEFAULT;
  const cx = t.x;
  const cz = t.z;

  if (y > 0) {
    view.sunLight.position.set(cx + x, y, cz + z);
    view.sunLight.visible = true;
  } else {
    view.sunLight.visible = elevation > L.ELEVATION_NIGHT_VISIBLE;
    view.sunLight.position.set(cx + x, Math.max(200, Math.abs(y)), cz + z);
  }

  if (view.fillLight) {
    view.fillLight.position.set(cx - x * 0.75, Math.max(320, Math.abs(y) * 0.7), cz - z * 0.75);
  }

  // Fit sun shadow frustum tightly to modelBounds for crisp shadows
  if (view.modelBounds && view.sunLight.shadow?.camera) {
    const halfSpan = Math.max(view.modelBounds.width, view.modelBounds.depth, 400) * 0.75;
    const sc = view.sunLight.shadow.camera;
    if (Math.abs(sc.right - halfSpan) > 20) {
      sc.left = -halfSpan;
      sc.right = halfSpan;
      sc.top = halfSpan;
      sc.bottom = -halfSpan;
      sc.updateProjectionMatrix();
    }
  }

  view.sunLight.target.position.set(cx, 0, cz);
  view.sunLight.target.updateMatrixWorld();
  view.markShadowsDirty?.();
  view.requestRender?.();
}

/**
 * Update entity light states (on/off, sRGB color, brightness, emissive, halo sprite).
 *
 * @param {object} view - FloorplanView3D instance
 */
export function updateLightsState(view) {
  const entities = view.entities ?? view.hass?.states;
  if (!view.config || !entities) return;

  const allConfigEntities = view.showAllFloors && view.allFloors?.length > 1
    ? view.allFloors.flatMap((f) => f.entities || [])
    : view.config.entities || [];

  const E = DIMENSIONS.ENTITIES_3D;
  const isHeatmap = view.viewSubMode === 'heatmap';
  const showLights = !isHeatmap && view.deviceFilters?.light !== false;

  allConfigEntities.forEach((confEnt) => {
    if (confEnt.type !== 'light' || !view.lightsMap[confEnt.entity_id]) return;

    const stateObj = entities[confEnt.entity_id];
    const bundle = view.lightsMap[confEnt.entity_id];
    const isOn = Boolean(stateObj && stateObj.state === 'on');

    // Fluorescent tubes default to a cool white unless HA reports a colour
    const color = new THREE.Color(bundle.type === 'tube' ? 0xf0f9ff : E.LIGHT_COLOR);
    if (stateObj?.attributes?.rgb_color && Array.isArray(stateObj.attributes.rgb_color)) {
      const [r, g, b] = stateObj.attributes.rgb_color;
      color.setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace);
    }

    // Handle brightness: null for non-dimmable on/off HA lights
    const brightness = stateObj?.attributes?.brightness ?? 255;
    const level = Math.max(0, Math.min(1, brightness / 255));

    let maxLightInt = E.MAX_INTENSITY_BULB;
    if (bundle.type === 'spot') maxLightInt = E.MAX_INTENSITY_SPOT;
    if (bundle.type === 'strip' || bundle.type === 'tube') maxLightInt = E.MAX_INTENSITY_STRIP;

    bundle.light.color.copy(color);
    bundle.light.intensity = isOn ? level * maxLightInt : 0;
    bundle.light.visible = showLights && isOn;

    if (isOn) {
      bundle.bulbMesh.material.color.copy(color);
      bundle.bulbMesh.material.emissive.copy(color);
      bundle.bulbMesh.material.emissiveIntensity = Math.max(0.5, level * E.EMISSIVE_INTENSITY_FACTOR);
      if (bundle.glowSprite) {
        bundle.glowSprite.material.color.copy(color);
        bundle.glowSprite.material.opacity = 0.25 + level * 0.45;
        bundle.glowSprite.visible = showLights;
      }
    } else {
      bundle.bulbMesh.material.color.set(THEME.DARK.BACKGROUND);
      bundle.bulbMesh.material.emissive.set(COLORS.BLACK);
      bundle.bulbMesh.material.emissiveIntensity = 0;
      if (bundle.glowSprite) {
        bundle.glowSprite.material.opacity = 0;
        bundle.glowSprite.visible = false;
      }
    }
  });

  // Presence zones (aesthetics of type presence_zone) glow while their sensor is active
  for (const grp of view.meshes || []) {
    if (!grp.userData?.presenceZone) continue;
    const mat = grp.children[0]?.material;
    if (mat) mat.opacity = isEntityActive(entities[grp.userData.entityId]) ? 0.35 : 0.06;
  }

  view.requestRender?.();
}
