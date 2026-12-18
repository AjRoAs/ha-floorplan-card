import { LitElement, html, css } from 'lit';
import { t } from '../../src/i18n/index.js';
import './properties-panel.js';
import './layers-elements-panel.js';
import './sprites-panel.js';

const HEADER_H = 30;
const MIN_FLEX = 0.5;

export class EditorSidebar extends LitElement {
  static styles = css`
    :host {
      display: flex; flex-direction: column;
      background: #1e1e1e; border-left: 1px solid #333;
      overflow: hidden; min-height: 0; height: 100%;
    }
    .acc-panel {
      display: flex; flex-direction: column;
      overflow: hidden; min-height: ${HEADER_H}px;
      transition: flex 0.05s;
    }
    .acc-panel.collapsed { flex: 0 0 ${HEADER_H}px !important; }
    .acc-header {
      display: flex; align-items: center;
      height: ${HEADER_H}px; flex-shrink: 0;
      background: #252525; border-bottom: 1px solid #333;
      user-select: none;
    }
    .acc-grip {
      display: flex; align-items: center; justify-content: center;
      width: 22px; height: 100%; cursor: grab; color: #444; flex-shrink: 0;
      font-size: 14px; line-height: 1;
    }
    .acc-grip:active { cursor: grabbing; color: #777; }
    .acc-title {
      flex: 1; font-size: 10px; font-weight: 700;
      text-transform: uppercase; letter-spacing: .07em;
      color: #777; cursor: pointer; padding: 0 4px;
    }
    .acc-toggle {
      width: 26px; height: 100%;
      display: flex; align-items: center; justify-content: center;
      cursor: pointer; color: #555; font-size: 9px; flex-shrink: 0;
    }
    .acc-toggle:hover { color: #aaa; }
    .acc-chevron { display: inline-block; transition: transform 0.15s; }
    .acc-panel:not(.collapsed) .acc-chevron { transform: rotate(90deg); }
    .acc-body {
      flex: 1; overflow-y: auto; overflow-x: hidden;
      scrollbar-width: thin; scrollbar-color: #3a3a3a transparent;
    }
    .acc-body::-webkit-scrollbar { width: 5px; }
    .acc-body::-webkit-scrollbar-thumb { background: #3a3a3a; border-radius: 3px; }
    .acc-body.padded { padding: 12px; }
    .acc-divider {
      flex: 0 0 4px; background: #2a2a2a;
      cursor: ns-resize; transition: background 0.12s;
    }
    .acc-divider:hover, .acc-divider.active { background: #3b82f6; }
    .acc-panel.drop-above { border-top: 2px solid #3b82f6; }
    .acc-panel.drop-below { border-bottom: 2px solid #3b82f6; }
  `;

  static properties = {
    _panels: { state: true },
    _dragOverIdx: { state: true },
    _dragAbove: { state: true },
  };

  constructor() {
    super();
    this._panels = [
      { id: 'sprites',         flex: 1.7, collapsed: false },
      { id: 'layers-elements', flex: 1.3, collapsed: false },
      { id: 'properties',      flex: 2.0, collapsed: false },
    ];
    this._dragSourceIdx = null;
    this._dragOverIdx = null;
    this._dragAbove = true;
    this._resizeState = null;
    this._onMouseMove = this._onMouseMove.bind(this);
    this._onMouseUp   = this._onMouseUp.bind(this);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    document.removeEventListener('mousemove', this._onMouseMove);
    document.removeEventListener('mouseup', this._onMouseUp);
  }

  _label(id) {
    if (id === 'sprites')         return t('editor.sidebar.sprites');
    if (id === 'properties')      return t('editor.sidebar.properties');
    if (id === 'layers-elements') return t('editor.sidebar.layersElements');
    return id;
  }

  /* ── Resize ── */
  _startResize(e, idx) {
    e.preventDefault();
    this._resizeState = {
      idx,
      startY: e.clientY,
      hostH: this.offsetHeight,
      totalFlex: this._panels.reduce((s, p) => s + (p.collapsed ? 0 : p.flex), 0),
      flexA: this._panels[idx].flex,
      flexB: this._panels[idx + 1]?.flex ?? 1,
    };
    document.addEventListener('mousemove', this._onMouseMove);
    document.addEventListener('mouseup', this._onMouseUp);
    const dividers = this.shadowRoot.querySelectorAll('.acc-divider');
    dividers.forEach((d, i) => { if (i === idx) d.classList.add('active'); });
  }

