'use client';
// @ottili/foundation-auth — client component `./components/IdleWarning`
//
// The banner that shows when a session is about to expire. It is a *warning*, never a
// decision: it does not extend the session and it does not stop the expiry. The shell
// renders "your session expires in N minutes" and offers to stay, which the caller maps to
// a refresh.
//
// States: `hidden` (no warning), `visible` (the countdown is running). The dismissal is
// internal: it hides the warning until the next time `visible` turns true again.
//
// Keyboard: the stay button is the first focusable control, `Enter`/`Space` activates it,
// `Esc` dismisses the banner (which does not stop the expiry — it only hides the warning).

import { createElement, useCallback, useEffect, useRef, useState, type ReactElement } from 'react';
import { AuthButton } from './Button.js';
import { AuthHeading } from './Heading.js';
import { activeElement, restoreFocus } from './focus.js';
import { countedKey } from '../i18n/keys.js';
import { useAuthI18n } from '../i18n/provider.js';
import type { IdleWarningProps } from '../props.js';

export type { IdleWarningProps };

export function IdleWarning(props: IdleWarningProps): ReactElement | null {
  const { t } = useAuthI18n();
  const stayRef = useRef<HTMLButtonElement>(null);
  const [dismissed, setDismissed] = useState(false);
  const previousFocus = useRef<HTMLElement | null>(null);
  const visible = props.visible && !dismissed;

  useEffect(() => {
    if (props.visible) setDismissed(false);
  }, [props.visible]);

  useEffect(() => {
    if (!visible) return;
    previousFocus.current = activeElement();
    stayRef.current?.focus();
  }, [visible]);

  const dismiss = useCallback(() => {
    setDismissed(true);
    restoreFocus(previousFocus.current);
    props.onDismiss();
  }, [props]);

  const onKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      dismiss();
    },
    [dismiss],
  );

  if (!visible) return null;

  const minutes = props.minutesRemaining ?? 0;
  return createElement(
    'div',
    {
      className: 'ottili-idle-warning',
      role: 'alertdialog',
      'aria-modal': 'false',
      'aria-labelledby': 'ottili-idle-warning__title',
      'aria-describedby': 'ottili-idle-warning__description',
      onKeyDown,
    },
    createElement(AuthHeading, { level: 2, id: 'ottili-idle-warning__title' }, t('auth.idle.title')),
    createElement(
      'p',
      { id: 'ottili-idle-warning__description' },
      t(countedKey('auth.idle.remaining', minutes), { count: minutes }),
    ),
    createElement(
      'div',
      { className: 'ottili-idle-warning__actions' },
      createElement(AuthButton, { labelKey: 'auth.idle.stay', ref: stayRef, onClick: props.onStay }),
      createElement(AuthButton, { labelKey: 'auth.error.close', variant: 'secondary', onClick: dismiss }),
    ),
    props.children,
  );
}

export default IdleWarning;
