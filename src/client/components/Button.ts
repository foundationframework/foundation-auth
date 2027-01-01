'use client';
// @ottili/foundation-auth — client component `./components/Button`
//
// The auth client's button. It renders one translated label, it forwards its ref to the
// button element, and it imports no other package: the auth client is a contract package
// and a contract package does not depend on a UI package (Blueprint ch.13).
//
// Styling is token-only: the class names are the design system's, and the tokens behind
// them are listed in `../contract.ts` under `AuthButton`.

import { createElement, type ReactElement } from 'react';
import { useAuthI18n } from '../i18n/provider.js';
import type { AuthButtonProps } from '../props.js';

export type { AuthButtonProps };

/** A button whose label comes from the auth client's i18n runtime. */
export function AuthButton(props: AuthButtonProps): ReactElement {
  const { t } = useAuthI18n();
  const busy = props.busy === true;
  const classes = [
    'ottili-auth-button',
    `ottili-auth-button--${props.variant ?? 'secondary'}`,
    props.className,
  ].filter((value): value is string => typeof value === 'string' && value.length > 0);
  return createElement(
    'button',
    {
      type: props.type ?? 'button',
      id: props.id,
      className: classes.join(' '),
      disabled: props.disabled === true || busy,
      'aria-busy': busy ? 'true' : undefined,
      'aria-describedby': props.describedBy,
      ref: props.ref,
      onClick: busy ? undefined : props.onClick,
    },
    props.children ?? t(props.labelKey),
  );
}

export default AuthButton;
