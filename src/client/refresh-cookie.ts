// @ottili/foundation-auth — subpath "./client/refresh-cookie"
//
// Refresh-cookie rotation. The refresh token lives in an `httpOnly; Secure; SameSite=Strict`
// cookie named `__Host-ottili_refresh`. The `__Host-` prefix is not cosmetic: it forces
// `Secure` and a top-level path, so the cookie cannot be set on a sub-path or over http, and
// a stolen cookie from a compromised sub-path is worthless.
//
// Rotation is the point. Every refresh response rotates the token, and the old value is
// refused. A refresh that resolves after a sign-out presents a stale generation and is denied
// by the server; the client's job is to stop replaying it and to surface the refusal rather
// than retrying into a dead session.

import type { CookieAttrs, CookiePort } from './types.js';

export const MODULE_ID = 'ottili.foundation.auth/client/refresh-cookie' as const;

export interface RefreshCookieBinding {
  readonly name: string;
  readonly value: string;
  readonly attrs: CookieAttrs;
}

/**
 * Build the cookie binding for a refresh token.
 *
 * `__Host-` forces `Secure` and `Path=/`. On a loopback development origin plain http is the
// only thing a browser will offer, so the binding is refused there rather than silently
// downgraded: a refresh cookie over http is a token in transit.
 */
function buildRefreshCookieAttrs(maxAge?: number): CookieAttrs {
  const attrs: CookieAttrs = {
    httpOnly: true,
    secure: true,
    sameSite: 'Strict',
    path: '/',
  };
  if (maxAge !== undefined) (attrs as { maxAge?: number }).maxAge = maxAge;
  return attrs;
}

export function bindRefreshCookie(input: {
  readonly name: string;
  readonly value: string;
  readonly isLoopback: boolean;
  readonly path?: string;
  readonly maxAgeSeconds?: number;
}): RefreshCookieBinding {
  if (!input.name.startsWith('__Host-')) {
    throw new RangeError(`the refresh cookie must carry the __Host- prefix: ${input.name}`);
  }
  if (input.isLoopback) {
    throw new RangeError('a __Host- refresh cookie cannot be set on a loopback http origin');
  }
  return {
    name: input.name,
    value: input.value,
    attrs: buildRefreshCookieAttrs(input.maxAgeSeconds),
  };
}

/** Read the refresh cookie, or null when there is none. */
export function readRefreshCookie(cookie: CookiePort, name: string): string | null {
  return cookie.get(name);
}

/** Rotate: write the new binding and drop the old one. */
export function rotateRefreshCookie(
  cookie: CookiePort,
  binding: RefreshCookieBinding,
): void {
  cookie.set(binding.name, binding.value, binding.attrs);
}

/** Drop the refresh cookie on sign-out. */
export function clearRefreshCookie(cookie: CookiePort, name: string): void {
  cookie.remove(name);
}
