// @ottili/foundation-auth — subpath "./session-cookie"
//
// Cookie attributes for browser session cookies: `__Host-` prefixed and `Secure` over HTTPS, a
// plain cookie over plain-HTTP dev so the browser actually stores and sends it.
//
// `__Host-` additionally forbids a `Domain` attribute, so the cookie cannot be widened to a
// sibling host, and requires `Secure`, which browsers refuse over plain HTTP — hence the plain
// cookie over HTTP. The same rules the Platform's own refresh cookie follows
// (`tooling/contracts/route-catalog.mjs`, `COOKIE_BINDING_POLICY`).

export interface SessionCookieAttributes {
  /** `__Host-` prefixed when `isHttps`, otherwise the product's cookie name as-is. */
  readonly name: string;
  readonly path: string;
  readonly httpOnly: boolean;
  readonly sameSite: 'Lax';
  readonly maxAge: number;
  readonly secure: boolean;
}

/**
 * The cookie attributes for one context: `__Host-` prefixed and `Secure`-only over HTTPS, plain
 * over HTTP, so the browser stores and sends the session cookie in both.
 *
 * `cookieName` is the product's own cookie name without the `__Host-` prefix. `ttlSeconds` is
 * the session lifetime in seconds.
 */
export function getSessionCookieAttributes(
  cookieName: string,
  isHttps: boolean,
  ttlSeconds: number,
): SessionCookieAttributes {
  return {
    name: isHttps ? `__Host-${cookieName}` : cookieName,
    path: '/',
    httpOnly: true,
    sameSite: 'Lax',
    maxAge: ttlSeconds,
    secure: isHttps,
  };
}
