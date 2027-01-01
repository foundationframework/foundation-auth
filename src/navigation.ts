// @ottili/foundation-auth — subpath "./navigation"
//
// Where the shell sends the user when the session cannot answer: sign-in, re-authentication,
// step-up, sign-out and the no-access page.
//
// Chapter 26 makes `auth.ottili.one` the sole canonical interactive auth domain and removes
// `login.ottili.one` from registries, route maps and documentation. That is enforced here rather
// than documented: the retired host throws, so a configuration that still names it fails at the
// first navigation instead of redirecting quietly for another year.

import { CANONICAL_AUTH_HOST, RETIRED_AUTH_HOST, resolveReturnTarget } from './pkce.js';
import {
  describeAuthBlock,
  planAuthReturn,
  type EnterpriseAuthState,
} from './enterprise-states.js';
import type { SessionState } from './session.js';
import { isTerminal } from './session.js';

export const MODULE_ID = 'ottili.foundation.auth/navigation' as const;

export type AuthDestination =
  | { readonly kind: 'stay' }
  | { readonly kind: 'sign_in'; readonly url: string }
  | { readonly kind: 'reauthenticate'; readonly url: string }
  | { readonly kind: 'step_up'; readonly url: string }
  /** One of the twelve §12.6 states is holding the session. Carries which one. */
  | { readonly kind: 'interrupted'; readonly url: string; readonly state: EnterpriseAuthState }
  | { readonly kind: 'signed_out'; readonly url: string }
  | { readonly kind: 'no_access'; readonly reasonKey: string };

export interface AuthOrigins {
  /** `https://auth.ottili.one` in every environment that is not a local fixture. */
  readonly authOrigin: string;
  readonly allowedReturnPrefixes: readonly string[];
}

function authUrl(origins: AuthOrigins, path: string, returnTo: string | null): string {
  const url = new URL(path, origins.authOrigin);
  if (url.protocol !== 'https:' && url.hostname !== 'localhost') {
    throw new RangeError('the auth origin must be https outside a local fixture');
  }
  if (url.hostname === RETIRED_AUTH_HOST) {
    throw new RangeError(`${RETIRED_AUTH_HOST} is retired; use ${CANONICAL_AUTH_HOST}`);
  }
  if (returnTo !== null) {
    const target = resolveReturnTarget(returnTo, origins.allowedReturnPrefixes);
    // A refused target is dropped rather than passed through. Sending the user to the auth
    // surface without a return path costs them one navigation; sending them with an unvalidated
    // one costs everyone an open redirect.
    if (target !== null) url.searchParams.set('return_to', target);
  }
  return url.toString();
}

/**
 * Where this session state should take the user.
 *
 * A pure function of the state, so the shell has one branch instead of a condition scattered
 * across a router, a fetch wrapper and three components — which is how the v1 dashboard could
 * retry a write during an expiry.
 */
export function destinationFor(state: SessionState, origins: AuthOrigins): AuthDestination {
  switch (state.status) {
    case 'active':
    case 'refreshing':
    case 'checking':
      return { kind: 'stay' };
    case 'unknown':
    case 'expired':
      return { kind: 'sign_in', url: authUrl(origins, '/sign-in', state.returnTo) };
    case 'reauthentication_required':
      return { kind: 'reauthenticate', url: authUrl(origins, '/reauthenticate', state.returnTo) };
    case 'step_up_required':
      return { kind: 'step_up', url: authUrl(origins, '/step-up', state.returnTo) };
    case 'interrupted': {
      // The machine keeps `interruption` non-null exactly when the status is `interrupted`, so
      // this is total. The fallback is unreachable; it exists so a hand-built state cannot
      // produce a URL with `state=undefined` in it.
      const blocked = state.interruption ?? 'account_suspended';
      // §12.6 decides whether the deep link survives the detour. Re-planning here is
      // idempotent — the machine already dropped what had to be dropped on the way in — and
      // keeps the guarantee true of the URL this function hands out, not only of the state it
      // came from.
      const returnTo = planAuthReturn(describeAuthBlock(blocked), state.returnTo);
      const url = authUrl(origins, `/enterprise-interruption?state=${blocked}`, returnTo);
      return { kind: 'interrupted', url, state: blocked };
    }
    case 'signed_out':
      return { kind: 'signed_out', url: authUrl(origins, '/signed-out', null) };
    case 'revoked':
      // Revocation is not an expiry, and offering a sign-in link for it is misleading: the
      // person may have had their access removed, and the honest surface says so.
      return {
        kind: 'no_access',
        reasonKey: `foundation.auth.revoked.${state.terminalReason ?? 'unknown'}`,
      };
  }
}

/** Whether the shell should stop rendering product content entirely. */
export function requiresInterstitial(state: SessionState): boolean {
  return (
    isTerminal(state.status) ||
    state.status === 'reauthentication_required' ||
    state.status === 'step_up_required' ||
    state.status === 'interrupted'
  );
}
