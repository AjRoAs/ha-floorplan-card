import { LitElement, html, svg, css } from 'lit';
import { t } from '../i18n/index.js';
import { getProjectedDist } from '../utils/helpers';
import { getIcon } from '../utils/icons';
import { DIMENSIONS, COLORS, AESTHETIC_TYPES } from '../constants';
import { resolveWindowConfig } from '../utils/configResolver';
import { passesDeviceFilter, isHeatmapRelevant } from '../utils/filterUtils';
import { getHeatmapColor } from '../utils/luts';
import { getCameraDirection } from '../utils/cameraDirection';
import { renderDoorSvg, renderWindowSvg } from '../utils/graphics-svg';
import {
  resolveEntityWorldPosition,
  findExteriorSensorValue,
  calculateHeatmapGradientColors,
  getOpeningState,
  isEntityActive,
  resolveCameraFOV,
} from '../utils/floorplanLogic';

const AESTHETIC_DEFAULT_COLORS = new Map(AESTHETIC_TYPES.map((a) => [a.id, a.color]));

function _safeSvgId(str) {
  return String(str || '').replace(/[^a-zA-Z0-9_-]/g, '_');
}

function _renderAestheticSymbol2D(type, w, d, color, active = false) {
  const hw = w / 2;
  const hd = d / 2;
  const stroke = color;
  switch (type) {
    case 'presence_zone':
      return svg`
        <rect x="${-hw}" y="${-hd}" width="${w}" height="${d}" rx="8" fill="${color}" fill-opacity="${active ? 0.38 : 0.08}"
              stroke="${stroke}" stroke-width="${active ? 2.5 : 1.5}" stroke-dasharray="${active ? '' : '8 6'}">
          ${active ? svg`<animate attributeName="fill-opacity" values="0.38;0.18;0.38" dur="2s" repeatCount="indefinite"/>` : ''}
        </rect>
      `;
    case 'sofa':
      return svg`
        <rect x="${-hw}" y="${-hd}" width="${w}" height="${d}" rx="6" fill="${color}" fill-opacity="0.35" stroke="${stroke}" stroke-width="2"/>
        <rect x="${-hw + 4}" y="${-hd + 4}" width="${w - 8}" height="${Math.max(8, d * 0.24)}" rx="3" fill="${color}" fill-opacity="0.55" stroke="${stroke}" stroke-width="1.2"/>
        <rect x="${-hw + 2}" y="${-hd + 4}" width="${Math.max(6, w * 0.09)}" height="${d - 8}" rx="2" fill="${color}" fill-opacity="0.45" stroke="${stroke}" stroke-width="1"/>
        <rect x="${hw - Math.max(6, w * 0.09) - 2}" y="${-hd + 4}" width="${Math.max(6, w * 0.09)}" height="${d - 8}" rx="2" fill="${color}" fill-opacity="0.45" stroke="${stroke}" stroke-width="1"/>
      `;
    case 'bed':
      return svg`
        <rect x="${-hw}" y="${-hd}" width="${w}" height="${d}" rx="4" fill="${color}" fill-opacity="0.35" stroke="${stroke}" stroke-width="2"/>
        <rect x="${-hw}" y="${-hd}" width="${w}" height="${Math.max(6, d * 0.06)}" fill="${color}" fill-opacity="0.7"/>
        ${w < 120 ? svg`
          <rect x="${-w * 0.34}" y="${-hd + d * 0.1}" width="${w * 0.68}" height="${Math.max(10, d * 0.16)}" rx="4" fill="#ffffff" fill-opacity="0.7" stroke="${stroke}" stroke-width="1"/>
        ` : svg`
          <rect x="${-hw + w * 0.08}" y="${-hd + d * 0.1}" width="${w * 0.38}" height="${Math.max(10, d * 0.16)}" rx="4" fill="#ffffff" fill-opacity="0.7" stroke="${stroke}" stroke-width="1"/>
          <rect x="${w * 0.04}" y="${-hd + d * 0.1}" width="${w * 0.38}" height="${Math.max(10, d * 0.16)}" rx="4" fill="#ffffff" fill-opacity="0.7" stroke="${stroke}" stroke-width="1"/>
        `}
        <line x1="${-hw}" y1="${-hd + d * 0.32}" x2="${hw}" y2="${-hd + d * 0.32}" stroke="${stroke}" stroke-width="1.2" opacity="0.6"/>
      `;
    case 'table_round':
      return svg`
        <circle r="${Math.min(hw, hd)}" fill="${color}" fill-opacity="0.35" stroke="${stroke}" stroke-width="2"/>
        <circle r="${Math.min(hw, hd) * 0.3}" fill="none" stroke="${stroke}" stroke-width="1" opacity="0.45"/>
      `;
    case 'plant': {
      const r = Math.min(hw, hd);
      return svg`
        <circle r="${r}" fill="${color}" fill-opacity="0.3" stroke="${stroke}" stroke-width="1.5"/>
        <circle r="${r * 0.6}" fill="${color}" fill-opacity="0.55"/>
        <line x1="${-r * 0.7}" y1="0" x2="${r * 0.7}" y2="0" stroke="${stroke}" stroke-width="1.2"/>
        <line x1="0" y1="${-r * 0.7}" x2="0" y2="${r * 0.7}" stroke="${stroke}" stroke-width="1.2"/>
      `;
    }
    case 'bathtub':
      return svg`
        <rect x="${-hw}" y="${-hd}" width="${w}" height="${d}" rx="6" fill="${color}" fill-opacity="0.35" stroke="${stroke}" stroke-width="2"/>
        <rect x="${-hw + 6}" y="${-hd + 8}" width="${Math.max(4, w - 12)}" height="${Math.max(4, d - 16)}" rx="${Math.min(w, d) * 0.25}" fill="#e0f2fe" fill-opacity="0.55" stroke="${stroke}" stroke-width="1.2"/>
        <circle cx="0" cy="${-hd + 18}" r="3" fill="${stroke}" opacity="0.7"/>
      `;
    case 'toilet':
      return svg`
        <rect x="${-hw}" y="${-hd}" width="${w}" height="${d * 0.32}" rx="2" fill="${color}" fill-opacity="0.5" stroke="${stroke}" stroke-width="1.5"/>
        <ellipse cx="0" cy="${d * 0.14}" rx="${Math.max(2, hw * 0.85)}" ry="${Math.max(2, d * 0.34)}" fill="${color}" fill-opacity="0.35" stroke="${stroke}" stroke-width="1.5"/>
      `;
    case 'sink':
      return svg`
        <rect x="${-hw}" y="${-hd}" width="${w}" height="${d}" rx="3" fill="${color}" fill-opacity="0.4" stroke="${stroke}" stroke-width="1.5"/>
        <ellipse cx="0" cy="${d * 0.05}" rx="${Math.max(2, hw * 0.68)}" ry="${Math.max(2, hd * 0.6)}" fill="#e0f2fe" fill-opacity="0.5" stroke="${stroke}" stroke-width="1"/>
        <circle cx="0" cy="${-hd + 7}" r="2.5" fill="${stroke}"/>
      `;
    case 'stairs': {
      const steps = Math.max(4, Math.round(d / 25));
      const stepH = d / steps;
      const lines = [];
      for (let i = 1; i < steps; i++) {
        const y = -hd + i * stepH;
        lines.push(svg`<line x1="${-hw}" y1="${y}" x2="${hw}" y2="${y}" stroke="${stroke}" stroke-width="1.2"/>`);
      }
      return svg`
        <rect x="${-hw}" y="${-hd}" width="${w}" height="${d}" fill="${color}" fill-opacity="0.25" stroke="${stroke}" stroke-width="1.8"/>
        ${lines}
        <line x1="0" y1="${hd - 10}" x2="0" y2="${-hd + 10}" stroke="${stroke}" stroke-width="1.8"/>
        <polyline points="-8,${-hd + 20} 0,${-hd + 10} 8,${-hd + 20}" fill="none" stroke="${stroke}" stroke-width="1.8"/>
      `;
    }
    case 'chair':
      return svg`
        <rect x="${-hw}" y="${-hd}" width="${w}" height="${d}" rx="4" fill="${color}" fill-opacity="0.35" stroke="${stroke}" stroke-width="1.5"/>
        <rect x="${-hw}" y="${-hd}" width="${w}" height="${Math.max(5, d * 0.22)}" rx="2" fill="${color}" fill-opacity="0.65"/>
      `;
    case 'wardrobe':
      return svg`
        <rect x="${-hw}" y="${-hd}" width="${w}" height="${d}" rx="2" fill="${color}" fill-opacity="0.35" stroke="${stroke}" stroke-width="1.8"/>
        <line x1="0" y1="${-hd}" x2="0" y2="${hd}" stroke="${stroke}" stroke-width="1.2" opacity="0.6"/>
        <line x1="${-hw}" y1="${-hd}" x2="${hw}" y2="${hd}" stroke="${stroke}" stroke-width="0.9" stroke-dasharray="4 4" opacity="0.35"/>
      `;
    case 'table_rect':
      return svg`
        <rect x="${-hw}" y="${-hd}" width="${w}" height="${d}" rx="3" fill="${color}" fill-opacity="0.38" stroke="${stroke}" stroke-width="2"/>
        <rect x="${-hw + 6}" y="${-hd + 6}" width="${Math.max(2, w - 12)}" height="${Math.max(2, d - 12)}" rx="2" fill="none" stroke="${stroke}" stroke-width="1" opacity="0.45"/>
      `;
    case 'cabinet_table':
      return svg`
        <rect x="${-hw}" y="${-hd}" width="${w}" height="${d}" rx="3" fill="${color}" fill-opacity="0.45" stroke="${stroke}" stroke-width="2"/>
        <rect x="${-hw + 5}" y="${-hd + 5}" width="${Math.max(4, w - 10)}" height="${Math.max(4, d - 10)}" rx="2" fill="none" stroke="${stroke}" stroke-width="1" opacity="0.45"/>
        <line x1="0" y1="${hd - 10}" x2="0" y2="${hd}" stroke="${stroke}" stroke-width="1.4" opacity="0.7"/>
        <line x1="${-w * 0.16}" y1="${hd - 4}" x2="${-w * 0.05}" y2="${hd - 4}" stroke="${stroke}" stroke-width="2" stroke-linecap="round"/>
        <line x1="${w * 0.05}" y1="${hd - 4}" x2="${w * 0.16}" y2="${hd - 4}" stroke="${stroke}" stroke-width="2" stroke-linecap="round"/>
      `;
    case 'desk':
      return svg`
        <rect x="${-hw}" y="${-hd}" width="${w}" height="${d}" rx="3" fill="${color}" fill-opacity="0.38" stroke="${stroke}" stroke-width="1.8"/>
        <rect x="${-w * 0.25}" y="${-hd + 6}" width="${w * 0.5}" height="${Math.max(4, d * 0.12)}" rx="1" fill="#1e293b" stroke="${stroke}" stroke-width="1"/>
        <rect x="${-w * 0.2}" y="${-hd + d * 0.36}" width="${w * 0.36}" height="${Math.max(6, d * 0.22)}" rx="1" fill="#ffffff" fill-opacity="0.65" stroke="${stroke}" stroke-width="0.9"/>
      `;
    case 'tv':
      return svg`
        <rect x="${-hw}" y="${-hd}" width="${w}" height="${d}" rx="3" fill="${color}" fill-opacity="0.38" stroke="${stroke}" stroke-width="1.8"/>
        <rect x="${-w * 0.4}" y="${-hd + d * 0.2}" width="${w * 0.8}" height="${Math.max(4, d * 0.22)}" rx="1" fill="#0f172a" stroke="#38bdf8" stroke-width="1.2"/>
      `;
    case 'tv_wall':
      return svg`
        <rect x="${-hw}" y="${-hd}" width="${w}" height="${d}" rx="1" fill="${color}" fill-opacity="0.85" stroke="${stroke}" stroke-width="1.2"/>
        <line x1="${-hw + 2}" y1="${hd}" x2="${hw - 2}" y2="${hd}" stroke="#38bdf8" stroke-width="2" stroke-linecap="round"/>
      `;
    case 'kitchen_counter':
      return svg`
        <rect x="${-hw}" y="${-hd}" width="${w}" height="${d}" rx="2" fill="${color}" fill-opacity="0.35" stroke="${stroke}" stroke-width="1.8"/>
        <rect x="${-hw}" y="${-hd}" width="${w}" height="${Math.max(4, d * 0.12)}" fill="${color}" fill-opacity="0.65"/>
        <rect x="${-hw + w * 0.1}" y="${-hd + d * 0.24}" width="${w * 0.26}" height="${d * 0.56}" rx="3" fill="#e0f2fe" fill-opacity="0.5" stroke="${stroke}" stroke-width="1"/>
        <circle cx="${-hw + w * 0.23}" cy="${-hd + d * 0.52}" r="2.5" fill="${stroke}"/>
      `;
    case 'stove':
      return svg`
        <rect x="${-hw}" y="${-hd}" width="${w}" height="${d}" rx="3" fill="${color}" fill-opacity="0.4" stroke="${stroke}" stroke-width="1.8"/>
        <circle cx="${-w * 0.22}" cy="${-d * 0.2}" r="${Math.min(w, d) * 0.16}" fill="#1e293b" fill-opacity="0.7" stroke="${stroke}" stroke-width="1.2"/>
        <circle cx="${w * 0.22}" cy="${-d * 0.2}" r="${Math.min(w, d) * 0.13}" fill="#1e293b" fill-opacity="0.7" stroke="${stroke}" stroke-width="1.2"/>
        <circle cx="${-w * 0.22}" cy="${d * 0.18}" r="${Math.min(w, d) * 0.13}" fill="#1e293b" fill-opacity="0.7" stroke="${stroke}" stroke-width="1.2"/>
        <circle cx="${w * 0.22}" cy="${d * 0.18}" r="${Math.min(w, d) * 0.16}" fill="#1e293b" fill-opacity="0.7" stroke="${stroke}" stroke-width="1.2"/>
      `;
    case 'fridge':
      return svg`
        <rect x="${-hw}" y="${-hd}" width="${w}" height="${d}" rx="3" fill="${color}" fill-opacity="0.45" stroke="${stroke}" stroke-width="1.8"/>
        <line x1="${-hw}" y1="${hd - 5}" x2="${hw}" y2="${hd - 5}" stroke="${stroke}" stroke-width="1.8"/>
        <line x1="${-w * 0.15}" y1="0" x2="${w * 0.15}" y2="0" stroke="${stroke}" stroke-width="1.2" opacity="0.6"/>
        <line x1="0" y1="${-d * 0.15}" x2="0" y2="${d * 0.15}" stroke="${stroke}" stroke-width="1.2" opacity="0.6"/>
      `;
    case 'washer':
      return svg`
        <rect x="${-hw}" y="${-hd}" width="${w}" height="${d}" rx="3" fill="${color}" fill-opacity="0.45" stroke="${stroke}" stroke-width="1.8"/>
        <circle cx="0" cy="${d * 0.06}" r="${Math.min(w, d) * 0.3}" fill="#38bdf8" fill-opacity="0.3" stroke="${stroke}" stroke-width="1.5"/>
        <line x1="${-hw + 4}" y1="${-hd + d * 0.18}" x2="${hw - 4}" y2="${-hd + d * 0.18}" stroke="${stroke}" stroke-width="1"/>
      `;
    case 'shower':
      return svg`
        <rect x="${-hw}" y="${-hd}" width="${w}" height="${d}" rx="4" fill="${color}" fill-opacity="0.28" stroke="${stroke}" stroke-width="1.8"/>
        <line x1="${-hw}" y1="${-hd}" x2="${hw}" y2="${hd}" stroke="${stroke}" stroke-width="0.9" stroke-dasharray="4 3" opacity="0.5"/>
        <line x1="${hw}" y1="${-hd}" x2="${-hw}" y2="${hd}" stroke="${stroke}" stroke-width="0.9" stroke-dasharray="4 3" opacity="0.5"/>
        <circle cx="0" cy="0" r="4" fill="${stroke}" opacity="0.65"/>
      `;
    case 'rug':
      return svg`
        <rect x="${-hw}" y="${-hd}" width="${w}" height="${d}" rx="3" fill="${color}" fill-opacity="0.22" stroke="${stroke}" stroke-width="1.5" stroke-dasharray="6 4"/>
        <rect x="${-hw + 6}" y="${-hd + 6}" width="${Math.max(2, w - 12)}" height="${Math.max(2, d - 12)}" rx="2" fill="none" stroke="${stroke}" stroke-width="0.9" opacity="0.45"/>
      `;
    case 'rug_round': {
      const r = Math.min(hw, hd);
      return svg`
        <circle cx="0" cy="0" r="${r}" fill="${color}" fill-opacity="0.22" stroke="${stroke}" stroke-width="1.5" stroke-dasharray="6 4"/>
        <circle cx="0" cy="0" r="${Math.max(2, r - 6)}" fill="none" stroke="${stroke}" stroke-width="0.9" opacity="0.45"/>
      `;
    }
    case 'kitchen_sink':
      return svg`
        <rect x="${-hw}" y="${-hd}" width="${w}" height="${d}" rx="2" fill="${color}" fill-opacity="0.35" stroke="${stroke}" stroke-width="1.8"/>
        ${w >= 90 ? svg`
          <rect x="${-hw + w * 0.08}" y="${-hd + d * 0.2}" width="${w * 0.38}" height="${d * 0.6}" rx="4" fill="#e0f2fe" fill-opacity="0.55" stroke="${stroke}" stroke-width="1.2"/>
          <rect x="${w * 0.04}" y="${-hd + d * 0.2}" width="${w * 0.38}" height="${d * 0.6}" rx="4" fill="#e0f2fe" fill-opacity="0.55" stroke="${stroke}" stroke-width="1.2"/>
          <circle cx="${-hw + w * 0.27}" cy="${-hd + d * 0.5}" r="2" fill="${stroke}" opacity="0.7"/>
          <circle cx="${w * 0.23}" cy="${-hd + d * 0.5}" r="2" fill="${stroke}" opacity="0.7"/>
        ` : svg`
          <rect x="${-w * 0.3}" y="${-hd + d * 0.2}" width="${w * 0.6}" height="${d * 0.6}" rx="5" fill="#e0f2fe" fill-opacity="0.55" stroke="${stroke}" stroke-width="1.2"/>
        `}
        <circle cx="0" cy="${-hd + d * 0.12}" r="2.5" fill="${stroke}"/>
      `;
    case 'oven':
      return svg`
        <rect x="${-hw}" y="${-hd}" width="${w}" height="${d}" rx="3" fill="${color}" fill-opacity="0.45" stroke="${stroke}" stroke-width="1.8"/>
        <rect x="${-w * 0.32}" y="${-d * 0.1}" width="${w * 0.64}" height="${d * 0.36}" rx="2" fill="#0f172a" fill-opacity="0.75" stroke="#fb923c" stroke-width="1"/>
        <line x1="${-w * 0.3}" y1="${-d * 0.24}" x2="${w * 0.3}" y2="${-d * 0.24}" stroke="${stroke}" stroke-width="1.5"/>
      `;
    case 'upper_cabinet':
      // Overhead element: dashed outline like a plan's "above cut plane" convention
      return svg`
        <rect x="${-hw}" y="${-hd}" width="${w}" height="${d}" rx="2" fill="${color}" fill-opacity="0.2" stroke="${stroke}" stroke-width="1.5" stroke-dasharray="5 3"/>
        <line x1="${-hw}" y1="${-hd}" x2="${hw}" y2="${hd}" stroke="${stroke}" stroke-width="0.8" opacity="0.4"/>
      `;
    case 'armchair':
      return svg`
        <rect x="${-hw}" y="${-hd}" width="${w}" height="${d}" rx="6" fill="${color}" fill-opacity="0.38" stroke="${stroke}" stroke-width="1.8"/>
        <rect x="${-hw + 3}" y="${-hd + 3}" width="${w - 6}" height="${Math.max(6, d * 0.24)}" rx="3" fill="${color}" fill-opacity="0.6"/>
        <rect x="${-hw + 2}" y="${-hd + 4}" width="${Math.max(5, w * 0.14)}" height="${d - 8}" rx="2" fill="${color}" fill-opacity="0.5"/>
        <rect x="${hw - Math.max(5, w * 0.14) - 2}" y="${-hd + 4}" width="${Math.max(5, w * 0.14)}" height="${d - 8}" rx="2" fill="${color}" fill-opacity="0.5"/>
      `;
    case 'coffee_table':
      return svg`
        <rect x="${-hw}" y="${-hd}" width="${w}" height="${d}" rx="5" fill="${color}" fill-opacity="0.38" stroke="${stroke}" stroke-width="1.8"/>
        <rect x="${-hw + 6}" y="${-hd + 6}" width="${Math.max(2, w - 12)}" height="${Math.max(2, d - 12)}" rx="3" fill="none" stroke="${stroke}" stroke-width="1" opacity="0.5"/>
      `;
    case 'bookshelf':
      return svg`
        <rect x="${-hw}" y="${-hd}" width="${w}" height="${d}" rx="2" fill="${color}" fill-opacity="0.42" stroke="${stroke}" stroke-width="1.8"/>
        <line x1="${-hw + 6}" y1="0" x2="${hw - 6}" y2="0" stroke="${stroke}" stroke-width="1.5" stroke-dasharray="6 4"/>
      `;
    case 'fireplace':
      return svg`
        <rect x="${-hw}" y="${-hd}" width="${w}" height="${d}" rx="2" fill="${color}" fill-opacity="0.45" stroke="${stroke}" stroke-width="1.8"/>
        <rect x="${-w * 0.32}" y="${-d * 0.28}" width="${w * 0.64}" height="${d * 0.56}" rx="2" fill="#0f172a" stroke="${stroke}" stroke-width="1"/>
        <ellipse cx="0" cy="0" rx="${w * 0.16}" ry="${d * 0.18}" fill="#f97316" fill-opacity="0.85"/>
      `;
    case 'piano':
      return svg`
        <rect x="${-hw}" y="${-hd}" width="${w}" height="${d}" rx="2" fill="${color}" fill-opacity="0.55" stroke="${stroke}" stroke-width="1.8"/>
        <rect x="${-hw + 5}" y="${hd - Math.max(6, d * 0.28) - 2}" width="${w - 10}" height="${Math.max(6, d * 0.28)}" rx="1" fill="#ffffff" fill-opacity="0.9" stroke="#0f172a" stroke-width="1"/>
      `;
    case 'nightstand':
      return svg`
        <rect x="${-hw}" y="${-hd}" width="${w}" height="${d}" rx="3" fill="${color}" fill-opacity="0.42" stroke="${stroke}" stroke-width="1.6"/>
        <circle cx="0" cy="0" r="${Math.min(w, d) * 0.24}" fill="#fef08a" fill-opacity="0.65" stroke="${stroke}" stroke-width="1"/>
      `;
    case 'crib':
      return svg`
        <rect x="${-hw}" y="${-hd}" width="${w}" height="${d}" rx="3" fill="${color}" fill-opacity="0.35" stroke="${stroke}" stroke-width="2" stroke-dasharray="5 3"/>
        <rect x="${-hw + 6}" y="${-hd + 6}" width="${Math.max(4, w - 12)}" height="${Math.max(4, d - 12)}" rx="2" fill="#e0f2fe" fill-opacity="0.55" stroke="${stroke}" stroke-width="1"/>
      `;
    case 'kitchen_island':
      return svg`
        <rect x="${-hw}" y="${-hd}" width="${w}" height="${d}" rx="3" fill="${color}" fill-opacity="0.38" stroke="${stroke}" stroke-width="1.8"/>
        <rect x="${-hw + 6}" y="${-hd + 6}" width="${Math.max(4, w - 12)}" height="${Math.max(4, d * 0.62)}" rx="2" fill="none" stroke="${stroke}" stroke-width="1" opacity="0.55"/>
        <circle cx="${-w * 0.28}" cy="${hd - 10}" r="6" fill="${color}" fill-opacity="0.45" stroke="${stroke}" stroke-width="1"/>
        <circle cx="0" cy="${hd - 10}" r="6" fill="${color}" fill-opacity="0.45" stroke="${stroke}" stroke-width="1"/>
        <circle cx="${w * 0.28}" cy="${hd - 10}" r="6" fill="${color}" fill-opacity="0.45" stroke="${stroke}" stroke-width="1"/>
      `;
    case 'dishwasher':
      return svg`
        <rect x="${-hw}" y="${-hd}" width="${w}" height="${d}" rx="3" fill="${color}" fill-opacity="0.42" stroke="${stroke}" stroke-width="1.6"/>
        <line x1="${-hw + 4}" y1="${hd - 5}" x2="${hw - 4}" y2="${hd - 5}" stroke="${stroke}" stroke-width="1.8"/>
        <circle cx="0" cy="-2" r="${Math.min(w, d) * 0.22}" fill="none" stroke="#38bdf8" stroke-width="1.3"/>
      `;
    case 'microwave':
      return svg`
        <rect x="${-hw}" y="${-hd}" width="${w}" height="${d}" rx="2" fill="${color}" fill-opacity="0.45" stroke="${stroke}" stroke-width="1.5"/>
        <rect x="${-hw + 4}" y="${-hd + 4}" width="${w * 0.62}" height="${d - 8}" rx="1" fill="#0f172a" fill-opacity="0.7"/>
      `;
    case 'bidet':
      return svg`
        <rect x="${-w * 0.3}" y="${-hd}" width="${w * 0.6}" height="${d * 0.24}" rx="2" fill="${color}" fill-opacity="0.5" stroke="${stroke}" stroke-width="1.4"/>
        <ellipse cx="0" cy="${d * 0.14}" rx="${Math.max(2, hw * 0.85)}" ry="${Math.max(2, d * 0.34)}" fill="${color}" fill-opacity="0.35" stroke="${stroke}" stroke-width="1.4"/>
      `;
    case 'pool':
      return svg`
        <rect x="${-hw}" y="${-hd}" width="${w}" height="${d}" rx="6" fill="#e2e8f0" fill-opacity="0.35" stroke="${stroke}" stroke-width="2"/>
        <rect x="${-hw + 10}" y="${-hd + 10}" width="${Math.max(8, w - 20)}" height="${Math.max(8, d - 20)}" rx="4" fill="${color}" fill-opacity="0.55" stroke="#7dd3fc" stroke-width="1.5"/>
      `;
    case 'tree': {
      const r = Math.min(hw, hd);
      const treeCol = color || '#22c55e';
      return svg`
        <circle r="${r}" fill="${treeCol}" fill-opacity="0.32" stroke="${treeCol}" stroke-width="1.8"/>
        <circle cx="${-r * 0.28}" cy="${-r * 0.2}" r="${r * 0.52}" fill="${treeCol}" fill-opacity="0.52"/>
        <circle cx="${r * 0.28}" cy="${r * 0.15}" r="${r * 0.48}" fill="${treeCol}" fill-opacity="0.45"/>
        <circle r="${Math.max(3, r * 0.16)}" fill="#78350f"/>
      `;
    }
    case 'car':
      return svg`
        <rect x="${-hw}" y="${-hd}" width="${w}" height="${d}" rx="12" fill="${color}" fill-opacity="0.45" stroke="${stroke}" stroke-width="2"/>
        <rect x="${-w * 0.36}" y="${-d * 0.24}" width="${w * 0.72}" height="${d * 0.16}" rx="4" fill="#0f172a" fill-opacity="0.7" stroke="#7dd3fc" stroke-width="1"/>
        <rect x="${-w * 0.34}" y="${d * 0.16}" width="${w * 0.68}" height="${d * 0.11}" rx="3" fill="#0f172a" fill-opacity="0.7"/>
      `;
    case 'grill':
      return svg`
        <rect x="${-hw}" y="${-hd}" width="${w}" height="${d}" rx="3" fill="${color}" fill-opacity="0.5" stroke="${stroke}" stroke-width="1.8"/>
        <rect x="${-w * 0.32}" y="${-d * 0.32}" width="${w * 0.64}" height="${d * 0.64}" rx="2" fill="#0f172a" stroke="#f97316" stroke-width="1.3"/>
      `;
    case 'recliner':
      return svg`
        <rect x="${-hw}" y="${-hd}" width="${w}" height="${d}" rx="6" fill="${color}" fill-opacity="0.4" stroke="${stroke}" stroke-width="1.8"/>
        <rect x="${-hw + 3}" y="${-hd + 3}" width="${w - 6}" height="${d * 0.24}" rx="3" fill="${color}" fill-opacity="0.65"/>
        <rect x="${-hw + 8}" y="${hd - d * 0.22}" width="${w - 16}" height="${d * 0.18}" rx="2" fill="#ffffff" fill-opacity="0.3" stroke="${stroke}" stroke-width="1"/>
      `;
    case 'bench':
      return svg`
        <rect x="${-hw}" y="${-hd}" width="${w}" height="${d}" rx="3" fill="${color}" fill-opacity="0.4" stroke="${stroke}" stroke-width="1.6"/>
        <line x1="${-hw + 4}" y1="0" x2="${hw - 4}" y2="0" stroke="${stroke}" stroke-width="1" opacity="0.6"/>
      `;
    case 'side_table':
      return svg`
        <circle r="${Math.min(hw, hd)}" fill="${color}" fill-opacity="0.42" stroke="${stroke}" stroke-width="1.6"/>
        <circle r="${Math.min(hw, hd) * 0.35}" fill="#fef08a" fill-opacity="0.55"/>
      `;
    case 'fridge_double':
      return svg`
        <rect x="${-hw}" y="${-hd}" width="${w}" height="${d}" rx="3" fill="${color}" fill-opacity="0.48" stroke="${stroke}" stroke-width="1.8"/>
        <line x1="0" y1="${-hd}" x2="0" y2="${hd}" stroke="${stroke}" stroke-width="1.6"/>
        <line x1="${-hw}" y1="${hd - 5}" x2="${hw}" y2="${hd - 5}" stroke="${stroke}" stroke-width="1.8"/>
      `;
    case 'dryer':
      return svg`
        <rect x="${-hw}" y="${-hd}" width="${w}" height="${d}" rx="3" fill="${color}" fill-opacity="0.45" stroke="${stroke}" stroke-width="1.8"/>
        <circle cx="0" cy="${d * 0.06}" r="${Math.min(w, d) * 0.3}" fill="#fb923c" fill-opacity="0.35" stroke="${stroke}" stroke-width="1.5"/>
      `;
    default:
      return svg`
        <rect x="${-hw}" y="${-hd}" width="${w}" height="${d}" rx="3" fill="${color}" fill-opacity="0.35" stroke="${stroke}" stroke-width="1.5"/>
      `;
  }
}

