/**
 * Enterprise auth states and draft recovery — SoT §12.4, §12.6.
 *
 * §12.6 lists twelve states a session can be in that are neither "signed in" nor "signed
 * out", and ends with the line that decides where this file's responsibility stops: *"Die
 * Entscheidung kommt von Auth/Core."* Foundation never decides that MFA is required. It is
 * told, and its job is to say what happened and what to do about it.
 *
 * Doing that well is not decoration. The twelve states split three ways and the split is the
 * whole point:
 *
 * **Some the user can resolve right now** — MFA, a passkey, a step-up, accepting terms.
 * These lead somewhere, and the deep link they were heading to must survive the detour.
 *
 * **Some need somebody else** — an IP allowlist, conditional access, device approval. The
 * message has to name *who*, because "contact support" sends a person to a queue that cannot
 * help them while their administrator, who can, never hears about it.
 *
 * **Some nothing helps** — removed from the company, product grant withdrawn, account
 * suspended. Offering "Try again" here is worse than useless, and keeping the deep link is a
 * second denial: sending someone back to a page they no longer have access to just repeats
 * the refusal in a less honest form.
 *
 * Ported from Foundation v1 (packages/foundation/auth/src/enterprise-states.ts) unchanged --
 * a real gap. v2's real ./session (the client-side session lifecycle machine: active,
 * expired, reauthentication_required, step_up_required, revoked, signed_out) and ./navigation
 * (where to send the user for each of those) do not model these twelve *reasons* a session is
 * blocked, nor safe draft recovery once it clears. `step_up_required` is the one state name
 * both files share -- v2's is a session-lifecycle status, this module's is one of twelve
 * *interruption* states with its own description/resolution-path/action; they answer
 * different questions and are not the same type.
 */

export type EnterpriseAuthState =
  | 'mfa_required'
  | 'passkey_required'
  | 'password_reset'
  | 'terms_acceptance'
  | 'email_verification'
  | 'device_approval'
  | 'conditional_access'
  | 'ip_allowlist'
  | 'account_suspended'
  | 'membership_removed'
  | 'product_grant_removed'
  | 'step_up_required';

/** Every state §12.6 names, in the chapter's order. */
export const ENTERPRISE_AUTH_STATES: readonly EnterpriseAuthState[] = [
  'mfa_required',
  'passkey_required',
  'password_reset',
  'terms_acceptance',
  'email_verification',
  'device_approval',
  'conditional_access',
  'ip_allowlist',
  'account_suspended',
  'membership_removed',
  'product_grant_removed',
  'step_up_required',
];

/** Who can actually clear this block. */
export type ResolutionPath = 'self' | 'administrator' | 'support' | 'none';

export type AuthActionKind =
  | 'continue'
  | 'sign_in'
  | 'switch_account'
  | 'choose_company'
  | 'contact_administrator'
  | 'contact_support';

export interface AuthAction {
  label: string;
  kind: AuthActionKind;
}

export interface AuthBlock {
  state: EnterpriseAuthState;
  title: string;
  /** Customer-safe. Never the policy's internals — §10.5, §33.1. */
  description: string;
  resolvedBy: ResolutionPath;
  /**
   * The one action that actually helps, or null when none does.
   *
   * One rather than a menu: a screen that offers three buttons when only one of them can
   * work is a screen that makes the user guess.
   */
  action: AuthAction | null;
  /**
   * Whether the deep link the user was heading to survives.
   *
   * False for the states nothing resolves. Returning someone to a page they no longer have
   * access to repeats the refusal in a less honest form.
   */
  keepsReturnTo: boolean;
  /** Whether an unsent draft is still worth keeping for them (§12.4). */
  keepsDraft: boolean;
  /**
   * True when the session itself is fine and this merely interrupts. An interruption keeps
   * the shell around it; a terminated session does not.
   */
  interrupts: boolean;
  /** Present only when there is genuinely something for support to look up (§10.4). */
  supportId?: string;
}

export interface AuthBlockContext {
  companyName?: string;
  productName?: string;
  /** How to reach whoever can clear an administrator-resolvable block. */
  administratorContact?: string;
  supportId?: string;
}

/**
 * Turns a decision made by Auth/Core into something a person can act on.
 *
 * Deliberately total over `EnterpriseAuthState`: a state added to the contract without a
 * description here becomes a type error rather than a blank screen in production.
 */
