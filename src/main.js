import { LitElement, css, html, svg } from "lit";
import "./components/floorplan-view-2d";
import "./components/floorplan-view-pixel";
import { getIcon, icons } from "./utils/icons";
import { resolveConfig, getFloorConfig, getItemEntities, normalizeCardConfig } from "./utils/configResolver";
import { FILTER_TYPES } from "./utils/filterUtils";
import { isEntityActive, isDoorOpen, resolveEntityWorldPosition, getRoomMinBounds } from "./utils/floorplanLogic";
import { HEATMAP_LEGENDS } from "./utils/luts";
import { t, detectLanguage } from "./i18n/index.js";

// Initialize language from browser before customCards registration
detectLanguage();

// Version banner: tells stale browser/HACS caches apart from the installed release
const CARD_VERSION = typeof __CARD_VERSION__ !== 'undefined' ? __CARD_VERSION__ : 'dev';
console.info(
  `%c FLOORPLAN-CARD %c v${CARD_VERSION} `,
  'color: #fff; background: #0f766e; font-weight: 700;',
  'color: #0f766e; background: #ecfeff; font-weight: 700;'
);

const FILTER_META = {
  light:   { color: '#fbbf24', icon: 'light' },
  media:   { color: '#ec4899', icon: 'media' },
  climate: { color: '#38bdf8', icon: 'climate' },
  cover:   { color: '#fb923c', icon: 'cover' },
  sensor:  { color: '#60a5fa', icon: 'sensor' },
  camera:  { color: '#a78bfa', icon: 'camera' },
  switch:  { color: '#34d399', icon: 'switch' },
  other:   { color: '#94a3b8', icon: 'other' },
};

function _uiSvg(kind, size = 14) {
  switch (kind) {
    case 'home':
      return svg`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5L12 3l9 7.5"/><path d="M5 9.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.5"/><path d="M9 21v-6h6v6"/></svg>`;
    case '2d':
      return svg`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h9v10"/><path d="M12 14h9"/></svg>`;
    case '3d':
      return svg`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2l9 5v10l-9 5-9-5V7l9-5z"/><polyline points="3 7 12 12 21 7"/><line x1="12" y1="12" x2="12" y2="22"/></svg>`;
    case 'pixel':
      return svg`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="currentColor"><rect x="3" y="3" width="6" height="6"/><rect x="11" y="3" width="6" height="6" opacity="0.65"/><rect x="3" y="11" width="6" height="6" opacity="0.65"/><rect x="11" y="11" width="6" height="6"/><rect x="17" y="17" width="4" height="4" opacity="0.8"/></svg>`;
    case 'devices':
      return svg`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.93 4.93l2.12 2.12M16.95 16.95l2.12 2.12M2 12h3M19 12h3M4.93 19.07l2.12-2.12M16.95 7.05l2.12-2.12"/></svg>`;
    case 'heatmap':
      return svg`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 14.76V5a2 2 0 1 0-4 0v9.76a4 4 0 1 0 4 0z"/></svg>`;
    case 'filter':
      return svg`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/></svg>`;
    case 'floors':
      return svg`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 3 2 8.5 12 14 22 8.5 12 3"/><polyline points="2 13.5 12 19 22 13.5"/><polyline points="2 17.5 12 22 22 17.5"/></svg>`;
    case 'door':
      return svg`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 21V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17"/><path d="M3 21h18"/><circle cx="13.5" cy="12" r="1" fill="currentColor"/></svg>`;
    case 'light':
      return svg`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a7 7 0 0 0-4 12.74V17a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1v-2.26A7 7 0 0 0 12 2zm-2 18h4v1a1 1 0 0 1-1 1h-2a1 1 0 0 1-1-1v-1z"/></svg>`;
    case 'media':
      return svg`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="currentColor"><path d="M12 3v10.55A4 4 0 1 0 14 17V7h4V3h-6z"/></svg>`;
    case 'standby':
      return svg`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/><line x1="12" y1="3" x2="12" y2="6"/><line x1="12" y1="18" x2="12" y2="21"/><line x1="3" y1="12" x2="6" y2="12"/><line x1="18" y1="12" x2="21" y2="12"/></svg>`;
    case 'climate':
      return svg`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="currentColor"><path d="M14 14.76V5a2 2 0 1 0-4 0v9.76a4 4 0 1 0 4 0z"/></svg>`;
    case 'cover':
      return svg`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="currentColor"><path d="M3 4h18v3H3V4zm1 5h16v2H4V9zm0 4h16v2H4v-2zm0 4h16v2H4v-2z"/></svg>`;
    case 'sensor':
      return svg`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="12" r="3.5"/><path d="M4.93 7.07A10 10 0 0 0 2 14h2a8 8 0 0 1 2.34-5.66L4.93 7.07zm14.14 0l-1.41 1.41A8 8 0 0 1 20 14h2a10 10 0 0 0-2.93-6.93z"/></svg>`;
    case 'camera':
      return svg`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="currentColor"><path d="M17 10.5V7a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-3.5l4 4v-11l-4 4z"/></svg>`;
    case 'switch':
      return svg`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="currentColor"><path d="M11 2h2v10h-2V2zm4.83 2.17l-1.42 1.42A6 6 0 1 1 9.59 5.6L8.17 4.17a8 8 0 1 0 7.66 0z"/></svg>`;
    default:
      return svg`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="currentColor"><path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z"/></svg>`;
  }
}

function _heatmapSensorTypes() {
  return [
    { value: "temperature", label: t('common.sensor.temperature'), short: "°C" },
    { value: "humidity",    label: t('common.sensor.humidity'),    short: "%" },
    { value: "air_quality", label: t('common.sensor.airQuality'),  short: "AQI" },
    { value: "co2",         label: t('common.sensor.co2'),         short: "CO₂" },
  ];
}

export class FloorplanCard extends LitElement {
  static properties = {
    hass: { attribute: false },
    config: { attribute: false },
    selection: { type: Object },
    _viewMode: { state: true },
    _viewSubMode: { state: true },
    _deviceFilters: { state: true },
    _showFiltersBar: { state: true },
    _heatmapSensorType: { state: true },
    _selectedRoom: { state: true },
    _currentFloorIndex: { state: true },
    _showAllFloors: { state: true },
    _view3DReady: { state: true },
    _view3DError: { state: true },
    _standbyMode: { state: true },
    _focusTarget: { state: true },
  };

