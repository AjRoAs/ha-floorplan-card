import Konva from 'konva';
import { store } from '../../state/editor-store.js';

/**
 * BackgroundImageLayer — Renders a reference image behind the floorplan content.
 *
 * Sits between GridLayer and ContentLayer. Non-interactive when locked.
 * When unlocked, the image can be dragged and resized via corner handles.
 */
export class BackgroundImageLayer {
  constructor(stage) {
    this.stage = stage;
    this.layer = new Konva.Layer({ listening: false });
    this.group = new Konva.Group();
    this.layer.add(this.group);
    stage.add(this.layer);

    this._imageNode = null;    // Konva.Image
    this._nativeImage = null;  // HTMLImageElement
    this._handles = [];        // Corner resize handles
    this._lastHash = null;

    store.addEventListener('change', (e) => {
      if (e.detail.type === 'ui') {
        this._update();
      }
    });
  }

  /**
   * Load an image from a URL (blob URL, data URL, or http).
   * Calculates initial scale to fit ~80% of the visible viewport.
   */
  setImage(url) {
    if (!url) {
      this.clear();
      return;
    }

    const img = new Image();
    img.onload = () => {
      this._nativeImage = img;

      // Calculate initial scale so image fits nicely in the viewport
      const stageScale = this.stage.scaleX() || 1;
      const viewW = this.stage.width() / stageScale;
      const viewH = this.stage.height() / stageScale;
      const fitScale = Math.min((viewW * 0.8) / img.width, (viewH * 0.8) / img.height, 1);

      // Center the image in the current viewport
      const stageX = this.stage.x() || 0;
      const stageY = this.stage.y() || 0;
      const centerX = (-stageX / stageScale) + viewW / 2 - (img.width * fitScale) / 2;
      const centerY = (-stageY / stageScale) + viewH / 2 - (img.height * fitScale) / 2;

      store.setBackgroundImage({
        url,
        x: Math.round(centerX),
        y: Math.round(centerY),
        scaleX: fitScale,
        scaleY: fitScale,
        rotation: 0,
        visible: true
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
    this._handles = [];
    store.setBackgroundImage({ url: null });
    this.layer.batchDraw();
  }

  _buildImageNode() {
    this.group.destroyChildren();
    this._handles = [];

    if (!this._nativeImage) return;

    const bg = store.getState().ui.backgroundImage;

    this._imageNode = new Konva.Image({
      image: this._nativeImage,
      x: bg.x,
      y: bg.y,
      scaleX: bg.scaleX,
      scaleY: bg.scaleY,
      rotation: bg.rotation,
      opacity: bg.opacity,
      listening: !bg.locked,
      draggable: !bg.locked
    });

    if (!bg.locked) {
      this._imageNode.on('dragend', () => {
        store.setBackgroundImage({
          x: Math.round(this._imageNode.x()),
          y: Math.round(this._imageNode.y())
        });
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
    const corners = [
      { cx: 0, cy: 0 },
      { cx: w, cy: 0 },
      { cx: w, cy: h },
      { cx: 0, cy: h }
    ];

    corners.forEach((corner, idx) => {
      const handle = new Konva.Circle({
        x: bg.x + corner.cx,
        y: bg.y + corner.cy,
        radius: 6,
        fill: '#4A90D9',
        stroke: '#fff',
        strokeWidth: 1.5,
        draggable: true,
        listening: true
      });

      handle.on('dragmove', () => {
        const oppositeIdx = (idx + 2) % 4;
        const anchor = corners[oppositeIdx];
        const anchorX = bg.x + anchor.cx;
        const anchorY = bg.y + anchor.cy;

        const dx = handle.x() - anchorX;
        const dy = handle.y() - anchorY;

        const newW = Math.abs(dx);
        const newH = Math.abs(dy);
        if (newW < 10 || newH < 10) return;

        const newScaleX = newW / this._nativeImage.width;
        const newScaleY = newH / this._nativeImage.height;

        // Maintain aspect ratio (use average of X and Y scales)
        const avgScale = (newScaleX + newScaleY) / 2;

        const newX = Math.min(handle.x(), anchorX);
        const newY = Math.min(handle.y(), anchorY);

        store.setBackgroundImage({
          x: Math.round(newX),
          y: Math.round(newY),
          scaleX: avgScale,
          scaleY: avgScale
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

    // No image loaded
    if (!bg.url || !this._nativeImage) {
      this.group.visible(false);
      this.layer.batchDraw();
      return;
    }

    this.group.visible(bg.visible);

    if (!bg.visible) {
      this.layer.batchDraw();
      return;
    }

    // If the image node doesn't exist yet, build it
    if (!this._imageNode) {
      this._buildImageNode();
      return;
    }

    // Update existing node properties
    this._imageNode.setAttrs({
      x: bg.x,
      y: bg.y,
      scaleX: bg.scaleX,
      scaleY: bg.scaleY,
      rotation: bg.rotation,
      opacity: bg.opacity,
      listening: !bg.locked,
      draggable: !bg.locked
    });

    // Rebuild handles if lock state changed
    const hasHandles = this._handles.length > 0;
    if (bg.locked && hasHandles) {
      this._handles.forEach(h => h.destroy());
      this._handles = [];
      this.layer.listening(false);
    } else if (!bg.locked && !hasHandles) {
      this.layer.listening(true);
      this._buildImageNode();
      return;
    }

    this.layer.batchDraw();
  }
}
