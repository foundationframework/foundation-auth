// @ottili/foundation-auth — subpath "./session"
//
// The client-side session state machine. Pure, total, and generation-bound.
//
// This is one of the four boundaries R0 marked `REWRITE_JUSTIFIED`, and the frozen source says
// why. `O@5af72b13:packages/foundation/auth/src/session-machine.ts` handled `REFRESH_SUCCEEDED`
// like this:
//
//     case "REFRESH_SUCCEEDED":
//       return { ...state, status: "authenticated", expiresAt: event.expiresAt, ... };
//
// No guard of any kind. From `revoked`, from `signed_out`, from anywhere, a refresh that
// resolved late set the session back to authenticated. `AUTHENTICATED` had the same shape. And
// `isExpired` returned `false` when `Date.parse` produced `NaN`, so a malformed expiry was an
// infinite session. Those are not bugs to patch around the edges; they are the reason this file
// is a rewrite.
//
// What replaces them: every credential-bearing event states the generation it was issued
// against, and the machine refuses any event whose generation is not the one it currently
// holds. Terminal states are absorbing, and each terminating event advances the generation, so
// an in-flight refresh that resolves after a sign-out is arithmetically stale rather than
// merely late.
//
// This machine decides nothing about authorization. `services/auth` is the authority and the
// database settles the race with `UPDATE ... WHERE session_id = ? AND generation = ?`; what
// happens here is that the client stops rendering an authenticated shell over a session the
// server has already ended, and stops replaying writes it cannot know the outcome of.
//
// The twelve §12.6 *interruption* states live in ./enterprise-states and are wired into this
// machine here. They are not a second lifecycle: an interruption is a session that is fine and
// blocked, which is exactly why it cannot be modelled as a terminal state and why it cannot be
// modelled as "still active" either. The machine is told which one applies; what it decides is
// the two things that must be true whatever Auth/Core said — the block is entered only on a
// credential that is current, and no in-flight credential can quietly leave it.

import {
  describeAuthBlock,
  planAuthReturn,
  type AuthBlock,
  type EnterpriseAuthState,
} from './enterprise-states.js';

export const MODULE_ID = 'ottili.foundation.auth/session' as const;

export type SessionStatus =
  | 'unknown'
  | 'checking'
  | 'active'
  | 'refreshing'
  | 'reauthentication_required'
  | 'step_up_required'
  | 'interrupted'
  | 'expired'
  | 'revoked'
  | 'signed_out';

/** The absorbing states. Nothing returns from one; re-authentication mints a new session. */
const TERMINAL: ReadonlySet<SessionStatus> = new Set<SessionStatus>([
  'expired',
  'revoked',
  'signed_out',
]);

export function isTerminal(status: SessionStatus): boolean {
  return TERMINAL.has(status);
}

export type TerminalReason =
  | 'idle_timeout'
  | 'absolute_timeout'
  | 'expiry_unreadable'
  | 'user_sign_out'
  | 'administrative_revocation'
  | 'credential_reset'
  | 'replay_detected'
  | 'membership_removed';

export interface SessionState {
  readonly status: SessionStatus;
  /** The generation this client believes it holds. Every credential is checked against it. */
  readonly generation: number;
  /** Advances on company switch. Scopes caches, streams and in-flight work. */
  readonly scopeEpoch: number;
  readonly expiresAt: string | null;
  readonly assuranceLevel: number;
  readonly terminalReason: TerminalReason | null;
  readonly refreshFailures: number;
  /** Where to return after re-authentication. Always a validated relative path. */
  readonly returnTo: string | null;
  /**
   * Which of the twelve §12.6 states is blocking this session, or null.
   *
   * Non-null exactly when `status === 'interrupted'` — that invariant is what stops a caller
   * from rendering an "you can resolve this" shell over a session that is not blocked, or a
   * bare terminal screen over one that is. `step_up_required` is deliberately a *different*
   * thing from a `step_up_required` interruption: this field is a reason the session is held,
   * the `step_up_required` status is a lifecycle step the session is in.
   */
  readonly interruption: EnterpriseAuthState | null;
  /**
   * Set when a mutation was attempted while the session was not usable.
   *
   * The flag exists so the shell can tell the user their change was not saved. What it must
   * never do is trigger a replay: a write whose outcome is unknown and whose session has since
   * ended is exactly the write that must be re-authorised by a human, not retried by a timer.
   */
  readonly blockedMutation: boolean;
}

