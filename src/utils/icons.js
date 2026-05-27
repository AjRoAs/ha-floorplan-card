import { svg } from 'lit';
import { unsafeSVG } from 'lit/directives/unsafe-svg.js';

import lightbulbRaw from '../assets/icons/lightbulb.svg?raw';
import lightbulbOffRaw from '../assets/icons/lightbulb_off.svg?raw';
import coverRaw from '../assets/icons/cover.svg?raw';
import coverOffRaw from '../assets/icons/cover_off.svg?raw';
import thermometerRaw from '../assets/icons/thermometer.svg?raw';
import thermometerOffRaw from '../assets/icons/thermometer_off.svg?raw';
import videoRaw from '../assets/icons/video.svg?raw';
import videoOffRaw from '../assets/icons/video_off.svg?raw';
import shieldRaw from '../assets/icons/shield.svg?raw';
import shieldOffRaw from '../assets/icons/shield_off.svg?raw';
import cubeRaw from '../assets/icons/cube.svg?raw';
import squareRaw from '../assets/icons/square.svg?raw';
import closeRaw from '../assets/icons/close.svg?raw';
import menuRaw from '../assets/icons/menu.svg?raw';
import defaultRaw from '../assets/icons/default.svg?raw';
import defaultOffRaw from '../assets/icons/default_off.svg?raw';
import climateRaw from '../assets/icons/climate.svg?raw';
import climateOffRaw from '../assets/icons/climate_off.svg?raw';

/** @type {Record<string, import('lit').TemplateResult>} */
export const icons = {
  lightbulb: svg`${unsafeSVG(lightbulbRaw)}`,
  lightbulb_off: svg`${unsafeSVG(lightbulbOffRaw)}`,
  cover: svg`${unsafeSVG(coverRaw)}`,
  cover_off: svg`${unsafeSVG(coverOffRaw)}`,
  thermometer: svg`${unsafeSVG(thermometerRaw)}`,
  thermometer_off: svg`${unsafeSVG(thermometerOffRaw)}`,
  climate: svg`${unsafeSVG(climateRaw)}`,
  climate_off: svg`${unsafeSVG(climateOffRaw)}`,
  video: svg`${unsafeSVG(videoRaw)}`,
  video_off: svg`${unsafeSVG(videoOffRaw)}`,
  shield: svg`${unsafeSVG(shieldRaw)}`,
  shield_off: svg`${unsafeSVG(shieldOffRaw)}`,
  cube: svg`${unsafeSVG(cubeRaw)}`,
  square: svg`${unsafeSVG(squareRaw)}`,
  close: svg`${unsafeSVG(closeRaw)}`,
  menu: svg`${unsafeSVG(menuRaw)}`,
  default: svg`${unsafeSVG(defaultRaw)}`,
  default_off: svg`${unsafeSVG(defaultOffRaw)}`,
};

export function getIcon(name, isActive = true) {
    const key = (n) => {
      if (n?.includes('light')) return 'lightbulb';
      if (n?.includes('cover') || n?.includes('blind') || n?.includes('curtain')) return 'cover';
      if (n?.includes('climate')) return 'climate';
      if (n?.includes('temp')) return 'thermometer';
      if (n?.includes('cam')) return 'video';
      if (n?.includes('lock') || n?.includes('security')) return 'shield';
      return 'default';
    };
    const base = key(name);
    return icons[isActive ? base : `${base}_off`] ?? icons[base];
}