export class FloorplanView2D extends LitElement {
  static properties = {
    config: { type: Object },
    hass: { attribute: false },
    entities: { type: Object },
    viewSubMode: { type: String },
    deviceFilters: { type: Object },
    heatmapSensorType: { type: String },
    selectedRoomId: { type: String },
    focusTarget: { type: Object },
    editorSelection: { type: Object },
    _panX: { state: true },
    _panY: { state: true },
    _zoom: { state: true },
    _isPanning: { state: true },
    _tooltip: { state: true },
  };

  static styles = css`
    :host {
      display: block;
      width: 100%;
      height: 100%;
      position: relative;
      cursor: grab;
      overflow: hidden;
      touch-action: none;
      background:
        radial-gradient(circle at 50% 45%, rgba(56, 189, 248, 0.08) 0%, transparent 62%),
        radial-gradient(rgba(148, 163, 184, 0.14) 1px, transparent 1px),
        #111827;
      background-size: 100% 100%, 24px 24px, 100% 100%;
    }
    :host(.light-bg) {
      background:
        radial-gradient(circle at 50% 45%, rgba(14, 165, 233, 0.06) 0%, transparent 62%),
        radial-gradient(rgba(100, 116, 139, 0.18) 1px, transparent 1px),
        #eef2f7;
      background-size: 100% 100%, 24px 24px, 100% 100%;
    }
    .viewport-group.smooth-zoom {
      transition: transform 0.65s cubic-bezier(0.22, 1, 0.36, 1);
    }
    @keyframes standby-ping {
      0% { r: 16; opacity: 0.9; stroke-width: 4; }
      100% { r: 68; opacity: 0; stroke-width: 1; }
    }
    .standby-ping {
      fill: none;
      stroke: #38bdf8;
      animation: standby-ping 1.5s cubic-bezier(0, 0, 0.2, 1) infinite;
      pointer-events: none;
    }
    @keyframes media-wave {
      0% { r: 18; opacity: 0.65; }
      100% { r: 38; opacity: 0; }
    }
    .media-wave {
      fill: none;
      stroke-width: 2;
      animation: media-wave 2s ease-out infinite;
      pointer-events: none;
    }
    :host(.panning) {
      cursor: grabbing;
    }
    .room {
      cursor: pointer;
      transition: fill 0.3s ease, opacity 0.25s ease;
    }
    .room:hover {
      filter: brightness(0.95);
    }
    .room-walls {
      stroke-linecap: square;
      stroke-linejoin: miter;
    }
    .editor-selected {
      stroke: #03a9f4;
      stroke-width: 3;
      stroke-dasharray: 6, 4;
    }
    .entity-badge {
      cursor: pointer;
      transition: transform 0.15s ease;
    }
    .entity-badge:hover .badge-bg {
      filter: brightness(1.08);
    }
    text {
      pointer-events: none;
      user-select: none;
    }
    .fp-tooltip {
      position: absolute;
      z-index: 20;
      pointer-events: none;
      padding: 6px 10px;
      border-radius: 6px;
      background: rgba(15, 23, 42, 0.92);
      color: #f8fafc;
      font-size: 0.76rem;
      line-height: 1.3;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.4);
      border: 1px solid rgba(255, 255, 255, 0.12);
      transform: translate(-50%, -125%);
      white-space: nowrap;
    }
    .fp-tooltip-state {
      color: #94a3b8;
      font-size: 0.72rem;
    }
  `;

