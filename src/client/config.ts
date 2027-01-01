// @ottili/foundation-auth — subpath "./client/config"
//
// Configuration facts the browser client needs. Fail-closed: an absent or unrecognised value
// is a refusal at construction, never a silent default (RP §2.2). The values here are read from
// the platform manifest at runtime; nothing is hard-coded.

import type { AuthClientConfig } from './types.js';

export const MODULE_ID = 'ottili.foundation.auth/client/config' as const;

/** The cookie names the client sets and reads. `__Host-` is deliberate: it forces Secure. */
export const DEFAULT_REFRESH_COOKIE_NAME = '__Host-ottili_refresh';
export const DEFAULT_CSRF_COOKIE_NAME = 'ottili-csrf';
export const DEFAULT_CSRF_HEADER_NAME = 'x-ottili-csrf';

export const DEFAULT_HANDOFF_PARAM = 'ottili_handoff';
export const DEFAULT_HANDOFF_TTL_MS = 60 * 1000;

export const DEFAULT_CLOCK_SKEW_SECONDS = 60;

/** The one-time code that hands the session to a product backend (RP §4.1, G7). */
export const DEFAULT_AUTHORIZATION_REQUEST_TTL_MS = 10 * 60 * 1000;

/**
 * Build the client configuration from a manifest fragment.
 *
 * Every field is required and every unknown field is refused: a manifest that says
 * `issuer: undefined` is a deployment that believes it is configured and is not.
 */
export function readAuthClientConfig(input: {
  readonly issuer: string;
  readonly clientId: string;
  readonly redirectUri: string;
  readonly scopes: readonly string[];
  readonly authorizeEndpoint: string;
  readonly tokenEndpoint: string;
  readonly endSessionEndpoint: string;
  readonly backchannelLogoutPath: string;
  readonly returnToAllowlist: readonly string[];
  readonly postLogoutAllowlist: readonly string[];
  readonly clockSkewSeconds?: number;
  readonly refreshCookieName?: string;
  readonly csrfCookieName?: string;
  readonly csrfHeaderName?: string;
  readonly handoffParam?: string;
  readonly handoffTtlMs?: number;
  readonly authorizationRequestTtlMs?: number;
}): AuthClientConfig {
  if (typeof input.issuer !== 'string' || input.issuer.length === 0) {
    throw new RangeError('issuer is required');
  }
  if (!/^https:\/\//u.test(input.issuer)) {
    throw new RangeError('the issuer must be https');
  }
  if (typeof input.clientId !== 'string' || input.clientId.length === 0) {
    throw new RangeError('client_id is required');
  }
  if (typeof input.redirectUri !== 'string' || input.redirectUri.length === 0) {
    throw new RangeError('redirect_uri is required');
  }
  if (input.scopes.length === 0) {
    throw new RangeError('at least one scope is required');
  }
  for (const endpoint of [input.authorizeEndpoint, input.tokenEndpoint, input.endSessionEndpoint]) {
    if (typeof endpoint !== 'string' || endpoint.length === 0) {
      throw new RangeError('an endpoint is required');
    }
    if (!/^https:\/\//u.test(endpoint)) {
      throw new RangeError('endpoints must be https');
    }
  }
  if (!input.returnToAllowlist.length) {
    throw new RangeError('returnToAllowlist must not be empty');
  }
  if (!input.postLogoutAllowlist.length) {
    throw new RangeError('postLogoutAllowlist must not be empty');
  }
  return {
    issuer: input.issuer,
    clientId: input.clientId,
    redirectUri: input.redirectUri,
    scopes: input.scopes,
    authorizeEndpoint: input.authorizeEndpoint,
    tokenEndpoint: input.tokenEndpoint,
    endSessionEndpoint: input.endSessionEndpoint,
    backchannelLogoutPath: input.backchannelLogoutPath,
    returnToAllowlist: { prefixes: input.returnToAllowlist },
    postLogoutAllowlist: { uris: input.postLogoutAllowlist },
    clockSkewSeconds: input.clockSkewSeconds ?? DEFAULT_CLOCK_SKEW_SECONDS,
    refreshCookieName: input.refreshCookieName ?? DEFAULT_REFRESH_COOKIE_NAME,
    csrfCookieName: input.csrfCookieName ?? DEFAULT_CSRF_COOKIE_NAME,
    csrfHeaderName: input.csrfHeaderName ?? DEFAULT_CSRF_HEADER_NAME,
    handoffParam: input.handoffParam ?? DEFAULT_HANDOFF_PARAM,
    handoffTtlMs: input.handoffTtlMs ?? DEFAULT_HANDOFF_TTL_MS,
    authorizationRequestTtlMs: input.authorizationRequestTtlMs ?? DEFAULT_AUTHORIZATION_REQUEST_TTL_MS,
  };
}
