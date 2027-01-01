// @ottili/foundation-auth — subpath "./client/contract"
//
// The public contract surface of the browser auth client.
//
// This module is the single entry point of the contract: it re-exports the prop types
// (`./props.js`), the design token vocabulary (`./tokens.js`) and the component contracts
// (`./contracts.js`). The three files behind it are split by responsibility, so each stays
// readable; the public surface is this one.
//
// `docs/CONTRACT.md` is the prose form of the contract, and
// `tests/foundation/client-auth/contract.test.mjs` holds the two to each other.
//
// SSR-safe: this file re-exports only. It imports nothing that touches the browser and
// performs no side effect at import time.

export const MODULE_ID = 'ottili.foundation.auth/client/contract' as const;

export type {
  AuthShellStatus,
  AuthShellProps,
  AuthButtonVariant,
  AuthButtonProps,
  AuthHeadingProps,
  StepUpModalState,
  StepUpModalProps,
  IdleWarningProps,
  CrossTabBannerProps,
  PolicyErrorKind,
  PolicyErrorProps,
  CompanySummary,
  CompanySwitcherState,
  CompanySwitcherProps,
} from './props.js';

export { AUTH_DESIGN_TOKENS } from './tokens.js';

export type { KeyboardEntry, ComponentContract } from './contracts.js';
export { COMPONENT_CONTRACTS, COMPONENT_IDS, componentContract } from './contracts.js';
