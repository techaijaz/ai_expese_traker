import { useEffect } from 'react';

const FIELDS = 'input, textarea, select, [contenteditable="true"]';

/**
 * Keeps panels usable while a phone keyboard is open.
 *
 * Where the browser does not shrink the page for the keyboard (iPhone Safari, older Android), the
 * keyboard covers the bottom of the screen. This publishes how much it covers as `--kb-inset` so
 * bottom sheets can lift above it, and scrolls the field being typed in into the visible part.
 * Where the page does shrink (Chrome on Android, see the viewport tag), the inset stays 0.
 */
export const keyboardInset = (viewport, innerHeight) => (viewport ? Math.max(0, Math.round(innerHeight - viewport.height - viewport.offsetTop)) : 0);

export default function useKeyboardInset() {
  useEffect(() => {
    const viewport = window.visualViewport;
    const root = document.documentElement;
    const update = () => {
      const inset = keyboardInset(viewport, window.innerHeight);
      root.style.setProperty('--kb-inset', `${inset}px`);
      root.toggleAttribute('data-keyboard', inset > 0);
    };
    const reveal = (e) => {
      if (!(e.target instanceof Element) || !e.target.matches(FIELDS)) return;
      // Wait for the keyboard to finish opening, or the field is measured against the old screen
      setTimeout(() => e.target.scrollIntoView?.({ block: 'center', behavior: 'smooth' }), 300);
    };
    update();
    viewport?.addEventListener('resize', update);
    viewport?.addEventListener('scroll', update);
    document.addEventListener('focusin', reveal);
    return () => {
      viewport?.removeEventListener('resize', update);
      viewport?.removeEventListener('scroll', update);
      document.removeEventListener('focusin', reveal);
      root.style.removeProperty('--kb-inset');
      root.removeAttribute('data-keyboard');
    };
  }, []);
}
