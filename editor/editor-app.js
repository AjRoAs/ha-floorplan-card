import { LitElement, html, css } from 'lit';
import { store } from './state/editor-store.js';
import { shortcuts } from './utils/shortcuts.js';
import { autoSave } from './utils/auto-save.js';
import { detectLanguage } from '../src/i18n/index.js';
import './components/editor-toolbar.js';
import './components/editor-canvas.js';
import './components/editor-sidebar.js';
import './components/editor-statusbar.js';
import './components/yaml-panel.js';
import './components/preview-panel.js';

export class EditorApp extends LitElement {
  static styles = css`
    :host {
      display: block;
      width: 100%;
      height: 100%;
      background: #1c1c1c;
      color: white;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      overflow: hidden;
    }
    .container {
      display: grid;
      grid-template-areas:
        "toolbar toolbar toolbar"
        "canvas  resize  sidebar"
        "status  status  status";
      grid-template-columns: 1fr 4px var(--sidebar-w, 350px);
      grid-template-rows: auto 1fr 28px;
      width: 100%;
      height: 100%;
    }
    .container.panel-active {
      grid-template-areas:
        "toolbar toolbar"
        "panel   panel"
        "status  status";
      grid-template-columns: 1fr;
    }
    .container.panel-active .canvas,
    .container.panel-active .resize-handle,
    .container.panel-active .sidebar {
      display: none;
    }
    .toolbar { grid-area: toolbar; }
    .canvas { grid-area: canvas; overflow: hidden; }
    .panel-area {
      grid-area: panel;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      background: #1a1a1a;
    }
    .resize-handle {
      grid-area: resize;
      background: #2a2a2a;
      cursor: col-resize;
      transition: background 0.15s;
      position: relative;
    }
    .resize-handle::after {
      content: '';
      position: absolute;
      top: 0; bottom: 0;
      left: -3px; right: -3px;
    }
    .resize-handle:hover,
    .resize-handle.active { background: #3b82f6; }
    .sidebar { grid-area: sidebar; overflow: hidden; min-height: 0; }
    .status { grid-area: status; }
  `;

  static properties = {
    _sidebarWidth: { state: true },
    _sidebarTab: { state: true },
  };

  constructor() {
    super();
    this._sidebarWidth = 350;
    this._sidebarTab = 'properties';
    this._onResizeMove = this._onResizeMove.bind(this);
    this._onResizeEnd = this._onResizeEnd.bind(this);
    this._onStoreChange = (e) => {
      if (e.detail?.type === 'ui') {
        const tab = store.getState().ui.sidebarTab || 'properties';
        if (tab !== this._sidebarTab) this._sidebarTab = tab;
      }
    };
  }

  connectedCallback() {
    super.connectedCallback();
    detectLanguage();
    shortcuts.init();
    autoSave.init();

    store.addEventListener('change', this._onStoreChange);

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
        this._sidebarWidth = savedState.ui.sidebarWidth;
      }

      if (savedState.ui.backgroundImage?.hasImage) {
        this._restoreBackgroundImage();
      }
    }
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    store.removeEventListener('change', this._onStoreChange);
    shortcuts.destroy();
    autoSave.destroy();
    document.removeEventListener('mousemove', this._onResizeMove);
    document.removeEventListener('mouseup', this._onResizeEnd);
  }

  render() {
    const isPanel = this._sidebarTab === 'yaml' || this._sidebarTab === 'preview';
    return html`
      <div class="container ${isPanel ? 'panel-active' : ''}"
           style="--sidebar-w: ${this._sidebarWidth}px"
           @load-background-image="${this._onLoadBgImage}"
           @clear-background-image="${this._onClearBgImage}">
        <editor-toolbar class="toolbar"></editor-toolbar>
        ${isPanel ? html`
          <div class="panel-area">
            ${this._sidebarTab === 'yaml'
              ? html`<yaml-panel></yaml-panel>`
              : html`<preview-panel></preview-panel>`}
          </div>
        ` : ''}
        <editor-canvas class="canvas"></editor-canvas>
        <div class="resize-handle" @mousedown="${this._onResizeStart}"></div>
        <editor-sidebar class="sidebar"></editor-sidebar>
        <editor-statusbar class="status"></editor-statusbar>
      </div>
    `;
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

  _onResizeStart(e) {
    e.preventDefault();
    this._resizeStartX = e.clientX;
    this._resizeStartW = this._sidebarWidth;
    document.addEventListener('mousemove', this._onResizeMove);
    document.addEventListener('mouseup', this._onResizeEnd);
    this.shadowRoot.querySelector('.resize-handle')?.classList.add('active');
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
  }

  _onResizeMove(e) {
    const dx = this._resizeStartX - e.clientX;
    this._sidebarWidth = Math.max(200, Math.min(800, this._resizeStartW + dx));
  }

  _onResizeEnd() {
    document.removeEventListener('mousemove', this._onResizeMove);
    document.removeEventListener('mouseup', this._onResizeEnd);
    this.shadowRoot.querySelector('.resize-handle')?.classList.remove('active');
    document.body.style.cursor = '';
    document.body.style.userSelect = '';
  }
}

if (!customElements.get('editor-app')) {
  customElements.define('editor-app', EditorApp);
}
