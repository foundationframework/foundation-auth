// @ottili/foundation-auth — subpath "./client/tokens"
//
// The design tokens the browser auth client consumes.
//
// The names are the Platform design system's, and every one of them is a custom property
// that `packages/foundation-ui/src/styles.css` defines. The client never inlines a colour,
// a space or a duration: it names a token and lets the design system decide.
//
// The vocabulary is the union of the tokens the components consume, grouped by axis.
// `tests/foundation/client-auth/contract.test.mjs` holds the two to each other: a token a
// component names that is not in this vocabulary, or a token in this vocabulary that the
// design system does not define, fails that test.
//
// SSR-safe: this file holds frozen data. It imports nothing and performs no side effect at
// import time.

export const AUTH_DESIGN_TOKENS = Object.freeze({
  /** The text, surface, border and fill roles the surfaces paint with. */
  colour: Object.freeze([
    '--ottili-color-text-primary',
    '--ottili-color-text-secondary',
    '--ottili-color-text-danger',
    '--ottili-color-text-inverse',
    '--ottili-color-surface-canvas',
    '--ottili-color-surface-raised',
    '--ottili-color-surface-overlay',
    '--ottili-color-surface-selected',
    '--ottili-color-border-subtle',
    '--ottili-color-border-default',
    '--ottili-color-border-danger',
    '--ottili-color-fill-neutral',
    '--ottili-color-fill-danger-subtle',
    '--ottili-color-focus-ring',
  ]),
  /** The spacing steps the surfaces lay themselves out with. */
  spacing: Object.freeze([
    '--ottili-space-tight',
    '--ottili-space-snug',
    '--ottili-space-base',
    '--ottili-space-page',
    '--ottili-space-touch-target',
  ]),
  /** The font and the type scale the surfaces write with. */
  typography: Object.freeze([
    '--ottili-font-sans',
    '--ottili-type-body-size',
    '--ottili-type-body-line',
    '--ottili-type-h2-size',
    '--ottili-type-h2-line',
    '--ottili-type-h3-size',
    '--ottili-type-h3-line',
  ]),
  /** The corner radii of the surfaces and of the controls. */
  radius: Object.freeze(['--ottili-radius-sm', '--ottili-radius-md']),
  /** The shadows of the raised surfaces and of the overlay. */
  elevation: Object.freeze(['--ottili-elevation-raised', '--ottili-elevation-overlay']),
  /** The stacking order of the surfaces. */
  layer: Object.freeze(['--ottili-zindex-modal']),
  /**
   * The motion axis is empty: the client adds no animation of its own. An interruption
   * appears at once, and the busy state of a button is its disabled state, so the host
   * application's `prefers-reduced-motion` handling has nothing to switch off here.
   */
  motion: Object.freeze([]),
  /**
   * Density is not a token of its own: the application root carries `data-ottili-density`
   * and the design system rewrites the space and the radius tokens with it. The group
   * names the ones this subpath consumes, so the density answer sits next to the others.
   */
  density: Object.freeze([
    '--ottili-space-tight',
    '--ottili-space-snug',
    '--ottili-space-base',
    '--ottili-space-page',
    '--ottili-space-touch-target',
    '--ottili-radius-sm',
    '--ottili-radius-md',
  ]),
});