  constructor() {
    super();
    this._uid = Math.random().toString(36).slice(2, 8);
    this._panX = 0;
    this._panY = 0;
    this._zoom = 1;
    this._isPanning = false;
    this._lastPointer = { x: 0, y: 0 };
    this._panStart = { x: 0, y: 0 };
    this._didPan = false;
    this._activePointers = new Set();
    this._lastPinchDist = 0;
    this._cachedBounds = null;
    this._lastConfigForBounds = null;
    this._wallPathCache = new Map();
    this._lastConfigForWalls = null;
    this._entityPosCache = new Map();
    this._lastConfigForEntityPos = null;
    this._tooltip = null;
  }

  connectedCallback() {
    super.connectedCallback();
    this._boundPointerMove = this._handlePointerMove.bind(this);
    this._boundPointerUp = this._handlePointerUp.bind(this);
    this._boundTouchMove = this._handleTouchMove.bind(this);
    this.addEventListener('touchmove', this._boundTouchMove, { passive: false });
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    window.removeEventListener('pointermove', this._boundPointerMove);
    window.removeEventListener('pointerup', this._boundPointerUp);
    this.removeEventListener('touchmove', this._boundTouchMove, { passive: false });
    this._activePointers.clear();
  }

  updated(changedProperties) {
    super.updated?.(changedProperties);
    this.classList.toggle('panning', this._isPanning);
    const isLight = this.hass?.themes?.darkMode === false;
    this.classList.toggle('light-bg', isLight);

    if (changedProperties.has('focusTarget') && this._cachedBounds) {
      const ft = this.focusTarget;
      const b = this._cachedBounds;
      const vbCenterX = b.minX - DIMENSIONS.VIEW_2D_PADDING + b.vbWidth / 2;
      const vbCenterZ = b.minZ - DIMENSIONS.VIEW_2D_PADDING + b.vbHeight / 2;
      if (ft && typeof ft.x === 'number' && typeof ft.z === 'number') {
        const z = 2.05;
        this._smoothZoom = true;
        this._zoom = z;
        this._panX = vbCenterX - ft.x * z;
        this._panY = vbCenterZ - ft.z * z;
      } else {
        this._smoothZoom = true;
        this._zoom = 1;
        this._panX = 0;
        this._panY = 0;
      }
    }
  }

