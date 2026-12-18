import Konva from 'konva';
import { store } from '../../state/editor-store.js';
import { buildRoomBoundsMap } from '../../utils/geometry.js';
import { DOOR_WIDTH, WINDOW_WIDTH } from '../../constants.js';
import { DIMENSIONS } from '../../../src/constants.js';

const MIN_LENGTH = 20;
const HANDLE_NAME = 'length-handle';

/**
 * Resolve the selected linear item: doors/windows (width along the wall) and strip/tube lights.
 * @returns {{ cx:number, cy:number, angle:number, length:number, apply:(cx:number, cy:number, length:number) => void } | null}
 */
export function linearItemGeometry(sel, config) {
  if (!sel) return null;
  if (sel.type === 'door' || sel.type === 'window') {
    const key = sel.type === 'door' ? 'doors' : 'windows';
    const item = config[key]?.[sel.index];
    if (!item) return null;
    const rad = ((item.rot ?? 0) * Math.PI) / 180;
    const off = typeof item.offset === 'number' ? item.offset : 0;
    return {
      cx: item.x + Math.cos(rad) * off,
      cy: item.z + Math.sin(rad) * off,
      angle: rad,
      length: item.w || (sel.type === 'door' ? DOOR_WIDTH : WINDOW_WIDTH),
      apply: (cx, cy, length) => {
        const list = [...store.getState().config[key]];
        // An explicit width replaces a percentage width, otherwise the drag would have no effect
        const { width_percent: _drop, ...rest } = list[sel.index];
        list[sel.index] = { ...rest, w: length, x: Math.round(cx - Math.cos(rad) * off), z: Math.round(cy - Math.sin(rad) * off) };
        store.setConfig({ [key]: list });
      },
    };
  }
  if (sel.type === 'entity') {
    const ent = config.entities?.[sel.index];
    if (ent?.type !== 'light' || (ent.light_type !== 'strip' && ent.light_type !== 'tube')) return null;
    const b = buildRoomBoundsMap(config.rooms).get(ent.room);
    const ox = b ? b.minX : 0;
    const oz = b ? b.minZ : 0;
    const fallback = ent.light_type === 'tube' ? DIMENSIONS.ENTITIES_3D.TUBE_LENGTH_DEFAULT : DIMENSIONS.ENTITIES_3D.STRIP_LENGTH_DEFAULT;
    return {
      cx: ox + (ent.x || 0),
      cy: oz + (ent.z || 0),
      angle: ((ent.rot || 0) * Math.PI) / 180,
      length: ent.length ?? fallback,
      apply: (cx, cy, length) => {
        const entities = [...store.getState().config.entities];
        entities[sel.index] = { ...entities[sel.index], length, x: Math.round(cx - ox), z: Math.round(cy - oz) };
        store.setConfig({ entities });
      },
    };
  }
  return null;
}

/**
 * Drag one end of a linear item; the opposite end stays put.
 * @returns {{ cx:number, cy:number, length:number }}
 */
export function resizeFromEnd(geom, side, pointer) {
  const ux = Math.cos(geom.angle);
  const uy = Math.sin(geom.angle);
  const fx = geom.cx - side * ux * (geom.length / 2);
  const fy = geom.cy - side * uy * (geom.length / 2);
  const along = ((pointer.x - fx) * ux + (pointer.y - fy) * uy) * side;
  const length = Math.max(MIN_LENGTH, Math.round(along));
  return { cx: fx + side * ux * (length / 2), cy: fy + side * uy * (length / 2), length };
}

/** End handles for resizing the selected door/window/linear light directly on the canvas. */
export class LengthHandles {
  constructor(stage, layer) {
    this.stage = stage;
    this.layer = layer;
    this.group = new Konva.Group();
    layer.add(this.group);
    this._dragging = false;
    this._onStoreChange = () => { if (!this._dragging) this.render(); };
    store.addEventListener('change', this._onStoreChange);
    this.render();
  }

  render() {
    this.group.destroyChildren();
    const { ui, config } = store.getState();
    const locked = ui.layerLocked || {};
    const sel = (ui.multiSelection?.length || 0) > 1 ? null : ui.selection;
    const lockedLayer = sel?.type === 'entity' ? locked.entities : locked.openings;
    const geom = lockedLayer || store.isItemLocked(sel) ? null : linearItemGeometry(sel, config);
    if (geom) {
      const r = 6 / Math.max(this.stage.scaleX(), 0.05);
      [-1, 1].forEach((side) => this.group.add(this._handle(sel, geom, side, r)));
    }
    this.layer.batchDraw();
  }

  _handle(sel, geom, side, r) {
    const pos = () => ({
      x: geom.cx + side * Math.cos(geom.angle) * (geom.length / 2),
      y: geom.cy + side * Math.sin(geom.angle) * (geom.length / 2),
    });
    const handle = new Konva.Circle({
      ...pos(), radius: r, name: HANDLE_NAME, draggable: true,
      fill: '#ffffff', stroke: '#03a9f4', strokeWidth: 2, strokeScaleEnabled: false,
    });
    let start = null;
    handle.on('mouseenter', () => { this.stage.container().style.cursor = 'ew-resize'; });
    handle.on('mouseleave', () => { this.stage.container().style.cursor = ''; });
    handle.on('dragstart', () => {
      this._dragging = true;
      start = { ...geom };
      store.beginTransaction();
    });
    handle.on('dragmove', () => {
      const next = resizeFromEnd(start, side, handle.position());
      geom.apply(next.cx, next.cy, next.length);
      // Keep the handle on the item's axis
      handle.position({ x: next.cx + side * Math.cos(start.angle) * (next.length / 2), y: next.cy + side * Math.sin(start.angle) * (next.length / 2) });
    });
    handle.on('dragend', () => {
      this._dragging = false;
      store.endTransaction();
      this.render();
    });
    return handle;
  }

  destroy() {
    store.removeEventListener('change', this._onStoreChange);
    this.group.destroy();
  }
}

export const LENGTH_HANDLE_NAME = HANDLE_NAME;
