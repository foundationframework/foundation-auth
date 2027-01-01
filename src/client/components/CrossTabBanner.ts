'use client';
// @ottili/foundation-auth — client component `./components/CrossTabBanner`
//
// The banner a tab shows when another tab signed out. The notice travels a `storage` event
// (../cross-tab-logout.ts), so this banner is the visual half of that contract: it appears
// when the session is terminated by a tab it did not control, and it does not offer a
// "stay" — a cross-tab logout is not a decision this tab can make.
//
// States: `hidden` (the session is still live), `visible` (the session was terminated).
// The dismissal is internal: it hides the banner until `visible` turns true again.
//
// Keyboard: the only control is the dismiss button, which is the first focusable element.

import { createElement, useCallback, useEffect, useRef, useState, type ReactElement } from 'react';
import { AuthButton } from './Button.js';
import { AuthHeading } from './Heading.js';
import { activeElement, restoreFocus } from './focus.js';
import { useAuthI18n } from '../i18n/provider.js';
import type { CrossTabBannerProps } from '../props.js';

export type { CrossTabBannerProps };

export function CrossTabBanner(props: CrossTabBannerProps): ReactElement | null {
  const { t } = useAuthI18n();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [dismissed, setDismissed] = useState(false);
  const previousFocus = useRef<HTMLElement | null>(null);
  const visible = props.visible && !dismissed;

  useEffect(() => {
    if (props.visible) setDismissed(false);
  }, [props.visible]);

  useEffect(() => {
    if (!visible) return;
    previousFocus.current = activeElement();
    buttonRef.current?.focus();
  }, [visible]);

  const dismiss = useCallback(() => {
    setDismissed(true);
    restoreFocus(previousFocus.current);
    props.onDismiss();
  }, [props]);

  if (!visible) return null;

  return createElement(
    'div',
    {
      className: 'ottili-cross-tab-banner',
      role: 'alertdialog',
      'aria-labelledby': 'ottili-cross-tab-banner__title',
    },
    createElement(AuthHeading, { level: 2, id: 'ottili-cross-tab-banner__title' }, t('auth.cross_tab.title')),
    createElement('p', null, t('auth.cross_tab.description')),
    createElement(AuthButton, {
      labelKey: 'auth.error.close',
      ref: buttonRef,
      onClick: dismiss,
    }),
  );
}

export default CrossTabBanner;