  _screenToSvg(clientX, clientY) {
    const svgEl = this.shadowRoot?.querySelector('svg');
    if (!svgEl) return null;
    const pt = svgEl.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;
    const ctm = svgEl.getScreenCTM();
    if (!ctm) return null;
    return pt.matrixTransform(ctm.inverse());
  }

  _handleWheel(e) {
    e.preventDefault();
    this._smoothZoom = false;
    const pt = this._screenToSvg(e.clientX, e.clientY);
    if (!pt) return;
    const factor = 1 - e.deltaY * DIMENSIONS.ZOOM_SENSITIVITY;
    const newZoom = Math.max(DIMENSIONS.ZOOM_MIN, Math.min(DIMENSIONS.ZOOM_MAX, this._zoom * factor));
    this._panX = pt.x - (pt.x - this._panX) * (newZoom / this._zoom);
    this._panY = pt.y - (pt.y - this._panY) * (newZoom / this._zoom);
    this._zoom = newZoom;
  }

  _handlePointerDown(e) {
    if (e.button !== 0) return;
    this._activePointers.add(e.pointerId);
    if (this._activePointers.size > 1) {
      // Multi-touch pinch gesture — disable single-finger pan
      this._isPanning = false;
      return;
    }
    this._panStart = { x: e.clientX, y: e.clientY };
    this._lastPointer = { x: e.clientX, y: e.clientY };
    this._didPan = false;
    this._smoothZoom = false;
    this._isPanning = true;
    window.addEventListener('pointermove', this._boundPointerMove);
    window.addEventListener('pointerup', this._boundPointerUp);
  }

  _handlePointerMove(e) {
    if (!this._isPanning || this._activePointers.size > 1) return;
    const totalDx = e.clientX - this._panStart.x;
    const totalDy = e.clientY - this._panStart.y;
    const dx = e.clientX - this._lastPointer.x;
    const dy = e.clientY - this._lastPointer.y;
    if (Math.hypot(totalDx, totalDy) > DIMENSIONS.PAN_DRAG_THRESHOLD) {
      if (!this._didPan) {
        this._didPan = true;
        this.setPointerCapture?.(e.pointerId);
        if (this.selectedRoomId) {
          this.dispatchEvent(new CustomEvent('room-select', { detail: { room: null }, bubbles: true, composed: true }));
        }
      }
    }
    const svgEl = this.shadowRoot?.querySelector('svg');
    if (!svgEl || !this._vbWidth || !this._vbHeight) return;
    const rect = svgEl.getBoundingClientRect();
    const scale = Math.min(rect.width / this._vbWidth, rect.height / this._vbHeight);
    if (scale <= 0) return;
    this._panX += dx / scale;
    this._panY += dy / scale;
    this._lastPointer = { x: e.clientX, y: e.clientY };
  }

