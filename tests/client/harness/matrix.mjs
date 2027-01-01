// The demo matrix: every component of the browser auth client, in every state its
// component contract names.
//
// The list is derived from the contract table (`COMPONENT_CONTRACTS` in the built
// package), so a state that the contract gains is a state the harness has to gain with it.
// The test in `tests/foundation/client-auth/harness.test.mjs` compares the two and fails
// when a state is missing.
//
// The components render the German catalogue — the product's first locale — and the notes
// under each card are the harness's own developer notes, in English.

import { createElement } from 'react';
import {
  AuthShell,
  AuthButton,
  AuthHeading,
  StepUpModal,
  IdleWarning,
  CrossTabBanner,
  PolicyError,
  CompanySwitcher,
  AuthI18nProvider,
} from '../../../dist/client/index.js';

import { DEMO_CONTENT } from './demo-content.mjs';

/** Wrap a surface in the auth i18n runtime, the way a product renders it. */
function withI18n(data, element) {
  return createElement(AuthI18nProvider, { value: data.i18n.de }, element);
}

/** Callbacks the harness does not act on: the demo shows the surfaces, not a session. */
const NOOP = () => {};

/**
 * The matrix. One entry per (component, state).
 *
 * `state` is the name the contract uses. `kind: 'combination'` marks the entries that
 * show a component in a combination of states rather than in a state of its own.
 */
