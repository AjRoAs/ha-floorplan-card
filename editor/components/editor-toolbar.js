import { LitElement, html, css } from 'lit';
import { store } from '../state/editor-store.js';

export class EditorToolbar extends LitElement {
  static styles = css`
    :host {
      display: flex;
      align-items: center;
      padding: 0 16px;
      background: #252525;
      border-bottom: 1px solid #333;
      gap: 8px;
    }
    button {
      background: none;
      border: none;
      color: #aaa;
      padding: 8px 16px;
      cursor: pointer;
      border-radius: 4px;
      font-size: 14px;
      transition: all 0.2s;
    }
    button:hover { background: rgba(255,255,255,0.1); }
    button.active { 
      background: #03a9f4; 
      color: white; 
    }
    button:disabled {
      opacity: 0.4;
      cursor: not-allowed;
    }
    button:disabled:hover {
      background: none;
    }
    .spacer { flex: 1; }
    .title {
      font-weight: 500;
      color: white;
      margin-right: 16px;
    }
    .divider {
      width: 1px;
      height: 24px;
      background: #444;
      margin: 0 4px;
    }
    .history-btn {
      font-size: 12px;
      padding: 8px 12px;
    }
    .count {
      font-size: 11px;
      color: #888;
      margin-left: 2px;
    }
    .toggle-btn {
      font-size: 12px;
      padding: 6px 10px;
    }
    .toggle-btn.active { background: #0d9488; }
    select {
      background: #333;
      border: 1px solid #444;
      color: #aaa;
      padding: 6px 8px;
      border-radius: 4px;
      font-size: 12px;
      cursor: pointer;
    }
  `;
  
  static properties = {
    activeTool: { state: true },
    undoCount: { state: true },
    redoCount: { state: true },
    gridVisible: { state: true },
    gridSnap: { state: true },
    angleSnap: { state: true }
  };
  
  constructor() {
    super();
    const ui = store.getState().ui;
    this.activeTool = ui.activeTool;
    this.undoCount = ui.undoCount || 0;
    this.redoCount = ui.redoCount || 0;
    this.gridVisible = ui.grid?.visible ?? true;
    this.gridSnap = ui.grid?.snap ?? true;
    this.angleSnap = ui.angleSnap ?? 15;
    
    store.addEventListener('change', (e) => {
      if (e.detail.type === 'ui') {
        const s = store.getState().ui;
        this.activeTool = s.activeTool;
        this.undoCount = s.undoCount || 0;
        this.redoCount = s.redoCount || 0;
        this.gridVisible = s.grid?.visible ?? true;
        this.gridSnap = s.grid?.snap ?? true;
        this.angleSnap = s.angleSnap ?? 15;
      }
    });
  }
  
  render() {
    const tools = [
      { id: 'select', label: 'Select' },
      { id: 'room', label: 'Room' },
      { id: 'door', label: 'Door' },
      { id: 'window', label: 'Window' },
      { id: 'entity', label: 'Entity' }
    ];
    
    return html`
      <span class="title">Floorplan Editor</span>
      ${tools.map(tool => html`
        <button 
          class="${this.activeTool === tool.id ? 'active' : ''}"
          @click="${() => store.setActiveTool(tool.id)}"
        >${tool.label}</button>
      `)}
      <div class="spacer"></div>
      
      <div class="divider"></div>
      
      <button 
        class="toggle-btn ${this.gridVisible ? 'active' : ''}"
        @click="${() => store.setUI({ grid: { ...store.getState().ui.grid, visible: !this.gridVisible } })}"
        title="Toggle grid (G)"
      >Grid</button>
      <button 
        class="toggle-btn ${this.gridSnap ? 'active' : ''}"
        @click="${() => store.setUI({ grid: { ...store.getState().ui.grid, snap: !this.gridSnap } })}"
        title="Toggle snap (S)"
      >Snap</button>
      <select 
        .value="${this.angleSnap}"
        @change="${e => store.setUI({ angleSnap: parseInt(e.target.value) || 0 })}"
        title="Ángulo snap para puertas/ventanas"
      >
        <option value="0">Sin ángulos</option>
        <option value="15">15°</option>
        <option value="45">45°</option>
        <option value="90">90°</option>
      </select>
      
      <div class="divider"></div>
      
      <button 
        class="history-btn"
        ?disabled="${!this.undoCount}"
        @click="${() => store.undo()}"
        title="Undo (Ctrl+Z)"
      >↩ Undo<span class="count">${this.undoCount}</span></button>
      
      <button 
        class="history-btn"
        ?disabled="${!this.redoCount}"
        @click="${() => store.redo()}"
        title="Redo (Ctrl+Shift+Z)"
      >↪ Redo<span class="count">${this.redoCount}</span></button>
    `;
  }
}
customElements.define('editor-toolbar', EditorToolbar);
