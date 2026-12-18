import Konva from 'konva';
import { store } from '../../state/editor-store.js';

export class BackgroundImageLayer {
  constructor(stage) {
    this.stage = stage;
    this.layer = new Konva.Layer({ listening: false });
    this.group = new Konva.Group();
    this.layer.add(this.group);
    stage.add(this.layer);

    this._imageNode = null;
    this._nativeImage = null;
    this._loadedUrl = null;
    this._handles = [];
    this._lastHash = null;

    this._onStoreChange = (e) => {
      if (e.detail?.type === 'ui') {
        this._update();
      }
    };
    store.addEventListener('change', this._onStoreChange);
  }

  setImage(url) {
    if (!url) {
      this.clear();
      return;
    }

    const img = new Image();
    img.onload = () => {
      this._nativeImage = img;
      this._loadedUrl = url;

      const stageScale = this.stage.scaleX() || 1;
      const viewW = this.stage.width() / stageScale;
      const viewH = this.stage.height() / stageScale;
      const fitScale = Math.min((viewW * 0.8) / img.width, (viewH * 0.8) / img.height, 1);

      const stageX = this.stage.x() || 0;
      const stageY = this.stage.y() || 0;
      const centerX = -stageX / stageScale + viewW / 2 - (img.width * fitScale) / 2;
      const centerY = -stageY / stageScale + viewH / 2 - (img.height * fitScale) / 2;

      store.setBackgroundImage({
        url,
        x: Math.round(centerX),
        y: Math.round(centerY),
        scaleX: fitScale,
        scaleY: fitScale,
        rotation: 0,
        visible: true,
      });

      this._buildImageNode();
    };
    img.onerror = () => {
      console.warn('[BackgroundImageLayer] Failed to load image:', url);
    };
    img.src = url;
  }

  clear() {
    this.group.destroyChildren();
    this._imageNode = null;
    this._nativeImage = null;
    this._loadedUrl = null;
    this._handles = [];
    store.setBackgroundImage({ url: null });
    this.layer.batchDraw();
  }

  _buildImageNode() {
    this.group.destroyChildren();
    this._handles = [];

    if (!this._nativeImage) return;

    const bg = store.getState().ui.backgroundImage;
    this.layer.listening(!bg.locked);

    this._imageNode = new Konva.Image({
      image: this._nativeImage,
      x: bg.x,
      y: bg.y,
      scaleX: bg.scaleX,
      scaleY: bg.scaleY,
      rotation: bg.rotation,
      opacity: bg.opacity,
      listening: !bg.locked,
      draggable: !bg.locked,
    });

    if (!bg.locked) {
      this._imageNode.on('dragend', () => {
        store.setBackgroundImage({
          x: Math.round(this._imageNode.x()),
          y: Math.round(this._imageNode.y()),
        });
        this._buildImageNode();
      });
    }

    this.group.add(this._imageNode);
    this._buildHandles();
    this.layer.batchDraw();
  }

  _buildHandles() {
    if (!this._imageNode) return;
    const bg = store.getState().ui.backgroundImage;
    if (bg.locked) return;

    const w = this._nativeImage.width * bg.scaleX;
    const h = this._nativeImage.height * bg.scaleY;
    const rad = ((bg.rotation || 0) * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const invScale = 1 / Math.max(this.stage.scaleX(), 0.2);

    const localCorners = [
      { cx: 0, cy: 0 },
      { cx: w, cy: 0 },
      { cx: w, cy: h },
      { cx: 0, cy: h },
    ];
    const worldCorners = localCorners.map((c) => ({
      x: bg.x + c.cx * cos - c.cy * sin,
      y: bg.y + c.cx * sin + c.cy * cos,
    }));

    worldCorners.forEach((corner, idx) => {
      const handle = new Konva.Circle({
        x: corner.x,
        y: corner.y,
        radius: 6 * invScale,
        fill: '#4A90D9',
        stroke: '#fff',
        strokeWidth: 1.5 * invScale,
        draggable: true,
        listening: true,
      });

      handle.on('dragmove', () => {
        const latestBg = store.getState().ui.backgroundImage;
        const oppositeIdx = (idx + 2) % 4;
        const anchor = worldCorners[oppositeIdx];
        const dx = handle.x() - anchor.x;
        const dy = handle.y() - anchor.y;

        const newW = Math.abs(dx);
        const newH = Math.abs(dy);
        if (newW < 10 || newH < 10) return;

        const avgScale = (newW / this._nativeImage.width + newH / this._nativeImage.height) / 2;
        const newX = Math.min(handle.x(), anchor.x);
        const newY = Math.min(handle.y(), anchor.y);

        store.setBackgroundImage({
          x: Math.round(newX),
          y: Math.round(newY),
          scaleX: avgScale,
          scaleY: avgScale,
          rotation: latestBg.rotation,
        });
      });

      handle.on('dragend', () => {
        this._buildImageNode();
      });

      this.group.add(handle);
      this._handles.push(handle);
    });
  }

  _update() {
    const bg = store.getState().ui.backgroundImage;

    const hash = `${bg.url}_${bg.visible}_${bg.opacity}_${bg.x}_${bg.y}_${bg.scaleX}_${bg.scaleY}_${bg.rotation}_${bg.locked}`;
    if (hash === this._lastHash) return;
    this._lastHash = hash;

    if (!bg.url) {
      this._nativeImage = null;
      this._loadedUrl = null;
      this.group.destroyChildren();
      this._imageNode = null;
      this._handles = [];
      this.group.visible(false);
      this.layer.batchDraw();
      return;
    }

    // Reload native image automatically when switching floors to a different URL
    if (bg.url !== this._loadedUrl) {
      const img = new Image();
      img.onload = () => {
        this._nativeImage = img;
        this._loadedUrl = bg.url;
        this._buildImageNode();
      };
      img.src = bg.url;
      return;
    }

    if (!this._nativeImage) {
      this.group.visible(false);
      this.layer.batchDraw();
      return;
    }

    this.group.visible(bg.visible);
    if (!bg.visible) {
      this.layer.batchDraw();
      return;
    }

    if (!this._imageNode) {
      this._buildImageNode();
      return;
    }

    this._imageNode.setAttrs({
      x: bg.x,
      y: bg.y,
      scaleX: bg.scaleX,
      scaleY: bg.scaleY,
      rotation: bg.rotation,
      opacity: bg.opacity,
      listening: !bg.locked,
      draggable: !bg.locked,
    });

    const hasHandles = this._handles.length > 0;
    if (bg.locked && hasHandles) {
      this._handles.forEach((h) => h.destroy());
      this._handles = [];
      this.layer.listening(false);
    } else if (!bg.locked && !hasHandles) {
      this.layer.listening(true);
      this._buildImageNode();
      return;
    }

    this.layer.batchDraw();
  }

  destroy() {
    store.removeEventListener('change', this._onStoreChange);
    this.layer.destroy();
  }
}
