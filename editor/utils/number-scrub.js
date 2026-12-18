/**
 * Drag-to-scrub for numeric fields: press on a field's <label> and drag horizontally to change
 * the sibling <input type="number">. Shift = fine (10 px per step), Ctrl = coarse (×10).
 * Each value is committed through the input's own `change` handler, so validation stays in one place.
 */

const DRAG_THRESHOLD_PX = 3;

/** Pure value computation (exported for tests). */
export function scrubValue(start, dx, { step = 1, min = -Infinity, max = Infinity, fine = false, coarse = false } = {}) {
  const pxPerStep = fine ? 10 : 1;
  const mult = coarse ? 10 : 1;
  const steps = Math.trunc(dx / pxPerStep) * mult;
  const decimals = (String(step).split('.')[1] || '').length;
  const raw = start + steps * step;
  return Math.min(max, Math.max(min, Number(raw.toFixed(decimals))));
}

/**
 * @param {ShadowRoot|HTMLElement} root - delegated listener target
 * @param {{ onStart?: () => void, onEnd?: () => void }} hooks - e.g. open/close a history transaction
 * @returns {() => void} detach function
 */
export function attachNumberScrub(root, { onStart, onEnd } = {}) {
  const onPointerDown = (e) => {
    if (e.button !== 0) return;
    const label = e.target.closest?.('label');
    const input = label?.parentElement?.querySelector(':scope > input[type="number"]');
    if (!input || input.disabled) return;
    e.preventDefault();

    const start = parseFloat(input.value) || 0;
    const opts = {
      step: parseFloat(input.step) || 1,
      min: input.min !== '' ? parseFloat(input.min) : -Infinity,
      max: input.max !== '' ? parseFloat(input.max) : Infinity,
    };
    const x0 = e.clientX;
    let started = false;
    let last = start;

    const move = (ev) => {
      const dx = ev.clientX - x0;
      if (!started) {
        if (Math.abs(dx) < DRAG_THRESHOLD_PX) return;
        started = true;
        onStart?.();
      }
      const v = scrubValue(start, dx, { ...opts, fine: ev.shiftKey, coarse: ev.ctrlKey || ev.metaKey });
      if (v === last) return;
      last = v;
      input.value = String(v);
      input.dispatchEvent(new Event('change', { bubbles: true, composed: true }));
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      if (started) onEnd?.();
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  };

  root.addEventListener('pointerdown', onPointerDown);
  return () => root.removeEventListener('pointerdown', onPointerDown);
}
