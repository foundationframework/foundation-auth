// Harness ports: deterministic, in-memory implementations of BrowserPort and friends.
// Used by the demo harness and the unit tests. No browser, no network, no randomness.

import { webcrypto } from 'node:crypto';

export function deterministicRandom(seed = 0x9e3779b9) {
  let s = seed >>> 0;
  return {
    bytes(n) {
      const out = new Uint8Array(n);
      for (let i = 0; i < n; i++) {
        s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
        out[i] = (s >>> 24) & 0xff;
      }
      return out;
    },
  };
}

/**
 * A real SHA-256 digest in base64url.
 *
 * The PKCE challenge is the SHA-256 of the verifier, so a digest that is not the real
 * SHA-256 produces an authorization request the realm would reject. The encoding is the
 * real base64url of the digest bytes — six bits per character, not one character per
 * byte.
 */
export function realDigest() {
  const subtle = webcrypto.subtle;
  return {
    async sha256Base64Url(input) {
      const bytes = new TextEncoder().encode(input);
      const digest = await subtle.digest('SHA-256', bytes);
      return Buffer.from(new Uint8Array(digest)).toString('base64url');
    },
  };
}

export class MemoryCookieJar {
  #store = new Map();
  get(name) { return this.#store.get(name) ?? null; }
  set(name, value) { this.#store.set(name, value); }
  remove(name) { this.#store.delete(name); }
  clear() { this.#store.clear(); }
}

export class MemoryStorage {
  #store = new Map();
  get(key) { return this.#store.get(key) ?? null; }
  set(key, value) { this.#store.set(key, value); }
  remove(key) { this.#store.delete(key); }
  clear() { this.#store.clear(); }
}

/**
 * The manifest shape `readAuthClientConfig` takes: the two allowlists are plain lists.
 */
export function baseManifest(overrides = {}) {
  return {
    issuer: 'https://auth.ottili.one/realms/ottili',
    clientId: 'ottili-platform-gateway',
    redirectUri: 'https://app.ottili.one/auth/callback',
    scopes: ['openid', 'profile', 'email'],
    authorizeEndpoint: 'https://auth.ottili.one/realms/ottili/protocol/openid-connect/authorize',
    tokenEndpoint: 'https://auth.ottili.one/realms/ottili/protocol/openid-connect/token',
    endSessionEndpoint: 'https://auth.ottili.one/realms/ottili/protocol/openid-connect/logout',
    backchannelLogoutPath: '/auth/backchannel-logout',
    returnToAllowlist: ['/dashboard', '/settings', '/'],
    postLogoutAllowlist: ['https://app.ottili.one/'],
    ...overrides,
  };
}

/**
 * The configuration the client consumes.
 *
 * The browser harness cannot import the built package by name (the page has no import
 * map), so the shape is spelled out here: the allowlists are `{ prefixes }` and
 * `{ uris }`, exactly as `readAuthClientConfig` produces them. The parity test
 * (`tests/foundation/client-auth/contract.test.mjs`) holds this file to that shape.
 */
export function baseConfig(overrides = {}) {
  const manifest = baseManifest(overrides);
  return {
    ...manifest,
    returnToAllowlist: { prefixes: manifest.returnToAllowlist },
    postLogoutAllowlist: { uris: manifest.postLogoutAllowlist },
    // The documented defaults of `readAuthClientConfig`, spelled out so the harness holds
    // the same shape as the factory. The parity test
    // (`tests/foundation/client-auth/contract.test.mjs`) fails when a default moves.
    clockSkewSeconds: 60,
    refreshCookieName: '__Host-ottili_refresh',
    csrfCookieName: 'ottili-csrf',
    csrfHeaderName: 'x-ottili-csrf',
    handoffParam: 'ottili_handoff',
    handoffTtlMs: 60 * 1000,
    authorizationRequestTtlMs: 10 * 60 * 1000,
  };
}

export function makeBrowserPort({ origin = 'https://app.ottili.one', nowIso = '2026-08-30T12:00:00.000Z' } = {}) {
  const navigations = [];
  return {
    location: { href: origin + '/dashboard', origin },
    navigate: (url) => { navigations.push(url); },
    cookie: new MemoryCookieJar(),
    storage: { local: new MemoryStorage(), session: new MemoryStorage() },
    clock: { nowIso: () => nowIso, nowMs: () => Date.parse(nowIso) },
    random: deterministicRandom(),
    digest: realDigest(),
    fetch: async () => { throw new Error('fetch not configured in harness'); },
    _navigations: navigations,
  };
}