  _handlePointerUp(e) {
    this._activePointers.delete(e.pointerId);
    if (!this._isPanning) return;
    this._isPanning = false;
    if (this._didPan) this.releasePointerCapture?.(e.pointerId);
    window.removeEventListener('pointermove', this._boundPointerMove);
    window.removeEventListener('pointerup', this._boundPointerUp);
  }

  /**
   * Compute and memoize room fill, wall (with door cutouts) and open-wall paths.
   */
  _getRoomPaths(room) {
    if (this.config !== this._lastConfigForWalls) {
      this._wallPathCache = new Map();
      this._lastConfigForWalls = this.config;
    }
    const cached = this._wallPathCache.get(room.id);
    if (cached) return cached;

    const fillPathData = room.points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p[0]} ${p[1]}`).join(' ') + ' Z';
    const wallSegments = [];
    const openWallSegments = [];
    const wallIndices = room.walls || [...Array(room.points.length).keys()];
    const openWallSet = new Set(room.open_walls || []);

    wallIndices.forEach((i) => {
      const a = room.points[i];
      const b = room.points[(i + 1) % room.points.length];
      if (!a || !b) return;
      const isOpen = openWallSet.has(i);

      if (isOpen) {
        openWallSegments.push(`M ${a[0]} ${a[1]} L ${b[0]} ${b[1]}`);
        return;
      }

      const dx = b[0] - a[0];
      const dz = b[1] - a[1];
      const wallLength = Math.hypot(dx, dz);
      if (wallLength < 0.001) return;
      const dirX = dx / wallLength;
      const dirZ = dz / wallLength;

      const doorsOnWall = [];
      if (this.config.doors) {
        this.config.doors.forEach((door) => {
          const d = getProjectedDist(door.x, door.z, a[0], a[1], b[0], b[1]);
          if (d !== null) {
            const doorW = door.w || DIMENSIONS.DOOR_WIDTH;
            const offset = typeof door.offset === 'number' ? door.offset : 0;
            doorsOnWall.push({ dist: d + offset, halfWidth: doorW / 2 });
          }
        });
      }
      doorsOnWall.sort((x, y) => x.dist - y.dist);

      let prevEnd = 0;
      doorsOnWall.forEach((door) => {
        const doorStart = Math.max(0, door.dist - door.halfWidth);
        const doorEnd = Math.min(wallLength, door.dist + door.halfWidth);
        if (doorStart > prevEnd + 1) {
          wallSegments.push(
            `M ${a[0] + dirX * prevEnd} ${a[1] + dirZ * prevEnd} L ${a[0] + dirX * doorStart} ${a[1] + dirZ * doorStart}`
          );
        }
        prevEnd = Math.max(prevEnd, doorEnd);
      });

      if (prevEnd < wallLength - 1) {
        wallSegments.push(`M ${a[0] + dirX * prevEnd} ${a[1] + dirZ * prevEnd} L ${b[0]} ${b[1]}`);
      } else if (doorsOnWall.length === 0) {
        wallSegments.push(`M ${a[0]} ${a[1]} L ${b[0]} ${b[1]}`);
      }
    });

    const result = {
      fillPathData,
      wallPathData: wallSegments.join(' '),
      openWallPathData: openWallSegments.join(' '),
    };
    this._wallPathCache.set(room.id, result);
    return result;
  }

  _showTooltip(e, label, stateText) {
    const rect = this.getBoundingClientRect();
    this._tooltip = {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
      label,
      state: stateText,
    };
  }

  _hideTooltip() {
    this._tooltip = null;
  }

  render() {
    if (!this.config) return html``;

    const rooms = this.config.rooms || [];
    if (rooms.length === 0) {
      return html`<div style="display:flex;align-items:center;justify-content:center;height:100%;opacity:0.55;font-size:0.9rem">${t('card.error.noConfig')}</div>`;
    }

    // Memoize bounds — only recalculate when config reference changes
    if (this.config !== this._lastConfigForBounds) {
      let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity;
      rooms.forEach((r) => {
        (r.points || []).forEach((p) => {
          minX = Math.min(minX, p[0]);
          maxX = Math.max(maxX, p[0]);
          minZ = Math.min(minZ, p[1]);
          maxZ = Math.max(maxZ, p[1]);
        });
      });
      if (!Number.isFinite(minX)) {
        minX = 0; minZ = 0; maxX = 400; maxZ = 300;
      }
      const padding = DIMENSIONS.VIEW_2D_PADDING;
      this._cachedBounds = {
        minX, minZ, maxX, maxZ,
        vbWidth: Math.max(10, maxX - minX + padding * 2),
        vbHeight: Math.max(10, maxZ - minZ + padding * 2),
      };
      this._lastConfigForBounds = this.config;
    }
    const { minX, minZ, maxX, maxZ, vbWidth, vbHeight } = this._cachedBounds;
    const viewBox = `${minX - DIMENSIONS.VIEW_2D_PADDING} ${minZ - DIMENSIONS.VIEW_2D_PADDING} ${vbWidth} ${vbHeight}`;
    this._vbWidth = vbWidth;
    this._vbHeight = vbHeight;

    const roomMap = new Map(rooms.map((r) => [r.id, r]));

    // Memoize entity positions — only recompute when config reference changes
    if (this.config !== this._lastConfigForEntityPos) {
      this._entityPosCache = new Map();
      this._lastConfigForEntityPos = this.config;
    }

    // Exterior sensor for heatmap edge color (filtered by active heatmapSensorType)
    const isHeatmap = this.viewSubMode === 'heatmap';
    let extVal = null;
    let extColor = COLORS.CLIMATE_EXTERIOR_DEFAULT;
    if (isHeatmap) {
      const ext = findExteriorSensorValue(this.config.entities || [], this.entities, this.heatmapSensorType || 'temperature');
      if (ext.sensor && !Number.isNaN(ext.value)) {
        extVal = ext.value;
        extColor = getHeatmapColor(this.heatmapSensorType || 'temperature', extVal, undefined, undefined);
      }
    }

    const transform = `translate(${this._panX}, ${this._panY}) scale(${this._zoom})`;
    const isDark = this.hass?.themes?.darkMode !== false;
    const wallStrokeColor = isDark ? '#3a3f4b' : COLORS.WALL_2D;

    return html`
      <svg
        width="100%"
        height="100%"
        viewBox="${viewBox}"
        preserveAspectRatio="xMidYMid meet"
        @wheel="${this._handleWheel}"
        @pointerdown="${this._handlePointerDown}"
        @dblclick="${this._handleDoubleClick}"
      >
        <defs>
          <filter id="fp-drop-${this._uid}" x="-5%" y="-5%" width="110%" height="110%">
            <feDropShadow dx="0" dy="3" stdDeviation="4" flood-color="#000000" flood-opacity="0.22" />
          </filter>
          <filter id="badge-shadow-${this._uid}" x="-30%" y="-30%" width="160%" height="160%">
            <feDropShadow dx="0" dy="2" stdDeviation="2.5" flood-color="#000000" flood-opacity="0.35" />
          </filter>
          <pattern id="floor-pat-${this._uid}-wood" width="80" height="24" patternUnits="userSpaceOnUse">
            <line x1="0" y1="0" x2="80" y2="0" stroke="rgba(0,0,0,0.18)" stroke-width="1"/>
            <line x1="0" y1="12" x2="80" y2="12" stroke="rgba(0,0,0,0.15)" stroke-width="1"/>
            <line x1="36" y1="0" x2="36" y2="12" stroke="rgba(0,0,0,0.14)" stroke-width="1"/>
            <line x1="70" y1="12" x2="70" y2="24" stroke="rgba(0,0,0,0.14)" stroke-width="1"/>
          </pattern>
          <pattern id="floor-pat-${this._uid}-carpet" width="12" height="12" patternUnits="userSpaceOnUse">
            <circle cx="3" cy="3" r="1" fill="rgba(0,0,0,0.12)"/>
            <circle cx="9" cy="9" r="1" fill="rgba(255,255,255,0.16)"/>
          </pattern>
          <pattern id="floor-pat-${this._uid}-stone" width="64" height="44" patternUnits="userSpaceOnUse">
            <rect x="1" y="1" width="30" height="20" rx="2" fill="none" stroke="rgba(0,0,0,0.18)" stroke-width="1.2"/>
            <rect x="33" y="1" width="30" height="20" rx="2" fill="none" stroke="rgba(0,0,0,0.15)" stroke-width="1.2"/>
            <rect x="-15" y="23" width="30" height="20" rx="2" fill="none" stroke="rgba(0,0,0,0.16)" stroke-width="1.2"/>
            <rect x="17" y="23" width="30" height="20" rx="2" fill="none" stroke="rgba(0,0,0,0.18)" stroke-width="1.2"/>
            <rect x="49" y="23" width="30" height="20" rx="2" fill="none" stroke="rgba(0,0,0,0.15)" stroke-width="1.2"/>
          </pattern>
          <pattern id="floor-pat-${this._uid}-ceramic" width="40" height="40" patternUnits="userSpaceOnUse">
            <path d="M 40 0 L 0 0 0 40" fill="none" stroke="rgba(0,0,0,0.18)" stroke-width="1.2"/>
          </pattern>
          <pattern id="floor-pat-${this._uid}-grass" width="28" height="28" patternUnits="userSpaceOnUse">
            <path d="M5 12 l2-5 l2 5 M18 24 l2-5 l2 5 M22 8 l1.5-4 l1.5 4" fill="none" stroke="rgba(0,0,0,0.18)" stroke-width="1.1"/>
          </pattern>
          <pattern id="floor-pat-${this._uid}-dirt" width="26" height="26" patternUnits="userSpaceOnUse">
            <circle cx="5" cy="7" r="1.4" fill="rgba(0,0,0,0.18)"/>
            <circle cx="17" cy="5" r="1" fill="rgba(255,255,255,0.14)"/>
            <circle cx="12" cy="18" r="1.6" fill="rgba(0,0,0,0.16)"/>
            <circle cx="22" cy="21" r="1.1" fill="rgba(0,0,0,0.14)"/>
          </pattern>
          <pattern id="floor-pat-${this._uid}-concrete" width="36" height="36" patternUnits="userSpaceOnUse">
            <circle cx="8" cy="10" r="1" fill="rgba(0,0,0,0.11)"/>
            <circle cx="26" cy="22" r="1.2" fill="rgba(0,0,0,0.09)"/>
            <circle cx="18" cy="30" r="0.9" fill="rgba(255,255,255,0.14)"/>
          </pattern>
          <pattern id="floor-pat-${this._uid}-marble" width="80" height="80" patternUnits="userSpaceOnUse">
            <path d="M0 24 Q25 18 45 42 T80 60" fill="none" stroke="rgba(0,0,0,0.12)" stroke-width="1.3"/>
            <path d="M18 0 Q38 30 62 22 T80 8" fill="none" stroke="rgba(255,255,255,0.2)" stroke-width="1"/>
          </pattern>
          ${isHeatmap ? rooms.map((room) => {
            const sensor = (this.config.entities || []).find((e) => e.room === room.id && isHeatmapRelevant(e, this.heatmapSensorType || 'temperature', this.entities));
            if (sensor && this.entities?.[sensor.entity_id]) {
              const val = parseFloat(this.entities[sensor.entity_id].state);
              const { centerColor, edgeColor } = calculateHeatmapGradientColors(val, extVal, this.heatmapSensorType);
              return svg`
                <radialGradient id="grad-${this._uid}-${_safeSvgId(room.id)}" cx="50%" cy="50%" r="50%" fx="50%" fy="50%">
                  <stop offset="0%" stop-color="${centerColor}" />
                  <stop offset="85%" stop-color="${edgeColor}" />
                </radialGradient>
              `;
            }
            return '';
          }) : ''}
        </defs>

