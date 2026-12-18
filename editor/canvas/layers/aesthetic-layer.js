import Konva from 'konva';
import { store } from '../../state/editor-store.js';
import { buildRoomBoundsMap } from '../../utils/geometry.js';
import { AESTHETIC_TYPES } from '../../../src/constants.js';
import { t } from '../../../src/i18n/index.js';

const TYPE_MAP = new Map(AESTHETIC_TYPES.map((item) => [item.id, item]));

/**
 * Add detailed top-down architectural CAD shapes for any furniture/aesthetic type
 * into a Konva.Group centered at (0, 0) with footprint (w × d).
 * Exported so AestheticTool can render live ghost placement sprites identically.
 */
export function addAestheticKonvaShapes(group, type, w, d, color, {
  stroke = color,
  strokeWidth = 1.5,
  isGhost = false,
} = {}) {
  const hw = w / 2;
  const hd = d / 2;
  const isRound = type === 'table_round' || type === 'plant';
  const fillOpacity = isGhost ? 0.45 : (type === 'rug' ? 0.55 : 0.82);
  const dark = 'rgba(0,0,0,0.34)';
  const subtle = 'rgba(0,0,0,0.2)';
  const light = 'rgba(255,255,255,0.28)';
  const sheen = 'rgba(224,242,254,0.62)';
  const shadowProps = isGhost || type === 'rug' ? {} : {
    shadowColor: 'rgba(0,0,0,0.35)',
    shadowBlur: 5,
    shadowOffset: { x: 1.5, y: 2.5 },
  };

  // Base footprint shape
  if (isRound) {
    const r = Math.max(2, Math.min(hw, hd));
    group.add(new Konva.Circle({
      radius: r,
      fill: color,
      opacity: fillOpacity,
      stroke,
      strokeWidth,
      ...shadowProps,
    }));
  } else {
    group.add(new Konva.Rect({
      x: -hw,
      y: -hd,
      width: w,
      height: d,
      fill: color,
      opacity: fillOpacity,
      stroke,
      strokeWidth,
      dash: type === 'rug' ? [6, 3] : undefined,
      cornerRadius: type === 'sofa' ? 8 : type === 'rug' ? 5 : type === 'chair' ? 6 : 3,
      ...shadowProps,
    }));
  }

  // Architectural top-down detailing
  switch (type) {
    case 'sofa': {
      const backH = Math.max(4, d * 0.26);
      const armW = Math.max(4, w * 0.11);
      // Backrest bolster
      group.add(new Konva.Rect({ x: -hw + 2, y: -hd + 2, width: Math.max(2, w - 4), height: backH, fill: dark, cornerRadius: 4, listening: false }));
      // Left & right armrests
      group.add(new Konva.Rect({ x: -hw + 2, y: -hd + backH, width: armW, height: Math.max(2, d - backH - 3), fill: dark, cornerRadius: 3, listening: false }));
      group.add(new Konva.Rect({ x: hw - armW - 2, y: -hd + backH, width: armW, height: Math.max(2, d - backH - 3), fill: dark, cornerRadius: 3, listening: false }));
      // Seat cushion seams (3 cushions for wide sofa, 2 for love seat)
      const seats = w >= 150 ? 3 : 2;
      const innerW = w - armW * 2 - 4;
      for (let i = 1; i < seats; i++) {
        const sx = -hw + armW + 2 + (innerW * i) / seats;
        group.add(new Konva.Line({ points: [sx, -hd + backH + 2, sx, hd - 3], stroke: dark, strokeWidth: 1.4, listening: false }));
      }
      // Front cushion highlight
      group.add(new Konva.Line({ points: [-hw + armW + 4, hd - 5, hw - armW - 4, hd - 5], stroke: light, strokeWidth: 1.5, listening: false }));
      break;
    }

    case 'bed': {
      const headH = Math.max(4, d * 0.08);
      // Headboard
      group.add(new Konva.Rect({ x: -hw, y: -hd, width: w, height: headH, fill: dark, cornerRadius: [3, 3, 0, 0], listening: false }));
      // Two pillows (or one for narrow single bed)
      const isDouble = w >= 120;
      const pY = -hd + headH + d * 0.04;
      const pH = Math.max(6, d * 0.16);
      if (isDouble) {
        const pW = w * 0.38;
        group.add(new Konva.Rect({ x: -hw + w * 0.08, y: pY, width: pW, height: pH, fill: 'rgba(255,255,255,0.72)', stroke: subtle, strokeWidth: 1, cornerRadius: 5, listening: false }));
        group.add(new Konva.Rect({ x: w * 0.04, y: pY, width: pW, height: pH, fill: 'rgba(255,255,255,0.72)', stroke: subtle, strokeWidth: 1, cornerRadius: 5, listening: false }));
      } else {
        group.add(new Konva.Rect({ x: -w * 0.34, y: pY, width: w * 0.68, height: pH, fill: 'rgba(255,255,255,0.72)', stroke: subtle, strokeWidth: 1, cornerRadius: 5, listening: false }));
      }
      // Blanket / duvet fold
      const foldY = -hd + d * 0.34;
      group.add(new Konva.Rect({ x: -hw + 2, y: foldY, width: Math.max(2, w - 4), height: Math.max(2, hd - foldY - 2), fill: light, cornerRadius: [0, 0, 3, 3], listening: false }));
      group.add(new Konva.Line({ points: [-hw + 2, foldY, hw - 2, foldY], stroke: dark, strokeWidth: 1.4, listening: false }));
      // Folded duvet corner triangle
      const foldSize = Math.min(w, d) * 0.16;
      group.add(new Konva.Line({ points: [hw - 2, foldY, hw - 2 - foldSize, foldY, hw - 2, foldY + foldSize], closed: true, fill: 'rgba(255,255,255,0.45)', stroke: subtle, strokeWidth: 1, listening: false }));
      break;
    }

    case 'table_round': {
      const r = Math.max(2, Math.min(hw, hd));
      group.add(new Konva.Circle({ radius: Math.max(1, r - 6), stroke: dark, strokeWidth: 1.2, fill: 'none', listening: false }));
      group.add(new Konva.Circle({ radius: Math.max(2, r * 0.22), fill: subtle, stroke: dark, strokeWidth: 1, listening: false }));
      break;
    }

    case 'table_rect': {
      const inset = Math.min(8, w * 0.08, d * 0.1);
      group.add(new Konva.Rect({ x: -hw + inset, y: -hd + inset, width: Math.max(2, w - inset * 2), height: Math.max(2, d - inset * 2), fill: 'none', stroke: dark, strokeWidth: 1.2, cornerRadius: 2, listening: false }));
      // Subtle wood grain lines
      group.add(new Konva.Line({ points: [-hw + inset + 4, -hd * 0.25, hw - inset - 4, -hd * 0.25], stroke: light, strokeWidth: 1, opacity: 0.5, listening: false }));
      group.add(new Konva.Line({ points: [-hw + inset + 4, hd * 0.25, hw - inset - 4, hd * 0.25], stroke: light, strokeWidth: 1, opacity: 0.5, listening: false }));
      break;
    }

    case 'chair': {
      const backH = Math.max(4, d * 0.24);
      group.add(new Konva.Rect({ x: -hw + 2, y: -hd + 2, width: Math.max(2, w - 4), height: backH, fill: dark, cornerRadius: 3, listening: false }));
      group.add(new Konva.Rect({ x: -hw + 5, y: -hd + backH + 3, width: Math.max(2, w - 10), height: Math.max(2, d - backH - 7), fill: light, cornerRadius: 3, listening: false }));
      break;
    }

    case 'desk': {
      // Monitor
      const monW = Math.min(w * 0.48, 60);
      group.add(new Konva.Rect({ x: -monW / 2, y: -hd + 5, width: monW, height: Math.max(4, d * 0.11), fill: '#0f172a', stroke: 'rgba(56,189,248,0.6)', strokeWidth: 1, cornerRadius: 1.5, listening: false }));
      // Keyboard + mouse
      const kbW = Math.min(w * 0.34, 42);
      const kbH = Math.max(6, d * 0.22);
      group.add(new Konva.Rect({ x: -kbW / 2 - 4, y: -hd + d * 0.38, width: kbW, height: kbH, fill: 'rgba(226,232,240,0.75)', stroke: dark, strokeWidth: 0.9, cornerRadius: 2, listening: false }));
      group.add(new Konva.Ellipse({ x: kbW / 2 + 5, y: -hd + d * 0.49, radiusX: 3.5, radiusY: 5, fill: 'rgba(226,232,240,0.75)', stroke: dark, strokeWidth: 0.9, listening: false }));
      break;
    }

    case 'tv': {
      // Flat screen panel
      const scrW = w * 0.8;
      group.add(new Konva.Rect({ x: -scrW / 2, y: -hd + d * 0.18, width: scrW, height: Math.max(4, d * 0.2), fill: '#0f172a', stroke: '#38bdf8', strokeWidth: 1.2, cornerRadius: 1.5, listening: false }));
      // Console drawer divider
      group.add(new Konva.Line({ points: [-hw + 6, hd * 0.4, hw - 6, hd * 0.4], stroke: dark, strokeWidth: 1.2, listening: false }));
      break;
    }

    case 'wardrobe': {
      // Center doors split + architectural cross lines + handles
      group.add(new Konva.Line({ points: [0, -hd, 0, hd], stroke: dark, strokeWidth: 1.6, listening: false }));
      group.add(new Konva.Line({ points: [-hw + 3, -hd + 3, hw - 3, hd - 3], stroke: subtle, strokeWidth: 1, dash: [4, 4], listening: false }));
      group.add(new Konva.Line({ points: [-6, -d * 0.15, -6, d * 0.15], stroke: 'rgba(255,255,255,0.65)', strokeWidth: 2, listening: false }));
      group.add(new Konva.Line({ points: [6, -d * 0.15, 6, d * 0.15], stroke: 'rgba(255,255,255,0.65)', strokeWidth: 2, listening: false }));
      break;
    }

    case 'kitchen_counter': {
      // Backsplash lip
      group.add(new Konva.Rect({ x: -hw, y: -hd, width: w, height: Math.max(4, d * 0.12), fill: dark, listening: false }));
      // Double sink basin
      const bW = Math.min(w * 0.22, 38);
      const bH = Math.max(8, d * 0.56);
      group.add(new Konva.Rect({ x: -hw + w * 0.08, y: -hd + d * 0.26, width: bW, height: bH, fill: sheen, stroke: dark, strokeWidth: 1.1, cornerRadius: 3, listening: false }));
      group.add(new Konva.Circle({ x: -hw + w * 0.08 + bW / 2, y: -hd + d * 0.54, radius: 2.5, fill: dark, listening: false }));
      if (w >= 110) {
        group.add(new Konva.Rect({ x: -hw + w * 0.08 + bW + 5, y: -hd + d * 0.26, width: bW * 0.8, height: bH, fill: sheen, stroke: dark, strokeWidth: 1, cornerRadius: 3, listening: false }));
      }
      // Draining grooves on right
      for (let i = 0; i < 4; i++) {
        const gx = hw - 10 - i * 6;
        if (gx > 0) {
          group.add(new Konva.Line({ points: [gx, -hd + d * 0.26, gx, hd - 6], stroke: subtle, strokeWidth: 1, listening: false }));
        }
      }
      break;
    }

    case 'stove': {
      const rBig = Math.max(3, Math.min(w, d) * 0.17);
      const rSmall = Math.max(2.5, Math.min(w, d) * 0.13);
      const burners = [
        [-w * 0.23, -d * 0.2, rBig],
        [w * 0.23, -d * 0.2, rSmall],
        [-w * 0.23, d * 0.16, rSmall],
        [w * 0.23, d * 0.16, rBig],
      ];
      burners.forEach(([bx, by, br]) => {
        group.add(new Konva.Circle({ x: bx, y: by, radius: br, fill: '#1e293b', stroke: 'rgba(255,255,255,0.55)', strokeWidth: 1.2, listening: false }));
        group.add(new Konva.Circle({ x: bx, y: by, radius: br * 0.45, fill: 'none', stroke: 'rgba(255,255,255,0.35)', strokeWidth: 0.9, listening: false }));
      });
      // Control knob bar
      group.add(new Konva.Rect({ x: -hw + 4, y: hd - 6, width: Math.max(2, w - 8), height: 4, fill: dark, cornerRadius: 1, listening: false }));
      break;
    }

    case 'fridge': {
      // Door seam at front + handle + snowflake/cooling cross
      group.add(new Konva.Line({ points: [-hw + 2, hd - 6, hw - 2, hd - 6], stroke: dark, strokeWidth: 2, listening: false }));
      group.add(new Konva.Rect({ x: -hw + 8, y: hd - 3, width: Math.max(8, w * 0.28), height: 3, fill: '#475569', cornerRadius: 1, listening: false }));
      group.add(new Konva.Line({ points: [-w * 0.16, -4, w * 0.16, -4], stroke: dark, strokeWidth: 1.3, listening: false }));
      group.add(new Konva.Line({ points: [0, -4 - d * 0.14, 0, -4 + d * 0.14], stroke: dark, strokeWidth: 1.3, listening: false }));
      break;
    }

    case 'washer': {
      const dr = Math.max(4, Math.min(w, d) * 0.3);
      group.add(new Konva.Rect({ x: -hw + 4, y: -hd + 4, width: w * 0.3, height: Math.max(4, d * 0.12), fill: dark, cornerRadius: 1, listening: false }));
      group.add(new Konva.Circle({ x: hw - 10, y: -hd + 4 + d * 0.06, radius: 3.5, fill: dark, listening: false }));
      group.add(new Konva.Circle({ x: 0, y: d * 0.08, radius: dr, fill: 'rgba(15,23,42,0.5)', stroke: 'rgba(255,255,255,0.7)', strokeWidth: 1.8, listening: false }));
      group.add(new Konva.Circle({ x: 0, y: d * 0.08, radius: dr * 0.62, fill: 'rgba(56,189,248,0.35)', listening: false }));
      break;
    }

    case 'bathtub': {
      const padX = Math.min(8, w * 0.12);
      const padY = Math.min(12, d * 0.08);
      group.add(new Konva.Rect({
        x: -hw + padX,
        y: -hd + padY,
        width: Math.max(4, w - padX * 2),
        height: Math.max(4, d - padY * 2),
        fill: sheen,
        stroke: dark,
        strokeWidth: 1.3,
        cornerRadius: Math.min(w, d) * 0.3,
        listening: false,
      }));
      // Chrome faucet + drain
      group.add(new Konva.Rect({ x: -w * 0.14, y: -hd + 3, width: Math.max(4, w * 0.28), height: Math.max(4, padY * 0.8), fill: '#475569', cornerRadius: 2, listening: false }));
      group.add(new Konva.Circle({ x: 0, y: -hd + padY + 12, radius: 3.5, fill: dark, stroke: 'rgba(255,255,255,0.6)', strokeWidth: 1, listening: false }));
      break;
    }

    case 'shower': {
      // Diagonal floor drainage slope lines
      group.add(new Konva.Line({ points: [-hw + 3, -hd + 3, hw - 3, hd - 3], stroke: subtle, strokeWidth: 1, dash: [4, 3], listening: false }));
      group.add(new Konva.Line({ points: [hw - 3, -hd + 3, -hw + 3, hd - 3], stroke: subtle, strokeWidth: 1, dash: [4, 3], listening: false }));
      // Center drain
      group.add(new Konva.Circle({ x: 0, y: 0, radius: 5, fill: dark, stroke: 'rgba(255,255,255,0.65)', strokeWidth: 1.2, listening: false }));
      // Showerhead in corner
      group.add(new Konva.Circle({ x: -hw + 14, y: -hd + 14, radius: 6, fill: 'none', stroke: '#475569', strokeWidth: 1.6, listening: false }));
      // Glass enclosure highlight on two sides
      group.add(new Konva.Line({ points: [-hw, hd, hw, hd, hw, -hd], stroke: '#38bdf8', strokeWidth: 2.5, listening: false }));
      break;
    }

    case 'toilet': {
      const tankH = Math.max(4, d * 0.28);
      group.add(new Konva.Rect({ x: -hw + 3, y: -hd + 2, width: Math.max(2, w - 6), height: tankH, fill: dark, cornerRadius: 2.5, listening: false }));
      group.add(new Konva.Circle({ x: 0, y: -hd + 2 + tankH / 2, radius: 2.5, fill: 'rgba(255,255,255,0.75)', listening: false }));
      group.add(new Konva.Ellipse({ x: 0, y: d * 0.14, radiusX: Math.max(2, hw - 4), radiusY: Math.max(2, d * 0.34), fill: 'rgba(255,255,255,0.6)', stroke: dark, strokeWidth: 1.3, listening: false }));
      group.add(new Konva.Ellipse({ x: 0, y: d * 0.16, radiusX: Math.max(1.5, (hw - 4) * 0.65), radiusY: Math.max(1.5, d * 0.23), fill: sheen, stroke: subtle, strokeWidth: 1, listening: false }));
      break;
    }

    case 'sink': {
      group.add(new Konva.Ellipse({ x: 0, y: d * 0.08, radiusX: Math.max(2, hw - 6), radiusY: Math.max(2, hd - 8), fill: sheen, stroke: dark, strokeWidth: 1.2, listening: false }));
      group.add(new Konva.Circle({ x: 0, y: d * 0.08, radius: 3, fill: dark, listening: false }));
      // Faucet spout
      group.add(new Konva.Rect({ x: -2.5, y: -hd + 2, width: 5, height: Math.max(6, d * 0.25), fill: '#475569', cornerRadius: 1.5, listening: false }));
      break;
    }

    case 'stairs': {
      const steps = Math.max(4, Math.round(d / 24));
      const stepH = d / steps;
      for (let i = 1; i < steps; i++) {
        const sy = -hd + i * stepH;
        group.add(new Konva.Line({ points: [-hw, sy, hw, sy], stroke: dark, strokeWidth: 1.2, listening: false }));
      }
      // Stringer edges
      group.add(new Konva.Line({ points: [-hw + 3, -hd, -hw + 3, hd], stroke: dark, strokeWidth: 1.6, listening: false }));
      group.add(new Konva.Line({ points: [hw - 3, -hd, hw - 3, hd], stroke: dark, strokeWidth: 1.6, listening: false }));
      // Direction UP arrow
      group.add(new Konva.Line({ points: [0, hd - 10, 0, -hd + 10], stroke: '#ffffff', strokeWidth: 2, opacity: 0.85, listening: false }));
      group.add(new Konva.Line({ points: [-9, -hd + 22, 0, -hd + 10, 9, -hd + 22], stroke: '#ffffff', strokeWidth: 2, opacity: 0.85, listening: false }));
      break;
    }

    case 'plant': {
      const r = Math.max(3, Math.min(hw, hd));
      // 6 radial botanical leaves
      for (let i = 0; i < 6; i++) {
        const ang = (i * 60 * Math.PI) / 180;
        const lx = Math.cos(ang) * r * 0.45;
        const ly = Math.sin(ang) * r * 0.45;
        group.add(new Konva.Ellipse({
          x: lx,
          y: ly,
          radiusX: r * 0.46,
          radiusY: r * 0.22,
          rotation: i * 60,
          fill: i % 2 === 0 ? 'rgba(74, 222, 128, 0.72)' : 'rgba(34, 197, 94, 0.72)',
          stroke: 'rgba(20, 83, 45, 0.45)',
          strokeWidth: 0.9,
          listening: false,
        }));
      }
      // Terracotta pot center
      group.add(new Konva.Circle({ radius: r * 0.3, fill: '#92400e', stroke: 'rgba(255,255,255,0.45)', strokeWidth: 1, listening: false }));
      break;
    }

    case 'rug': {
      const inset = Math.min(10, w * 0.08, d * 0.1);
      group.add(new Konva.Rect({
        x: -hw + inset,
        y: -hd + inset,
        width: Math.max(2, w - inset * 2),
        height: Math.max(2, d - inset * 2),
        fill: 'none',
        stroke: 'rgba(255,255,255,0.42)',
        strokeWidth: 1.4,
        cornerRadius: 3,
        listening: false,
      }));
      // Center geometric diamond motif
      const dw = Math.min(w, d) * 0.22;
      group.add(new Konva.Line({
        points: [0, -dw, dw * 1.3, 0, 0, dw, -dw * 1.3, 0],
        closed: true,
        fill: light,
        stroke: 'rgba(255,255,255,0.35)',
        strokeWidth: 1,
        listening: false,
      }));
      break;
    }

    default:
      group.add(new Konva.Line({ points: [-hw + 4, -hd + 4, hw - 4, hd - 4], stroke: dark, strokeWidth: 1, dash: [4, 3], listening: false }));
      group.add(new Konva.Line({ points: [hw - 4, -hd + 4, -hw + 4, hd - 4], stroke: dark, strokeWidth: 1, dash: [4, 3], listening: false }));
  }
}