  _onMouseMove(e) {
    if (!this._resizeState) return;
    const { idx, startY, hostH, totalFlex, flexA, flexB } = this._resizeState;
    const dy = e.clientY - startY;
    const delta = (dy / hostH) * totalFlex;
    const newFlexA = Math.max(MIN_FLEX, flexA + delta);
    const newFlexB = Math.max(MIN_FLEX, flexA + flexB - newFlexA);
    const panels = [...this._panels];
    panels[idx] = { ...panels[idx], flex: newFlexA };
    if (panels[idx + 1]) panels[idx + 1] = { ...panels[idx + 1], flex: newFlexB };
    this._panels = panels;
  }

  _onMouseUp() {
    this._resizeState = null;
    document.removeEventListener('mousemove', this._onMouseMove);
    document.removeEventListener('mouseup', this._onMouseUp);
    this.shadowRoot.querySelectorAll('.acc-divider').forEach(d => d.classList.remove('active'));
  }

  /* ── Collapse ── */
  _toggleCollapse(idx) {
    const panels = [...this._panels];
    panels[idx] = { ...panels[idx], collapsed: !panels[idx].collapsed };
    this._panels = panels;
  }

  /* ── Drag-to-reorder ── */
  _onDragStart(e, idx) {
    this._dragSourceIdx = idx;
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', String(idx));
  }
  _onDragOver(e, idx) {
    if (this._dragSourceIdx === null || this._dragSourceIdx === idx) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    const rect = e.currentTarget.getBoundingClientRect();
    this._dragAbove = e.clientY < rect.top + rect.height / 2;
    this._dragOverIdx = idx;
  }
  _onDragLeave() { this._dragOverIdx = null; }
  _onDrop(e, idx) {
    e.preventDefault();
    const from = this._dragSourceIdx;
    if (from === null || from === idx) { this._dragOverIdx = null; return; }
    const panels = [...this._panels];
    const [moved] = panels.splice(from, 1);
    const target = from < idx ? idx - 1 : idx;
    const insertAt = this._dragAbove ? target : target + 1;
    panels.splice(Math.max(0, Math.min(insertAt, panels.length)), 0, moved);
    this._panels = panels;
    this._dragOverIdx = null;
    this._dragSourceIdx = null;
  }
  _onDragEnd() { this._dragOverIdx = null; this._dragSourceIdx = null; }

  /* ── Content ── */
  _renderBody(id) {
    if (id === 'sprites')         return html`<sprites-panel></sprites-panel>`;
    if (id === 'properties')      return html`<properties-panel></properties-panel>`;
    if (id === 'layers-elements') return html`<layers-elements-panel></layers-elements-panel>`;
    return '';
  }

  render() {
    return html`${this._panels.map((panel, idx) => {
      const isDropTarget = this._dragOverIdx === idx;
      const style = panel.collapsed
        ? `flex: 0 0 ${HEADER_H}px`
        : `flex: ${panel.flex} 1 0; min-height: ${HEADER_H + 50}px`;
      return html`
        <div class="acc-panel ${panel.collapsed ? 'collapsed' : ''} ${isDropTarget ? (this._dragAbove ? 'drop-above' : 'drop-below') : ''}"
             style="${style}"
             @dragover="${(e) => this._onDragOver(e, idx)}"
             @dragleave="${() => this._onDragLeave()}"
             @drop="${(e) => this._onDrop(e, idx)}">
          <div class="acc-header">
            <div class="acc-grip" draggable="true"
                 @dragstart="${(e) => this._onDragStart(e, idx)}"
                 @dragend="${() => this._onDragEnd()}">⠿</div>
            <div class="acc-title" @click="${() => this._toggleCollapse(idx)}">${this._label(panel.id)}</div>
            <div class="acc-toggle" @click="${() => this._toggleCollapse(idx)}">
              <span class="acc-chevron">▶</span>
            </div>
          </div>
          ${!panel.collapsed ? html`
            <div class="acc-body ${panel.id === 'properties' ? 'padded' : ''}">
              ${this._renderBody(panel.id)}
            </div>
          ` : ''}
        </div>
        ${idx < this._panels.length - 1 ? html`
          <div class="acc-divider" @mousedown="${(e) => this._startResize(e, idx)}"></div>
        ` : ''}
      `;
    })}`;
  }
}
customElements.define('editor-sidebar', EditorSidebar);
