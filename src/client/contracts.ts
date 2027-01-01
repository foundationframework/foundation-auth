// @ottili/foundation-auth — subpath "./client/contracts"
//
// The machine-readable contract of the browser auth client's components.
//
// Every component of this subpath is described exactly once: its public props, its states,
// its keyboard map, its ARIA contract, the design tokens it consumes and the i18n keys it
// renders. The table itself lives in `./contract-data.js`, the shape of an entry lives
// here, and `docs/CONTRACT.md` is the prose form of the whole thing.
// `tests/foundation/client-auth/contract.test.mjs` holds the three to each other — a
// component without a contract entry, a contract entry without a keyboard map, or a
// document that names an export the barrel does not have, fails that test.
//
// SSR-safe: this file holds types and frozen data. It imports nothing that touches the
// browser and performs no side effect at import time.

import { CONTRACTS } from './contract-data.js';

/** One entry of a keyboard map. */
export interface KeyboardEntry {
  /** The keys, in the notation of the contract: `Enter`, `Space`, `↑`, `↓`, `←`, `→`, `Esc`, `Tab`, `Home`, `End`. */
  readonly keys: readonly string[];
  /** What the keys do. */
  readonly action: string;
}

/** The contract of one component. */
export interface ComponentContract {
  /** The component's name, as exported. */
  readonly id: string;
  /**
   * Whether the component is interactive. An interactive component has states, a focus
   * order and a keyboard map; a static one (a heading) has none of them and says so.
   */
  readonly interactive: boolean;
  /** The WAI-ARIA role the component's root carries, if any. */
  readonly role: string | null;
  /** Every state the component renders. A state that is not listed does not exist. */
  readonly states: readonly string[];
  /** The complete keyboard map. */
  readonly keyboard: readonly KeyboardEntry[];
  /** The order in which the focus moves through the component's controls. */
  readonly focusOrder: readonly string[];
  /** Where the focus goes when the component appears and when it disappears. */
  readonly focus: { readonly onOpen: string; readonly onClose: string };
  /** The live regions the component renders, with their politeness. */
  readonly liveRegions: readonly { readonly purpose: string; readonly politeness: 'polite' | 'assertive' }[];
  /** The ARIA attributes the component sets. */
  readonly aria: readonly string[];
  /** The design tokens the component consumes. */
  readonly tokens: readonly string[];
  /** The catalogue keys the component renders. */
  readonly i18nKeys: readonly string[];
  /** The minimum size of every interactive target, in CSS pixels (WCAG 2.2 AA). */
  readonly minTargetPx: number;
  /** How the component behaves in forced colours mode. */
  readonly forcedColours: string;
  /** How the component behaves when the user asked for reduced motion. */
  readonly reducedMotion: string;
  /** How the component behaves in a right-to-left locale. */
  readonly rtl: string;
  /** The public props. */
  readonly props: readonly string[];
  /** The props the caller owns (controlled). */
  readonly controlled: readonly string[];
  /** The props the component owns (uncontrolled). */
  readonly uncontrolled: readonly string[];
  /** The default value of every prop that has one. */
  readonly defaults: Readonly<Record<string, string>>;
  /** The events the component emits. */
  readonly events: readonly string[];
  /** The composition slots the component accepts. */
  readonly slots: readonly string[];
  /** The refs the component exposes. */
  readonly refs: readonly string[];
}

/** The contract of every component of this subpath. */
export const COMPONENT_CONTRACTS: Readonly<Record<string, ComponentContract>> = Object.freeze(CONTRACTS);

/** The names of the components this subpath owns. */
export const COMPONENT_IDS: readonly string[] = Object.freeze(Object.keys(CONTRACTS).sort());

/** The contract of one component, or `undefined` when the name is not one of ours. */
export function componentContract(id: string): ComponentContract | undefined {
  return COMPONENT_CONTRACTS[id];
}