        <g class="viewport-group ${this._smoothZoom ? 'smooth-zoom' : ''}" transform="${transform}">
          <!-- Exterior Background (heatmap mode) -->
          ${isHeatmap ? svg`
            <rect
              x="${minX - DIMENSIONS.VIEW_2D_EXTERIOR_EXPAND}"
              y="${minZ - DIMENSIONS.VIEW_2D_EXTERIOR_EXPAND}"
              width="${maxX - minX + DIMENSIONS.VIEW_2D_EXTERIOR_EXPAND * 2}"
              height="${maxZ - minZ + DIMENSIONS.VIEW_2D_EXTERIOR_EXPAND * 2}"
              fill="${extColor}"
              opacity="0.55"
            />
          ` : ''}

          <!-- Rooms -->
          <g filter="url(#fp-drop-${this._uid})">
            ${rooms.map((room) => {
              const { fillPathData, wallPathData, openWallPathData } = this._getRoomPaths(room);

              let fillColor = room.color;
              let heatmapValue = null;
              let heatmapUnit = '';
              if (isHeatmap) {
                const sensor = (this.config.entities || []).find((e) => e.room === room.id && isHeatmapRelevant(e, this.heatmapSensorType || 'temperature', this.entities));
                if (sensor && this.entities?.[sensor.entity_id]) {
                  fillColor = `url(#grad-${this._uid}-${_safeSvgId(room.id)})`;
                  heatmapValue = this.entities[sensor.entity_id].state;
                  heatmapUnit = this.entities[sensor.entity_id].attributes?.unit_of_measurement || '';
                } else if (room.open_walls?.length > 0) {
                  fillColor = extColor;
                } else {
                  fillColor = COLORS.CLIMATE_MISSING;
                }
              }

              const effectiveSelectedRoomId = this.editorSelection?.type === 'room' ? this.editorSelection.id : this.selectedRoomId;
              const isDimmed = effectiveSelectedRoomId && effectiveSelectedRoomId !== room.id;
              const isEditorSelectedRoom = this.editorSelection?.type === 'room' && this.editorSelection?.id === room.id;
              const roomOpacity = isDimmed ? DIMENSIONS.ENTITIES_3D.ROOM_DIM_OPACITY_2D : 1;
              const floorMat = !isHeatmap && room.floor_material && room.floor_material !== 'default' ? room.floor_material : null;

              return svg`
                <path
                  class="room"
                  d="${fillPathData}"
                  fill="${fillColor}"
                  stroke="none"
                  opacity="${roomOpacity}"
                  @click="${() => this._handleRoomClick(room)}"
                />
                ${floorMat ? svg`
                  <path
                    d="${fillPathData}"
                    fill="url(#floor-pat-${this._uid}-${floorMat})"
                    stroke="none"
                    opacity="${roomOpacity}"
                    pointer-events="none"
                  />
                ` : ''}
                <path
                  class="room-walls ${isEditorSelectedRoom ? 'editor-selected' : ''}"
                  d="${wallPathData}"
                  fill="none"
                  stroke="${isEditorSelectedRoom ? '#03a9f4' : wallStrokeColor}"
                  stroke-width="${isEditorSelectedRoom ? 3 : DIMENSIONS.LINE_WIDTH_2D}"
                  opacity="${roomOpacity}"
                  @click="${() => this._handleRoomClick(room)}"
                />
                ${openWallPathData ? svg`
                  <path
                    d="${openWallPathData}"
                    fill="none"
                    stroke="${isEditorSelectedRoom ? '#03a9f4' : wallStrokeColor}"
                    stroke-width="${isEditorSelectedRoom ? 3 : DIMENSIONS.LINE_WIDTH_2D}"
                    stroke-dasharray="8 8"
                    opacity="${roomOpacity * 0.45}"
                    pointer-events="none"
                  />` : ''}
                ${room.center ? svg`
                  <text
                    x="${room.center.x}"
                    y="${room.center.z}"
                    text-anchor="middle"
                    fill="${isHeatmap ? '#ffffff' : COLORS.ROOM_LABEL}"
                    stroke="${isHeatmap ? 'rgba(0,0,0,0.65)' : 'rgba(255,255,255,0.75)'}"
                    stroke-width="3.5"
                    paint-order="stroke"
                    font-size="${DIMENSIONS.FONT_SIZE_2D}"
                    font-weight="bold"
                    opacity="${isHeatmap ? 0.95 : 0.85}"
                  >
                    ${room.name}
                  </text>
                  ${isHeatmap && heatmapValue != null ? svg`
                    <text
                      x="${room.center.x}"
                      y="${room.center.z + 24}"
                      text-anchor="middle"
                      fill="#ffffff"
                      stroke="rgba(0,0,0,0.7)"
                      stroke-width="3.5"
                      paint-order="stroke"
                      font-size="${DIMENSIONS.FONT_SIZE_2D * 0.92}"
                      font-weight="600"
                    >
                      ${heatmapValue}${heatmapUnit}
                    </text>
                  ` : ''}
                ` : ''}
                ${isEditorSelectedRoom ? room.points.map((pt, i) => {
                  const next = room.points[(i + 1) % room.points.length];
                  const mx = (pt[0] + next[0]) / 2;
                  const mz = (pt[1] + next[1]) / 2;
                  const len = Math.round(Math.hypot(next[0] - pt[0], next[1] - pt[1]));
                  const dx = next[0] - pt[0];
                  const dz = next[1] - pt[1];
                  const angle = Math.atan2(dz, dx) * 180 / Math.PI;
                  const normA = ((angle % 360) + 360) % 360;
                  const flip = normA > 90 && normA < 270;
                  const labelAngle = flip ? angle + 180 : angle;
                  const perp = angle * Math.PI / 180 - Math.PI / 2;
                  const ox = Math.cos(perp) * 12;
                  const oz = Math.sin(perp) * 12;
                  return svg`
                    <g transform="translate(${mx + ox}, ${mz + oz}) rotate(${labelAngle})">
                      <text text-anchor="middle" dominant-baseline="middle"
                            fill="#03a9f4" font-size="11" font-weight="600"
                            stroke="rgba(0,0,0,0.5)" stroke-width="3" paint-order="stroke">
                        ${len} cm
                      </text>
                    </g>`;
                }) : ''}
              `;
            })}
          </g>

          <!-- Windows -->
          <g>
            ${(this.config.windows || []).map((win, wi) => {
              const resolvedWin = resolveWindowConfig(win, DIMENSIONS.DEFAULT_WALL_LENGTH, DIMENSIONS.WALL_HEIGHT);
              const w = resolvedWin.w;
              const h = DIMENSIONS.WALL_THICKNESS;
              const opening = getOpeningState(win, this.entities);
              const isEditorSelectedWindow = this.editorSelection?.type === 'window' && this.editorSelection?.index === wi;
              const stateCol = opening.state === 'open'
                ? COLORS.OPENING_OPEN
                : opening.state === 'locked'
                  ? COLORS.OPENING_LOCKED
                  : COLORS.OPENING_CLOSED;
              const stateLabel = opening.hasEntities ? t(`opening.state.${opening.state}`) : '';
              return svg`
                <g transform="translate(${win.x}, ${win.z}) rotate(${win.rot || 0})"
                   @click="${(e) => { e.stopPropagation(); this._dispatchFloorplanSelect({ type: 'window', index: wi }); }}">
                  ${stateLabel ? svg`<title>${stateLabel}</title>` : ''}
                  ${isEditorSelectedWindow ? svg`<rect x="${-w / 2 - 4}" y="${-h / 2 - 4}" width="${w + 8}" height="${h + 8}" fill="none" stroke="#03a9f4" stroke-width="3"/>` : ''}
                  ${renderWindowSvg(resolvedWin.window_type || 'standard', w, h)}
                  ${opening.isOpen ? svg`
                    <line x1="${-w / 2 + 4}" y1="${-h / 2}" x2="${w * 0.25}" y2="${-h / 2 - Math.min(28, w * 0.28)}"
                          stroke="${COLORS.OPENING_OPEN}" stroke-width="2.5" stroke-linecap="round" />
                    <rect x="${-w / 2 - 2}" y="${-h / 2 - 2}" width="${w + 4}" height="${h + 4}" fill="none" stroke="${COLORS.OPENING_OPEN}" stroke-width="2" rx="2" />
                  ` : opening.isLocked ? svg`
                    <rect x="${-w / 2 - 2}" y="${-h / 2 - 2}" width="${w + 4}" height="${h + 4}" fill="none" stroke="${COLORS.OPENING_LOCKED}" stroke-width="2" rx="2" />
                  ` : ''}
                  ${opening.hasEntities ? svg`
                    <circle cx="0" cy="0" r="5" fill="${stateCol}" stroke="#0f172a" stroke-width="1.5" />
                  ` : ''}
                </g>
              `;
            })}
          </g>

