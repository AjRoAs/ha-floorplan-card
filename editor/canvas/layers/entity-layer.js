import Konva from 'konva';
import { store } from '../../state/editor-store.js';

const ENTITY_COLORS = {
  light: '#fbbf24', sensor: '#60a5fa', camera: '#a78bfa',
  switch: '#34d399', other: '#9ca3af'
};

export class EntityLayer {
  constructor(parentLayer) {
    this.group = new Konva.Group();
    this._layer = parentLayer;
    parentLayer.add(this.group);
    this._lastHash = null;

    store.addEventListener('change', (e) => {
      if (e.detail.type === 'config' || e.detail.type === 'ui') this.render();
    });

    this.render();
  }

  render() {
    const { entities, rooms } = store.getState().config;
    const { selection } = store.getState().ui;

    // Dirty flag: only re-render if entities data or selection changed
    const currentHash = `${entities.map(e => `${e.entity_id}-${e.room}-${e.x}-${e.z}-${e.type}`).join('|')}|${selection?.type}-${selection?.id}`;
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

      const circle = new Konva.Circle({
        x: absX, y: absY,
        radius: isSelected ? 10 : 8,
        fill: ENTITY_COLORS[entity.type] || ENTITY_COLORS.other,
        stroke: isSelected ? '#3b82f6' : 'white',
        strokeWidth: isSelected ? 3 : 2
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
