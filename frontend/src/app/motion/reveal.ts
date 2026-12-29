import { EASE_OUT, isSmallScreen, prefersReducedMotion } from './core';

/**
 * Scroll reveals for every public page.
 *
 * Pages need no extra markup: headings, the copy beside them, grid items and
 * large images are picked up automatically, including ones that arrive later
 * from the API or a lazy-loaded route.
 *
 * Safety rule: nothing is hidden in CSS. An element is only transparent
 * between the moment it nears the viewport and the moment its animation
 * starts, so a script error, a crawler, printing or reduced-motion can never
 * leave content invisible. Animations are "from"-only keyframes, so they end
 * on the element's own styles and leave nothing behind.
 *
 * Add data-reveal to include something else; data-motion="off" opts an area out.
 */

type Kind = 'title' | 'rise' | 'item' | 'image';

interface Armed {
  animation: Animation;
  delay: number;
}

const SKIP =
  'form, table, nav, [role="dialog"], [data-motion="off"], .recharts-wrapper, .fixed, [style*="position: fixed"]';
const GRIDS = '.grid, [style*="display: grid"]';

export function startReveals(root: HTMLElement, opts: { subtle: boolean }): () => void {
  if (prefersReducedMotion() || !('IntersectionObserver' in window) || !root.animate) {
    return () => {};
  }

  const seen = new WeakSet<Element>();
  const kinds = new WeakMap<Element, Kind>();
  const delays = new WeakMap<Element, number>();
  const armed = new Map<Element, Armed>();
  const timers = new Set<number>();
  const small = isSmallScreen();
  const rise = opts.subtle ? 10 : small ? 18 : 30;
  const duration = opts.subtle ? 450 : small ? 650 : 900;

  const later = (fn: () => void, ms: number) => {
    const id = window.setTimeout(() => { timers.delete(id); fn(); }, ms);
    timers.add(id);
  };

  function keyframes(kind: Kind): Keyframe[] {
    if (opts.subtle) return [{ opacity: 0, transform: `translateY(${rise}px)` }];
    if (kind === 'title') {
      return [
        { opacity: 0, transform: `translateY(${rise}px)`, clipPath: 'inset(0 -10% 100% -10%)' },
        { opacity: 1, clipPath: 'inset(0 -10% -20% -10%)' },
      ];
    }
    if (kind === 'image') {
      return [
        { opacity: 0, clipPath: 'inset(12% 0 0 0)', transform: 'scale(1.06)' },
        { opacity: 1, clipPath: 'inset(0 0 0 0)' },
      ];
    }
    return [{ opacity: 0, transform: `translateY(${rise}px)` }];
  }

  function arm(el: HTMLElement) {
    if (armed.has(el) || !el.isConnected) return;
    const kind = kinds.get(el) ?? 'rise';
    const animation = el.animate(keyframes(kind), {
      duration: kind === 'image' ? duration * 1.25 : duration,
      easing: EASE_OUT,
      fill: 'backwards',
    });
    animation.pause();
    armed.set(el, { animation, delay: delays.get(el) ?? 0 });
    playSight.observe(el);
    // Backstop: whatever happens, on-screen content never stays hidden.
    const check = () => {
      if (!armed.has(el)) return;
      if (!el.isConnected || el.getBoundingClientRect().top < window.innerHeight) play(el);
      else later(check, 900);
    };
    later(check, 900);
  }

  function play(el: Element) {
    const entry = armed.get(el);
    if (!entry) return;
    armed.delete(el);
    playSight.unobserve(el);
    entry.animation.effect?.updateTiming({ delay: entry.delay });
    entry.animation.play();
  }

  // Fires a little before an element scrolls into view.
  const armSight = new IntersectionObserver(entries => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      armSight.unobserve(e.target);
      // Reached by scrolling up, or by jumping past it: just leave it visible.
      if (e.boundingClientRect.top < 0) continue;
      arm(e.target as HTMLElement);
    }
  }, { rootMargin: '0px 0px 18% 0px' });

  // Fires once it is properly on screen.
  const playSight = new IntersectionObserver(entries => {
    for (const e of entries) if (e.isIntersecting) play(e.target);
  }, { rootMargin: '0px 0px -9% 0px' });

  function add(el: Element, kind: Kind, delay: number, vh: number) {
    if (seen.has(el) || !(el instanceof HTMLElement)) return;
    seen.add(el);
    if (el.closest(SKIP) || el.closest('[data-hero]')) return;
    // One animation per branch: never animate inside something already animating.
    for (let p = el.parentElement; p && p !== root; p = p.parentElement) {
      if (kinds.has(p)) return;
    }
    const cs = getComputedStyle(el);
    if (cs.position === 'absolute' || cs.position === 'fixed' || cs.position === 'sticky') return;
    kinds.set(el, kind);
    delays.set(el, opts.subtle ? Math.min(delay, 160) : delay);
    const top = el.getBoundingClientRect().top;
    // Already on screen: arm now, before the browser paints it.
    if (top >= 0 && top < vh) arm(el);
    else armSight.observe(el);
  }

  function isCard(el: HTMLElement): boolean {
    if (el.querySelector('input, select, textarea') || el.offsetWidth > 560 || el.offsetHeight > 620) return false;
    const cs = getComputedStyle(el);
    return parseFloat(cs.borderTopWidth) > 0 || cs.boxShadow !== 'none';
  }

  function collect(scope: HTMLElement) {
    const vh = window.innerHeight;
    const within = (sel: string) => {
      const list = Array.from(scope.querySelectorAll<HTMLElement>(sel));
      if (scope.matches(sel)) list.unshift(scope);
      return list;
    };

    for (const grid of within(GRIDS)) {
      if (grid.closest(SKIP)) continue;
      const items = Array.from(grid.children) as HTMLElement[];
      if (items.length < 2 || items.length > 80) continue;
      const columns = getComputedStyle(grid).gridTemplateColumns.split(' ').length;
      items.forEach((item, i) => {
        if (!opts.subtle && !item.dataset.card && isCard(item)) item.dataset.card = '';
        add(item, 'item', (columns > 1 ? i % columns : 0) * 80, vh);
      });
    }

    for (const title of within('h1, h2')) {
      const siblings = title.parentElement ? Array.from(title.parentElement.children) : [title];
      // A heading and its supporting copy arrive as one short sequence.
      if (siblings.length > 10) { add(title, 'title', 0, vh); continue; }
      siblings.forEach((el, i) => {
        // Tall siblings are whole sections, not supporting copy: they reveal their own parts.
        if (el !== title && (el as HTMLElement).offsetHeight > 520) return;
        add(el, el === title ? 'title' : 'rise', i * 70, vh);
      });
    }

    for (const el of within('[data-reveal]')) add(el, 'rise', 0, vh);

    for (const img of within('img')) {
      if (img.clientWidth < 260 || img.clientHeight < 180) continue;
      add(img, 'image', 0, vh);
    }
  }

  collect(root);

  const mutations = new MutationObserver(records => {
    for (const r of records) {
      r.addedNodes.forEach(n => {
        if (n instanceof HTMLElement && n.isConnected && !n.closest(SKIP)) collect(n);
      });
    }
  });
  mutations.observe(root, { childList: true, subtree: true });

  // Results pages refresh themselves; only their first load animates.
  if (opts.subtle) later(() => mutations.disconnect(), 3000);

  const showAll = () => armed.forEach((_, el) => play(el));
  window.addEventListener('beforeprint', showAll);

  return () => {
    window.removeEventListener('beforeprint', showAll);
    mutations.disconnect();
    armSight.disconnect();
    playSight.disconnect();
    timers.forEach(clearTimeout);
    armed.forEach(({ animation }) => animation.cancel());
    armed.clear();
  };
}
