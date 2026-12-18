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
  tv: svg`<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="currentColor" stroke="none"><path d="M21 3H3a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h5v2h8v-2h5a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2zm0 14H3V5h18v12z"/></svg>`,
  speaker: svg`<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="currentColor" stroke="none"><path d="M17 2H7a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2zm-5 3a2 2 0 1 1 0 4 2 2 0 0 1 0-4zm0 14a4.5 4.5 0 1 1 0-9 4.5 4.5 0 0 1 0 9zm0-6.5a2 2 0 1 0 0 4 2 2 0 0 0 0-4z"/></svg>`,
  media: svg`<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="currentColor" stroke="none"><path d="M12 3v10.55A4 4 0 1 0 14 17V7h4V3h-6z"/></svg>`,
  fan: svg`<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="currentColor" stroke="none"><path d="M12 11a1 1 0 1 0 0 2 1 1 0 0 0 0-2zm0-9c2.5 0 4 2 3.2 4.4-.5 1.4-1.4 2.5-2.2 3.3 1.3-.3 2.8-.6 4.2-.2 2.4.7 3.8 2.8 3 5.2-.6 1.8-2.3 2.8-4.2 2.4-1.3-.3-2.4-1.1-3.1-1.9.3 1.3.6 2.8.2 4.2-.7 2.4-2.8 3.8-5.2 3-1.8-.6-2.8-2.3-2.4-4.2.3-1.3 1.1-2.4 1.9-3.1-1.3.3-2.8.6-4.2.2C.8 13.6-.6 11.5.2 9.1c.6-1.8 2.3-2.8 4.2-2.4 1.3.3 2.4 1.1 3.1 1.9-.3-1.3-.6-2.8-.2-4.2C8 2.8 9.8 2 12 2z"/></svg>`,
  vacuum: svg`<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="currentColor" stroke="none"><path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 3a2 2 0 1 1 0 4 2 2 0 0 1 0-4zm0 13a5 5 0 0 1-5-5h10a5 5 0 0 1-5 5z"/></svg>`,
  ac: svg`<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="currentColor" stroke="none"><path d="M3 5h18a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zm2 5h14V8H5v2zm2 6l-1 4h2l1-4H7zm4 0v4h2v-4h-2zm4 0l1 4h2l-1-4h-2z"/></svg>`,
  motion: svg`<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="currentColor" stroke="none"><circle cx="13.5" cy="4.5" r="2"/><path d="M9.8 8.9L7 21h2.1l1.8-7 2.1 2v5h2v-6.5l-2.1-2 .6-2.5A6.5 6.5 0 0 0 19 13v-2a4.6 4.6 0 0 1-3.5-2l-1-1.6a2 2 0 0 0-1.7-.9c-.3 0-.5.1-.8.1L6 8.3V13h2V9.6l1.8-.7z"/></svg>`,
  door_sensor: svg`<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="currentColor" stroke="none"><path d="M4 3h9v18H4V3zm2 2v14h5V5H6zm9 2h5v10h-5V7zm2 2v6h1V9h-1z"/></svg>`,
  wifi: svg`<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="currentColor" stroke="none"><path d="M12 18a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm-4.95-2.05a7 7 0 0 1 9.9 0l1.42-1.42a9 9 0 0 0-12.74 0l1.42 1.42zm-3.53-3.54a12 12 0 0 1 16.96 0l1.42-1.41a14 14 0 0 0-19.8 0l1.42 1.41z"/></svg>`,
  pc: svg`<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="currentColor" stroke="none"><path d="M2 4h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-5v2h3v2H4v-2h3v-2H2a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zm17 0h3a1 1 0 0 1 1 1v15a1 1 0 0 1-1 1h-3V4z"/></svg>`,
  tablet: svg`<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="currentColor" stroke="none"><path d="M4 3h16a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zm0 2v14h16V5H4zm14 6a1 1 0 1 1 0 2 1 1 0 0 1 0-2z"/></svg>`,
  person: svg`<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="currentColor" stroke="none"><circle cx="12" cy="7" r="4"/><path d="M4 20c0-4 3.6-6 8-6s8 2 8 6v1H4v-1z"/></svg>`,
  garage: svg`<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="currentColor" stroke="none"><path d="M22 9L12 2 2 9v11h3v-9h14v9h3V9zM7 13h10v2H7v-2zm0 4h10v2H7v-2z"/></svg>`,
  projector: svg`<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="currentColor" stroke="none"><path d="M4 8h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-1v1h-2v-1H7v1H5v-1H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2zm11 2.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM5 11v1h4v-1H5zM11 3h2v4h-2V3z"/></svg>`,
  plug: svg`<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="currentColor" stroke="none"><path d="M6 3h12a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3zm3 6a1 1 0 0 0-1 1v3h2v-3a1 1 0 0 0-1-1zm6 0a1 1 0 0 0-1 1v3h2v-3a1 1 0 0 0-1-1zm-3 7a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z"/></svg>`,
  gate: svg`<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="currentColor" stroke="none"><path d="M2 6h2v12H2V6zm18 0h2v12h-2V6zM5 8h6v2H5V8zm8 0h6v2h-6V8zM5 14h6v2H5v-2zm8 0h6v2h-6v-2zM7 6h2v12H7V6zm8 0h2v12h-2V6z"/></svg>`,
};

