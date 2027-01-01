// @ottili/foundation-auth — subpath "./client/refresh"
//
// Refresh-cookie rotation, driven by the session machine.
//
// A refresh is attempted while one can still succeed (`REFRESH_LEAD_TIME_MS` before expiry),
// it carries the generation the session currently holds, and the response rotates the cookie.
// Beyond `MAX_REFRESH_ATTEMPTS` consecutive failures the client stops retrying: backing off
// against a dead refresh token is not a thing that eventually starts working.
//
// The refresh token is read from the cookie jar and sent as a cookie, never as a bearer
// header — a bearer header would make the cookie a token in a form that is trivially
// copy-pasteable, and the cookie is `__Host-` precisely so it cannot be read by script.

import type { BrowserPort, AuthClientConfig } from './types.js';
import type { SessionState, SessionEvent } from '../session.js';
import {
  applySessionEvent,
  isTerminal,
  MAX_REFRESH_ATTEMPTS,
  refreshBackoffMs,
  REFRESH_LEAD_TIME_MS,
} from '../session.js';
import { readRefreshCookie, rotateRefreshCookie, clearRefreshCookie } from './refresh-cookie.js';
import { checkCsrf, mintCsrfToken, setCsrfCookie } from './csrf.js';

export const MODULE_ID = 'ottili.foundation.auth/client/refresh' as const;

export interface RefreshOutcome {
  readonly applied: SessionState;
  readonly event: SessionEvent | null;
  readonly rotated: boolean;
}

export interface RefreshRequest {
  readonly nowIso: string;
}

/**
 * Decide whether a refresh should be attempted right now.
 */
export function shouldRefresh(state: SessionState, nowIso: string): boolean {
  if (isTerminal(state.status) || state.status === 'refreshing') return false;
  if (state.status !== 'active') return false;
  if (state.refreshFailures >= MAX_REFRESH_ATTEMPTS) return false;
  const expiry = Date.parse(state.expiresAt ?? '');
  const now = Date.parse(nowIso);
  if (Number.isNaN(expiry) || Number.isNaN(now)) return false;
  return expiry - now <= REFRESH_LEAD_TIME_MS;
}

/**
 * Build the request the refresh makes to the server: the refresh cookie plus the CSRF
 * double-submit header. A stateful request with no CSRF header is refused, not honoured.
 */
export function buildRefreshRequest(
  config: AuthClientConfig,
  port: BrowserPort,
  state: SessionState,
): { readonly headers: Record<string, string>; readonly cookie: string } | null {
  const refresh = readRefreshCookie(port.cookie, config.refreshCookieName);
  if (refresh === null) return null;
  const csrf = mintCsrfToken(port.random, port.clock.nowIso());
  setCsrfCookie(port.cookie, config.csrfCookieName, csrf, {
    isLoopback: isLoopbackOrigin(port.location.origin),
    path: '/',
    maxAgeSeconds: 3600,
  });
  return {
    headers: {
      'content-type': 'application/json',
      [config.csrfHeaderName]: csrf.token,
      cookie: `${config.refreshCookieName}=${refresh}`,
    },
    cookie: refresh,
  };
}

/**
 * Apply the server's response to the session machine.
 *
// A refresh that resolves against a session that has since been terminated is refused by the
// machine, which is the whole point of the generation fence. The cookie is rotated only when
// the refresh succeeded, so a refused refresh does not hand the old token back.
 */
export function applyRefreshResponse(
  state: SessionState,
  response: { readonly status: number },
  presentedGeneration: number,
  nowIso: string,
  expiresAt: string,
  assuranceLevel?: number,
): RefreshOutcome {
  if (response.status === 200 || response.status === 204) {
    const event: SessionEvent = {
      type: 'refresh_succeeded',
      presentedGeneration,
      generation: state.generation + 1,
      expiresAt,
      ...(assuranceLevel === undefined ? {} : { assuranceLevel }),
    };
    return { applied: applySessionEvent(state, event).state, event, rotated: true };
  }
  const event: SessionEvent = {
    type: 'refresh_failed',
    presentedGeneration,
    retryable: response.status !== 401,
  };
  return { applied: applySessionEvent(state, event).state, event, rotated: false };
}

/** Backoff before the next refresh attempt, in milliseconds. */
export function nextRefreshDelay(state: SessionState): number {
  return refreshBackoffMs(state.refreshFailures);
}

function isLoopbackOrigin(origin: string): boolean {
  try {
    const host = new URL(origin).hostname;
    return /^(127\.[0-9.]+|localhost|\[::1\]|::1)$/u.test(host);
  } catch {
    return false;
  }
}
