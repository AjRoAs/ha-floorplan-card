import Konva from 'konva';
import { store } from '../../state/editor-store.js';
import { WALL_THICKNESS_2D } from '../../constants.js';
import { COLORS } from '../../../src/constants.js';
import { resolveWindowConfig } from '../../../src/utils/configResolver.js';
import { getOpeningState } from '../../../src/utils/floorplanLogic.js';
import { getHass, onHassChange } from '../../ha/hass-context.js';
import { renderWindowKonva } from '../../utils/graphics-konva.js';

export class WindowLayer {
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
      if (type === 'config' && (!keys || keys.some((k) => ['windows', 'floors'].includes(k)))) {
        this.render();
      }
    };
    store.addEventListener('change', this._onStoreChange);
    this._offHass = onHassChange(() => this.render());

    this.render();
  }

  render() {
    const { windows } = store.getState().config;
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
    const states = (windows || []).map((w) => getOpeningState(w, hass?.states));
    const stateHash = hass ? JSON.stringify(states) : '';
    const currentHash = `${rev}|${selection?.type}-${selection?.index}|${multiHash}|${stateHash}`;
    if (this._lastHash === currentHash) return;
    this._lastHash = currentHash;

    this.group.destroyChildren();

    (windows || []).forEach((window_, index) => {
      const opening = states[index];
      const isSelected = selection?.type === 'window' && selection?.index === index;
      const isMulti = (multiSelection || []).some((s) => s.type === 'window' && s.index === index);
      const resolved = resolveWindowConfig(window_);
      const w = resolved.w;
      const h = WALL_THICKNESS_2D;
      const type = window_.window_type || 'standard';
      const stroke = isSelected
        ? '#3b82f6'
        : isMulti
          ? '#f59e0b'
          : opening.isLocked
            ? COLORS.OPENING_LOCKED
            : opening.isOpen
              ? COLORS.OPENING_OPEN
              : '#5f9ea0';
      const strokeWidth = isSelected ? 3 : isMulti ? 2.5 : (opening.isOpen || opening.isLocked ? 2 : 1);

      const winGroup = new Konva.Group({ x: window_.x, y: window_.z, rotation: window_.rot ?? 0 });
      this.group.add(winGroup);

      renderWindowKonva(winGroup, type, w, h, { stroke, strokeWidth });

      if (opening.hasEntities) {
        const dotColor = opening.isOpen
          ? COLORS.OPENING_OPEN
          : opening.isLocked
            ? COLORS.OPENING_LOCKED
            : COLORS.OPENING_CLOSED;
        winGroup.add(new Konva.Circle({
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
