/**
 * Unified crisp SVG icon & architectural sprite library for the Visual Editor.
 *
 * Provides:
 * - `uiIcon(name, size)` — Lit SVG templates for toolbar, sidebar, layers & statusbar
 * - `ENTITY_ICON_PATHS` — 24×24 SVG path data reusable in both Lit SVGs and Konva.Path
 * - `ENTITY_COLORS` — Consistent color palette per entity type
 * - `entityIcon(type, size)` — Lit SVG template for an entity type
 * - `furnitureSpriteSvg(type, color, size)` — Lit SVG architectural miniature sprite (48×48)
 * - `furnitureSpriteHtml(type, color, size)` — Raw SVG string for imperative DOM pickers
 * - `entityIconHtml(type, size, color)` — Raw SVG string for imperative DOM pickers
 */

import { svg } from 'lit';
import { unsafeSVG } from 'lit/directives/unsafe-svg.js';

export const ENTITY_COLORS = {
  light: '#fbbf24',
  media: '#ec4899',
  tv: '#38bdf8',
  tv_wall: '#0ea5e9',
  speaker: '#f472b6',
  speaker_ceiling: '#e879f9',
  fan: '#2dd4bf',
  fan_ceiling: '#14b8a6',
  fan_pedestal: '#5eead4',
  ac_wall: '#38bdf8',
  ac_portable: '#7dd3fc',
  alarm: '#ef4444',
  lock: '#f59e0b',
  vacuum: '#818cf8',
  vacuum_dock: '#818cf8',
  projector: '#a78bfa',
  plug: '#84cc16',
  light_spot: '#fbbf24',
  light_strip: '#fbbf24',
  light_tube: '#e0f2fe',
  light_lamp: '#fbbf24',
  climate: '#03a9f4',
  cover: '#fb923c',
  auto_door: '#fb923c',
  auto_gate: '#f97316',
  garage_door: '#ea580c',
  sensor: '#60a5fa',
  motion_sensor: '#38bdf8',
  door_sensor: '#f59e0b',
  camera: '#a78bfa',
  access_point: '#06b6d4',
  desktop_pc: '#6366f1',
  tablet: '#8b5cf6',
  person: '#4ade80',
  switch: '#34d399',
  other: '#9ca3af',
};

/**
 * 24×24 crisp vector icon path data for each Home Assistant entity type.
 * Used in both Lit UI and Konva.Path canvas sprites.
 */
export const ENTITY_ICON_PATHS = {
  light: 'M12 2a7 7 0 0 0-4 12.74V17a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1v-2.26A7 7 0 0 0 12 2zm-2 18h4v1a1 1 0 0 1-1 1h-2a1 1 0 0 1-1-1v-1z',
  light_spot: 'M6 4h12l-2 6H8L6 4zm3 8l-3 8h2l2.5-8H9zm4 0l2.5 8h2l-3-8H13zm-1 0v8h1.5v-8H12z',
  light_strip: 'M3 10h18v4H3v-4zm3-4h2v2H6V6zm5 0h2v2h-2V6zm5 0h2v2h-2V6zM6 16h2v2H6v-2zm5 0h2v2h-2v-2zm5 0h2v2h-2v-2z',
  light_tube: 'M2 10h2v4H2v-4zm18 0h2v4h-2v-4zM5 9.5h14a2.5 2.5 0 0 1 0 5H5a2.5 2.5 0 0 1 0-5z',
  light_lamp: 'M8 2h8l3 8H5l3-8zm3 9h2v9h3v2H8v-2h3v-9z',
  projector: 'M3 8h18a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2v-6a2 2 0 0 1 2-2zm12 2.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM4 11v2h5v-2H4zm5-7h6v3H9V4z',
  plug: 'M6 3h12a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3zm3 6v4h2V9H9zm4 0v4h2V9h-2zm-2 6v2h2v-2h-2z',
  vacuum_dock: 'M4 2h16v5H4V2zm8 7a7 7 0 1 0 0 14 7 7 0 0 0 0-14zm0 3a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3z',
  tv: 'M21 3H3a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h5v2h8v-2h5a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2zm0 14H3V5h18v12z',
  tv_wall: 'M22 4H2a1 1 0 0 0-1 1v13a1 1 0 0 0 1 1h20a1 1 0 0 0 1-1V5a1 1 0 0 0-1-1zm-1 13H3V6h18v11z',
  speaker: 'M17 2H7a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2zm-5 3a2 2 0 1 1 0 4 2 2 0 0 1 0-4zm0 14a4.5 4.5 0 1 1 0-9 4.5 4.5 0 0 1 0 9zm0-6.5a2 2 0 1 0 0 4 2 2 0 0 0 0-4z',
  speaker_ceiling: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 3a7 7 0 1 1 0 14 7 7 0 0 1 0-14zm0 4a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  media: 'M12 3v10.55A4 4 0 1 0 14 17V7h4V3h-6z',
  fan: 'M12 11a1 1 0 1 0 0 2 1 1 0 0 0 0-2zm0-9c2.5 0 4 2 3.2 4.4-.5 1.4-1.4 2.5-2.2 3.3 1.3-.3 2.8-.6 4.2-.2 2.4.7 3.8 2.8 3 5.2-.6 1.8-2.3 2.8-4.2 2.4-1.3-.3-2.4-1.1-3.1-1.9.3 1.3.6 2.8.2 4.2-.7 2.4-2.8 3.8-5.2 3-1.8-.6-2.8-2.3-2.4-4.2.3-1.3 1.1-2.4 1.9-3.1-1.3.3-2.8.6-4.2.2C.8 13.6-.6 11.5.2 9.1c.6-1.8 2.3-2.8 4.2-2.4 1.3.3 2.4 1.1 3.1 1.9-.3-1.3-.6-2.8-.2-4.2C8 2.8 9.8 2 12 2z',
  fan_ceiling: 'M12 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm-9 1h6v2H3v-2zm12 0h6v2h-6v-2zm-4-8h2v6h-2V3zm0 12h2v6h-2v-6z',
  fan_pedestal: 'M12 3a6 6 0 1 0 0 12 6 6 0 0 0 0-12zm-1 13h2v4h4v2H7v-2h4v-4z',
  ac_wall: 'M3 5h18a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zm2 5h14V8H5v2zm2 6l-1 4h2l1-4H7zm4 0v4h2v-4h-2zm4 0l1 4h2l-1-4h-2z',
  ac_portable: 'M6 3h12a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zm2 4v4h8V7H8zm2 7h4v2h-4v-2z',
  alarm: 'M12 2L4 5v6c0 5.5 3.4 10.6 8 12 4.6-1.4 8-6.5 8-12V5l-8-3zm-1 6h2v5h-2V8zm0 7h2v2h-2v-2z',
  lock: 'M18 8h-1V6a5 5 0 0 0-10 0v2H6a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V10a2 2 0 0 0-2-2zM9 6a3 3 0 0 1 6 0v2H9V6zm3 11a2 2 0 1 1 0-4 2 2 0 0 1 0 4z',
  vacuum: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 3a2 2 0 1 1 0 4 2 2 0 0 1 0-4zm0 13a5 5 0 0 1-5-5h10a5 5 0 0 1-5 5z',
  climate: 'M14 14.76V5a2 2 0 1 0-4 0v9.76a4 4 0 1 0 4 0zM12 19a2 2 0 1 1 0-4 2 2 0 0 1 0 4z',
  cover: 'M3 4h18v3H3V4zm1 5h16v2H4V9zm0 4h16v2H4v-2zm0 4h16v2H4v-2zm7 2h2v2h-2v-2z',
  auto_door: 'M3 3h18v3H3V3zm1 4h7v14H4V7zm9 0h7v14h-7V7z',
  auto_gate: 'M2 6h2v12H2V6zm18 0h2v12h-2V6zM5 8h6v2H5V8zm8 0h6v2h-6V8zM5 14h6v2H5v-2zm8 0h6v2h-6v-2z',
  garage_door: 'M22 9L12 2 2 9v11h3v-9h14v9h3V9zM7 13h10v2H7v-2zm0 4h10v2H7v-2z',
  sensor: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zm-7.07-.93A10 10 0 0 0 2 14h2a8 8 0 0 1 2.34-5.66L4.93 7.07zm14.14 0l-1.41 1.41A8 8 0 0 1 20 14h2a10 10 0 0 0-2.93-6.93z',
  motion_sensor: 'M13.5 2.5a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM9.8 8.9L7 21h2.1l1.8-7 2.1 2v5h2v-6.5l-2.1-2 .6-2.5A6.5 6.5 0 0 0 19 13v-2a4.6 4.6 0 0 1-3.5-2l-1-1.6a2 2 0 0 0-1.7-.9L6 8.3V13h2V9.6l1.8-.7z',
  door_sensor: 'M4 3h9v18H4V3zm2 2v14h5V5H6zm9 2h5v10h-5V7zm2 2v6h1V9h-1z',
  camera: 'M17 10.5V7a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-3.5l4 4v-11l-4 4z',
  access_point: 'M12 18a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm-4.95-2.05a7 7 0 0 1 9.9 0l1.42-1.42a9 9 0 0 0-12.74 0l1.42 1.42zm-3.53-3.54a12 12 0 0 1 16.96 0l1.42-1.41a14 14 0 0 0-19.8 0l1.42 1.41z',
  desktop_pc: 'M2 4h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-5v2h3v2H4v-2h3v-2H2a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zm17 0h3a1 1 0 0 1 1 1v15a1 1 0 0 1-1 1h-3V4z',
  tablet: 'M4 3h16a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zm0 2v14h16V5H4z',
  person: 'M12 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8zm-8 17c0-4 3.6-6 8-6s8 2 8 6v1H4v-1z',
  switch: 'M11 2h2v10h-2V2zm4.83 2.17l-1.42 1.42A6 6 0 1 1 9.59 5.6L8.17 4.17a8 8 0 1 0 7.66 0z',
  other: 'M13 2L4 14h7l-1 8 9-12h-7l1-8z',
};

