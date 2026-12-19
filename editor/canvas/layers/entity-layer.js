import Konva from 'konva';
import { store } from '../../state/editor-store.js';
import { buildRoomBoundsMap } from '../../utils/geometry.js';
import { ENTITY_COLORS, entitySpriteHtml } from '../../utils/icons.js';
import { getCameraDirection } from '../../../src/utils/cameraDirection.js';
import { resolveCameraFOV, isEntityActive } from '../../../src/utils/floorplanLogic.js';
import { getHass, onHassChange } from '../../ha/hass-context.js';
import { DIMENSIONS } from '../../../src/constants.js';

// Sprites whose drawing has a facing (beam, dock side) and follow `rot`
const ORIENTED_TYPES = new Set(['projector', 'vacuum_dock']);
// Rasterised well above on-screen size so zooming in stays crisp
const SPRITE_RASTER_PX = 192;
const _spriteImages = new Map();

/** Catalog sprite id for an entity (light fixtures map to their variant sprite). */
export function spriteTypeFor(entity) {
  if (entity.type === 'light' && entity.light_type && entity.light_type !== 'bulb') return `light_${entity.light_type}`;
  return entity.type || 'other';
}

/**
 * Live HA state reduced to what the canvas draws. null when there is no real hass (standalone editor).
 * @returns {{on: boolean, unavailable: boolean, rgb: string|null}|null}
 */
export function entityLiveState(stateObj, hasHass = true) {
  if (!hasHass) return null;
  const unavailable = !stateObj || stateObj.state === 'unavailable' || stateObj.state === 'unknown';
  const on = !unavailable && isEntityActive(stateObj);
  const c = stateObj?.attributes?.rgb_color;
  return { on, unavailable, rgb: on && Array.isArray(c) ? `rgb(${c[0]},${c[1]},${c[2]})` : null };
}

