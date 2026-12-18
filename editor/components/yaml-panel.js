import { LitElement, html, css } from 'lit';
import { store } from '../state/editor-store.js';
import { t } from '../../src/i18n/index.js';
import { configToYaml } from '../utils/yaml-serializer.js';
import { yamlToConfig } from '../utils/yaml-parser.js';
import { EditorView, keymap, lineNumbers, highlightActiveLine, highlightActiveLineGutter } from '@codemirror/view';
import { EditorState } from '@codemirror/state';
import { yaml } from '@codemirror/lang-yaml';
import { defaultKeymap, history as cmHistory, historyKeymap } from '@codemirror/commands';
import { syntaxHighlighting, defaultHighlightStyle, bracketMatching } from '@codemirror/language';
import { searchKeymap, highlightSelectionMatches } from '@codemirror/search';
import { linter } from '@codemirror/lint';

const DEBOUNCE_BASE_MS = 300;
const DEBOUNCE_MAX_MS = 1200;

const darkTheme = EditorView.theme({
  '&': {
    backgroundColor: '#1a1a1a',
    color: '#e5e5e5',
    fontSize: '12px',
    fontFamily: "'Monaco', 'Menlo', 'Ubuntu Mono', monospace",
    height: '100%',
  },
  '.cm-content': { caretColor: '#528bff' },
  '.cm-cursor, .cm-dropCursor': { borderLeftColor: '#528bff' },
  '&.cm-focused .cm-selectionBackground, .cm-selectionBackground, .cm-content ::selection': {
    backgroundColor: '#264f78',
  },
  '.cm-activeLine': { backgroundColor: '#222' },
  '.cm-activeLineGutter': { backgroundColor: '#222' },
  '.cm-gutters': {
    backgroundColor: '#1a1a1a',
    color: '#555',
    border: 'none',
  },
  '.cm-lineNumbers .cm-gutterElement': { padding: '0 8px 0 4px' },
}, { dark: true });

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
      padding: 8px 12px;
      border-bottom: 1px solid #333;
      align-items: center;
    }
    button {
      padding: 6px 14px;
      background: #3b82f6;
      border: none;
      border-radius: 4px;
      color: white;
      cursor: pointer;
      font-size: 12px;
    }
    button:hover { background: #2563eb; }
    button.secondary { background: #444; }
    button.secondary:hover { background: #555; }
    .spacer { flex: 1; }
    .editor-wrap {
      flex: 1;
      overflow: hidden;
      position: relative;
    }
    .status {
      display: flex;
      gap: 12px;
      padding: 6px 12px;
      font-size: 11px;
      color: #888;
      border-top: 1px solid #333;
    }
    .status .error { color: #ef4444; }
    .status .ok { color: #22c55e; }
  `;

  static properties = {
    copied: { state: true },
    _lineCount: { state: true },
    _errors: { state: true },
    _syncStatus: { state: true }
  };

  constructor() {
    super();
    this.copied = false;
    this._lineCount = 0;
    this._errors = [];
    this._syncStatus = 'ok';
    this._dispatchSyncStatus = () => {
      this.dispatchEvent(new CustomEvent('yaml-sync-status', { bubbles: true, composed: true, detail: { status: this._syncStatus } }));
    };
    this._editorView = null;
    this._updatingFromConfig = false;
    this._updatingFromYaml = false;
    this._debounceTimer = null;

    this._onStoreChange = (e) => {
      if (e.detail.type === 'config' && !this._updatingFromYaml) {
        this._updateEditorFromConfig();
      }
    };
  }

  connectedCallback() {
    super.connectedCallback();
    store.addEventListener('change', this._onStoreChange);
  }

  firstUpdated() {
    const wrap = this.shadowRoot.querySelector('.editor-wrap');
    if (!wrap) return;

    const startYaml = configToYaml(store.getState().config);
    this._lineCount = startYaml.split('\n').length;

    const updateListener = EditorView.updateListener.of((update) => {
      if (update.docChanged && !this._updatingFromConfig) {
        this._onEditorChange(update.state.doc.toString());
      }
    });

    const yamlLinter = linter((view) => {
      const text = view.state.doc.toString();
      return this._lintYaml(text);
    }, { delay: 600 });

    const state = EditorState.create({
      doc: startYaml,
      extensions: [
        lineNumbers(),
        highlightActiveLine(),
        highlightActiveLineGutter(),
        cmHistory(),
        bracketMatching(),
        highlightSelectionMatches(),
        syntaxHighlighting(defaultHighlightStyle, { fallback: true }),
        yaml(),
        darkTheme,
        keymap.of([...defaultKeymap, ...historyKeymap, ...searchKeymap]),
        EditorView.lineWrapping,
        yamlLinter,
        updateListener,
      ],
    });

    this._editorView = new EditorView({ state, parent: wrap });
    this._dispatchSyncStatus();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    store.removeEventListener('change', this._onStoreChange);
    // Flush pending YAML edits so switching tabs quickly never loses work
    if (this._debounceTimer) {
      clearTimeout(this._debounceTimer);
      this._debounceTimer = null;
      if (this._editorView) {
        this._applyYamlToConfig(this._editorView.state.doc.toString());
      }
    }
    if (this._editorView) {
      this._editorView.destroy();
      this._editorView = null;
    }
  }

  _updateEditorFromConfig() {
    if (!this._editorView) return;
    const newYaml = configToYaml(store.getState().config);
    const currentYaml = this._editorView.state.doc.toString();
    if (newYaml === currentYaml) return;

    this._updatingFromConfig = true;
    const view = this._editorView;
    view.dispatch({
      changes: { from: 0, to: view.state.doc.length, insert: newYaml },
    });
    this._lineCount = newYaml.split('\n').length;
    this._errors = [];
    this._syncStatus = 'ok';
    this._updatingFromConfig = false;
    
    // Dispatch after update cycle completes
    setTimeout(() => this._dispatchSyncStatus(), 0);
  }

  _onEditorChange(text) {
    this._lineCount = text.split('\n').length;
    this._syncStatus = 'editing';

    if (this._debounceTimer) clearTimeout(this._debounceTimer);
    const delay = Math.min(DEBOUNCE_MAX_MS, DEBOUNCE_BASE_MS + this._lineCount * 3);
    this._debounceTimer = setTimeout(() => {
      this._applyYamlToConfig(text);
    }, delay);
    
    // Dispatch after update cycle completes
    setTimeout(() => this._dispatchSyncStatus(), 0);
  }

  _lintYaml(text) {
    const diagnostics = [];
    try {
      const result = yamlToConfig(text);
      if (result.errors?.length) {
        for (const err of result.errors) {
          diagnostics.push({
            from: 0, to: Math.min(text.length, 1),
            severity: result.config ? 'warning' : 'error',
            message: err
          });
        }
      }
      // Config-level validation (single-floor and multi-floor)
      if (result.config) {
        const c = result.config;
        const allRooms = c.floors?.length > 1 ? c.floors.flatMap((f) => f.rooms || []) : (c.rooms || []);
        const allEntities = c.floors?.length > 1 ? c.floors.flatMap((f) => f.entities || []) : (c.entities || []);
        for (const room of allRooms) {
          if (room.points?.length < 3) {
            diagnostics.push({ from: 0, to: Math.min(text.length, 1), severity: 'warning', message: t('editor.lint.fewVertices', { id: room.id }) });
          }
        }
        const roomIds = new Set();
        for (const room of allRooms) {
          if (roomIds.has(room.id)) {
            diagnostics.push({ from: 0, to: Math.min(text.length, 1), severity: 'error', message: t('editor.lint.dupRoomId', { id: room.id }) });
          }
          roomIds.add(room.id);
        }
        for (const ent of allEntities) {
          if (ent.room && !roomIds.has(ent.room)) {
            diagnostics.push({ from: 0, to: Math.min(text.length, 1), severity: 'warning', message: t('editor.lint.unknownRoom', { entityId: ent.entity_id, room: ent.room }) });
          }
          if (ent.entity_id && !ent.entity_id.includes('.')) {
            diagnostics.push({ from: 0, to: Math.min(text.length, 1), severity: 'warning', message: t('editor.lint.badEntityId', { entityId: ent.entity_id }) });
          }
        }
      }
    } catch (err) {
      diagnostics.push({ from: 0, to: Math.min(text.length, 1), severity: 'error', message: err.message });
    }
    return diagnostics;
  }

  _applyYamlToConfig(text) {
    try {
      const result = yamlToConfig(text);
      if (result.config) {
        this._updatingFromYaml = true;
        store.setConfig(result.config);
        this._updatingFromYaml = false;
        this._errors = result.errors || [];
        this._syncStatus = this._errors.length ? 'warnings' : 'ok';
      } else {
        this._errors = result.errors || ['Invalid YAML'];
        this._syncStatus = 'error';
      }
    } catch (err) {
      this._errors = [err.message];
      this._syncStatus = 'error';
    }
    
    // Dispatch after update cycle completes
    setTimeout(() => this._dispatchSyncStatus(), 0);
  }

  async copyToClipboard() {
    try {
      const text = this._editorView?.state.doc.toString() || '';
      await navigator.clipboard.writeText(text);
      this.copied = true;
      setTimeout(() => this.copied = false, 2000);
    } catch (err) {
      console.error('Failed to copy:', err);
    }
  }

  downloadYaml() {
    const text = this._editorView?.state.doc.toString() || '';
    const blob = new Blob([text], { type: 'text/yaml' });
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
    const statusIcon = this._syncStatus === 'ok' ? '●'
      : this._syncStatus === 'editing' ? '○'
      : this._syncStatus === 'warnings' ? '▲'
      : '✕';
    const statusClass = this._syncStatus === 'ok' ? 'ok'
      : this._syncStatus === 'error' ? 'error'
      : '';

    return html`
      <div class="toolbar">
        <button @click="${this.copyToClipboard}">${this.copied ? t('editor.yaml.copied') : t('editor.yaml.copy')}</button>
        <button class="secondary" @click="${this.downloadYaml}">${t('editor.yaml.download')}</button>
        <span class="spacer"></span>
      </div>
      <div class="editor-wrap"></div>
      <div class="status">
        <span class="${statusClass}">${statusIcon} ${this._syncStatus === 'ok' ? t('editor.yaml.synced') : this._syncStatus === 'editing' ? t('editor.yaml.typing') : this._syncStatus === 'warnings' ? t('editor.yaml.warnings', { count: this._errors.length }) : t('editor.yaml.parseError')}</span>
        <span>${t('editor.yaml.lines', { count: this._lineCount })}</span>
        ${this._errors.length ? html`<span class="error" title="${this._errors.join('\n')}">${this._errors[0]}</span>` : ''}
      </div>
    `;
  }
}
customElements.define('yaml-panel', YamlPanel);
