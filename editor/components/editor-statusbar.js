import { LitElement, html, css } from 'lit';
import { store } from '../state/editor-store.js';

export class EditorStatusbar extends LitElement {
  static styles = css`
    :host { 
      display: flex; 
      align-items: center;
      padding: 0 16px;
      background: #1e1e1e; 
      border-top: 1px solid #333;
      font-size: 12px;
      color: #888;
      gap: 16px;
    }
    .info { display: flex; gap: 8px; }
    .label { color: #666; }
    .value { color: #aaa; }
  `;
  
  static properties = {
    zoom: { state: true },
    gridSize: { state: true }
  };
  
  constructor() {
    super();
    const state = store.getState().ui;
    this.zoom = state.zoom;
    this.gridSize = state.grid.size;
    store.addEventListener('change', () => {
      const s = store.getState().ui;
      this.zoom = s.zoom;
      this.gridSize = s.grid.size;
    });
  }
  
  render() {
    return html`
      <div class="info">
        <span class="label">Zoom:</span>
        <span class="value">${Math.round(this.zoom * 100)}%</span>
      </div>
      <div class="info">
        <span class="label">Grid:</span>
        <span class="value">${this.gridSize}cm</span>
      </div>
      <div class="spacer" style="flex:1"></div>
      <span>Ready</span>
    `;
  }
}
customElements.define('editor-statusbar', EditorStatusbar);
