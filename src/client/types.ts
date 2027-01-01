// @ottili/foundation-auth — subpath "./client/types"
//
// The contract the browser auth client is built on. Every capability this job delivers
// (OIDC redirect/handoff, refresh-cookie rotation, CSRF, step-up, company switch, 401/403
// handling, secure storage) is expressed here as a port or a config value, so the client is
// testable in a headless node process without a browser, a Keycloak or a cookie jar.
//
// SSR-safe by construction: this file imports nothing and touches nothing at module load.

/** Where the client may send the user after authentication (relative path prefixes). */
export interface ReturnToAllowlist {
  readonly prefixes: readonly string[];
}

/** One exact URI Keycloak may redirect to after logout, compared byte for byte (RP §9.1). */
export interface PostLogoutAllowlist {
  readonly uris: readonly string[];
}

export interface CookieAttrs {
  readonly httpOnly: boolean;
  readonly secure: boolean;
  readonly sameSite: 'Strict' | 'Lax';
  readonly path: string;
  readonly domain?: string;
  readonly maxAge?: number;
  readonly expires?: string;
}

export interface CookiePort {
  get(name: string): string | null;
  set(name: string, value: string, attrs: CookieAttrs): void;
  remove(name: string): void;
}

export interface NamespaceStorage {
  get(key: string): string | null;
  set(key: string, value: string): void;
  remove(key: string): void;
  clear(): void;
}

export interface StoragePort {
  readonly local: NamespaceStorage;
  readonly session: NamespaceStorage;
}

export interface ClockPort {
  readonly nowIso: () => string;
  readonly nowMs: () => number;
}

export interface FetchResponse {
  readonly status: number;
  readonly headers: Readonly<Record<string, string>>;
  json(): Promise<unknown>;
  text(): Promise<string>;
}

export interface FetchPort {
  fetch(input: string, init?: RequestInit): Promise<FetchResponse>;
}

export interface RandomPort {
  bytes(length: number): Uint8Array;
}

export interface DigestPort {
  sha256Base64Url(input: string): Promise<string>;
}

/**
 * Programmatic navigation. A port field, not a global: the client never reaches for
 * `window.location` itself, so a test records the URL instead of a browser navigating.
 */
export type NavigatePort = (url: string) => void;

/** Everything the client needs from the environment, so nothing reaches for a global. */
export interface BrowserPort {
  readonly location: { readonly href: string; readonly origin: string };
  readonly navigate: NavigatePort;
  readonly cookie: CookiePort;
  readonly storage: StoragePort;
  readonly clock: ClockPort;
  readonly random: RandomPort;
  readonly digest: DigestPort;
  readonly fetch: FetchPort;
}

export interface AuthClientConfig {
  readonly issuer: string;
  readonly clientId: string;
  readonly redirectUri: string;
  readonly scopes: readonly string[];
  readonly authorizeEndpoint: string;
  readonly tokenEndpoint: string;
  readonly endSessionEndpoint: string;
  readonly backchannelLogoutPath: string;
  readonly returnToAllowlist: ReturnToAllowlist;
  readonly postLogoutAllowlist: PostLogoutAllowlist;
  readonly clockSkewSeconds: number;
  readonly refreshCookieName: string;
  readonly csrfCookieName: string;
  readonly csrfHeaderName: string;
  readonly handoffParam: string;
  readonly handoffTtlMs: number;
  readonly authorizationRequestTtlMs: number;
}

export const MODULE_ID = 'ottili.foundation.auth/client/types' as const;