const UI_ICONS = {
  // Navigation / Tools
  select: `<path d="M5 3l14 8-6.5 1.8L10 19 5 3z" fill="currentColor" opacity="0.18"/><path d="M5 3l14 8-6.5 1.8L10 19 5 3z"/>`,
  room: `<polygon points="4,7 14,4 20,10 18,19 6,19" fill="currentColor" opacity="0.16"/><polygon points="4,7 14,4 20,10 18,19 6,19"/><circle cx="4" cy="7" r="1.5" fill="currentColor"/><circle cx="14" cy="4" r="1.5" fill="currentColor"/><circle cx="20" cy="10" r="1.5" fill="currentColor"/><circle cx="18" cy="19" r="1.5" fill="currentColor"/><circle cx="6" cy="19" r="1.5" fill="currentColor"/>`,
  shapeRect: `<rect x="4" y="6" width="16" height="12" rx="1" fill="currentColor" opacity="0.16"/><rect x="4" y="6" width="16" height="12" rx="1"/>`,
  shapeCircle: `<circle cx="12" cy="12" r="8" fill="currentColor" opacity="0.16"/><circle cx="12" cy="12" r="8"/>`,
  shapeEllipse: `<ellipse cx="12" cy="12" rx="9" ry="6" fill="currentColor" opacity="0.16"/><ellipse cx="12" cy="12" rx="9" ry="6"/>`,
  editPoints: `<path d="M4 17l5-10 6 4 5-7"/><rect x="2.5" y="15.5" width="3" height="3" fill="currentColor"/><rect x="7.5" y="5.5" width="3" height="3" fill="currentColor"/><rect x="13.5" y="9.5" width="3" height="3" fill="currentColor"/><rect x="18.5" y="2.5" width="3" height="3" fill="currentColor"/>`,
  door: `<path d="M4 20h16"/><path d="M6 20V5h1V20"/><path d="M7 5l9 4v11"/><path d="M7 19a11 11 0 0 0 10-10" stroke-dasharray="2 2"/>`,
  window: `<rect x="3" y="6" width="18" height="12" rx="1"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="12" y1="6" x2="12" y2="18"/><line x1="6" y1="9" x2="9" y2="9" opacity="0.5"/>`,
  entity: `<circle cx="12" cy="12" r="4" fill="currentColor" opacity="0.25"/><circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.93 4.93l2.12 2.12M16.95 16.95l2.12 2.12M19.07 4.93l-2.12 2.12M7.05 16.95l-2.12 2.12"/>`,
  furniture: `<rect x="4" y="10" width="16" height="7" rx="2" fill="currentColor" opacity="0.18"/><rect x="4" y="10" width="16" height="7" rx="2"/><path d="M6 10V7a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v3"/><line x1="6" y1="17" x2="6" y2="20"/><line x1="18" y1="17" x2="18" y2="20"/>`,

  // History & Edit actions
  undo: `<path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>`,
  redo: `<path d="M15 14l5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>`,
  duplicate: `<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>`,
  trash: `<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>`,
  close: `<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>`,
  plus: `<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>`,

  // File & Export
  import: `<path d="M12 3v12"/><path d="M7 10l5 5 5-5"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/>`,
  export: `<path d="M12 15V3"/><path d="M7 8l5-5 5 5"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/>`,
  image: `<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="M21 15l-5-5L5 20"/>`,
  fileNew: `<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="12" y1="11" x2="12" y2="17"/><line x1="9" y1="14" x2="15" y2="14"/>`,

  // Grid, Snap, Scale, Floors
  grid: `<rect x="3" y="3" width="18" height="18" rx="1"/><line x1="9" y1="3" x2="9" y2="21"/><line x1="15" y1="3" x2="15" y2="21"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="3" y1="15" x2="21" y2="15"/>`,
  snap: `<path d="M6 15V7a6 6 0 1 1 12 0v8"/><path d="M6 15h4v4H6zM14 15h4v4h-4z"/>`,
  ruler: `<path d="M3 17L17 3l4 4L7 21H3v-4z"/><line x1="9" y1="11" x2="11" y2="13"/><line x1="13" y1="7" x2="15" y2="9"/>`,
  floors: `<polygon points="12 3 2 8.5 12 14 22 8.5 12 3"/><polyline points="2 13.5 12 19 22 13.5"/><polyline points="2 17.5 12 22 22 17.5"/>`,
  eye: `<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>`,
  eyeOff: `<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><line x1="1" y1="1" x2="23" y2="23"/>`,
  lock: `<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>`,
  unlock: `<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 7.6-1.7"/>`,

  // Tabs & Views
  yaml: `<polyline points="8 6 2 12 8 18"/><polyline points="16 6 22 12 16 18"/><line x1="14" y1="4" x2="10" y2="20"/>`,
  cube3d: `<path d="M12 2l9 5v10l-9 5-9-5V7l9-5z"/><polyline points="3 7 12 12 21 7"/><line x1="12" y1="12" x2="12" y2="22"/>`,
  blueprint: `<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h10v10"/><path d="M13 14h8"/>`,
  sprites: `<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><circle cx="17.5" cy="17.5" r="3.5"/>`,

  // Statusbar / Zoom
  zoomIn: `<circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/><line x1="11" y1="8" x2="11" y2="14"/><line x1="8" y1="11" x2="14" y2="11"/>`,
  zoomOut: `<circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/><line x1="8" y1="11" x2="14" y2="11"/>`,
  fit: `<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>`,
  recenter: `<circle cx="12" cy="12" r="3"/><line x1="12" y1="2" x2="12" y2="6"/><line x1="12" y1="18" x2="12" y2="22"/><line x1="2" y1="12" x2="6" y2="12"/><line x1="18" y1="12" x2="22" y2="12"/>`,
  crosshair: `<line x1="12" y1="3" x2="12" y2="21"/><line x1="3" y1="12" x2="21" y2="12"/><circle cx="12" cy="12" r="4"/>`,
  search: `<circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>`,

  // Studio Workspace, Transform & Alignment
  rotateLeft: `<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>`,
  rotateRight: `<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/>`,
  alignLeft: `<line x1="4" y1="3" x2="4" y2="21"/><rect x="7" y="5" width="12" height="5" rx="1"/><rect x="7" y="13" width="8" height="5" rx="1"/>`,
  alignCenterH: `<line x1="12" y1="3" x2="12" y2="21"/><rect x="5" y="5" width="14" height="5" rx="1"/><rect x="8" y="13" width="8" height="5" rx="1"/>`,
  alignRight: `<line x1="20" y1="3" x2="20" y2="21"/><rect x="5" y="5" width="12" height="5" rx="1"/><rect x="9" y="13" width="8" height="5" rx="1"/>`,
  alignTop: `<line x1="3" y1="4" x2="21" y2="4"/><rect x="5" y="7" width="5" height="12" rx="1"/><rect x="13" y="7" width="5" height="8" rx="1"/>`,
  alignCenterV: `<line x1="3" y1="12" x2="21" y2="12"/><rect x="5" y="5" width="5" height="14" rx="1"/><rect x="13" y="8" width="5" height="8" rx="1"/>`,
  alignBottom: `<line x1="3" y1="20" x2="21" y2="20"/><rect x="5" y="5" width="5" height="12" rx="1"/><rect x="13" y="9" width="5" height="8" rx="1"/>`,
  distributeH: `<line x1="3" y1="3" x2="3" y2="21"/><line x1="21" y1="3" x2="21" y2="21"/><rect x="9" y="7" width="6" height="10" rx="1"/>`,
  distributeV: `<line x1="3" y1="3" x2="21" y2="3"/><line x1="3" y1="21" x2="21" y2="21"/><rect x="7" y="9" width="10" height="6" rx="1"/>`,
  group: `<rect x="3" y="3" width="18" height="18" rx="2" stroke-dasharray="3 2"/><rect x="7" y="7" width="5" height="5" rx="1"/><rect x="12" y="12" width="5" height="5" rx="1"/>`,
  ungroup: `<rect x="3" y="3" width="8" height="8" rx="1"/><rect x="13" y="13" width="8" height="8" rx="1"/>`,
  splitView: `<rect x="3" y="4" width="18" height="16" rx="2"/><line x1="12" y1="4" x2="12" y2="20"/>`,
  keyboard: `<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M6 9h.01M10 9h.01M14 9h.01M18 9h.01M6 13h.01M18 13h.01M9 13h6"/>`,
  panelLeft: `<rect x="3" y="4" width="18" height="16" rx="2"/><line x1="9" y1="4" x2="9" y2="20"/>`,
  panelRight: `<rect x="3" y="4" width="18" height="16" rx="2"/><line x1="15" y1="4" x2="15" y2="20"/>`,
  link: `<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>`,
  sparkles: `<path d="M12 3l1.8 4.2L18 9l-4.2 1.8L12 15l-1.8-4.2L6 9l4.2-1.8L12 3z"/><path d="M19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15z"/>`,
  layers: `<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 12 12 17 22 12"/><polyline points="2 17 12 22 22 17"/>`,
  chevronDown: `<polyline points="6 9 12 15 18 9"/>`,
  sliders: `<line x1="4" y1="6" x2="20" y2="6"/><circle cx="9" cy="6" r="2" fill="currentColor"/><line x1="4" y1="12" x2="20" y2="12"/><circle cx="15" cy="12" r="2" fill="currentColor"/><line x1="4" y1="18" x2="20" y2="18"/><circle cx="11" cy="18" r="2" fill="currentColor"/>`,
  home: `<path d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5.5v-6.5h-5V21H4a1 1 0 0 1-1-1v-9.5z"/>`,
  folder: `<path d="M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6z"/>`,
};

