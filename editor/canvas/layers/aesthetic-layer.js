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
  const isRound = type === 'table_round' || type === 'plant' || type === 'tree' || type === 'side_table' || type === 'rug_round';
  const isRug = type === 'rug' || type === 'rug_round';
  const isZone = type === 'presence_zone';
  const fillOpacity = isZone ? 0.18 : isGhost ? 0.45 : (isRug || type === 'pool' ? 0.65 : 0.84);
  const dark = 'rgba(0,0,0,0.34)';
  const subtle = 'rgba(0,0,0,0.2)';
  const light = 'rgba(255,255,255,0.28)';
  const sheen = 'rgba(224,242,254,0.62)';
  const shadowProps = isGhost || isRug || isZone ? {} : {
    shadowColor: 'rgba(0,0,0,0.35)',
    shadowBlur: 5,
    shadowOffset: { x: 1.5, y: 2.5 },
    shadowForStrokeEnabled: false,
    perfectDrawEnabled: false,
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
      dash: isRug ? [6, 3] : undefined,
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
      dash: isZone ? [10, 6] : type === 'rug' || type === 'upper_cabinet' ? [6, 3] : undefined,
      cornerRadius: isZone ? 8 : type === 'sofa' || type === 'armchair' || type === 'car' ? 10 : type === 'rug' || type === 'pool' ? 6 : type === 'chair' ? 6 : 3,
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
      group.add(new Konva.Circle({ radius: Math.max(1, r - 6), stroke: dark, strokeWidth: 1.2, listening: false }));
      group.add(new Konva.Circle({ radius: Math.max(2, r * 0.22), fill: subtle, stroke: dark, strokeWidth: 1, listening: false }));
      break;
    }

    case 'table_rect': {
      const inset = Math.min(8, w * 0.08, d * 0.1);
      group.add(new Konva.Rect({ x: -hw + inset, y: -hd + inset, width: Math.max(2, w - inset * 2), height: Math.max(2, d - inset * 2), stroke: dark, strokeWidth: 1.2, cornerRadius: 2, listening: false }));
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

    case 'rug_round': {
      const r = Math.max(2, Math.min(hw, hd));
      group.add(new Konva.Circle({ radius: Math.max(1, r * 0.72), stroke: 'rgba(255,255,255,0.42)', strokeWidth: 1.4, listening: false }));
      group.add(new Konva.Circle({ radius: Math.max(1, r * 0.22), fill: light, stroke: 'rgba(255,255,255,0.42)', strokeWidth: 1, listening: false }));
      break;
    }

    case 'kitchen_sink': {
      group.add(new Konva.Rect({ x: -hw, y: -hd, width: w, height: Math.max(4, d * 0.12), fill: dark, listening: false }));
      const bW = Math.max(6, w * 0.36);
      const bH = Math.max(6, d * 0.56);
      [-1, 1].forEach((s) => {
        const bx = s < 0 ? -bW - 3 : 3;
        group.add(new Konva.Rect({ x: bx, y: -hd + d * 0.26, width: bW, height: bH, fill: sheen, stroke: dark, strokeWidth: 1.1, cornerRadius: 3, listening: false }));
        group.add(new Konva.Circle({ x: bx + bW / 2, y: -hd + d * 0.26 + bH / 2, radius: 2.2, fill: dark, listening: false }));
      });
      // Faucet on the back edge
      group.add(new Konva.Line({ points: [0, -hd + 2, 0, -hd + d * 0.24], stroke: '#e2e8f0', strokeWidth: 2.4, lineCap: 'round', listening: false }));
      break;
    }

    case 'oven': {
      // Oven door glass + handle on the front (+y) edge
      group.add(new Konva.Rect({ x: -hw + w * 0.15, y: -hd + d * 0.18, width: w * 0.7, height: d * 0.45, fill: '#0f172a', opacity: 0.75, stroke: '#fb923c', strokeWidth: 1, cornerRadius: 2, listening: false }));
      group.add(new Konva.Line({ points: [-hw + w * 0.2, hd - 5, hw - w * 0.2, hd - 5], stroke: light, strokeWidth: 2, lineCap: 'round', listening: false }));
      break;
    }

    case 'upper_cabinet': {
      // Wall-mounted: dashed outline reads as "above head height" in plan
      const doors = Math.max(1, Math.round(w / 40));
      for (let i = 1; i < doors; i++) {
        const sx = -hw + (w * i) / doors;
        group.add(new Konva.Line({ points: [sx, -hd + 2, sx, hd - 2], stroke: dark, strokeWidth: 1.2, listening: false }));
      }
      group.add(new Konva.Line({ points: [-hw, -hd, hw, hd], stroke: subtle, strokeWidth: 1, dash: [4, 4], listening: false }));
      break;
    }

    case 'tv_wall': {
      // Screen face along the front (+y) edge
      group.add(new Konva.Line({ points: [-hw + 2, hd, hw - 2, hd], stroke: '#38bdf8', strokeWidth: 2, lineCap: 'round', listening: false }));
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
        group.add(new Konva.Circle({ x: bx, y: by, radius: br * 0.45, stroke: 'rgba(255,255,255,0.35)', strokeWidth: 0.9, listening: false }));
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
      group.add(new Konva.Circle({ x: -hw + 14, y: -hd + 14, radius: 6, stroke: '#475569', strokeWidth: 1.6, listening: false }));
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

    case 'armchair': {
      const backH = Math.max(5, d * 0.26);
      const armW = Math.max(5, w * 0.16);
      group.add(new Konva.Rect({ x: -hw + 2, y: -hd + 2, width: Math.max(2, w - 4), height: backH, fill: dark, cornerRadius: 4, listening: false }));
      group.add(new Konva.Rect({ x: -hw + 2, y: -hd + backH, width: armW, height: Math.max(2, d - backH - 3), fill: dark, cornerRadius: 3, listening: false }));
      group.add(new Konva.Rect({ x: hw - armW - 2, y: -hd + backH, width: armW, height: Math.max(2, d - backH - 3), fill: dark, cornerRadius: 3, listening: false }));
      group.add(new Konva.Rect({ x: -hw + armW + 4, y: -hd + backH + 4, width: Math.max(2, w - armW * 2 - 8), height: Math.max(2, d - backH - 10), fill: light, cornerRadius: 4, listening: false }));
      break;
    }

    case 'coffee_table': {
      const inset = Math.min(8, w * 0.1, d * 0.12);
      group.add(new Konva.Rect({ x: -hw + inset, y: -hd + inset, width: Math.max(2, w - inset * 2), height: Math.max(2, d - inset * 2), stroke: dark, strokeWidth: 1.1, cornerRadius: 3, listening: false }));
      // Book & mug accent
      group.add(new Konva.Rect({ x: -w * 0.26, y: -d * 0.18, width: Math.min(24, w * 0.24), height: Math.min(16, d * 0.34), fill: 'rgba(248,250,252,0.75)', stroke: subtle, strokeWidth: 0.9, cornerRadius: 1.5, listening: false }));
      group.add(new Konva.Circle({ x: w * 0.22, y: d * 0.05, radius: Math.min(6, d * 0.12), fill: sheen, stroke: dark, strokeWidth: 1, listening: false }));
      break;
    }

    case 'bookshelf': {
      const bookCols = ['#ef4444', '#3b82f6', '#eab308', '#22c55e', '#a855f7', '#f97316'];
      const count = Math.max(4, Math.min(10, Math.floor(w / 14)));
      const bw = (w - 10) / count;
      for (let i = 0; i < count; i++) {
        group.add(new Konva.Rect({
          x: -hw + 5 + i * bw,
          y: -hd + 4,
          width: Math.max(2, bw - 2),
          height: Math.max(3, d - 8),
          fill: bookCols[i % bookCols.length],
          opacity: 0.72,
          cornerRadius: 1,
          listening: false,
        }));
      }
      break;
    }

    case 'fireplace': {
      // Dark hearth + glowing ember fire
      group.add(new Konva.Rect({ x: -w * 0.34, y: -hd + d * 0.18, width: w * 0.68, height: d * 0.64, fill: '#0f172a', stroke: 'rgba(255,255,255,0.45)', strokeWidth: 1.2, cornerRadius: 3, listening: false }));
      group.add(new Konva.Ellipse({ x: 0, y: d * 0.05, radiusX: Math.max(4, w * 0.18), radiusY: Math.max(3, d * 0.18), fill: '#f97316', opacity: 0.85, listening: false }));
      group.add(new Konva.Ellipse({ x: 0, y: d * 0.05, radiusX: Math.max(2, w * 0.09), radiusY: Math.max(2, d * 0.1), fill: '#fde047', listening: false }));
      break;
    }

    case 'piano': {
      // White keybed + black keys along front edge
      const keyH = Math.max(8, d * 0.28);
      group.add(new Konva.Rect({ x: -hw + 5, y: hd - keyH - 3, width: Math.max(4, w - 10), height: keyH, fill: '#f8fafc', stroke: dark, strokeWidth: 1, cornerRadius: 1, listening: false }));
      const numBlack = Math.max(5, Math.floor((w - 16) / 14));
      const step = (w - 18) / numBlack;
      for (let i = 0; i < numBlack; i++) {
        if (i % 7 === 2 || i % 7 === 6) continue;
        group.add(new Konva.Rect({ x: -hw + 9 + i * step, y: hd - keyH - 3, width: Math.max(2, step * 0.55), height: keyH * 0.58, fill: '#0f172a', listening: false }));
      }
      break;
    }

    case 'nightstand': {
      group.add(new Konva.Circle({ x: 0, y: -d * 0.05, radius: Math.max(4, Math.min(w, d) * 0.24), fill: 'rgba(254,240,138,0.82)', stroke: dark, strokeWidth: 1, listening: false }));
      group.add(new Konva.Circle({ x: 0, y: -d * 0.05, radius: 2.5, fill: '#f59e0b', listening: false }));
      group.add(new Konva.Line({ points: [-w * 0.24, hd - 4, w * 0.24, hd - 4], stroke: 'rgba(255,255,255,0.65)', strokeWidth: 2, listening: false }));
      break;
    }

    case 'crib': {
      const pad = 6;
      group.add(new Konva.Rect({ x: -hw + pad, y: -hd + pad, width: Math.max(4, w - pad * 2), height: Math.max(4, d - pad * 2), fill: sheen, stroke: dark, strokeWidth: 1, cornerRadius: 3, listening: false }));
      group.add(new Konva.Rect({ x: -hw + pad + 4, y: -hd + pad + 4, width: Math.max(4, w * 0.2), height: Math.max(4, d - pad * 2 - 8), fill: 'rgba(255,255,255,0.85)', cornerRadius: 4, listening: false }));
      // Slatted rails
      group.add(new Konva.Rect({ x: -hw + 1, y: -hd + 1, width: w - 2, height: d - 2, stroke: 'rgba(255,255,255,0.75)', strokeWidth: 2, dash: [4, 4], cornerRadius: 3, listening: false }));
      break;
    }

    case 'kitchen_island': {
      const inset = 6;
      group.add(new Konva.Rect({ x: -hw + inset, y: -hd + inset, width: Math.max(4, w - inset * 2), height: Math.max(4, d * 0.65), fill: light, stroke: dark, strokeWidth: 1.1, cornerRadius: 2, listening: false }));
      // 3 bar stools along front edge
      const stools = Math.max(2, Math.min(4, Math.round(w / 55)));
      for (let i = 0; i < stools; i++) {
        const sx = -hw + (w / (stools + 1)) * (i + 1);
        group.add(new Konva.Circle({ x: sx, y: hd - 11, radius: Math.min(10, d * 0.12), fill: 'rgba(255,255,255,0.45)', stroke: dark, strokeWidth: 1.2, listening: false }));
      }
      break;
    }

    case 'dishwasher': {
      group.add(new Konva.Line({ points: [-hw + 4, hd - 6, hw - 4, hd - 6], stroke: dark, strokeWidth: 2, listening: false }));
      group.add(new Konva.Circle({ x: -w * 0.16, y: -d * 0.08, radius: Math.min(w, d) * 0.15, stroke: dark, strokeWidth: 1.2, listening: false }));
      group.add(new Konva.Circle({ x: w * 0.16, y: -d * 0.08, radius: Math.min(w, d) * 0.15, stroke: dark, strokeWidth: 1.2, listening: false }));
      group.add(new Konva.Line({ points: [-w * 0.28, d * 0.18, w * 0.28, d * 0.18], stroke: '#38bdf8', strokeWidth: 1.8, listening: false }));
      break;
    }

    case 'microwave': {
      group.add(new Konva.Rect({ x: -hw + 4, y: -hd + 4, width: Math.max(4, w * 0.64), height: Math.max(4, d - 8), fill: '#0f172a', stroke: 'rgba(255,255,255,0.45)', strokeWidth: 1, cornerRadius: 2, listening: false }));
      group.add(new Konva.Circle({ x: -hw + 4 + w * 0.32, y: 0, radius: Math.max(3, Math.min(w, d) * 0.24), stroke: '#94a3b8', strokeWidth: 1, dash: [3, 2], listening: false }));
      group.add(new Konva.Rect({ x: hw - w * 0.24, y: -hd + 5, width: Math.max(4, w * 0.18), height: Math.max(4, d * 0.32), fill: '#22c55e', opacity: 0.75, cornerRadius: 1, listening: false }));
      break;
    }

    case 'bidet': {
      group.add(new Konva.Rect({ x: -w * 0.3, y: -hd + 2, width: w * 0.6, height: Math.max(4, d * 0.22), fill: dark, cornerRadius: 2, listening: false }));
      group.add(new Konva.Ellipse({ x: 0, y: d * 0.12, radiusX: Math.max(2, hw - 4), radiusY: Math.max(2, d * 0.34), fill: 'rgba(255,255,255,0.6)', stroke: dark, strokeWidth: 1.2, listening: false }));
      group.add(new Konva.Ellipse({ x: 0, y: d * 0.14, radiusX: Math.max(1.5, (hw - 4) * 0.6), radiusY: Math.max(1.5, d * 0.22), fill: sheen, stroke: subtle, strokeWidth: 1, listening: false }));
      group.add(new Konva.Rect({ x: -2, y: -hd + 5, width: 4, height: Math.max(5, d * 0.18), fill: '#475569', cornerRadius: 1, listening: false }));
      break;
    }

    case 'pool': {
      const deck = Math.min(14, w * 0.06, d * 0.08);
      group.add(new Konva.Rect({ x: -hw + deck, y: -hd + deck, width: Math.max(6, w - deck * 2), height: Math.max(6, d - deck * 2), fill: '#38bdf8', opacity: 0.78, stroke: '#e0f2fe', strokeWidth: 1.5, cornerRadius: 4, listening: false }));
      // Water ripple lines
      group.add(new Konva.Line({ points: [-hw + deck + 14, -d * 0.16, hw - deck - 14, -d * 0.16], stroke: '#e0f2fe', strokeWidth: 1.5, dash: [14, 10], opacity: 0.7, listening: false }));
      group.add(new Konva.Line({ points: [-hw + deck + 22, d * 0.14, hw - deck - 10, d * 0.14], stroke: '#e0f2fe', strokeWidth: 1.5, dash: [14, 10], opacity: 0.7, listening: false }));
      // Pool ladder rails
      group.add(new Konva.Line({ points: [hw - deck - 16, -hd + deck, hw - deck - 16, -hd + deck + 16], stroke: '#f8fafc', strokeWidth: 2, listening: false }));
      group.add(new Konva.Line({ points: [hw - deck - 8, -hd + deck, hw - deck - 8, -hd + deck + 16], stroke: '#f8fafc', strokeWidth: 2, listening: false }));
      break;
    }

    case 'tree': {
      const r = Math.max(6, Math.min(hw, hd));
      const blobs = [
        [-r * 0.32, -r * 0.25, r * 0.56, 'rgba(34, 197, 94, 0.8)'],
        [r * 0.34, -r * 0.15, r * 0.52, 'rgba(74, 222, 128, 0.75)'],
        [0, r * 0.3, r * 0.54, 'rgba(22, 163, 74, 0.8)'],
        [-r * 0.2, r * 0.2, r * 0.44, 'rgba(21, 128, 61, 0.7)'],
      ];
      blobs.forEach(([bx, by, br, fill]) => {
        group.add(new Konva.Circle({ x: bx, y: by, radius: br, fill, stroke: 'rgba(20,83,45,0.4)', strokeWidth: 1, listening: false }));
      });
      group.add(new Konva.Circle({ radius: r * 0.18, fill: '#78350f', stroke: 'rgba(255,255,255,0.35)', strokeWidth: 1, listening: false }));
      break;
    }

    case 'car': {
      // Windshield, cabin roof, rear window, headlights & taillights
      group.add(new Konva.Rect({ x: -w * 0.38, y: -d * 0.26, width: w * 0.76, height: d * 0.16, fill: '#0f172a', stroke: '#7dd3fc', strokeWidth: 1.2, cornerRadius: 4, listening: false }));
      group.add(new Konva.Rect({ x: -w * 0.36, y: -d * 0.1, width: w * 0.72, height: d * 0.26, fill: light, stroke: dark, strokeWidth: 1, cornerRadius: 4, listening: false }));
      group.add(new Konva.Rect({ x: -w * 0.36, y: d * 0.16, width: w * 0.72, height: d * 0.12, fill: '#0f172a', stroke: '#7dd3fc', strokeWidth: 1, cornerRadius: 3, listening: false }));
      // Headlights (yellow) & taillights (red)
      group.add(new Konva.Rect({ x: -w * 0.38, y: -hd + 3, width: w * 0.22, height: 5, fill: '#fef08a', cornerRadius: 2, listening: false }));
      group.add(new Konva.Rect({ x: w * 0.16, y: -hd + 3, width: w * 0.22, height: 5, fill: '#fef08a', cornerRadius: 2, listening: false }));
      group.add(new Konva.Rect({ x: -w * 0.38, y: hd - 8, width: w * 0.22, height: 5, fill: '#ef4444', cornerRadius: 2, listening: false }));
      group.add(new Konva.Rect({ x: w * 0.16, y: hd - 8, width: w * 0.22, height: 5, fill: '#ef4444', cornerRadius: 2, listening: false }));
      break;
    }

    case 'grill': {
      // Grill grate with charcoal glow
      const gw = w * 0.64;
      const gh = d * 0.68;
      group.add(new Konva.Rect({ x: -gw / 2, y: -gh / 2, width: gw, height: gh, fill: '#0f172a', stroke: '#f97316', strokeWidth: 1.4, cornerRadius: 3, listening: false }));
      const bars = Math.max(4, Math.floor(gw / 10));
      for (let i = 1; i < bars; i++) {
        const bx = -gw / 2 + (gw * i) / bars;
        group.add(new Konva.Line({ points: [bx, -gh / 2 + 2, bx, gh / 2 - 2], stroke: '#94a3b8', strokeWidth: 1.2, listening: false }));
      }
      break;
    }

    case 'recliner': {
      const backH = Math.max(5, d * 0.24);
      const armW = Math.max(5, w * 0.16);
      group.add(new Konva.Rect({ x: -hw + 2, y: -hd + 2, width: Math.max(2, w - 4), height: backH, fill: dark, cornerRadius: 4, listening: false }));
      group.add(new Konva.Rect({ x: -hw + 2, y: -hd + backH, width: armW, height: Math.max(2, d * 0.56), fill: dark, cornerRadius: 3, listening: false }));
      group.add(new Konva.Rect({ x: hw - armW - 2, y: -hd + backH, width: armW, height: Math.max(2, d * 0.56), fill: dark, cornerRadius: 3, listening: false }));
      group.add(new Konva.Rect({ x: -hw + armW + 2, y: hd - d * 0.22, width: Math.max(2, w - armW * 2 - 4), height: Math.max(4, d * 0.2), fill: light, stroke: dark, strokeWidth: 1, cornerRadius: 3, listening: false }));
      break;
    }

    case 'bench': {
      group.add(new Konva.Line({ points: [-hw + 4, -d * 0.18, hw - 4, -d * 0.18], stroke: dark, strokeWidth: 1.2, listening: false }));
      group.add(new Konva.Line({ points: [-hw + 4, d * 0.18, hw - 4, d * 0.18], stroke: dark, strokeWidth: 1.2, listening: false }));
      break;
    }

    case 'side_table': {
      const r = Math.max(2, Math.min(hw, hd));
      group.add(new Konva.Circle({ radius: Math.max(1, r - 5), stroke: dark, strokeWidth: 1.1, listening: false }));
      group.add(new Konva.Circle({ radius: Math.max(2, r * 0.26), fill: 'rgba(254,240,138,0.75)', listening: false }));
      break;
    }

    case 'fridge_double': {
      group.add(new Konva.Line({ points: [0, -hd + 2, 0, hd - 2], stroke: dark, strokeWidth: 1.8, listening: false }));
      group.add(new Konva.Line({ points: [-hw + 2, hd - 6, hw - 2, hd - 6], stroke: dark, strokeWidth: 2, listening: false }));
      group.add(new Konva.Rect({ x: -7, y: -d * 0.1, width: 3, height: d * 0.28, fill: '#475569', cornerRadius: 1, listening: false }));
      group.add(new Konva.Rect({ x: 4, y: -d * 0.1, width: 3, height: d * 0.28, fill: '#475569', cornerRadius: 1, listening: false }));
      break;
    }

    case 'dryer': {
      const dr = Math.max(4, Math.min(w, d) * 0.3);
      group.add(new Konva.Rect({ x: -hw + 4, y: -hd + 4, width: w * 0.35, height: Math.max(4, d * 0.12), fill: dark, cornerRadius: 1, listening: false }));
      group.add(new Konva.Circle({ x: hw - 10, y: -hd + 4 + d * 0.06, radius: 3.5, fill: '#f97316', listening: false }));
      group.add(new Konva.Circle({ x: 0, y: d * 0.08, radius: dr, fill: 'rgba(15,23,42,0.5)', stroke: 'rgba(255,255,255,0.7)', strokeWidth: 1.8, listening: false }));
      group.add(new Konva.Circle({ x: 0, y: d * 0.08, radius: dr * 0.62, fill: 'rgba(251,146,60,0.45)', listening: false }));
      break;
    }

    case 'cabinet_table': {
      group.add(new Konva.Rect({ x: -hw + 5, y: -hd + 5, width: Math.max(4, w - 10), height: Math.max(4, d - 10), stroke: dark, strokeWidth: 1.1, cornerRadius: 2, listening: false }));
      group.add(new Konva.Line({ points: [0, hd - 10, 0, hd], stroke: dark, strokeWidth: 1.5, listening: false }));
      group.add(new Konva.Line({ points: [-w * 0.16, hd - 4, -w * 0.05, hd - 4], stroke: 'rgba(255,255,255,0.8)', strokeWidth: 2, lineCap: 'round', listening: false }));
      group.add(new Konva.Line({ points: [w * 0.05, hd - 4, w * 0.16, hd - 4], stroke: 'rgba(255,255,255,0.8)', strokeWidth: 2, lineCap: 'round', listening: false }));
      break;
    }

    case 'presence_zone':
      // Styled by base dashed rect; no inner fallback X
      break;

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
    // key -> node; unchanged furniture is kept across renders instead of rebuilt
    this._nodes = new Map();

    this._transformer = new Konva.Transformer({
      rotateEnabled: true,
      resizeEnabled: true,
      keepRatio: false,
      borderStroke: '#03a9f4',
      borderStrokeWidth: 1.5,
      anchorFill: '#ffffff',
      anchorStroke: '#03a9f4',
      anchorSize: 11,
      anchorCornerRadius: 3,
      rotateAnchorOffset: 26,
      padding: 4,
    });
    this._transformerLayer.add(this._transformer);
    this._transformer.on('transformend', () => this._commitTransform());

    // Holding Alt frees rotation from the angle step (fine control); released → snaps back
    this._rotationSnaps = [];
    this._onAltKey = (e) => {
      if (e.key !== 'Alt') return;
      this._transformer.rotationSnaps(e.type === 'keydown' ? [] : this._rotationSnaps);
    };
    document.addEventListener('keydown', this._onAltKey);
    document.addEventListener('keyup', this._onAltKey);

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
    const { selection, multiSelection, layerVisibility, layerLocked, angleSnap } = store.getState().ui;

    const isVisible = layerVisibility?.aesthetics !== false;
    const isLocked = layerLocked?.aesthetics === true;
    this.group.visible(isVisible);
    if (!isVisible) {
      this._lastHash = null;
      this._transformer.nodes([]);
      this._nodes.forEach((n) => n.destroy());
      this._nodes.clear();
      this._layer.batchDraw();
      this._transformerLayer.batchDraw();
      return;
    }

    const rev = store.configRevision;
    const selHash = selection?.type === 'aesthetic' ? selection.id : '';
    const multiHash = (multiSelection || []).filter((s) => s.type === 'aesthetic').map((s) => s.id).join(',');
    const hash = `${rev}|${selHash}|${multiHash}|${isLocked}|${angleSnap}`;
    if (this._lastHash === hash) return;
    this._lastHash = hash;

    this._selectedNode = null;
    const prev = this._nodes;
    const next = new Map();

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

      const base = JSON.stringify([aesthetic, room.minX, room.minZ, isSelected, isMulti]);
      let key = base;
      for (let n = 1; next.has(key); n++) key = `${base}#${n}`; // identical duplicates
      const cached = prev.get(key);
      // A transformer drag that did not change config leaves the node scaled/rotated: rebuild it
      if (cached && cached.scaleX() === 1 && cached.scaleY() === 1 && cached.rotation() === rot
        && cached.x() === absX + w / 2 && cached.y() === absZ + d / 2) {
        prev.delete(key);
        next.set(key, cached);
        cached.moveTo(this.group);
        cached.moveToTop();
        if (isSelected && !isLocked && !aesthetic.locked) this._selectedNode = cached;
        return;
      }

      const itemGroup = new Konva.Group({
        x: absX + w / 2,
        y: absZ + d / 2,
        rotation: rot,
      });
      itemGroup._aestheticId = aesthetic.id;

      const stroke = isSelected ? '#03a9f4' : isMulti ? '#f59e0b' : 'rgba(255,255,255,0.45)';
      const strokeWidth = isSelected ? 2.8 : isMulti ? 2.4 : 1.3;

      addAestheticKonvaShapes(itemGroup, aesthetic.type, w, d, color, { stroke, strokeWidth });

      // Visual link badge when decorative element is bound to a Home Assistant entity
      if (aesthetic.entity_id) {
        itemGroup.add(new Konva.Circle({
          x: w / 2 - 5,
          y: -d / 2 + 5,
          radius: 5,
          fill: '#0ea5e9',
          stroke: '#f8fafc',
          strokeWidth: 1.4,
          listening: false,
        }));
      }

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
      next.set(key, itemGroup);
      if (isSelected && !isLocked && !aesthetic.locked) this._selectedNode = itemGroup;
    });

    prev.forEach((n) => n.destroy());
    this._nodes = next;

    if (this._selectedNode && !isLocked) {
      // Mouse rotation follows the status-bar angle step (0 = free)
      const step = angleSnap || 0;
      this._rotationSnaps = step > 0 ? Array.from({ length: Math.ceil(360 / step) }, (_, i) => i * step) : [];
      this._transformer.rotationSnaps(this._rotationSnaps);
      this._transformer.rotationSnapTolerance(Math.min(step / 2, 10));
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
        a.id === aesthetic.id ? { ...a, w: newW, d: newD, rot: newRot, x: newX, z: newZ } : a
      ),
    });
  }

  destroy() {
    store.removeEventListener('change', this._onStoreChange);
    document.removeEventListener('keydown', this._onAltKey);
    document.removeEventListener('keyup', this._onAltKey);
    this._transformer.destroy();
    this.group.destroy();
  }
}
