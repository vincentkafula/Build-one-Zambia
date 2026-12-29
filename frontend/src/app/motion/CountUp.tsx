import { useEffect, useRef } from 'react';
import { prefersReducedMotion } from './core';

/**
 * Counts up to a published figure the first time it is seen, e.g. "7,000+".
 * The real figure is what React renders, so search engines and screen readers
 * always get the true value.
 *
 * Deliberately not used for vote counts: a half-finished animation there
 * would show a number that was never a result.
 */
export function CountUp({ value, duration = 1600 }: { value: string; duration?: number }) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = ref.current;
    const match = value.match(/^(\D*)([\d,]+)(.*)$/);
    if (!el || !match || prefersReducedMotion()) return;
    const [, before, digits, after] = match;
    const target = Number(digits.replace(/,/g, ''));
    let frame = 0;

    const sight = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      sight.disconnect();
      const start = performance.now();
      const tick = (now: number) => {
        const t = Math.min(1, (now - start) / duration);
        const eased = 1 - Math.pow(1 - t, 4);
        el.textContent = t < 1
          ? `${before}${Math.round(target * eased).toLocaleString('en-US')}${after}`
          : value;
        if (t < 1) frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    }, { threshold: 0.6 });
    sight.observe(el);

    return () => { sight.disconnect(); cancelAnimationFrame(frame); el.textContent = value; };
  }, [value, duration]);

  return (
    <span className="boz-count">
      <span className="sr-only">{value}</span>
      {/* Reserves the final width so nothing shifts while counting */}
      <span aria-hidden="true" className="boz-count-size">{value}</span>
      <span aria-hidden="true" className="boz-count-live" ref={ref}>{value}</span>
    </span>
  );
}