/**
 * Render a crisp stroke-based UI SVG icon (Lit TemplateResult).
 */
export function uiIcon(name, size = 18) {
  const inner = UI_ICONS[name] || UI_ICONS.blueprint;
  return svg`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${unsafeSVG(inner)}</svg>`;
}

/**
 * Render a filled entity-type SVG icon (Lit TemplateResult).
 */
export function entityIcon(type, size = 16, color = null) {
  const d = ENTITY_ICON_PATHS[type] || ENTITY_ICON_PATHS.other;
  const fill = color || ENTITY_COLORS[type] || ENTITY_COLORS.other;
  return svg`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="${fill}" aria-hidden="true"><path d="${d}"/></svg>`;
}

/**
 * Raw HTML string for an entity icon (for imperative DOM pickers).
 */
export function entityIconHtml(type, size = 18, color = null) {
  const d = ENTITY_ICON_PATHS[type] || ENTITY_ICON_PATHS.other;
  const fill = color || ENTITY_COLORS[type] || ENTITY_COLORS.other;
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="${fill}" aria-hidden="true"><path d="${d}"/></svg>`;
}

/**
 * Inner SVG markup (viewBox 0 0 48 48) for top-down architectural furniture sprites.
 */
function _furnitureInnerMarkup(type, color = '#8b7355') {
  const c = color || '#8b7355';
  const stroke = 'rgba(255,255,255,0.75)';
  const dark = 'rgba(0,0,0,0.42)';
  const light = 'rgba(255,255,255,0.3)';

  switch (type) {
    case 'sofa':
      return `
        <rect x="4" y="12" width="40" height="24" rx="5" fill="${c}" fill-opacity="0.72" stroke="${stroke}" stroke-width="1.4"/>
        <rect x="6" y="13" width="36" height="7" rx="3" fill="${dark}"/>
        <rect x="5" y="19" width="5" height="16" rx="2" fill="${dark}"/>
        <rect x="38" y="19" width="5" height="16" rx="2" fill="${dark}"/>
        <line x1="18" y1="20" x2="18" y2="35" stroke="${dark}" stroke-width="1.2"/>
        <line x1="30" y1="20" x2="30" y2="35" stroke="${dark}" stroke-width="1.2"/>
      `;
    case 'bed':
      return `
        <rect x="9" y="5" width="30" height="38" rx="3" fill="${c}" fill-opacity="0.72" stroke="${stroke}" stroke-width="1.4"/>
        <rect x="9" y="5" width="30" height="4" rx="1" fill="${dark}"/>
        <rect x="12" y="11" width="11" height="7" rx="2.5" fill="#fff" fill-opacity="0.78"/>
        <rect x="25" y="11" width="11" height="7" rx="2.5" fill="#fff" fill-opacity="0.78"/>
        <path d="M9 22h30v21H9z" fill="${light}"/>
        <line x1="9" y1="22" x2="39" y2="22" stroke="${stroke}" stroke-width="1.2"/>
        <polygon points="39,22 32,22 39,29" fill="${dark}"/>
      `;
    case 'table_round':
      return `
        <circle cx="24" cy="24" r="15" fill="${c}" fill-opacity="0.75" stroke="${stroke}" stroke-width="1.4"/>
        <circle cx="24" cy="24" r="11" fill="none" stroke="${dark}" stroke-width="1"/>
        <circle cx="24" cy="24" r="3" fill="${dark}"/>
        <rect x="20" y="4" width="8" height="3.5" rx="1.5" fill="${light}" stroke="${stroke}" stroke-width="0.9"/>
        <rect x="20" y="40.5" width="8" height="3.5" rx="1.5" fill="${light}" stroke="${stroke}" stroke-width="0.9"/>
        <rect x="4" y="20" width="3.5" height="8" rx="1.5" fill="${light}" stroke="${stroke}" stroke-width="0.9"/>
        <rect x="40.5" y="20" width="3.5" height="8" rx="1.5" fill="${light}" stroke="${stroke}" stroke-width="0.9"/>
      `;
    case 'table_rect':
      return `
        <rect x="10" y="6" width="10" height="3.5" rx="1.5" fill="${light}" stroke="${stroke}" stroke-width="0.8"/>
        <rect x="28" y="6" width="10" height="3.5" rx="1.5" fill="${light}" stroke="${stroke}" stroke-width="0.8"/>
        <rect x="10" y="38.5" width="10" height="3.5" rx="1.5" fill="${light}" stroke="${stroke}" stroke-width="0.8"/>
        <rect x="28" y="38.5" width="10" height="3.5" rx="1.5" fill="${light}" stroke="${stroke}" stroke-width="0.8"/>
        <rect x="6" y="12" width="36" height="24" rx="2.5" fill="${c}" fill-opacity="0.78" stroke="${stroke}" stroke-width="1.4"/>
        <rect x="9" y="15" width="30" height="18" rx="1.5" fill="none" stroke="${dark}" stroke-width="1"/>
      `;
    case 'cabinet_table':
      return `
        <rect x="5" y="12" width="38" height="24" rx="2.5" fill="${c}" fill-opacity="0.82" stroke="${stroke}" stroke-width="1.4"/>
        <rect x="8" y="15" width="32" height="15" rx="1.5" fill="none" stroke="${dark}" stroke-width="1"/>
        <line x1="24" y1="30" x2="24" y2="36" stroke="${dark}" stroke-width="1.4"/>
        <line x1="16" y1="33" x2="21" y2="33" stroke="${stroke}" stroke-width="1.8" stroke-linecap="round"/>
        <line x1="27" y1="33" x2="32" y2="33" stroke="${stroke}" stroke-width="1.8" stroke-linecap="round"/>
      `;
    case 'chair':
      return `
        <rect x="12" y="10" width="24" height="26" rx="5" fill="${c}" fill-opacity="0.72" stroke="${stroke}" stroke-width="1.4"/>
        <rect x="12" y="10" width="24" height="7" rx="3" fill="${dark}"/>
        <rect x="15" y="19" width="18" height="14" rx="3" fill="${light}"/>
      `;
    case 'desk':
      return `
        <rect x="5" y="10" width="38" height="22" rx="2" fill="${c}" fill-opacity="0.75" stroke="${stroke}" stroke-width="1.4"/>
        <rect x="15" y="13" width="18" height="3" rx="1" fill="#1e293b" stroke="${stroke}" stroke-width="0.8"/>
        <rect x="17" y="20" width="12" height="5" rx="1" fill="#cbd5e1" fill-opacity="0.8"/>
        <ellipse cx="34" cy="23" rx="2" ry="3" fill="#cbd5e1" fill-opacity="0.8"/>
        <path d="M18 35a6 6 0 0 1 12 0v3H18v-3z" fill="${light}" stroke="${stroke}" stroke-width="1"/>
      `;
    case 'tv':
      return `
        <rect x="4" y="16" width="40" height="16" rx="2" fill="${c}" fill-opacity="0.75" stroke="${stroke}" stroke-width="1.4"/>
        <rect x="8" y="19" width="32" height="4" rx="1" fill="#0f172a" stroke="#38bdf8" stroke-width="0.9"/>
        <line x1="14" y1="28" x2="34" y2="28" stroke="${dark}" stroke-width="1.5"/>
      `;
    case 'wardrobe':
      return `
        <rect x="5" y="12" width="38" height="24" rx="2" fill="${c}" fill-opacity="0.75" stroke="${stroke}" stroke-width="1.4"/>
        <line x1="24" y1="12" x2="24" y2="36" stroke="${stroke}" stroke-width="1.4"/>
        <line x1="5" y1="12" x2="43" y2="36" stroke="${dark}" stroke-width="1" stroke-dasharray="3 3"/>
        <line x1="21" y1="20" x2="21" y2="28" stroke="${stroke}" stroke-width="1.8"/>
        <line x1="27" y1="20" x2="27" y2="28" stroke="${stroke}" stroke-width="1.8"/>
      `;
    case 'kitchen_counter':
      return `
        <rect x="4" y="13" width="40" height="22" rx="2" fill="${c}" fill-opacity="0.72" stroke="${stroke}" stroke-width="1.4"/>
        <rect x="4" y="13" width="40" height="3" fill="${dark}"/>
        <rect x="8" y="19" width="11" height="12" rx="2" fill="#e0f2fe" fill-opacity="0.6" stroke="${dark}" stroke-width="1"/>
        <rect x="21" y="19" width="9" height="12" rx="2" fill="#e0f2fe" fill-opacity="0.45" stroke="${dark}" stroke-width="1"/>
        <circle cx="13.5" cy="25" r="1.5" fill="${dark}"/>
        <line x1="34" y1="19" x2="34" y2="31" stroke="${dark}" stroke-width="1"/>
        <line x1="37" y1="19" x2="37" y2="31" stroke="${dark}" stroke-width="1"/>
        <line x1="40" y1="19" x2="40" y2="31" stroke="${dark}" stroke-width="1"/>
      `;
    case 'stove':
      return `
        <rect x="8" y="8" width="32" height="32" rx="3" fill="${c}" fill-opacity="0.78" stroke="${stroke}" stroke-width="1.4"/>
        <circle cx="17" cy="17" r="5" fill="#1e293b" stroke="${stroke}" stroke-width="1.1"/>
        <circle cx="31" cy="17" r="4" fill="#1e293b" stroke="${stroke}" stroke-width="1.1"/>
        <circle cx="17" cy="29" r="4" fill="#1e293b" stroke="${stroke}" stroke-width="1.1"/>
        <circle cx="31" cy="29" r="5" fill="#1e293b" stroke="${stroke}" stroke-width="1.1"/>
        <line x1="11" y1="37" x2="37" y2="37" stroke="${stroke}" stroke-width="1.8"/>
      `;
    case 'fridge':
      return `
        <rect x="10" y="8" width="28" height="32" rx="3" fill="${c}" fill-opacity="0.8" stroke="${stroke}" stroke-width="1.4"/>
        <line x1="10" y1="36" x2="38" y2="36" stroke="${dark}" stroke-width="2"/>
        <rect x="13" y="38" width="9" height="2" rx="1" fill="${stroke}"/>
        <line x1="18" y1="15" x2="30" y2="15" stroke="${dark}" stroke-width="1.2"/>
        <line x1="24" y1="11" x2="24" y2="19" stroke="${dark}" stroke-width="1.2"/>
      `;
    case 'washer':
      return `
        <rect x="9" y="9" width="30" height="30" rx="3" fill="${c}" fill-opacity="0.8" stroke="${stroke}" stroke-width="1.4"/>
        <circle cx="24" cy="25" r="9" fill="#0f172a" fill-opacity="0.45" stroke="${stroke}" stroke-width="1.4"/>
        <circle cx="24" cy="25" r="5.5" fill="#38bdf8" fill-opacity="0.35"/>
        <rect x="12" y="12" width="8" height="3" rx="1" fill="${dark}"/>
        <circle cx="33" cy="13.5" r="2" fill="${dark}"/>
      `;
    case 'bathtub':
      return `
        <rect x="11" y="5" width="26" height="38" rx="4" fill="${c}" fill-opacity="0.78" stroke="${stroke}" stroke-width="1.4"/>
        <rect x="15" y="9" width="18" height="30" rx="8" fill="#e0f2fe" fill-opacity="0.7" stroke="${dark}" stroke-width="1.1"/>
        <circle cx="24" cy="14" r="2" fill="${dark}"/>
        <rect x="21" y="6" width="6" height="3.5" rx="1" fill="#64748b"/>
      `;
    case 'shower':
      return `
        <rect x="8" y="8" width="32" height="32" rx="3" fill="${c}" fill-opacity="0.55" stroke="${stroke}" stroke-width="1.5"/>
        <line x1="8" y1="8" x2="40" y2="40" stroke="${dark}" stroke-width="0.9" stroke-dasharray="3 2"/>
        <line x1="40" y1="8" x2="8" y2="40" stroke="${dark}" stroke-width="0.9" stroke-dasharray="3 2"/>
        <circle cx="24" cy="24" r="3" fill="${dark}" stroke="${stroke}" stroke-width="1"/>
        <circle cx="15" cy="15" r="3.5" fill="none" stroke="${stroke}" stroke-width="1.3"/>
      `;
    case 'toilet':
      return `
        <rect x="14" y="6" width="20" height="10" rx="2" fill="${c}" fill-opacity="0.88" stroke="${stroke}" stroke-width="1.4"/>
        <circle cx="24" cy="11" r="2" fill="${dark}"/>
        <ellipse cx="24" cy="29" rx="10" ry="13" fill="${c}" fill-opacity="0.78" stroke="${stroke}" stroke-width="1.4"/>
        <ellipse cx="24" cy="30" rx="6.5" ry="9" fill="#e0f2fe" fill-opacity="0.5" stroke="${dark}" stroke-width="1"/>
      `;
    case 'sink':
      return `
        <rect x="8" y="10" width="32" height="28" rx="3" fill="${c}" fill-opacity="0.8" stroke="${stroke}" stroke-width="1.4"/>
        <ellipse cx="24" cy="25" rx="11" ry="9" fill="#e0f2fe" fill-opacity="0.65" stroke="${dark}" stroke-width="1.1"/>
        <circle cx="24" cy="25" r="2" fill="${dark}"/>
        <rect x="22.5" y="12" width="3" height="6" rx="1" fill="#64748b"/>
      `;
    case 'stairs':
      return `
        <rect x="11" y="5" width="26" height="38" rx="1.5" fill="${c}" fill-opacity="0.65" stroke="${stroke}" stroke-width="1.4"/>
        <line x1="11" y1="12" x2="37" y2="12" stroke="${dark}" stroke-width="1.2"/>
        <line x1="11" y1="18" x2="37" y2="18" stroke="${dark}" stroke-width="1.2"/>
        <line x1="11" y1="24" x2="37" y2="24" stroke="${dark}" stroke-width="1.2"/>
        <line x1="11" y1="30" x2="37" y2="30" stroke="${dark}" stroke-width="1.2"/>
        <line x1="11" y1="36" x2="37" y2="36" stroke="${dark}" stroke-width="1.2"/>
        <line x1="24" y1="39" x2="24" y2="10" stroke="${stroke}" stroke-width="1.8"/>
        <polyline points="19,15 24,9 29,15" fill="none" stroke="${stroke}" stroke-width="1.8"/>
      `;
    case 'plant':
      return `
        <circle cx="24" cy="24" r="16" fill="${c}" fill-opacity="0.35" stroke="${stroke}" stroke-width="1.2"/>
        <ellipse cx="24" cy="14" rx="4.5" ry="9" fill="#4ade80" fill-opacity="0.72"/>
        <ellipse cx="24" cy="34" rx="4.5" ry="9" fill="#22c55e" fill-opacity="0.72"/>
        <ellipse cx="14" cy="24" rx="9" ry="4.5" fill="#22c55e" fill-opacity="0.72"/>
        <ellipse cx="34" cy="24" rx="9" ry="4.5" fill="#4ade80" fill-opacity="0.72"/>
        <circle cx="24" cy="24" r="6" fill="#92400e" stroke="${stroke}" stroke-width="1"/>
      `;
    case 'rug':
      return `
        <rect x="6" y="11" width="36" height="26" rx="3" fill="${c}" fill-opacity="0.58" stroke="${stroke}" stroke-width="1.4" stroke-dasharray="4 2"/>
        <rect x="10" y="15" width="28" height="18" rx="2" fill="none" stroke="${stroke}" stroke-width="1" opacity="0.8"/>
        <polygon points="24,18 30,24 24,30 18,24" fill="${light}" stroke="${stroke}" stroke-width="0.9"/>
      `;
    case 'armchair':
      return `
        <rect x="10" y="10" width="28" height="28" rx="6" fill="${c}" fill-opacity="0.78" stroke="${stroke}" stroke-width="1.4"/>
        <rect x="12" y="11" width="24" height="7" rx="3" fill="${dark}"/>
        <rect x="11" y="17" width="5" height="19" rx="2" fill="${dark}"/>
        <rect x="32" y="17" width="5" height="19" rx="2" fill="${dark}"/>
        <rect x="17" y="19" width="14" height="15" rx="3" fill="${light}"/>
      `;
    case 'coffee_table':
      return `
        <rect x="8" y="14" width="32" height="20" rx="4" fill="${c}" fill-opacity="0.78" stroke="${stroke}" stroke-width="1.4"/>
        <rect x="12" y="18" width="24" height="12" rx="2" fill="none" stroke="${dark}" stroke-width="1"/>
        <rect x="15" y="21" width="7" height="5" rx="1" fill="#f8fafc" fill-opacity="0.75"/>
        <circle cx="30" cy="24" r="2.5" fill="#e0f2fe" stroke="${dark}" stroke-width="0.9"/>
      `;
    case 'bookshelf':
      return `
        <rect x="5" y="15" width="38" height="18" rx="2" fill="${c}" fill-opacity="0.78" stroke="${stroke}" stroke-width="1.4"/>
        <rect x="9" y="18" width="4" height="12" fill="#ef4444" fill-opacity="0.8"/>
        <rect x="14" y="19" width="3" height="11" fill="#3b82f6" fill-opacity="0.8"/>
        <rect x="18" y="18" width="4" height="12" fill="#eab308" fill-opacity="0.8"/>
        <rect x="25" y="19" width="3" height="11" fill="#22c55e" fill-opacity="0.8"/>
        <rect x="29" y="18" width="4" height="12" fill="#a855f7" fill-opacity="0.8"/>
        <rect x="34" y="19" width="5" height="11" fill="#f97316" fill-opacity="0.8"/>
      `;
    case 'fireplace':
      return `
        <rect x="5" y="14" width="38" height="20" rx="2" fill="${c}" fill-opacity="0.82" stroke="${stroke}" stroke-width="1.4"/>
        <rect x="12" y="18" width="24" height="12" rx="2" fill="#0f172a" stroke="${stroke}" stroke-width="1"/>
        <path d="M24 20c3 3 4 5 2 8-1.2 1.2-3 1.2-4 0-2-2.5-1-5 2-8z" fill="#f97316"/>
        <circle cx="24" cy="26" r="2.5" fill="#fde047"/>
      `;
    case 'piano':
      return `
        <rect x="5" y="11" width="38" height="24" rx="2" fill="${c}" fill-opacity="0.9" stroke="${stroke}" stroke-width="1.4"/>
        <rect x="8" y="26" width="32" height="7" rx="1" fill="#f8fafc"/>
        <rect x="11" y="26" width="2.5" height="4" fill="#0f172a"/>
        <rect x="15" y="26" width="2.5" height="4" fill="#0f172a"/>
        <rect x="21" y="26" width="2.5" height="4" fill="#0f172a"/>
        <rect x="25" y="26" width="2.5" height="4" fill="#0f172a"/>
        <rect x="29" y="26" width="2.5" height="4" fill="#0f172a"/>
        <rect x="35" y="26" width="2.5" height="4" fill="#0f172a"/>
      `;
    case 'nightstand':
      return `
        <rect x="11" y="11" width="26" height="26" rx="3" fill="${c}" fill-opacity="0.8" stroke="${stroke}" stroke-width="1.4"/>
        <circle cx="24" cy="22" r="6" fill="#fef08a" fill-opacity="0.85" stroke="${dark}" stroke-width="1"/>
        <circle cx="24" cy="22" r="2" fill="#f59e0b"/>
        <line x1="18" y1="33" x2="30" y2="33" stroke="${stroke}" stroke-width="1.6"/>
      `;
    case 'crib':
      return `
        <rect x="6" y="12" width="36" height="24" rx="3" fill="${c}" fill-opacity="0.72" stroke="${stroke}" stroke-width="1.8"/>
        <rect x="9" y="15" width="30" height="18" rx="2" fill="#e0f2fe" fill-opacity="0.65" stroke="${dark}" stroke-width="1"/>
        <rect x="11" y="18" width="8" height="12" rx="3" fill="#ffffff" fill-opacity="0.85"/>
        <line x1="6" y1="16" x2="6" y2="32" stroke="${stroke}" stroke-width="2" stroke-dasharray="2 2"/>
        <line x1="42" y1="16" x2="42" y2="32" stroke="${stroke}" stroke-width="2" stroke-dasharray="2 2"/>
      `;
    case 'kitchen_island':
      return `
        <rect x="5" y="12" width="38" height="20" rx="2.5" fill="${c}" fill-opacity="0.8" stroke="${stroke}" stroke-width="1.4"/>
        <rect x="9" y="16" width="30" height="12" rx="1.5" fill="none" stroke="${dark}" stroke-width="1"/>
        <circle cx="13" cy="37" r="3.5" fill="${light}" stroke="${stroke}" stroke-width="1.1"/>
        <circle cx="24" cy="37" r="3.5" fill="${light}" stroke="${stroke}" stroke-width="1.1"/>
        <circle cx="35" cy="37" r="3.5" fill="${light}" stroke="${stroke}" stroke-width="1.1"/>
      `;
    case 'dishwasher':
      return `
        <rect x="9" y="9" width="30" height="30" rx="3" fill="${c}" fill-opacity="0.82" stroke="${stroke}" stroke-width="1.4"/>
        <line x1="12" y1="35" x2="36" y2="35" stroke="${dark}" stroke-width="2"/>
        <circle cx="19" cy="21" r="4" fill="none" stroke="${dark}" stroke-width="1.2"/>
        <circle cx="29" cy="21" r="4" fill="none" stroke="${dark}" stroke-width="1.2"/>
        <line x1="15" y1="29" x2="33" y2="29" stroke="#38bdf8" stroke-width="1.4"/>
      `;
    case 'microwave':
      return `
        <rect x="7" y="13" width="34" height="22" rx="2.5" fill="${c}" fill-opacity="0.85" stroke="${stroke}" stroke-width="1.4"/>
        <rect x="10" y="16" width="21" height="16" rx="1.5" fill="#0f172a" stroke="${stroke}" stroke-width="0.9"/>
        <circle cx="20.5" cy="24" r="5" fill="none" stroke="#94a3b8" stroke-width="1" stroke-dasharray="2 2"/>
        <rect x="33" y="17" width="5" height="6" rx="1" fill="#22c55e" fill-opacity="0.7"/>
        <circle cx="35.5" cy="28" r="2" fill="${light}"/>
      `;
    case 'bidet':
      return `
        <rect x="16" y="7" width="16" height="7" rx="2" fill="${c}" fill-opacity="0.88" stroke="${stroke}" stroke-width="1.3"/>
        <ellipse cx="24" cy="28" rx="9.5" ry="12" fill="${c}" fill-opacity="0.78" stroke="${stroke}" stroke-width="1.4"/>
        <ellipse cx="24" cy="28" rx="6" ry="8" fill="#e0f2fe" fill-opacity="0.6" stroke="${dark}" stroke-width="1"/>
        <rect x="22.5" y="12" width="3" height="7" rx="1" fill="#64748b"/>
      `;
    case 'pool':
      return `
        <rect x="4" y="9" width="40" height="30" rx="5" fill="#e2e8f0" fill-opacity="0.55" stroke="${stroke}" stroke-width="1.4"/>
        <rect x="7" y="12" width="34" height="24" rx="3" fill="${c}" fill-opacity="0.82" stroke="#7dd3fc" stroke-width="1.2"/>
        <path d="M11 19q4-2 8 0t8 0t8 0" stroke="#e0f2fe" stroke-width="1.2" opacity="0.8"/>
        <path d="M11 27q4-2 8 0t8 0t8 0" stroke="#e0f2fe" stroke-width="1.2" opacity="0.8"/>
        <line x1="36" y1="12" x2="36" y2="18" stroke="#f8fafc" stroke-width="1.5"/>
        <line x1="39" y1="12" x2="39" y2="18" stroke="#f8fafc" stroke-width="1.5"/>
      `;
    case 'tree':
      return `
        <circle cx="24" cy="24" r="17" fill="#15803d" fill-opacity="0.75" stroke="${stroke}" stroke-width="1.2"/>
        <circle cx="18" cy="19" r="9" fill="#22c55e" fill-opacity="0.8"/>
        <circle cx="30" cy="21" r="8" fill="#4ade80" fill-opacity="0.75"/>
        <circle cx="24" cy="30" r="8" fill="#16a34a" fill-opacity="0.8"/>
        <circle cx="24" cy="24" r="3.5" fill="#78350f"/>
      `;
    case 'car':
      return `
        <rect x="13" y="5" width="22" height="38" rx="6" fill="${c}" fill-opacity="0.85" stroke="${stroke}" stroke-width="1.4"/>
        <rect x="16" y="13" width="16" height="7" rx="2" fill="#0f172a" stroke="#7dd3fc" stroke-width="0.9"/>
        <rect x="16" y="30" width="16" height="5" rx="1.5" fill="#0f172a" stroke="#7dd3fc" stroke-width="0.8"/>
        <rect x="16" y="20" width="16" height="10" rx="2" fill="${light}"/>
        <rect x="15" y="6" width="5" height="2" rx="1" fill="#fef08a"/>
        <rect x="28" y="6" width="5" height="2" rx="1" fill="#fef08a"/>
        <rect x="15" y="40" width="5" height="2" rx="1" fill="#ef4444"/>
        <rect x="28" y="40" width="5" height="2" rx="1" fill="#ef4444"/>
      `;
    case 'grill':
      return `
        <rect x="6" y="13" width="36" height="22" rx="3" fill="${c}" fill-opacity="0.88" stroke="${stroke}" stroke-width="1.4"/>
        <rect x="12" y="16" width="24" height="16" rx="2" fill="#0f172a" stroke="#f97316" stroke-width="1"/>
        <line x1="16" y1="16" x2="16" y2="32" stroke="#94a3b8" stroke-width="1.1"/>
        <line x1="20" y1="16" x2="20" y2="32" stroke="#94a3b8" stroke-width="1.1"/>
        <line x1="24" y1="16" x2="24" y2="32" stroke="#94a3b8" stroke-width="1.1"/>
        <line x1="28" y1="16" x2="28" y2="32" stroke="#94a3b8" stroke-width="1.1"/>
        <line x1="32" y1="16" x2="32" y2="32" stroke="#94a3b8" stroke-width="1.1"/>
      `;
    case 'recliner':
      return `
        <rect x="10" y="7" width="28" height="34" rx="6" fill="${c}" fill-opacity="0.78" stroke="${stroke}" stroke-width="1.4"/>
        <rect x="12" y="8" width="24" height="8" rx="3" fill="${dark}"/>
        <rect x="11" y="15" width="5" height="17" rx="2" fill="${dark}"/>
        <rect x="32" y="15" width="5" height="17" rx="2" fill="${dark}"/>
        <rect x="15" y="32" width="18" height="7" rx="2" fill="${light}" stroke="${dark}" stroke-width="1"/>
      `;
    case 'bench':
      return `
        <rect x="5" y="16" width="38" height="16" rx="3" fill="${c}" fill-opacity="0.8" stroke="${stroke}" stroke-width="1.4"/>
        <line x1="8" y1="21" x2="40" y2="21" stroke="${dark}" stroke-width="1.1"/>
        <line x1="8" y1="27" x2="40" y2="27" stroke="${dark}" stroke-width="1.1"/>
      `;
    case 'side_table':
      return `
        <circle cx="24" cy="24" r="13" fill="${c}" fill-opacity="0.8" stroke="${stroke}" stroke-width="1.4"/>
        <circle cx="24" cy="24" r="9" fill="none" stroke="${dark}" stroke-width="1"/>
        <circle cx="24" cy="24" r="3" fill="#fef08a" fill-opacity="0.75"/>
      `;
    case 'fridge_double':
      return `
        <rect x="7" y="8" width="34" height="32" rx="3" fill="${c}" fill-opacity="0.84" stroke="${stroke}" stroke-width="1.4"/>
        <line x1="24" y1="8" x2="24" y2="40" stroke="${dark}" stroke-width="1.6"/>
        <line x1="7" y1="36" x2="41" y2="36" stroke="${dark}" stroke-width="2"/>
        <rect x="19" y="18" width="2" height="11" rx="1" fill="#475569"/>
        <rect x="27" y="18" width="2" height="11" rx="1" fill="#475569"/>
      `;
    case 'tv_wall':
      return `
        <rect x="3" y="21" width="42" height="6" rx="1" fill="${c}" fill-opacity="0.9" stroke="${stroke}" stroke-width="1.2"/>
        <line x1="5" y1="29" x2="43" y2="29" stroke="#38bdf8" stroke-width="2" stroke-linecap="round"/>
        <line x1="3" y1="18" x2="45" y2="18" stroke="${dark}" stroke-width="2.5"/>
      `;
    case 'presence_zone':
      return `
        <rect x="5" y="9" width="38" height="30" rx="5" fill="${c}" fill-opacity="0.22" stroke="${c}" stroke-width="1.6" stroke-dasharray="5 3"/>
        <circle cx="24" cy="20" r="4" fill="${c}"/>
        <path d="M17 33a7 7 0 0 1 14 0" fill="${c}" fill-opacity="0.85"/>
        <path d="M33 15a10 10 0 0 1 0 12M36 12a14 14 0 0 1 0 18" stroke="${c}" stroke-width="1.5" stroke-linecap="round" fill="none"/>
      `;
    case 'rug_round':
      return `
        <circle cx="24" cy="24" r="18" fill="${c}" fill-opacity="0.58" stroke="${stroke}" stroke-width="1.4" stroke-dasharray="4 2"/>
        <circle cx="24" cy="24" r="12" fill="none" stroke="${stroke}" stroke-width="1" opacity="0.8"/>
        <circle cx="24" cy="24" r="4" fill="${light}" stroke="${stroke}" stroke-width="0.9"/>
      `;
    case 'kitchen_sink':
      return `
        <rect x="4" y="13" width="40" height="22" rx="2" fill="${c}" fill-opacity="0.72" stroke="${stroke}" stroke-width="1.4"/>
        <rect x="9" y="17" width="14" height="14" rx="3" fill="#e0f2fe" fill-opacity="0.7" stroke="${dark}" stroke-width="1"/>
        <rect x="25" y="17" width="14" height="14" rx="3" fill="#e0f2fe" fill-opacity="0.7" stroke="${dark}" stroke-width="1"/>
        <circle cx="16" cy="24" r="1.4" fill="${dark}"/><circle cx="32" cy="24" r="1.4" fill="${dark}"/>
        <path d="M24 13v4" stroke="${stroke}" stroke-width="2" stroke-linecap="round"/>
      `;
    case 'oven':
      return `
        <rect x="10" y="8" width="28" height="32" rx="2" fill="${c}" fill-opacity="0.8" stroke="${stroke}" stroke-width="1.4"/>
        <rect x="14" y="12" width="20" height="14" rx="2" fill="#0f172a" fill-opacity="0.75" stroke="#fb923c" stroke-width="1"/>
        <line x1="15" y1="30" x2="33" y2="30" stroke="${stroke}" stroke-width="1.8"/>
        <circle cx="17" cy="35" r="1.5" fill="${dark}"/><circle cx="24" cy="35" r="1.5" fill="${dark}"/><circle cx="31" cy="35" r="1.5" fill="${dark}"/>
      `;
    case 'upper_cabinet':
      return `
        <rect x="4" y="17" width="40" height="14" rx="1.5" fill="${c}" fill-opacity="0.55" stroke="${stroke}" stroke-width="1.4" stroke-dasharray="4 2"/>
        <line x1="17.3" y1="17" x2="17.3" y2="31" stroke="${dark}" stroke-width="1.2"/>
        <line x1="30.6" y1="17" x2="30.6" y2="31" stroke="${dark}" stroke-width="1.2"/>
        <line x1="4" y1="17" x2="44" y2="31" stroke="${dark}" stroke-width="0.9" stroke-dasharray="3 3"/>
      `;
    case 'dryer':
      return `
        <rect x="9" y="9" width="30" height="30" rx="3" fill="${c}" fill-opacity="0.82" stroke="${stroke}" stroke-width="1.4"/>
        <circle cx="24" cy="25" r="9" fill="#0f172a" fill-opacity="0.45" stroke="${stroke}" stroke-width="1.4"/>
        <circle cx="24" cy="25" r="5" fill="#fb923c" fill-opacity="0.48"/>
        <rect x="12" y="12" width="10" height="3" rx="1" fill="${dark}"/>
        <circle cx="33" cy="13.5" r="2" fill="#f97316"/>
      `;
    default:
      return `
        <rect x="8" y="8" width="32" height="32" rx="3" fill="${c}" fill-opacity="0.68" stroke="${stroke}" stroke-width="1.4"/>
        <line x1="12" y1="12" x2="36" y2="36" stroke="${dark}" stroke-width="1.2" stroke-dasharray="3 2"/>
        <line x1="36" y1="12" x2="12" y2="36" stroke="${dark}" stroke-width="1.2" stroke-dasharray="3 2"/>
      `;
  }
}

/**
 * Render an architectural top-down furniture sprite (Lit TemplateResult).
 */
export function furnitureSpriteSvg(type, color = '#8b7355', size = 32) {
  return svg`<svg width="${size}" height="${size}" viewBox="0 0 48 48" fill="none" aria-hidden="true">${unsafeSVG(_furnitureInnerMarkup(type, color))}</svg>`;
}

/**
 * Raw HTML string for an architectural top-down furniture sprite.
 */
export function furnitureSpriteHtml(type, color = '#8b7355', size = 32) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 48 48" fill="none" aria-hidden="true">${_furnitureInnerMarkup(type, color)}</svg>`;
}