export class AestheticLayer {
  constructor(parentLayer, transformerLayer = null) {
    this.group = new Konva.Group();
    this._layer = parentLayer;
    this._transformerLayer = transformerLayer || parentLayer;
    parentLayer.add(this.group);
    this._lastHash = null;
    this._selectedNode = null;

    this._transformer = new Konva.Transformer({
      rotateEnabled: true,
      resizeEnabled: true,
      keepRatio: false,
      borderStroke: '#03a9f4',
      borderStrokeWidth: 1.5,
      anchorFill: '#ffffff',
      anchorStroke: '#03a9f4',
      anchorSize: 9,
      anchorCornerRadius: 2,
      rotationSnaps: [0, 45, 90, 135, 180, 225, 270, 315],
      rotationSnapTolerance: 8,
      padding: 4,
    });
    this._transformerLayer.add(this._transformer);
    this._transformer.on('transformend', () => this._commitTransform());

    this._onStoreChange = (e) => {
      const { type, keys } = e.detail || {};
      if (type === 'ui') {
        this.render();
        return;
      }
      if (type === 'config' && (!keys || keys.some((k) => ['aesthetics', 'rooms', 'floors'].includes(k)))) {
        this.render();
      }
    };
    store.addEventListener('change', this._onStoreChange);

    this.render();
  }