export const INITIAL_SESSION: SessionState = Object.freeze({
  status: 'unknown',
  generation: 0,
  scopeEpoch: 0,
  expiresAt: null,
  assuranceLevel: 0,
  terminalReason: null,
  refreshFailures: 0,
  returnTo: null,
  interruption: null,
  blockedMutation: false,
});

/**
 * Events, split by whether they carry a generation.
 *
 * The split is the type system doing the work the v1 machine did not: an event that reports the
 * outcome of a credential operation cannot be constructed without naming the generation it was
 * issued against, so a caller cannot forget to supply it.
 */
export type SessionEvent =
  | { readonly type: 'check_started' }
  | {
      readonly type: 'established';
      readonly generation: number;
      readonly scopeEpoch: number;
      readonly expiresAt: string;
      readonly assuranceLevel: number;
    }
  | { readonly type: 'refresh_started'; readonly presentedGeneration: number }
  | {
      readonly type: 'refresh_succeeded';
      readonly presentedGeneration: number;
      readonly generation: number;
      readonly expiresAt: string;
      readonly assuranceLevel?: number;
    }
  | {
      readonly type: 'refresh_failed';
      readonly presentedGeneration: number;
      readonly retryable: boolean;
    }
  | { readonly type: 'reauthentication_required'; readonly returnTo: string | null }
  | { readonly type: 'step_up_required'; readonly returnTo: string | null }
  /**
   * Auth/Core reported one of the twelve §12.6 interruption states.
   *
   * Generation-bound like every other credential-bearing event, because an interruption that
   * arrived against a session this client has already left behind is a decision about a
   * session that no longer exists.
   */
  | {
      readonly type: 'interrupted';
      readonly presentedGeneration: number;
      readonly state: EnterpriseAuthState;
      /** The deep link the user was heading to. Kept only if the block allows it. */
      readonly returnTo: string | null;
    }
  /**
   * Auth/Core reported the block lifted — the user passed MFA, an administrator approved the
   * device, the terms were accepted. Carries the generation the clearance was issued against
   * and the assurance the clearance establishes, when it establishes one (a step-up does).
   */
  | {
      readonly type: 'interruption_cleared';
      readonly presentedGeneration: number;
      readonly assuranceLevel?: number;
    }
  | {
      readonly type: 'step_up_satisfied';
      readonly presentedGeneration: number;
      readonly assuranceLevel: number;
    }
  | { readonly type: 'company_switched'; readonly generation: number; readonly scopeEpoch: number }
  | { readonly type: 'terminated'; readonly generation: number; readonly reason: TerminalReason }
  | { readonly type: 'mutation_blocked' }
  | { readonly type: 'clock_tick'; readonly nowIso: string };

export type Refusal =
  | 'session_generation_stale'
  | 'session_terminated'
  /** A credential operation arrived while an §12.6 block was still in force. */
  | 'session_interrupted'
  | 'not_applicable';

/**
 * Events that report the outcome of a credential operation, and so must not be applied while
 * an interruption is in force — see the guard in `applySessionEvent`.
 */
const CREDENTIAL_EVENTS: ReadonlySet<SessionEvent['type']> = new Set<SessionEvent['type']>([
  'refresh_started',
  'refresh_succeeded',
  'refresh_failed',
  'step_up_satisfied',
]);

export interface Transition {
  readonly state: SessionState;
  /** Null when the event was applied. Otherwise why it was refused, for telemetry and tests. */
  readonly refused: Refusal | null;
}

const keep = (state: SessionState, refused: Refusal): Transition => ({ state, refused });
const to = (state: SessionState): Transition => ({ state, refused: null });

/**
 * Apply one event.
 *
 * Total: every (state, event) pair has a defined result, and an event that does not apply leaves
 * the state untouched with a stated reason rather than throwing. A stray message from a
 * background tab must never crash a shell — but it must also never be silently absorbed, which
 * is why the refusal is returned instead of swallowed.
 */
