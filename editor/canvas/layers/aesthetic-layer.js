import Konva from 'konva';
import { store } from '../../state/editor-store.js';
import { AESTHETIC_TYPES } from '../../../src/constants.js';
import { t } from '../../../src/i18n/index.js';

const TYPE_MAP = new Map(AESTHETIC_TYPES.map(t => [t.id, t]));

export class AestheticLayer {
  constructor(parentLayer) {
    this.group = new Konva.Group();
    this._layer = parentLayer;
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
    parentLayer.add(this._transformer);
    this._transformer.on('transformend', () => this._commitTransform());

    store.addEventListener('change', (e) => {
      const { type, keys } = e.detail;
      if (type === 'ui') { this.render(); return; }
      if (type === 'config' && (!keys || keys.some(k => ['aesthetics', 'rooms', 'floors'].includes(k)))) this.render();
    });

    this.render();
  }

  render() {
    const { aesthetics = [], rooms } = store.getState().config;
    const { selection, multiSelection, layerVisibility } = store.getState().ui;

    const isVisible = layerVisibility?.aesthetics !== false;
    this.group.visible(isVisible);
    if (!isVisible) {
      this._lastHash = null;
      this._transformer.nodes([]);
      this._layer.batchDraw();
      return;
    }

    const rev = store.configRevision;
    const selHash = selection?.type === 'aesthetic' ? selection.id : '';
    const multiHash = (multiSelection || []).filter(s => s.type === 'aesthetic').map(s => s.id).join(',');
    const hash = `${rev}|${selHash}|${multiHash}`;
    if (this._lastHash === hash) return;
    this._lastHash = hash;

    this.group.destroyChildren();
    this._selectedNode = null;

    const roomMap = new Map(rooms.map(r => {
      const xs = r.points.map(p => p[0]);
      const zs = r.points.map(p => p[1]);
      return [r.id, { ...r, _minX: Math.min(...xs), _minZ: Math.min(...zs) }];
    }));

    aesthetics.forEach(aesthetic => {
      const room = roomMap.get(aesthetic.room);
      if (!room) return;

      const absX = room._minX + (aesthetic.x || 0);
      const absZ = room._minZ + (aesthetic.z || 0);
      const w = aesthetic.w || 100;
      const d = aesthetic.d || 100;
      const rot = aesthetic.rot || 0;
      const typeInfo = TYPE_MAP.get(aesthetic.type) || TYPE_MAP.get('custom');
      const color = aesthetic.color || typeInfo?.color || '#607d8b';
      const isSelected = selection?.type === 'aesthetic' && selection?.id === aesthetic.id;
      const isMulti = !isSelected && (multiSelection || []).some(s => s.type === 'aesthetic' && s.id === aesthetic.id);

      const itemGroup = new Konva.Group({
        x: absX + w / 2,
        y: absZ + d / 2,
        rotation: rot,
      });
      itemGroup._aestheticId = aesthetic.id;

      // Base shape
      const isRound = aesthetic.type === 'table_round' || aesthetic.type === 'plant';
      const stroke = isSelected ? '#03a9f4' : isMulti ? '#f59e0b' : color;
      const strokeWidth = isSelected ? 3 : isMulti ? 2.5 : 1.5;
      if (isRound) {
        const r = Math.min(w, d) / 2;
        itemGroup.add(new Konva.Circle({
          radius: r,
          fill: color + 'aa',
          stroke,
          strokeWidth,
        }));
      } else {
        itemGroup.add(new Konva.Rect({
          x: -w / 2, y: -d / 2,
          width: w, height: d,
          fill: color + 'aa',
          stroke,
          strokeWidth,
          cornerRadius: aesthetic.type === 'rug' ? 6 : 3,
        }));
      }

      this._addTypeDetail(itemGroup, aesthetic.type, w, d, color);

      const labelText = aesthetic.name || t(`aesthetic.type.${aesthetic.type}`);
      if (labelText) {
        const fontSize = Math.max(8, Math.min(12, w / 10, d / 5));
        itemGroup.add(new Konva.Text({
          x: -w / 2, y: -d / 2,
          width: w, height: d,
          text: labelText,
          fontSize,
          fill: '#ffffff',
          align: 'center',
          verticalAlign: 'middle',
          listening: false,
        }));
      }

      this.group.add(itemGroup);

      if (isSelected) this._selectedNode = itemGroup;
    });

    if (this._selectedNode) {
      this._transformer.nodes([this._selectedNode]);
    } else {
      this._transformer.nodes([]);
    }

    this._layer.batchDraw();
  }

  _commitTransform() {
    const node = this._transformer.nodes()[0];
    if (!node) return;

    const config = store.getState().config;
    const aesthetic = (config.aesthetics || []).find(a => a.id === node._aestheticId);
    if (!aesthetic) return;

    const room = config.rooms.find(r => r.id === aesthetic.room);
    if (!room) return;

    const xs = room.points.map(p => p[0]);
    const zs = room.points.map(p => p[1]);
    const roomMinX = Math.min(...xs);
    const roomMinZ = Math.min(...zs);

    // Bake scale into w/d
    const newW = Math.max(10, Math.round((aesthetic.w || 100) * Math.abs(node.scaleX())));
    const newD = Math.max(10, Math.round((aesthetic.d || 100) * Math.abs(node.scaleY())));
    const newRot = Math.round(((node.rotation() % 360) + 360) % 360);

    // node.x/y is the center in layer coords
    const newX = Math.round(node.x() - roomMinX - newW / 2);
    const newZ = Math.round(node.y() - roomMinZ - newD / 2);

    // Reset scale so next render starts clean
    node.scaleX(1);
    node.scaleY(1);

    store.pushHistory();
    store.setConfig({
      aesthetics: (config.aesthetics || []).map(a =>
        a.id === aesthetic.id ? { ...a, w: newW, d: newD, rot: newRot, x: Math.max(0, newX), z: Math.max(0, newZ) } : a
      )
    });
  }

