import { LitElement, html, css } from 'lit';
import { t } from '../../src/i18n/index.js';
import { uiIcon } from '../utils/icons.js';

const SEARCH_THRESHOLD = 12;

/**
 * Drop-in visual replacement for a <select>: the trigger and every option show a sprite.
 * Fires `change` with `.value` already updated, so `@change=${e => …e.target.value}` keeps working.
 *
 * @property {string} value
 * @property {Array<{ value: string, label: string, icon: import('lit').TemplateResult }>} options
 */
export class SpriteSelect extends LitElement {
  static properties = {
    value: {},
    options: { attribute: false },
    _open: { state: true },
    _query: { state: true },
  };

  static styles = css`
    :host { display: block; position: relative; }
    .trigger {
      width: 100%; display: flex; align-items: center; gap: 8px;
      padding: 4px 8px; min-height: 36px; box-sizing: border-box;
      background: #1e293b; color: #e2e8f0; border: 1px solid #334155; border-radius: 6px;
      font: inherit; font-size: 12px; cursor: pointer; text-align: left;
    }
    .trigger:hover, .trigger[aria-expanded="true"] { border-color: #03a9f4; }
    .trigger .label { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .thumb { width: 28px; height: 28px; flex: none; display: grid; place-items: center; }
    .thumb svg { width: 100%; height: 100%; }
    .popover {
      position: absolute; top: calc(100% + 4px); left: 0; right: 0; z-index: 50;
      background: #0f172a; border: 1px solid #334155; border-radius: 8px; padding: 6px;
      box-shadow: 0 12px 28px rgba(0, 0, 0, 0.55);
    }
    .search {
      width: 100%; box-sizing: border-box; margin-bottom: 6px; padding: 5px 8px;
      background: #1e293b; color: #e2e8f0; border: 1px solid #334155; border-radius: 5px; font: inherit; font-size: 12px;
    }
    .grid {
      display: grid; grid-template-columns: repeat(auto-fill, minmax(64px, 1fr)); gap: 4px;
      max-height: 260px; overflow-y: auto;
    }
    .opt {
      display: flex; flex-direction: column; align-items: center; gap: 3px; padding: 6px 2px;
      background: transparent; color: #cbd5e1; border: 1px solid transparent; border-radius: 6px;
      font: inherit; font-size: 10px; line-height: 1.15; cursor: pointer; text-align: center;
    }
    .opt .thumb { width: 36px; height: 36px; }
    .opt:hover, .opt:focus-visible { background: #1e293b; border-color: #334155; outline: none; }
    .opt[aria-selected="true"] { background: rgba(3, 169, 244, 0.16); border-color: #03a9f4; color: #fff; }
    .empty { grid-column: 1 / -1; color: #64748b; font-size: 11px; padding: 8px; text-align: center; }
  `;

  constructor() {
    super();
    this.options = [];
    this._open = false;
    this._query = '';
    this._onDocPointer = (e) => { if (!e.composedPath().includes(this)) this._close(); };
    this._onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); this._close(); } };
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this._close();
  }

  _toggle() {
    if (this._open) { this._close(); return; }
    this._open = true;
    this._query = '';
    document.addEventListener('pointerdown', this._onDocPointer, true);
    this.addEventListener('keydown', this._onKey);
    this.updateComplete.then(() => {
      const target = this.renderRoot.querySelector('.search') || this.renderRoot.querySelector('.opt[aria-selected="true"]');
      target?.focus();
      this.renderRoot.querySelector('.opt[aria-selected="true"]')?.scrollIntoView?.({ block: 'nearest' });
    });
  }

  _close() {
    if (!this._open) return;
    this._open = false;
    document.removeEventListener('pointerdown', this._onDocPointer, true);
    this.removeEventListener('keydown', this._onKey);
  }

  _pick(value) {
    this._close();
    this.renderRoot.querySelector('.trigger')?.focus();
    if (value === this.value) return;
    this.value = value;
    this.dispatchEvent(new Event('change', { bubbles: true, composed: true }));
  }

  render() {
    const current = this.options.find((o) => o.value === this.value);
    const q = this._query.trim().toLowerCase();
    const visible = q ? this.options.filter((o) => o.label.toLowerCase().includes(q) || o.value.includes(q)) : this.options;
    return html`
      <button class="trigger" type="button" aria-haspopup="listbox" aria-expanded="${this._open}" @click="${this._toggle}">
        <span class="thumb">${current?.icon ?? ''}</span>
        <span class="label">${current?.label ?? this.value ?? ''}</span>
        ${uiIcon('chevronDown', 14)}
      </button>
      ${this._open ? html`
        <div class="popover">
          ${this.options.length > SEARCH_THRESHOLD ? html`
            <input class="search" type="search" placeholder="${t('editor.spriteSelect.search')}" .value="${this._query}"
                   @input="${(e) => { this._query = e.target.value; }}"
                   @keydown="${(e) => { if (e.key === 'Enter' && visible.length) this._pick(visible[0].value); }}" />
          ` : ''}
          <div class="grid" role="listbox">
            ${visible.map((o) => html`
              <button class="opt" type="button" role="option" aria-selected="${o.value === this.value}" title="${o.label}"
                      @click="${() => this._pick(o.value)}">
                <span class="thumb">${o.icon}</span>
                <span>${o.label}</span>
              </button>
            `)}
            ${visible.length ? '' : html`<div class="empty">—</div>`}
          </div>
        </div>
      ` : ''}
    `;
  }
}

customElements.define('sprite-select', SpriteSelect);