  static styles = css`
    :host {
      display: block;
      height: 100%;
      --fp-accent: var(--primary-color, #0ea5e9);
      --fp-surface: var(--ha-card-background, var(--card-background-color, #181b20));
      --fp-text: var(--primary-text-color, #f1f5f9);
      --fp-muted: var(--secondary-text-color, #94a3b8);
      --fp-divider: var(--divider-color, rgba(255, 255, 255, 0.09));
      --fp-glass: rgba(15, 23, 42, 0.72);
      --fp-glass-border: rgba(255, 255, 255, 0.12);
    }

    .card {
      font-family: var(--ha-font-family-body, var(--paper-font-body1_-_font-family, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif));
      height: 100%;
      min-height: 360px;
      display: flex;
      flex-direction: column;
      background: var(--fp-surface);
      color: var(--fp-text);
      border-radius: var(--ha-card-border-radius, 14px);
      border: var(--ha-card-border-width, 1px) solid var(--ha-card-border-color, var(--fp-divider));
      overflow: hidden;
      box-shadow: var(--ha-card-box-shadow, 0 8px 28px rgba(0, 0, 0, 0.25));
      position: relative;
      box-sizing: border-box;
    }

    /* ── Header Bar ── */
    .header {
      padding: 10px 14px;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      background: linear-gradient(180deg, rgba(255, 255, 255, 0.04) 0%, rgba(0, 0, 0, 0.08) 100%);
      border-bottom: 1px solid var(--fp-divider);
      z-index: 4;
    }

    .header-left {
      display: flex;
      align-items: center;
      gap: 10px;
      min-width: 0;
      flex-wrap: wrap;
    }

    .brand-icon {
      width: 32px;
      height: 32px;
      border-radius: 10px;
      background: rgba(14, 165, 233, 0.16);
      border: 1px solid rgba(14, 165, 233, 0.3);
      color: var(--fp-accent);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }

    .title-block {
      display: flex;
      flex-direction: column;
      min-width: 0;
    }

    .card-title {
      font-size: 0.94rem;
      font-weight: 650;
      letter-spacing: -0.01em;
      color: var(--fp-text);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      line-height: 1.2;
    }

    /* Live telemetry summary pills */
    .summary-pills {
      display: flex;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
    }

    .stat-pill {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 3px 8px;
      border-radius: 999px;
      background: rgba(148, 163, 184, 0.12);
      border: 1px solid rgba(148, 163, 184, 0.18);
      font-size: 0.72rem;
      font-weight: 600;
      color: var(--fp-text);
      font-variant-numeric: tabular-nums;
      line-height: 1.2;
    }

    .stat-pill.amber {
      background: rgba(251, 191, 36, 0.14);
      border-color: rgba(251, 191, 36, 0.3);
      color: #fbbf24;
    }

    .stat-pill.sky {
      background: rgba(56, 189, 248, 0.14);
      border-color: rgba(56, 189, 248, 0.28);
      color: #38bdf8;
    }

    .stat-pill.orange {
      background: rgba(251, 146, 60, 0.16);
      border-color: rgba(251, 146, 60, 0.32);
      color: #fb923c;
    }

    /* Right segmented controls */
    .header-right {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }

    .segmented {
      display: inline-flex;
      align-items: center;
      background: rgba(128, 128, 128, 0.14);
      border: 1px solid var(--fp-divider);
      border-radius: 10px;
      padding: 3px;
      gap: 2px;
    }

    .seg-btn {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      background: transparent;
      border: none;
      color: var(--fp-muted);
      padding: 5px 10px;
      font-size: 0.78rem;
      font-weight: 500;
      font-family: inherit;
      cursor: pointer;
      border-radius: 7px;
      transition: all 0.16s ease;
      white-space: nowrap;
      line-height: 1;
    }

    .seg-btn:hover:not(.active) {
      color: var(--fp-text);
      background: rgba(255, 255, 255, 0.06);
    }

    .seg-btn.active {
      background: var(--fp-accent);
      color: #fff;
      font-weight: 600;
      box-shadow: 0 2px 8px rgba(14, 165, 233, 0.35);
    }

    .icon-toggle-btn {
      position: relative;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 32px;
      height: 30px;
      border-radius: 9px;
      background: rgba(128, 128, 128, 0.14);
      border: 1px solid var(--fp-divider);
      color: var(--fp-muted);
      cursor: pointer;
      transition: all 0.16s ease;
    }

    .icon-toggle-btn:hover {
      color: var(--fp-text);
      border-color: rgba(148, 163, 184, 0.35);
    }

    .icon-toggle-btn.active {
      background: rgba(14, 165, 233, 0.18);
      border-color: rgba(14, 165, 233, 0.45);
      color: var(--fp-accent);
    }

    .filter-dot {
      position: absolute;
      top: 4px;
      right: 4px;
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: #f59e0b;
    }

    /* ── Main Viewport + Floating Glass Overlays ── */
    .content {
      flex: 1;
      position: relative;
      overflow: hidden;
      min-height: 260px;
    }

    .floating-top-bar {
      position: absolute;
      top: 10px;
      left: 12px;
      right: 12px;
      z-index: 6;
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 8px;
      pointer-events: none;
      flex-wrap: wrap;
    }

    .glass-dock {
      pointer-events: auto;
      display: inline-flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 4px;
      padding: 4px;
      border-radius: 12px;
      background: var(--fp-glass);
      backdrop-filter: blur(12px);
      -webkit-backdrop-filter: blur(12px);
      border: 1px solid var(--fp-glass-border);
      box-shadow: 0 4px 16px rgba(0, 0, 0, 0.28);
    }

    .floor-btn {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      background: transparent;
      border: none;
      color: #cbd5e1;
      padding: 5px 10px;
      border-radius: 8px;
      font-size: 0.75rem;
      font-weight: 500;
      font-family: inherit;
      cursor: pointer;
      transition: all 0.14s;
    }

    .floor-btn:hover { background: rgba(255, 255, 255, 0.08); color: #fff; }
    .floor-btn.active { background: var(--fp-accent); color: #fff; font-weight: 600; }

    .dock-sep {
      width: 1px;
      height: 18px;
      background: rgba(255, 255, 255, 0.14);
      margin: 0 2px;
    }

    /* Modern interactive filter chips */
    .filter-chip {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 4px 9px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.04);
      border: 1px solid transparent;
      color: #94a3b8;
      font-size: 0.73rem;
      font-weight: 500;
      font-family: inherit;
      cursor: pointer;
      transition: all 0.15s ease;
    }

    .filter-chip:hover {
      background: rgba(255, 255, 255, 0.1);
      color: #e2e8f0;
    }

    .filter-chip.active {
      background: color-mix(in srgb, var(--chip-color, #38bdf8) 18%, rgba(15, 23, 42, 0.55));
      border-color: color-mix(in srgb, var(--chip-color, #38bdf8) 45%, transparent);
      color: #f8fafc;
    }

    .filter-chip-icon {
      display: inline-flex;
      color: var(--chip-color, #94a3b8);
      opacity: 0.45;
      transition: opacity 0.15s;
    }

    .filter-chip.active .filter-chip-icon {
      opacity: 1;
    }

    .filter-chip-count {
      font-size: 0.67rem;
      opacity: 0.7;
      font-variant-numeric: tabular-nums;
    }

    /* Heatmap legend */
    .heatmap-legend {
      position: absolute;
      bottom: 12px;
      right: 12px;
      z-index: 8;
      display: flex;
      flex-direction: column;
      gap: 5px;
      padding: 8px 12px;
      border-radius: 12px;
      background: var(--fp-glass);
      backdrop-filter: blur(12px);
      -webkit-backdrop-filter: blur(12px);
      border: 1px solid var(--fp-glass-border);
      color: #f1f5f9;
      font-size: 0.72rem;
      pointer-events: none;
      box-shadow: 0 4px 16px rgba(0, 0, 0, 0.32);
    }

    .heatmap-legend-title {
      font-size: 0.66rem;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: #94a3b8;
      font-weight: 600;
    }

    .heatmap-legend-row {
      display: flex;
      align-items: center;
      gap: 8px;
      font-variant-numeric: tabular-nums;
      font-weight: 600;
    }

    .heatmap-legend-bar {
      width: 110px;
      height: 8px;
      border-radius: 999px;
      box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.35);
    }

    .loading-3d {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 10px;
      height: 100%;
      color: var(--fp-muted);
      font-size: 0.85rem;
    }

    .spinner {
      width: 24px;
      height: 24px;
      border: 2.5px solid rgba(148, 163, 184, 0.25);
      border-top-color: var(--fp-accent);
      border-radius: 50%;
      animation: spin 0.8s linear infinite;
    }

    @keyframes spin {
      to { transform: rotate(360deg); }
    }

    /* ── Modern Frosted-Glass Room Details Drawer ── */
    .details {
      position: absolute;
      top: 10px;
      right: 10px;
      bottom: 10px;
      width: min(320px, calc(100% - 20px));
      background: color-mix(in srgb, var(--fp-surface) 92%, #0f172a);
      backdrop-filter: blur(18px);
      -webkit-backdrop-filter: blur(18px);
      border: 1px solid var(--fp-glass-border);
      border-radius: 14px;
      box-shadow: 0 12px 36px rgba(0, 0, 0, 0.48);
      padding: 14px;
      z-index: 12;
      display: flex;
      flex-direction: column;
      overflow: hidden;
      transform: translateX(calc(100% + 20px));
      opacity: 0;
      transition: transform 0.28s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.2s ease;
      box-sizing: border-box;
    }

    .details.open {
      transform: translateX(0);
      opacity: 1;
    }

    .details-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 10px;
      padding-bottom: 12px;
      margin-bottom: 10px;
      border-bottom: 1px solid var(--fp-divider);
      flex-shrink: 0;
    }

    .room-heading {
      display: flex;
      align-items: center;
      gap: 10px;
      min-width: 0;
    }

    .room-color-dot {
      width: 12px;
      height: 12px;
      border-radius: 4px;
      flex-shrink: 0;
      box-shadow: 0 0 0 2px rgba(255, 255, 255, 0.14);
    }

    .details-header h3 {
      margin: 0;
      font-size: 1rem;
      font-weight: 650;
      line-height: 1.25;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .room-meta {
      display: flex;
      align-items: center;
      gap: 6px;
      margin-top: 4px;
      flex-wrap: wrap;
    }

    .room-chip {
      font-size: 0.7rem;
      font-weight: 600;
      padding: 2px 7px;
      border-radius: 999px;
      background: rgba(148, 163, 184, 0.14);
      color: var(--fp-muted);
      font-variant-numeric: tabular-nums;
    }

    .close-btn {
      background: rgba(148, 163, 184, 0.12);
      border: 1px solid transparent;
      color: var(--fp-muted);
      width: 28px;
      height: 28px;
      border-radius: 8px;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      transition: all 0.15s;
    }

    .close-btn:hover {
      background: rgba(148, 163, 184, 0.24);
      color: var(--fp-text);
    }

    .room-quick-bar {
      display: flex;
      gap: 6px;
      margin-bottom: 10px;
      flex-shrink: 0;
    }

    .quick-action-btn {
      flex: 1;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      padding: 7px 10px;
      border-radius: 9px;
      background: rgba(251, 191, 36, 0.14);
      border: 1px solid rgba(251, 191, 36, 0.3);
      color: #fbbf24;
      font-size: 0.76rem;
      font-weight: 600;
      font-family: inherit;
      cursor: pointer;
      transition: all 0.15s;
    }

    .quick-action-btn:hover {
      background: rgba(251, 191, 36, 0.24);
    }

    .quick-action-btn.off {
      background: rgba(148, 163, 184, 0.12);
      border-color: rgba(148, 163, 184, 0.24);
      color: var(--fp-text);
    }

    .quick-action-btn.off:hover {
      background: rgba(148, 163, 184, 0.22);
    }

    .details-body {
      flex: 1;
      overflow-y: auto;
      padding-right: 2px;
      display: flex;
      flex-direction: column;
      gap: 8px;
      scrollbar-width: thin;
      scrollbar-color: rgba(148, 163, 184, 0.3) transparent;
    }

    /* HA Tile Entity Card */
    .entity-card {
      padding: 10px 11px;
      background: rgba(148, 163, 184, 0.08);
      border: 1px solid rgba(148, 163, 184, 0.12);
      border-radius: 12px;
      display: flex;
      flex-direction: column;
      gap: 8px;
      cursor: pointer;
      transition: background 0.15s, border-color 0.15s, transform 0.1s;
    }

    .entity-card:hover {
      background: rgba(148, 163, 184, 0.14);
      border-color: rgba(148, 163, 184, 0.24);
    }

    .entity-card.active {
      background: color-mix(in srgb, var(--ent-accent, #fbbf24) 10%, rgba(148, 163, 184, 0.07));
      border-color: color-mix(in srgb, var(--ent-accent, #fbbf24) 30%, transparent);
    }

    .entity-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
    }

    .entity-left {
      display: flex;
      align-items: center;
      gap: 10px;
      min-width: 0;
      flex: 1;
    }

    .entity-icon-badge {
      width: 34px;
      height: 34px;
      border-radius: 50%;
      background: rgba(148, 163, 184, 0.14);
      color: var(--fp-muted);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      transition: all 0.18s;
    }

    .entity-card.active .entity-icon-badge {
      background: color-mix(in srgb, var(--ent-accent, #fbbf24) 22%, transparent);
      color: var(--ent-accent, #fbbf24);
      box-shadow: 0 0 12px color-mix(in srgb, var(--ent-accent, #fbbf24) 26%, transparent);
    }

    .entity-icon-badge svg {
      width: 18px;
      height: 18px;
    }

    .entity-text {
      display: flex;
      flex-direction: column;
      min-width: 0;
    }

    .entity-title {
      font-size: 0.84rem;
      font-weight: 600;
      color: var(--fp-text);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      line-height: 1.25;
    }

    .entity-state {
      font-size: 0.72rem;
      color: var(--fp-muted);
      font-variant-numeric: tabular-nums;
      line-height: 1.25;
    }

    .entity-card.active .entity-state {
      color: var(--ent-accent, #fbbf24);
      font-weight: 600;
    }

    /* Animated HA-style pill toggle switch */
    .ha-switch {
      position: relative;
      width: 40px;
      height: 22px;
      border-radius: 999px;
      background: rgba(148, 163, 184, 0.28);
      border: none;
      padding: 0;
      cursor: pointer;
      flex-shrink: 0;
      transition: background 0.2s ease;
    }

    .ha-switch::after {
      content: '';
      position: absolute;
      top: 3px;
      left: 3px;
      width: 16px;
      height: 16px;
      border-radius: 50%;
      background: #f8fafc;
      box-shadow: 0 1px 4px rgba(0, 0, 0, 0.35);
      transition: transform 0.2s cubic-bezier(0.34, 1.56, 0.64, 1);
    }

    .ha-switch.on {
      background: var(--ent-accent, var(--fp-accent));
    }

    .ha-switch.on::after {
      transform: translateX(18px);
    }

    /* Inline light brightness slider */
    .brightness-row {
      display: flex;
      align-items: center;
      gap: 8px;
      padding-top: 2px;
    }

    .brightness-slider {
      flex: 1;
      height: 5px;
      accent-color: var(--ent-accent, #fbbf24);
      cursor: pointer;
      margin: 0;
    }

    .brightness-pct {
      font-size: 0.7rem;
      font-weight: 600;
      color: var(--fp-muted);
      min-width: 30px;
      text-align: right;
      font-variant-numeric: tabular-nums;
    }

    .empty-room {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 8px;
      padding: 28px 12px;
      color: var(--fp-muted);
      font-size: 0.82rem;
      text-align: center;
      opacity: 0.75;
    }

    /* ── Standby Mode Controls & Live Event Toast ── */
    .standby-btn {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 5px 10px;
      border-radius: 9px;
      background: rgba(128, 128, 128, 0.14);
      border: 1px solid var(--fp-divider);
      color: var(--fp-muted);
      font-size: 0.76rem;
      font-weight: 600;
      font-family: inherit;
      cursor: pointer;
      transition: all 0.16s ease;
    }
    .standby-btn:hover { color: var(--fp-text); border-color: rgba(148, 163, 184, 0.35); }
    .standby-btn.active {
      background: rgba(14, 165, 233, 0.2);
      border-color: rgba(56, 189, 248, 0.55);
      color: #38bdf8;
      box-shadow: 0 0 14px rgba(14, 165, 233, 0.22);
    }

    .standby-toast {
      position: absolute;
      bottom: 14px;
      left: 50%;
      transform: translateX(-50%);
      z-index: 9;
      display: inline-flex;
      align-items: center;
      gap: 9px;
      padding: 7px 13px;
      border-radius: 999px;
      background: rgba(15, 23, 42, 0.88);
      backdrop-filter: blur(12px);
      -webkit-backdrop-filter: blur(12px);
      border: 1px solid rgba(56, 189, 248, 0.38);
      box-shadow: 0 6px 22px rgba(0, 0, 0, 0.42);
      color: #e2e8f0;
      font-size: 0.76rem;
      font-weight: 500;
      white-space: nowrap;
      max-width: calc(100% - 28px);
    }
    .standby-toast.alert {
      border-color: #38bdf8;
      box-shadow: 0 0 22px rgba(56, 189, 248, 0.35), 0 6px 22px rgba(0, 0, 0, 0.45);
    }
    .standby-pulse {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: #38bdf8;
      box-shadow: 0 0 8px #38bdf8;
      animation: sb-blink 1.6s ease-in-out infinite;
      flex-shrink: 0;
    }
    @keyframes sb-blink {
      0%, 100% { opacity: 1; transform: scale(1); }
      50% { opacity: 0.35; transform: scale(0.8); }
    }
    .sim-btn {
      background: rgba(56, 189, 248, 0.16);
      border: 1px solid rgba(56, 189, 248, 0.4);
      color: #7dd3fc;
      padding: 3px 8px;
      border-radius: 999px;
      font-size: 0.7rem;
      font-weight: 600;
      font-family: inherit;
      cursor: pointer;
      transition: all 0.14s;
    }
    .sim-btn:hover { background: rgba(56, 189, 248, 0.32); color: #fff; }
  `;

