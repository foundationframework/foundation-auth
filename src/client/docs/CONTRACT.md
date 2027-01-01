# Client contract — `@ottili/foundation-auth` subpath `./client`

**Job** PLT-W1-54 · **Status** contract of record · **Audience** component reviewers,
accessibility auditors, i18n reviewers, platform integrators

This document is the contract for every public surface in
`packages/foundation-auth/src/client`. The machine-readable form of the component part is
the `./client/contract` module: `props.ts` holds the prop types, `tokens.ts` the design
token vocabulary, `contracts.ts` the shape of a contract entry and `contract-data.ts` the
table of the entries, and `contract.ts` is the one entry point that re-exports them. This
document and those files describe the same thing, and
`tests/foundation/client-auth/contract.test.mjs` fails when they drift apart. Where the document and the code disagree, the code is the truth and this document is
updated in the same commit.

## 0. How to read this document

- **Public API** = exported from `./client/index.ts` (the barrel). Anything not listed
  there is internal and may change without a changeset.
- **Design tokens** are named, never inlined. The token vocabulary is the Platform design
  system (`packages/foundation-ui/src/styles.css`); this contract lists only the tokens
  each component *consumes*. The vocabulary lives in `../tokens.ts`, and every name in it
  is a custom property that stylesheet defines. Two axes deserve a word: the motion axis
  is empty, because the client adds no animation of its own, and the density axis is not a
  token either — the application root carries `data-ottili-density` and the design system
  moves the space and the radius tokens with it.
- **States** are enumerated explicitly. A state not listed here does not exist.
- **Keyboard maps** use `Tab`/`Shift+Tab` for focus movement, `↑`/`↓`/`Home`/`End` for
  cycling, `Esc` to dismiss, `Enter`/`Space` to activate. Every map is complete.
- **i18n** keys are written `namespace.key.subkey`. No string is rendered without going
  through the i18n runtime; `de.json` and `en.json` carry identical keys.
- **Public props** are typed in `../props.ts`. The components import those types, so a
  prop that is not in that file does not exist.

## 1. SSR safety, tree-shaking, no global state

Every module in this subpath:

- imports nothing that touches `window`, `document`, `location`, `navigator`,
  `localStorage`, `sessionStorage`, `cookie`, `fetch`, `crypto`, `history` or any other
  global at module-load time — the components touch `document` only inside an effect or an
  event handler (`./components/focus.ts`);
- performs no side effects at import time (no registration, no timers, no listeners);
- exports only named, tree-shakeable bindings;
- reaches the browser only through the injected `BrowserPort` (see §2), which a test
  supplies from memory — so every behaviour is exercisable in a headless `node --test`
  process.

## 2. The environment port: `BrowserPort`

| Field | Type | Contract |
|---|---|---|
| `location.href` | `string` | The current document URL. Read-only; navigation happens through `navigate`. |
| `location.origin` | `string` | The origin, used to decide cookie `Secure` and `__Host-` eligibility. |
| `navigate(url)` | `(url: string) => void` | Programmatic navigation. A test records the argument. |
| `cookie` | `CookiePort` | The cookie jar (§2.1). |
| `storage.local` | `NamespaceStorage` | `localStorage`, namespaced and key-allowlisted. |
| `storage.session` | `NamespaceStorage` | `sessionStorage`, namespaced and key-allowlisted. |
| `clock.nowIso()` | `() => string` | Current time as ISO-8601 UTC. Injected so tests are deterministic. |
| `clock.nowMs()` | `() => number` | Current time in milliseconds since epoch. |
| `random.bytes(n)` | `(n: number) => Uint8Array` | Cryptographically random bytes. |
| `digest.sha256Base64Url(s)` | `(s: string) => Promise<string>` | SHA-256, base64url-encoded. |
| `fetch(input, init?)` | `(input: string, init?: RequestInit) => Promise<FetchResponse>` | SSRF-safe fetch only. |

`BrowserPort` is the *only* way a module reaches the environment. A module that needs a
browser primitive and does not receive it through `BrowserPort` is a bug, not a feature.

### 2.1 The sub-ports

| Port | Shape | Contract |
|---|---|---|
| `CookiePort` | `get(name)`, `set(name, value, attrs)`, `remove(name)` | The cookie jar. `attrs` is `CookieAttrs`: `httpOnly`, `secure`, `sameSite: 'Strict' \| 'Lax'`, `path`, and optionally `domain`, `maxAge`, `expires`. |
| `NamespaceStorage` | `get(key)`, `set(key, value)`, `remove(key)`, `clear()` | One storage namespace. The key allowlist of §4 applies. |
| `StoragePort` | `{ local, session }` | The two namespaces of one origin. |
| `ClockPort` | `{ nowIso, nowMs }` | The only source of time. Nothing calls `Date.now()` directly except the ISO arithmetic in `../session.ts`. |
| `RandomPort` | `{ bytes(length) }` | The only source of randomness. |
| `DigestPort` | `{ sha256Base64Url(input) }` | The only source of a digest. |
| `FetchPort` | `{ fetch(input, init?) }` | The only source of a response. |
| `NavigatePort` | `(url: string) => void` | The only way out of the page. A function, not an object with a method: the port is the capability, not a namespace. |
| `FetchResponse` | `{ status, headers, json(), text() }` | The response shape the client reads. |

### 2.2 `AuthClientConfig`

`readAuthClientConfig(input)` (§3) is the only way to build one. The two allowlists are
objects, not lists: `returnToAllowlist: { prefixes: readonly string[] }` and
`postLogoutAllowlist: { uris: readonly string[] }`. A configuration that holds a list where
the port expects an object is a type error, not a runtime surprise. The two allowlist
shapes are the types `ReturnToAllowlist` and `PostLogoutAllowlist`.

## 3. `./client/config` — configuration facts

Public exports: `readAuthClientConfig`, `DEFAULT_REFRESH_COOKIE_NAME`,
`DEFAULT_CSRF_COOKIE_NAME`, `DEFAULT_CSRF_HEADER_NAME`, `DEFAULT_HANDOFF_PARAM`,
`DEFAULT_HANDOFF_TTL_MS`, `DEFAULT_CLOCK_SKEW_SECONDS`,
`DEFAULT_AUTHORIZATION_REQUEST_TTL_MS`, `typesModuleId`.

