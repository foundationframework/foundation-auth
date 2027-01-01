// @ottili/foundation-auth — subpath "./client/step-up"
//
// Step-up re-authorization flow.
//
// A step-up is a re-authorization of the *existing* session, not a second one (RP §10.1, §10.3).
// It mints no session: the browser is sent to the realm with `prompt=login` and `max_age=0`,
// the assurance is applied in place, and the caller resumes the original operation.
//
// The challenge is bound to the operation id, the policy revision that demanded it (the
// `requiredAssurance` acr/amr value), the actor and the company (carried by the session the
// step-up re-authorizes), and — since this implementation — to the exact input of the
// operation it defends. The input digest is recorded when the challenge is minted and
// recomputed on resume, so a changed input cannot ride an old challenge (CONTRACT.md §8).
//
// The challenge lives in session storage for the lifetime of the re-authorization and is
// single-use: a replayed challenge is `step_up_replayed`.

import type { BrowserPort, AuthClientConfig, DigestPort } from './types.js';
import { STORAGE_KEYS } from './secure-storage.js';

export const MODULE_ID = 'ottili.foundation.auth/client/step-up' as const;

export interface StepUpChallenge {
  readonly challengeId: string;
  readonly operationId: string;
  readonly returnTo: string;
  readonly createdAt: string;
  readonly expiresAt: string;
  readonly requiredAssurance: number;
  /** SHA-256 base64url digest of the exact operation input this challenge defends. */
  readonly bindingDigest: string;
}

export interface StepUpBeginResult {
  readonly ok: true;
  readonly stepUpUrl: string;
  readonly challenge: StepUpChallenge;
}
export interface StepUpBeginFailure {
  readonly ok: false;
  readonly reason: 'step_up_required' | 'step_up_unsatisfied';
}

export interface StepUpSatisfyResult {
  readonly ok: true;
  readonly challenge: StepUpChallenge;
  readonly satisfiedAt: string;
}
export interface StepUpSatisfyFailure {
  readonly ok: false;
  readonly reason: 'step_up_replayed' | 'challenge_expired' | 'binding_mismatch' | 'step_up_unsatisfied';
}

/**
 * Begin a step-up re-authorization. The challenge is recorded before the browser navigates so
 * a refresh of the page cannot resurrect a challenge the user already left.
 */
export async function beginStepUp(
  config: AuthClientConfig,
  port: BrowserPort,
  input: {
    readonly challengeId: string;
    readonly operationId: string;
    readonly returnTo: string;
    readonly requiredAssurance: number;
    readonly operationInput: string;
    readonly nowIso: string;
    readonly ttlMs: number;
  },
): Promise<StepUpBeginResult> {
  // The input digest is computed before the challenge is minted, so the recorded binding is
  // the hash of the exact input the caller presented at begin time.
  const bindingDigest = await port.digest.sha256Base64Url(input.operationInput);
  const challenge: StepUpChallenge = {
    challengeId: input.challengeId,
    operationId: input.operationId,
    returnTo: input.returnTo,
    createdAt: input.nowIso,
    expiresAt: new Date(new Date(input.nowIso).getTime() + input.ttlMs).toISOString(),
    requiredAssurance: input.requiredAssurance,
    bindingDigest,
  };
  // The realm's authorization endpoint, with the step-up re-authorization parameters. `prompt=login`
  // forces a fresh credential check and `max_age=0` makes the freshness test strict (RP §10.1).
  const url = new URL(config.authorizeEndpoint);
  url.searchParams.set('client_id', config.clientId);
  url.searchParams.set('redirect_uri', config.redirectUri);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('scope', config.scopes.join(' '));
  url.searchParams.set('prompt', 'login');
  url.searchParams.set('max_age', '0');
  url.searchParams.set('state', challenge.challengeId);
  persistStepUpChallenge(port.storage.session, challenge);
  return { ok: true, stepUpUrl: url.toString(), challenge };
}

export function persistStepUpChallenge(
  storage: { set(key: string, value: string): void },
  challenge: StepUpChallenge,
): void {
  storage.set(STORAGE_KEYS.stepUpChallenge, JSON.stringify(challenge));
  storage.set(STORAGE_KEYS.stepUpReturnTo, challenge.returnTo);
}

export function readStepUpChallenge(storage: { get(key: string): string | null }): StepUpChallenge | null {
  const raw = storage.get(STORAGE_KEYS.stepUpChallenge);
  if (raw === null) return null;
  try {
    return JSON.parse(raw) as StepUpChallenge;
  } catch {
    return null;
  }
}

/** A replayed challenge is refused; the challenge is consumed either way. */
export function consumeStepUpChallenge(storage: { remove(key: string): void }): void {
  storage.remove(STORAGE_KEYS.stepUpChallenge);
  storage.remove(STORAGE_KEYS.stepUpReturnTo);
}

/**
 * Satisfy a step-up on resume.
 *
 * The challenge must still exist, still be within its TTL, and the presented operation input
 * must hash to the digest the challenge recorded. A changed input cannot ride an old
 * challenge: the digest is recomputed here and compared in constant time.
 */
export async function satisfyStepUp(
  storage: { get(key: string): string | null; remove(key: string): void },
  digest: DigestPort,
  input: {
    readonly operationId: string;
    readonly requiredAssurance: number;
    readonly operationInput: string;
    readonly nowIso: string;
  },
): Promise<StepUpSatisfyResult | StepUpSatisfyFailure> {
  const challenge = readStepUpChallenge(storage);
  if (challenge === null) return { ok: false, reason: 'step_up_replayed' };
  if (challenge.operationId !== input.operationId || challenge.requiredAssurance !== input.requiredAssurance) {
    consumeStepUpChallenge(storage);
    return { ok: false, reason: 'step_up_unsatisfied' };
  }
  const expiry = Date.parse(challenge.expiresAt);
  const now = Date.parse(input.nowIso);
  if (Number.isNaN(expiry) || Number.isNaN(now) || now > expiry) {
    consumeStepUpChallenge(storage);
    return { ok: false, reason: 'challenge_expired' };
  }
  const presented = await digest.sha256Base64Url(input.operationInput);
  if (!constantTimeEquals(presented, challenge.bindingDigest)) {
    consumeStepUpChallenge(storage);
    return { ok: false, reason: 'binding_mismatch' };
  }
  consumeStepUpChallenge(storage);
  return { ok: true, challenge, satisfiedAt: input.nowIso };
}
function constantTimeEquals(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let out = 0;
  for (let i = 0; i < a.length; i++) out |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return out === 0;
}