          <!-- Doors -->
          <g>
            ${(this.config.doors || []).map((door, di) => {
              const w = door.w || DIMENSIONS.DOOR_WIDTH;
              const h = DIMENSIONS.WALL_THICKNESS;
              const swingOut = door.swing === 'out';
              const opening = getOpeningState(door, this.entities);
              const isOpen = opening.isOpen;
              const isEditorSelectedDoor = this.editorSelection?.type === 'door' && this.editorSelection?.index === di;
              const rot = door.rot || 0;
              const rad = (rot * Math.PI) / 180;
              const offset = typeof door.offset === 'number' ? door.offset : 0;
              const dx = door.x + Math.cos(rad) * offset;
              const dz = door.z + Math.sin(rad) * offset;
              const stateCol = opening.state === 'open'
                ? COLORS.OPENING_OPEN
                : opening.state === 'locked'
                  ? COLORS.OPENING_LOCKED
                  : COLORS.OPENING_CLOSED;
              const stateLabel = opening.hasEntities ? t(`opening.state.${opening.state}`) : '';

              return svg`
                <g transform="translate(${dx}, ${dz}) rotate(${rot})"
                   @click="${(e) => { e.stopPropagation(); this._dispatchFloorplanSelect({ type: 'door', index: di }); }}">
                  ${stateLabel ? svg`<title>${stateLabel}</title>` : ''}
                  ${isEditorSelectedDoor ? svg`<rect x="${-w / 2 - 6}" y="${-Math.max(w, h) / 2 - 6}" width="${w + 12}" height="${Math.max(w, h) + 12}" fill="none" stroke="#03a9f4" stroke-width="3"/>` : ''}
                  <rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" fill-opacity="0" />
                  ${renderDoorSvg(door.door_type || 'single', w, h, isOpen, swingOut)}
                  ${opening.isLocked ? svg`
                    <rect x="${-w / 2 - 2}" y="${-h / 2 - 2}" width="${w + 4}" height="${h + 4}" fill="none" stroke="${COLORS.OPENING_LOCKED}" stroke-width="2" rx="2" />
                  ` : opening.isOpen ? svg`
                    <rect x="${-w / 2 - 2}" y="${-h / 2 - 2}" width="${w + 4}" height="${h + 4}" fill="none" stroke="${COLORS.OPENING_OPEN}" stroke-width="1.8" stroke-dasharray="4 3" rx="2" />
                  ` : ''}
                  ${opening.hasEntities ? svg`
                    <circle cx="0" cy="0" r="5" fill="${stateCol}" stroke="#0f172a" stroke-width="1.5" />
                  ` : ''}
                </g>
              `;
            })}
          </g>

          <!-- Aesthetics Overlay (architectural 2D furniture symbols) -->
          <g>
            ${(this.config.aesthetics || []).map((aesthetic) => {
              const room = roomMap.get(aesthetic.room);
              if (!room || !room.points?.length) return '';
              let roomMinX = Infinity, roomMinZ = Infinity;
              for (const p of room.points) {
                if (p[0] < roomMinX) roomMinX = p[0];
                if (p[1] < roomMinZ) roomMinZ = p[1];
              }
              const w = aesthetic.w || 100;
              const d = aesthetic.d || 100;
              const rot = aesthetic.rot || 0;
              const color = aesthetic.color || AESTHETIC_DEFAULT_COLORS.get(aesthetic.type) || '#607d8b';
              const cx = roomMinX + (aesthetic.x || 0) + w / 2;
              const cz = roomMinZ + (aesthetic.z || 0) + d / 2;
              const isSelected = this.editorSelection?.type === 'aesthetic' && this.editorSelection?.id === aesthetic.id;
              const linkedState = aesthetic.entity_id ? this.entities?.[aesthetic.entity_id] : null;
              const linkedActive = Boolean(linkedState && isEntityActive(linkedState));
              const linkedLabel = aesthetic.name || linkedState?.attributes?.friendly_name || aesthetic.entity_id || '';
              const linkedStateStr = linkedState
                ? (typeof this.hass?.formatEntityState === 'function' ? this.hass.formatEntityState(linkedState) : linkedState.state)
                : '';

              return svg`
                <g transform="translate(${cx},${cz}) rotate(${rot})" opacity="0.92"
                   style="cursor: pointer"
                   @mouseenter="${aesthetic.entity_id ? (e) => this._showTooltip(e, linkedLabel, linkedStateStr || t('common.na')) : null}"
                   @mousemove="${aesthetic.entity_id ? (e) => this._showTooltip(e, linkedLabel, linkedStateStr || t('common.na')) : null}"
                   @mouseleave="${aesthetic.entity_id ? this._hideTooltip : null}"
                   @click="${(e) => {
                     e.stopPropagation();
                     if (this._didPan) return;
                     this._dispatchFloorplanSelect({ type: 'aesthetic', id: aesthetic.id });
                     if (aesthetic.entity_id) {
                       this.dispatchEvent(new CustomEvent('entity-interact', {
                         detail: { entity: { entity_id: aesthetic.entity_id, type: aesthetic.type }, action: 'tap' },
                         bubbles: true,
                         composed: true,
                       }));
                     }
                   }}">
                  ${linkedActive ? svg`<rect x="${-w / 2 - 5}" y="${-d / 2 - 5}" width="${w + 10}" height="${d + 10}" fill="rgba(56,189,248,0.12)" stroke="#38bdf8" stroke-width="2.5" rx="6"/>` : ''}
                  ${isSelected ? svg`<rect x="${-w / 2 - 4}" y="${-d / 2 - 4}" width="${w + 8}" height="${d + 8}" fill="none" stroke="#03a9f4" stroke-width="2" stroke-dasharray="5,3" rx="2"/>` : ''}
                  ${_renderAestheticSymbol2D(aesthetic.type, w, d, color, linkedActive)}
                  ${aesthetic.entity_id ? svg`<circle cx="${w / 2 - 6}" cy="${-d / 2 + 6}" r="5" fill="${linkedActive ? '#38bdf8' : '#64748b'}" stroke="#ffffff" stroke-width="1.5"/>` : ''}
                  ${aesthetic.name ? svg`
                    <text x="0" y="4" text-anchor="middle" font-size="11" font-weight="600"
                          fill="#1e293b" stroke="rgba(255,255,255,0.8)" stroke-width="2.5" paint-order="stroke">
                      ${aesthetic.name}
                    </text>
                  ` : ''}
                </g>
              `;
            })}
          </g>

