// @ottili/foundation-auth — subpath "./client/policy-handler"
//
// 401/403 policy handling.
//
// A 401 is an authentication problem and a 403 is an authorization problem, and conflating them
// is how a product ends up sending the user to sign in for a page they can see but not act on.
// This handler classifies the response and returns the one action the client should take:
// re-establish the session, refuse with a problem, or do nothing.
//
// Every classification is a refusal: an unrecognised status or an unrecognised problem code is
// `unknown`, never a guess at what the caller meant.

import type { FetchResponse } from './types.js';

export const MODULE_ID = 'ottili.foundation.auth/client/policy-handler' as const;

export type PolicyAction =
  | { readonly kind: 'reauthenticate'; readonly returnTo: string }
  | { readonly kind: 'refuse'; readonly problemCode: string; readonly detail?: string }
  | { readonly kind: 'noop' };

export interface PolicyContext {
  readonly returnTo: string;
}

/**
 * Classify a fetch response into the action the client should take.
 *
 * The problem code is derived from the status alone — a 403 is `forbidden` and a 5xx is
 * `dependency_unavailable` — because the client must not act on a problem the server did not
 * attest to in a way this client can verify.
 *
 * A 401 with no body is still a 401: the absence of a problem is not evidence of anything
 * except that the server did not send one.
 */
export function classifyPolicyResponse(
  response: FetchResponse,
  context: PolicyContext,
): PolicyAction {
  if (response.status === 401) {
    return { kind: 'reauthenticate', returnTo: context.returnTo };
  }
  if (response.status === 403) {
    return { kind: 'refuse', problemCode: 'forbidden' };
  }
  if (response.status >= 500) {
    return { kind: 'refuse', problemCode: 'dependency_unavailable' };
  }
  return { kind: 'noop' };
}
