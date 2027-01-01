'use client';
// @ottili/foundation-auth — client component `./components/StepUpModal`
//
// The modal that invites the user to step up. A route/policy demanding a higher assurance
// opens it; the user confirms and the caller drives the Keycloak step-up re-authorization
// through `beginStepUp` (../step-up.ts), then resumes the original operation through
// `satisfyStepUp`.
//
// States, all of which are rendered here: `idle` (closed), `prompting` (the realm is being
// opened), `counting` (the challenge is open and expiring), `error` (the step-up was refused
// or expired). Keyboard: `Enter`/`Space` confirms, `Esc` cancels, `Tab` cycles between the
// buttons and never leaves the dialog, and the countdown is announced live.
//
// Styling is token-only. No inline styles except computed geometry.

import { createElement, useCallback, useEffect, useRef, type ReactElement } from 'react';
import { AuthButton } from './Button.js';
import { AuthHeading } from './Heading.js';
import { activeElement, focusableWithin, restoreFocus } from './focus.js';
import { countedKey } from '../i18n/keys.js';
import { useAuthI18n } from '../i18n/provider.js';
import type { StepUpModalProps, StepUpModalState } from '../props.js';

export type { StepUpModalProps, StepUpModalState };

/** A countdown that announces its value to screen readers and stops at zero. */
function Countdown(props: { readonly seconds: number }): ReactElement {
  const { t } = useAuthI18n();
  return createElement(
    'span',
    {
      'data-ottili-countdown': String(props.seconds),
      'aria-live': 'polite',
    },
    t(countedKey('auth.step_up.remaining', props.seconds), { count: props.seconds }),
  );
}

export function StepUpModal(props: StepUpModalProps): ReactElement | null {
  const { t } = useAuthI18n();
  const dialogRef = useRef<HTMLDivElement>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);

  const focusConfirm = useCallback(() => {
    // A modal that does not move focus is a modal nobody can reach with a keyboard.
    confirmRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!props.open) {
      restoreFocus(previousFocus.current);
      return;
    }
    previousFocus.current = activeElement();
    if (props.state === 'idle' || props.state === 'counting') focusConfirm();
  }, [props.open, props.state, focusConfirm]);

  const onKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        props.onCancel();
        return;
      }
      if (event.key !== 'Tab') return;
      const focusable = focusableWithin(dialogRef.current);
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (first === undefined || last === undefined) return;
      const current = activeElement();
      const inside = current !== null && dialogRef.current?.contains(current) === true;
      if (event.shiftKey) {
        if (!inside || current === first) {
          event.preventDefault();
          last.focus();
        }
        return;
      }
      if (!inside || current === last) {
        event.preventDefault();
        first.focus();
      }
    },
    [props],
  );

  if (!props.open) return null;

  const title = props.state === 'error' ? t('auth.error.network') : t('auth.step_up.title');
  const description =
    props.state === 'error'
      ? t('auth.error.retry')
      : props.state === 'prompting'
        ? t('auth.step_up.description')
        : props.secondsRemaining === null
          ? t('auth.step_up.description')
          : t(countedKey('auth.step_up.remaining', props.secondsRemaining), { count: props.secondsRemaining });

  const actions =
    props.state === 'error'
      ? createElement(
          'div',
          { className: 'ottili-step-up__actions' },
          createElement(AuthButton, { labelKey: 'auth.error.retry', onClick: props.onErrorRetry }),
          createElement(AuthButton, { labelKey: 'auth.error.close', variant: 'secondary', onClick: props.onErrorClose }),
        )
      : props.state === 'idle'
        ? null
        : createElement(
            'div',
            { className: 'ottili-step-up__actions' },
            createElement(AuthButton, { labelKey: 'auth.step_up.button', ref: confirmRef, onClick: props.onConfirm }),
            createElement(AuthButton, { labelKey: 'auth.step_up.cancel', variant: 'secondary', onClick: props.onCancel }),
          );

  return createElement(
    'div',
    {
      ref: dialogRef,
      className: 'ottili-step-up',
      role: 'dialog',
      'aria-modal': 'true',
      'aria-labelledby': 'ottili-step-up__title',
      'aria-describedby': 'ottili-step-up__description',
      onKeyDown,
    },
    createElement(AuthHeading, { level: 2, id: 'ottili-step-up__title' }, title),
    createElement('p', { id: 'ottili-step-up__description' }, description),
    props.state === 'counting'
      ? createElement(Countdown, { seconds: props.secondsRemaining ?? 0 })
      : null,
    actions,
    props.children ?? createElement('p', null, props.operationLabel),
  );
}

export default StepUpModal;
