import { LitElement, html, css } from 'lit';
import { store } from '../state/editor-store.js';
import { configToYaml } from '../utils/yaml-serializer.js';

export class YamlPanel extends LitElement {
  static styles = css`
    :host {
      display: flex;
      flex-direction: column;
      height: 100%;
    }
    .toolbar {
      display: flex;
      gap: 8px;
      padding: 12px;
      border-bottom: 1px solid #333;
    }
    button {
      padding: 8px 16px;
      background: #3b82f6;
      border: none;
      border-radius: 4px;
      color: white;
      cursor: pointer;
      font-size: 14px;
    }
    button:hover {
      background: #2563eb;
    }
    button.secondary {
      background: #444;
    }
    button.secondary:hover {
      background: #555;
    }
    .content {
      flex: 1;
      overflow: auto;
      padding: 12px;
    }
    pre {
      margin: 0;
      font-family: 'Monaco', 'Menlo', 'Ubuntu Mono', monospace;
      font-size: 12px;
      line-height: 1.5;
      color: #e5e5e5;
      white-space: pre-wrap;
      word-break: break-all;
    }
    .status {
      padding: 8px 12px;
      font-size: 12px;
      color: #888;
      border-top: 1px solid #333;
    }
  `;

  static properties = {
    yaml: { state: true },
    copied: { state: true }
  };

  constructor() {
    super();
    this.yaml = '';
    this.copied = false;

    store.addEventListener('change', (e) => {
      if (e.detail.type === 'config') {
        this.generateYaml();
      }
    });

    this.generateYaml();
  }

  generateYaml() {
    const config = store.getState().config;
    this.yaml = configToYaml(config);
    this.copied = false;
  }

  async copyToClipboard() {
    try {
      await navigator.clipboard.writeText(this.yaml);
      this.copied = true;
      setTimeout(() => this.copied = false, 2000);
    } catch (err) {
      console.error('Failed to copy:', err);
    }
  }

  downloadYaml() {
    const blob = new Blob([this.yaml], { type: 'text/yaml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'floorplan-config.yaml';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  render() {
    return html`
      <div class="toolbar">
        <button @click="${this.copyToClipboard}">
          ${this.copied ? 'Copied!' : 'Copy'}
        </button>
        <button class="secondary" @click="${this.downloadYaml}">
          Download
        </button>
      </div>
      <div class="content">
        <pre>${this.yaml}</pre>
      </div>
      <div class="status">
        ${this.yaml.split('\n').length} lines
      </div>
    `;
  }
}
customElements.define('yaml-panel', YamlPanel);
