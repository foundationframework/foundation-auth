// @ottili/foundation-auth — subpath "./client/props"
//
// The public prop types of the browser auth client.
//
// Every component of this subpath takes its props from this file, and the barrel exports
// them. A prop that is not declared here does not exist, and the contract document lists
// the same names.
//
// SSR-safe: this file holds types only. It imports nothing that touches the browser and
// performs no side effect at import time.

import type { ReactElement, ReactNode, Ref } from 'react';
import type { AuthI18nValue } from './i18n/provider.js';

/** The state the shell renders. `idle` and `terminated` are overlays over `active`. */
export type AuthShellStatus = 'signed_out' | 'active' | 'idle' | 'terminated';

/** The state of the step-up modal. */
export type StepUpModalState = 'idle' | 'prompting' | 'counting' | 'error';

/** The state of the company picker. */
export type CompanySwitcherState = 'loading' | 'empty' | 'ready' | 'switching' | 'error';

/** The kind of refusal the policy surface shows. */
export type PolicyErrorKind = 'forbidden' | 'dependency' | 'network';

/** The variant of the auth button. */
export type AuthButtonVariant = 'primary' | 'secondary';

export interface AuthShellProps {
  /** The i18n runtime the shell renders its own copy with. Required: the shell never guesses a locale. */
  readonly i18n: AuthI18nValue;
  /** The state to render. Controlled: the shell holds no session state of its own. */
  readonly status: AuthShellStatus;
  /** Minutes left before the session expires. `null` while there is no countdown. */
  readonly idleMinutes: number | null;
  /** The refusal to show, or `null`. */
  readonly policyError: { readonly kind: PolicyErrorKind; readonly detail?: string } | null;
  /** The user asked to stay signed in. */
  readonly onStay: () => void;
  /** The user dismissed the idle warning. */
  readonly onIdleDismiss: () => void;
  /** The user dismissed the cross-tab banner. */
  readonly onCrossTabDismiss: () => void;
  /** The user asked to retry the refused action. Optional: without it the surface shows no retry. */
  readonly onPolicyRetry?: () => void;
  /** The user closed the refusal surface. */
  readonly onPolicyClose: () => void;
  /** The user asked to sign in. */
  readonly onSignIn: () => void;
  /** The application content, rendered while the session is active. */
  readonly children?: ReactNode;
}

export interface AuthButtonProps {
  /** The catalogue key of the label. The button never renders a literal string. */
  readonly labelKey: string;
  /** Marks the button busy: it stays focusable, is `aria-busy` and does not fire `onClick`. */
  readonly busy?: boolean;
  /** The visual variant. Defaults to `secondary`. */
  readonly variant?: AuthButtonVariant;
  /** Disables the button. A busy button is disabled as well. */
  readonly disabled?: boolean;
  /** The `type` attribute. Defaults to `button` — a button in a form is never a submit by accident. */
  readonly type?: 'button' | 'submit' | 'reset';
  /** The `id` of the button, for a label that points at it. */
  readonly id?: string;
  /** Extra class names. The token class names are always present. */
  readonly className?: string;
  /** The accessible description, when the label alone is not enough. */
  readonly describedBy?: string;
  /** The click handler. */
  readonly onClick?: () => void;
  /** A ref to the button element. The button forwards it, so a caller can move focus. */
  readonly ref?: Ref<HTMLButtonElement>;
  /** Overrides the translated label. */
  readonly children?: ReactNode;
}

export interface AuthHeadingProps {
  /** The heading level. 2 for a section, 3 for a part of a section. */
  readonly level: 2 | 3;
  /** The `id`, so a surface can point `aria-labelledby` at it. */
  readonly id?: string;
  /** Extra class names. */
  readonly className?: string;
  /** The heading text. */
  readonly children?: ReactElement | string | number;
}

export interface StepUpModalProps {
  /** Whether the modal is open. Controlled. */
  readonly open: boolean;
  /** The state of the modal. Controlled. */
  readonly state: StepUpModalState;
  /** Seconds left before the challenge expires. `null` while the challenge is not open. */
  readonly secondsRemaining: number | null;
  /** The operation the step-up defends, rendered as the dialog's description. */
  readonly operationLabel: string;
  /** The user confirmed the step-up. */
  readonly onConfirm: () => void;
  /** The user cancelled the step-up. */
  readonly onCancel: () => void;
  /** The user asked to retry after a failure. */
  readonly onErrorRetry: () => void;
  /** The user closed the error surface. */
  readonly onErrorClose: () => void;
  /** Content rendered instead of the operation label. */
  readonly children?: ReactNode;
}

export interface IdleWarningProps {
  /** Whether the warning is shown. Controlled. */
  readonly visible: boolean;
  /** Minutes left before the session expires. `null` renders no countdown. */
  readonly minutesRemaining: number | null;
  /** The user asked to stay signed in. The warning itself never extends the session. */
  readonly onStay: () => void;
  /** The user dismissed the warning. Dismissing hides it; it does not stop the expiry. */
  readonly onDismiss: () => void;
  /** Extra content inside the warning. */
  readonly children?: ReactNode;
}

export interface CrossTabBannerProps {
  /** Whether the banner is shown. Controlled. */
  readonly visible: boolean;
  /** The user dismissed the banner. */
  readonly onDismiss: () => void;
}

export interface PolicyErrorProps {
  /** Which refusal is shown. */
  readonly kind: PolicyErrorKind;
  /** The server's detail, when it sent one. */
  readonly detail?: string;
  /** The user asked to retry. Optional: without it the surface shows no retry. */
  readonly onRetry?: () => void;
  /** The user closed the surface. */
  readonly onClose: () => void;
  /** Extra content inside the surface. */
  readonly children?: ReactNode;
}

export interface CompanySummary {
  /** The company's path segment. Machine identifier. */
  readonly slug: string;
  /** The company's display name. Rendered as the option's name. */
  readonly name: string;
}

export interface CompanySwitcherProps {
  /** The companies the user may switch to. */
  readonly companies: readonly CompanySummary[];
  /** The slug of the company in scope. `null` while none is known. */
  readonly currentSlug: string | null;
  /** The state of the picker. Controlled. */
  readonly state: CompanySwitcherState;
  /** The failure detail, when the state is `error`. */
  readonly errorMessage: string | null;
  /** The user chose a company. */
  readonly onSwitch: (slug: string) => void;
  /** The user asked to reload the list. */
  readonly onRetry: () => void;
  /** The user closed the picker. */
  readonly onClose: () => void;
  /** Extra content below the picker. */
  readonly children?: ReactNode;
}