          <!-- Entities Icons Overlay -->
          <g>
            ${(this.config.entities || []).map((ent) => {
              const cacheId = ent.entity_id ?? JSON.stringify(ent);
              let pos = this._entityPosCache.get(cacheId);
              if (!pos) {
                pos = resolveEntityWorldPosition(ent, roomMap);
                this._entityPosCache.set(cacheId, pos);
              }
              if (!pos.valid) return '';
              const { resolvedEnt, x: cx, z: cz } = pos;

              const visible = !isHeatmap && passesDeviceFilter(resolvedEnt, this.deviceFilters);
              if (!visible) return '';

              const stateObj = this.entities?.[resolvedEnt.entity_id];
              const isActive = isEntityActive(stateObj);
              const isUnavailable = !stateObj || stateObj.state === 'unavailable' || stateObj.state === 'unknown';

              const isLight = resolvedEnt.type === 'light';
              const showLightGlow = isLight && isActive && this.deviceFilters?.light !== false;
              let activeRingColor = COLORS.ICON_ACTIVE;
              let lightGlowColor = '#fbbf24';
              if (showLightGlow && stateObj?.attributes?.rgb_color) {
                const [r, g, b] = stateObj.attributes.rgb_color;
                lightGlowColor = `rgb(${r},${g},${b})`;
                activeRingColor = lightGlowColor;
              } else if ((resolvedEnt.type === 'climate' || resolvedEnt.type === 'ac_wall' || resolvedEnt.type === 'ac_portable') && stateObj) {
                const climateRing = { heat: '#ff6b35', cool: '#03a9f4', auto: '#66bb6a', dry: '#ffb300' };
                if (climateRing[stateObj.state]) activeRingColor = climateRing[stateObj.state];
              } else {
                const typeRing = {
                  tv: '#38bdf8',
                  tv_wall: '#0ea5e9',
                  speaker: '#f472b6',
                  speaker_ceiling: '#e879f9',
                  media: '#ec4899',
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
                  motion_sensor: '#38bdf8',
                  door_sensor: '#f59e0b',
                  access_point: '#06b6d4',
                  desktop_pc: '#6366f1',
                  tablet: '#8b5cf6',
                  person: '#4ade80',
                  auto_door: '#fb923c',
                  auto_gate: '#f97316',
                  garage_door: '#ea580c',
                  switch: '#34d399',
                  cover: '#fb923c',
                };
                if (typeRing[resolvedEnt.type]) activeRingColor = typeRing[resolvedEnt.type];
              }

              const iconColor = isActive ? activeRingColor : (isUnavailable ? COLORS.ICON_UNAVAILABLE : COLORS.ICON_INACTIVE);
              const badgeRadius = DIMENSIONS.ICON_CIRCLE_RADIUS ?? 16;
              const scale = DIMENSIONS.FONT_SIZE_ICONS_2D;
              const offset = DIMENSIONS.ICON_CENTER_OFFSET * scale;

              const showFov = resolvedEnt.type === 'camera' && this.deviceFilters?.camera !== false;
              const camFov = resolveCameraFOV(resolvedEnt);
              const fovRange2D = camFov.range * DIMENSIONS.ENTITIES_3D.CAMERA_FOV_RANGE_2D_SCALE;
              const { angleRad } = getCameraDirection(resolvedEnt, cx, cz, { invertZ: true });
              const leftA = angleRad - camFov.fovRad;
              const rightA = angleRad + camFov.fovRad;
              const x1 = cx + fovRange2D * Math.cos(leftA);
              const z1 = cz - fovRange2D * Math.sin(leftA);
              const x2 = cx + fovRange2D * Math.cos(rightA);
              const z2 = cz - fovRange2D * Math.sin(rightA);
              const fovPath = `M ${cx} ${cz} L ${x1} ${z1} L ${x2} ${z2} Z`;
              const baseCx = (x1 + x2) / 2;
              const baseCz = (z1 + z2) / 2;

              const glowRadius = DIMENSIONS.LIGHT_GLOW_RADIUS ?? 80;
              // Linear fixtures (LED strip / fluorescent tube) show their real length and orientation
              const isLinearLight = isLight && (resolvedEnt.light_type === 'strip' || resolvedEnt.light_type === 'tube');
              const linearLen = resolvedEnt.length ?? (resolvedEnt.light_type === 'tube'
                ? DIMENSIONS.ENTITIES_3D.TUBE_LENGTH_DEFAULT
                : DIMENSIONS.ENTITIES_3D.STRIP_LENGTH_DEFAULT);
              const linearRad = ((resolvedEnt.rot || 0) * Math.PI) / 180;
              const linearDx = (Math.cos(linearRad) * linearLen) / 2;
              const linearDz = (Math.sin(linearRad) * linearLen) / 2;
              const isEditorSelectedEntity = this.editorSelection?.type === 'entity' && this.editorSelection?.id === resolvedEnt.entity_id;
              const safeEid = _safeSvgId(resolvedEnt.entity_id);

              const tooltipLabel = resolvedEnt.name_override || stateObj?.attributes?.friendly_name || resolvedEnt.entity_id;
              const tooltipState = stateObj
                ? (typeof this.hass?.formatEntityState === 'function'
                  ? this.hass.formatEntityState(stateObj)
                  : `${stateObj.state}${stateObj.attributes?.unit_of_measurement ? ' ' + stateObj.attributes.unit_of_measurement : ''}`)
                : t('common.na');

              return svg`
                <g>
                  ${showLightGlow ? svg`
                    <defs>
                      <radialGradient id="light-glow-${this._uid}-${safeEid}" cx="50%" cy="50%" r="50%" fx="50%" fy="50%">
                        <stop offset="0%" stop-color="${lightGlowColor}" stop-opacity="0.42"/>
                        <stop offset="50%" stop-color="${lightGlowColor}" stop-opacity="0.16"/>
                        <stop offset="100%" stop-color="${lightGlowColor}" stop-opacity="0"/>
                      </radialGradient>
                    </defs>
                    <circle cx="${cx}" cy="${cz}" r="${glowRadius}" fill="url(#light-glow-${this._uid}-${safeEid})" pointer-events="none"/>
                  ` : ''}
                  ${showFov ? svg`
                    <defs>
                      <linearGradient id="fov-gradient-${this._uid}-${safeEid}" x1="${cx}" y1="${cz}" x2="${baseCx}" y2="${baseCz}" gradientUnits="userSpaceOnUse">
                        <stop offset="0%" stop-color="#22c55e" stop-opacity="0.4"/>
                        <stop offset="30%" stop-color="#22c55e" stop-opacity="0.1"/>
                        <stop offset="100%" stop-color="#22c55e" stop-opacity="0"/>
                      </linearGradient>
                    </defs>
                    <path d="${fovPath}" fill="url(#fov-gradient-${this._uid}-${safeEid})" stroke="none" pointer-events="none"/>
                  ` : ''}
                  ${isLinearLight ? svg`
                    <line x1="${cx - linearDx}" y1="${cz - linearDz}" x2="${cx + linearDx}" y2="${cz + linearDz}"
                      stroke="${isActive ? lightGlowColor : COLORS.ICON_INACTIVE}" stroke-width="${resolvedEnt.light_type === 'tube' ? 5 : 3}"
                      stroke-linecap="round" pointer-events="none"/>
                  ` : ''}
                  ${(resolvedEnt.type === 'speaker' || resolvedEnt.type === 'speaker_ceiling' || resolvedEnt.type === 'media' || resolvedEnt.type === 'tv' || resolvedEnt.type === 'tv_wall') && isActive ? svg`
                    <circle class="media-wave" cx="${cx}" cy="${cz}" stroke="${activeRingColor}" />
                  ` : ''}
                  <g class="entity-badge"
                     filter="url(#badge-shadow-${this._uid})"
                     @mouseenter="${(e) => this._showTooltip(e, tooltipLabel, tooltipState)}"
                     @mousemove="${(e) => this._showTooltip(e, tooltipLabel, tooltipState)}"
                     @mouseleave="${this._hideTooltip}"
                     @click="${(e) => {
                       e.stopPropagation();
                       if (this._didPan) return;
                       this._dispatchFloorplanSelect({ type: 'entity', id: resolvedEnt.entity_id });
                       this.dispatchEvent(new CustomEvent('entity-interact', {
                         detail: { entity: resolvedEnt, action: 'tap' },
                         bubbles: true,
                         composed: true,
                       }));
                     }}"
                     @contextmenu="${(e) => {
                       e.preventDefault();
                       e.stopPropagation();
                       this.dispatchEvent(new CustomEvent('entity-interact', {
                         detail: { entity: resolvedEnt, action: 'more-info' },
                         bubbles: true,
                         composed: true,
                       }));
                     }}">
                    <title>${tooltipLabel}: ${tooltipState}</title>
                    <circle
                      class="badge-bg"
                      cx="${cx}"
                      cy="${cz}"
                      r="${badgeRadius}"
                      fill="${isDark ? '#1e293b' : COLORS.ICON_BG}"
                      stroke="${isEditorSelectedEntity ? '#03a9f4' : (isActive ? activeRingColor : '#64748b')}"
                      stroke-width="${isEditorSelectedEntity ? 3 : (isActive ? 2.5 : 1.5)}"
                    />
                    <g transform="${(resolvedEnt.type === 'projector' || resolvedEnt.type === 'vacuum_dock') && resolvedEnt.rot ? `translate(${cx}, ${cz}) rotate(${resolvedEnt.rot}) translate(${-offset}, ${-offset}) scale(${scale})` : `translate(${cx - offset}, ${cz - offset}) scale(${scale})`}" style="color: ${iconColor};">
                      ${getIcon(resolvedEnt.entity_id, isActive, resolvedEnt.type, resolvedEnt.light_type)}
                    </g>
                  </g>
                </g>
              `;
            })}
          </g>

          ${this.focusTarget && typeof this.focusTarget.x === 'number' ? svg`
            <g pointer-events="none">
              <circle class="standby-ping" cx="${this.focusTarget.x}" cy="${this.focusTarget.z}" />
              <circle class="standby-ping" cx="${this.focusTarget.x}" cy="${this.focusTarget.z}" style="animation-delay: 0.75s" />
            </g>
          ` : ''}
        </g>
      </svg>

      ${this._tooltip ? html`
        <div class="fp-tooltip" style="left: ${this._tooltip.x}px; top: ${this._tooltip.y}px;">
          <div><strong>${this._tooltip.label}</strong></div>
          <div class="fp-tooltip-state">${this._tooltip.state}</div>
        </div>
      ` : ''}
    `;
  }

  _dispatchFloorplanSelect(detail) {
    this.dispatchEvent(new CustomEvent('floorplan-select', { detail, bubbles: true, composed: true }));
  }

  _handleRoomClick(room) {
    if (this._didPan) return;
    this.dispatchEvent(new CustomEvent('room-select', {
      detail: { room },
      bubbles: true,
      composed: true,
    }));
    this._dispatchFloorplanSelect({ type: 'room', id: room.id });
  }

  _handleDoubleClick() {
    this._panX = 0;
    this._panY = 0;
    this._zoom = 1;
  }

  _handleTouchMove(e) {
    if (e.touches.length !== 2) {
      this._lastPinchDist = 0;
      return;
    }
    e.preventDefault();
    const t0 = e.touches[0];
    const t1 = e.touches[1];
    const dist = Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);
    const centerX = (t0.clientX + t1.clientX) / 2;
    const centerY = (t0.clientY + t1.clientY) / 2;
    const pt = this._screenToSvg(centerX, centerY);
    if (!pt) return;
    if (this._lastPinchDist > 0) {
      const scale = dist / this._lastPinchDist;
      const newZoom = Math.max(DIMENSIONS.ZOOM_MIN, Math.min(DIMENSIONS.ZOOM_MAX, this._zoom * scale));
      this._panX = pt.x - (pt.x - this._panX) * (newZoom / this._zoom);
      this._panY = pt.y - (pt.y - this._panY) * (newZoom / this._zoom);
      this._zoom = newZoom;
    }
    this._lastPinchDist = dist;
  }
}

if (!customElements.get('floorplan-view-2d')) {
  customElements.define('floorplan-view-2d', FloorplanView2D);
}
