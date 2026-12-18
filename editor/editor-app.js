import { LitElement, html, css } from 'lit';
import { store } from './state/editor-store.js';
import { shortcuts } from './utils/shortcuts.js';
import { autoSave } from './utils/auto-save.js';
import { detectLanguage } from '../src/i18n/index.js';
import './components/editor-toolbar.js';
import './components/editor-tool-rail.js';
import './components/editor-left-panel.js';
import './components/editor-canvas.js';
import './components/editor-sidebar.js';
import './components/editor-statusbar.js';
import './components/yaml-panel.js';
import './components/preview-panel.js';

/**
 * 3-Column Pro Studio Shell for the Visual Floorplan Editor:
 * - Top 48px Studio Header (brand, project title, floor switcher, mode switch, templates, file)
 * - Left 52px Vertical Tool Rail (always-on tools) + Collapsible/Resizable Left Drawer (Catalog & Layers)
 * - Center Workspace (Canvas, or Live 50/50 Split Canvas + Card Preview, or full YAML/Preview)
 * - Right Collapsible/Resizable Inspector Drawer (100% dedicated to Properties)
 * - Bottom 28px Interactive Status Bar
 */
export class EditorApp extends LitElement {
  static styles = css`
    :host {
      display: block;
      width: 100%;
      height: 100%;
      background: #12151c;
      color: #e2e8f0;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      overflow: hidden;
    }

    .shell {
      display: flex;
      flex-direction: column;
      width: 100%;
      height: 100%;
      overflow: hidden;
    }

    .toolbar { flex: 0 0 auto; container: fp-toolbar / inline-size; }

    .workspace {
      flex: 1;
      display: flex;
      min-height: 0;
      overflow: hidden;
      position: relative;
    }

    .rail { flex: 0 0 52px; }

    .left-drawer {
      flex: 0 0 var(--left-w, 276px);
      min-width: 220px;
      max-width: 440px;
      overflow: hidden;
      min-height: 0;
    }

    .center-stage {
      flex: 1;
      display: flex;
      min-width: 0;
      min-height: 0;
      overflow: hidden;
      position: relative;
    }

    .canvas-pane {
      flex: 1;
      min-width: 0;
      min-height: 0;
      overflow: hidden;
      position: relative;
    }

    .split-divider {
      flex: 0 0 4px;
      background: #232938;
      border-left: 1px solid #2b3242;
      border-right: 1px solid #2b3242;
    }

    .split-preview-pane {
      flex: 1;
      min-width: 280px;
      min-height: 0;
      overflow: hidden;
      background: #141821;
    }

    .right-drawer {
      flex: 0 0 var(--right-w, 304px);
      min-width: 240px;
      max-width: 520px;
      overflow: hidden;
      min-height: 0;
    }

    .resize-handle {
      flex: 0 0 4px;
      background: #1d222e;
      cursor: col-resize;
      transition: background 0.14s;
      position: relative;
      z-index: 20;
    }
    .resize-handle::after {
      content: '';
      position: absolute;
      top: 0; bottom: 0;
      left: -3px; right: -3px;
    }
    .resize-handle:hover,
    .resize-handle.active { background: #3b82f6; }

    .full-panel {
      flex: 1;
      min-height: 0;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      background: #14171f;
    }

    .hidden { display: none !important; }

    .status {
      flex: 0 0 28px;
      height: 28px;
    }
  `;

  static properties = {
    // Embedded in the Lovelace card editor: HA owns persistence and language
    embedded: { type: Boolean, reflect: true },
    _leftWidth: { state: true },
    _rightWidth: { state: true },
    _leftOpen: { state: true },
    _rightOpen: { state: true },
    _sidebarTab: { state: true },
  };

  constructor() {
    super();
    this._leftWidth = 276;
    this._rightWidth = 304;
    this._leftOpen = true;
    this._rightOpen = true;
    this._sidebarTab = 'properties';
    this._resizingSide = null;

    this._onResizeMove = this._onResizeMove.bind(this);
    this._onResizeEnd = this._onResizeEnd.bind(this);
    this._onFitContent = () => this.shadowRoot?.querySelector('editor-canvas')?.fitContent();
    this._onFocusItem = (e) => {
      if (e.detail) this.shadowRoot?.querySelector('editor-canvas')?.focusItem(e.detail);
    };
    this._onStoreChange = (e) => {
      if (e.detail?.type === 'ui') {
        const tab = store.getState().ui.sidebarTab || 'properties';
        if (tab !== this._sidebarTab) this._sidebarTab = tab;
      }
    };
  }

  connectedCallback() {
    super.connectedCallback();
    shortcuts.init();
    store.addEventListener('change', this._onStoreChange);
    document.addEventListener('editor-fit-content', this._onFitContent);
    document.addEventListener('editor-focus-item', this._onFocusItem);
    if (this.embedded) {
      // Lovelace dialog column is narrow: start with the catalog drawer closed (toggle in toolbar)
      this._leftOpen = false;
      this._rightWidth = 260;
      return;
    }

    detectLanguage();
    autoSave.init();
    const savedState = autoSave.load();
    if (savedState) {
      store.setConfig(savedState.config);
      const uiUpdates = {
        currentFloorIndex: savedState.ui.currentFloorIndex ?? 0,
        grid: savedState.ui.grid,
        angleSnap: savedState.ui.angleSnap ?? 15,
        zoom: savedState.ui.zoom,
        pan: savedState.ui.pan,
      };
      if (savedState.ui.backgroundImage) {
        uiUpdates.backgroundImage = {
          ...store.getState().ui.backgroundImage,
          ...savedState.ui.backgroundImage,
          url: null,
        };
      }
      store.setUI(uiUpdates);
      if (savedState.ui.sidebarWidth) {
        this._rightWidth = savedState.ui.sidebarWidth;
      }

      if (savedState.ui.backgroundImage?.hasImage) {
        this._restoreBackgroundImage();
      }
    }
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    store.removeEventListener('change', this._onStoreChange);
    document.removeEventListener('editor-fit-content', this._onFitContent);
    document.removeEventListener('editor-focus-item', this._onFocusItem);
    shortcuts.destroy();
    autoSave.destroy();
    document.removeEventListener('mousemove', this._onResizeMove);
    document.removeEventListener('mouseup', this._onResizeEnd);
  }

