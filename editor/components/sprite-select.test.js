import { describe, it, expect } from 'vitest';
import { html } from 'lit';
import './sprite-select.js';

const options = ['a', 'b', 'c'].map((v) => ({ value: v, label: `Opt ${v}`, icon: html`<i>${v}</i>` }));

async function mount(value = 'a') {
  const el = document.createElement('sprite-select');
  el.options = options;
  el.value = value;
  document.body.appendChild(el);
  await el.updateComplete;
  return el;
}

describe('sprite-select', () => {
  it('shows the current option and emits change with the picked value', async () => {
    const el = await mount('a');
    expect(el.shadowRoot.querySelector('.trigger .label').textContent).toBe('Opt a');

    let got = null;
    el.addEventListener('change', (e) => { got = e.target.value; });
    el.shadowRoot.querySelector('.trigger').click();
    await el.updateComplete;
    const opts = el.shadowRoot.querySelectorAll('.opt');
    expect(opts).toHaveLength(3);
    expect(opts[0].getAttribute('aria-selected')).toBe('true');

    opts[2].click();
    await el.updateComplete;
    expect(got).toBe('c');
    expect(el.shadowRoot.querySelector('.popover')).toBeNull();
    el.remove();
  });

  it('does not emit when re-picking the current value', async () => {
    const el = await mount('b');
    let fired = false;
    el.addEventListener('change', () => { fired = true; });
    el.shadowRoot.querySelector('.trigger').click();
    await el.updateComplete;
    el.shadowRoot.querySelectorAll('.opt')[1].click();
    expect(fired).toBe(false);
    el.remove();
  });
});