  constructor() {
    super();
    this._viewMode = "3D";
    this._viewSubMode = "devices";
    this._deviceFilters = Object.fromEntries(FILTER_TYPES.map((f) => [f, true]));
    this._showFiltersBar = true;
    this._heatmapSensorType = "temperature";
    this._selectedRoom = null;
    this._currentFloorIndex = 0;
    this._showAllFloors = false;
    this._view3DReady = false;
    this._view3DLoading = false;
    this._view3DError = false;
    this._standbyMode = false;
    this._focusTarget = null;
    this._standbyTimer = null;
    this._prevStateStrings = new Map();
    this._useMockData = false;
    this._trackedEntityIds = new Set();
    this._lastHassSnapshot = new Map();
    this._lastDarkMode = undefined;
    this._lastLang = undefined;
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    if (this._standbyTimer) {
      clearTimeout(this._standbyTimer);
      this._standbyTimer = null;
    }
  }

  // HA Lovelace API: card size for Masonry layout (units of 50px)
  getCardSize() {
    return 6;
  }

  // HA Lovelace API (2024.8+/2026): grid sizing for Sections layout (12-col grid)
  getGridOptions() {
    return {
      columns: 12,
      rows: 6,
      min_columns: 4,
      min_rows: 4,
    };
  }

  // HA Lovelace API: stub config for visual card picker (one room so the preview is not blank)
  static getStubConfig(_hass, _entities) {
    return {
      title: t('card.name'),
      north_offset: 0,
      floorplan: {
        rooms: [{ id: 'room_1', name: t('card.stub.room'), points: [[0, 0], [500, 0], [500, 400], [0, 400]] }],
        windows: [],
        doors: [],
      },
      entities: [],
    };
  }