  render() {
    const { aesthetics = [], rooms } = store.getState().config;
    const { selection, multiSelection, layerVisibility, layerLocked } = store.getState().ui;

    const isVisible = layerVisibility?.aesthetics !== false;
    const isLocked = layerLocked?.aesthetics === true;
    this.group.visible(isVisible);
    if (!isVisible) {
      this._lastHash = null;
      this._transformer.nodes([]);
      this._layer.batchDraw();
      this._transformerLayer.batchDraw();
      return;
    }

    const rev = store.configRevision;
    const selHash = selection?.type === 'aesthetic' ? selection.id : '';
    const multiHash = (multiSelection || []).filter((s) => s.type === 'aesthetic').map((s) => s.id).join(',');
    const hash = `${rev}|${selHash}|${multiHash}|${isLocked}`;
    if (this._lastHash === hash) return;
    this._lastHash = hash;

    this.group.destroyChildren();
    this._selectedNode = null;

    const roomMap = buildRoomBoundsMap(rooms);

    aesthetics.forEach((aesthetic) => {
      const room = roomMap.get(aesthetic.room);
      if (!room) return;

      const absX = room.minX + (aesthetic.x || 0);
      const absZ = room.minZ + (aesthetic.z || 0);
      const w = Math.max(4, aesthetic.w || 100);
      const d = Math.max(4, aesthetic.d || 100);
      const rot = aesthetic.rot || 0;
      const typeInfo = TYPE_MAP.get(aesthetic.type) || TYPE_MAP.get('custom');
      const color = aesthetic.color || typeInfo?.color || '#607d8b';
      const isSelected = selection?.type === 'aesthetic' && selection?.id === aesthetic.id;
      const isMulti = !isSelected && (multiSelection || []).some((s) => s.type === 'aesthetic' && s.id === aesthetic.id);

      const itemGroup = new Konva.Group({
        x: absX + w / 2,
        y: absZ + d / 2,
        rotation: rot,
      });
      itemGroup._aestheticId = aesthetic.id;

      const stroke = isSelected ? '#03a9f4' : isMulti ? '#f59e0b' : 'rgba(255,255,255,0.45)';
      const strokeWidth = isSelected ? 2.8 : isMulti ? 2.4 : 1.3;

      addAestheticKonvaShapes(itemGroup, aesthetic.type, w, d, color, { stroke, strokeWidth });

      // Show custom name always, or type label when selected / sufficiently large
      const labelText = aesthetic.name || (isSelected ? t(`aesthetic.type.${aesthetic.type}`) : '');
      if (labelText) {
        const fontSize = Math.max(8, Math.min(11, w / 9, d / 4.5));
        const txt = new Konva.Text({
          text: labelText,
          fontSize,
          fontStyle: 'bold',
          fill: '#f8fafc',
          padding: 2,
          listening: false,
        });
        const pillW = Math.min(w - 4, txt.width() + 6);
        const pillH = txt.height();
        if (pillW > 12) {
          itemGroup.add(new Konva.Rect({
            x: -pillW / 2,
            y: -pillH / 2,
            width: pillW,
            height: pillH,
            fill: 'rgba(15, 23, 42, 0.72)',
            cornerRadius: 3,
            listening: false,
          }));
          txt.width(pillW);
          txt.align('center');
          txt.x(-pillW / 2);
          txt.y(-pillH / 2);
          itemGroup.add(txt);
        }
      }

      this.group.add(itemGroup);
      if (isSelected && !isLocked) this._selectedNode = itemGroup;
    });

    if (this._selectedNode && !isLocked) {
      this._transformer.nodes([this._selectedNode]);
      this._transformer.moveToTop();
    } else {
      this._transformer.nodes([]);
    }

    this._layer.batchDraw();
    this._transformerLayer.batchDraw();
  }

