/**
 * LightingManager — Sun position, ambient lighting, entity light states, and theme colors.
 *
 * Extracted from FloorplanView3D to reduce file size.
 * All functions receive the view instance to access shared state.
 */

import * as THREE from 'three';
import { DIMENSIONS, COLORS, THEME } from '../constants.js';

/**
 * Resolve theme color palette based on current theme setting.
 *
 * @param {string} theme - 'dark' or 'light'
 * @returns {{ background: string, ground: string, wall: string, lines: string }}
 */
export function getThemeColors(theme) {
  const isDark = theme !== 'light';
  const t = isDark ? THEME.DARK : THEME.LIGHT;
  return {
    background: t.BACKGROUND,
    ground: t.GROUND,
    wall: t.WALL,
    lines: t.LINES
  };
}

/**
 * Apply theme colors to existing scene objects (background, ground, walls).
 *
 * @param {object} view - FloorplanView3D instance
 */
export function updateThemeColors(view) {
  if (!view.scene) return;
  const c = getThemeColors(view.theme);
  view.scene.background.set(c.background);

  const isHeatmap = view.viewSubMode === 'heatmap';
  if (!isHeatmap && view.groundMesh) {
    view.groundMesh.material.color.set(c.ground);
    view.groundMesh.material.map = null;
    view.groundMesh.material.needsUpdate = true;
  }

  view.meshes.forEach(m => {
    if (m.userData && m.userData.type === 'wall') {
      m.material.color.set(c.wall);
    }
  });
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

  if (view.hass && view.hass.states['sun.sun']) {
    const sun = view.hass.states['sun.sun'];
    elevation = sun.attributes.elevation;
    azimuth = sun.attributes.azimuth;
  }

  let sunColor = new THREE.Color(0xffffff);
  let sunInt = 0.5;
  let ambColor = new THREE.Color(0xffffff);
  let ambInt = 0.2;
  let hemiSky = new THREE.Color(0xffffff);
  let hemiGround = new THREE.Color(0x444444);

  if (elevation > L.ELEVATION_DAY_THRESHOLD) {
    sunColor.setHSL(0.1, 0.05, 1);
    sunInt = 0.8;
    ambColor.setHSL(0.6, 0.1, 0.8);
    ambInt = 0.3;
    hemiSky.setHSL(0.6, 0.2, 0.9);
  } else if (elevation > L.ELEVATION_SUNSET_THRESHOLD) {
    sunColor.setHSL(0.08, 0.8, 0.6);
    sunInt = 0.5;
    ambColor.setHSL(0.05, 0.4, 0.5);
    ambInt = 0.2;
    hemiSky.setHSL(0.05, 0.6, 0.6);
  } else {
    sunColor.setHSL(0.6, 0.4, 0.2);
    sunInt = 0.1;
    ambColor.setHSL(0.65, 0.5, 0.05);
    ambInt = 0.05;
    hemiSky.setHSL(0.66, 0.6, 0.1);
    hemiGround.setHSL(0.66, 0.4, 0.05);
  }

  view.sunLight.color.copy(sunColor);
  view.sunLight.intensity = sunInt;

  view.ambientLight.color.copy(ambColor);
  view.ambientLight.intensity = ambInt;

  view.hemiLight.color.copy(hemiSky);
  view.hemiLight.groundColor.copy(hemiGround);
  view.hemiLight.intensity = ambInt * 1.5;

  const offset = (view.config && view.config.north_offset) ? view.config.north_offset : 0;
  const effectiveAzimuth = azimuth + offset;

  const radAz = THREE.MathUtils.degToRad(effectiveAzimuth);
  const dist = L.SUN_DISTANCE;

  const x = dist * Math.cos(THREE.MathUtils.degToRad(elevation)) * Math.sin(radAz);
  const z = dist * Math.cos(THREE.MathUtils.degToRad(elevation)) * -Math.cos(radAz);
  const y = dist * Math.sin(THREE.MathUtils.degToRad(elevation));

  const t = view.controls?.target || DIMENSIONS.CAMERA_3D.TARGET_DEFAULT;
  const cx = t.x;
  const cz = t.z;

  if (y > 0) {
    view.sunLight.position.set(cx + x, y, cz + z);
    view.sunLight.visible = true;
  } else {
    view.sunLight.visible = (elevation > L.ELEVATION_NIGHT_VISIBLE);
    view.sunLight.position.set(cx + x, y, cz + z);
  }

  view.sunLight.target.position.set(cx, 0, cz);
  view.sunLight.target.updateMatrixWorld();
}

/**
 * Update entity light states (on/off, color, brightness, emissive).
 *
 * @param {object} view - FloorplanView3D instance
 */
export function updateLightsState(view) {
  const entities = view.entities ?? view.hass?.states;
  if (!view.config || !entities) return;

  view.config.entities.forEach(confEnt => {
    if (confEnt.type === 'light' && view.lightsMap[confEnt.entity_id]) {
      const stateObj = entities[confEnt.entity_id];
      const bundle = view.lightsMap[confEnt.entity_id];

      const isOn = stateObj && stateObj.state === 'on';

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

      const E = DIMENSIONS.ENTITIES_3D;
      let maxLightInt = E.MAX_INTENSITY_BULB;
      if (bundle.type === 'spot') maxLightInt = E.MAX_INTENSITY_SPOT;
      if (bundle.type === 'strip') maxLightInt = E.MAX_INTENSITY_STRIP;

      const intensity = isOn ? (brightness / 255) * maxLightInt : 0;

      bundle.light.color.copy(color);
      bundle.light.intensity = intensity;

      if (isOn) {
        bundle.bulbMesh.material.color.copy(color);
        bundle.bulbMesh.material.emissive.copy(color);
        bundle.bulbMesh.material.emissiveIntensity = (brightness / 255) * E.EMISSIVE_INTENSITY_FACTOR;
      } else {
        bundle.bulbMesh.material.color.set(THEME.DARK.BACKGROUND);
        bundle.bulbMesh.material.emissive.set(COLORS.BLACK);
        bundle.bulbMesh.material.emissiveIntensity = 0;
      }
    }
  });
}