  _addTypeDetail(group, type, w, d) {
    const dark = 'rgba(0,0,0,0.3)';
    const light = 'rgba(255,255,255,0.25)';

    switch (type) {
      case 'sofa':
        group.add(new Konva.Rect({ x: -w/2, y: -d/2, width: w, height: d*0.28, fill: dark, listening: false }));
        group.add(new Konva.Rect({ x: -w/2, y: -d/2+d*0.28, width: w*0.13, height: d*0.72, fill: dark, listening: false }));
        group.add(new Konva.Rect({ x: w/2-w*0.13, y: -d/2+d*0.28, width: w*0.13, height: d*0.72, fill: dark, listening: false }));
        break;

      case 'bed':
        group.add(new Konva.Rect({ x: -w/2, y: -d/2, width: w, height: d*0.1, fill: dark, listening: false }));
        group.add(new Konva.Ellipse({ x: -w*0.25, y: -d/2+d*0.25, radiusX: w*0.2, radiusY: d*0.12, fill: light, listening: false }));
        group.add(new Konva.Ellipse({ x: w*0.25, y: -d/2+d*0.25, radiusX: w*0.2, radiusY: d*0.12, fill: light, listening: false }));
        break;

      case 'table_round':
        group.add(new Konva.Circle({ radius: Math.min(w,d)/2 - 6, stroke: dark, strokeWidth: 1, fill: 'none', listening: false }));
        break;

      case 'wardrobe':
        group.add(new Konva.Line({ points: [0, -d/2, 0, d/2], stroke: dark, strokeWidth: 1.5, listening: false }));
        group.add(new Konva.Line({ points: [-w/4+4, -d/2+d*0.35, -w/4+4, d/2-d*0.35], stroke: dark, strokeWidth: 2, listening: false }));
        group.add(new Konva.Line({ points: [w/4-4, -d/2+d*0.35, w/4-4, d/2-d*0.35], stroke: dark, strokeWidth: 2, listening: false }));
        break;

      case 'stairs': {
        const steps = Math.max(3, Math.round(d / 30));
        const stepH = d / steps;
        for (let i = 1; i < steps; i++) {
          group.add(new Konva.Line({ points: [-w/2, -d/2+i*stepH, w/2, -d/2+i*stepH], stroke: dark, strokeWidth: 1, listening: false }));
        }
        group.add(new Konva.Line({ points: [-w/2, -d/2, -w/2, d/2], stroke: dark, strokeWidth: 1.5, listening: false }));
        break;
      }

      case 'bathtub':
        group.add(new Konva.Ellipse({ x: 0, y: d*0.08, radiusX: w/2-6, radiusY: d/2-10, fill: light, stroke: dark, strokeWidth: 1, listening: false }));
        group.add(new Konva.Rect({ x: -w*0.18, y: -d/2+2, width: w*0.36, height: d*0.11, fill: dark, cornerRadius: 2, listening: false }));
        break;

      case 'toilet':
        group.add(new Konva.Rect({ x: -w/2+3, y: -d/2+2, width: w-6, height: d*0.28, fill: dark, cornerRadius: 2, listening: false }));
        group.add(new Konva.Ellipse({ x: 0, y: d*0.1, radiusX: w/2-4, radiusY: d*0.35, fill: light, stroke: dark, strokeWidth: 1, listening: false }));
        break;

      case 'sink':
        group.add(new Konva.Ellipse({ x: 0, y: 0, radiusX: w/2-5, radiusY: d/2-4, fill: light, stroke: dark, strokeWidth: 1, listening: false }));
        group.add(new Konva.Circle({ radius: 3, fill: dark, listening: false }));
        break;

      case 'plant':
        group.add(new Konva.Rect({ x: -w*0.3, y: d*0.15, width: w*0.6, height: d*0.35, fill: 'rgba(139,115,85,0.5)', cornerRadius: 2, listening: false }));
        group.add(new Konva.Circle({ radius: Math.min(w,d)*0.35, fill: 'rgba(58,125,68,0.5)', listening: false }));
        break;

      case 'rug':
        group.add(new Konva.Rect({ x: -w/2+6, y: -d/2+6, width: w-12, height: d-12, fill: 'none', stroke: 'rgba(255,255,255,0.35)', strokeWidth: 1.5, dash: [5,3], cornerRadius: 3, listening: false }));
        break;

      case 'chair': {
        const backH = d * 0.2;
        group.add(new Konva.Rect({ x: -w/2, y: -d/2, width: w, height: backH, fill: dark, cornerRadius: 2, listening: false }));
        break;
      }

      default:
        group.add(new Konva.Line({ points: [-w/2, -d/2, w/2, d/2], stroke: dark, strokeWidth: 1, listening: false }));
    }
  }
}