  render() {
    const isFullPanel = this._sidebarTab === 'yaml' || this._sidebarTab === 'preview';
    const isSplit = this._sidebarTab === 'split';

    return html`
      <div class="shell"
           style="--left-w: ${this._leftWidth}px; --right-w: ${this._rightWidth}px"
           @load-background-image="${this._onLoadBgImage}"
           @clear-background-image="${this._onClearBgImage}"
           @editor-toggle-panel="${this._onTogglePanel}">

        <editor-toolbar class="toolbar"
                        .leftOpen="${this._leftOpen}"
                        .rightOpen="${this._rightOpen}">
        </editor-toolbar>

        <div class="workspace">
          ${isFullPanel ? html`
            <div class="full-panel">
              ${this._sidebarTab === 'yaml'
                ? html`<yaml-panel></yaml-panel>`
                : html`<preview-panel></preview-panel>`}
            </div>
          ` : ''}

          <editor-tool-rail class="rail ${isFullPanel ? 'hidden' : ''}"></editor-tool-rail>

          <editor-left-panel class="left-drawer ${isFullPanel || !this._leftOpen ? 'hidden' : ''}"></editor-left-panel>
          <div class="resize-handle ${isFullPanel || !this._leftOpen ? 'hidden' : ''}"
               data-side="left"
               @mousedown="${(e) => this._onResizeStart(e, 'left')}"></div>

          <div class="center-stage ${isFullPanel ? 'hidden' : ''}">
            <div class="canvas-pane">
              <editor-canvas></editor-canvas>
            </div>
            ${isSplit ? html`
              <div class="split-divider"></div>
              <div class="split-preview-pane">
                <preview-panel></preview-panel>
              </div>
            ` : ''}
          </div>

          <div class="resize-handle ${isFullPanel || !this._rightOpen ? 'hidden' : ''}"
               data-side="right"
               @mousedown="${(e) => this._onResizeStart(e, 'right')}"></div>
          <editor-sidebar class="right-drawer ${isFullPanel || !this._rightOpen ? 'hidden' : ''}"></editor-sidebar>
        </div>

        <editor-statusbar class="status"></editor-statusbar>
      </div>
    `;
  }

  _onTogglePanel(e) {
    if (e.detail?.side === 'left') this._leftOpen = !this._leftOpen;
    if (e.detail?.side === 'right') this._rightOpen = !this._rightOpen;
  }

  async _restoreBackgroundImage() {
    await this.updateComplete;
    const floorIdx = store.getState().ui.currentFloorIndex ?? 0;
    const blob = await autoSave.loadImageFromIDB(floorIdx);
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const canvas = this.shadowRoot.querySelector('editor-canvas');
    const bgLayer = canvas?.backgroundImageLayer;
    if (bgLayer) {
      const img = new Image();
      img.onload = () => {
        bgLayer._nativeImage = img;
        bgLayer._loadedUrl = url;
        store.setBackgroundImage({ url });
        bgLayer._buildImageNode();
      };
      img.src = url;
    }
  }

  async _onLoadBgImage(e) {
    const canvas = this.shadowRoot.querySelector('editor-canvas');
    const bgLayer = canvas?.backgroundImageLayer;
    if (!bgLayer) return;

    bgLayer.setImage(e.detail.url);

    try {
      const response = await fetch(e.detail.url);
      const blob = await response.blob();
      const floorIdx = store.getState().ui.currentFloorIndex ?? 0;
      await autoSave.saveImageToIDB(blob, floorIdx);
    } catch (err) {
      console.warn('Failed to persist background image:', err);
    }
  }

  _onClearBgImage() {
    const canvas = this.shadowRoot.querySelector('editor-canvas');
    canvas?.backgroundImageLayer?.clear();
    autoSave._deleteAllImagesFromIDB();
  }

  _onResizeStart(e, side) {
    e.preventDefault();
    this._resizingSide = side;
    this._resizeStartX = e.clientX;
    this._resizeStartW = side === 'left' ? this._leftWidth : this._rightWidth;
    document.addEventListener('mousemove', this._onResizeMove);
    document.addEventListener('mouseup', this._onResizeEnd);
    e.currentTarget?.classList.add('active');
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
  }

  _onResizeMove(e) {
    if (!this._resizingSide) return;
    if (this._resizingSide === 'left') {
      const dx = e.clientX - this._resizeStartX;
      this._leftWidth = Math.max(220, Math.min(440, this._resizeStartW + dx));
    } else {
      const dx = this._resizeStartX - e.clientX;
      this._rightWidth = Math.max(240, Math.min(520, this._resizeStartW + dx));
    }
  }

  _onResizeEnd() {
    this._resizingSide = null;
    document.removeEventListener('mousemove', this._onResizeMove);
    document.removeEventListener('mouseup', this._onResizeEnd);
    this.shadowRoot?.querySelectorAll('.resize-handle').forEach((el) => el.classList.remove('active'));
    document.body.style.cursor = '';
    document.body.style.userSelect = '';
  }
}

if (!customElements.get('editor-app')) {
  customElements.define('editor-app', EditorApp);
}