`readAuthClientConfig(input)` builds the `AuthClientConfig` the rest of the client
consumes. It is **fail-closed**: an absent, empty or non-`https` value is a
`RangeError` thrown at construction, never a silent default. The only optional fields are
those with a documented default (`clockSkewSeconds`, the cookie/header/param names, the
TTLs).

### States

There are no UI states; this is pure configuration. The only state is *valid* vs
*rejected*, and rejection throws.

### Keyboard map

Not applicable — no interactive surface.

### Design tokens consumed

None. This module is data.

### i18n

None. All strings are machine identifiers or error messages surfaced through the
problem-detail mapper, not through the i18n runtime.

## 4. `./client/secure-storage` — namespaced, key-allowlisted storage

Public exports: `STORAGE_KEYS`, `StorageKey`, `NamespacedStorage`,
`MemoryStorage`, `createBrowserStoragePort`, `createMemoryStoragePort`,
`storageModuleId`.

Storage is never reached for by name. `NamespacedStorage` wraps a
`Storage`-like source (`localStorage`/`sessionStorage`), prefixes every key with a
namespace, and **refuses any key not present in `STORAGE_KEYS`** — an unknown key throws,
so a typo cannot silently create a new storage slot. `MemoryStorage` is the same contract
over an in-memory map and is what the tests use.

`createBrowserStoragePort()` returns a `StoragePort` backed by the real
`localStorage`/`sessionStorage`; `createMemoryStoragePort()` returns one backed by
`MemoryStorage`. Both are SSR-safe to import.

The allowlisted keys are `ottili.pkce.state`, `ottili.pkce.verifier`,
`ottili.pkce.return_to`, `ottili.pkce.challenge`, `ottili.pkce.expires_at`,
`ottili.stepup.challenge`, `ottili.stepup.return_to` and `ottili.company.scope`.

### States

- **empty** — no value stored (`get` returns `null`).
- **populated** — a value is present.
- **refused** — an unknown key was written; nothing was stored.

### Keyboard map

Not applicable.

### Design tokens consumed

None.

### i18n

None.

## 5. `./client/csrf` — double-submit CSRF

Public exports: `CsrfState`, `CsrfCheck`, `mintCsrfToken`, `setCsrfCookie`,
`checkCsrf`, `csrfModuleId`.

The CSRF token is minted from the injected `RandomPort` (32 bytes, base64url), written to
a `SameSite=Lax`, `httpOnly` cookie, and the identical value is sent as a request header.
Every stateful request the client makes is checked with `checkCsrf`, which is
**fail-closed**: a missing cookie *or* a missing header is `csrf_missing`, and a mismatch
is `csrf_mismatch`. The comparison is constant-time.

### States

| State | Meaning |
|---|---|
| `ok` | Cookie and header present and byte-identical. |
| `csrf_missing` | Cookie or header absent. |
| `csrf_mismatch` | Values differ. |

### Keyboard map

Not applicable.

### Design tokens consumed

None.

### i18n

None. `CsrfCheck.reason` is a machine code localised by the problem-detail mapper.

## 6. `./client/refresh-cookie` — `__Host-` refresh token binding

Public exports: `RefreshCookieBinding`, `bindRefreshCookie`, `readRefreshCookie`,
`rotateRefreshCookie`, `clearRefreshCookie`, `refreshCookieModuleId`.

The refresh cookie **must** carry the `__Host-` prefix, which forces `Secure` and
`Path=/`. On a loopback `http` origin (`127.*`, `localhost`, `::1`) the binding is
**refused** with a `RangeError`: a `__Host-` cookie cannot be set over plain HTTP, and
silently downgrading it would hand the token to a MITM. The `isLoopback` flag is a property
of the test port, not something the module guesses from `window.location`.

### States

- **bound** — a binding exists.
- **absent** — no cookie (`readRefreshCookie` returns `null`).
- **refused** — `bindRefreshCookie` threw; nothing was written.

### Keyboard map

Not applicable.

### Design tokens consumed

None.

### i18n

None.

## 7. `./client/oidc-redirect` — authorization-code + PKCE handoff

Public exports: `BeginResult`, `BeginFailure`, `beginAuthorizationFlow`,
`persistPkceRequest`, `readPkceRequest`, `verifyCallbackResult`, `appendHandoff`,
`oidcModuleId`.

`beginAuthorizationFlow` mints a PKCE verifier/challenge (RFC 7636, S256), persists the
request in **session** storage, and returns the authorization URL the caller navigates to.
`returnTo` is validated against `config.returnToAllowlist.prefixes`; a target that does not
match is `return_target_not_allowlisted`.

`verifyCallbackResult` is called from the callback route. Its verification order is the
contract (RP §5.2):

1. `state` must match the persisted request — everything else in the callback is
   attacker-controllable until this is established;
2. the provider's `error` is surfaced if present;
3. `code` is accepted only after 1 and 2 pass.

A callback with no matching persisted request is `state_missing`. The PKCE request is
**single-use**: it is removed from storage whether verification succeeded or failed, so a
replayed callback cannot be retried against a stale verifier.

`appendHandoff(returnTo, handoff, param)` appends the one-time handoff code to the
return target as `?param=<handoff>` (or `&param=<handoff>` when the target already has a
query string).

### States

| State | Meaning |
|---|---|
| `ok` | Authorization URL minted; request persisted. |
| `return_target_not_allowlisted` | `returnTo` did not match the allowlist. |
| `oidc_request_invalid` | The PKCE request could not be minted. |
| `state_missing` | No persisted request matched the callback. |
| `state_mismatch` | `state` present but did not match. |
| `provider_error` | The provider returned an `error` parameter. |
| `code_missing` | No `code` in the callback. |
| `expired` | The persisted request is older than `authorizationRequestTtlMs`. |

### Keyboard map

Not applicable — this module performs navigation, it is not a focusable surface.

### Design tokens consumed

None.

### i18n

None. `BeginFailure.reason` and `CallbackResult.reason` are machine codes.

## 8. `./client/step-up` — step-up re-authorization

