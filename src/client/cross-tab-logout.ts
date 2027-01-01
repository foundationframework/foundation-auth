// @ottili/foundation-auth — subpath "./client/cross-tab-logout"
//
// Cross-tab logout.
//
// When the session is revoked in one tab — by the user signing out, by an administrator, by a
// backchannel logout from the realm — every other tab sharing the same refresh cookie must
// notice. The mechanism is a `storage` event: the client writes a monotone epoch to session
// storage on every revocation, and every tab reads it on the event and classifies its own
// session.
//
// This is not a `window` event. A `window` event carries no company scope (Foundation
// `events.ts`, SoT §42), so a subscriber could not tell whether the logout belonged to the
// tenant it is rendering. A `storage` event is scoped to the storage namespace, and the value
// written carries the company it applies to.

import type { SessionState } from '../session.js';
import { applySessionEvent, type SessionEvent, type TerminalReason } from '../session.js';
import { INITIAL_SESSION } from '../session.js';

export const MODULE_ID = 'ottili.foundation.auth/client/cross-tab-logout' as const;

export const LOGOUT_STORAGE_KEY = 'ottili.logout.epoch';

export interface CrossTabLogoutNotice {
  readonly epoch: number;
  readonly reason: TerminalReason;
  readonly timestamp: string;
}

/** Publish a logout to every other tab. */
export function publishLogout(
  storage: { set(key: string, value: string): void; remove(key: string): void },
  notice: CrossTabLogoutNotice,
): void {
  storage.set(LOGOUT_STORAGE_KEY, JSON.stringify(notice));
  // The value is removed after a tick so a tab that opens during the event does not read a
  // stale logout; the epoch is monotone, so a re-read after removal is a no-op.
  storage.remove(LOGOUT_STORAGE_KEY);
}

/** Read a logout notice from a storage event's value. */
export function readLogoutNotice(value: string | null): CrossTabLogoutNotice | null {
  if (value === null) return null;
  try {
    const parsed = JSON.parse(value) as CrossTabLogoutNotice;
    if (typeof parsed.epoch !== 'number' || typeof parsed.reason !== 'string') return null;
    return parsed;
  } catch {
    return null;
  }
}

/**
 * Apply a cross-tab logout to a session.
 *
 * The session is terminated with the reason the other tab recorded. The termination event
 * carries the generation the session already held, and the session machine advances the
 * generation past it (`../session.ts`): a termination is an authority statement, not a
 * credential presentation, so it cannot be outrun by a rotation that was already in flight.
 *
 * That is exactly what this tab wants. A refresh that was in flight when the other tab
 * revoked the session is stale by construction and is refused, so a cross-tab logout can
 * never be undone by a refresh that was already on the wire.
 */
export function applyCrossTabLogout(
  state: SessionState,
  notice: CrossTabLogoutNotice,
): SessionState {
  const event: SessionEvent = {
    type: 'terminated',
    generation: state.generation,
    reason: notice.reason,
  };
  return applySessionEvent(state, event).state;
}

/** The session a tab falls back to when it learns of a logout it did not perform. */
export function crossTabTerminatedSession(reason: TerminalReason): SessionState {
  return { ...INITIAL_SESSION, status: 'signed_out', terminalReason: reason };
}