export function describeAuthBlock(
  state: EnterpriseAuthState,
  context: AuthBlockContext = {},
): AuthBlock {
  const company = context.companyName ?? 'this company';
  const product = context.productName ?? 'this product';
  const base = { state, ...(context.supportId ? { supportId: context.supportId } : {}) };

  switch (state) {
    case 'mfa_required':
      return {
        ...base,
        title: 'Confirm it is you',
        description: 'This company requires a second factor before you can continue.',
        resolvedBy: 'self',
        action: { label: 'Continue', kind: 'continue' },
        keepsReturnTo: true,
        keepsDraft: true,
        interrupts: true,
      };

    case 'passkey_required':
      return {
        ...base,
        title: 'A passkey is required',
        description: `${company} requires a passkey to sign in. You can set one up now.`,
        resolvedBy: 'self',
        action: { label: 'Set up a passkey', kind: 'continue' },
        keepsReturnTo: true,
        keepsDraft: true,
        interrupts: true,
      };

    case 'password_reset':
      return {
        ...base,
        title: 'Set a new password',
        description: 'Your password must be changed before you can continue.',
        resolvedBy: 'self',
        action: { label: 'Set a new password', kind: 'continue' },
        keepsReturnTo: true,
        // A password change ends the current session, and a draft held across a credential
        // change is a draft held across a plausible account takeover.
        keepsDraft: false,
        interrupts: true,
      };

    case 'terms_acceptance':
      return {
        ...base,
        title: 'Accept the updated terms',
        description: 'The terms of use have changed. Review and accept them to continue.',
        resolvedBy: 'self',
        action: { label: 'Review the terms', kind: 'continue' },
        keepsReturnTo: true,
        keepsDraft: true,
        interrupts: true,
      };

    case 'email_verification':
      return {
        ...base,
        title: 'Verify your email address',
        description: 'We sent you a verification link. Open it to finish signing in.',
        resolvedBy: 'self',
        action: { label: 'Send it again', kind: 'continue' },
        keepsReturnTo: true,
        keepsDraft: true,
        interrupts: true,
      };

    case 'step_up_required':
      return {
        ...base,
        // Deliberately *not* the MFA headline. A second factor and a step-up are both "prove
        // it is you", and a screen whose job is to say which one this is cannot open with the
        // one word that fits both. Before this they were the only pair of the twelve that
        // shared a title, so a user who could not tell them apart had been told by the screen
        // that the difference did not matter.
        title: 'Confirm this action is yours',
        description: 'This action needs a stronger confirmation than your current sign-in.',
        resolvedBy: 'self',
        action: { label: 'Confirm', kind: 'continue' },
        keepsReturnTo: true,
        // The whole point of a step-up: the user came here to do something, and the draft is
        // that something.
        keepsDraft: true,
        interrupts: true,
      };

    case 'device_approval':
      return {
        ...base,
        title: 'This device needs approval',
        description: approvalNeeded(
          'An administrator has to approve this device before it can be used.',
          context.administratorContact,
        ),
        resolvedBy: 'administrator',
        action: administratorAction(context.administratorContact),
        keepsReturnTo: true,
        keepsDraft: true,
        interrupts: true,
      };

    case 'conditional_access':
      return {
        ...base,
        title: 'Access is restricted right now',
        description: approvalNeeded(
          // Deliberately no detail about which condition failed: the rules are the company's
          // security posture, and reciting them to whoever is at the keyboard is a map.
          `${company} restricts access under some conditions, and one of them applies.`,
          context.administratorContact,
        ),
        resolvedBy: 'administrator',
        action: administratorAction(context.administratorContact),
        keepsReturnTo: true,
        keepsDraft: true,
        interrupts: true,
      };

    case 'ip_allowlist':
      return {
        ...base,
        title: 'This network is not allowed',
        description: approvalNeeded(
          `${company} only allows access from approved networks.`,
          context.administratorContact,
        ),
        resolvedBy: 'administrator',
        action: administratorAction(context.administratorContact),
        // The user may well come back on the office network and want to land where they were.
        keepsReturnTo: true,
        keepsDraft: true,
        interrupts: true,
      };

    case 'membership_removed':
      return {
        ...base,
        title: `You no longer have access to ${company}`,
        description:
          'Your membership was removed. If you belong to another company, you can switch to it.',
        resolvedBy: 'none',
        // Not "try again" — nothing about trying again helps. Switching companies might.
        action: { label: 'Choose another company', kind: 'choose_company' },
        keepsReturnTo: false,
        keepsDraft: false,
        interrupts: false,
      };

    case 'product_grant_removed':
      return {
        ...base,
        title: `You no longer have access to ${product}`,
        description: `Your access to ${product} was removed. Your other products are unaffected.`,
        resolvedBy: 'none',
        action: { label: 'Choose another company', kind: 'choose_company' },
        keepsReturnTo: false,
        keepsDraft: false,
        interrupts: false,
      };

    case 'account_suspended':
      return {
        ...base,
        title: 'This account is suspended',
        description:
          'Signing in again will not change this. Support can tell you why and what happens next.',
        resolvedBy: 'support',
        action: { label: 'Contact support', kind: 'contact_support' },
        keepsReturnTo: false,
        keepsDraft: false,
        interrupts: false,
      };
  }
}

function administratorAction(contact?: string): AuthAction {
  return {
    label: contact ? `Contact ${contact}` : 'Contact your administrator',
    kind: 'contact_administrator',
  };
}