export function getIcon(name, isActive = true, type = null) {
  const n = (name || '').toLowerCase();
  const t = (type || '').toLowerCase();
  if (t === 'garage_door' || n.includes('garage')) return icons.garage;
  if (t === 'auto_gate' || n.includes('gate') || n.includes('porton')) return icons.gate;
  if (t === 'auto_door') return icons.door_sensor;
  if (t === 'projector' || n.includes('projector') || n.includes('proyector')) return icons.projector;
  if (t === 'plug' || n.includes('plug') || n.includes('enchufe') || n.includes('outlet')) return icons.plug;
  if (t === 'tv' || t === 'tv_wall' || n.includes('tv') || n.includes('television')) return icons.tv;
  if (t === 'speaker' || t === 'speaker_ceiling' || n.includes('speaker') || n.includes('parlante') || n.includes('sonos') || n.includes('homepod') || n.includes('echo')) return icons.speaker;
  if (t === 'media' || t === 'media_player' || n.startsWith('media_player.')) return icons.media;
  if (t === 'fan' || t === 'fan_ceiling' || t === 'fan_pedestal' || n.startsWith('fan.')) return icons.fan;
  if (t === 'vacuum' || t === 'vacuum_dock' || n.startsWith('vacuum.')) return icons.vacuum;
  if (t === 'ac_wall' || t === 'ac_portable') return icons.ac;
  if (t === 'motion_sensor' || n.includes('motion') || n.includes('occupancy')) return icons.motion;
  if (t === 'door_sensor' || n.includes('door') || n.includes('contact')) return icons.door_sensor;
  if (t === 'access_point' || n.includes('wifi') || n.includes('unifi') || n.includes('_ap')) return icons.wifi;
  if (t === 'desktop_pc' || n.includes('desktop') || n.includes('_pc')) return icons.pc;
  if (t === 'tablet' || n.includes('tablet') || n.includes('ipad')) return icons.tablet;
  if (t === 'person' || n.startsWith('person.')) return icons.person;
  if (t === 'alarm' || t === 'lock' || n.includes('lock') || n.includes('alarm') || n.includes('security')) return isActive ? icons.shield : icons.shield_off;

  const key = () => {
    if (t === 'light' || n.includes('light')) return 'lightbulb';
    if (t === 'cover' || n.includes('cover') || n.includes('blind') || n.includes('curtain')) return 'cover';
    if (t === 'climate' || n.includes('climate')) return 'climate';
    if (n.includes('temp')) return 'thermometer';
    if (t === 'camera' || n.includes('cam')) return 'video';
    return 'default';
  };
  const base = key();
  return icons[isActive ? base : `${base}_off`] ?? icons[base];
}
