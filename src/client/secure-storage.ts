// @ottili/foundation-auth — subpath "./client/secure-storage"
//
// Secure-storage rules for the browser auth client.
//
// A refresh cookie is a bearer token, so it never travels in a URL, a `Referer` header, a
// service-worker cache or a server access log. It lives in an `httpOnly` cookie the browser
// alone can read, and the client never serialises it into `localStorage` or a `sessionStorage`
// key. This module is the single place a token may be persisted, and the implementations
// below are the only ones the client is allowed to construct.
//
// SSR-safe: this file imports nothing and touches nothing at module load.

import type { NamespaceStorage, StoragePort } from './types.js';

export const MODULE_ID = 'ottili.foundation.auth/client/secure-storage' as const;

/** The only key names the client may use. An unknown name is a refusal, never a write. */
export const STORAGE_KEYS = Object.freeze({
  pkceState: 'ottili.pkce.state',
  pkceVerifier: 'ottili.pkce.verifier',
  pkceReturnTo: 'ottili.pkce.return_to',
  pkceChallenge: 'ottili.pkce.challenge',
  pkceExpiresAt: 'ottili.pkce.expires_at',
  stepUpChallenge: 'ottili.stepup.challenge',
  stepUpReturnTo: 'ottili.stepup.return_to',
  companyScope: 'ottili.company.scope',
} as const);

export type StorageKey = (typeof STORAGE_KEYS)[keyof typeof STORAGE_KEYS];

const ALLOWED_KEYS: ReadonlySet<string> = new Set<string>(Object.values(STORAGE_KEYS));

/**
 * A namespaced, key-allowlisted storage. The allowlist is the rule: a caller that reaches for
 * a key not in it is refused at the call site, which is where the mistake is visible, rather
 * than at the point a value is silently dropped or, worse, written under a made-up name.
 */
export class NamespacedStorage implements NamespaceStorage {
  readonly #namespace: string;
  readonly #source: Storage;

  constructor(namespace: string, source: Storage) {
    this.#namespace = namespace;
    this.#source = source;
  }

  #key(key: string): string {
    if (!ALLOWED_KEYS.has(key)) {
      throw new RangeError(`storage key is not allowlisted: ${key}`);
    }
    return `${this.#namespace}::${key}`;
  }

  get(key: string): string | null {
    return this.#source.getItem(this.#key(key));
  }
  set(key: string, value: string): void {
    this.#source.setItem(this.#key(key), value);
  }
  remove(key: string): void {
    this.#source.removeItem(this.#key(key));
  }
  clear(): void {
    for (const key of Object.values(STORAGE_KEYS)) {
      this.#source.removeItem(this.#key(key));
    }
  }
}

/**
 * The in-memory implementation used by tests and SSR. It is not a security boundary — it is
 * the same interface, so a test exercises the client code rather than a mock of it.
 */
export class MemoryStorage implements NamespaceStorage {
  readonly #store = new Map<string, string>();

  get(key: string): string | null {
    return this.#store.get(key) ?? null;
  }
  set(key: string, value: string): void {
    this.#store.set(key, value);
  }
  remove(key: string): void {
    this.#store.delete(key);
  }
  clear(): void {
    this.#store.clear();
  }
}

/**
 * Build a storage port for the browser.
 *
 * The local half is deliberately a `MemoryStorage` rather than a wrapper around the real
 * `localStorage`: the refresh cookie is a bearer token and must never be persisted in a
 * long-lived, script-readable store, so the client is given no long-lived script-readable
 * store at all. Session storage is short-lived and script-readable, which is what the PKCE
 * state and the step-up challenge need for the lifetime of one redirect.
 */
export function createBrowserStoragePort(namespace: string): StoragePort {
  const local = new MemoryStorage();
  const session = new NamespacedStorage(namespace, globalThis.sessionStorage);
  return { local, session };
}

/** The test/SSR storage port: both halves are in-memory. */
export function createMemoryStoragePort(): StoragePort {
  return { local: new MemoryStorage(), session: new MemoryStorage() };
}
