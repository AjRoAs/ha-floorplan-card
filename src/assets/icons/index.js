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

const _s = (inner, off = false) => svg`<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${unsafeSVG(inner)}${off ? svg`<path d="m2 2 20 20" opacity="0.85"/>` : ''}</svg>`;

const STROKE_DEFS = {
  light_spot: '<path d="M5 4h14l-2.5 6h-9L5 4z"/><path d="M8 14l-2 6"/><path d="M12 14v6"/><path d="M16 14l2 6"/>',
  light_strip: '<rect x="3" y="9" width="18" height="6" rx="2"/><path d="M7 5v1.5M12 5v1.5M17 5v1.5M7 17.5V19M12 17.5V19M17 17.5V19"/>',
  light_tube: '<rect x="5" y="9" width="14" height="6" rx="3"/><path d="M2 10v4M22 10v4"/>',
  light_lamp: '<path d="M8 3h8l3 8H5l3-8z"/><path d="M12 11v10"/><path d="M8 21h8"/>',
  switch: '<path d="M12 2v10"/><path d="M18.4 6.6a9 9 0 1 1-12.77.04"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/><circle cx="12" cy="16" r="1"/>',
  sensor: '<circle cx="12" cy="12" r="2.5"/><path d="M8.5 8.5a5 5 0 0 0 0 7"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M5.6 5.6a9 9 0 0 0 0 12.8"/><path d="M18.4 5.6a9 9 0 0 1 0 12.8"/>',
  tv: '<rect x="2" y="4" width="20" height="13" rx="2"/><path d="M8 21h8"/><path d="M12 17v4"/>',
  tv_wall: '<rect x="2" y="5" width="20" height="14" rx="1.5"/><path d="M6 9h4"/>',
  speaker: '<rect x="6" y="2" width="12" height="20" rx="2"/><circle cx="12" cy="7" r="1.5"/><circle cx="12" cy="15" r="3.5"/>',
  speaker_ceiling: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/>',
  media: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
  fan: '<circle cx="12" cy="12" r="2"/><path d="M12 10C12 6 15 3 17 5s-1 5-3 6"/><path d="M14 12c4 0 7 3 5 5s-5-1-6-3"/><path d="M12 14c0 4-3 7-5 5s1-5 3-6"/><path d="M10 12c-4 0-7-3-5-5s5 1 6 3"/>',
  fan_ceiling: '<circle cx="12" cy="12" r="2"/><path d="M12 3v7"/><path d="M12 14v7"/><path d="M3 12h7"/><path d="M14 12h7"/>',
  fan_pedestal: '<circle cx="12" cy="9" r="6"/><circle cx="12" cy="9" r="1.5"/><path d="M12 15v6"/><path d="M8 21h8"/>',
  vacuum: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="8" r="1.5"/><path d="M7.5 14h9"/>',
  vacuum_dock: '<rect x="5" y="2" width="14" height="4" rx="1"/><circle cx="12" cy="15" r="7"/><circle cx="12" cy="13" r="1.5"/>',
  ac: '<rect x="2" y="4" width="20" height="9" rx="2"/><path d="M6 9h12"/><path d="M7 16l-1 4"/><path d="M12 16v4"/><path d="M17 16l1 4"/>',
  ac_portable: '<rect x="6" y="3" width="12" height="18" rx="2"/><path d="M9 7h6"/><path d="M9 10h6"/><circle cx="12" cy="16" r="1.5"/>',
  motion: '<circle cx="14" cy="4.5" r="2"/><path d="M7 20l2.5-7 3 2.5V20"/><path d="M10 11l2.5-2.5 2.5 2.5 3-1"/><path d="M6 12l2-3"/>',
  door_sensor: '<rect x="4" y="3" width="8" height="18" rx="1"/><rect x="15" y="7" width="5" height="10" rx="1"/><path d="M9 12h.01"/>',
  auto_door: '<path d="M3 4h18"/><rect x="4" y="6" width="7" height="14" rx="1"/><rect x="13" y="6" width="7" height="14" rx="1"/>',
  wifi: '<path d="M5 12.55a11 11 0 0 1 14.08 0"/><path d="M8.53 16.11a6 6 0 0 1 6.95 0"/><circle cx="12" cy="19.5" r="1"/>',
  pc: '<rect x="2" y="4" width="14" height="11" rx="2"/><path d="M6 19h6"/><path d="M9 15v4"/><rect x="18" y="4" width="4" height="15" rx="1"/>',
  tablet: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M12 17h.01"/>',
  person: '<circle cx="12" cy="7" r="4"/><path d="M5 21v-2a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v2"/>',
  garage: '<path d="M3 10l9-7 9 7v11H3V10z"/><path d="M7 21v-8h10v8"/><path d="M7 16h10"/>',
  projector: '<rect x="2" y="8" width="20" height="9" rx="2"/><circle cx="16" cy="12.5" r="2.5"/><path d="M6 12h4"/><path d="M12 4v4"/>',
  plug: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M9 9v3"/><path d="M15 9v3"/><circle cx="12" cy="16" r="1"/>',
  gate: '<path d="M3 6v12"/><path d="M21 6v12"/><rect x="5" y="8" width="6" height="8" rx="1"/><rect x="13" y="8" width="6" height="8" rx="1"/>',
};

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
  ...Object.fromEntries(
    Object.entries(STROKE_DEFS).flatMap(([k, d]) => [
      [k, _s(d, false)],
      [`${k}_off`, _s(d, true)],
    ])
  ),
};