Public exports: `StepUpChallenge`, `StepUpBeginResult`, `StepUpBeginFailure`,
`StepUpSatisfyResult`, `StepUpSatisfyFailure`, `beginStepUp`, `persistStepUpChallenge`,
`readStepUpChallenge`, `consumeStepUpChallenge`, `satisfyStepUp`, `stepUpModuleId`.

A step-up is a re-authorization of the *existing* session, not a second session
(RP §10.1, §10.3). The browser is sent to the realm with `prompt=login` and
`max_age=0`; the assurance is applied in place through `satisfyStepUp` and the caller
resumes the original operation.

The challenge is bound to:

- the operation being defended (`operationId`);
- the policy revision that demanded it (the realm's `acr`/`amr` value the caller passed in
  as `requiredAssurance`);
- the **exact input of the operation** (`bindingDigest`): `beginStepUp` computes
  `sha256Base64Url(operationInput)` *before* the challenge is minted, and `satisfyStepUp`
  recomputes the digest of the presented input on resume and compares it with the recorded
  one in constant time. A changed input cannot ride an old challenge; it is refused with
  `binding_mismatch`;
- the actor and the company (carried by the session the step-up is re-authorizing).

**UNVERIFIED — the realm's `acr`/`amr` values.** The `requiredAssurance` the caller passes
in is a realm-specific value. The values the target realm emits are **not** known in this
environment: no code in this package reads a realm document. They are therefore
configurable data, never a hard-coded number, and they are recorded in
`docs/gaps/PLT-W1-54.md` for confirmation against the real realm before a step-up guards a
mutation.

The challenge lives in session storage for the lifetime of the re-authorization and is
**single-use**: a replayed challenge is `step_up_replayed`.

### States

| State | Meaning |
|---|---|
| `ok` | Step-up URL minted; challenge persisted. |
| `step_up_required` | The operation requires a higher assurance than the session holds. |
| `step_up_unsatisfied` | The presented `operationId` or `requiredAssurance` does not match the challenge. The challenge is consumed. |
| `step_up_replayed` | The challenge was already consumed, or none was persisted. |
| `challenge_expired` | The challenge is older than its TTL. The challenge is consumed. |
| `binding_mismatch` | The presented input digest differs from the challenge's. The challenge is consumed. |

### Keyboard map

Not applicable — the step-up itself is a redirect. The *modal* that invites the user to
step up is `StepUpModal` and has its own keyboard map in §15.3.

### Design tokens consumed

None.

### i18n

None. `StepUpBeginFailure.reason` and `StepUpSatisfyFailure.reason` are machine codes.

## 9. `./client/company-switch` — tenant scope switch

Public exports: `CompanySwitchRequest`, `CompanySwitchPlan`, `planCompanySwitch`,
`switchCompany`, `companySwitchModuleId`.

