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
 * Build a crisp radial studio sky gradient texture for the 3D scene background.
 * Replaces flat black void with an atmospheric architectural showcase backdrop.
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

  const grad = ctx.createRadialGradient(256, 200, 30, 256, 256, 390);
  if (isLight) {
    grad.addColorStop(0, '#f8fafc');
    grad.addColorStop(0.55, '#e2e8f0');
    grad.addColorStop(1, '#cbd5e1');
  } else if (isSunset) {
    grad.addColorStop(0, '#3b264d');
    grad.addColorStop(0.45, '#22213d');
    grad.addColorStop(1, '#0f1424');
  } else if (isNight) {
    grad.addColorStop(0, '#172542');
    grad.addColorStop(0.55, '#0f172a');
    grad.addColorStop(1, '#070b14');
  } else {
    grad.addColorStop(0, '#24344d');
    grad.addColorStop(0.55, '#172235');
    grad.addColorStop(1, '#0c1322');
  }

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  const tex = new THREE.CanvasTexture(cvs);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Build a subtle architectural blueprint grid texture for the 3D ground plane.
 */
export function createGroundGridTexture(theme) {
  const cvs = document.createElement('canvas');
  cvs.width = 512;
  cvs.height = 512;
  const ctx = cvs.getContext('2d');
  if (!ctx) return null;

  const isLight = theme === 'light';
  // Soft radial fade into backdrop
  const bg = ctx.createRadialGradient(256, 256, 40, 256, 256, 256);
  if (isLight) {
    bg.addColorStop(0, '#e2e8f0');
    bg.addColorStop(0.7, '#d8e1ec');
    bg.addColorStop(1, '#cbd5e1');
  } else {
    bg.addColorStop(0, '#1e2c42');
    bg.addColorStop(0.65, '#162133');
    bg.addColorStop(1, '#0d1524');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle architectural grid lines
  ctx.strokeStyle = isLight ? 'rgba(71, 85, 105, 0.12)' : 'rgba(148, 163, 184, 0.11)';
  ctx.lineWidth = 1;
  const step = 32;
  for (let i = 0; i <= 512; i += step) {
    ctx.beginPath();
    ctx.moveTo(i + 0.5, 0);
    ctx.lineTo(i + 0.5, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i + 0.5);
    ctx.lineTo(512, i + 0.5);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(cvs);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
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

  const isHeatmap = view.viewSubMode === 'heatmap';
  if (!isHeatmap && view.groundMesh) {
    const gridTex = createGroundGridTexture(view.theme);
    if (view.groundMesh.material.map) view.groundMesh.material.map.dispose();
    view.groundMesh.material.map = gridTex;
    view.groundMesh.material.color.set(gridTex ? 0xffffff : c.ground);
    view.groundMesh.material.needsUpdate = true;
  }

  const topCapColor = new THREE.Color(c.wall).multiplyScalar(0.76);
  if (view._wallMaterials) {
    view._wallMaterials.opaque.color.set(c.wall);
    view._wallMaterials.fade.color.set(c.wall);
    view._wallMaterials.dim.color.set(c.wall);
    view._wallMaterials.inactive.color.set(c.wall);
    view._wallMaterials.capOpaque.color.copy(topCapColor);
    view._wallMaterials.capFade.color.copy(topCapColor);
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
    sunColor.setHSL(0.1, 0.12, 0.98);
    sunInt = 1.15;
    ambColor.setHSL(0.6, 0.14, 0.88);
    ambInt = 0.45;
    hemiSky.setHSL(0.58, 0.25, 0.94);
    hemiGround.setHSL(0.6, 0.15, 0.34);
  } else if (elevation > L.ELEVATION_SUNSET_THRESHOLD) {
    sunColor.setHSL(0.08, 0.78, 0.65);
    sunInt = 0.68;
    ambColor.setHSL(0.08, 0.35, 0.58);
    ambInt = 0.32;
    hemiSky.setHSL(0.07, 0.52, 0.65);
    hemiGround.setHSL(0.62, 0.2, 0.24);
  } else {
    // Moonlight blue tint — crisp architectural twilight
    sunColor.setHSL(0.6, 0.45, 0.42);
    sunInt = 0.32;
    ambColor.setHSL(0.62, 0.38, 0.34);
    ambInt = 0.28;
    hemiSky.setHSL(0.61, 0.48, 0.38);
    hemiGround.setHSL(0.63, 0.28, 0.2);
  }

  view.sunLight.color.copy(sunColor);
  view.sunLight.intensity = sunInt;

  view.ambientLight.color.copy(ambColor);
  view.ambientLight.intensity = ambInt;

  view.hemiLight.color.copy(hemiSky);
  view.hemiLight.groundColor.copy(hemiGround);
  view.hemiLight.intensity = ambInt * 1.4;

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
