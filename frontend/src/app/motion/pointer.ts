import { hasFinePointer, prefersReducedMotion } from './core';

/**
 * Pointer effects, handled by one listener for the whole site:
 *  - .boz-cta   buttons lean toward the cursor (magnetic)
 *  - [data-tilt] panels turn slightly in 3D
 *  - [data-glow] surfaces carry a soft light under the cursor
 * Only CSS variables are written; motion.css does the drawing.
 * Never runs on touch screens or with reduced motion.
 */
export function startPointerEffects(): () => void {
  if (!hasFinePointer() || prefersReducedMotion()) return () => {};

  let frame = 0;
  let event: PointerEvent | null = null;
  let active: HTMLElement[] = [];

  const reset = (el: HTMLElement) => {
    for (const p of ['--mx', '--my', '--rx', '--ry']) el.style.removeProperty(p);
    el.removeAttribute('data-pointer');
  };

  const update = () => {
    frame = 0;
    const target = event?.target;
    if (!event || !(target instanceof Element)) return;
    const next: HTMLElement[] = [];

    for (const sel of ['.boz-cta', '[data-tilt]', '[data-glow]']) {
      const el = target.closest<HTMLElement>(sel);
      if (!el) continue;
      const box = el.getBoundingClientRect();
      const x = (event.clientX - box.left) / box.width;
      const y = (event.clientY - box.top) / box.height;
      if (sel === '.boz-cta') {
        el.style.setProperty('--mx', `${((x - 0.5) * 12).toFixed(1)}px`);
        el.style.setProperty('--my', `${((y - 0.5) * 8).toFixed(1)}px`);
      } else if (sel === '[data-tilt]') {
        el.style.setProperty('--rx', `${((0.5 - y) * 7).toFixed(2)}deg`);
        el.style.setProperty('--ry', `${((x - 0.5) * 9).toFixed(2)}deg`);
      } else {
        el.style.setProperty('--gx', `${(event.clientX - box.left).toFixed(0)}px`);
        el.style.setProperty('--gy', `${(event.clientY - box.top).toFixed(0)}px`);
      }
      el.setAttribute('data-pointer', '');
      next.push(el);
    }
    active.filter(el => !next.includes(el)).forEach(reset);
    active = next;
  };

  const onMove = (e: PointerEvent) => {
    event = e;
    if (!frame) frame = requestAnimationFrame(update);
  };
  const onLeave = () => { active.forEach(reset); active = []; };

  document.addEventListener('pointermove', onMove, { passive: true });
  document.documentElement.addEventListener('pointerleave', onLeave);
  return () => {
    cancelAnimationFrame(frame);
    onLeave();
    document.removeEventListener('pointermove', onMove);
    document.documentElement.removeEventListener('pointerleave', onLeave);
  };
}