The company scope travels in the **path** (`/c/{slug}`), never in a cookie, a header or a
request body — that is the one place a tenant could otherwise supply another tenant's id
(Foundation `navigation.ts`'s `companyScopedHref`/`parseCompanyRoute`). Switching therefore
means navigating to the new slug's path and invalidating every company-scoped cache, stream
and in-flight work by bumping the scope epoch.

A switch is **not** an authentication event: it does not change the session generation, so
a refresh that was in flight when the switch happened is still valid for the session it was
issued against. What changes is the *scope*, and anything scoped to the old company is now
stale and must be re-read.

`planCompanySwitch` is pure: it does not touch the browser, so it is testable without one.
`switchCompany` clears the company-scoped keys from both storage namespaces, writes the new
scope and navigates.

### States

| State | Meaning |
|---|---|
| `ok` | A plan was produced. |
| `invalid_slug` | The slug did not match `/^[a-z0-9][a-z0-9-]*$/u`; a `RangeError` was thrown. |

### Keyboard map

Not applicable — navigation is triggered by the shell's company picker, which has its own
keyboard map in §15.8.

### Design tokens consumed

None.

### i18n

None. Slugs are machine identifiers.

## 10. `./client/policy-handler` — 401/403 classification

Public exports: `PolicyAction`, `PolicyContext`, `classifyPolicyResponse`, `policyModuleId`.

A 401 is an authentication problem and a 403 is an authorization problem, and conflating them
is how a product ends up sending the user to sign in for a page they can see but not
act on. `classifyPolicyResponse` returns the one action the client should take:

- `reauthenticate` — 401, with the `returnTo` the caller supplied;
- `refuse` — 403 (`forbidden`) or any 5xx (`dependency_unavailable`);
- `noop` — anything else.

Every classification is a refusal: an unrecognised status is `noop`, never a guess at what
the caller meant. A 401 with no body is still a 401: the absence of a problem is not
evidence of anything except that the server did not send one.

### States

| State | Meaning |
|---|---|
| `reauthenticate` | Session is gone; re-run the OIDC flow. |
| `refuse` | The action is not permitted or the dependency is down. |
| `noop` | The response is not a policy event. |

### Keyboard map

Not applicable.

### Design tokens consumed

None.

### i18n

None. `PolicyAction.problemCode` is a machine code.

## 11. `./client/idle-warning` — idle-timeout warning

Public exports: `IdleWarningState`, `idleWarningState`, `idleModuleId`.

A session that is about to expire gets a warning before it expires, so the user can decide
whether to stay. The warning is a *warning*, never a decision: it does not extend the
session and it does not stop the expiry. What it does is give the shell a moment to render
"your session expires in N minutes" without the user discovering the expiry by losing a
write.

The lead time is fixed (`REFRESH_LEAD_TIME_MS` in `../session.ts`); this module only decides
when to start showing the warning and when to stop. A terminal session has no warning
(there is nothing left to warn about), and a session without an expiry has no warning
either — an infinite session is not a session that is about to expire.

### States

| State | Meaning |
|---|---|
| `visible: true` | The session is within the lead time of expiry. |
| `visible: false, remainingMs: null` | Terminal session, or no expiry, or unparseable time. |
| `visible: false, remainingMs: 0` | Already expired. |
| `visible: false, remainingMs: > lead time` | Still safe; the countdown is available for display. |

### Keyboard map

Not applicable — this is a state computation, not a focusable surface. The *surface* that
displays it is `IdleWarning`, §15.4.

### Design tokens consumed

None.

### i18n

None. The consumer formats the remaining time through the catalogue (§14) — never through
`toLocaleString`, which would use the browser's locale and not the active one.

## 12. `./client/cross-tab-logout` — multi-tab session termination

Public exports: `CrossTabLogoutNotice`, `publishLogout`, `readLogoutNotice`,
`applyCrossTabLogout`, `crossTabTerminatedSession`, `crossTabModuleId`.

When the session is revoked in one tab — by the user signing out, by an administrator, by a
backchannel logout from the realm — every other tab sharing the same refresh cookie must
notice. The mechanism is a `storage` event: the client writes a monotone epoch to session
storage on every revocation, and every tab reads it on the event and classifies its own
session.

This is not a `window` event. A `window` event carries no company scope (Foundation
`events.ts`, SoT §42), so a subscriber could not tell whether the logout belonged to the
tenant it is rendering. A `storage` event is scoped to the storage namespace, and the value
written carries the company it applies to.

`publishLogout` writes the notice and removes it after a tick, so a tab that opens during
the event does not read a stale logout. The epoch is monotone, so a re-read after removal is
a no-op.

`applyCrossTabLogout` terminates the session with the reason the other tab recorded. The
termination event carries the generation the session already held, and **the session
machine advances the generation past it** (`../session.ts`): a termination is an authority
statement, not a credential presentation, so it cannot be outrun by a rotation that was
already in flight. The consequence is the one a cross-tab logout needs — a refresh that was
in flight when the other tab revoked the session is stale by construction and is refused,
so the logout cannot be undone by a refresh that was already on the wire.

### States

| State | Meaning |
|---|---|
| `published` | The notice was written and removed. |
| `unread` | The stored value was `null` or malformed. |
| `terminated` | The session was ended with the recorded reason. |

### Keyboard map

Not applicable.

### Design tokens consumed

None.

### i18n

None. `TerminalReason` is a machine code. The surface that shows the notice is
`CrossTabBanner`, §15.5.

## 13. `./client/refresh` — refresh-cookie rotation

Public exports: `RefreshOutcome`, `RefreshRequest`, `shouldRefresh`,
`buildRefreshRequest`, `applyRefreshResponse`, `nextRefreshDelay`, `refreshModuleId`.

A refresh is attempted while one can still succeed (`REFRESH_LEAD_TIME_MS` before expiry),
it carries the generation the session currently holds, and the response rotates the cookie.
Beyond `MAX_REFRESH_ATTEMPTS` consecutive failures the client stops retrying: backing off
against a dead refresh token is not a thing that eventually starts working.

The refresh token is read from the cookie jar and sent as a cookie, never as a bearer
header — a bearer header would make the cookie a token in a form that is trivially
copy-pasteable, and the cookie is `__Host-` precisely so it cannot be read by script.
Every refresh carries the CSRF double-submit header (§5); a stateful request without it is
refused by the server, not honoured.

`buildRefreshRequest` returns `null` when there is no refresh cookie — the caller then
signs the user in again rather than sending a request that cannot succeed.

### States

| State | Meaning |
|---|---|
| `rotated: true` | The server answered 200/204; the cookie was rotated and the generation advanced. |
| `rotated: false` | The refresh failed; the cookie was **not** rotated, so a refused refresh never hands the old token back. |
| `refused: 'session_generation_stale'` | The session moved on while the refresh was in flight; the result is dropped. |
| `refused: 'session_terminated'` | The session ended while the refresh was in flight; the result is dropped. |
| `no cookie` | `buildRefreshRequest` returned `null`. |
| `backoff` | `nextRefreshDelay` grows with the failure count and stops at the cap. |

### Keyboard map

Not applicable — the refresh is a network call, not a focusable surface. The surface that
tells the user about it is `AuthShell` (§15.1).

### Design tokens consumed

None.

### i18n

None here. The copy for "the session is being updated" and "the session could not be
updated" is in the catalogue (§14) and is rendered by the host application.

## 14. `./client/i18n` — the message catalogue and the runtime

Public exports: `AUTH_I18N_KEYS`, `AUTH_CATALOGUES`, `authCatalogue`, `countedKey`,
`catalogueKeyDrift`, `assertCatalogueParity`, `AuthI18nKey`, `AuthLocale`,
`CountedMessageBase`, `keysModuleId`; `buildAuthCatalogue`, `createAuthI18n`,
`AuthI18nContext`, `AuthI18nProvider`, `useAuthI18n`, `AuthI18nValue`,
`AuthI18nProviderProps`, `providerModuleId`.

**German first, English second.** The two catalogues live in
`./i18n/locales/de.json` and `./i18n/locales/en.json` and carry **identical keys**. The
message *identifiers* live in `./i18n/keys.ts` (`AUTH_I18N_KEYS`) — an identifier is API,
and a component asks for `auth.idle.remaining.one` — while the *copy* lives in the
catalogue files, because copy is content and translators edit it.

`assertCatalogueParity()` is **fail-closed**: it throws a `RangeError` when a key is missing
from a catalogue, when a catalogue holds a key the client does not declare, or when the two
catalogues disagree. `createAuthI18n` calls it before it hands out a runtime, so a missing
message is a construction error and never a raw key in the UI.

`countedKey(base, count)` picks the singular or the plural form of a counted message. The
runtime interpolates `{count}` and nothing else — no expressions, no plural directives
(Foundation `../foundation-core/i18n.ts`) — so the *caller* chooses the form. German and
English both have exactly two cardinal forms for these messages, so `one` and `other` are
the whole rule.

The runtime is a React context (`AuthI18nContext`). A component that is rendered without a
provider falls back to the German catalogue — a fallback, not a default the caller can
rely on: the host application renders `AuthI18nProvider` itself.

### States

| State | Meaning |
|---|---|
| `de` | The German catalogue is active. |
| `en` | The English catalogue is active. |
| `fallback` | No provider is above the component; the German catalogue is used. |
| `refused` | The catalogues disagree; `assertCatalogueParity` threw. |

### Keyboard map

Not applicable.

### Design tokens consumed

None.

### i18n

This module *is* the i18n contract. The complete key list is `AUTH_I18N_KEYS`; the two
catalogues carry every one of them.

## 15. The components

The components of this subpath are React components. They live in `./components`, they are
compiled with the package (they are `.ts` modules that call `createElement` — there is no
JSX in this package), and they are exported from the barrel.

Every component obeys the same four rules:

1. **No literal UI text.** Every word comes from the catalogue (§14) through `t()`.
2. **No dependency on another package.** The components render plain elements with the
   design system's token class names. A contract package does not depend on a UI package
   (Blueprint ch.13), and `@ottili/foundation-ui` already depends on
   `@ottili/foundation-auth` — the other direction would be a cycle.
3. **24 × 24 px minimum target.** Every interactive control is at least
   `--ottili-space-touch-target` (24 px) wide and high.
4. **The keyboard map below is the implementation.** The `Tab` order, the roving tab stop,
   the focus trap and the focus restoration are in the code, not only in this document.

The machine-readable form of §§15.1–15.8 is `COMPONENT_CONTRACTS`: one `ComponentContract`
per component, keyed by the component's name. The table lives in `../contract-data.ts`, its
shape in `../contracts.ts`, the prop types in `../props.ts` and the token vocabulary in
`../tokens.ts`; `../contract.ts` re-exports the four as the module `contractModuleId`.
`COMPONENT_IDS` lists the names, `componentContract(id)` returns one entry,
`AUTH_DESIGN_TOKENS` is the token vocabulary, and `KeyboardEntry` is the shape of one line
of a keyboard map.
`tests/foundation/client-auth/contract.test.mjs` holds the document, the types, the token
vocabulary and the design system to each other.

### 15.1 `AuthShell`

Public exports: `AuthShell`, `AuthShellProps`, `AuthShellStatus`.

| Prop | Type | Default | Controlled | Meaning |
|---|---|---|---|---|
| `i18n` | `AuthI18nValue` | — | yes | The i18n runtime the shell renders its own copy with. |
| `status` | `'signed_out' \| 'active' \| 'idle' \| 'terminated'` | `'active'` | yes | Which state is rendered. |
| `idleMinutes` | `number \| null` | `null` | yes | Minutes left before the session expires. |
| `policyError` | `{ kind, detail? } \| null` | `null` | yes | The refusal to show. |
| `onStay` | `() => void` | — | — | The user asked to stay signed in. |
| `onIdleDismiss` | `() => void` | — | — | The user dismissed the idle warning. |
| `onCrossTabDismiss` | `() => void` | — | — | The user dismissed the cross-tab banner. |
| `onPolicyRetry?` | `() => void` | — | — | The user asked to retry. Without it the surface shows no retry. |
| `onPolicyClose` | `() => void` | — | — | The user closed the refusal. |
| `onSignIn` | `() => void` | — | — | The user asked to sign in. |
| `children` | `ReactNode` | — | — | The application content, rendered while the session is active. |

- **Slots:** `children` — the application content.
- **Events:** `onStay`, `onIdleDismiss`, `onCrossTabDismiss`, `onPolicyRetry`,
  `onPolicyClose`, `onSignIn`.
- **Refs:** none. The shell owns no element.
- **Controlled / uncontrolled:** fully controlled. The shell holds no session state; the
  *dismissal* of the two overlays is internal to those overlays (§15.4, §15.5) and resets
  whenever the overlay is shown again.
- **States:** `signed_out` (the sign-in card), `active` (the children), `idle` (the idle
  warning is shown), `terminated` (the cross-tab banner is shown). The policy surface is
  shown for `active`, `idle` and `terminated`, never for `signed_out`.
- **Keyboard map:** the shell is not focusable. `Tab`/`Shift+Tab` move between the controls
  the shell renders; `Enter`/`Space` activate the focused control; `Esc` dismisses the idle
  warning or the cross-tab banner, when one is shown.
- **Focus order:** sign-in button (`signed_out`) → stay button → dismiss button (idle) →
  dismiss button (terminated) → retry button → close button (policy) → application content.
  The overlays move the focus when they appear and give it back when they disappear; the
  shell does not.
- **Live regions:** the policy surface announces the refusal (assertive).
- **ARIA:** the root carries `data-ottili-state`; every ARIA attribute of the overlays
  belongs to the overlays.
- **Design tokens:** `--ottili-color-surface-canvas`, `--ottili-color-surface-raised`,
  `--ottili-color-text-primary`, `--ottili-color-text-secondary`,
  `--ottili-color-border-subtle`, `--ottili-space-base`, `--ottili-space-page`,
  `--ottili-font-sans`, `--ottili-type-body-size`, `--ottili-type-body-line`.
- **i18n keys:** `auth.sign_in.description`, `auth.sign_in.button`, plus the keys of the
  overlays it renders.
- **Accessibility:** one `h1` per screen — the shell renders **no** heading; the page owns
  the `h1`. Forced colours: the shell paints no colour of its own. Reduced motion: the
  shell animates nothing, and neither do the overlays it renders — an interruption appears
  at once. RTL: logical properties only.

### 15.2 `AuthButton`

Public exports: `AuthButton`, `AuthButtonProps`, `AuthButtonVariant`.

| Prop | Type | Default | Meaning |
|---|---|---|---|
| `labelKey` | `string` | — | The catalogue key of the label. The button renders no literal text. |
| `busy` | `boolean` | `false` | Marks the button busy: it stays focusable, is `aria-busy` and does not fire `onClick`. |
| `variant` | `'primary' \| 'secondary'` | `'secondary'` | The visual variant. |
| `disabled` | `boolean` | `false` | Disables the button. A busy button is disabled as well. |
| `type` | `'button' \| 'submit' \| 'reset'` | `'button'` | A button in a form is never a submit by accident. |
| `id` | `string` | — | For a label that points at the control. |
| `className` | `string` | — | Extra class names; the token class names are always present. |
| `describedBy` | `string` | — | The accessible description, when the label alone is not enough. |
| `onClick` | `() => void` | — | The click handler. |
| `ref` | `Ref<HTMLButtonElement>` | — | **Forwarded to the button element**, so a caller can move the focus. |
| `children` | `ReactNode` | — | Overrides the translated label. |

- **States:** `idle`, `busy`, `disabled`.
- **Keyboard map:** `Enter` and `Space` activate the button; `Tab`/`Shift+Tab` move the
  focus to and from it.
- **Focus:** the button takes the focus when the caller moves it there through its ref.
- **Live regions:** none.
- **ARIA:** `aria-busy` when busy, `aria-describedby` when `describedBy` is given. The
  accessible name is the translated label; an icon-only use must pass `children` or a
  `describedBy` and keep a name of its own.
- **Design tokens:** `--ottili-color-text-primary`, `--ottili-color-text-inverse`,
  `--ottili-color-surface-raised`, `--ottili-color-border-default`,
  `--ottili-color-focus-ring`, `--ottili-space-tight`, `--ottili-space-snug`,
  `--ottili-space-touch-target`, `--ottili-font-sans`, `--ottili-type-body-size`,
  `--ottili-radius-sm`.
- **i18n keys:** the key the caller passes as `labelKey`.
- **Accessibility:** 24 × 24 px minimum target. Forced colours: the button paints with the
  system colours and keeps a visible focus ring. Reduced motion: the button animates
  nothing; its busy state is the disabled state and `aria-busy`, so it never rests on a
  colour alone. RTL: the label and the icon use `margin-inline`.

### 15.3 `StepUpModal`

Public exports: `StepUpModal`, `StepUpModalProps`, `StepUpModalState`.

| Prop | Type | Default | Controlled | Meaning |
|---|---|---|---|---|
| `open` | `boolean` | `false` | yes | Whether the dialog is open. |
| `state` | `'idle' \| 'prompting' \| 'counting' \| 'error'` | `'idle'` | yes | The state of the modal. |
| `secondsRemaining` | `number \| null` | `null` | yes | Seconds left before the challenge expires. |
| `operationLabel` | `string` | — | — | The operation the step-up defends. |
| `onConfirm` | `() => void` | — | — | The user confirmed the step-up. |
| `onCancel` | `() => void` | — | — | The user cancelled the step-up. |
| `onErrorRetry` | `() => void` | — | — | The user asked to retry after a failure. |
| `onErrorClose` | `() => void` | — | — | The user closed the error surface. |
| `children` | `ReactNode` | — | — | Content rendered instead of the operation label. |

- **States:** `idle` (closed, no actions), `prompting` (the realm is being opened),
  `counting` (the challenge is open and expiring), `error` (the step-up was refused or
  expired).
- **Keyboard map:** `Tab` moves the focus to the next control **inside** the dialog and
  never leaves it; `Shift+Tab` moves it to the previous control; `Enter`/`Space` activate
  the focused control; `Esc` cancels the step-up (a cancel does **not** consume the
  challenge).
- **Focus order:** confirm button, then cancel button (`prompting`, `counting`); retry
  button, then close button (`error`).
- **Focus:** the confirm button takes the focus when the dialog opens; the focus returns to
  the control that opened it when the dialog closes.
- **Live regions:** the countdown announces the seconds that are left (polite).
- **ARIA:** `role="dialog"`, `aria-modal="true"`, `aria-labelledby`
  (`ottili-step-up__title`), `aria-describedby` (`ottili-step-up__description`),
  `aria-live="polite"` on the countdown.
- **Design tokens:** `--ottili-color-surface-overlay`, `--ottili-color-text-primary`,
  `--ottili-color-text-secondary`, `--ottili-color-border-subtle`,
  `--ottili-elevation-overlay`, `--ottili-zindex-modal`, `--ottili-space-base`,
  `--ottili-space-page`, `--ottili-radius-md`, `--ottili-font-sans`,
  `--ottili-type-h2-size`, `--ottili-type-h2-line`, `--ottili-type-body-size`.
- **i18n keys:** `auth.step_up.title`, `auth.step_up.description`, `auth.step_up.button`,
  `auth.step_up.cancel`, `auth.step_up.remaining.one`, `auth.step_up.remaining.other`,
  `auth.error.retry`, `auth.error.close`, `auth.error.network`.
- **Accessibility:** 24 × 24 px minimum target. Forced colours: the dialog paints with the
  system colours. Reduced motion: the dialog does not animate; the countdown is a number.
  RTL: the dialog is centred with logical insets; the action row keeps its order.

### 15.4 `IdleWarning`

Public exports: `IdleWarning`, `IdleWarningProps`.

| Prop | Type | Default | Controlled | Meaning |
|---|---|---|---|---|
| `visible` | `boolean` | `false` | yes | Whether the warning is shown. |
| `minutesRemaining` | `number \| null` | `null` | yes | Minutes left before the session expires. |
| `onStay` | `() => void` | — | — | The user asked to stay signed in. The warning itself never extends the session. |
| `onDismiss` | `() => void` | — | — | The user dismissed the warning. |
| `children` | `ReactNode` | — | — | Extra content inside the warning. |

- **States:** `hidden`, `visible`. The dismissal is internal: it hides the warning until
  `visible` turns true again.
- **Keyboard map:** `Tab`/`Shift+Tab` move between the stay button and the dismiss button;
  `Enter`/`Space` activate the focused control; `Esc` dismisses the warning. Dismissing
  hides it — it does not stop the expiry and it does not extend the session.
- **Focus order:** stay button, then dismiss button.
- **Focus:** the stay button takes the focus when the warning appears; the focus returns to
  the control that was focused before it appeared.
- **Live regions:** the warning is announced as an alert dialog (assertive).
- **ARIA:** `role="alertdialog"`, `aria-modal="false"`,
  `aria-labelledby="ottili-idle-warning__title"`,
  `aria-describedby="ottili-idle-warning__description"`.
- **Design tokens:** `--ottili-color-surface-raised`, `--ottili-color-text-primary`,
  `--ottili-color-text-secondary`, `--ottili-color-border-default`,
  `--ottili-color-fill-danger-subtle`, `--ottili-elevation-raised`,
  `--ottili-space-snug`, `--ottili-space-base`, `--ottili-radius-md`, `--ottili-font-sans`,
  `--ottili-type-h2-size`, `--ottili-type-h2-line`, `--ottili-type-body-size`.
- **i18n keys:** `auth.idle.title`, `auth.idle.remaining.one`, `auth.idle.remaining.other`,
  `auth.idle.stay`, `auth.error.close`.
- **Accessibility:** 24 × 24 px minimum target. Forced colours: the warning paints with
  the system colours; the countdown is text. Reduced motion: the warning does not animate;
  the countdown is updated in place. RTL: the action row uses logical margins.

### 15.5 `CrossTabBanner`

Public exports: `CrossTabBanner`, `CrossTabBannerProps`.

| Prop | Type | Default | Controlled | Meaning |
|---|---|---|---|---|
| `visible` | `boolean` | `false` | yes | Whether the banner is shown. |
| `onDismiss` | `() => void` | — | — | The user dismissed the banner. |

- **States:** `hidden`, `visible`. The dismissal is internal and resets with the next
  `visible`.
- **Keyboard map:** `Enter`/`Space` dismiss the banner; `Tab`/`Shift+Tab` move the focus —
  the dismiss button is the only control.
- **Focus order:** dismiss button.
- **Focus:** the dismiss button takes the focus when the banner appears; the focus returns
  to the control that was focused before it appeared.
- **Live regions:** the banner is announced as an alert dialog (assertive).
- **ARIA:** `role="alertdialog"`, `aria-labelledby="ottili-cross-tab-banner__title"`.
- **Design tokens:** `--ottili-color-surface-raised`, `--ottili-color-text-primary`,
  `--ottili-color-text-secondary`, `--ottili-color-border-subtle`,
  `--ottili-elevation-raised`, `--ottili-space-snug`, `--ottili-space-base`,
  `--ottili-radius-md`, `--ottili-font-sans`, `--ottili-type-h2-size`,
  `--ottili-type-h2-line`, `--ottili-type-body-size`.
- **i18n keys:** `auth.cross_tab.title`, `auth.cross_tab.description`, `auth.error.close`.
- **Accessibility:** 24 × 24 px minimum target. Forced colours: the text carries the
  meaning. Reduced motion: the banner does not animate. RTL: logical insets only.

### 15.6 `PolicyError`

Public exports: `PolicyError`, `PolicyErrorProps`, `PolicyErrorKind`.

| Prop | Type | Default | Controlled | Meaning |
|---|---|---|---|---|
| `kind` | `'forbidden' \| 'dependency' \| 'network'` | — | yes | Which refusal is shown. |
| `detail` | `string` | — | yes | The server's detail, when it sent one. |
| `onRetry?` | `() => void` | — | — | The user asked to retry. Without it the surface shows no retry. |
| `onClose` | `() => void` | — | — | The user closed the surface. |
| `children` | `ReactNode` | — | — | Extra content inside the surface. |

- **States:** `forbidden` (403), `dependency` (5xx), `network` (a fetch threw).
- **Keyboard map:** `Tab`/`Shift+Tab` move between the retry button and the close button;
  `Enter`/`Space` activate the focused control.
- **Focus order:** retry button (only when `onRetry` is given), then close button.
- **Focus:** the surface does **not** move the focus — it is an announcement, not a
  dialog. The caller decides where the focus goes and restores it.
- **Live regions:** the refusal is announced (assertive).
- **ARIA:** `role="alert"`.
- **Design tokens:** `--ottili-color-surface-raised`, `--ottili-color-text-primary`,
  `--ottili-color-text-danger`, `--ottili-color-border-danger`,
  `--ottili-color-fill-danger-subtle`, `--ottili-space-snug`, `--ottili-space-base`,
  `--ottili-radius-md`, `--ottili-font-sans`, `--ottili-type-h2-size`,
  `--ottili-type-h2-line`, `--ottili-type-body-size`.
- **i18n keys:** `auth.error.forbidden`, `auth.error.dependency`, `auth.error.network`,
  `auth.error.retry`, `auth.error.close`.
- **Accessibility:** 24 × 24 px minimum target. Forced colours: the text carries the
  meaning. Reduced motion: the surface does not animate. RTL: logical margins.

### 15.7 `AuthHeading`

Public exports: `AuthHeading`, `AuthHeadingProps`.

| Prop | Type | Default | Meaning |
|---|---|---|---|
| `level` | `2 \| 3` | — | The heading level. 2 for a section, 3 for a part of a section. |
| `id` | `string` | — | For a surface that points `aria-labelledby` at it. |
| `className` | `string` | `'ottili-auth-heading'` | Extra class names. |
| `children` | `ReactElement \| string \| number` | — | The heading text. |

- **States:** none — a heading has no states.
- **Keyboard map:** not applicable — a heading is not focusable.
- **Focus:** not applicable.
- **Live regions:** none.
- **ARIA:** the element is the heading; `id` is the anchor for `aria-labelledby`.
- **Design tokens:** `--ottili-type-h2-size`, `--ottili-type-h2-line`,
  `--ottili-type-h3-size`, `--ottili-type-h3-line`, `--ottili-font-sans`.
- **i18n keys:** none — the caller renders the text.
- **Accessibility:** the page owns the `h1`; an auth surface is a section and therefore
  renders an `h2`. Forced colours, reduced motion, RTL: inherited from the type scale and
  the logical properties of the design system.

### 15.8 `CompanySwitcher`

Public exports: `CompanySwitcher`, `CompanySwitcherProps`, `CompanySwitcherState`,
`CompanySummary`.

| Prop | Type | Default | Controlled | Meaning |
|---|---|---|---|---|
| `companies` | `readonly CompanySummary[]` | `[]` | yes | The companies the user may switch to. |
| `currentSlug` | `string \| null` | `null` | yes | The slug of the company in scope. |
| `state` | `'loading' \| 'empty' \| 'ready' \| 'switching' \| 'error'` | `'loading'` | yes | The state of the picker. |
| `errorMessage` | `string \| null` | `null` | yes | The failure detail, when the state is `error`. |
| `onSwitch` | `(slug: string) => void` | — | — | The user chose a company. |
| `onRetry` | `() => void` | — | — | The user asked to reload the list. |
| `onClose` | `() => void` | — | — | The user closed the picker. |
| `children` | `ReactNode` | — | — | Extra content below the picker. |

- **States:** `loading` (the list is being fetched), `empty` (no companies), `ready` (the
  picker is open and the user may choose), `switching` (a switch is in flight), `error`
  (the fetch or the switch failed).
- **Keyboard map:** `↓` moves the active option to the next company, `↑` to the previous
  one, `Home` to the first, `End` to the last, `Enter`/`Space` switch to the active
  company, `Esc` closes the picker without switching, `Tab` leaves the list. The list is
  **one** tab stop, not one per company.
- **Focus order:** the list.
- **Focus:** the list takes the focus when the picker becomes `ready`; the caller restores
  the focus to the control that opened the picker.
- **Live regions:** loading and switching are announced (polite).
- **ARIA:** `role="listbox"` on the list, `role="option"` on the entries,
  `aria-selected` on the company in scope, `aria-activedescendant` on the list for the
  active option, `aria-label` on the list.
- **Design tokens:** `--ottili-color-surface-raised`, `--ottili-color-text-primary`,
  `--ottili-color-text-secondary`, `--ottili-color-border-subtle`,
  `--ottili-color-surface-selected`, `--ottili-color-focus-ring`, `--ottili-space-tight`,
  `--ottili-space-snug`, `--ottili-space-touch-target`, `--ottili-radius-sm`,
  `--ottili-font-sans`, `--ottili-type-h2-size`, `--ottili-type-h2-line`,
  `--ottili-type-body-size`.
- **i18n keys:** `auth.company_switch.title`, `auth.company_switch.description`,
  `auth.company_switch.label`, `auth.company_switch.not_found`, `auth.state.loading`,
  `auth.state.error`, `auth.error.retry`.
- **Accessibility:** 24 × 24 px minimum target. Forced colours: the company in scope is
  marked by `aria-selected` and by the system highlight, not by a colour alone. Reduced
  motion: the picker does not animate. RTL: the list is a vertical stack and needs no
  mirroring.

## 16. Versioning

- **Public API** = the exports of `./client/index.ts`. Everything else — the modules'
  internals, the `.mjs` harness, the test helpers — is internal and may change in a
  patch release.
- **Internal:** `./client/components/focus.ts`, the storage allowlist's contents, the
  reason codes' spelling, the exact wording of a catalogue value.
- **Public but not covered by semver:** the *text* of a catalogue value. A copy change is a
  patch; adding or removing a **key** is a minor change; renaming or removing an export, or
  changing a prop's type, is a major change.
- **Breaking changes** are communicated in a changeset entry (`.changeset/*.md`) that names
  the subpath and the export, states the old and the new shape, and gives the migration
  in one sentence. The changeset directory is the release tool's and is **not** owned by
  this job: the requests for a changeset entry are recorded in `docs/gaps/PLT-W1-54.md`.
- **Two breaking changes landed with this contract** (both in the `2.0.0-alpha.1` line,
  before any consumer existed):
  1. `BrowserPort.navigate` is a function, `(url: string) => void`, not an object with a
     `navigate(url)` method.
  2. `AuthClientConfig.returnToAllowlist` is `{ prefixes }` and
     `postLogoutAllowlist` is `{ uris }`, not plain lists.

## 17. The test list, derived from this document

A reviewer derives the following tests from this document. The last column says where each
one lives today, so a gap is visible instead of assumed. The two tests that are still owed
belong to the later tasks of this job; the rest are in
`tests/foundation/client-auth/`.

| # | From | Test | Where |
|---|---|---|---|
| 1 | §1 | Importing the barrel in a headless process touches no browser global. | `contract.test.mjs` |
| 2 | §2 | A port that misses a field is a type error; the shape of `BrowserPort` is the one in §2. | the typecheck of the package |
| 3 | §3 | Every absent, empty or non-`https` field is refused; the documented defaults are applied. | `client-auth.test.mjs` |
| 4 | §4 | An unknown storage key is refused; the eight allowlisted keys work. | `client-auth.test.mjs` |
| 5 | §5 | A matching cookie/header pair passes; a missing or mismatching one is refused. | `client-auth.test.mjs` |
| 6 | §6 | A refresh cookie without the `__Host-` prefix is refused; a loopback origin is refused. | `client-auth.test.mjs` |
| 7 | §7 | The return target is checked against the allowlist before a PKCE request is minted. | `oidc-redirect.test.mjs` |
| 8 | §7 | The callback order is state → age → error → code, and the request is single-use. | `oidc-redirect.test.mjs` |
| 9 | §8 | The challenge records the digest of the operation input; a changed input is refused. | `step-up.test.mjs` |
| 10 | §8 | A replayed, an expired and a mismatching challenge are each refused with their own reason. | `step-up.test.mjs` |
| 11 | §9 | An invalid slug is refused; a switch clears the scoped keys, writes the scope and navigates. | `policy-switch-tab.test.mjs` |
| 12 | §10 | 401 → reauthenticate, 403 → forbidden, 5xx → dependency_unavailable, otherwise noop. | `policy-switch-tab.test.mjs` |
| 13 | §11 | The warning appears only inside the lead time and never for a terminal session. | `idle-warning.test.mjs` |
| 14 | §12 | A published notice round-trips; a malformed one is refused. | `policy-switch-tab.test.mjs` |
| 15 | §12 | A cross-tab logout terminates the session, advances the generation, and refuses an in-flight refresh. | `policy-switch-tab.test.mjs` |
| 16 | §13 | A refresh is attempted only inside the lead time; a 200 rotates, a failure does not. | `refresh.test.mjs` |
| 17 | §13 | The backoff grows with the failures and stops at the cap. | `refresh.test.mjs` |
| 18 | §14 | The German and the English catalogue carry identical keys; a missing key is refused. | `i18n.test.mjs` |
| 19 | §14 | A counted message picks the singular or the plural form. | `i18n.test.mjs` |
| 20 | §15 | Every component renders its states, moves the focus as documented and gives it back. | **owed** |
| 21 | §15 | Every component's keyboard map works with the keyboard alone. | **owed** |
| 22 | §15 | No component renders a literal string; every key it uses exists in both catalogues. | `i18n.test.mjs` |
| 23 | §15 | Every interactive target is at least 24 × 24 px. | `contract.test.mjs` |
| 24 | §16 | The document and the barrel agree on the public API. | `contract.test.mjs` |
| 25 | §15 | The props of a component are the props its type declares, and the component reads every one of them. | `contract.test.mjs` |
| 26 | §15 | Every design token a component names is one the design system defines, and the vocabulary holds all of them. | `contract.test.mjs` |
