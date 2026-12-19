import Konva from 'konva';
import { store } from '../../state/editor-store.js';
import { WALL_THICKNESS_2D, DOOR_WIDTH } from '../../constants.js';
import { COLORS } from '../../../src/constants.js';
import { getOpeningState } from '../../../src/utils/floorplanLogic.js';
import { getHass, onHassChange } from '../../ha/hass-context.js';
import { renderDoorKonva } from '../../utils/graphics-konva.js';

export class DoorLayer {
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
      if (type === 'config' && (!keys || keys.some((k) => ['doors', 'floors'].includes(k)))) {
        this.render();
      }
    };
    store.addEventListener('change', this._onStoreChange);
    this._offHass = onHassChange(() => this.render());

    this.render();
  }

  render() {
    const { doors } = store.getState().config;
    const { selection, multiSelection, layerVisibility } = store.getState().ui;

    const isVisible = layerVisibility?.openings !== false;
    this.group.visible(isVisible);
    if (!isVisible) {
      this._lastHash = null;
      this._layer.batchDraw();
      return;
    }

    const rev = store.configRevision;
    const multiHash = multiSelection?.length ? JSON.stringify(multiSelection) : '';
    const hass = getHass();
    const states = (doors || []).map((d) => getOpeningState(d, hass?.states));
    const stateHash = hass ? JSON.stringify(states) : '';
    const currentHash = `${rev}|${selection?.type}-${selection?.index}|${multiHash}|${stateHash}`;
    if (this._lastHash === currentHash) return;
    this._lastHash = currentHash;

    this.group.destroyChildren();

    (doors || []).forEach((door, index) => {
      const opening = states[index];
      const isSelected = selection?.type === 'door' && selection?.index === index;
      const isMulti = (multiSelection || []).some((s) => s.type === 'door' && s.index === index);
      const w = door.w || DOOR_WIDTH;
      const h = WALL_THICKNESS_2D;
      const rot = door.rot ?? 0;
      const rad = (rot * Math.PI) / 180;
      const offset = typeof door.offset === 'number' ? door.offset : 0;
      const type = door.door_type || 'single';
      const stroke = isSelected
        ? '#3b82f6'
        : isMulti
          ? '#f59e0b'
          : opening.isLocked
            ? COLORS.OPENING_LOCKED
            : opening.isOpen
              ? COLORS.OPENING_OPEN
              : '#654321';
      const strokeWidth = isSelected ? 3 : isMulti ? 2.5 : (opening.isOpen || opening.isLocked ? 2 : 1);

      const doorGroup = new Konva.Group({
        x: door.x + Math.cos(rad) * offset,
        y: door.z + Math.sin(rad) * offset,
        rotation: rot,
      });
      this.group.add(doorGroup);

      const opts = { swing: door.swing, stroke, strokeWidth };
      if (hass && opening.hasEntities) opts.isOpen = opening.isOpen;
      renderDoorKonva(doorGroup, type, w, h, opts);

      if (opening.hasEntities) {
        const dotColor = opening.isOpen
          ? COLORS.OPENING_OPEN
          : opening.isLocked
            ? COLORS.OPENING_LOCKED
            : COLORS.OPENING_CLOSED;
        doorGroup.add(new Konva.Circle({
          x: 0,
          y: 0,
          radius: 4.5,
          fill: dotColor,
          stroke: '#0f172a',
          strokeWidth: 1.4,
          listening: false,
        }));
      }
    });

    this._layer.batchDraw();
  }

  destroy() {
    store.removeEventListener('change', this._onStoreChange);
    this._offHass?.();
    this.group.destroy();
  }
}
