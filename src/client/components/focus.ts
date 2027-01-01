'use client';
// @ottili/foundation-auth — client component `./components/focus`
//
// Focus bookkeeping for the auth surfaces.
//
// The rule the surfaces follow: a surface that appears moves the focus into itself, and a
// surface that disappears gives the focus back to the control the user came from. A user
// who is told that their session is about to expire must not be left with the focus on the
// document body, and a user who dismissed a banner must not be dropped at the top of the
// page.
//
// The document is touched only inside these functions, never at module load, so the module
// stays SSR-safe.

/** The element that holds the focus right now, or `null` when there is none. */
export function activeElement(): HTMLElement | null {
  if (typeof document === 'undefined') return null;
  const element = document.activeElement;
  return element instanceof HTMLElement ? element : null;
}

/** Give the focus back to an element captured earlier. */
export function restoreFocus(element: HTMLElement | null): void {
  if (element === null || typeof document === 'undefined') return;
  if (!element.isConnected) return;
  element.focus();
}

/** The focusable elements inside a container, in the order they are tabbed to. */
export function focusableWithin(container: HTMLElement | null): HTMLElement[] {
  if (container === null) return [];
  const selector = [
    'a[href]',
    'button:not([disabled])',
    'input:not([disabled])',
    'select:not([disabled])',
    'textarea:not([disabled])',
    '[tabindex]:not([tabindex="-1"])',
  ].join(', ');
  return Array.from(container.querySelectorAll<HTMLElement>(selector));
}