export function applySessionEvent(state: SessionState, event: SessionEvent): Transition {
  // Terminal first, before anything reads the event's payload. This ordering is the fix for the
  // v1 defect: there is no branch below that can be reached from a terminal state, so no late
  // credential result can revive one.
  if (isTerminal(state.status) && event.type !== 'check_started') {
    return keep(state, 'session_terminated');
  }

  // An interruption is not a terminal state, so the absorbing guard above deliberately does not
  // cover it — and it must not, because an interruption is recoverable and the session behind
  // it is still real. What it does have to guarantee is that no credential result quietly walks
  // the user out of a block they have not cleared.
  //
  // This is the v1 resurrection defect one level down. A refresh started before the interruption
  // resolves after it, presenting a generation that is *still current* — the interruption does
  // not advance the generation, because the session was never reissued and the client must
  // stay able to present its real token afterwards. So the generation guard cannot catch it
  // and a status check on `refresh_succeeded` alone would let it set `active` over an MFA or
  // step-up gate the user never passed. Every credential-bearing event is refused here, by
  // name, until the block is cleared or the session really is over.
  if (state.status === 'interrupted' && CREDENTIAL_EVENTS.has(event.type)) {
    return keep(state, 'session_interrupted');
  }

  switch (event.type) {
    case 'check_started':
      if (state.status === 'active' || state.status === 'refreshing') {
        return keep(state, 'not_applicable');
      }
      // A check from a terminal state starts a *new* session attempt; it does not resume the
      // old one, which is why the generation resets to zero rather than being carried.
      return to({ ...INITIAL_SESSION, status: 'checking' });

    case 'established':
      return to({
        ...state,
        status: 'active',
        generation: event.generation,
        scopeEpoch: event.scopeEpoch,
        expiresAt: event.expiresAt,
        assuranceLevel: event.assuranceLevel,
        refreshFailures: 0,
        terminalReason: null,
        // A fresh establishment supersedes any block: there is a new session, so the old
        // interruption is not a fact about it any more.
        interruption: null,
      });

    case 'refresh_started':
      if (event.presentedGeneration !== state.generation) {
        return keep(state, 'session_generation_stale');
      }
      if (state.status !== 'active') return keep(state, 'not_applicable');
      return to({ ...state, status: 'refreshing' });

    case 'refresh_succeeded': {
      // Equality, not `>=`. A generation from the future is as wrong as one from the past: the
      // server never issues a generation this client has not been told about, so a higher one
      // means the response belongs to a different session.
      if (event.presentedGeneration !== state.generation) {
        return keep(state, 'session_generation_stale');
      }
      return to({
        ...state,
        status: 'active',
        generation: event.generation,
        expiresAt: event.expiresAt,
        assuranceLevel: event.assuranceLevel ?? state.assuranceLevel,
        refreshFailures: 0,
      });
    }

    case 'refresh_failed': {
      if (event.presentedGeneration !== state.generation) {
        return keep(state, 'session_generation_stale');
      }
      const refreshFailures = state.refreshFailures + 1;
      // A non-retryable failure means the refresh token itself is gone. Backing off against a
      // server that will never say yes only delays telling the user the truth.
      if (!event.retryable || refreshFailures >= MAX_REFRESH_ATTEMPTS) {
        return to({
          ...state,
          status: 'expired',
          terminalReason: 'idle_timeout',
          generation: state.generation + 1,
          refreshFailures,
        });
      }
      return to({ ...state, status: 'active', refreshFailures });
    }

    case 'reauthentication_required':
      return to({
        ...state,
        status: 'reauthentication_required',
        returnTo: event.returnTo,
        // A more specific lifecycle step supersedes a held block and carries its own return
        // target. Leaving `interruption` set here would break the invariant that a non-null
        // interruption means `status === 'interrupted'`, and a shell reading both would show a
        // step-up over an MFA screen.
        interruption: null,
      });

    case 'step_up_required':
      return to({
        ...state,
        status: 'step_up_required',
        returnTo: event.returnTo,
        interruption: null,
      });

    case 'interrupted': {
      if (event.presentedGeneration !== state.generation) {
        return keep(state, 'session_generation_stale');
      }
      const block = describeAuthBlock(event.state);
      // Three of the twelve do not interrupt: they end the session. Accepting one here would
      // let a caller paint "You can resolve this — you'll be returned to where you were" over a
      // session that is already dead, which is the second, less honest denial the §12.6 model
      // exists to prevent. Those arrive as `terminated` and the absorbing guard handles them.
      if (!block.interrupts) return keep(state, 'not_applicable');
      // There is no session to hold before one exists.
      if (state.status === 'unknown' || state.status === 'checking') {
        return keep(state, 'not_applicable');
      }
      return to({
        ...state,
        status: 'interrupted',
        interruption: event.state,
        // The deep link is not the caller's to keep. §12.6 decides: the states nothing resolves
        // drop it, and a target that is not a safe same-origin path is dropped, so a block can
        // never be used to park someone on (or to leak a credential through) an address of the
        // caller's choosing.
        returnTo: planReturnTo(block, event.returnTo),
      });
    }

    case 'interruption_cleared': {
      if (event.presentedGeneration !== state.generation) {
        return keep(state, 'session_generation_stale');
      }
      if (state.status !== 'interrupted') return keep(state, 'not_applicable');
      return to({
        ...state,
        status: 'active',
        interruption: null,
        assuranceLevel: event.assuranceLevel ?? state.assuranceLevel,
        // `returnTo` survives on purpose. The detour exists so the user gets back to the thing
        // they were doing; clearing the block and dropping to the home page instead would make
        // `keepsReturnTo` a promise the machine did not keep.
      });
    }

    case 'step_up_satisfied':
      if (event.presentedGeneration !== state.generation) {
        return keep(state, 'session_generation_stale');
      }
      if (state.status !== 'step_up_required' && state.status !== 'reauthentication_required') {
        return keep(state, 'not_applicable');
      }
      return to({
        ...state,
        status: 'active',
        assuranceLevel: event.assuranceLevel,
        returnTo: null,
      });

    case 'company_switched':
      // A switch advances both numbers. The generation change invalidates every credential in
      // flight; the epoch change invalidates every cache key, stream and queued job. One
      // without the other leaves half the client pointed at the previous company.
      return to({
        ...state,
        status: 'active',
        generation: event.generation,
        scopeEpoch: event.scopeEpoch,
        refreshFailures: 0,
        blockedMutation: false,
        interruption: null,
      });

    case 'terminated':
      /*
       * A termination always applies. There is deliberately no generation guard here, and the
       * first version of this file had one — which the exhaustive ordering test caught: with
       * `refresh_started, refresh_succeeded, terminated`, the rotation advanced the generation
       * past the sign-out's, the sign-out was dropped as stale, and the session stayed active.
       *
       * The asymmetry with `refresh_succeeded` is the point. A refresh is a *credential
       * presentation*, and a stale credential must lose. A termination is an *authority
       * statement* — the server has ended this session — and it cannot be outrun by a rotation
       * that was already in flight. The failure directions are not comparable either: dropping a
       * termination leaves a revoked person signed in, while applying a late one signs someone
       * out who would have had to sign in again anyway.
       */
      return to({
        ...state,
        status: terminalStatusFor(event.reason),
        terminalReason: event.reason,
        // The generation advances past the terminating event, so anything still in flight that
        // was issued against the old one is stale by construction rather than by a race.
        generation: Math.max(state.generation, event.generation) + 1,
        expiresAt: null,
        assuranceLevel: 0,
        // A terminated session is not a held one. Whatever block was in force is now history,
        // and `terminalReason` is the fact that ended it.
        interruption: null,
      });

    case 'mutation_blocked':
      return to({ ...state, blockedMutation: true });

    case 'clock_tick':
      return to(applyClock(state, event.nowIso));
  }
}