export const HARNESS_CASES = [
  {
    component: 'AuthShell',
    state: 'signed_out',
    title: 'No session',
    note: 'The sign-in card. The shell renders no heading: the page owns the h1.',
    render: (data) =>
      createElement(AuthShell, {
        i18n: data.i18n.de,
        status: 'signed_out',
        idleMinutes: null,
        policyError: null,
        onStay: NOOP,
        onIdleDismiss: NOOP,
        onCrossTabDismiss: NOOP,
        onPolicyClose: NOOP,
        onSignIn: NOOP,
      }),
  },
  {
    component: 'AuthShell',
    state: 'active',
    title: 'Live session',
    note: 'The application content, rendered through the shell.',
    render: (data) =>
      createElement(AuthShell, {
        i18n: data.i18n.de,
        status: 'active',
        idleMinutes: null,
        policyError: null,
        onStay: NOOP,
        onIdleDismiss: NOOP,
        onCrossTabDismiss: NOOP,
        onPolicyClose: NOOP,
        onSignIn: NOOP,
        children: createElement('p', null, DEMO_CONTENT.application),
      }),
  },
  {
    component: 'AuthShell',
    state: 'idle',
    title: 'Session about to expire',
    note: 'The countdown is the idle-warning state the client computed for the session.',
    render: (data) =>
      createElement(AuthShell, {
        i18n: data.i18n.de,
        status: 'idle',
        idleMinutes: Math.ceil((data.idle.remainingMs ?? 0) / 60000),
        policyError: null,
        onStay: NOOP,
        onIdleDismiss: NOOP,
        onCrossTabDismiss: NOOP,
        onPolicyClose: NOOP,
        onSignIn: NOOP,
        children: createElement('p', null, DEMO_CONTENT.application),
      }),
  },
  {
    component: 'AuthShell',
    state: 'terminated',
    title: 'Signed out in another tab',
    note: 'The cross-tab banner. The session was ended by a tab this one does not control.',
    render: (data) =>
      createElement(AuthShell, {
        i18n: data.i18n.de,
        status: 'terminated',
        idleMinutes: null,
        policyError: null,
        onStay: NOOP,
        onIdleDismiss: NOOP,
        onCrossTabDismiss: NOOP,
        onPolicyClose: NOOP,
        onSignIn: NOOP,
        children: createElement('p', null, DEMO_CONTENT.application),
      }),
  },
  {
    component: 'AuthShell',
    state: 'active_with_policy_error',
    kind: 'combination',
    title: 'A refusal on a live session',
    note: 'The shell shows the policy surface above the application content.',
    render: (data) =>
      createElement(AuthShell, {
        i18n: data.i18n.de,
        status: 'active',
        idleMinutes: null,
        policyError: { kind: 'forbidden', detail: data.policy.forbidden.problemCode },
        onStay: NOOP,
        onIdleDismiss: NOOP,
        onCrossTabDismiss: NOOP,
        onPolicyRetry: NOOP,
        onPolicyClose: NOOP,
        onSignIn: NOOP,
        children: createElement('p', null, DEMO_CONTENT.application),
      }),
  },
  {
    component: 'AuthHeading',
    state: 'level_2',
    kind: 'variant',
    title: 'Section heading',
    note: 'The level is a prop, not a context: a surface says what it is.',
    render: (data) => createElement(AuthHeading, { level: 2 }, data.i18n.de.t('auth.idle.title')),
  },
  {
    component: 'AuthHeading',
    state: 'level_3',
    kind: 'variant',
    title: 'Part of a section',
    note: 'A heading of a part of a section.',
    render: (data) => createElement(AuthHeading, { level: 3 }, data.i18n.de.t('auth.company_switch.title')),
  },
  {
    component: 'AuthButton',
    state: 'idle',
    title: 'Ready',
    note: 'The label comes from the catalogue; the button never renders a literal string.',
    render: (data) => withI18n(data, createElement(AuthButton, { labelKey: 'auth.sign_in.button' })),
  },
  {
    component: 'AuthButton',
    state: 'busy',
    title: 'Working',
    note: 'A busy button stays focusable, is aria-busy and does not fire onClick.',
    render: (data) =>
      withI18n(data, createElement(AuthButton, { labelKey: 'auth.refresh.updating', busy: true })),
  },
  {
    component: 'AuthButton',
    state: 'disabled',
    title: 'Not available',
    note: 'A disabled button is not focusable and not activatable.',
    render: (data) =>
      withI18n(data, createElement(AuthButton, { labelKey: 'auth.step_up.button', disabled: true })),
  },
  {
    component: 'AuthButton',
    state: 'primary',
    kind: 'variant',
    title: 'Primary action',
    note: 'The primary variant of the same button.',
    render: (data) =>
      withI18n(data, createElement(AuthButton, { labelKey: 'auth.sign_in.button', variant: 'primary' })),
  },
  {
    component: 'StepUpModal',
    state: 'idle',
    title: 'Opened, not yet answering',
    note: 'The dialog is open and the realm has not been asked yet.',
    render: (data) =>
      withI18n(
        data,
        createElement(StepUpModal, {
          open: true,
          state: 'idle',
          secondsRemaining: null,
          operationLabel: data.operation.label,
          onConfirm: NOOP,
          onCancel: NOOP,
          onErrorRetry: NOOP,
          onErrorClose: NOOP,
        }),
      ),
  },
  {
    component: 'StepUpModal',
    state: 'prompting',
    title: 'The realm is open',
    note: 'The re-authorization is running in the identity provider.',
    render: (data) =>
      withI18n(
        data,
        createElement(StepUpModal, {
          open: true,
          state: 'prompting',
          secondsRemaining: null,
          operationLabel: data.operation.label,
          onConfirm: NOOP,
          onCancel: NOOP,
          onErrorRetry: NOOP,
          onErrorClose: NOOP,
        }),
      ),
  },
  {
    component: 'StepUpModal',
    state: 'counting',
    title: 'The challenge is open',
    note: 'The countdown is the lifetime of the challenge the client minted.',
    render: (data) =>
      withI18n(
        data,
        createElement(StepUpModal, {
          open: true,
          state: 'counting',
          secondsRemaining: Math.max(
            0,
            Math.round((Date.parse(data.stepUp.challenge.expiresAt) - Date.parse(data.nowIso)) / 1000),
          ),
          operationLabel: data.operation.label,
          onConfirm: NOOP,
          onCancel: NOOP,
          onErrorRetry: NOOP,
          onErrorClose: NOOP,
        }),
      ),
  },
  {
    component: 'StepUpModal',
    state: 'error',
    title: 'The step-up was refused',
    note: 'The error surface offers a retry and a close.',
    render: (data) =>
      withI18n(
        data,
        createElement(StepUpModal, {
          open: true,
          state: 'error',
          secondsRemaining: null,
          operationLabel: data.operation.label,
          onConfirm: NOOP,
          onCancel: NOOP,
          onErrorRetry: NOOP,
          onErrorClose: NOOP,
        }),
      ),
  },
  {
    component: 'IdleWarning',
    state: 'hidden',
    title: 'No warning',
    note: 'Nothing is rendered: the warning is a warning, not a permanent surface.',
    render: (data) =>
      withI18n(
        data,
        createElement(IdleWarning, {
          visible: false,
          minutesRemaining: null,
          onStay: NOOP,
          onDismiss: NOOP,
        }),
      ),
  },
  {
    component: 'IdleWarning',
    state: 'visible',
    title: 'The session is about to expire',
    note: 'The warning never extends the session; it only offers the decision.',
    render: (data) =>
      withI18n(
        data,
        createElement(IdleWarning, {
          visible: true,
          minutesRemaining: Math.ceil((data.idle.remainingMs ?? 0) / 60000),
          onStay: NOOP,
          onDismiss: NOOP,
        }),
      ),
  },
  {
    component: 'CrossTabBanner',
    state: 'hidden',
    title: 'The session is still live',
    note: 'Nothing is rendered while the session lives.',
    render: (data) => withI18n(data, createElement(CrossTabBanner, { visible: false, onDismiss: NOOP })),
  },
  {
    component: 'CrossTabBanner',
    state: 'visible',
    title: 'Another tab signed out',
    note: 'The banner carries the notice the other tab published.',
    render: (data) => withI18n(data, createElement(CrossTabBanner, { visible: true, onDismiss: NOOP })),
  },
  {
    component: 'PolicyError',
    state: 'forbidden',
    title: 'Not allowed',
    note: 'The problem code is the one the policy handler derived from the response.',
    render: (data) =>
      withI18n(
        data,
        createElement(PolicyError, {
          kind: 'forbidden',
          detail: data.policy.forbidden.problemCode,
          onRetry: NOOP,
          onClose: NOOP,
        }),
      ),
  },
  {
    component: 'PolicyError',
    state: 'dependency',
    title: 'A dependency is down',
    note: 'A 5xx resolves to the dependency refusal, not to a sign-in.',
    render: (data) =>
      withI18n(
        data,
        createElement(PolicyError, {
          kind: 'dependency',
          detail: data.policy.unavailable.problemCode,
          onRetry: NOOP,
          onClose: NOOP,
        }),
      ),
  },
  {
    component: 'PolicyError',
    state: 'network',
    title: 'The network failed',
    note: 'The network refusal: the request never reached the service.',
    render: (data) =>
      withI18n(
        data,
        createElement(PolicyError, {
          kind: 'network',
          onRetry: NOOP,
          onClose: NOOP,
        }),
      ),
  },
  {
    component: 'CompanySwitcher',
    state: 'loading',
    title: 'The list is on its way',
    note: 'Loading is announced politely.',
    render: (data) =>
      withI18n(
        data,
        createElement(CompanySwitcher, {
          companies: [],
          currentSlug: null,
          state: 'loading',
          errorMessage: null,
          onSwitch: NOOP,
          onRetry: NOOP,
          onClose: NOOP,
        }),
      ),
  },
  {
    component: 'CompanySwitcher',
    state: 'empty',
    title: 'No company to switch to',
    note: 'The empty state names the situation instead of showing an empty list.',
    render: (data) =>
      withI18n(
        data,
        createElement(CompanySwitcher, {
          companies: [],
          currentSlug: null,
          state: 'empty',
          errorMessage: null,
          onSwitch: NOOP,
          onRetry: NOOP,
          onClose: NOOP,
        }),
      ),
  },
  {
    component: 'CompanySwitcher',
    state: 'ready',
    title: 'The picker is open',
    note: 'The list is one tab stop, not one per company.',
    render: (data) =>
      withI18n(
        data,
        createElement(CompanySwitcher, {
          companies: data.companies,
          currentSlug: data.companies[0].slug,
          state: 'ready',
          errorMessage: null,
          onSwitch: NOOP,
          onRetry: NOOP,
          onClose: NOOP,
        }),
      ),
  },
  {
    component: 'CompanySwitcher',
    state: 'switching',
    title: 'The switch is running',
    note: 'The scope travels in the path, never in a cookie or a request body.',
    render: (data) =>
      withI18n(
        data,
        createElement(CompanySwitcher, {
          companies: data.companies,
          currentSlug: data.companies[0].slug,
          state: 'switching',
          errorMessage: null,
          onSwitch: NOOP,
          onRetry: NOOP,
          onClose: NOOP,
        }),
      ),
  },
  {
    component: 'CompanySwitcher',
    state: 'error',
    title: 'The list failed',
    note: 'The error surface offers a retry.',
    render: (data) =>
      withI18n(
        data,
        createElement(CompanySwitcher, {
          companies: [],
          currentSlug: null,
          state: 'error',
          errorMessage: null,
          onSwitch: NOOP,
          onRetry: NOOP,
          onClose: NOOP,
        }),
      ),
  },
];

/** The cases of one component. */
export function casesOf(component) {
  return HARNESS_CASES.filter((entry) => entry.component === component);
}