  _commitTransform() {
    if (store.getState().ui.layerLocked?.aesthetics) return;
    const node = this._transformer.nodes()[0];
    if (!node) return;

    const config = store.getState().config;
    const aesthetic = (config.aesthetics || []).find((a) => a.id === node._aestheticId);
    if (!aesthetic) return;

    const room = buildRoomBoundsMap(config.rooms).get(aesthetic.room);
    if (!room) return;

    const newW = Math.max(10, Math.round((aesthetic.w || 100) * Math.abs(node.scaleX())));
    const newD = Math.max(10, Math.round((aesthetic.d || 100) * Math.abs(node.scaleY())));
    const newRot = Math.round(((node.rotation() % 360) + 360) % 360);
    const newX = Math.round(node.x() - room.minX - newW / 2);
    const newZ = Math.round(node.y() - room.minZ - newD / 2);

    node.scaleX(1);
    node.scaleY(1);

    store.pushHistory();
    store.setConfig({
      aesthetics: (config.aesthetics || []).map((a) =>
        a.id === aesthetic.id ? { ...a, w: newW, d: newD, rot: newRot, x: Math.max(0, newX), z: Math.max(0, newZ) } : a
      ),
    });
  }

  destroy() {
    store.removeEventListener('change', this._onStoreChange);
    this._transformer.destroy();
    this.group.destroy();
  }
}