function terminalStatusFor(reason: TerminalReason): SessionStatus {
  switch (reason) {
    case 'user_sign_out':
      return 'signed_out';
    case 'administrative_revocation':
    case 'credential_reset':
    case 'replay_detected':
    case 'membership_removed':
      return 'revoked';
    case 'idle_timeout':
    case 'absolute_timeout':
    case 'expiry_unreadable':
      return 'expired';
  }
}

/**
 * The return target this machine will actually hold, given the block in force.
 *
 * Two independent refusals, and both are needed. `planAuthReturn` is §12.6's: the states
 * nothing resolves drop the deep link, and a target carrying a credential is dropped because a
 * stored, logged, reused return URL outlives the session it came from. The relative-path check
 * is this machine's own: `SessionState.returnTo` is documented as a validated relative path,
 * and `planAuthReturn` is a *credential* filter, not an *origin* filter — handing it
 * `https://elsewhere.example` would pass it through unchanged and the shell would navigate.
 */
function planReturnTo(block: AuthBlock, returnTo: string | null): string | null {
  const planned = planAuthReturn(block, returnTo);
  if (planned === null) return null;
  return isRelativeReturnPath(planned) ? planned : null;
}

function isRelativeReturnPath(value: string): boolean {
  if (!value.startsWith('/')) return false;
  // `//host` and `/\host` are protocol-relative URLs wearing a path's clothes.
  if (value.startsWith('//') || value.startsWith('/\\')) return false;
  // A control character can end the path early once something parses it as a URL.
  return !/[\u0000-\u001f\u007f]/.test(value);
}

