import { LitElement, html, css } from 'lit';
import { store } from '../state/editor-store.js';
import './properties-panel.js';
import './yaml-panel.js';
import './preview-panel.js';

export class EditorSidebar extends LitElement {
  static styles = css`
    :host { 
      display: flex; 
      flex-direction: column;
      background: #252525; 
      border-left: 1px solid #333;
      overflow: hidden;
      min-height: 0;
    }
    .tabs {
      display: flex;
      background: #1e1e1e;
      border-bottom: 1px solid #333;
    }
    .tab {
      flex: 1;
      padding: 12px;
      text-align: center;
      cursor: pointer;
      color: #aaa;
      font-size: 14px;
      transition: all 0.2s;
    }
    .tab:hover { background: rgba(255,255,255,0.05); }
    .tab.active { 
      color: white; 
      background: #252525;
      border-bottom: 2px solid #03a9f4;
    }
    .content {
      flex: 1;
      padding: 16px;
      overflow-y: auto;
      scrollbar-width: thin;
      scrollbar-color: #444 transparent;
    }
    .content::-webkit-scrollbar { width: 6px; }
    .content::-webkit-scrollbar-track { background: transparent; }
    .content::-webkit-scrollbar-thumb { background: #444; border-radius: 3px; }
    .content::-webkit-scrollbar-thumb:hover { background: #555; }
    .placeholder {
      color: #666;
      text-align: center;
      margin-top: 40px;
    }
  `;
  
  static properties = {
    activeTab: { state: true }
  };
  
  constructor() {
    super();
    this.activeTab = 'properties';
  }
  
  render() {
    return html`
      <div class="tabs">
        <div class="tab ${this.activeTab === 'properties' ? 'active' : ''}" 
             @click="${() => this.activeTab = 'properties'}">Propiedades</div>
        <div class="tab ${this.activeTab === 'yaml' ? 'active' : ''}" 
             @click="${() => this.activeTab = 'yaml'}">YAML</div>
        <div class="tab ${this.activeTab === 'preview' ? 'active' : ''}" 
             @click="${() => this.activeTab = 'preview'}">Preview</div>
      </div>
      <div class="content">
        ${this.activeTab === 'properties' 
          ? html`<properties-panel></properties-panel>`
          : this.activeTab === 'yaml'
            ? html`<yaml-panel></yaml-panel>`
            : html`<preview-panel></preview-panel>`
        }
      </div>
    `;
  }
}
customElements.define('editor-sidebar', EditorSidebar);
