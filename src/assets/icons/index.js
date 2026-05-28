import { svg } from 'lit';
import { unsafeSVG } from 'lit/directives/unsafe-svg.js';

import lightbulbRaw from './lightbulb.svg?raw';
import lightbulbOffRaw from './lightbulb_off.svg?raw';
import coverRaw from './cover.svg?raw';
import coverOffRaw from './cover_off.svg?raw';
import thermometerRaw from './thermometer.svg?raw';
import thermometerOffRaw from './thermometer_off.svg?raw';
import videoRaw from './video.svg?raw';
import videoOffRaw from './video_off.svg?raw';
import shieldRaw from './shield.svg?raw';
import shieldOffRaw from './shield_off.svg?raw';
import cubeRaw from './cube.svg?raw';
import squareRaw from './square.svg?raw';
import closeRaw from './close.svg?raw';
import menuRaw from './menu.svg?raw';
import defaultRaw from './default.svg?raw';
import defaultOffRaw from './default_off.svg?raw';
import climateRaw from './climate.svg?raw';
import climateOffRaw from './climate_off.svg?raw';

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