/**
 * Advance the clock.
 *
 * An unreadable expiry terminates the session. The v1 helper returned `false` here — "not
 * expired" — which made a malformed timestamp an unlimited one; the direction of that mistake
 * is what makes it worth a named terminal reason rather than a silent correction.
 */
export function applyClock(state: SessionState, nowIso: string): SessionState {
  if (isTerminal(state.status) || state.expiresAt === null) return state;
  const expiry = Date.parse(state.expiresAt);
  if (Number.isNaN(expiry)) {
    return {
      ...state,
      status: 'expired',
      terminalReason: 'expiry_unreadable',
      generation: state.generation + 1,
      expiresAt: null,
      interruption: null,
    };
  }
  const now = Date.parse(nowIso);
  if (Number.isNaN(now)) {
    // A caller that cannot say what time it is gets no answer either. Assuming "now" would
    // make the machine's behaviour depend on a value nobody supplied.
    return {
      ...state,
      status: 'expired',
      terminalReason: 'expiry_unreadable',
      generation: state.generation + 1,
      expiresAt: null,
      interruption: null,
    };
  }
  if (now >= expiry) {
    return {
      ...state,
      status: 'expired',
      terminalReason: 'absolute_timeout',
      generation: state.generation + 1,
      expiresAt: null,
      interruption: null,
    };
  }
  return state;
}

/** Beyond this many consecutive failures, refreshing is not going to start working. */
export const MAX_REFRESH_ATTEMPTS = 3;

/** Exponential backoff, capped. */
export function refreshBackoffMs(failures: number): number {
  return Math.min(30_000, 1_000 * 2 ** Math.max(0, failures));
}

/** A fixed lead time before expiry, so a refresh is attempted while one can still succeed. */
export const REFRESH_LEAD_TIME_MS = 60_000;

export function millisUntilRefresh(state: SessionState, nowIso: string): number | null {
  if (state.expiresAt === null || isTerminal(state.status)) return null;
  const expiry = Date.parse(state.expiresAt);
  const now = Date.parse(nowIso);
  if (Number.isNaN(expiry) || Number.isNaN(now)) return null;
  return Math.max(0, expiry - now - REFRESH_LEAD_TIME_MS);
}

/** Only an active session may issue a mutation. A refresh in flight is not good enough. */
export function canMutate(state: SessionState): boolean {
  return state.status === 'active';
}

/** Reads continue during a refresh, so the shell does not flicker on every rotation. */
export function canRead(state: SessionState): boolean {
  return state.status === 'active' || state.status === 'refreshing';
}

/** Replay every event in order. Used by the property tests to explore orderings. */
export function reduceSession(
  state: SessionState,
  events: readonly SessionEvent[],
): { readonly state: SessionState; readonly refusals: readonly Refusal[] } {
  const refusals: Refusal[] = [];
  let current = state;
  for (const event of events) {
    const transition = applySessionEvent(current, event);
    current = transition.state;
    if (transition.refused) refusals.push(transition.refused);
  }
  return { state: current, refusals };
}
