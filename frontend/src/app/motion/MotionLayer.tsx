import { useEffect, useLayoutEffect } from 'react';
import { useLocation } from 'react-router';
import { EASE_OUT, prefersReducedMotion } from './core';
import { startReveals } from './reveal';
import { startPointerEffects } from './pointer';
import { startPrefetch } from './prefetch';

/** Signed-in tools stay calm: no scroll reveals or page wipes over people's work. */
const isWorkspace = (path: string) =>
  /^\/(dashboard|admin|login|shop\/account)/.test(path);

/**
 * Mounted once, inside the router. Runs page transitions, scroll reveals and
 * pointer effects for the whole site. See reveal.ts and pointer.ts.
 */
export function MotionLayer() {
  const { pathname } = useLocation();
  const workspace = isWorkspace(pathname);

  useEffect(startPointerEffects, []);
  useEffect(startPrefetch, []);

  useLayoutEffect(() => {
    if (workspace) return;
    const main = document.querySelector<HTMLElement>('main');
    if (!main) return;

    const stop = startReveals(main, { subtle: pathname.startsWith('/results') });

    let fade: Animation | undefined;
    if (!prefersReducedMotion() && main.animate) {
      // Opacity only: a transform here would break sticky and fixed children.
      fade = main.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 420, easing: EASE_OUT });
    }
    return () => { stop(); fade?.cancel(); };
  }, [pathname, workspace]);

  if (workspace) return null;
  return (
    <>
      <div className="boz-progress" aria-hidden="true" />
      {/* Flag-colour stripe that crosses the top of the screen on each page change */}
      <div key={pathname} className="boz-wipe" aria-hidden="true"><i /><i /><i /></div>
    </>
  );
}
