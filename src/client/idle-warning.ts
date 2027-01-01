// @ottili/foundation-auth — subpath "./client/idle-warning"
//
// Idle-timeout warning.
//
// A session that is about to expire gets a warning before it expires, so the user can decide
// whether to stay. The warning is a *warning*, never a decision: it does not extend the
// session and it does not stop the expiry. What it does is give the shell a moment to render
// "your session expires in N minutes" without the user discovering the expiry by losing a
// write.
//
// The lead time is fixed (`REFRESH_LEAD_TIME_MS` in `session.ts`); this module only decides when
// to start showing the warning and when to stop.

import type { SessionState } from '../session.js';
import { REFRESH_LEAD_TIME_MS, isTerminal } from '../session.js';

export const MODULE_ID = 'ottili.foundation.auth/client/idle-warning' as const;

/** The warning is shown during the last lead time before expiry. */
export const WARNING_WINDOW_MS = REFRESH_LEAD_TIME_MS;

export interface IdleWarningState {
  readonly visible: boolean;
  readonly remainingMs: number | null;
  readonly secondsRemaining: number | null;
}

/**
 * Compute the idle-warning state for a session at a point in time.
 *
 * A terminal session has no warning: there is nothing left to warn about. A session without an
// expiry has no warning either — an infinite session is not a session that is about to expire.
 */
export function idleWarningState(state: SessionState, nowIso: string): IdleWarningState {
  if (isTerminal(state.status) || state.expiresAt === null) {
    return { visible: false, remainingMs: null, secondsRemaining: null };
  }
  const expiry = Date.parse(state.expiresAt);
  const now = Date.parse(nowIso);
  if (Number.isNaN(expiry) || Number.isNaN(now)) {
    return { visible: false, remainingMs: null, secondsRemaining: null };
  }
  const remainingMs = expiry - now;
  if (remainingMs <= 0) {
    return { visible: false, remainingMs: 0, secondsRemaining: 0 };
  }
  if (remainingMs <= WARNING_WINDOW_MS) {
    return { visible: true, remainingMs, secondsRemaining: Math.ceil(remainingMs / 1000) };
  }
  return { visible: false, remainingMs, secondsRemaining: Math.ceil(remainingMs / 1000) };
}
