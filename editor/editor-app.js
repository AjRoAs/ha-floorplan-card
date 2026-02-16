import { LitElement, html, css } from 'lit';
import { store } from './state/editor-store.js';
import { shortcuts } from './utils/shortcuts.js';
import { autoSave } from './utils/auto-save.js';
import { yamlToConfig } from './utils/yaml-parser.js';
import './components/editor-toolbar.js';
import './components/editor-canvas.js';
import './components/editor-sidebar.js';
import './components/editor-statusbar.js';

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
    .toolbar { grid-area: toolbar; }
    .canvas { grid-area: canvas; overflow: hidden; }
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
    _sidebarWidth: { state: true }
  };
  
  constructor() {
    super();
    this._sidebarWidth = 350;
    this._onResizeMove = this._onResizeMove.bind(this);
    this._onResizeEnd = this._onResizeEnd.bind(this);
  }

  connectedCallback() {
    super.connectedCallback();
    shortcuts.init();
    autoSave.init();
    
    // Check for saved state and restore
    const savedState = autoSave.load();
    if (savedState) {
      store.setConfig(savedState.config);
      store.setUI({
        grid: savedState.ui.grid,
        angleSnap: savedState.ui.angleSnap ?? 15,
        zoom: savedState.ui.zoom,
        pan: savedState.ui.pan
      });
      if (savedState.ui.sidebarWidth) {
        this._sidebarWidth = savedState.ui.sidebarWidth;
      }
      console.log('Restored from auto-save');
    }
  }
  
  disconnectedCallback() {
    super.disconnectedCallback();
    shortcuts.destroy();
    autoSave.destroy();
  }
  
  render() {
    return html`
      <div class="container" style="--sidebar-w: ${this._sidebarWidth}px">
        <editor-toolbar class="toolbar"></editor-toolbar>
        <editor-canvas class="canvas"></editor-canvas>
        <div class="resize-handle" @mousedown="${this._onResizeStart}"></div>
        <editor-sidebar class="sidebar"></editor-sidebar>
        <editor-statusbar class="status"></editor-statusbar>
      </div>
    `;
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
customElements.define('editor-app', EditorApp);