/**
 * Illustrated 48×48 SVG sprite for Home Assistant smart entities (Catalog, Pickers, Toolbar).
 */
function _entitySpriteMarkup(type) {
  const c = ENTITY_COLORS[type] || ENTITY_COLORS.other;
  switch (type) {
    case 'light':
      return `
        <circle cx="24" cy="22" r="16" fill="${c}" fill-opacity="0.18"/>
        <path d="M24 8a10 10 0 0 0-6 18v3a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2v-3a10 10 0 0 0-6-18z" fill="${c}" stroke="#fef9c3" stroke-width="1.4"/>
        <rect x="20" y="33" width="8" height="3" rx="1.5" fill="#94a3b8"/>
        <path d="M24 3v3M9 12l2.5 1.5M39 12l-2.5 1.5M6 23h3M39 23h3" stroke="#fde047" stroke-width="1.8" stroke-linecap="round"/>
      `;
    case 'tv':
      return `
        <rect x="5" y="10" width="38" height="24" rx="3" fill="#0f172a" stroke="${c}" stroke-width="2"/>
        <rect x="8" y="13" width="32" height="18" rx="1.5" fill="${c}" fill-opacity="0.28"/>
        <path d="M12 27l7-7 5 4 7-8 5 6" stroke="#e0f2fe" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M19 34l-2 5h14l-2-5" fill="#64748b"/>
      `;
    case 'speaker':
      return `
        <rect x="12" y="6" width="24" height="36" rx="5" fill="#1e293b" stroke="${c}" stroke-width="2"/>
        <circle cx="24" cy="15" r="3.5" fill="${c}" fill-opacity="0.75"/>
        <circle cx="24" cy="29" r="7.5" fill="#0f172a" stroke="${c}" stroke-width="1.8"/>
        <circle cx="24" cy="29" r="3" fill="${c}"/>
        <path d="M7 18a8 8 0 0 0 0 12M41 18a8 8 0 0 1 0 12" stroke="${c}" stroke-width="1.6" stroke-linecap="round" opacity="0.7"/>
      `;
    case 'media':
      return `
        <rect x="7" y="9" width="34" height="30" rx="6" fill="#1e293b" stroke="${c}" stroke-width="2"/>
        <polygon points="20,17 32,24 20,31" fill="${c}"/>
        <rect x="11" y="33" width="26" height="2.5" rx="1" fill="#334155"/>
        <rect x="11" y="33" width="15" height="2.5" rx="1" fill="${c}"/>
      `;
    case 'fan':
      return `
        <circle cx="24" cy="24" r="17" fill="#1e293b" stroke="${c}" stroke-width="1.8" stroke-dasharray="4 3"/>
        <ellipse cx="24" cy="14" rx="4.5" ry="8" fill="${c}" fill-opacity="0.82"/>
        <ellipse cx="24" cy="34" rx="4.5" ry="8" fill="${c}" fill-opacity="0.82"/>
        <ellipse cx="14" cy="24" rx="8" ry="4.5" fill="${c}" fill-opacity="0.62"/>
        <ellipse cx="34" cy="24" rx="8" ry="4.5" fill="${c}" fill-opacity="0.62"/>
        <circle cx="24" cy="24" r="4.5" fill="#0f172a" stroke="#e2e8f0" stroke-width="1.5"/>
      `;
    case 'lock':
      return `
        <path d="M16 21v-5a8 8 0 0 1 16 0v5" stroke="${c}" stroke-width="3" stroke-linecap="round"/>
        <rect x="11" y="21" width="26" height="20" rx="4" fill="#1e293b" stroke="${c}" stroke-width="2"/>
        <circle cx="24" cy="29" r="3" fill="${c}"/>
        <rect x="22.8" y="31" width="2.4" height="5" rx="1" fill="${c}"/>
      `;
    case 'vacuum':
      return `
        <circle cx="24" cy="24" r="16" fill="#1e293b" stroke="${c}" stroke-width="2.2"/>
        <circle cx="24" cy="24" r="11" fill="none" stroke="${c}" stroke-width="1.2" opacity="0.5"/>
        <circle cx="24" cy="18" r="3.5" fill="${c}"/>
        <path d="M16 30h16" stroke="#e2e8f0" stroke-width="2" stroke-linecap="round"/>
      `;
    case 'climate':
      return `
        <circle cx="24" cy="24" r="16" fill="#1e293b" stroke="${c}" stroke-width="2"/>
        <path d="M14 29a11 11 0 1 1 20 0" stroke="#f97316" stroke-width="2.6" stroke-linecap="round"/>
        <circle cx="24" cy="25" r="5" fill="${c}" fill-opacity="0.25" stroke="${c}" stroke-width="1.6"/>
        <line x1="24" y1="25" x2="29" y2="19" stroke="#f8fafc" stroke-width="2" stroke-linecap="round"/>
      `;
    case 'camera':
      return `
        <polygon points="34,20 44,14 44,34 34,28" fill="${c}" fill-opacity="0.6" stroke="${c}" stroke-width="1.5"/>
        <rect x="6" y="13" width="28" height="22" rx="4" fill="#1e293b" stroke="${c}" stroke-width="2"/>
        <circle cx="20" cy="24" r="6" fill="#0f172a" stroke="#38bdf8" stroke-width="1.8"/>
        <circle cx="11" cy="18" r="2" fill="#ef4444"/>
      `;
    case 'sensor':
      return `
        <circle cx="24" cy="24" r="6" fill="${c}" stroke="#e0f2fe" stroke-width="1.4"/>
        <path d="M14 15a13 13 0 0 0 0 18M34 15a13 13 0 0 1 0 18" stroke="${c}" stroke-width="2" stroke-linecap="round" opacity="0.8"/>
        <path d="M9 10a20 20 0 0 0 0 28M39 10a20 20 0 0 1 0 28" stroke="${c}" stroke-width="1.6" stroke-linecap="round" opacity="0.45"/>
      `;
    case 'cover':
      return `
        <rect x="8" y="8" width="32" height="32" rx="3" fill="#1e293b" stroke="${c}" stroke-width="2"/>
        <rect x="8" y="8" width="32" height="6" rx="2" fill="${c}"/>
        <line x1="12" y1="19" x2="36" y2="19" stroke="${c}" stroke-width="2.5" stroke-linecap="round"/>
        <line x1="12" y1="25" x2="36" y2="25" stroke="${c}" stroke-width="2.5" stroke-linecap="round"/>
        <line x1="12" y1="31" x2="36" y2="31" stroke="${c}" stroke-width="2.5" stroke-linecap="round"/>
      `;
    case 'switch':
      return `
        <rect x="10" y="7" width="28" height="34" rx="6" fill="#1e293b" stroke="${c}" stroke-width="2"/>
        <rect x="17" y="13" width="14" height="22" rx="7" fill="${c}" fill-opacity="0.25" stroke="${c}" stroke-width="1.5"/>
        <circle cx="24" cy="20" r="5" fill="${c}"/>
      `;
    case 'light_spot':
      return `
        <circle cx="24" cy="24" r="16" fill="${c}" fill-opacity="0.14"/>
        <path d="M14 8h20l-4 12H18L14 8z" fill="#334155" stroke="${c}" stroke-width="1.8"/>
        <path d="M18 20l-8 20h28l-8-20" fill="${c}" fill-opacity="0.35"/>
      `;
    case 'light_strip':
      return `
        <rect x="4" y="20" width="40" height="8" rx="4" fill="#1e293b" stroke="${c}" stroke-width="1.6"/>
        <circle cx="10" cy="24" r="2" fill="${c}"/><circle cx="17" cy="24" r="2" fill="${c}"/><circle cx="24" cy="24" r="2" fill="${c}"/>
        <circle cx="31" cy="24" r="2" fill="${c}"/><circle cx="38" cy="24" r="2" fill="${c}"/>
        <rect x="4" y="14" width="40" height="20" rx="8" fill="${c}" fill-opacity="0.14"/>
      `;
    case 'light_tube':
      return `
        <rect x="4" y="12" width="40" height="24" rx="10" fill="${c}" fill-opacity="0.16"/>
        <rect x="4" y="20" width="3" height="8" rx="1" fill="#94a3b8"/>
        <rect x="41" y="20" width="3" height="8" rx="1" fill="#94a3b8"/>
        <rect x="7" y="20.5" width="34" height="7" rx="3.5" fill="#f8fafc" stroke="#7dd3fc" stroke-width="1.4"/>
      `;
    case 'light_lamp':
      return `
        <circle cx="24" cy="17" r="15" fill="${c}" fill-opacity="0.14"/>
        <path d="M16 6h16l5 14H11L16 6z" fill="${c}" stroke="#fef9c3" stroke-width="1.4"/>
        <rect x="22.8" y="20" width="2.4" height="18" fill="#94a3b8"/>
        <rect x="15" y="38" width="18" height="4" rx="2" fill="#64748b"/>
      `;
    case 'projector':
      return `
        <path d="M30 24l14-10v20z" fill="${c}" fill-opacity="0.22"/>
        <rect x="4" y="15" width="30" height="18" rx="4" fill="#1e293b" stroke="${c}" stroke-width="2"/>
        <circle cx="25" cy="24" r="5.5" fill="#0f172a" stroke="${c}" stroke-width="1.6"/>
        <circle cx="25" cy="24" r="2.2" fill="#e0f2fe"/>
        <rect x="8" y="20" width="9" height="2" rx="1" fill="#475569"/><rect x="8" y="25" width="9" height="2" rx="1" fill="#475569"/>
        <rect x="16" y="8" width="6" height="7" fill="#64748b"/>
      `;
    case 'plug':
      return `
        <rect x="9" y="9" width="30" height="30" rx="7" fill="#f8fafc" stroke="${c}" stroke-width="2"/>
        <circle cx="24" cy="24" r="9" fill="#e2e8f0" stroke="#94a3b8" stroke-width="1.2"/>
        <circle cx="20.5" cy="24" r="1.8" fill="#334155"/><circle cx="27.5" cy="24" r="1.8" fill="#334155"/>
        <circle cx="34" cy="14" r="2" fill="${c}"/>
      `;
    case 'vacuum_dock':
      return `
        <rect x="12" y="4" width="24" height="10" rx="3" fill="#334155" stroke="${c}" stroke-width="1.6"/>
        <circle cx="24" cy="9" r="1.8" fill="#22c55e"/>
        <circle cx="24" cy="29" r="14" fill="#1e293b" stroke="${c}" stroke-width="2.2"/>
        <circle cx="24" cy="24" r="3" fill="${c}"/>
        <path d="M17 34h14" stroke="#e2e8f0" stroke-width="2" stroke-linecap="round"/>
      `;
    case 'tv_wall':
      return `
        <line x1="6" y1="10" x2="42" y2="10" stroke="#64748b" stroke-width="2.5" stroke-linecap="round"/>
        <rect x="6" y="14" width="36" height="22" rx="2.5" fill="#0f172a" stroke="${c}" stroke-width="2"/>
        <rect x="9" y="17" width="30" height="16" rx="1" fill="${c}" fill-opacity="0.32"/>
        <line x1="14" y1="10" x2="14" y2="14" stroke="#94a3b8" stroke-width="2"/>
        <line x1="34" y1="10" x2="34" y2="14" stroke="#94a3b8" stroke-width="2"/>
      `;
    case 'speaker_ceiling':
      return `
        <circle cx="24" cy="24" r="17" fill="#1e293b" stroke="${c}" stroke-width="2"/>
        <circle cx="24" cy="24" r="12" fill="#0f172a" stroke="${c}" stroke-width="1.2" stroke-dasharray="2 2"/>
        <circle cx="24" cy="24" r="6" fill="${c}" fill-opacity="0.35" stroke="${c}" stroke-width="1.5"/>
        <circle cx="24" cy="24" r="2.2" fill="${c}"/>
      `;
    case 'fan_ceiling':
      return `
        <circle cx="24" cy="24" r="5" fill="#1e293b" stroke="${c}" stroke-width="2"/>
        <rect x="21" y="5" width="6" height="14" rx="3" fill="${c}" fill-opacity="0.85"/>
        <rect x="21" y="29" width="6" height="14" rx="3" fill="${c}" fill-opacity="0.85"/>
        <rect x="5" y="21" width="14" height="6" rx="3" fill="${c}" fill-opacity="0.65"/>
        <rect x="29" y="21" width="14" height="6" rx="3" fill="${c}" fill-opacity="0.65"/>
      `;
    case 'fan_pedestal':
      return `
        <circle cx="24" cy="18" r="12" fill="#1e293b" stroke="${c}" stroke-width="2"/>
        <ellipse cx="24" cy="12" rx="3" ry="5" fill="${c}"/>
        <ellipse cx="18" cy="21" rx="5" ry="3" fill="${c}" fill-opacity="0.75"/>
        <ellipse cx="30" cy="21" rx="5" ry="3" fill="${c}" fill-opacity="0.75"/>
        <line x1="24" y1="30" x2="24" y2="40" stroke="#94a3b8" stroke-width="3"/>
        <rect x="15" y="39" width="18" height="4" rx="2" fill="#64748b"/>
      `;
    case 'ac_wall':
      return `
        <rect x="5" y="10" width="38" height="14" rx="3" fill="#e2e8f0" stroke="${c}" stroke-width="2"/>
        <rect x="9" y="18" width="30" height="3" rx="1" fill="#0f172a"/>
        <circle cx="37" cy="14" r="1.8" fill="#22c55e"/>
        <path d="M13 28c-1 4-2 6-3 9M24 28v9M35 28c1 4 2 6 3 9" stroke="${c}" stroke-width="2" stroke-linecap="round"/>
      `;
    case 'ac_portable':
      return `
        <rect x="12" y="7" width="24" height="34" rx="4" fill="#e2e8f0" stroke="${c}" stroke-width="2"/>
        <rect x="16" y="11" width="16" height="9" rx="2" fill="#0f172a"/>
        <line x1="18" y1="14" x2="30" y2="14" stroke="${c}" stroke-width="1.5"/>
        <line x1="18" y1="17" x2="30" y2="17" stroke="${c}" stroke-width="1.5"/>
        <circle cx="24" cy="26" r="2.5" fill="${c}"/>
        <circle cx="16" cy="42" r="2" fill="#475569"/>
        <circle cx="32" cy="42" r="2" fill="#475569"/>
      `;
    case 'alarm':
      return `
        <path d="M24 5L8 11v11c0 10 6.5 18 16 21 9.5-3 16-11 16-21V11L24 5z" fill="#1e293b" stroke="${c}" stroke-width="2.2"/>
        <rect x="22" y="14" width="4" height="12" rx="2" fill="${c}"/>
        <circle cx="24" cy="31" r="2.5" fill="${c}"/>
      `;
    case 'motion_sensor':
      return `
        <circle cx="24" cy="14" r="4" fill="${c}"/>
        <path d="M18 36l4-12 5 4 2 8M15 24l6-4 5 2 5-3" stroke="${c}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M35 12a10 10 0 0 1 0 14" stroke="#7dd3fc" stroke-width="1.8" stroke-linecap="round"/>
      `;
    case 'door_sensor':
      return `
        <rect x="8" y="9" width="15" height="30" rx="3" fill="#1e293b" stroke="${c}" stroke-width="2"/>
        <rect x="27" y="14" width="12" height="20" rx="2.5" fill="#1e293b" stroke="${c}" stroke-width="2"/>
        <circle cx="15.5" cy="16" r="2.2" fill="#22c55e"/>
        <line x1="23" y1="24" x2="27" y2="24" stroke="${c}" stroke-width="2" stroke-dasharray="2 2"/>
      `;
    case 'access_point':
      return `
        <circle cx="24" cy="24" r="16" fill="#f8fafc" stroke="${c}" stroke-width="2.2"/>
        <circle cx="24" cy="24" r="9" fill="none" stroke="${c}" stroke-width="2.2"/>
        <circle cx="24" cy="24" r="3" fill="${c}"/>
      `;
    case 'desktop_pc':
      return `
        <rect x="5" y="10" width="25" height="19" rx="2.5" fill="#0f172a" stroke="${c}" stroke-width="2"/>
        <rect x="8" y="13" width="19" height="13" fill="${c}" fill-opacity="0.3"/>
        <rect x="14" y="29" width="7" height="5" fill="#64748b"/>
        <rect x="10" y="34" width="15" height="3" rx="1" fill="#94a3b8"/>
        <rect x="33" y="9" width="10" height="28" rx="2" fill="#1e293b" stroke="${c}" stroke-width="1.8"/>
        <circle cx="38" cy="15" r="1.8" fill="#22c55e"/>
      `;
    case 'tablet':
      return `
        <rect x="7" y="10" width="34" height="28" rx="4" fill="#1e293b" stroke="${c}" stroke-width="2"/>
        <rect x="11" y="14" width="24" height="20" rx="1.5" fill="${c}" fill-opacity="0.28"/>
        <circle cx="38" cy="24" r="1.6" fill="#e2e8f0"/>
      `;
    case 'person':
      return `
        <circle cx="24" cy="24" r="18" fill="${c}" fill-opacity="0.16" stroke="${c}" stroke-width="1.5" stroke-dasharray="3 3"/>
        <circle cx="24" cy="16" r="6" fill="${c}"/>
        <path d="M12 36c0-6 5.4-10 12-10s12 4 12 10" fill="${c}" fill-opacity="0.85"/>
      `;
    case 'auto_door':
      return `
        <rect x="5" y="8" width="38" height="5" rx="1.5" fill="${c}"/>
        <rect x="7" y="13" width="15" height="27" rx="1" fill="#38bdf8" fill-opacity="0.35" stroke="${c}" stroke-width="1.8"/>
        <rect x="26" y="13" width="15" height="27" rx="1" fill="#38bdf8" fill-opacity="0.35" stroke="${c}" stroke-width="1.8"/>
        <path d="M19 26l-5 0m10 0l5 0" stroke="#f8fafc" stroke-width="2" stroke-linecap="round"/>
      `;
    case 'auto_gate':
      return `
        <rect x="4" y="12" width="4" height="26" rx="1" fill="#64748b"/>
        <rect x="40" y="12" width="4" height="26" rx="1" fill="#64748b"/>
        <rect x="9" y="15" width="14" height="20" fill="none" stroke="${c}" stroke-width="2"/>
        <rect x="25" y="15" width="14" height="20" fill="none" stroke="${c}" stroke-width="2"/>
        <line x1="14" y1="15" x2="14" y2="35" stroke="${c}" stroke-width="1.5"/>
        <line x1="19" y1="15" x2="19" y2="35" stroke="${c}" stroke-width="1.5"/>
        <line x1="29" y1="15" x2="29" y2="35" stroke="${c}" stroke-width="1.5"/>
        <line x1="34" y1="15" x2="34" y2="35" stroke="${c}" stroke-width="1.5"/>
      `;
    case 'garage_door':
      return `
        <path d="M6 19L24 7l18 12v21H6V19z" fill="#1e293b" stroke="${c}" stroke-width="2"/>
        <rect x="11" y="21" width="26" height="19" fill="#0f172a" stroke="${c}" stroke-width="1.5"/>
        <line x1="11" y1="26" x2="37" y2="26" stroke="${c}" stroke-width="1.6"/>
        <line x1="11" y1="31" x2="37" y2="31" stroke="${c}" stroke-width="1.6"/>
        <line x1="11" y1="36" x2="37" y2="36" stroke="${c}" stroke-width="1.6"/>
      `;
    default:
      return `
        <circle cx="24" cy="24" r="15" fill="#1e293b" stroke="${c}" stroke-width="2"/>
        <path d="M26 11L15 26h9l-2 11 11-15h-9l2-11z" fill="${c}"/>
      `;
  }
}

export function entitySpriteSvg(type, size = 34) {
  return svg`<svg width="${size}" height="${size}" viewBox="0 0 48 48" fill="none" aria-hidden="true">${unsafeSVG(_entitySpriteMarkup(type))}</svg>`;
}

export function entitySpriteHtml(type, size = 34) {
  // xmlns lets the same string load as an <img>/data-URL (canvas sprites), not only inline
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 48 48" fill="none" aria-hidden="true">${_entitySpriteMarkup(type)}</svg>`;
}
