// @ottili/foundation-auth — subpath "./client/oidc-redirect"
//
// The browser-side half of the authorization-code + PKCE flow.
//
// The verification order is the contract (RP §5.2): `state` first, because everything else in
// the callback is attacker-controllable until it has been shown to belong to a request this
// client started; then the provider's `error`; then `code`. A callback carrying an
// attacker-chosen `error` and no matching `state` is indistinguishable from a callback with a
// bad `state` — both end at step 1.
//
// The PKCE verifier and the state are persisted in session storage for the lifetime of the
// redirect, never in the cookie jar and never in localStorage. They are single-use.

import {
  AUTHORIZATION_REQUEST_TTL_MS,
  beginAuthorization,
  buildAuthorizationUrl,
  verifyCallback,
  type PkceRequest,
  type CallbackResult,
} from '../pkce.js';
import type { BrowserPort, AuthClientConfig } from './types.js';
import { STORAGE_KEYS } from './secure-storage.js';

export const MODULE_ID = 'ottili.foundation.auth/client/oidc-redirect' as const;

export interface BeginResult {
  readonly ok: true;
  readonly authorizeUrl: string;
  readonly request: PkceRequest;
}
export interface BeginFailure {
  readonly ok: false;
  readonly reason: 'return_target_not_allowlisted' | 'oidc_request_invalid';
}

/**
 * Begin an authorization request and persist the PKCE state for the redirect.
 *
 * The state is written to session storage *before* the browser navigates, so a refresh of the
// login page cannot resurrect a request the user already left.
 */
export async function beginAuthorizationFlow(
  config: AuthClientConfig,
  port: BrowserPort,
  input: { readonly returnTo?: string; readonly prompt?: string | null },
): Promise<BeginResult | BeginFailure> {
  let request: PkceRequest;
  try {
    request = await beginAuthorization({
      returnTo: input.returnTo ?? '/',
      allowedReturnPrefixes: config.returnToAllowlist.prefixes,
      random: port.random,
      digest: port.digest,
      nowIso: port.clock.nowIso(),
    });
  } catch (err) {
    // Fail-closed, never a silent default. A return target outside the allowlist is the one
    // documented failure; anything else while minting the PKCE request is a malformed client.
    if (err instanceof RangeError && /not allowlisted/u.test(err.message)) {
      return { ok: false, reason: 'return_target_not_allowlisted' };
    }
    return { ok: false, reason: 'oidc_request_invalid' };
  }
  persistPkceRequest(port.storage.session, request);
  const authorizeUrl = buildAuthorizationUrl({
    authorizeEndpoint: config.authorizeEndpoint,
    clientId: config.clientId,
    redirectUri: config.redirectUri,
    scopes: config.scopes,
    request,
  });
  return { ok: true, authorizeUrl, request };
}

export function persistPkceRequest(storage: { set(key: string, value: string): void }, request: PkceRequest): void {
  storage.set(STORAGE_KEYS.pkceState, request.state);
  storage.set(STORAGE_KEYS.pkceVerifier, request.verifier);
  storage.set(STORAGE_KEYS.pkceReturnTo, request.returnTo);
  storage.set(STORAGE_KEYS.pkceChallenge, request.challenge);
  storage.set(STORAGE_KEYS.pkceExpiresAt, request.createdAt);
}

export function readPkceRequest(storage: {
  get(key: string): string | null;
}): PkceRequest | null {
  const state = storage.get(STORAGE_KEYS.pkceState);
  const verifier = storage.get(STORAGE_KEYS.pkceVerifier);
  const returnTo = storage.get(STORAGE_KEYS.pkceReturnTo);
  const challenge = storage.get(STORAGE_KEYS.pkceChallenge);
  const createdAt = storage.get(STORAGE_KEYS.pkceExpiresAt);
  if (state === null || verifier === null || returnTo === null || challenge === null || createdAt === null) {
    return null;
  }
  return { state, verifier, challenge, challengeMethod: 'S256', returnTo, createdAt };
}

/**
 * Verify the callback. The order is the contract; this function does not reorder it.
 */
export function verifyCallbackResult(
  storage: { get(key: string): string | null; remove(key: string): void },
  search: string,
  nowIso: string,
): CallbackResult {
  const request = readPkceRequest(storage);
  if (request === null) return { ok: false, reason: 'state_missing' };
  const params = new URLSearchParams(search);
  const result = verifyCallback({
    request,
    params: {
      state: params.get('state') ?? undefined,
      code: params.get('code') ?? undefined,
      error: params.get('error') ?? undefined,
      error_description: params.get('error_description') ?? undefined,
    },
    nowIso,
  });
  // Single-use: the request is consumed whether or not verification succeeded, so a replayed
  // callback cannot be retried against a stale verifier.
  for (const key of [
    STORAGE_KEYS.pkceState,
    STORAGE_KEYS.pkceVerifier,
    STORAGE_KEYS.pkceReturnTo,
    STORAGE_KEYS.pkceChallenge,
    STORAGE_KEYS.pkceExpiresAt,
  ]) {
    storage.remove(key);
  }
  return result;
}

/** The one-time handoff code appended to the return target (RP §4.1, G7). */
export function appendHandoff(returnTo: string, handoff: string, param: string): string {
  const sep = returnTo.includes('?') ? '&' : '?';
  return `${returnTo}${sep}${param}=${encodeURIComponent(handoff)}`;
}
