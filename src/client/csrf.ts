// @ottili/foundation-auth — subpath "./client/csrf"
//
// CSRF protection for the refresh and the stateful mutations the client performs.
//
// The cookie is `SameSite=Lax`, so a cross-site POST cannot carry it. That is the primary
// defence and it is why this module exists: the double-submit cookie is the *backstop* for the
// case where SameSite is stripped by a browser or a proxy, and it is checked on every stateful
// request the client makes, not on the ones that look dangerous. A CSRF check applied only to
// mutations is a check an attacker can route around by making the request look like a read.
//
// The cookie value is generated through the injected randomness port so a predictable token is
// not a token. It is rotated on every stateful response.

import type { CookieAttrs, CookiePort, RandomPort } from './types.js';

export const MODULE_ID = 'ottili.foundation.auth/client/csrf' as const;

export interface CsrfState {
  readonly token: string;
  readonly issuedAt: string;
}

export interface CsrfCheck {
  readonly ok: boolean;
  readonly reason?: 'csrf_missing' | 'csrf_mismatch';
}

/**
 * Mint a CSRF token.
 */
export function mintCsrfToken(random: RandomPort, nowIso: string): CsrfState {
  return {
    token: base64Url(random.bytes(32)),
    issuedAt: nowIso,
  }
}

/**
 * Write the CSRF cookie. The cookie is `httpOnly` and `SameSite=Lax`; it is **not** `Secure`
 * on a plain-http development origin, because a browser will not send a `Secure` cookie over
// http and the client would then appear to be making unauthenticated requests.
 */
export function setCsrfCookie(
  cookie: CookiePort,
  name: string,
  state: CsrfState,
  attrs: { readonly isLoopback: boolean; readonly path: string; readonly maxAgeSeconds?: number },
): void {
  const secure = !attrs.isLoopback;
  const attrs2: { httpOnly: boolean; secure: boolean; sameSite: 'Lax'; path: string; maxAge?: number } = {
    httpOnly: true,
    secure,
    sameSite: 'Lax',
    path: attrs.path,
  };
  if (attrs.maxAgeSeconds !== undefined) attrs2.maxAge = attrs.maxAgeSeconds;
  cookie.set(name, state.token, attrs2);
}

/**
 * Check a stateful request. The header must carry the same value the cookie carries, byte
 * for byte. A missing header is a refusal, not a pass: a request that simply did not set the
 * header is indistinguishable from one an attacker stripped it from.
 */
export function checkCsrf(
  cookie: CookiePort,
  headerName: string,
  headerValue: string | null,
  cookieName: string,
): CsrfCheck {
  const cookieValue = cookie.get(cookieName);
  if (cookieValue === null) return { ok: false, reason: 'csrf_missing' };
  if (headerValue === null) return { ok: false, reason: 'csrf_missing' };
  if (!constantTimeEquals(cookieValue, headerValue)) {
    return { ok: false, reason: 'csrf_mismatch' };
  }
  return { ok: true };
}

function constantTimeEquals(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let out = 0;
  for (let i = 0; i < a.length; i++) out |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return out === 0;
}

function base64Url(bytes: Uint8Array): string {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  let out = '';
  for (const byte of bytes) out += alphabet[byte % 64];
  return out;
}