function approvalNeeded(sentence: string, contact?: string): string {
  return contact ? `${sentence} Ask ${contact} to approve it.` : sentence;
}

/** Whether the person at the keyboard can clear this themselves. */
export function isSelfResolvable(state: EnterpriseAuthState): boolean {
  return describeAuthBlock(state).resolvedBy === 'self';
}

/**
 * The deep link to return to once the block clears, or null when it should be dropped.
 *
 * Dropped for the states nothing resolves, and dropped for a link that carries a credential:
 * a return URL is stored, logged and reused, so a token inside one outlives the session it
 * came from (§33.5).
 */
export function planAuthReturn(block: AuthBlock, returnTo: string | null): string | null {
  if (!block.keepsReturnTo || !returnTo) return null;
  return hasCredentialParam(returnTo) ? null : returnTo;
}

const CREDENTIAL_PARAMS = ['token', 'access_token', 'id_token', 'api_key', 'secret', 'code'];

function hasCredentialParam(url: string): boolean {
  try {
    const parsed = new URL(url, 'https://placeholder.invalid');
    const fragment = parsed.hash.startsWith('#') ? parsed.hash.slice(1) : parsed.hash;
    const names = [
      ...[...parsed.searchParams.keys()],
      ...(fragment.includes('=') ? [...new URLSearchParams(fragment).keys()] : []),
    ];
    return names.some((name) => CREDENTIAL_PARAMS.includes(name.toLowerCase()));
  } catch {
    return false;
  }
}

// --- Safe draft recovery (SoT §12.4) -------------------------------------------------------------

/**
 * An unsent draft held while the session was unusable.
 *
 * Carries a `summary` rather than the values, because this record is what the recovery
 * prompt renders and a prompt that reprints a salary or a bank detail has disclosed it to
 * whoever is now at the screen.
 */
export interface PendingDraft {
  key: string;
  savedAt: string;
  /** Short human description. Never the field values. */
  summary: string;
  /** The actor the draft was composed by. */
  actorId: string;
  /** True when replaying this would perform a write. */
  write: boolean;
  /** Where the draft belongs, so it is not offered inside a different company (§11). */
  companyId?: string;
}

export type DraftRecovery =
  | {
      action: 'offer';
      draft: PendingDraft;
      /** Always false. §12.4: "keine automatische Wiederholung unsicherer Writes". */
      autoSubmit: false;
      note: string;
    }
  | { action: 'discard'; reason: DraftDiscardReason; detail: string };

export type DraftDiscardReason =
  | 'different_actor'
  | 'different_company'
  | 'expired'
  | 'state_discards_drafts';

/** A draft older than this is more likely to confuse than to help. */
export const DRAFT_MAX_AGE_MS = 24 * 60 * 60 * 1000;

export interface DraftRecoveryContext {
  /** Who is signed in now — not necessarily who saved the draft. */
  actorId: string;
  companyId?: string;
  /** The block that interrupted them, when there was one. */
  block?: AuthBlock;
  maxAgeMs?: number;
  now?: Date;
}

/**
 * Whether an unsent draft should be offered back after the session becomes usable again.
 *
 * The rule that matters most is the one about a different actor. A session ends on a shared
 * machine, somebody else signs in, and restoring the draft would hand them a half-written
 * message — and, if it auto-submitted, would send it under their name. So the draft is
 * discarded when the actor changed, and it is *never* submitted automatically even when
 * everything matches: §12.4 is explicit that unsafe writes are not replayed. The user is
 * offered their work back and decides.
 */
export function planDraftRecovery(
  draft: PendingDraft,
  context: DraftRecoveryContext,
): DraftRecovery {
  if (draft.actorId !== context.actorId) {
    return {
      action: 'discard',
      reason: 'different_actor',
      detail: 'The draft belongs to the account that was signed in before.',
    };
  }

  if (draft.companyId && context.companyId && draft.companyId !== context.companyId) {
    // Company scope is the tenant boundary (§11). A draft composed in one company must not
    // surface in another, however convenient carrying it across would be.
    return {
      action: 'discard',
      reason: 'different_company',
      detail: 'The draft belongs to a different company.',
    };
  }

  if (context.block && !context.block.keepsDraft) {
    return {
      action: 'discard',
      reason: 'state_discards_drafts',
      detail: 'This sign-in interruption clears unsent work.',
    };
  }

  const now = (context.now ?? new Date()).getTime();
  const savedAt = Date.parse(draft.savedAt);
  const maxAge = context.maxAgeMs ?? DRAFT_MAX_AGE_MS;
  if (!Number.isFinite(savedAt) || now - savedAt > maxAge) {
    return {
      action: 'discard',
      reason: 'expired',
      detail: 'The draft is too old to be useful.',
    };
  }

  return {
    action: 'offer',
    draft,
    autoSubmit: false,
    note: draft.write
      ? 'Your unsent changes were kept. Review them before saving — nothing was submitted while you were signed out.'
      : 'Your unsent changes were kept.',
  };
}