function spriteImage(type) {
  let img = _spriteImages.get(type);
  if (!img) {
    img = new Image();
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(entitySpriteHtml(type, SPRITE_RASTER_PX))}`;
    _spriteImages.set(type, img);
  }
  return img;
}

/**
 * Build the Konva sprite for a Home Assistant entity: type halo/cone, the catalog
 * illustration on a badge, selection ring and optional label.
 */
export function buildEntitySpriteGroup(entity, absX, absY, {
  isSelected = false,
  isMulti = false,
  isGhost = false,
  showLabel = false,
  live = null,
} = {}) {
  const color = ENTITY_COLORS[entity.type] || ENTITY_COLORS.other;
  const lightCol = live?.rgb || (live && !live.on ? '#64748b' : null);
  const opacity = isGhost ? 0.72 : live?.unavailable ? 0.4 : live && !live.on ? 0.7 : 1;
  const g = new Konva.Group({ x: absX, y: absY, opacity });

  // 1. Type-specific ambient halos / cones
  const isLinearLight = entity.type === 'light' && (entity.light_type === 'strip' || entity.light_type === 'tube');
  if (isLinearLight) {
    // Real-scale fixture (cm) so strips/tubes can be laid along walls and furniture
    const isTube = entity.light_type === 'tube';
    const len = entity.length ?? (isTube ? DIMENSIONS.ENTITIES_3D.TUBE_LENGTH_DEFAULT : DIMENSIONS.ENTITIES_3D.STRIP_LENGTH_DEFAULT);
    const thick = isTube ? 6 : 4;
    g.add(new Konva.Rect({
      x: 0, y: 0, offsetX: len / 2, offsetY: thick * 2, width: len, height: thick * 4, rotation: entity.rot || 0,
      fill: lightCol || (isTube ? 'rgba(224, 242, 254, 0.22)' : 'rgba(251, 191, 36, 0.2)'), opacity: lightCol ? (live.on ? 0.3 : 0) : 1,
      cornerRadius: thick * 2, listening: false,
    }));
    g.add(new Konva.Rect({
      x: 0, y: 0, offsetX: len / 2, offsetY: thick / 2, width: len, height: thick, rotation: entity.rot || 0,
      fill: lightCol || (isTube ? '#f8fafc' : color), stroke: isSelected ? '#3b82f6' : 'rgba(15,23,42,0.6)', strokeWidth: 1,
      cornerRadius: thick / 2, listening: false,
    }));
  } else if (entity.type === 'light' && (!live || live.on)) {
    const glow = live?.rgb ? live.rgb.replace('rgb(', 'rgba(').replace(')', ',') : 'rgba(251, 191, 36,';
    g.add(new Konva.Circle({
      radius: 28,
      fillRadialGradientStartPoint: { x: 0, y: 0 },
      fillRadialGradientStartRadius: 4,
      fillRadialGradientEndPoint: { x: 0, y: 0 },
      fillRadialGradientEndRadius: 28,
      fillRadialGradientColorStops: [0, `${glow} 0.36)`, 0.55, `${glow} 0.12)`, 1, `${glow} 0)`],
      listening: false,
    }));
  } else if (entity.type === 'speaker' || entity.type === 'speaker_ceiling' || entity.type === 'media') {
    g.add(new Konva.Circle({
      radius: 20,
      stroke: color,
      strokeWidth: 1,
      opacity: 0.35,
      dash: [4, 4],
      listening: false,
    }));
  } else if (entity.type === 'camera') {
    const camFov = resolveCameraFOV(entity);
    const range = Math.min(220, camFov.range * (DIMENSIONS.ENTITIES_3D?.CAMERA_FOV_RANGE_2D_SCALE ?? 0.5));
    const { angleRad } = getCameraDirection(entity, absX, absY, { invertZ: true });
    const leftA = angleRad - camFov.fovRad;
    const rightA = angleRad + camFov.fovRad;
    const x1 = range * Math.cos(leftA);
    const y1 = -range * Math.sin(leftA);
    const x2 = range * Math.cos(rightA);
    const y2 = -range * Math.sin(rightA);

    g.add(new Konva.Line({
      points: [0, 0, x1, y1, x2, y2],
      closed: true,
      fill: 'rgba(34, 197, 94, 0.18)',
      stroke: isSelected ? 'rgba(59, 130, 246, 0.7)' : 'rgba(34, 197, 94, 0.45)',
      strokeWidth: 1,
      dash: [5, 4],
      listening: false,
    }));
  }

  // 2. Selection glow ring
  const badgeR = isSelected ? 15 : isMulti ? 14 : 13;
  const strokeCol = isSelected ? '#3b82f6' : isMulti ? '#f59e0b' : color;
  const strokeW = isSelected ? 2.6 : 2;
  const shadow = { shadowColor: 'rgba(0,0,0,0.48)', shadowBlur: 6, shadowOffset: { x: 0, y: 2 } };

  if (isSelected || isMulti) {
    g.add(new Konva.Circle({
      radius: badgeR + 5,
      fill: isSelected ? 'rgba(59, 130, 246, 0.22)' : 'rgba(245, 158, 11, 0.22)',
      stroke: isSelected ? '#3b82f6' : '#f59e0b',
      strokeWidth: 1.5,
      dash: [4, 3],
      listening: false,
    }));
  }

  // 3. Device body: the catalog illustration, drawn as one cached image (what you drag is what you see)
  const size = badgeR * 2 + 6;
  g.add(new Konva.Circle({
    radius: badgeR + 2, fill: 'rgba(15, 23, 42, 0.78)', stroke: strokeCol, strokeWidth: strokeW,
    ...shadow, shadowForStrokeEnabled: false, perfectDrawEnabled: false, listening: false,
  }));
  const img = spriteImage(spriteTypeFor(entity));
  const body = new Konva.Image({
    image: img, width: size, height: size, offsetX: size / 2, offsetY: size / 2,
    rotation: ORIENTED_TYPES.has(entity.type) ? entity.rot || 0 : 0, listening: false,
  });
  if (!img.complete) img.addEventListener('load', () => body.getLayer()?.batchDraw(), { once: true });
  g.add(body);

  // 4. Pill label for selected or zoomed-in entities
  if (showLabel && (entity.name_override || entity.entity_id)) {
    const text = entity.name_override || entity.entity_id;
    const textNode = new Konva.Text({
      text,
      fontSize: 10,
      fontStyle: isSelected ? 'bold' : 'normal',
      fill: '#f8fafc',
      padding: 3,
      listening: false,
    });
    const pillW = textNode.width() + 6;
    const pillH = textNode.height();
    const labelY = badgeR + 5;
    g.add(new Konva.Rect({
      x: -pillW / 2,
      y: labelY,
      width: pillW,
      height: pillH,
      fill: isSelected ? 'rgba(30, 58, 138, 0.92)' : 'rgba(15, 23, 42, 0.82)',
      stroke: isSelected ? '#60a5fa' : 'rgba(255,255,255,0.16)',
      strokeWidth: 1,
      cornerRadius: 4,
      listening: false,
    }));
    textNode.x(-textNode.width() / 2);
    textNode.y(labelY);
    g.add(textNode);
  }

  return g;
}

export class EntityLayer {
  constructor(parentLayer) {
    this.group = new Konva.Group();
    this._layer = parentLayer;
    parentLayer.add(this.group);
    this._lastHash = null;
    // key -> node; only entities whose render inputs changed are rebuilt (drags touch one item)
    this._nodes = new Map();

    this._onStoreChange = (e) => {
      const { type, keys } = e.detail || {};
      if (type === 'ui') {
        this.render();
        return;
      }
      if (type === 'config' && (!keys || keys.some((k) => ['entities', 'rooms', 'floors'].includes(k)))) {
        this.render();
      }
    };
    store.addEventListener('change', this._onStoreChange);
    // Embedded editor: repaint when HA state of a placed entity changes (render() is hash-gated)
    this._offHass = onHassChange(() => this.render());

    this.render();
  }

  render() {
    const { entities, rooms } = store.getState().config;
    const { selection, multiSelection, layerVisibility, zoom = 1 } = store.getState().ui;

    const isVisible = layerVisibility?.entities !== false;
    this.group.visible(isVisible);
    if (!isVisible) {
      this._lastHash = null;
      this._nodes.forEach((n) => n.destroy());
      this._nodes.clear();
      this._layer.batchDraw();
      return;
    }

    const rev = store.configRevision;
    const zoomShowLabels = zoom >= 1.15 ? 1 : 0;
    const multiHash = multiSelection?.length ? JSON.stringify(multiSelection) : '';
    const hass = getHass();
    const lives = (entities || []).map((e) => entityLiveState(hass?.states?.[e.entity_id], !!hass));
    const liveHash = hass ? JSON.stringify(lives) : '';
    const currentHash = `${rev}|${selection?.type}-${selection?.id}|${multiHash}|${zoomShowLabels}|${liveHash}`;
    if (this._lastHash === currentHash) return;
    this._lastHash = currentHash;

    const prev = this._nodes;
    const next = new Map();
    const roomMap = buildRoomBoundsMap(rooms);

    (entities || []).forEach((entity, i) => {
      const live = lives[i];
      let absX, absY;
      if (entity.room) {
        const room = roomMap.get(entity.room);
        if (!room) return;
        absX = typeof entity.x === 'number' ? room.minX + entity.x : (room.minX + room.maxX) / 2;
        absY = typeof entity.z === 'number' ? room.minZ + entity.z : (room.minZ + room.maxZ) / 2;
      } else if (typeof entity.x === 'number' && typeof entity.z === 'number') {
        absX = entity.x;
        absY = entity.z;
      } else {
        return;
      }

      const isSelected = selection?.type === 'entity' && selection?.id === entity.entity_id;
      const isMulti = (multiSelection || []).some((s) => s.type === 'entity' && s.id === entity.entity_id);

      const showLabel = isSelected || zoomShowLabels === 1;
      const base = JSON.stringify([entity, absX, absY, isSelected, isMulti, showLabel, live]);
      let key = base;
      for (let n = 1; next.has(key); n++) key = `${base}#${n}`; // identical duplicates
      let sprite = prev.get(key);
      if (sprite) prev.delete(key);
      else sprite = buildEntitySpriteGroup(entity, absX, absY, { isSelected, isMulti, showLabel, live });
      next.set(key, sprite);
      sprite.moveTo(this.group);
      sprite.moveToTop();
    });

    prev.forEach((n) => n.destroy());
    this._nodes = next;
    this._layer.batchDraw();
  }

  destroy() {
    store.removeEventListener('change', this._onStoreChange);
    this._offHass();
    this.group.destroy();
  }
}