  // HA Lovelace API: visual editor. Konva/CodeMirror live in a lazy chunk, never in the card load.
  static async getConfigElement() {
    await import('../editor/ha/floorplan-card-editor.js');
    return document.createElement('floorplan-card-editor');
  }

  // HA Lovelace API: setConfig with validation
  setConfig(config) {
    if (!config || typeof config !== 'object') {
      throw new Error(t('card.error.configRequired'));
    }
    const { config: normalized, moved } = normalizeCardConfig(config);
    if (moved.length > 0) {
      console.warn(t('card.warn.rootFloorplanKeys', { keys: moved.join(', ') }));
    }
    const fp = normalized.floorplan || {};
    if (!Array.isArray(fp.rooms) && (!Array.isArray(fp.floors) || fp.floors.length === 0)) {
      throw new Error(t('card.error.roomsRequired'));
    }
    // Optional initial view; applied only when it changes so a user's toggle survives re-renders
    const view = { '2d': '2D', '3d': '3D', pixel: 'PIXEL' }[String(normalized.default_view || '').toLowerCase()];
    if (view && normalized.default_view !== this.config?.default_view) this._viewMode = view;
    this.config = normalized;
  }

  /**
   * Collect all entity IDs referenced by the resolved config (entities, doors, windows, sun).
   */
  _rebuildTrackedEntities() {
    const ids = new Set(['sun.sun']);
    const cfg = this._resolvedConfig;
    if (!cfg) {
      this._trackedEntityIds = ids;
      return;
    }
    for (const floor of cfg.floors || []) {
      for (const e of floor.entities || []) {
        if (e.entity_id) ids.add(e.entity_id);
      }
      for (const d of floor.doors || []) {
        for (const eid of getItemEntities(d)) ids.add(eid);
      }
      for (const w of floor.windows || []) {
        for (const eid of getItemEntities(w)) ids.add(eid);
      }
      for (const a of floor.aesthetics || []) {
        if (a.entity_id) ids.add(a.entity_id);
      }
    }
    this._trackedEntityIds = ids;
  }

  /**
   * Skip unnecessary re-renders when Home Assistant broadcasts unrelated entity updates.
   */
  shouldUpdate(changed) {
    if (changed.size === 1 && changed.has('hass') && this._resolvedConfig) {
      const hass = this.hass;
      if (!hass) return false;
      const darkMode = hass.themes?.darkMode;
      const lang = hass.locale?.language || hass.selectedLanguage || hass.language;
      if (darkMode !== this._lastDarkMode || lang !== this._lastLang) {
        this._lastDarkMode = darkMode;
        this._lastLang = lang;
        return true;
      }
      const states = hass.states;
      if (!states) return false;
      let relevantChanged = false;
      for (const id of this._trackedEntityIds) {
        const nextState = states[id];
        if (nextState !== this._lastHassSnapshot.get(id)) {
          relevantChanged = true;
          this._lastHassSnapshot.set(id, nextState);
        }
      }
      return relevantChanged;
    }
    return true;
  }