export function getIcon(name, isActive = true, type = null, lightType = null) {
  const n = (name || '').toLowerCase();
  const t = (type || '').toLowerCase();
  const lt = (lightType || '').toLowerCase();

  const resolveKey = () => {
    if (t === 'garage_door' || n.includes('garage')) return 'garage';
    if (t === 'auto_gate' || n.includes('gate') || n.includes('porton')) return 'gate';
    if (t === 'auto_door') return 'auto_door';
    if (t === 'projector' || n.includes('projector') || n.includes('proyector')) return 'projector';
    if (t === 'plug' || n.includes('plug') || n.includes('enchufe') || n.includes('outlet')) return 'plug';
    if (t === 'tv_wall') return 'tv_wall';
    if (t === 'tv' || n.includes('tv') || n.includes('television')) return 'tv';
    if (t === 'speaker_ceiling') return 'speaker_ceiling';
    if (t === 'speaker' || n.includes('speaker') || n.includes('parlante') || n.includes('sonos') || n.includes('homepod') || n.includes('echo')) return 'speaker';
    if (t === 'media' || t === 'media_player' || n.startsWith('media_player.')) return 'media';
    if (t === 'fan_ceiling') return 'fan_ceiling';
    if (t === 'fan_pedestal') return 'fan_pedestal';
    if (t === 'fan' || n.startsWith('fan.')) return 'fan';
    if (t === 'vacuum_dock') return 'vacuum_dock';
    if (t === 'vacuum' || n.startsWith('vacuum.')) return 'vacuum';
    if (t === 'ac_portable') return 'ac_portable';
    if (t === 'ac_wall') return 'ac';
    if (t === 'motion_sensor' || n.includes('motion') || n.includes('occupancy')) return 'motion';
    if (t === 'door_sensor' || n.includes('door') || n.includes('contact')) return 'door_sensor';
    if (t === 'access_point' || n.includes('wifi') || n.includes('unifi') || n.includes('_ap')) return 'wifi';
    if (t === 'desktop_pc' || n.includes('desktop') || n.includes('_pc')) return 'pc';
    if (t === 'tablet' || n.includes('tablet') || n.includes('ipad')) return 'tablet';
    if (t === 'person' || n.startsWith('person.')) return 'person';
    if (t === 'lock' || n.startsWith('lock.') || n.includes('lock')) return 'lock';
    if (t === 'alarm' || n.includes('alarm') || n.includes('security')) return 'shield';
    if (t === 'switch' || n.startsWith('switch.')) return 'switch';
    if (t === 'light_spot' || (t === 'light' && lt === 'spot')) return 'light_spot';
    if (t === 'light_strip' || (t === 'light' && lt === 'strip')) return 'light_strip';
    if (t === 'light_tube' || (t === 'light' && lt === 'tube')) return 'light_tube';
    if (t === 'light_lamp' || (t === 'light' && lt === 'lamp')) return 'light_lamp';
    if (t === 'light' || n.startsWith('light.') || n.includes('light')) return 'lightbulb';
    if (t === 'cover' || n.startsWith('cover.') || n.includes('cover') || n.includes('blind') || n.includes('curtain')) return 'cover';
    if (t === 'climate' || n.startsWith('climate.') || n.includes('climate')) return 'climate';
    if (n.includes('temp')) return 'thermometer';
    if (t === 'camera' || n.startsWith('camera.') || n.includes('cam')) return 'video';
    if (t === 'sensor' || n.startsWith('sensor.') || n.startsWith('binary_sensor.')) return 'sensor';
    return 'default';
  };

  const base = resolveKey();
  return icons[isActive ? base : `${base}_off`] ?? icons[base];
}
