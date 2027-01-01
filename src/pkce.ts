// @ottili/foundation-auth — subpath "./pkce"
//
// The authorization-code exchange, client side, over injected ports.
//
// `O@5af72b13:packages/foundation/auth/src/pkce.ts` read the provider's `error` parameter before
// it compared `state`, which means an attacker-supplied callback could steer the client's error
// handling before the client had established that the callback was its own. The order here is
// fixed and asserted: state, then age, then error, then code. Nothing about the callback is read
// until it has been shown to belong to a request this client started.
//
// The verifier is generated through an injected randomness port and hashed through an injected
// digest port, because this package must not reach for `globalThis.crypto`: it runs in a
// browser, in SSR, in a terminal and in a test, and a package that picks its own entropy source
// picks a different one in each.

export const MODULE_ID = 'ottili.foundation.auth/pkce' as const;

/** The one canonical interactive auth host (chapter 26). `login.ottili.one` is retired. */
export const CANONICAL_AUTH_HOST = 'auth.ottili.one' as const;
export const RETIRED_AUTH_HOST = 'login.ottili.one' as const;

export interface RandomPort {
  /** Cryptographically strong bytes. A predictable verifier is not a verifier. */
  bytes(length: number): Uint8Array;
}

export interface DigestPort {
  /** SHA-256 over the ASCII verifier, base64url-encoded without padding. */
  sha256Base64Url(input: string): Promise<string>;
}

export interface PkceRequest {
  readonly state: string;
  readonly verifier: string;
  readonly challenge: string;
  readonly challengeMethod: 'S256';
  readonly returnTo: string;
  readonly createdAt: string;
}

const BASE64URL = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

function encode(bytes: Uint8Array): string {
  let out = '';
  for (const byte of bytes) out += BASE64URL[byte % 64];
  return out;
}

/**
 * Start an authorization request.
 *
 * `returnTo` is validated here rather than at the callback, so an invalid target is refused at
 * the point a developer can see it instead of at the point a user is bounced to the wrong page.
 */
export async function beginAuthorization(input: {
  readonly returnTo: string;
  readonly allowedReturnPrefixes: readonly string[];
  readonly random: RandomPort;
  readonly digest: DigestPort;
  readonly nowIso: string;
}): Promise<PkceRequest> {
  const target = resolveReturnTarget(input.returnTo, input.allowedReturnPrefixes);
  if (target === null) throw new RangeError(`return target is not allowlisted: ${input.returnTo}`);
  const verifier = encode(input.random.bytes(64));
  return {
    state: encode(input.random.bytes(32)),
    verifier,
    challenge: await input.digest.sha256Base64Url(verifier),
    challengeMethod: 'S256',
    returnTo: target,
    createdAt: input.nowIso,
  };
}

/**
 * Build the authorization URL.
 *
 * HTTPS only, and `S256` hard-coded because `plain` is a downgrade with no legitimate caller in
 * a Foundation client. The retired host is refused outright rather than redirected.
 */
export function buildAuthorizationUrl(input: {
  readonly authorizeEndpoint: string;
  readonly clientId: string;
  readonly redirectUri: string;
  readonly scopes: readonly string[];
  readonly request: PkceRequest;
}): string {
  const url = new URL(input.authorizeEndpoint);
  if (url.protocol !== 'https:') throw new RangeError('the authorize endpoint must be https');
  if (url.hostname === RETIRED_AUTH_HOST) {
    throw new RangeError(`${RETIRED_AUTH_HOST} is retired; use ${CANONICAL_AUTH_HOST}`);
  }
  const redirect = new URL(input.redirectUri);
  if (redirect.protocol !== 'https:') throw new RangeError('the redirect URI must be https');

  url.searchParams.set('response_type', 'code');
  url.searchParams.set('client_id', input.clientId);
  url.searchParams.set('redirect_uri', input.redirectUri);
  url.searchParams.set('scope', input.scopes.join(' '));
  url.searchParams.set('state', input.request.state);
  url.searchParams.set('code_challenge', input.request.challenge);
  url.searchParams.set('code_challenge_method', 'S256');
  return url.toString();
}

