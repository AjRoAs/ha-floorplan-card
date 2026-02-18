import { LitElement, html, css } from 'lit';
import { store } from '../state/editor-store.js';
import { t } from '../../src/i18n/index.js';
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
    .tab-dot {
      display: inline-block;
      width: 6px;
      height: 6px;
      border-radius: 50%;
      margin-right: 6px;
      vertical-align: middle;
    }
    .tab-dot.ok { background: #22c55e; }
    .tab-dot.editing { background: #eab308; }
    .tab-dot.warnings { background: #eab308; }
    .tab-dot.error { background: #ef4444; }
  `;
  
  static properties = {
    activeTab: { state: true },
    yamlSyncStatus: { state: true }
  };
  
  constructor() {
    super();
    this.activeTab = 'properties';
    this.yamlSyncStatus = null;
    this.addEventListener('yaml-sync-status', (e) => {
      this.yamlSyncStatus = e.detail?.status ?? null;
    });
  }

  render() {
    const yamlDot = this.yamlSyncStatus ? html`<span class="tab-dot ${this.yamlSyncStatus}"></span>` : '';
    return html`
      <div class="tabs">
        <div class="tab ${this.activeTab === 'properties' ? 'active' : ''}" 
             @click="${() => this.activeTab = 'properties'}">${t('editor.sidebar.properties')}</div>
        <div class="tab ${this.activeTab === 'yaml' ? 'active' : ''}" 
             @click="${() => this.activeTab = 'yaml'}">${yamlDot}${t('editor.sidebar.yaml')}</div>
        <div class="tab ${this.activeTab === 'preview' ? 'active' : ''}" 
             @click="${() => this.activeTab = 'preview'}">${t('editor.sidebar.preview')}</div>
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
