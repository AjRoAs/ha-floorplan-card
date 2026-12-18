import Konva from 'konva';
import { store } from '../../state/editor-store.js';
import { buildRoomBoundsMap } from '../../utils/geometry.js';
import { ENTITY_COLORS, ENTITY_ICON_PATHS } from '../../utils/icons.js';
import { getCameraDirection } from '../../../src/utils/cameraDirection.js';
import { resolveCameraFOV } from '../../../src/utils/floorplanLogic.js';
import { DIMENSIONS } from '../../../src/constants.js';

/**
 * Resolve the 24×24 SVG path string for an entity (supports light_type variants).
 */
function _entityPathData(entity) {
  if (entity.type === 'light') {
    if (entity.light_type === 'spot') return ENTITY_ICON_PATHS.light_spot;
    if (entity.light_type === 'strip') return ENTITY_ICON_PATHS.light_strip;
    return ENTITY_ICON_PATHS.light;
  }
  return ENTITY_ICON_PATHS[entity.type] || ENTITY_ICON_PATHS.other;
}

/**
 * Build a crisp Konva vector badge sprite for a Home Assistant entity.
 * Exported so EntityTool can reuse it for live ghost placement previews.
 */
export function buildEntitySpriteGroup(entity, absX, absY, {
  isSelected = false,
  isMulti = false,
  isGhost = false,
  showLabel = false,
} = {}) {
  const color = ENTITY_COLORS[entity.type] || ENTITY_COLORS.other;
  const g = new Konva.Group({ x: absX, y: absY, opacity: isGhost ? 0.72 : 1 });

  // 1. Ambient light halo for lights
  if (entity.type === 'light') {
    g.add(new Konva.Circle({
      radius: 26,
      fillRadialGradientStartPoint: { x: 0, y: 0 },
      fillRadialGradientStartRadius: 4,
      fillRadialGradientEndPoint: { x: 0, y: 0 },
      fillRadialGradientEndRadius: 26,
      fillRadialGradientColorStops: [0, 'rgba(251, 191, 36, 0.34)', 0.55, 'rgba(251, 191, 36, 0.12)', 1, 'rgba(251, 191, 36, 0)'],
      listening: false,
    }));
  }

  // 2. Camera FOV cone visualization in editor
  if (entity.type === 'camera') {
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

  // 3. Selection glow ring
  const badgeR = isSelected ? 14 : isMulti ? 13 : 12;
  if (isSelected || isMulti) {
    g.add(new Konva.Circle({
      radius: badgeR + 4,
      fill: isSelected ? 'rgba(59, 130, 246, 0.22)' : 'rgba(245, 158, 11, 0.22)',
      stroke: isSelected ? '#3b82f6' : '#f59e0b',
      strokeWidth: 1.5,
      dash: [4, 3],
      listening: false,
    }));
  }

  // 4. Crisp dark circular badge with colored border & soft shadow
  g.add(new Konva.Circle({
    radius: badgeR,
    fill: '#1e293b',
    stroke: isSelected ? '#3b82f6' : isMulti ? '#f59e0b' : color,
    strokeWidth: isSelected ? 2.6 : 2,
    shadowColor: 'rgba(0,0,0,0.45)',
    shadowBlur: 5,
    shadowOffset: { x: 0, y: 2 },
  }));

  // 5. Crisp 24×24 vector icon centered inside badge
  const iconScale = (badgeR * 1.15) / 24;
  g.add(new Konva.Path({
    data: _entityPathData(entity),
    fill: color,
    scaleX: iconScale,
    scaleY: iconScale,
    x: -12 * iconScale,
    y: -12 * iconScale,
    listening: false,
  }));

  // 6. Pill label for selected or zoomed-in entities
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
    const labelY = badgeR + 4;
    g.add(new Konva.Rect({
      x: -pillW / 2,
      y: labelY,
      width: pillW,
      height: pillH,
      fill: isSelected ? 'rgba(30, 58, 138, 0.92)' : 'rgba(15, 23, 42, 0.8)',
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

    this.render();
  }

  render() {
    const { entities, rooms } = store.getState().config;
    const { selection, multiSelection, layerVisibility, zoom = 1 } = store.getState().ui;

    const isVisible = layerVisibility?.entities !== false;
    this.group.visible(isVisible);
    if (!isVisible) {
      this._lastHash = null;
      this._layer.batchDraw();
      return;
    }

    const rev = store.configRevision;
    const zoomShowLabels = zoom >= 1.15 ? 1 : 0;
    const multiHash = multiSelection?.length ? JSON.stringify(multiSelection) : '';
    const currentHash = `${rev}|${selection?.type}-${selection?.id}|${multiHash}|${zoomShowLabels}`;
    if (this._lastHash === currentHash) return;
    this._lastHash = currentHash;

    this.group.destroyChildren();

    const roomMap = buildRoomBoundsMap(rooms);

    (entities || []).forEach((entity) => {
      let absX, absY;
      if (entity.room) {
        const room = roomMap.get(entity.room);
        if (!room) return;
        absX = room.minX + (entity.x || 0);
        absY = room.minZ + (entity.z || 0);
      } else if (typeof entity.x === 'number' && typeof entity.z === 'number') {
        absX = entity.x;
        absY = entity.z;
      } else {
        return;
      }

      const isSelected = selection?.type === 'entity' && selection?.id === entity.entity_id;
      const isMulti = (multiSelection || []).some((s) => s.type === 'entity' && s.id === entity.entity_id);

      const sprite = buildEntitySpriteGroup(entity, absX, absY, {
        isSelected,
        isMulti,
        showLabel: isSelected || zoomShowLabels === 1,
      });
      this.group.add(sprite);
    });

    this._layer.batchDraw();
  }

  destroy() {
    store.removeEventListener('change', this._onStoreChange);
    this.group.destroy();
  }
}