  willUpdate(changed) {
    // Use mock data only in standalone dev mode (not in editor preview)
    if (import.meta.env.DEV && !this.config && !this._useMockData) {
      this._useMockData = true;
      import("./mockData").then(({ MOCK_CONFIG, MOCK_HASS }) => {
        if (!this.config) {
          this.hass = MOCK_HASS;
          this.config = MOCK_CONFIG;
        }
      });
    }

    if (changed.has('hass') && this.hass) {
      detectLanguage(this.hass);
      this._lastDarkMode = this.hass.themes?.darkMode;
      this._lastLang = this.hass.locale?.language || this.hass.selectedLanguage || this.hass.language;
      if (this.hass.states) {
        const changedIds = [];
        for (const id of this._trackedEntityIds) {
          const nextObj = this.hass.states[id];
          this._lastHassSnapshot.set(id, nextObj);
          const nextStr = nextObj?.state;
          if (id !== 'sun.sun' && this._prevStateStrings.has(id) && this._prevStateStrings.get(id) !== nextStr) {
            changedIds.push(id);
          }
          if (nextStr !== undefined) this._prevStateStrings.set(id, nextStr);
        }
        if (this._standbyMode && changedIds.length > 0) {
          this._triggerStandbyFocus(changedIds[0]);
        }
      }
    }
    if (changed.has('config')) {
      this._resolvedConfig = resolveConfig(this.config);
      this._rebuildTrackedEntities();
      this._lastHassSnapshot.clear();
      if (this.hass?.states) {
        for (const id of this._trackedEntityIds) {
          this._lastHassSnapshot.set(id, this.hass.states[id]);
        }
      }
      const maxFloor = Math.max(0, (this._resolvedConfig?.levels || 1) - 1);
      if (this._currentFloorIndex > maxFloor) {
        this._currentFloorIndex = 0;
      }
      if (this._selectedRoom) {
        const floor = getFloorConfig(this._resolvedConfig, this._currentFloorIndex);
        if (!floor?.rooms?.some((r) => r.id === this._selectedRoom.id)) {
          this._selectedRoom = null;
        }
      }
    }
    if (changed.has('config') || changed.has('_currentFloorIndex')) {
      this._floorConfig = this._resolvedConfig
        ? getFloorConfig(this._resolvedConfig, this._currentFloorIndex)
        : null;
    }
    if (this._viewMode === '3D' && !this._view3DReady && !this._view3DLoading && !this._view3DError) {
      this._loadView3D();
    }
  }

  async _loadView3D() {
    this._view3DLoading = true;
    try {
      await import('./components/floorplan-view-3d');
      this._view3DReady = true;
    } catch (err) {
      console.error('[FloorplanCard] Failed to load 3D view, falling back to 2D:', err);
      this._view3DError = true;
      this._viewMode = '2D';
    } finally {
      this._view3DLoading = false;
    }
  }

  _handleWebGLError() {
    this._view3DError = true;
    this._viewMode = '2D';
  }

  /** Format entity display name using HA 2025+ formatEntityName when available */
  _formatEntityName(entity, stateObj) {
    if (entity.name_override) return entity.name_override;
    if (stateObj && typeof this.hass?.formatEntityName === 'function') {
      try {
        const formatted = this.hass.formatEntityName(stateObj);
        if (formatted) return formatted;
      } catch { /* fallback below */ }
    }
    return stateObj?.attributes?.friendly_name || entity.entity_id;
  }

  /** Format entity state using HA 2024+ formatEntityState when available */
  _formatEntityState(stateObj) {
    if (!stateObj) return t('common.na');
    if (typeof this.hass?.formatEntityState === 'function') {
      try {
        return this.hass.formatEntityState(stateObj);
      } catch { /* fallback below */ }
    }
    const unit = stateObj.attributes?.unit_of_measurement || '';
    return unit ? `${stateObj.state} ${unit}` : String(stateObj.state);
  }

  /** Compute compact live telemetry summary for the active floor */
  _computeFloorSummary(floorConfig, statesObj) {
    const ents = floorConfig?.entities || [];
    let lightsOn = 0;
    let lightsTotal = 0;
    const temps = [];
    const countsByType = {};

    for (const e of ents) {
      const type = e.type || 'other';
      countsByType[type] = (countsByType[type] || 0) + 1;
      const st = statesObj[e.entity_id];
      if (type === 'light') {
        lightsTotal++;
        if (isEntityActive(st)) lightsOn++;
      } else if (type === 'sensor' && st) {
        const isTemp = st.attributes?.device_class === 'temperature'
          || e.entity_id?.includes('temp')
          || st.attributes?.unit_of_measurement === '°C';
        const val = parseFloat(st.state);
        if (isTemp && Number.isFinite(val)) temps.push(val);
      }
    }

    let openDoors = 0;
    for (const d of floorConfig?.doors || []) {
      if (isDoorOpen(d, statesObj)) openDoors++;
    }

    const avgTemp = temps.length
      ? (temps.reduce((a, b) => a + b, 0) / temps.length).toFixed(1)
      : null;

    return { lightsOn, lightsTotal, avgTemp, openDoors, countsByType };
  }

  _getEntityAccent(entity, stateObj) {
    if (entity.type === 'light' && Array.isArray(stateObj?.attributes?.rgb_color)) {
      const [r, g, b] = stateObj.attributes.rgb_color;
      return `rgb(${r},${g},${b})`;
    }
    if (entity.type === 'climate' && stateObj?.state) {
      const map = { heat: '#f97316', cool: '#38bdf8', auto: '#4ade80', dry: '#fbbf24' };
      if (map[stateObj.state]) return map[stateObj.state];
    }
    return FILTER_META[entity.type]?.color || '#38bdf8';
  }

  _setLightBrightness(entity, pct) {
    if (!this.hass?.callService) return;
    const brightness = Math.max(1, Math.min(255, Math.round((pct / 100) * 255)));
    this.hass.callService('light', 'turn_on', {
      entity_id: entity.entity_id,
      brightness,
    });
  }

  _toggleStandbyMode() {
    this._standbyMode = !this._standbyMode;
    if (this._standbyMode) {
      this._selectedRoom = null;
      // Seed state snapshot so only future changes trigger auto-zoom
      this._prevStateStrings.clear();
      const states = this.hass?.states || {};
      for (const id of this._trackedEntityIds) {
        if (states[id]?.state !== undefined) this._prevStateStrings.set(id, states[id].state);
      }
    } else {
      if (this._standbyTimer) {
        clearTimeout(this._standbyTimer);
        this._standbyTimer = null;
      }
      this._focusTarget = null;
    }
  }

