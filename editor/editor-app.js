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
    }
    .container {
      display: grid;
      grid-template-areas:
        "toolbar toolbar"
        "canvas sidebar"
        "status status";
      grid-template-columns: 1fr 350px;
      grid-template-rows: 48px 1fr 28px;
      width: 100%;
      height: 100%;
    }
    .toolbar { grid-area: toolbar; }
    .canvas { grid-area: canvas; overflow: hidden; }
    .sidebar { grid-area: sidebar; }
    .status { grid-area: status; }
  `;
  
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
      <div class="container">
        <editor-toolbar class="toolbar"></editor-toolbar>
        <editor-canvas class="canvas"></editor-canvas>
        <editor-sidebar class="sidebar"></editor-sidebar>
        <editor-statusbar class="status"></editor-statusbar>
      </div>
    `;
  }
}
customElements.define('editor-app', EditorApp);
