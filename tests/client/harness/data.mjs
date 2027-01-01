// The real values the demo harness shows.
//
// Every value in this file is computed by the shipped client modules: the configuration
// factory, the PKCE flow, the CSRF mint, the refresh-cookie binding, the step-up
// challenge, the company-switch planner, the idle-warning calculator, the policy
// classifier and the cross-tab logout notice. Nothing here is a hand-written string that
// pretends to be a protocol value.
//
// What is genuinely an input is named as an input: the platform manifest the deployment
// ships, the company list the platform hands to the picker and the operation the step-up
// defends.

import {
  readAuthClientConfig,
  beginAuthorizationFlow,
  mintCsrfToken,
  setCsrfCookie,
  checkCsrf,
  bindRefreshCookie,
  rotateRefreshCookie,
  beginStepUp,
  planCompanySwitch,
  switchCompany,
  idleWarningState,
  classifyPolicyResponse,
  publishLogout,
  readLogoutNotice,
  createAuthI18n,
} from '../../../dist/client/index.js';

import { baseManifest, makeBrowserPort } from '../../../src/client/tests/harness/_ports.mjs';
import { DEMO_CONTENT } from './demo-content.mjs';

/** The moment the harness pretends to be at. Fixed, so the page is reproducible. */
export const NOW_ISO = '2026-08-30T12:00:00.000Z';

/** The origin the client runs on. */
export const ORIGIN = 'https://app.ottili.one';

/** The operation the step-up defends. A real input, and the digest is computed over it. */
export const OPERATION = {
  operationId: 'invoice.release',
  operationInput: 'invoice:INV-2026-0815:amount:125000',
  label: DEMO_CONTENT.operation,
};

/** The companies the platform handed to the picker. */
export const COMPANIES = [
  { slug: 'acme-industrie', name: 'Acme Industrie GmbH' },
  { slug: 'acme-service', name: 'Acme Service AG' },
  { slug: 'nordwind-handel', name: 'Nordwind Handel GmbH' },
];

/** A response the policy classifier can read. */
function response(status) {
  return {
    status,
    headers: { 'content-type': 'application/problem+json' },
    json: async () => ({ title: 'Refused', status }),
    text: async () => `{"status":${status}}`,
  };
}

/** Build every value the harness renders. */
export async function buildHarnessData() {
  const manifest = baseManifest();
  const config = readAuthClientConfig(manifest);
  const port = makeBrowserPort({ origin: ORIGIN, nowIso: NOW_ISO });

  // The OIDC handoff: the real authorization request with a real PKCE challenge.
  const authorization = await beginAuthorizationFlow(config, port, { returnTo: '/dashboard' });
  if (!authorization.ok) throw new Error(`the authorization request failed: ${authorization.reason}`);

  // The CSRF token: minted by the real mint, written to the cookie jar by the real writer.
  const csrf = mintCsrfToken(port.random, port.clock.nowIso());
  setCsrfCookie(port.cookie, config.csrfCookieName, csrf, { isLoopback: false, path: '/' });
  const csrfCheck = checkCsrf(port.cookie, config.csrfHeaderName, csrf.token, config.csrfCookieName);

  // The refresh cookie: the real binding, with the attributes the browser will see.
  const refreshBinding = bindRefreshCookie({
    name: config.refreshCookieName,
    value: 'refresh-token-issued-by-the-realm',
    isLoopback: false,
    maxAgeSeconds: 3600,
  });
  rotateRefreshCookie(port.cookie, refreshBinding);

  // The step-up: a real challenge with a real binding digest over the real operation.
  const stepUp = await beginStepUp(config, port, {
    challengeId: 'stepup-2026-08-30-0001',
    operationId: OPERATION.operationId,
    returnTo: '/dashboard',
    requiredAssurance: 2,
    operationInput: OPERATION.operationInput,
    nowIso: NOW_ISO,
    ttlMs: 120000,
  });

  // The company switch: the real plan and the real navigation it performs.
  const companyPlan = planCompanySwitch(config, { slug: COMPANIES[1].slug, returnTo: '/dashboard' });
  switchCompany(port, companyPlan);

  // The idle warning: the real state of a real session state.
  const session = {
    status: 'active',
    generation: 7,
    scopeEpoch: 3,
    expiresAt: new Date(Date.parse(NOW_ISO) + 120000).toISOString(),
    assuranceLevel: 1,
    terminalReason: null,
    refreshFailures: 0,
    returnTo: '/dashboard',
    interruption: null,
    blockedMutation: false,
  };
  const idle = idleWarningState(session, NOW_ISO);

  // The policy handler: the real classification of the three statuses the client answers.
  const policy = {
    unauthorized: classifyPolicyResponse(response(401), { returnTo: '/dashboard' }),
    forbidden: classifyPolicyResponse(response(403), { returnTo: '/dashboard' }),
    unavailable: classifyPolicyResponse(response(503), { returnTo: '/dashboard' }),
  };

  // The cross-tab notice: published by the real publisher, read by the real reader.
  let published = null;
  const recorder = {
    set(key, value) {
      published = value;
    },
    remove() {},
  };
  publishLogout(recorder, { epoch: 7, reason: 'user_sign_out', timestamp: NOW_ISO });
  const logoutNotice = readLogoutNotice(published);

  return {
    config,
    manifest,
    nowIso: NOW_ISO,
    operation: OPERATION,
    port,
    session,
    authorization,
    csrf,
    csrfCheck,
    refreshBinding,
    stepUp,
    companyPlan,
    companies: COMPANIES,
    idle,
    policy,
    logoutNotice,
    i18n: {
      de: createAuthI18n({ locale: 'de' }),
      en: createAuthI18n({ locale: 'en' }),
    },
  };
}