  /**
   * Locate the world (x, z), room and floor of an entity/door/aesthetic that just changed,
   * then smoothly zoom the active view onto it and auto-reset after 8 seconds of calm.
   */
  _triggerStandbyFocus(entityId) {
    const cfg = this._resolvedConfig;
    if (!cfg?.floors?.length) return;

    let found = null;
    for (let fi = 0; fi < cfg.floors.length && !found; fi++) {
      const floor = cfg.floors[fi];
      const roomMap = new Map((floor.rooms || []).map((r) => [r.id, r]));

      const ent = (floor.entities || []).find((e) => e.entity_id === entityId);
      if (ent) {
        const pos = resolveEntityWorldPosition(ent, roomMap);
        if (pos.valid) {
          const room = ent.room ? roomMap.get(ent.room) : null;
          found = { fi, x: pos.x, z: pos.z, roomId: room?.id || null, roomName: room?.name || cfg.title || '', entity: ent };
        }
      }
      if (!found) {
        const aes = (floor.aesthetics || []).find((a) => a.entity_id === entityId);
        if (aes && aes.room && roomMap.has(aes.room)) {
          const room = roomMap.get(aes.room);
          const { minX, minZ } = getRoomMinBounds(room);
          found = {
            fi,
            x: minX + (aes.x || 0) + (aes.w || 100) / 2,
            z: minZ + (aes.z || 0) + (aes.d || 100) / 2,
            roomId: room.id,
            roomName: room.name || room.id,
            entity: { entity_id: aes.entity_id, name_override: aes.name },
          };
        }
      }
      if (!found) {
        const door = (floor.doors || []).find((d) => getItemEntities(d).includes(entityId));
        if (door) {
          found = { fi, x: door.x, z: door.z, roomId: null, roomName: floor.name || cfg.title || '', entity: { entity_id: entityId } };
        }
      }
    }
    if (!found) return;

    if (found.fi !== this._currentFloorIndex) {
      this._currentFloorIndex = found.fi;
    }

    const st = this.hass?.states?.[entityId];
    const label = this._formatEntityName(found.entity, st);
    const state = this._formatEntityState(st);

    this._focusTarget = {
      x: found.x,
      z: found.z,
      roomId: found.roomId,
      roomName: found.roomName,
      entityId,
      label,
      state,
      ts: Date.now(),
    };

    if (this._standbyTimer) clearTimeout(this._standbyTimer);
    this._standbyTimer = setTimeout(() => {
      this._standbyTimer = null;
      this._focusTarget = null;
    }, 8000);
  }

  /** Demo helper (DEV mode): flip a random mock entity state to preview Standby auto-zoom */
  _simulateStandbyEvent() {
    if (!this.hass?.states) return;
    const candidates = [...this._trackedEntityIds].filter((id) => id !== 'sun.sun' && this.hass.states[id]);
    if (!candidates.length) return;
    const pick = candidates[Math.floor(Math.random() * candidates.length)];
    const cur = this.hass.states[pick];
    let nextState = cur.state === 'on' ? 'off' : 'on';
    if (pick.startsWith('media_player.')) nextState = cur.state === 'playing' ? 'paused' : 'playing';
    else if (pick.startsWith('lock.')) nextState = cur.state === 'locked' ? 'unlocked' : 'locked';
    else if (pick.startsWith('climate.')) nextState = cur.state === 'cool' ? 'heat' : 'cool';
    else if (pick.startsWith('sensor.')) {
      const n = parseFloat(cur.state);
      nextState = Number.isFinite(n) ? (n + (Math.random() > 0.5 ? 0.6 : -0.6)).toFixed(1) : cur.state;
    }
    this.hass = {
      ...this.hass,
      states: {
        ...this.hass.states,
        [pick]: { ...cur, state: nextState },
      },
    };
  }

  _toggleRoomLights(roomLights, turnOn) {
    if (!this.hass?.callService || !roomLights.length) return;
    this.hass.callService('light', turnOn ? 'turn_on' : 'turn_off', {
      entity_id: roomLights.map((e) => e.entity_id),
    });
  }

