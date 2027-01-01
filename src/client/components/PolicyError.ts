'use client';
// @ottili/foundation-auth — client component `./components/PolicyError`
//
// The surface a 403 or 5xx resolves to. `classifyPolicyResponse` (../policy-handler.ts)
// decides what the client does; this component is what the user sees when the answer is
// "refuse".
//
// It is an `alert`, not a dialog: it announces a refusal, it does not take the user
// somewhere. It never moves the focus on its own — the caller decides where the focus
// goes, because only the caller knows what the user was doing.

import { createElement, type ReactElement } from 'react';
import { AuthButton } from './Button.js';
import { AuthHeading } from './Heading.js';
import { useAuthI18n } from '../i18n/provider.js';
import type { PolicyErrorKind, PolicyErrorProps } from '../props.js';

export type { PolicyErrorKind, PolicyErrorProps };

const KEY_BY_KIND: Readonly<Record<PolicyErrorKind, string>> = {
  forbidden: 'auth.error.forbidden',
  dependency: 'auth.error.dependency',
  network: 'auth.error.network',
};

export function PolicyError(props: PolicyErrorProps): ReactElement {
  const { t } = useAuthI18n();
  const key = KEY_BY_KIND[props.kind];
  return createElement(
    'div',
    {
      className: `ottili-policy-error ottili-policy-error--${props.kind}`,
      role: 'alert',
    },
    createElement(AuthHeading, { level: 2, id: 'ottili-policy-error__title' }, t(key)),
    props.detail ? createElement('p', null, props.detail) : null,
    createElement(
      'div',
      { className: 'ottili-policy-error__actions' },
      props.onRetry
        ? createElement(AuthButton, { labelKey: 'auth.error.retry', onClick: props.onRetry })
        : null,
      createElement(AuthButton, { labelKey: 'auth.error.close', variant: 'secondary', onClick: props.onClose }),
    ),
    props.children,
  );
}

export default PolicyError;
