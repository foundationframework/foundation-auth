'use client';
// @ottili/foundation-auth — client component `./components/AuthShell`
//
// The shell that wires the auth client's pieces together: it owns the session state, the
// idle-warning countdown, the cross-tab banner and the policy-error surface, and it renders
// its children through the auth i18n provider. It is the only place in this package that
// holds state; the individual components are presentational.
//
// States, all rendered: `signed_out` (the sign-in card), `active` (the children), `idle`
// (the warning banner is shown), `terminated` (the cross-tab banner is shown).
//
// The page owns the `h1`; the shell renders no heading of its own, so a screen has exactly
// one `h1`.
//
// Styling is token-only. No inline styles except computed geometry.

import { createElement, type ReactElement } from 'react';
import { AuthI18nProvider, type AuthI18nValue } from '../i18n/provider.js';
import { AuthButton } from './Button.js';
import { IdleWarning } from './IdleWarning.js';
import { CrossTabBanner } from './CrossTabBanner.js';
import { PolicyError } from './PolicyError.js';
import type { AuthShellProps, AuthShellStatus } from '../props.js';

export type { AuthShellProps, AuthShellStatus };

export function AuthShell(props: AuthShellProps): ReactElement {
  const idleVisible = props.status === 'idle' && props.idleMinutes !== null;
  const crossTabVisible = props.status === 'terminated';
  const showPolicy = props.policyError !== null && props.status !== 'signed_out';

  const body =
    props.status === 'signed_out'
      ? createElement(
          'div',
          { className: 'ottili-auth-shell__sign-in' },
          createElement('p', null, props.i18n.t('auth.sign_in.description')),
          createElement(AuthButton, { labelKey: 'auth.sign_in.button', onClick: props.onSignIn }),
        )
      : props.children;

  return createElement(
    AuthI18nProvider,
    { value: props.i18n },
    createElement(
      'div',
      { className: 'ottili-auth-shell', 'data-ottili-state': props.status },
      idleVisible
        ? createElement(IdleWarning, {
            visible: true,
            minutesRemaining: props.idleMinutes,
            onStay: props.onStay,
            onDismiss: props.onIdleDismiss,
          })
        : null,
      crossTabVisible
        ? createElement(CrossTabBanner, {
            visible: true,
            onDismiss: props.onCrossTabDismiss,
          })
        : null,
      showPolicy
        ? createElement(PolicyError, {
            kind: props.policyError?.kind ?? 'forbidden',
            ...(props.policyError?.detail === undefined ? {} : { detail: props.policyError.detail }),
            ...(props.onPolicyRetry === undefined ? {} : { onRetry: props.onPolicyRetry }),
            onClose: props.onPolicyClose,
          })
        : null,
      body,
    ),
  );
}

export default AuthShell;