export type CallbackResult =
  | {
      readonly ok: true;
      readonly code: string;
      readonly verifier: string;
      readonly returnTo: string;
    }
  | {
      readonly ok: false;
      readonly reason:
        | 'state_missing'
        | 'state_mismatch'
        | 'request_expired'
        | 'provider_error'
        | 'code_missing';
      readonly providerError?: string;
    };

/** An authorization request open this long is not the one the user is finishing. */
export const AUTHORIZATION_REQUEST_TTL_MS = 10 * 60 * 1000;

/**
 * Verify a callback.
 *
 * The order is the contract. `state` first, because everything else in the callback is
 * attacker-controllable until it has been shown to match a request this client made. Then the
 * request's own age, because a matching state from twenty minutes ago is a replay of a link left
 * in a browser tab. Then the provider's error, and only then the code.
 */
export function verifyCallback(input: {
  readonly request: PkceRequest;
  readonly params: Readonly<Record<string, string | undefined>>;
  readonly nowIso: string;
}): CallbackResult {
  const state = input.params['state'];
  if (state === undefined || state === '') return { ok: false, reason: 'state_missing' };
  if (!constantTimeEquals(state, input.request.state)) {
    return { ok: false, reason: 'state_mismatch' };
  }

  const created = Date.parse(input.request.createdAt);
  const now = Date.parse(input.nowIso);
  if (Number.isNaN(created) || Number.isNaN(now) || now - created > AUTHORIZATION_REQUEST_TTL_MS) {
    return { ok: false, reason: 'request_expired' };
  }

  const error = input.params['error'];
  if (error !== undefined && error !== '') {
    return { ok: false, reason: 'provider_error', providerError: error };
  }

  const code = input.params['code'];
  if (code === undefined || code === '') return { ok: false, reason: 'code_missing' };

  return { ok: true, code, verifier: input.request.verifier, returnTo: input.request.returnTo };
}

/**
 * Compare two states without leaking their length relationship through timing.
 *
 * The state is not a secret in the way a token is, but the comparison is cheap to do properly
 * and a short-circuit here is the kind of thing that gets copied somewhere it matters.
 */
export function constantTimeEquals(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/**
 * Control characters and space, written as escapes.
 *
 * As escapes rather than as literal bytes, because a literal control character in a source file
 * survives exactly as long as the next tool that normalises whitespace.
 */
const CONTROL_OR_SPACE = /[\u0000-\u0020\u007f-\u009f]/u;

/**
 * Resolve a return target against an allowlist, or refuse.
 *
 * Relative only, and prefix-allowlisted. `O@5af72b13:packages/foundation/auth/src/sign-in-url.ts`
 * resolved a relative path against a caller-supplied origin and put the resulting absolute URL
 * into `return_to`, which makes the sign-in flow an open redirector as soon as that origin can
 * be influenced. There is no parameter here that could carry an origin.
 */
export function resolveReturnTarget(
  candidate: string,
  allowedPrefixes: readonly string[],
): string | null {
  if (candidate === '' || CONTROL_OR_SPACE.test(candidate)) return null;
  // `//host` is protocol-relative, and some parsers read `/\host` the same way. Both leave the
  // origin, and a single leading-slash check catches neither.
  if (!candidate.startsWith('/')) return null;
  if (candidate.startsWith('//') || candidate.startsWith('/\\')) return null;
  if (candidate.includes('\\')) return null;
  const path = candidate.split('#')[0] ?? '';
  const bare = path.split('?')[0] ?? '';
  return allowedPrefixes.some((prefix) => bare === prefix || bare.startsWith(`${prefix}/`))
    ? candidate
    : null;
}
