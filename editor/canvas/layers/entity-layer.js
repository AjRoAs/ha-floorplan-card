import Konva from 'konva';
import { store } from '../../state/editor-store.js';
import { buildRoomBoundsMap } from '../../utils/geometry.js';
import { ENTITY_COLORS, ENTITY_ICON_PATHS } from '../../utils/icons.js';
import { getCameraDirection } from '../../../src/utils/cameraDirection.js';
import { resolveCameraFOV } from '../../../src/utils/floorplanLogic.js';
import { DIMENSIONS } from '../../../src/constants.js';

function _entityPathData(entity) {
  if (entity.type === 'light') {
    if (entity.light_type === 'spot') return ENTITY_ICON_PATHS.light_spot;
    if (entity.light_type === 'strip') return ENTITY_ICON_PATHS.light_strip;
    return ENTITY_ICON_PATHS.light;
  }
  return ENTITY_ICON_PATHS[entity.type] || ENTITY_ICON_PATHS.other;
}

/**
 * Build a crisp illustrated Konva sprite for a Home Assistant entity.
 * Uses distinct silhouettes (TV screen, speaker cabinet, fan blades, vacuum disc,
 * glowing light halo, camera + FOV cone, etc.) instead of plain circles.
 */
export function buildEntitySpriteGroup(entity, absX, absY, {
  isSelected = false,
  isMulti = false,
  isGhost = false,
  showLabel = false,
} = {}) {
  const color = ENTITY_COLORS[entity.type] || ENTITY_COLORS.other;
  const g = new Konva.Group({ x: absX, y: absY, opacity: isGhost ? 0.72 : 1 });

  // 1. Type-specific ambient halos / cones
  if (entity.type === 'light') {
    g.add(new Konva.Circle({
      radius: 28,
      fillRadialGradientStartPoint: { x: 0, y: 0 },
      fillRadialGradientStartRadius: 4,
      fillRadialGradientEndPoint: { x: 0, y: 0 },
      fillRadialGradientEndRadius: 28,
      fillRadialGradientColorStops: [0, 'rgba(251, 191, 36, 0.36)', 0.55, 'rgba(251, 191, 36, 0.12)', 1, 'rgba(251, 191, 36, 0)'],
      listening: false,
    }));
  } else if (entity.type === 'speaker' || entity.type === 'media') {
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

  // 3. Illustrated device body silhouette per type
  if (entity.type === 'tv' || entity.type === 'tv_wall') {
    g.add(new Konva.Rect({ x: -17, y: -11, width: 34, height: 22, cornerRadius: 4, fill: '#0f172a', stroke: strokeCol, strokeWidth: strokeW, ...shadow }));
    g.add(new Konva.Rect({ x: -13, y: -7, width: 26, height: 14, cornerRadius: 2, fill: 'rgba(56, 189, 248, 0.28)', listening: false }));
    g.add(new Konva.Line({ points: [-9, 4, -3, -2, 2, 2, 8, -4], stroke: '#e0f2fe', strokeWidth: 1.5, listening: false }));
  } else if (entity.type === 'speaker') {
    g.add(new Konva.Rect({ x: -11, y: -15, width: 22, height: 30, cornerRadius: 5, fill: '#1e293b', stroke: strokeCol, strokeWidth: strokeW, ...shadow }));
    g.add(new Konva.Circle({ x: 0, y: -6, radius: 3, fill: color, listening: false }));
    g.add(new Konva.Circle({ x: 0, y: 5, radius: 6, fill: '#0f172a', stroke: color, strokeWidth: 1.5, listening: false }));
    g.add(new Konva.Circle({ x: 0, y: 5, radius: 2.2, fill: color, listening: false }));
  } else if (entity.type === 'speaker_ceiling' || entity.type === 'access_point') {
    g.add(new Konva.Circle({ radius: 14, fill: entity.type === 'access_point' ? '#f8fafc' : '#1e293b', stroke: strokeCol, strokeWidth: strokeW, ...shadow }));
    g.add(new Konva.Circle({ radius: 8.5, stroke: color, strokeWidth: 1.5, dash: entity.type === 'speaker_ceiling' ? [2, 2] : undefined, listening: false }));
    g.add(new Konva.Circle({ radius: 3, fill: color, listening: false }));
  } else if (entity.type === 'ac_wall') {
    g.add(new Konva.Rect({ x: -18, y: -8, width: 36, height: 16, cornerRadius: 3, fill: '#e2e8f0', stroke: strokeCol, strokeWidth: strokeW, ...shadow }));
    g.add(new Konva.Rect({ x: -14, y: 1, width: 28, height: 3.5, cornerRadius: 1, fill: '#0f172a', listening: false }));
    g.add(new Konva.Circle({ x: 12, y: -3, radius: 1.8, fill: '#22c55e', listening: false }));
  } else if (entity.type === 'auto_door' || entity.type === 'auto_gate' || entity.type === 'garage_door') {
    g.add(new Konva.Rect({ x: -16, y: -11, width: 32, height: 22, cornerRadius: 3, fill: '#1e293b', stroke: strokeCol, strokeWidth: strokeW, ...shadow }));
    if (entity.type === 'garage_door') {
      g.add(new Konva.Line({ points: [-12, -4, 12, -4], stroke: color, strokeWidth: 1.6, listening: false }));
      g.add(new Konva.Line({ points: [-12, 1, 12, 1], stroke: color, strokeWidth: 1.6, listening: false }));
      g.add(new Konva.Line({ points: [-12, 6, 12, 6], stroke: color, strokeWidth: 1.6, listening: false }));
    } else {
      g.add(new Konva.Line({ points: [0, -9, 0, 9], stroke: color, strokeWidth: 1.6, listening: false }));
      g.add(new Konva.Line({ points: [-10, 0, -3, 0], stroke: '#f8fafc', strokeWidth: 1.6, listening: false }));
      g.add(new Konva.Line({ points: [3, 0, 10, 0], stroke: '#f8fafc', strokeWidth: 1.6, listening: false }));
    }
  } else if (entity.type === 'desktop_pc' || entity.type === 'tablet') {
    g.add(new Konva.Rect({ x: -15, y: -11, width: 30, height: 22, cornerRadius: 4, fill: '#1e293b', stroke: strokeCol, strokeWidth: strokeW, ...shadow }));
    g.add(new Konva.Rect({ x: -11, y: -7, width: 22, height: 14, cornerRadius: 1.5, fill: 'rgba(129, 140, 248, 0.35)', listening: false }));
  } else if (entity.type === 'media') {
    g.add(new Konva.Rect({ x: -14, y: -12, width: 28, height: 24, cornerRadius: 6, fill: '#1e293b', stroke: strokeCol, strokeWidth: strokeW, ...shadow }));
    g.add(new Konva.Line({ points: [-4, -6, 7, 0, -4, 6], closed: true, fill: color, listening: false }));
  } else if (entity.type === 'vacuum') {
    g.add(new Konva.Circle({ radius: 14, fill: '#1e293b', stroke: strokeCol, strokeWidth: strokeW, ...shadow }));
    g.add(new Konva.Circle({ radius: 9.5, stroke: color, strokeWidth: 1, opacity: 0.45, listening: false }));
    g.add(new Konva.Circle({ x: 0, y: -4, radius: 3, fill: color, listening: false }));
    g.add(new Konva.Line({ points: [-6, 5, 6, 5], stroke: '#e2e8f0', strokeWidth: 1.8, listening: false }));
  } else {
    // Crisp circular smart-home badge + vector icon
    g.add(new Konva.Circle({
      radius: badgeR,
      fill: '#1e293b',
      stroke: strokeCol,
      strokeWidth: strokeW,
      ...shadow,
    }));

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
  }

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
