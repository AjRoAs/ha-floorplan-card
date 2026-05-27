import Konva from 'konva';
import { store } from '../../state/editor-store.js';

const ENTITY_COLORS = {
  light: '#fbbf24', climate: '#03a9f4', cover: '#fb923c',
  sensor: '#60a5fa', camera: '#a78bfa', switch: '#34d399', other: '#9ca3af'
};

export class EntityLayer {
  constructor(parentLayer) {
    this.group = new Konva.Group();
    this._layer = parentLayer;
    parentLayer.add(this.group);
    this._lastHash = null;

    store.addEventListener('change', (e) => {
      const { type, keys } = e.detail;
      if (type === 'ui') { this.render(); return; }
      if (type === 'config' && (!keys || keys.some(k => ['entities', 'rooms', 'floors'].includes(k)))) this.render();
    });

    this.render();
  }

  render() {
    const { entities, rooms } = store.getState().config;
    const { selection, multiSelection, layerVisibility } = store.getState().ui;

    const isVisible = layerVisibility?.entities !== false;
    this.group.visible(isVisible);
    if (!isVisible) {
      this._lastHash = null; // force re-render when made visible again
      this._layer.batchDraw();
      return;
    }

    // Dirty flag: use revision counter for config changes, include UI state separately
    const rev = store.configRevision;
    const multiHash = multiSelection?.length ? JSON.stringify(multiSelection) : '';
    const currentHash = `${rev}|${selection?.type}-${selection?.id}|${multiHash}`;
    if (this._lastHash === currentHash) return;
    this._lastHash = currentHash;

    this.group.destroyChildren();

    const roomMap = new Map(rooms.map(r => {
      const xs = r.points.map(p => p[0]);
      const zs = r.points.map(p => p[1]);
      return [r.id, { ...r, _minX: Math.min(...xs), _minZ: Math.min(...zs) }];
    }));

    entities.forEach(entity => {
      const room = roomMap.get(entity.room);
      if (!room) return;

      const absX = room._minX + entity.x;
      const absY = room._minZ + entity.z;

      const isSelected = selection?.type === 'entity' && selection?.id === entity.entity_id;
      const isMulti = (multiSelection || []).some(s => s.type === 'entity' && s.id === entity.entity_id && s.index !== undefined);

      const circle = new Konva.Circle({
        x: absX, y: absY,
        radius: isSelected ? 10 : (isMulti ? 9 : 8),
        fill: ENTITY_COLORS[entity.type] || ENTITY_COLORS.other,
        stroke: isSelected ? '#3b82f6' : (isMulti ? '#f59e0b' : 'white'),
        strokeWidth: isSelected ? 3 : (isMulti ? 2.5 : 2)
      });

      this.group.add(circle);

      if (isSelected) {
        const label = new Konva.Text({
          x: absX + 12, y: absY - 8,
          text: entity.entity_id,
          fill: 'white', fontSize: 12
        });
        this.group.add(label);
      }
    });

    this._layer.batchDraw();
  }
}
