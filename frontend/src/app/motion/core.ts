/**
 * Shared motion values — mirrored as CSS custom properties in
 * src/styles/motion.css. Change them in both places.
 */
export const EASE_OUT = 'cubic-bezier(0.16, 1, 0.3, 1)';
export const EASE_IN_OUT = 'cubic-bezier(0.65, 0, 0.35, 1)';

export const prefersReducedMotion = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Mouse or trackpad. False on phones and tablets, where hover effects don't apply. */
export const hasFinePointer = () =>
  window.matchMedia('(hover: hover) and (pointer: fine)').matches;

export const isSmallScreen = () => window.matchMedia('(max-width: 767px)').matches;