  render() {
    const statesObj = this.hass?.states || {};

    if (!this.config) {
      return html`<div class="card"><p style="padding:16px;opacity:0.6">${t('card.error.noConfig')}</p></div>`;
    }
    const cfg = this._resolvedConfig;
    const floorConfig = this._floorConfig;
    const legend = HEATMAP_LEGENDS[this._heatmapSensorType] || HEATMAP_LEGENDS.temperature;
    const summary = this._computeFloorSummary(floorConfig, statesObj);
    const hasHiddenFilter = Object.values(this._deviceFilters).some((v) => v === false);

    // Selected room entities & metrics
    const roomEntities = this._selectedRoom
      ? (floorConfig?.entities || []).filter((e) => e.room === this._selectedRoom.id)
      : [];
    const roomLights = roomEntities.filter((e) => e.type === 'light');
    const roomLightsOn = roomLights.filter((e) => isEntityActive(statesObj[e.entity_id])).length;
    const roomActiveCount = roomEntities.filter((e) => isEntityActive(statesObj[e.entity_id])).length;
    const roomTempEnt = roomEntities.find((e) => {
      const st = statesObj[e.entity_id];
      return st && (st.attributes?.device_class === 'temperature' || e.entity_id?.includes('temp'));
    });

    const showFloatingTopBar =
      !this._standbyMode && (
        cfg.levels > 1 ||
        (this._viewSubMode === 'devices' && this._showFiltersBar) ||
        this._viewSubMode === 'heatmap'
      );

    return html`
      <div class="card">
        <!-- Modern Compact Header -->
        <div class="header">
          <div class="header-left">
            <span class="brand-icon">${_uiSvg('home', 17)}</span>
            <div class="title-block">
              <span class="card-title">${cfg.title || t('card.name')}</span>
            </div>
            <div class="summary-pills">
              ${summary.lightsTotal > 0 ? html`
                <span class="stat-pill ${summary.lightsOn > 0 ? 'amber' : ''}">
                  ${_uiSvg('light', 12)} ${summary.lightsOn}/${summary.lightsTotal}
                </span>
              ` : ''}
              ${summary.avgTemp !== null ? html`
                <span class="stat-pill sky">
                  ${_uiSvg('heatmap', 12)} ${summary.avgTemp}°C
                </span>
              ` : ''}
              ${summary.openDoors > 0 ? html`
                <span class="stat-pill orange">
                  ${_uiSvg('door', 12)} ${t('card.openDoors', { count: summary.openDoors })}
                </span>
              ` : ''}
            </div>
          </div>

          <div class="header-right">
            <!-- View Mode Segmented Control -->
            <div class="segmented" role="tablist">
              <button
                class="seg-btn ${this._viewMode === "2D" ? "active" : ""}"
                @click="${() => (this._viewMode = "2D")}"
              >
                ${_uiSvg('2d', 13)} 2D
              </button>
              ${!this._view3DError ? html`
                <button
                  class="seg-btn ${this._viewMode === "3D" ? "active" : ""}"
                  @click="${() => (this._viewMode = "3D")}"
                >
                  ${_uiSvg('3d', 13)} 3D
                </button>
              ` : ''}
              <button
                class="seg-btn ${this._viewMode === "PIXEL" ? "active" : ""}"
                @click="${() => (this._viewMode = "PIXEL")}"
                title="${t('card.view.pixelTip')}"
              >
                ${_uiSvg('pixel', 13)} ${t('card.view.pixel')}
              </button>
            </div>

            <!-- Sub-Mode Segmented Control -->
            <div class="segmented" role="tablist">
              <button
                class="seg-btn ${this._viewSubMode === "devices" ? "active" : ""}"
                @click="${() => (this._viewSubMode = "devices")}"
              >
                ${_uiSvg('devices', 13)} ${t('card.tab.devices')}
              </button>
              <button
                class="seg-btn ${this._viewSubMode === "heatmap" ? "active" : ""}"
                @click="${() => (this._viewSubMode = "heatmap")}"
              >
                ${_uiSvg('heatmap', 13)} ${t('card.tab.heatmap')}
              </button>
            </div>

            <!-- Standby Mode Toggle -->
            <button
              class="standby-btn ${this._standbyMode ? 'active' : ''}"
              @click="${this._toggleStandbyMode}"
              title="${t('card.standbyTip')}"
            >
              ${_uiSvg('standby', 13)} ${t('card.standby')}
            </button>

            <!-- Collapsible Filters Bar Toggle -->
            ${this._viewSubMode === 'devices' && !this._standbyMode ? html`
              <button
                class="icon-toggle-btn ${this._showFiltersBar ? 'active' : ''}"
                @click="${() => (this._showFiltersBar = !this._showFiltersBar)}"
                title="${t('card.filters')}"
                aria-label="${t('card.filters')}"
              >
                ${_uiSvg('filter', 14)}
                ${hasHiddenFilter ? html`<span class="filter-dot"></span>` : ''}
              </button>
            ` : ''}
          </div>
        </div>

        <!-- Viewport with Floating Glass HUD -->
        <div class="content">
          ${showFloatingTopBar ? html`
            <div class="floating-top-bar">
              ${cfg.levels > 1 ? html`
                <div class="glass-dock">
                  ${cfg.floors.map((f, i) => html`
                    <button
                      class="floor-btn ${this._currentFloorIndex === i && !this._showAllFloors ? 'active' : ''}"
                      @click="${() => { this._showAllFloors = false; this._selectFloor(i); }}"
                      title="${f.name}"
                    >
                      ${f.name}
                    </button>
                  `)}
                  ${this._viewMode === '3D' ? html`
                    <span class="dock-sep"></span>
                    <button
                      class="floor-btn ${this._showAllFloors ? 'active' : ''}"
                      @click="${() => (this._showAllFloors = !this._showAllFloors)}"
                      title="${this._showAllFloors ? t('card.showActiveFloor') : t('card.showAllFloors')}"
                    >
                      ${_uiSvg('floors', 13)} ${t('card.allFloors')}
                    </button>
                  ` : ''}
                </div>
              ` : html`<span></span>`}

              ${this._viewSubMode === 'devices' && this._showFiltersBar ? html`
                <div class="glass-dock">
                  ${FILTER_TYPES.map((f) => {
                    const meta = FILTER_META[f] || FILTER_META.other;
                    const count = summary.countsByType[f] || 0;
                    const active = this._deviceFilters[f] !== false;
                    return html`
                      <button
                        class="filter-chip ${active ? 'active' : ''}"
                        style="--chip-color: ${meta.color}"
                        @click="${() => {
                          this._deviceFilters = { ...this._deviceFilters, [f]: !active };
                        }}"
                        title="${t(`common.entityType.${f}`)}"
                      >
                        <span class="filter-chip-icon">${_uiSvg(meta.icon, 12)}</span>
                        <span>${t(`common.entityType.${f}`)}</span>
                        ${count > 0 ? html`<span class="filter-chip-count">${count}</span>` : ''}
                      </button>
                    `;
                  })}
                </div>
              ` : this._viewSubMode === 'heatmap' ? html`
                <div class="glass-dock">
                  ${_heatmapSensorTypes().map((opt) => html`
                    <button
                      class="floor-btn ${this._heatmapSensorType === opt.value ? 'active' : ''}"
                      @click="${() => (this._heatmapSensorType = opt.value)}"
                    >
                      ${opt.label}
                    </button>
                  `)}
                </div>
              ` : ''}
            </div>
          ` : ''}

          ${this._viewMode === "3D"
            ? (this._view3DReady
              ? html`<floorplan-view-3d
                    .config="${floorConfig}"
                    .hass="${this.hass}"
                    .entities="${statesObj}"
                    .viewSubMode="${this._viewSubMode}"
                    .deviceFilters="${this._deviceFilters}"
                    .heatmapSensorType="${this._heatmapSensorType}"
                    .selectedRoomId="${this._selectedRoom?.id}"
                    .focusTarget="${this._focusTarget}"
                    .allFloors="${cfg.floors || []}"
                    .showAllFloors="${this._showAllFloors}"
                    .activeFloorIndex="${this._currentFloorIndex}"
                    @room-select="${this._handleRoomSelect}"
                    @entity-interact="${this._handleEntityInteract}"
                    @webgl-error="${this._handleWebGLError}"
                  ></floorplan-view-3d>`
              : html`<div class="loading-3d"><div class="spinner"></div><span>${t('card.loading3d')}</span></div>`)
            : this._viewMode === "PIXEL"
              ? html`<floorplan-view-pixel
                    .config="${floorConfig}"
                    .hass="${this.hass}"
                    .entities="${statesObj}"
                    .viewSubMode="${this._viewSubMode}"
                    .deviceFilters="${this._deviceFilters}"
                    .heatmapSensorType="${this._heatmapSensorType}"
                    .selectedRoomId="${this._selectedRoom?.id}"
                    .focusTarget="${this._focusTarget}"
                    .editorSelection="${this.selection}"
                    @room-select="${this._handleRoomSelect}"
                    @floorplan-select="${this._handleFloorplanSelect}"
                    @entity-interact="${this._handleEntityInteract}"
                  ></floorplan-view-pixel>`
              : html`<floorplan-view-2d
                    .config="${floorConfig}"
                    .hass="${this.hass}"
                    .entities="${statesObj}"
                    .viewSubMode="${this._viewSubMode}"
                    .deviceFilters="${this._deviceFilters}"
                    .heatmapSensorType="${this._heatmapSensorType}"
                    .selectedRoomId="${this._selectedRoom?.id}"
                    .focusTarget="${this._focusTarget}"
                    .editorSelection="${this.selection}"
                    @room-select="${this._handleRoomSelect}"
                    @floorplan-select="${this._handleFloorplanSelect}"
                    @entity-interact="${this._handleEntityInteract}"
                  ></floorplan-view-2d>`}

          ${this._standbyMode ? html`
            <div class="standby-toast ${this._focusTarget ? 'alert' : ''}">
              <span class="standby-pulse"></span>
              <span>
                ${this._focusTarget
                  ? t('card.standbyEvent', {
                      room: this._focusTarget.roomName,
                      name: this._focusTarget.label,
                      state: this._focusTarget.state,
                    })
                  : t('card.standbyWaiting')}
              </span>
              ${import.meta.env.DEV ? html`
                <button class="sim-btn" @click="${this._simulateStandbyEvent}" title="${t('card.simulateEventTip')}">
                  ⚡ ${t('card.simulateEvent')}
                </button>
              ` : ''}
            </div>
          ` : ''}

          ${this._viewSubMode === 'heatmap' ? html`
            <div class="heatmap-legend" aria-hidden="true">
              <span class="heatmap-legend-title">${_heatmapSensorTypes().find((s) => s.value === this._heatmapSensorType)?.label}</span>
              <div class="heatmap-legend-row">
                <span>${legend.min}${legend.unit}</span>
                <div class="heatmap-legend-bar" style="background: ${legend.gradient}"></div>
                <span>${legend.max}${legend.unit}</span>
              </div>
            </div>
          ` : ''}

          <!-- Modern Frosted-Glass Room Details Drawer -->
          <div class="details ${this._selectedRoom ? "open" : ""}">
            <div class="details-header">
              <div class="room-heading">
                <span class="room-color-dot" style="background:${this._selectedRoom?.color || '#38bdf8'}"></span>
                <div style="min-width:0">
                  <h3>${this._selectedRoom?.name}</h3>
                  ${this._selectedRoom ? html`
                    <div class="room-meta">
                      <span class="room-chip">${t('card.activeCount', { active: roomActiveCount, total: roomEntities.length })}</span>
                      ${roomTempEnt ? html`
                        <span class="room-chip" style="color:#38bdf8">${this._formatEntityState(statesObj[roomTempEnt.entity_id])}</span>
                      ` : ''}
                    </div>
                  ` : ''}
                </div>
              </div>
              <button
                class="close-btn"
                @click="${() => (this._selectedRoom = null)}"
                aria-label="${t('common.cancel')}"
              >
                ${icons.close}
              </button>
            </div>

            ${roomLights.length > 0 ? html`
              <div class="room-quick-bar">
                <button
                  class="quick-action-btn ${roomLightsOn > 0 ? 'off' : ''}"
                  @click="${() => this._toggleRoomLights(roomLights, roomLightsOn === 0)}"
                >
                  ${_uiSvg('light', 14)}
                  ${roomLightsOn > 0 ? t('card.allLightsOff') : t('card.allLightsOn')}
                </button>
              </div>
            ` : ''}

            <div class="details-body">
              ${this._selectedRoom
                ? html`
                    ${roomEntities.map((e) => {
                      const stateObj = statesObj[e.entity_id];
                      const isActive = isEntityActive(stateObj);
                      const accent = this._getEntityAccent(e, stateObj);
                      const toggleable = this._isToggleable(e);
                      const isLightOn = e.type === 'light' && isActive && typeof stateObj?.attributes?.brightness === 'number';
                      const brightnessPct = isLightOn ? Math.round((stateObj.attributes.brightness / 255) * 100) : null;

                      return html`
                        <div
                          class="entity-card ${isActive ? 'active' : ''}"
                          style="--ent-accent: ${accent}"
                          @click="${() => this._openMoreInfo(e.entity_id)}"
                        >
                          <div class="entity-top">
                            <div class="entity-left">
                              <span class="entity-icon-badge">
                                ${getIcon(e.entity_id, isActive, e.type, e.light_type)}
                              </span>
                              <div class="entity-text">
                                <span class="entity-title">${this._formatEntityName(e, stateObj)}</span>
                                <span class="entity-state">
                                  ${this._formatEntityState(stateObj)}${brightnessPct !== null ? ` · ${brightnessPct}%` : ''}
                                </span>
                              </div>
                            </div>
                            ${toggleable
                              ? html`<button
                                  class="ha-switch ${isActive ? 'on' : ''}"
                                  role="switch"
                                  aria-checked="${isActive}"
                                  aria-label="${t('card.toggle')}"
                                  @click="${(ev) => { ev.stopPropagation(); this._toggleEntity(e); }}"
                                ></button>`
                              : ''}
                          </div>

                          ${isLightOn ? html`
                            <div class="brightness-row" @click="${(ev) => ev.stopPropagation()}">
                              <input
                                class="brightness-slider"
                                type="range"
                                min="5"
                                max="100"
                                .value="${String(brightnessPct)}"
                                @change="${(ev) => this._setLightBrightness(e, Number(ev.target.value))}"
                              />
                              <span class="brightness-pct">${brightnessPct}%</span>
                            </div>
                          ` : ''}
                        </div>
                      `;
                    })}
                    ${roomEntities.length === 0
                      ? html`<div class="empty-room">${_uiSvg('devices', 24)}<span>${t('card.noDevices')}</span></div>`
                      : ''}
                  `
                : ''}
            </div>
          </div>
        </div>
      </div>
    `;
  }

  _handleRoomSelect(e) {
    this._selectedRoom = e.detail.room;
  }

  _handleFloorplanSelect(e) {
    this.dispatchEvent(new CustomEvent('floorplan-select', { detail: e.detail, bubbles: true, composed: true }));
  }

  _handleEntityInteract(e) {
    const { entity, action } = e.detail || {};
    if (!entity?.entity_id) return;
    if (action === 'more-info') {
      this._openMoreInfo(entity.entity_id);
      return;
    }
    if (this._isToggleable(entity) && this.hass?.callService) {
      this._toggleEntity(entity);
    } else {
      this._openMoreInfo(entity.entity_id);
    }
  }

  _selectFloor(index) {
    this._currentFloorIndex = index;
    this._selectedRoom = null;
  }

  /** Open HA native more-info dialog for an entity */
  _openMoreInfo(entityId) {
    this.dispatchEvent(new CustomEvent("hass-more-info", {
      detail: { entityId },
      bubbles: true,
      composed: true,
    }));
  }

  /** Check if entity supports toggle (lights, switches, covers, fans, media_player, lock, input_boolean) */
  _isToggleable(entity) {
    const domain = entity.entity_id?.split(".")[0];
    return ["light", "switch", "cover", "fan", "media_player", "lock", "input_boolean"].includes(domain);
  }

  /** Toggle an entity via hass.callService (and reflect locally in DEV mock mode) */
  _toggleEntity(entity) {
    if (!this.hass?.callService) return;
    const domain = entity.entity_id?.split(".")[0];
    if (!domain) return;
    const curState = this.hass.states?.[entity.entity_id]?.state;

    if (domain === 'lock') {
      this.hass.callService('lock', curState === 'locked' ? 'unlock' : 'lock', { entity_id: entity.entity_id });
    } else if (domain === 'media_player') {
      this.hass.callService('media_player', 'media_play_pause', { entity_id: entity.entity_id });
    } else {
      this.hass.callService(domain, "toggle", { entity_id: entity.entity_id });
    }

    // Reflect toggle immediately in standalone DEV mock mode so user can test live interactions & Standby
    if (import.meta.env.DEV && this._useMockData && this.hass.states?.[entity.entity_id]) {
      const cur = this.hass.states[entity.entity_id];
      let next = cur.state === 'on' ? 'off' : 'on';
      if (domain === 'lock') next = cur.state === 'locked' ? 'unlocked' : 'locked';
      else if (domain === 'media_player') next = cur.state === 'playing' ? 'paused' : 'playing';
      else if (domain === 'cover') next = cur.state === 'open' ? 'closed' : 'open';
      this.hass = {
        ...this.hass,
        states: {
          ...this.hass.states,
          [entity.entity_id]: { ...cur, state: next },
        },
      };
    }
  }
}

if (!customElements.get("floorplan-card")) {
  customElements.define("floorplan-card", FloorplanCard);
}

// Register card in HA card picker (2025/2026 Lovelace API)
window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === "floorplan-card")) {
  window.customCards.push({
    type: "floorplan-card",
    name: t('card.name'),
    description: t('card.description'),
    preview: true,
    documentationURL: "https://github.com/AjRoAs/ha-floorplan-card/blob/main/docs/CONFIG_FORMAT.md",
  });
}

// --- Dev Mode Preview ---
if (import.meta.env.DEV) {
  const root = document.getElementById("root");
  if (root) {
    root.innerHTML = "";
    root.style.width = "100%";
    root.style.height = "100%";
    root.style.display = "block";

    const card = document.createElement("floorplan-card");
    card.style.width = "100%";
    card.style.height = "100%";
    card.style.display = "block";
    root.appendChild(card);
  }
}
